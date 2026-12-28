// Curling match rules, scoring, Free Guard Zone, hog-line enforcement, hammer logic,
// and consequence banner synthesis for THE ICE REMEMBERS.

import {
  FGZ,
  HOUSE,
  RULES,
  SHEET,
  STONE,
  TEAM_PLAYER,
  TEAM_RIVAL,
  TEAMS,
} from './config.js';
import { distanceToButton, isPointInHouse, isStoneInFGZ } from './physics.js';

// Score the current house: stones touching or inside the 12-foot ring qualify.
// The team with the stone closest to the button scores 1 point for each of its stones
// closer than the opponent's best stone.
export function scoreHouse(stones) {
  const inHouse = [];
  for (let i = 0; i < stones.length; i += 1) {
    const s = stones[i];
    if (!s.inPlay) continue;
    const dist = distanceToButton(s);
    if (dist <= HOUSE.r12 + STONE.radius) {
      inHouse.push({ stone: s, dist });
    }
  }

  inHouse.sort((a, b) => a.dist - b.dist);

  if (inHouse.length === 0) {
    return {
      winner: -1,
      points: 0,
      countingStones: [],
      shotRock: null,
      closestByTeam: [null, null],
      ranked: [],
      caliperTargets: [],
    };
  }

  const closestByTeam = [null, null];
  for (let i = 0; i < inHouse.length; i += 1) {
    const entry = inHouse[i];
    if (!closestByTeam[entry.stone.team]) {
      closestByTeam[entry.stone.team] = entry;
    }
  }

  const leader = inHouse[0];
  const winner = leader.stone.team;
  const opp = winner === TEAM_PLAYER ? TEAM_RIVAL : TEAM_PLAYER;
  const oppBestDist = closestByTeam[opp] ? closestByTeam[opp].dist : Infinity;

  const countingStones = [];
  for (let i = 0; i < inHouse.length; i += 1) {
    const entry = inHouse[i];
    if (entry.stone.team === winner && entry.dist < oppBestDist - 0.01) {
      countingStones.push(entry);
    } else if (entry.dist >= oppBestDist - 0.01) {
      break;
    }
  }

  // Caliper measurement targets: compare the leader against the opponent's best stone,
  // or the top two stones when within 3.5m of the button.
  const caliperTargets = [];
  if (closestByTeam[TEAM_PLAYER] && closestByTeam[TEAM_RIVAL]) {
    caliperTargets.push(closestByTeam[TEAM_PLAYER], closestByTeam[TEAM_RIVAL]);
    caliperTargets.sort((a, b) => a.dist - b.dist);
  } else if (inHouse.length >= 1) {
    caliperTargets.push(inHouse[0]);
    if (inHouse.length >= 2) caliperTargets.push(inHouse[1]);
  }

  return {
    winner,
    points: countingStones.length,
    countingStones,
    shotRock: leader,
    closestByTeam,
    ranked: inHouse,
    caliperTargets,
  };
}

// Capture a stone snapshot before a throw so FGZ violations and shot deltas can be evaluated accurately.
export function capturePreShotSnapshot(stones) {
  const houseBefore = scoreHouse(stones);
  return {
    houseBefore,
    stones: stones.map((s) => ({
      id: s.id,
      team: s.team,
      x: s.x,
      y: s.y,
      angle: s.angle,
      inPlay: s.inPlay,
      inFGZ: isStoneInFGZ(s),
      inHouse: s.inPlay && isPointInHouse(s.x, s.y, STONE.radius),
    })),
  };
}

