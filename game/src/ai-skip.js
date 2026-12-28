// AI Skip tactical shot search & Player Shot-Call Card generator for THE ICE REMEMBERS.
// Simulates real candidate shots through the physics engine INCLUDING the live IceMemory
// lane field and active sweeping plans, evaluates resulting house position + guard cover
// + FGZ legality + lane ownership, and selects shots by rival personality.

import {
  FGZ,
  HOUSE,
  SHEET,
  STONE,
  TEAM_PLAYER,
  TEAM_RIVAL,
  getWeightBand,
} from './config.js';
import {
  distanceToButton,
  isPointInHouse,
  isStoneInFGZ,
  simulateShotRollout,
} from './physics.js';
import { capturePreShotSnapshot, scoreHouse } from './rules.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Compute an initial aim angle from the hack toward target (tx, ty) with rough curl compensation.
function aimTowardPoint(tx, ty, spin, weight, rinkCurl = 1.0) {
  const dx = Math.max(80, tx - SHEET.deliveryX);
  const dy = ty - SHEET.centerY;
  const baseAngle = Math.atan2(dy, dx);
  // Slower shots curl more; compensate aim opposite to spin (+1 curls +Y, so aim higher/-Y).
  const curlOffset = -spin * (0.095 - weight * 0.068) * rinkCurl;
  return clamp(baseAngle + curlOffset, -0.30, 0.30);
}

// Evaluate a post-shot board position from `team`'s tactical perspective.
function evaluateBoardState({
  stones,
  thrown,
  preSnapshot,
  team,
  hammer,
  stonesRemaining,
  stoneIndexInEnd,
  personality,
  shotKind,
  laneDistanceMeters,
  hogViolation,
}) {
  const opp = team === TEAM_PLAYER ? TEAM_RIVAL : TEAM_PLAYER;

  // Heavy penalty for hog-line violation.
  if (hogViolation) return -400;

  // Check Free Guard Zone violation on stones 1..4.
  if (stoneIndexInEnd <= FGZ.maxProtectedThrows) {
    for (let i = 0; i < preSnapshot.stones.length; i += 1) {
      const prev = preSnapshot.stones[i];
      if (!prev.inPlay || !prev.inFGZ || prev.team !== opp) continue;
      const curr = stones.find((s) => s.id === prev.id);
      if (!curr || !curr.inPlay) {
        return -500;
      }
    }
  }

  const house = scoreHouse(stones);
  const before = preSnapshot.houseBefore;
  let score = 0;

  // 1. Direct house scoring value (huge priority late in the end).
  const lateFactor = 1 + (stoneIndexInEnd / 16) * 0.9;
  if (house.winner === team) {
    score += (55 + house.points * 36) * lateFactor;
  } else if (house.winner === opp) {
    score -= (52 + house.points * 38) * lateFactor;
  }

  // Bonus for flipping shot rock from opponent to us.
  if (before.winner === opp && house.winner === team) {
    score += 36;
  }

  // 2. Positional quality of all stones in the house (proximity to button).
  for (let i = 0; i < stones.length; i += 1) {
    const s = stones[i];
    if (!s.inPlay) continue;
    const dist = distanceToButton(s);
    if (dist <= HOUSE.r12 + STONE.radius) {
      const prox = clamp(1 - dist / (HOUSE.r12 + STONE.radius), 0, 1);
      const val = 10 + prox * prox * 28;
      // Extra reward for top-4 biting the button.
      const buttonBonus = dist < HOUSE.r4 ? 14 : 0;
      // Extra reward for sitting behind a front guard.
      const covered = hasFrontGuardCover(s, stones) ? 10 : 0;
      if (s.team === team) score += val + buttonBonus + covered;
      else score -= val + buttonBonus * 0.9;
    } else if (isStoneInFGZ(s)) {
      // Guards are most valuable early in the end, especially without hammer (steal) or corner guard with hammer.
      const earlyWeight = clamp(1.25 - stoneIndexInEnd / 14, 0.2, 1.2);
      const centerFactor = 1 - Math.min(1, Math.abs(s.y - SHEET.centerY) / 110);
      const guardVal = (hammer === team ? (1 - centerFactor * 0.5) : (0.5 + centerFactor * 0.7)) * 18 * earlyWeight;
      if (s.team === team) score += guardVal;
      else score -= guardVal * 0.65;
    }
  }

  // 3. Takeout & removal bonus adjusted by rival aggression.
  let oppRemoved = 0;
  let ownRemoved = 0;
  for (let i = 0; i < preSnapshot.stones.length; i += 1) {
    const prev = preSnapshot.stones[i];
    if (!prev.inPlay) continue;
    const curr = stones.find((s) => s.id === prev.id);
    if (!curr || !curr.inPlay) {
      if (prev.team === opp) oppRemoved += 1;
      else ownRemoved += 1;
    }
  }
  const aggr = personality?.aggression ?? 0.55;
  score += oppRemoved * (24 + aggr * 26);
  score -= ownRemoved * 26;

  // Keep shooter in play when possible ("hit and stick").
  if (thrown.inPlay && isPointInHouse(thrown.x, thrown.y, STONE.radius)) {
    score += 14 + (personality?.drawWeight ?? 0.7) * 8;
  } else if (!thrown.inPlay && oppRemoved === 0) {
    score -= 48;
  }

  // 4. Lane memory exploitation bonus!
  const laneSkill = personality?.laneExploit ?? 0.65;
  if (laneDistanceMeters > 0.7) {
    score += Math.min(2.8, laneDistanceMeters) * 9.5 * laneSkill;
  }

  // Slight preference matching personality for shot style.
  if (shotKind === 'takeout') score += (aggr - 0.5) * 16;
  if (shotKind === 'draw' || shotKind === 'freeze') score += ((personality?.drawWeight ?? 0.7) - 0.5) * 14;
  if (shotKind === 'guard' && stoneIndexInEnd <= 6) score += 10;

  // Avoid wasting the final hammer stone on a guard when behind!
  if (stonesRemaining[team] <= 1 && hammer === team && shotKind === 'guard') {
    score -= 80;
  }

  return score;
}

