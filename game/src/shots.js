// Deterministic screenshot scene director for ?shot=cover|takeout|house|score&seed=7.
// Every screenshot is a REAL game state built from IceMemory, physics, MatchState,
// campaign rinks, and AI shot cards — frozen at a dramatic peak moment for 1280x480 capture.

import {
  HOUSE,
  SHEET,
  STEP,
  TEAM_PLAYER,
  TEAM_RIVAL,
} from './config.js';
import { getRinkByIndex, defaultCampaignSave } from './campaign.js';
import { IceMemory } from './ice-memory.js';
import {
  createStone,
  createThrownStone,
  simulateShotRollout,
  stepPhysics,
} from './physics.js';
import { MatchState, scoreHouse } from './rules.js';
import { buildPlayerShotCards } from './ai-skip.js';
import { createRng } from './rng.js';

// Helper to build a visibly curved curling trajectory (straighter out of the hack,
// breaking smoothly in the second half like genuine granite curl).
function makeCurvedLane(x0, y0, x1, y1, bendY, steps = 26) {
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const curlEase = t * t * (1.35 - 0.35 * t);
    const y = y0 + (y1 - y0) * t + bendY * curlEase;
    pts.push({ x, y });
  }
  return pts;
}

// Helper to synthesize crisp frost spray particles bursting around active broom heads.
function createSweepFrostParticles(stone, rng, count = 30) {
  const fx = [];
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const dx = stone.vx / speed;
  const dy = stone.vy / speed;
  for (let i = 0; i < count; i += 1) {
    const ahead = 24 + rng.range(-8, 26);
    const side = rng.range(-24, 24);
    fx.push({
      type: 'frost',
      x: stone.x + dx * ahead - dy * side,
      y: stone.y + dy * ahead + dx * side,
      vx: -dx * rng.range(10, 40),
      vy: rng.range(-25, 25),
      size: rng.range(1.8, 4.2),
      life: rng.range(0.22, 0.56),
      maxLife: 0.6,
    });
  }
  return fx;
}