// Check and enforce hog-line and Free Guard Zone rules, then generate the dramatic consequence banner
// and running shot-log entry after every thrown stone settles.
export function resolveShotOutcome({
  stones,
  thrown,
  preSnapshot,
  stoneIndexInEnd, // 1-based index (1..16)
  carryDeltaMeters = 0,
  rivalName = 'Rival',
}) {
  const throwingTeam = thrown.team;
  const oppTeam = throwingTeam === TEAM_PLAYER ? TEAM_RIVAL : TEAM_PLAYER;
  const actorLabel = throwingTeam === TEAM_PLAYER ? 'YOU' : rivalName.split(' ')[0].toUpperCase();
  const oppClub = TEAMS[oppTeam].club;
  const ownClub = TEAMS[throwingTeam].club;

  // 1. Check Free Guard Zone (first 4 stones total of the end).
  // If an opponent stone that started in the FGZ is now out of play, restore pre-shot positions
  // of all previously placed stones and remove the illegally thrown stone!
  let fgzViolation = false;
  if (stoneIndexInEnd <= FGZ.maxProtectedThrows) {
    for (let i = 0; i < preSnapshot.stones.length; i += 1) {
      const prev = preSnapshot.stones[i];
      if (!prev.inPlay || !prev.inFGZ || prev.team !== oppTeam) continue;
      const curr = stones.find((s) => s.id === prev.id);
      if (!curr || !curr.inPlay) {
        fgzViolation = true;
        break;
      }
    }
  }

  if (fgzViolation) {
    // Restore pre-shot stones and remove thrown stone.
    for (let i = 0; i < preSnapshot.stones.length; i += 1) {
      const prev = preSnapshot.stones[i];
      const curr = stones.find((s) => s.id === prev.id);
      if (curr) {
        curr.x = prev.x;
        curr.y = prev.y;
        curr.vx = 0;
        curr.vy = 0;
        curr.angle = prev.angle;
        curr.inPlay = prev.inPlay;
        curr.removedReason = null;
      }
    }
    thrown.inPlay = false;
    thrown.vx = 0;
    thrown.vy = 0;
    thrown.removedReason = 'fgz';

    return {
      fgzViolation: true,
      hogViolation: false,
      bannerTitle: 'FREE GUARD ZONE VIOLATION!',
      bannerSub: `${oppClub} guard restored · thrown stone removed (first ${FGZ.maxProtectedThrows} stones)`,
      bannerTone: 'warning',
      logLine: `${actorLabel}: FGZ foul — ${oppClub.toLowerCase()} guard restored`,
      isBigShot: true,
      removedOppCount: 0,
      removedOwnCount: 1,
      houseAfter: scoreHouse(stones),
    };
  }

  // 2. Check Hog-Line Violation: stone failed to clear the far hog line and did not touch any other stone.
  const hogViolation = thrown.inPlay && !thrown.crossedHog && !thrown.touchedOther;
  if (hogViolation) {
    thrown.inPlay = false;
    thrown.vx = 0;
    thrown.vy = 0;
    thrown.removedReason = 'hog';
    return {
      fgzViolation: false,
      hogViolation: true,
      bannerTitle: 'HOGGED — STONE REMOVED!',
      bannerSub: `${actorLabel} stopped short of the far hog line`,
      bannerTone: 'warning',
      logLine: `${actorLabel}: Hog-line violation — stone pulled`,
      isBigShot: false,
      removedOppCount: 0,
      removedOwnCount: 1,
      houseAfter: scoreHouse(stones),
    };
  }

  // 3. Measure tactical consequences: takeouts, house changes, button shots, freezes, lane carries, edge kicks.
  let removedOppCount = 0;
  let removedOwnCount = 0;
  for (let i = 0; i < preSnapshot.stones.length; i += 1) {
    const prev = preSnapshot.stones[i];
    if (!prev.inPlay) continue;
    const curr = stones.find((s) => s.id === prev.id);
    if (!curr || !curr.inPlay) {
      if (prev.team === oppTeam) removedOppCount += 1;
      else removedOwnCount += 1;
    }
  }

  const houseBefore = preSnapshot.houseBefore;
  const houseAfter = scoreHouse(stones);

  const thrownDist = thrown.inPlay ? distanceToButton(thrown) : Infinity;
  const thrownInHouse = thrown.inPlay && isPointInHouse(thrown.x, thrown.y, STONE.radius);
  const thrownInFGZ = thrown.inPlay && isStoneInFGZ(thrown);
  const thrownIsShotRock = thrown.inPlay && houseAfter.shotRock && houseAfter.shotRock.stone.id === thrown.id;
  const stoleShotRock = thrownIsShotRock && houseBefore.winner !== throwingTeam;
  const laneMeters = thrown.laneDistancePx / SHEET.pixelsPerMeter;
  const significantCarry = carryDeltaMeters >= 0.65 && laneMeters >= 0.9;
  const rodeOppLane = significantCarry && thrown.laneTeamRidden === oppTeam;
  const rodeOwnLane = significantCarry && thrown.laneTeamRidden === throwingTeam;

  // Check for a tight freeze onto an existing stone in the house.
  let frozeOntoStone = false;
  if (thrownInHouse) {
    for (let i = 0; i < stones.length; i += 1) {
      const other = stones[i];
      if (!other.inPlay || other.id === thrown.id) continue;
      if (Math.hypot(other.x - thrown.x, other.y - thrown.y) <= STONE.diameter + 8) {
        frozeOntoStone = true;
        break;
      }
    }
  }

  let bannerTitle = '';
  let bannerSub = '';
  let bannerTone = throwingTeam === TEAM_PLAYER ? 'scarlet' : 'gold';
  let isBigShot = false;

  const carryText = `+${carryDeltaMeters.toFixed(1)}m`;

  if (removedOppCount >= 2) {
    bannerTitle = `DOUBLE TAKEOUT! ${removedOppCount} ${oppClub} GONE`;
    bannerSub = rodeOwnLane || rodeOppLane
      ? `Rode the polished lane (${carryText} carry) into a devastating double`
      : `${actorLabel} clears the house · ${houseAfter.winner === -1 ? 'house open' : `${TEAMS[houseAfter.winner].club} lies ${houseAfter.points}`}`;
    isBigShot = true;
  } else if (removedOppCount === 1) {
    if (thrownIsShotRock && thrownInHouse) {
      bannerTitle = `HIT AND STICK! ${oppClub} REMOVED`;
      bannerSub = significantCarry
        ? `${rodeOppLane ? 'Stole rival lane' : 'Rode polished lane'} (${carryText}) and stuck for shot rock`
        : `${actorLabel} takes over shot rock · lies ${houseAfter.points}`;
      isBigShot = true;
    } else {
      bannerTitle = `TAKEOUT! ${oppClub} CLEARED`;
      bannerSub = thrown.inPlay
        ? `${actorLabel} rolled ${thrownInHouse ? 'inside the rings' : 'out to the edge'}`
        : `Clean peel — both stones out of play`;
      isBigShot = true;
    }
  } else if (significantCarry && (thrownIsShotRock || thrownDist < HOUSE.r4)) {
    const laneOwnerStr = rodeOppLane
      ? `${oppClub} LANE HIJACKED`
      : (throwingTeam === TEAM_PLAYER ? 'YOUR LANE CARRIED IT' : `${ownClub} LANE CARRIED IT`);
    bannerTitle = `${laneOwnerStr} ${carryText}${stoleShotRock ? ' — SHOT STOLEN!' : ' — TO THE BUTTON!'}`;
    bannerSub = `Polished ice cut friction & curl · ${(thrownDist / SHEET.pixelsPerMeter).toFixed(2)}m from the pin`;
    isBigShot = true;
  } else if (thrown.edgeKickCount > 0 && thrownInHouse) {
    bannerTitle = 'EDGE KICK! SCRAPED RIDGE HOOKED IT IN';
    bannerSub = `${actorLabel} caught a frosted lane edge and curled ${(thrownDist / SHEET.pixelsPerMeter).toFixed(2)}m from button`;
    isBigShot = true;
  } else if (thrownDist <= HOUSE.button + 10 && thrown.inPlay) {
    bannerTitle = stoleShotRock ? 'BURIED ON THE BUTTON — SHOT STOLEN!' : 'DEAD CENTER BUTTON!';
    bannerSub = `${actorLabel} draws within ${Math.round((thrownDist / SHEET.pixelsPerMeter) * 100)}cm of the pin`;
    isBigShot = true;
  } else if (frozeOntoStone && thrownIsShotRock) {
    bannerTitle = 'FROZEN TIGHT FOR SHOT ROCK!';
    bannerSub = `${actorLabel} locks onto the granite — tough takeout ahead`;
    isBigShot = true;
  } else if (thrownIsShotRock) {
    bannerTitle = stoleShotRock
      ? `${actorLabel} STEALS SHOT ROCK!`
      : `${ownClub} LIES ${houseAfter.points} IN THE HOUSE`;
    bannerSub = significantCarry
      ? `Polished lane added ${carryText} of extra glide`
      : `${(thrownDist / SHEET.pixelsPerMeter).toFixed(2)}m from the button`;
    isBigShot = stoleShotRock;
  } else if (thrownInFGZ) {
    const paved = thrown.sweptDistancePx > 80;
    bannerTitle = paved ? 'GUARD SET — NEW LANE PAVED!' : 'FRONT GUARD ESTABLISHED';
    bannerSub = paved
      ? `Brushed a fresh ${ownClub.toLowerCase()} road leading straight to the rings`
      : `Blocks the center approach in the Free Guard Zone`;
  } else if (!thrown.inPlay) {
    bannerTitle = thrown.removedReason === 'backline' ? 'HEAVY — THROUGH THE BACK LINE' : 'WIDE — TOUCHED THE SIDEBOARD';
    bannerSub = `${actorLabel} ran out of play${significantCarry ? ` (lane carried it ${carryText} too far!)` : ''}`;
    bannerTone = 'muted';
  } else if (thrownInHouse) {
    bannerTitle = `${ownClub} DRAWS INTO THE RINGS`;
    bannerSub = houseAfter.winner !== -1
      ? `${TEAMS[houseAfter.winner].club} currently lies ${houseAfter.points}`
      : 'Counting stone placed';
  } else {
    bannerTitle = `${actorLabel} COMES TO REST SHORT`;
    bannerSub = thrown.sweptDistancePx > 65 ? 'Polished ribbon left on the ice for later stones' : 'Open ice ahead of the rings';
    bannerTone = 'muted';
  }

  const logLine = `${actorLabel}: ${bannerTitle.replace(/!/g, '')}`;

  return {
    fgzViolation: false,
    hogViolation: false,
    bannerTitle,
    bannerSub,
    bannerTone,
    logLine,
    isBigShot,
    removedOppCount,
    removedOwnCount,
    houseAfter,
  };
}

