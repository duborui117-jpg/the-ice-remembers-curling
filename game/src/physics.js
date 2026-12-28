// Fixed-timestep curling stone physics engine for THE ICE REMEMBERS.
// Simulates pebbled-ice friction, late-breaking curl, elastic stone-stone collisions,
// active sweeping glide, and real-time reading/writing of the IceMemory lane field.
// Also provides exact read-only trajectory rollouts so the aiming preview and AI skip
// match real gameplay physics identically.

import {
  FGZ,
  HOUSE,
  PHYSICS,
  SHEET,
  STEP,
  STONE,
  SWEEP,
  weightToSpeed,
} from './config.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

let nextStoneUid = 1;

export function createStone({
  id = null,
  team,
  x,
  y,
  vx = 0,
  vy = 0,
  spin = 1,
  angle = 0,
  endNumber = 1,
  stoneNumber = 1,
}) {
  return {
    id: id ?? nextStoneUid++,
    team,
    x,
    y,
    vx,
    vy,
    spin, // +1 = in-turn (clockwise, curls downward/+Y), -1 = out-turn (CCW, curls upward/-Y)
    angle,
    inPlay: true,
    crossedHog: x >= SHEET.farHogX + STONE.radius,
    touchedOther: false,
    removedReason: null,
    endNumber,
    stoneNumber,
    // Lane-memory telemetry tracked during this stone's throw.
    laneDistancePx: 0,
    laneTeamRidden: -1,
    scarletLanePx: 0,
    goldLanePx: 0,
    edgeKickCount: 0,
    edgeKickTotal: 0,
    sweptDistancePx: 0,
    peakSpeed: Math.hypot(vx, vy),
    trail: [{ x, y }],
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({
    ...s,
    trail: s.trail ? s.trail.slice(-2) : [],
  }));
}

export function isPointInHouse(x, y, margin = STONE.radius) {
  const dx = x - HOUSE.x;
  const dy = y - HOUSE.y;
  return dx * dx + dy * dy <= (HOUSE.r12 + margin) * (HOUSE.r12 + margin);
}

export function isStoneInFGZ(stone) {
  if (!stone.inPlay) return false;
  if (stone.x < FGZ.minX + STONE.radius || stone.x > FGZ.maxX) return false;
  return !isPointInHouse(stone.x, stone.y, STONE.radius);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y);
}

// Launch a newly thrown stone from the hack along aimAngle with normalized weight & spin.
export function createThrownStone({ team, aimAngle, weight, spin, endNumber, stoneNumber, id = null }) {
  const speed = weightToSpeed(weight);
  const clampedAngle = clamp(aimAngle, -0.34, 0.34);
  const vx = Math.cos(clampedAngle) * speed;
  const vy = Math.sin(clampedAngle) * speed;
  return createStone({
    id,
    team,
    x: SHEET.deliveryX,
    y: SHEET.centerY + Math.sin(clampedAngle) * 14,
    vx,
    vy,
    spin: spin >= 0 ? 1 : -1,
    angle: clampedAngle,
    endNumber,
    stoneNumber,
  });
}