function hasFrontGuardCover(targetStone, stones) {
  for (let i = 0; i < stones.length; i += 1) {
    const s = stones[i];
    if (!s.inPlay || s.id === targetStone.id) continue;
    if (s.x < targetStone.x - 40 && s.x > SHEET.farHogX && Math.abs(s.y - targetStone.y) < 42) {
      return true;
    }
  }
  return false;
}

// Generate candidate shots across draws, freezes, takeouts, guards, and lane-riding corridors.
function buildCandidateList({ stones, iceMemory, rinkIce, team, stoneIndexInEnd }) {
  const opp = team === TEAM_PLAYER ? TEAM_RIVAL : TEAM_PLAYER;
  const candidates = [];
  const curl = rinkIce?.curlStrength ?? 1.0;

  // A. Draws to button and key spots in the house (both turns).
  const drawTargets = [
    { x: HOUSE.x, y: HOUSE.y, w: 0.42, label: 'button', kind: 'draw' },
    { x: HOUSE.x - 24, y: HOUSE.y - 16, w: 0.38, label: 'top-4 high', kind: 'draw' },
    { x: HOUSE.x - 24, y: HOUSE.y + 16, w: 0.38, label: 'top-4 low', kind: 'draw' },
    { x: HOUSE.x + 18, y: HOUSE.y, w: 0.46, label: 'back button', kind: 'draw' },
    { x: HOUSE.x - 10, y: HOUSE.y - 68, w: 0.42, label: 'upper 8-foot', kind: 'draw' },
    { x: HOUSE.x - 10, y: HOUSE.y + 68, w: 0.42, label: 'lower 8-foot', kind: 'draw' },
  ];

  for (let i = 0; i < drawTargets.length; i += 1) {
    const t = drawTargets[i];
    for (const spin of [1, -1]) {
      const aimAngle = aimTowardPoint(t.x, t.y, spin, t.w, curl);
      candidates.push({
        kind: t.kind,
        label: t.label,
        aimAngle,
        weight: t.w,
        spin,
        sweepPlan: { startX: SHEET.nearHogX + 90, endX: HOUSE.x - 60, intensity: 0.72 },
      });
      // Also include an unswept version for sharper curl around guards.
      candidates.push({
        kind: t.kind,
        label: t.label,
        aimAngle,
        weight: clamp(t.w + 0.04, 0.25, 0.56),
        spin,
        sweepPlan: null,
      });
    }
  }

  // B. Lane-riding candidates targeting active remembered corridors!
  if (iceMemory) {
    const corridors = iceMemory.findRideableCorridors();
    for (let i = 0; i < corridors.length; i += 1) {
      const c = corridors[i];
      for (const spin of [1, -1]) {
        const aimAngle = aimTowardPoint(c.x, c.y, spin, 0.36, curl * 0.7);
        candidates.push({
          kind: 'lane',
          label: c.owner === opp ? 'rival lane ride' : 'own lane ride',
          aimAngle,
          weight: 0.35,
          spin,
          sweepPlan: { startX: SHEET.nearHogX + 40, endX: HOUSE.x - 35, intensity: 0.85 },
        });
      }
    }
  }

  // C. Takeouts & Freezes against opponent stones currently in play.
  const oppStones = stones
    .filter((s) => s.inPlay && s.team === opp)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))
    .slice(0, 4);

  for (let i = 0; i < oppStones.length; i += 1) {
    const target = oppStones[i];
    const isProtectedFGZ = stoneIndexInEnd <= FGZ.maxProtectedThrows && isStoneInFGZ(target);

    if (!isProtectedFGZ) {
      // Controlled Hit & Peel candidates.
      for (const w of [0.74, 0.89]) {
        const spin = target.y >= SHEET.centerY ? -1 : 1;
        const aimAngle = aimTowardPoint(target.x, target.y, spin, w, curl);
        candidates.push({
          kind: 'takeout',
          label: w > 0.82 ? 'peel' : 'hit',
          aimAngle,
          weight: w,
          spin,
          sweepPlan: { startX: SHEET.nearHogX + 60, endX: target.x - 70, intensity: 0.82 },
          targetStoneId: target.id,
        });
      }
    }

    // Freeze onto opponent's house stone (legal even during FGZ!).
    if (isPointInHouse(target.x, target.y, STONE.radius)) {
      const freezeX = target.x - STONE.diameter;
      const spin = target.y >= SHEET.centerY ? 1 : -1;
      const aimAngle = aimTowardPoint(freezeX, target.y, spin, 0.54, curl);
      candidates.push({
        kind: 'freeze',
        label: 'freeze',
        aimAngle,
        weight: 0.52,
        spin,
        sweepPlan: { startX: SHEET.farHogX - 80, endX: freezeX - 30, intensity: 0.78 },
        targetStoneId: target.id,
      });
    }
  }

  // D. Guards & Lane-paving guards.
  const guardSpots = [
    { x: SHEET.farHogX + 108, y: SHEET.centerY, w: 0.19, label: 'centre guard' },
    { x: SHEET.farHogX + 116, y: SHEET.centerY - 56, w: 0.21, label: 'upper guard' },
    { x: SHEET.farHogX + 116, y: SHEET.centerY + 56, w: 0.21, label: 'lower guard' },
  ];
  for (let i = 0; i < guardSpots.length; i += 1) {
    const g = guardSpots[i];
    const spin = g.y >= SHEET.centerY ? -1 : 1;
    const aimAngle = aimTowardPoint(g.x, g.y, spin, g.w, curl);
    candidates.push({
      kind: 'guard',
      label: g.label,
      aimAngle,
      weight: g.w,
      spin,
      // Guards deliberately sweep to pave a gleaming road ahead of the house!
      sweepPlan: { startX: SHEET.nearHogX + 80, endX: g.x - 50, intensity: 0.88 },
    });
  }

  return candidates;
}