// Match state manager: tracks 8 ends (+ extra ends if tied), hammer ownership,
// per-end scores, throw order, stones remaining, and running shot log.
export class MatchState {
  constructor(rink, rival) {
    this.rink = rink;
    this.rival = rival;
    this.reset(rink, rival);
  }

  reset(rink = this.rink, rival = this.rival, startingHammer = TEAM_PLAYER) {
    this.rink = rink;
    this.rival = rival;
    this.endNumber = 1;
    this.maxEnds = RULES.endsPerMatch;
    this.hammer = startingHammer;
    this.scores = [0, 0];
    // Each entry: { end, playerPts, rivalPts, hammerTeam }
    this.endHistory = [];
    this.stonesThrownInEnd = 0;
    this.stonesRemaining = [RULES.stonesPerTeam, RULES.stonesPerTeam];
    this.stones = [];
    this.shotLog = [];
    this.matchOver = false;
    this.matchWinner = -1;
    this.isExtraEnd = false;
    this.lastEndSummary = null;
    this.currentBanner = {
      title: `${rink.name.toUpperCase()}`,
      sub: `End 1 · Hammer: ${startingHammer === TEAM_PLAYER ? 'YOU' : rival.name} · Brush to pave remembered lanes`,
      tone: 'scarlet',
      timer: 5.0,
    };
  }