// Step the physics simulation by one fixed timestep `dt`.
// Returns an events object containing collisions, edge kicks, out-of-play removals, and motion state.
export function stepPhysics({
  stones,
  activeStone,
  iceMemory,
  rinkIce,
  sweeping = false,
  sweepIntensity = 1.0,
  recordMemory = true,
  dt = STEP,
}) {
  const events = {
    collisions: [],
    edgeKicks: [],
    removedOut: [],
    anyMoving: false,
    activeSpeed: 0,
    sweptThisStep: false,
  };

  const pebbleFriction = rinkIce?.pebbleFriction ?? 1.0;
  const rinkCurl = rinkIce?.curlStrength ?? 1.0;

  // 1. Apply ice friction, lane-memory modulation, active sweeping, and curling lateral acceleration.
  for (let i = 0; i < stones.length; i += 1) {
    const s = stones[i];
    if (!s.inPlay) continue;

    const speed = Math.hypot(s.vx, s.vy);
    if (speed < STONE.stopSpeed) {
      s.vx = 0;
      s.vy = 0;
      continue;
    }

    events.anyMoving = true;
    if (s.peakSpeed < speed) s.peakSpeed = speed;

    const dirX = s.vx / speed;
    const dirY = s.vy / speed;
    // Perpendicular vector pointing to the right of travel (+Y when travelling +X).
    const perpX = -dirY;
    const perpY = dirX;

    const isThrownAndSwept = sweeping && activeStone && s.id === activeStone.id && s.x >= SHEET.nearHogX - 40 && s.x <= SHEET.teeX + 120;

    // Sample THE ICE MEMORY lane field at the stone's position!
    const sample = iceMemory ? iceMemory.sampleAt(s.x, s.y) : {
      polish: 0,
      teamBias: 0,
      owner: -1,
      ridge: 0,
      gradX: 0,
      gradY: 0,
      edgeStrength: 0,
    };

    // Friction reduction from remembered lane + active sweeping.
    let frictionMult = pebbleFriction * (1 - sample.polish * PHYSICS.laneFrictionReduction);
    let curlMult = rinkCurl * (1 - sample.polish * PHYSICS.laneCurlReduction);

    if (isThrownAndSwept) {
      const eff = clamp(sweepIntensity, 0.25, 1.0);
      frictionMult *= 1 - (1 - PHYSICS.sweepFrictionFactor) * eff;
      curlMult *= 1 - (1 - PHYSICS.sweepCurlFactor) * eff;
      s.sweptDistancePx += speed * dt;
      events.sweptThisStep = true;

      if (iceMemory && recordMemory) {
        iceMemory.paintBrushstroke(
          s.x,
          s.y,
          s.vx,
          s.vy,
          s.team,
          eff,
          dt,
          s.endNumber,
          s.stoneNumber,
          true,
        );
      }
    } else if (iceMemory && recordMemory && speed > 45) {
      iceMemory.paintNaturalTrack(s.x, s.y, dt);
    }

    // Track lane riding distance for consequence banners and tactical feedback.
    if (sample.polish >= PHYSICS.laneMinCarryTrack) {
      const stepDist = speed * dt;
      s.laneDistancePx += stepDist * clamp(sample.polish * 1.35, 0.35, 1.0);
      if (sample.owner === 0) s.scarletLanePx += stepDist;
      else if (sample.owner === 1) s.goldLanePx += stepDist;
      if (s.scarletLanePx > s.goldLanePx) s.laneTeamRidden = 0;
      else if (s.goldLanePx > s.scarletLanePx) s.laneTeamRidden = 1;
    }

    // Deceleration along velocity vector.
    const decel = (PHYSICS.baseDecel + speed * speed * PHYSICS.speedDrag) * frictionMult;
    const nextSpeed = Math.max(0, speed - decel * dt);

    // Authentic curling curl: lateral acceleration grows stronger as the stone slows down!
    const slowFactor = speed < PHYSICS.lateCurlThreshold
      ? 1 + (1 - speed / PHYSICS.lateCurlThreshold) * (PHYSICS.lateCurlBoost - 1)
      : 0.72 + 0.28 * (PHYSICS.lateCurlThreshold / speed);
    const speedFadeOut = clamp(speed / 34, 0, 1);
    let lateralAccel = s.spin * PHYSICS.baseCurlAccel * curlMult * slowFactor * speedFadeOut;

    // Rough scraped lane-edge kick!
    // When a stone crosses a steep polish ridge orthogonally, the frost berm grabs one side
    // of the running band and kicks the stone into extra lateral curl.
    if (sample.edgeStrength > PHYSICS.laneEdgeThreshold && speed > 28 && speed < 440) {
      const crossGrad = sample.gradX * perpX + sample.gradY * perpY;
      // Kick away from the ridge / amplifying the stone's spin as it catches the rough edge.
      const kickSign = Math.abs(crossGrad) > 0.04 ? (crossGrad > 0 ? -1 : 1) : s.spin;
      const kick = kickSign * PHYSICS.laneEdgeKickStrength * sample.edgeStrength * clamp(1 - sample.polish * 0.45, 0.35, 1.0);
      lateralAccel += kick;
      s.edgeKickTotal += Math.abs(kick) * dt;
      if (Math.abs(kick) > 12 && (s.edgeKickCount === 0 || s.edgeKickTotal > (s.edgeKickCount + 1) * 14)) {
        s.edgeKickCount += 1;
        events.edgeKicks.push({
          stoneId: s.id,
          x: s.x,
          y: s.y,
          strength: sample.edgeStrength,
          kickSign,
        });
      }
    }

    // Update velocity with deceleration + lateral curl.
    const newVx = dirX * nextSpeed + perpX * lateralAccel * dt;
    const newVy = dirY * nextSpeed + perpY * lateralAccel * dt;

    // Cap tiny speed spikes from lateral curl so stone still cleanly decelerates to rest.
    const combinedSpeed = Math.hypot(newVx, newVy);
    if (combinedSpeed > nextSpeed && nextSpeed > 0) {
      const scale = nextSpeed / combinedSpeed;
      s.vx = newVx * scale;
      s.vy = newVy * scale;
    } else {
      s.vx = newVx;
      s.vy = newVy;
    }

    // Advance position and rotate handle with authentic slow curling spin.
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * (0.55 + speed * 0.0045) * dt * 2.1;

    // Record compact trail breadcrumbs.
    if (recordMemory && s.trail) {
      const lastPt = s.trail[s.trail.length - 1];
      if (!lastPt || Math.hypot(s.x - lastPt.x, s.y - lastPt.y) > 9) {
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 90) s.trail.shift();
      }
    }

    // Track whether the stone has cleared the far hog line.
    if (!s.crossedHog && s.x - STONE.radius >= SHEET.farHogX) {
      s.crossedHog = true;
    }

    // Out-of-bounds checks: touching sideboards or completely crossing the back line.
    const hitSideboard = s.y - STONE.radius <= SHEET.top + 2 || s.y + STONE.radius >= SHEET.bottom - 2;
    const crossedBackLine = s.x - STONE.radius > SHEET.backX;
    if (hitSideboard || crossedBackLine) {
      s.inPlay = false;
      s.vx = 0;
      s.vy = 0;
      s.removedReason = hitSideboard ? 'sideboard' : 'backline';
      events.removedOut.push({
        stone: s,
        reason: s.removedReason,
        x: s.x,
        y: s.y,
      });
    }
  }

  // 2. Resolve elastic stone-stone collisions (two passes for clean multi-stone chains).
  const minDist = STONE.diameter;
  const minDistSq = minDist * minDist;

  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < stones.length; i += 1) {
      const a = stones[i];
      if (!a.inPlay) continue;
      for (let j = i + 1; j < stones.length; j += 1) {
        const b = stones[j];
        if (!b.inPlay) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minDistSq || distSq < 1e-8) continue;

        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;

        // Positional overlap separation.
        const overlap = (minDist - dist) * 0.505;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        // Relative velocity along contact normal.
        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal > 0) continue;

        const impulse = -(1 + STONE.restitution) * velAlongNormal * 0.5;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;

        // Subtle tangential gear spin transfer.
        const tx = -ny;
        const ty = nx;
        const velTangential = rvx * tx + rvy * ty;
        if (Math.abs(velTangential) > 20) {
          b.spin = velTangential > 0 ? -1 : 1;
        }

        a.touchedOther = true;
        b.touchedOther = true;
        events.anyMoving = true;

        const impactSpeed = Math.abs(velAlongNormal);
        if (impactSpeed > 18) {
          events.collisions.push({
            aId: a.id,
            bId: b.id,
            aTeam: a.team,
            bTeam: b.team,
            x: (a.x + b.x) * 0.5,
            y: (a.y + b.y) * 0.5,
            impulse: impactSpeed,
          });
        }
      }
    }
  }

  if (activeStone && activeStone.inPlay) {
    events.activeSpeed = Math.hypot(activeStone.vx, activeStone.vy);
  }

  return events;
}