// Fine-tune a promising candidate by testing slight aim/weight nudges for crisp accuracy.
function refineCandidate({ candidate, stones, iceMemory, rinkIce, team, hammer, stonesRemaining, stoneIndexInEnd, personality, preSnapshot }) {
  let best = candidate;
  const nudges = [
    { da: -0.018, dw: 0 },
    { da: 0.018, dw: 0 },
    { da: 0, dw: -0.04 },
    { da: 0, dw: 0.04 },
    { da: -0.010, dw: 0.025 },
    { da: 0.010, dw: -0.025 },
  ];

  for (let i = 0; i < nudges.length; i += 1) {
    const aimAngle = clamp(candidate.aimAngle + nudges[i].da, -0.32, 0.32);
    const weight = clamp(candidate.weight + nudges[i].dw, 0.06, 0.98);
    const rollout = simulateShotRollout({
      stones,
      iceMemory,
      rinkIce,
      team,
      aimAngle,
      weight,
      spin: candidate.spin,
      sweepPlan: candidate.sweepPlan,
      sampleInterval: 18,
    });
    const score = evaluateBoardState({
      stones: rollout.stones,
      thrown: rollout.thrown,
      preSnapshot,
      team,
      hammer,
      stonesRemaining,
      stoneIndexInEnd,
      personality,
      shotKind: candidate.kind,
      laneDistanceMeters: rollout.laneDistanceMeters,
      hogViolation: rollout.hogViolation,
    });
    if (score > best.score) {
      best = {
        ...candidate,
        aimAngle,
        weight,
        score,
        rollout,
      };
    }
  }
  return best;
}