// ---- SCENE 1: COVER (?shot=cover&seed=7) ----
// Poster-grade mid-end spectacle: End 6, HAMMER: YOU, score YOU 5-4 RIVAL.
// Compressed dense sheet, full unclipped 288px house on right, ~120px Hero Skip calling the shot
// behind the back line, 10 large sculpted 44px stones, organically brushed scarlet & deep-amber gold
// curved ice lanes, prominent mid-sheet moving stone + 1.6x sweepers, clean non-overlapping tags!
function buildCoverScene(rng) {
  const rink = getRinkByIndex(4); // 5. Oslo Fjord Curling Club vs Freja Solberg
  const match = new MatchState(rink, rink.rival);
  const iceMemory = new IceMemory(rink.ice.laneMemoryStrength, rink.ice.laneDecay);

  match.endNumber = 6;
  match.hammer = TEAM_PLAYER;
  match.scores = [5, 4];
  match.endHistory = [
    { end: 1, playerPts: 1, rivalPts: 0, hammerTeam: TEAM_PLAYER },
    { end: 2, playerPts: 0, rivalPts: 2, hammerTeam: TEAM_RIVAL },
    { end: 3, playerPts: 2, rivalPts: 0, hammerTeam: TEAM_PLAYER },
    { end: 4, playerPts: 0, rivalPts: 1, hammerTeam: TEAM_RIVAL },
    { end: 5, playerPts: 2, rivalPts: 1, hammerTeam: TEAM_PLAYER },
  ];
  match.stonesThrownInEnd = 10;
  match.stonesRemaining = [3, 3];

  // Clean curved brushed lanes spanning from delivery zone across the compressed sheet into HOUSE.x = 958!
  const lanes = [
    { pts: makeCurvedLane(240, 156, 954, 174, 52), team: TEAM_RIVAL, end: 3, int: 0.80 },
    { pts: makeCurvedLane(254, 342, 972, 314, -52), team: TEAM_PLAYER, end: 5, int: 0.78 },
    { pts: makeCurvedLane(246, 206, 932, 204, 34), team: TEAM_RIVAL, end: 6, int: 0.92 },
    // Fresh active scarlet brushed trail directly behind the mid-sheet moving stone (x=224..536)!
    { pts: makeCurvedLane(224, 286, 536, 258, -22), team: TEAM_PLAYER, end: 6, int: 1.00 },
  ];
  for (let i = 0; i < lanes.length; i += 1) {
    const l = lanes[i];
    iceMemory.stampLanePolyline(l.pts, l.team, l.end, i + 1, l.int);
  }
  iceMemory.totalLanesPainted = 42;

  // 9 large 44px sculpted stones well-spaced (all centers >= 50px apart!) in FGZ (650..780) & house (958).
  const stones = [
    // Front guards in the compressed FGZ — clear of mid-sheet sweepers at x~540..610!
    createStone({ id: 101, team: TEAM_RIVAL, x: 678, y: 186, angle: 0.6 }),
    createStone({ id: 102, team: TEAM_PLAYER, x: 706, y: 318, angle: -1.1 }),
    createStone({ id: 103, team: TEAM_RIVAL, x: 758, y: 278, angle: 2.0 }),
    // House cluster around HOUSE.x = 958 (all cleanly spaced for 44px diameter stones!)
    createStone({ id: 104, team: TEAM_RIVAL, x: HOUSE.x + 18, y: HOUSE.y - 30, angle: 1.3 }), // Gold biting 4-ft
    createStone({ id: 105, team: TEAM_PLAYER, x: HOUSE.x - 20, y: HOUSE.y + 38, angle: -0.4 }), // Scarlet 4-ft
    createStone({ id: 106, team: TEAM_RIVAL, x: HOUSE.x + 76, y: HOUSE.y + 20, angle: 0.9 }), // Gold 8-ft backing
    createStone({ id: 107, team: TEAM_PLAYER, x: HOUSE.x - 62, y: HOUSE.y - 60, angle: 2.4 }), // Scarlet upper 8-ft
    createStone({ id: 108, team: TEAM_RIVAL, x: HOUSE.x + 48, y: HOUSE.y - 98, angle: -1.8 }), // Gold top 12-ft
    createStone({ id: 109, team: TEAM_PLAYER, x: HOUSE.x + 66, y: HOUSE.y + 84, angle: 0.2 }), // Scarlet lower 12-ft
  ];

  // PROMINENT mid-sheet moving scarlet stone (x = 540) with bold 1.6x sweepers scrubbing right ahead!
  const activeStone = createStone({
    id: 110,
    team: TEAM_PLAYER,
    x: 540,
    y: 256,
    vx: 238,
    vy: -16,
    spin: -1,
    angle: -0.75,
    endNumber: 6,
    stoneNumber: 10,
  });
  activeStone.trail = makeCurvedLane(224, 286, 540, 256, -22, 18);
  stones.push(activeStone);
  match.stones = stones;

  // Dashed unswept ghost curve cleanly inside open mid-upper ice (well below the banner & clear of stones!).
  const unsweptGhostPath = makeCurvedLane(540, 256, 808, 214, -26, 16);

  match.pushLog('YOU: Sweeping scarlet road (+2.6m carry toward pin!)', TEAM_PLAYER);

  const shotCards = buildPlayerShotCards({
    stones: stones.slice(0, 9),
    iceMemory,
    rinkIce: rink.ice,
    hammer: match.hammer,
    stonesRemaining: match.stonesRemaining,
    stoneIndexInEnd: 10,
  });

  const effects = [
    ...createSweepFrostParticles(activeStone, rng, 32),
    {
      type: 'callout',
      x: 422,
      y: 336,
      text: '+2.6m LANE CARRY!',
      color: '#ffe26a',
      life: 0.9,
      maxLife: 1.0,
    },
  ];

  return {
    match,
    rink,
    iceMemory,
    stones,
    activeStone,
    houseResult: scoreHouse(stones.slice(0, 9)),
    phase: 'DELIVERY',
    isSweeping: true,
    forceShowSweepers: true,
    showHeroSkip: true,
    heroSkipTeam: TEAM_PLAYER,
    sweepPhase: 0.42,
    sweepStamina: 62,
    aimWeight: 0.44,
    aimSpin: -1,
    previewRollout: null,
    unsweptGhostPath,
    shotCards,
    selectedCardId: 'draw',
    rivalSpeech: 'Freja calls: watch that scarlet lane — it is carrying straight to the button!',
    banner: {
      title: 'YOUR LANE CARRIED IT +2.6m — BUTTON STOLEN!',
      sub: 'End 6 · Hammer: YOU · Brushed scarlet highway cuts friction & curl straight through the guards',
      tone: 'scarlet',
      timer: 99,
    },
    forceShowBanner: true,
    showCalipers: false,
    effects,
    campaignSave: { ...defaultCampaignSave(), currentRinkIndex: 4, unlockedRinks: 6, totalEndsPlayed: 38, totalLanesRemembered: 412 },
    timeSec: 1.4,
  };
}