  // Team without hammer always throws odd stones (1, 3, 5...); team with hammer throws even stones (2, 4...16).
  getCurrentThrower() {
    const firstTeam = this.hammer === TEAM_PLAYER ? TEAM_RIVAL : TEAM_PLAYER;
    return this.stonesThrownInEnd % 2 === 0 ? firstTeam : this.hammer;
  }

  isEndComplete() {
    return this.stonesThrownInEnd >= RULES.totalStonesPerEnd;
  }

  // Record a thrown stone count for the current turn.
  consumeStoneForTeam(team) {
    this.stonesThrownInEnd += 1;
    this.stonesRemaining[team] = Math.max(0, this.stonesRemaining[team] - 1);
  }

  pushLog(line, team) {
    this.shotLog.unshift({
      end: this.endNumber,
      stone: this.stonesThrownInEnd,
      team,
      text: line,
    });
    if (this.shotLog.length > 18) this.shotLog.pop();
  }

  setBanner(title, sub, tone = 'scarlet', duration = 4.6) {
    this.currentBanner = {
      title,
      sub,
      tone,
      timer: duration,
    };
  }

  // Score the completed end, assign hammer for the next end, and check match completion.
  finalizeEnd() {
    const result = scoreHouse(this.stones);
    const pPts = result.winner === TEAM_PLAYER ? result.points : 0;
    const rPts = result.winner === TEAM_RIVAL ? result.points : 0;

    this.scores[TEAM_PLAYER] += pPts;
    this.scores[TEAM_RIVAL] += rPts;

    const prevHammer = this.hammer;
    // Standard curling hammer rule:
    // - Blank end (0-0): hammer team KEEPS hammer.
    // - Scored end: team that did NOT score receives hammer next end.
    if (result.winner === TEAM_PLAYER) {
      this.hammer = TEAM_RIVAL;
    } else if (result.winner === TEAM_RIVAL) {
      this.hammer = TEAM_PLAYER;
    }

    const entry = {
      end: this.endNumber,
      playerPts: pPts,
      rivalPts: rPts,
      hammerTeam: prevHammer,
      winner: result.winner,
      points: result.points,
    };
    this.endHistory.push(entry);
    this.lastEndSummary = {
      ...entry,
      houseResult: result,
      nextHammer: this.hammer,
    };

    const hammerLabel = this.hammer === TEAM_PLAYER ? 'YOU' : this.rival.name.split(' ')[0].toUpperCase();
    if (result.winner === -1) {
      this.setBanner(
        `END ${this.endNumber} BLANKED (0–0)`,
        `Hammer stays with ${hammerLabel} · Remembered lanes carry into End ${this.endNumber + 1}`,
        'muted',
        99,
      );
      this.pushLog(`End ${this.endNumber}: Blank end — hammer retained`, -1);
    } else {
      const stole = result.winner !== prevHammer;
      const winClub = TEAMS[result.winner].club;
      this.setBanner(
        `END ${this.endNumber} SCORED: +${result.points} ${winClub}${stole ? ' STEAL!' : ''}`,
        `Score YOU ${this.scores[0]}–${this.scores[1]} RIVAL · Hammer passes to ${hammerLabel}`,
        result.winner === TEAM_PLAYER ? 'scarlet' : 'gold',
        99,
      );
      this.pushLog(`End ${this.endNumber}: ${winClub} scores +${result.points}${stole ? ' (steal)' : ''}`, result.winner);
    }

    // Check if regulation ends are finished.
    if (this.endNumber >= this.maxEnds) {
      if (this.scores[TEAM_PLAYER] !== this.scores[TEAM_RIVAL]) {
        this.matchOver = true;
        this.matchWinner = this.scores[TEAM_PLAYER] > this.scores[TEAM_RIVAL] ? TEAM_PLAYER : TEAM_RIVAL;
      } else {
        // Tied after 8 ends: extra end!
        this.isExtraEnd = true;
      }
    }

    return this.lastEndSummary;
  }

  // Advance to the next end (clearing stones, keeping remembered lanes decayed by IceMemory).
  beginNextEnd(iceMemory) {
    if (this.matchOver) return;
    this.endNumber += 1;
    this.stonesThrownInEnd = 0;
    this.stonesRemaining = [RULES.stonesPerTeam, RULES.stonesPerTeam];
    this.stones = [];
    this.lastEndSummary = null;
    if (iceMemory) {
      iceMemory.endRibbon();
      iceMemory.decayBetweenEnds(this.rink.laneDecay);
    }
    const hammerName = this.hammer === TEAM_PLAYER ? 'YOU' : this.rival.name.split(' ')[0].toUpperCase();
    const endLabel = this.endNumber > RULES.endsPerMatch ? `EXTRA END ${this.endNumber}` : `END ${this.endNumber}`;
    this.setBanner(
      `${endLabel} · HAMMER: ${hammerName}`,
      `Prior lanes still gleam on the ice (${iceMemory ? iceMemory.totalLanesPainted : 0} remembered)`,
      this.hammer === TEAM_PLAYER ? 'scarlet' : 'gold',
      3.8,
    );
  }
}