// Main AI Skip decision function: searches candidates with real physics + lane memory,
// applies rival personality & controlled difficulty noise, and returns the chosen shot + speech callout.
export function chooseAiShot({
  stones,
  iceMemory,
  rink,
  rival,
  hammer,
  stonesRemaining,
  stoneIndexInEnd,
  rng,
}) {
  const preSnapshot = capturePreShotSnapshot(stones);
  const candidates = buildCandidateList({
    stones,
    iceMemory,
    rinkIce: rink.ice,
    team: TEAM_RIVAL,
    stoneIndexInEnd,
  });

  const scored = [];
  for (let i = 0; i < candidates.length; i += 1) {
    const c = candidates[i];
    const rollout = simulateShotRollout({
      stones,
      iceMemory,
      rinkIce: rink.ice,
      team: TEAM_RIVAL,
      aimAngle: c.aimAngle,
      weight: c.weight,
      spin: c.spin,
      sweepPlan: c.sweepPlan,
      sampleInterval: 20,
    });
    const score = evaluateBoardState({
      stones: rollout.stones,
      thrown: rollout.thrown,
      preSnapshot,
      team: TEAM_RIVAL,
      hammer,
      stonesRemaining,
      stoneIndexInEnd,
      personality: rival,
      shotKind: c.kind,
      laneDistanceMeters: rollout.laneDistanceMeters,
      hogViolation: rollout.hogViolation,
    });
    scored.push({ ...c, score, rollout });
  }

  scored.sort((a, b) => b.score - a.score);

  // Refine the top 3 candidates for genuine curling precision.
  let best = scored[0];
  const topCount = Math.min(3, scored.length);
  for (let i = 0; i < topCount; i += 1) {
    const refined = refineCandidate({
      candidate: scored[i],
      stones,
      iceMemory,
      rinkIce: rink.ice,
      team: TEAM_RIVAL,
      hammer,
      stonesRemaining,
      stoneIndexInEnd,
      personality: rival,
      preSnapshot,
    });
    if (refined.score > best.score) best = refined;
  }

  // Apply realistic human skip execution noise scaled by rival precision.
  const noise = rival.precisionNoise ?? 0.014;
  const aimNoise = rng ? rng.gaussian(noise * 0.72) : 0;
  const weightNoise = rng ? rng.gaussian(noise * 1.15) : 0;

  const finalAim = clamp(best.aimAngle + aimNoise, -0.32, 0.32);
  const finalWeight = clamp(best.weight + weightNoise, 0.08, 0.98);
  const sweepSkill = rival.sweepingSkill ?? 0.75;
  const sweepPlan = best.sweepPlan
    ? { ...best.sweepPlan, intensity: clamp(best.sweepPlan.intensity * (0.75 + sweepSkill * 0.3), 0.45, 1.0) }
    : null;

  // Choose expressive speech callout matching shot type and lane usage.
  let callKey = best.kind;
  if (best.rollout && best.rollout.laneDistanceMeters > 1.0 && callKey !== 'takeout') {
    callKey = 'lane';
  }
  const callText = rival.calls?.[callKey] || `${rival.name.split(' ')[0]} calls: ${best.label}`;

  return {
    kind: best.kind,
    label: best.label,
    aimAngle: finalAim,
    weight: finalWeight,
    spin: best.spin,
    sweepPlan,
    callText,
    expectedScore: best.score,
    weightBand: getWeightBand(finalWeight).label,
  };
}