// ---- SCENE 2: TAKEOUT (?shot=takeout&seed=7) ----
// Compressed lively sheet + high-energy double takeout in the 4-foot with 44px sculpted stones,
// brushed curved lanes spanning the full left-to-right frame, unobstructed scatter!
function buildTakeoutScene(rng) {
  const rink = getRinkByIndex(3); // 4. Clydebank Timber Rink vs Tamsin Reid
  const match = new MatchState(rink, rink.rival);
  const iceMemory = new IceMemory(rink.ice.laneMemoryStrength, rink.ice.laneDecay);

  match.endNumber = 4;
  match.hammer = TEAM_PLAYER;
  match.scores = [3, 2];
  match.endHistory = [
    { end: 1, playerPts: 2, rivalPts: 0, hammerTeam: TEAM_PLAYER },
    { end: 2, playerPts: 0, rivalPts: 2, hammerTeam: TEAM_RIVAL },
    { end: 3, playerPts: 1, rivalPts: 0, hammerTeam: TEAM_PLAYER },
  ];
  match.stonesThrownInEnd = 12;
  match.stonesRemaining = [2, 2];

  // Three richly brushed curved lanes filling the compressed sheet from delivery zone into the 4-foot!
  const lanes = [
    { pts: makeCurvedLane(236, 162, 922, 180, 44), team: TEAM_RIVAL, end: 2, int: 0.78 },
    { pts: makeCurvedLane(248, 336, 938, 306, -46), team: TEAM_PLAYER, end: 3, int: 0.78 },
    { pts: makeCurvedLane(222, 260, 898, 246, -16), team: TEAM_PLAYER, end: 4, int: 0.98 },
  ];
  for (let i = 0; i < lanes.length; i += 1) {
    iceMemory.stampLanePolyline(lanes[i].pts, lanes[i].team, lanes[i].end, i + 1, lanes[i].int);
  }
  iceMemory.totalLanesPainted = 29;

  // Well-spaced 44px stones across the compressed FGZ & house + gold double-takeout cluster at the button!
  const stones = [
    createStone({ id: 201, team: TEAM_RIVAL, x: 642, y: 174, angle: 1.1 }), // Upper FGZ guard
    createStone({ id: 202, team: TEAM_PLAYER, x: 676, y: 326, angle: -0.7 }), // Lower FGZ guard
    createStone({ id: 203, team: TEAM_PLAYER, x: HOUSE.x - 54, y: HOUSE.y + 82, angle: 0.4 }), // Scarlet 8-ft
    createStone({ id: 204, team: TEAM_RIVAL, x: HOUSE.x + 84, y: HOUSE.y - 74, angle: 2.1 }), // Gold 12-ft
    // Target gold pair right in the red 4-foot (spaced 46px apart for crisp double-peel chain!)
    createStone({ id: 205, team: TEAM_RIVAL, x: HOUSE.x - 16, y: HOUSE.y - 8, angle: 0.3 }),
    createStone({ id: 206, team: TEAM_RIVAL, x: HOUSE.x + 24, y: HOUSE.y + 16, angle: -1.4 }),
  ];

  // Real heavy scarlet takeout down the brushed center highway, frozen 9 frames into the scatter!
  const shooter = createThrownStone({
    id: 207,
    team: TEAM_PLAYER,
    aimAngle: -0.008,
    weight: 0.88,
    spin: 1,
    endNumber: 4,
    stoneNumber: 12,
  });
  stones.push(shooter);

  let impactPt = { x: HOUSE.x - 16, y: HOUSE.y - 6 };
  let impactStepsAfter = -1;
  for (let step = 0; step < 360; step += 1) {
    const ev = stepPhysics({
      stones,
      activeStone: shooter,
      iceMemory,
      rinkIce: rink.ice,
      sweeping: shooter.x > 290 && shooter.x < 840,
      sweepIntensity: 0.9,
      recordMemory: false,
      dt: STEP,
    });
    if (ev.collisions.length > 0 && impactStepsAfter < 0) {
      impactPt = { x: ev.collisions[0].x, y: ev.collisions[0].y };
      impactStepsAfter = 0;
    } else if (impactStepsAfter >= 0) {
      impactStepsAfter += 1;
      if (impactStepsAfter >= 9) break;
    }
  }

  match.stones = stones;
  match.pushLog('YOU: DOUBLE TAKEOUT! Two gold blasted out of the 4-foot', TEAM_PLAYER);

  // Impact shockwaves & sparks at the collision; CRACK callout docked in open lower-mid ice (zero overlap!).
  const effects = [
    { type: 'shock', x: impactPt.x, y: impactPt.y, maxRadius: 76, life: 0.28, maxLife: 0.55 },
    { type: 'shock', x: impactPt.x + 30, y: impactPt.y + 16, maxRadius: 54, life: 0.36, maxLife: 0.55 },
    { type: 'callout', x: 520, y: 318, text: 'CRACK! DOUBLE PEEL!', color: '#ffe26a', life: 0.9, maxLife: 1.0 },
  ];
  for (let i = 0; i < 28; i += 1) {
    const a = rng.next() * Math.PI * 2;
    const d = rng.range(20, 64);
    effects.push({
      type: 'spark',
      x: impactPt.x + Math.cos(a) * d,
      y: impactPt.y + Math.sin(a) * d,
      size: rng.range(2.2, 4.4),
      color: i % 2 === 0 ? '#ffe478' : '#ff8a6b',
      life: rng.range(0.25, 0.55),
      maxLife: 0.6,
    });
  }

  const shotCards = buildPlayerShotCards({
    stones: stones.slice(0, 6),
    iceMemory,
    rinkIce: rink.ice,
    hammer: match.hammer,
    stonesRemaining: match.stonesRemaining,
    stoneIndexInEnd: 12,
  });

  return {
    match,
    rink,
    iceMemory,
    stones,
    activeStone: shooter,
    houseResult: scoreHouse(stones),
    phase: 'DELIVERY',
    isSweeping: false,
    forceShowSweepers: false,
    showHeroSkip: true,
    heroSkipTeam: TEAM_PLAYER,
    sweepPhase: 0,
    sweepStamina: 74,
    aimWeight: 0.88,
    aimSpin: 1,
    previewRollout: null,
    unsweptGhostPath: null,
    shotCards,
    selectedCardId: 'takeout',
    rivalSpeech: 'Tamsin calls: no! They rode the centre lane straight through our pocket!',
    banner: {
      title: 'DOUBLE TAKEOUT! TWO GOLD GONE!',
      sub: 'Rode the brushed scarlet highway (+1.8m carry) at PEEL weight · Scarlet stays for shot rock',
      tone: 'scarlet',
      timer: 99,
    },
    forceShowBanner: true,
    showCalipers: false,
    effects,
    campaignSave: { ...defaultCampaignSave(), currentRinkIndex: 3, unlockedRinks: 5, totalEndsPlayed: 27, totalLanesRemembered: 286 },
    timeSec: 2.2,
  };
}