// Simulate a complete shot from delivery until all stones come to rest.
// Used BOTH for the live dotted trajectory preview (matching real physics!) and for AI skip shot search.
export function simulateShotRollout({
  stones,
  iceMemory,
  rinkIce,
  team,
  aimAngle,
  weight,
  spin,
  sweepPlan = null, // null | { startX, endX, intensity }
  endNumber = 1,
  stoneNumber = 1,
  maxSteps = 900,
  sampleInterval = 4,
}) {
  const simStones = cloneStones(stones);
  const thrown = createThrownStone({
    id: -100,
    team,
    aimAngle,
    weight,
    spin,
    endNumber,
    stoneNumber,
  });
  simStones.push(thrown);

  // Use the real iceMemory read-only when not sweeping, or a fast grid clone when sweeping
  // so the stone's own broom track matches what happens during live play!
  const simMemory = sweepPlan && iceMemory ? iceMemory.cloneGrid() : iceMemory;
  const path = [{ x: thrown.x, y: thrown.y, inLane: false, polish: 0 }];
  let firstContact = null;
  let totalCollisions = 0;
  let removedStones = [];

  for (let step = 0; step < maxSteps; step += 1) {
    let isSweeping = false;
    let sweepInt = 1.0;
    if (sweepPlan && thrown.inPlay) {
      if (thrown.x >= sweepPlan.startX && thrown.x <= sweepPlan.endX && !thrown.touchedOther) {
        isSweeping = true;
        sweepInt = sweepPlan.intensity ?? 0.9;
      }
    }

    const ev = stepPhysics({
      stones: simStones,
      activeStone: thrown,
      iceMemory: simMemory,
      rinkIce,
      sweeping: isSweeping,
      sweepIntensity: sweepInt,
      recordMemory: Boolean(sweepPlan),
      dt: STEP,
    });

    if (ev.collisions.length > 0) {
      totalCollisions += ev.collisions.length;
      if (!firstContact) {
        firstContact = ev.collisions[0];
      }
    }
    if (ev.removedOut.length > 0) {
      removedStones = removedStones.concat(ev.removedOut);
    }

    if (step % sampleInterval === 0 && thrown.inPlay) {
      const sample = simMemory ? simMemory.sampleAt(thrown.x, thrown.y) : { polish: 0 };
      path.push({
        x: thrown.x,
        y: thrown.y,
        inLane: sample.polish >= PHYSICS.laneMinCarryTrack,
        polish: sample.polish,
      });
    }

    if (!ev.anyMoving) break;
  }

  // Final point.
  if (thrown.inPlay) {
    const sample = simMemory ? simMemory.sampleAt(thrown.x, thrown.y) : { polish: 0 };
    path.push({
      x: thrown.x,
      y: thrown.y,
      inLane: sample.polish >= PHYSICS.laneMinCarryTrack,
      polish: sample.polish,
    });
  }

  // Hog-line check for rollout accuracy.
  const hogViolation = thrown.inPlay && !thrown.crossedHog && !thrown.touchedOther;
  if (hogViolation) {
    thrown.inPlay = false;
    thrown.removedReason = 'hog';
  }

  return {
    stones: simStones,
    thrown,
    path,
    firstContact,
    totalCollisions,
    removedStones,
    hogViolation,
    laneDistanceMeters: thrown.laneDistancePx / SHEET.pixelsPerMeter,
    edgeKickCount: thrown.edgeKickCount,
  };
}

// Compute how much extra carry (in meters) the Ice Memory lane gave a stone compared to virgin ice.
export function computeLaneCarryDelta({
  stonesBefore,
  iceMemory,
  rinkIce,
  team,
  aimAngle,
  weight,
  spin,
  sweepPlan = null,
}) {
  const withLanes = simulateShotRollout({
    stones: stonesBefore,
    iceMemory,
    rinkIce,
    team,
    aimAngle,
    weight,
    spin,
    sweepPlan,
    sampleInterval: 12,
  });
  const withoutLanes = simulateShotRollout({
    stones: stonesBefore,
    iceMemory: null,
    rinkIce,
    team,
    aimAngle,
    weight,
    spin,
    sweepPlan,
    sampleInterval: 12,
  });

  const dx = withLanes.thrown.x - withoutLanes.thrown.x;
  const dy = withLanes.thrown.y - withoutLanes.thrown.y;
  const deltaCarryMeters = dx / SHEET.pixelsPerMeter;
  const lateralShiftMeters = dy / SHEET.pixelsPerMeter;
  return {
    deltaCarryMeters,
    lateralShiftMeters,
    withLanes,
    withoutLanes,
  };
}