// Generate the 3 interactive Shot-Call Cards for the player's turn:
// 1) DRAW TO THE BUTTON   2) TAKEOUT   3) GUARD THE LANE
// Each card holds a real physics-computed aim/weight/spin preset and a concise tactical risk line.
export function buildPlayerShotCards({
  stones,
  iceMemory,
  rinkIce,
  hammer,
  stonesRemaining,
  stoneIndexInEnd,
}) {
  const preSnapshot = capturePreShotSnapshot(stones);
  const candidates = buildCandidateList({
    stones,
    iceMemory,
    rinkIce,
    team: TEAM_PLAYER,
    stoneIndexInEnd,
  });

  const evalFor = (filterFn, fallbackKind) => {
    let subset = candidates.filter(filterFn);
    if (subset.length === 0) subset = candidates.filter((c) => c.kind === fallbackKind);
    if (subset.length === 0) subset = candidates;

    let best = null;
    for (let i = 0; i < subset.length; i += 1) {
      const c = subset[i];
      const rollout = simulateShotRollout({
        stones,
        iceMemory,
        rinkIce,
        team: TEAM_PLAYER,
        aimAngle: c.aimAngle,
        weight: c.weight,
        spin: c.spin,
        sweepPlan: null, // Preview matches unswept base throw before player sweeps
        sampleInterval: 22,
      });
      const score = evaluateBoardState({
        stones: rollout.stones,
        thrown: rollout.thrown,
        preSnapshot,
        team: TEAM_PLAYER,
        hammer,
        stonesRemaining,
        stoneIndexInEnd,
        personality: { aggression: 0.6, drawWeight: 0.8, laneExploit: 0.85 },
        shotKind: c.kind,
        laneDistanceMeters: rollout.laneDistanceMeters,
        hogViolation: rollout.hogViolation,
      });
      if (!best || score > best.score) {
        best = { ...c, score, rollout };
      }
    }
    return best;
  };

  // Card 1: DRAW TO THE BUTTON (draws, freezes, lane-rides)
  const bestDraw = evalFor((c) => c.kind === 'draw' || c.kind === 'lane' || c.kind === 'freeze', 'draw');
  const drawLaneNote = bestDraw && bestDraw.rollout.laneDistanceMeters > 0.8
    ? 'Rides lane · Risk: heavy carry'
    : 'Soft curl · Risk: wide if unswept';

  // Card 2: TAKEOUT (takeouts against legal targets; falls back to hit/freeze if house is empty)
  const oppInHouse = stones.some((s) => s.inPlay && s.team === TEAM_RIVAL && isPointInHouse(s.x, s.y, STONE.radius));
  const bestHit = evalFor((c) => c.kind === 'takeout', 'freeze');
  const hitSubtitle = oppInHouse
    ? (stoneIndexInEnd <= FGZ.maxProtectedThrows ? 'House target · Risk: FGZ guards!' : 'Clear gold · Risk: roll out')
    : 'Open house · Risk: wastes hammer';

  // Card 3: GUARD THE LANE (guards that protect the rings & pave a lane)
  const bestGuard = evalFor((c) => c.kind === 'guard', 'draw');
  const guardSubtitle = stoneIndexInEnd <= 6
    ? 'Paves scarlet lane · Risk: rival rides it'
    : 'Blocks draw · Risk: short of hog';

  const makeCard = (id, title, shortKey, pick, riskText, accent) => {
    const aimAngle = pick ? pick.aimAngle : 0;
    const weight = pick ? pick.weight : 0.42;
    const spin = pick ? pick.spin : 1;
    const band = getWeightBand(weight).label;
    return {
      id,
      title,
      shortKey,
      aimAngle,
      weight,
      spin,
      band,
      riskText,
      accent,
    };
  };

  return [
    makeCard('draw', 'DRAW TO THE BUTTON', '1', bestDraw, drawLaneNote, '#45a365'),
    makeCard('takeout', 'TAKEOUT', '2', bestHit, hitSubtitle, '#d9483b'),
    makeCard('guard', 'GUARD THE LANE', '3', bestGuard, guardSubtitle, '#e0a81c'),
  ];
}