// ---- SCENE 3: HOUSE SCORING & CALIPERS (?shot=house&seed=7) ----
// End 5 scoring measurement: zero-overlap outer brass caliper tags, rich brushed scarlet & deep amber
// curved lanes filling the compressed sheet, 10 sculpted 44px stones, full unclipped house!
function buildHouseScene() {
  const rink = getRinkByIndex(7); // 8. Gangneung Ice Oval vs Gideon Park
  const match = new MatchState(rink, rink.rival);
  const iceMemory = new IceMemory(rink.ice.laneMemoryStrength, rink.ice.laneDecay);

  match.endNumber = 5;
  match.hammer = TEAM_RIVAL;
  match.scores = [6, 3];
  match.endHistory = [
    { end: 1, playerPts: 2, rivalPts: 0, hammerTeam: TEAM_PLAYER },
    { end: 2, playerPts: 0, rivalPts: 1, hammerTeam: TEAM_RIVAL },
    { end: 3, playerPts: 2, rivalPts: 0, hammerTeam: TEAM_PLAYER },
    { end: 4, playerPts: 0, rivalPts: 2, hammerTeam: TEAM_RIVAL },
    { end: 5, playerPts: 2, rivalPts: 0, hammerTeam: TEAM_PLAYER },
  ];
  match.stonesThrownInEnd = 16;
  match.stonesRemaining = [0, 0];

  // Four rich curved brushed highways spanning left-to-right across the compressed sheet!
  const lanes = [
    { pts: makeCurvedLane(238, 156, 964, 186, 54), team: TEAM_RIVAL, end: 2, int: 0.78 },
    { pts: makeCurvedLane(248, 336, 958, 294, -56), team: TEAM_PLAYER, end: 3, int: 0.76 },
    { pts: makeCurvedLane(234, 210, 932, 234, 34), team: TEAM_RIVAL, end: 4, int: 0.88 },
    { pts: makeCurvedLane(224, 282, 946, 240, -34), team: TEAM_PLAYER, end: 5, int: 0.96 },
  ];
  for (let i = 0; i < lanes.length; i += 1) {
    iceMemory.stampLanePolyline(lanes[i].pts, lanes[i].team, lanes[i].end, i + 1, lanes[i].int);
  }
  iceMemory.totalLanesPainted = 58;

  // Dramatic packed house around HOUSE.x = 958 (all 44px stones cleanly spaced >= 47px apart!):
  // Scarlet #1 (0.28m) & #2 (0.81m) beat Gold #3 (0.98m) — crisp caliper battle!
  const stones = [
    createStone({ id: 301, team: TEAM_PLAYER, x: HOUSE.x - 14, y: HOUSE.y - 8, angle: 0.8 }), // #1 Scarlet button!
    createStone({ id: 302, team: TEAM_PLAYER, x: HOUSE.x + 36, y: HOUSE.y + 24, angle: -1.5 }), // #2 Scarlet 4-ft!
    createStone({ id: 303, team: TEAM_RIVAL, x: HOUSE.x - 32, y: HOUSE.y + 44, angle: 1.9 }), // #3 Gold biting 4-ft!
    createStone({ id: 304, team: TEAM_RIVAL, x: HOUSE.x + 68, y: HOUSE.y - 40, angle: -0.3 }), // Gold 8-ft
    createStone({ id: 305, team: TEAM_PLAYER, x: HOUSE.x - 72, y: HOUSE.y - 54, angle: 2.2 }), // Scarlet 8-ft
    createStone({ id: 306, team: TEAM_RIVAL, x: HOUSE.x + 92, y: HOUSE.y + 58, angle: 0.5 }), // Gold 12-ft
    createStone({ id: 307, team: TEAM_PLAYER, x: HOUSE.x - 86, y: HOUSE.y + 84, angle: -2.1 }), // Scarlet 12-ft
    createStone({ id: 308, team: TEAM_RIVAL, x: HOUSE.x + 28, y: HOUSE.y - 108, angle: 1.2 }), // Gold top 12-ft
    // Front guards in the compressed FGZ
    createStone({ id: 309, team: TEAM_PLAYER, x: 646, y: 244, angle: -0.9 }),
    createStone({ id: 310, team: TEAM_RIVAL, x: 702, y: 184, angle: 0.4 }),
  ];
  match.stones = stones;
  match.pushLog('End 5: SCARLET scores +2 on close measure — Hammer to Rival', TEAM_PLAYER);

  const shotCards = buildPlayerShotCards({
    stones,
    iceMemory,
    rinkIce: rink.ice,
    hammer: match.hammer,
    stonesRemaining: [8, 8],
    stoneIndexInEnd: 16,
  });

  return {
    match,
    rink,
    iceMemory,
    stones,
    activeStone: null,
    houseResult: scoreHouse(stones),
    phase: 'END_SUMMARY',
    isSweeping: false,
    forceShowSweepers: false,
    showHeroSkip: false,
    sweepPhase: 0,
    sweepStamina: 100,
    aimWeight: 0.42,
    aimSpin: 1,
    previewRollout: null,
    unsweptGhostPath: null,
    shotCards,
    selectedCardId: null,
    rivalSpeech: 'Gideon calls: two scarlet inside our best — we take hammer into End 6!',
    banner: {
      title: 'END 5 SCORED: +2 SCARLET — HAMMER TO RIVAL',
      sub: 'Caliper measure: Scarlet #1 & #2 beat Gold · 58 brushed lanes remain on the ice',
      tone: 'scarlet',
      timer: 99,
    },
    forceShowBanner: true,
    showCalipers: true,
    effects: [],
    campaignSave: { ...defaultCampaignSave(), currentRinkIndex: 7, unlockedRinks: 9, totalEndsPlayed: 61, totalLanesRemembered: 694 },
    timeSec: 3.1,
  };
}

// ---- SCENE 4: LATE MATCH FINAL HAMMER (?shot=score&seed=7) ----
// End 8 tied 6-6, 1 stone left (Hammer: YOU!), Hero Skip calling the final shot behind the house,
// full 8-end scoreboard, rival portrait card, 3 shot-call cards + golden-dotted brushed lane preview!
function buildScoreScene() {
  const rink = getRinkByIndex(11); // 12. Inverness Grand Ice Hall vs Alistair Drummond
  const match = new MatchState(rink, rink.rival);
  const iceMemory = new IceMemory(rink.ice.laneMemoryStrength, rink.ice.laneDecay);

  match.endNumber = 8;
  match.hammer = TEAM_PLAYER;
  match.scores = [6, 6];
  match.endHistory = [
    { end: 1, playerPts: 1, rivalPts: 0, hammerTeam: TEAM_PLAYER },
    { end: 2, playerPts: 0, rivalPts: 2, hammerTeam: TEAM_RIVAL },
    { end: 3, playerPts: 2, rivalPts: 0, hammerTeam: TEAM_PLAYER },
    { end: 4, playerPts: 0, rivalPts: 1, hammerTeam: TEAM_RIVAL },
    { end: 5, playerPts: 1, rivalPts: 0, hammerTeam: TEAM_PLAYER },
    { end: 6, playerPts: 0, rivalPts: 2, hammerTeam: TEAM_RIVAL },
    { end: 7, playerPts: 2, rivalPts: 1, hammerTeam: TEAM_PLAYER },
  ];
  match.stonesThrownInEnd = 15;
  match.stonesRemaining = [1, 0];

  // Four organically brushed lanes spanning Inverness Grand Ice Hall!
  const lanes = [
    { pts: makeCurvedLane(240, 152, 962, 196, 52), team: TEAM_RIVAL, end: 3, int: 0.78 },
    { pts: makeCurvedLane(248, 342, 972, 296, -50), team: TEAM_PLAYER, end: 5, int: 0.74 },
    { pts: makeCurvedLane(234, 196, 936, 224, 40), team: TEAM_RIVAL, end: 7, int: 0.88 },
    // Bright curving scarlet brushed road around the guards right toward the button!
    { pts: makeCurvedLane(222, 290, 956, 246, -40), team: TEAM_PLAYER, end: 8, int: 0.98 },
  ];
  for (let i = 0; i < lanes.length; i += 1) {
    iceMemory.stampLanePolyline(lanes[i].pts, lanes[i].team, lanes[i].end, i + 1, lanes[i].int);
  }
  iceMemory.totalLanesPainted = 114;

  // High-stakes End 8 house around HOUSE.x = 958 (all 44px stones cleanly spaced!):
  const stones = [
    createStone({ id: 401, team: TEAM_RIVAL, x: HOUSE.x + 28, y: HOUSE.y - 18, angle: 0.7 }), // #1 Gold biting button
    createStone({ id: 402, team: TEAM_PLAYER, x: HOUSE.x + 68, y: HOUSE.y + 32, angle: -1.1 }), // #2 Scarlet 8-ft
    createStone({ id: 403, team: TEAM_RIVAL, x: HOUSE.x - 48, y: HOUSE.y - 72, angle: 1.5 }), // Gold upper 8-ft
    createStone({ id: 404, team: TEAM_PLAYER, x: HOUSE.x + 76, y: HOUSE.y - 68, angle: -0.4 }), // Scarlet 12-ft
    createStone({ id: 405, team: TEAM_RIVAL, x: HOUSE.x + 18, y: HOUSE.y + 98, angle: 2.3 }), // Gold lower 12-ft
    createStone({ id: 406, team: TEAM_PLAYER, x: HOUSE.x - 76, y: HOUSE.y + 84, angle: 0.2 }), // Scarlet lower 12-ft
    // Guards framing a dramatic port in the compressed FGZ!
    createStone({ id: 407, team: TEAM_RIVAL, x: 646, y: 196, angle: -0.8 }),
    createStone({ id: 408, team: TEAM_RIVAL, x: 702, y: 158, angle: 1.1 }),
    createStone({ id: 409, team: TEAM_PLAYER, x: 668, y: 334, angle: -1.9 }),
  ];
  match.stones = stones;
  match.pushLog('ALISTAIR: Guards sealed top lane — final hammer stone to you!', TEAM_RIVAL);

  const shotCards = buildPlayerShotCards({
    stones,
    iceMemory,
    rinkIce: rink.ice,
    hammer: match.hammer,
    stonesRemaining: match.stonesRemaining,
    stoneIndexInEnd: 16,
  });

  // Aim directly down the curving scarlet highway right onto the button!
  const aimAngle = 0.082;
  const aimWeight = 0.35;
  const aimSpin = -1;
  const previewRollout = simulateShotRollout({
    stones,
    iceMemory,
    rinkIce: rink.ice,
    team: TEAM_PLAYER,
    aimAngle,
    weight: aimWeight,
    spin: aimSpin,
    sweepPlan: null,
    sampleInterval: 4,
  });

  return {
    match,
    rink,
    iceMemory,
    stones,
    activeStone: null,
    houseResult: scoreHouse(stones),
    phase: 'AIMING',
    isSweeping: false,
    forceShowSweepers: false,
    showHeroSkip: true,
    heroSkipTeam: TEAM_PLAYER,
    sweepPhase: 0,
    sweepStamina: 100,
    aimAngle,
    aimWeight,
    aimSpin,
    previewRollout,
    unsweptGhostPath: null,
    shotCards,
    selectedCardId: 'draw',
    rivalSpeech: 'Alistair calls: every brushstroke comes due — can you ride the lane for the title?',
    banner: {
      title: 'END 8 · TIED 6–6 · FINAL HAMMER TO WIN!',
      sub: 'Inverness Grand Ice Hall · Last stone of the match · 114 brushed lanes on the sheet',
      tone: 'gold',
      timer: 99,
    },
    forceShowBanner: true,
    showCalipers: false,
    effects: [],
    campaignSave: { ...defaultCampaignSave(), currentRinkIndex: 11, unlockedRinks: 12, totalEndsPlayed: 95, totalLanesRemembered: 1422 },
    timeSec: 4.5,
  };
}

// Public entry point called by main.js when ?shot=cover|takeout|house|score is present.
export function stageScreenshotScene(shotName, seed = 7) {
  const rng = createRng(`shot-${shotName}-${seed}`);
  const name = String(shotName || 'cover').toLowerCase();
  if (name === 'takeout') return buildTakeoutScene(rng);
  if (name === 'house') return buildHouseScene(rng);
  if (name === 'score') return buildScoreScene(rng);
  return buildCoverScene(rng);
}
