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
    // Authentic late-breaking curling curve: gentle early arc, pronounced hook into the house.
    const curlEase = t * t * (1.35 - 0.35 * t);
    const y = y0 + (y1 - y0) * t + bendY * curlEase;
    pts.push({ x, y });
  }
  return pts;
}

// Helper to synthesize crisp frost spray particles bursting around active broom heads.
function createSweepFrostParticles(stone, rng, count = 28) {
  const fx = [];
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const dx = stone.vx / speed;
  const dy = stone.vy / speed;
  for (let i = 0; i < count; i += 1) {
    const ahead = 22 + rng.range(-8, 22);
    const side = rng.range(-22, 22);
    fx.push({
      type: 'frost',
      x: stone.x + dx * ahead - dy * side,
      y: stone.y + dy * ahead + dx * side,
      vx: -dx * rng.range(10, 40),
      vy: rng.range(-25, 25),
      size: rng.range(1.8, 4.0),
      life: rng.range(0.22, 0.56),
      maxLife: 0.6,
    });
  }
  return fx;
}

// ---- SCENE 1: COVER (?shot=cover&seed=7) ----
// Poster-grade mid-end spectacle: End 6, HAMMER: YOU, score YOU 5-4 RIVAL.
// Full unclipped 284px house on right, 9 crisp stones in house & guard zone,
// translucent visibly curved scarlet/gold remembered ice highways,
// prominent scarlet stone mid-sheet (~57% across) with two bold animated sweeper figures
// actively scrubbing brooms ahead of it + fresh curved brush trail behind it + unswept ghost curve,
// shot-call cards visible, and giant consequence banner!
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

  // Clean, visibly curved translucent remembered ice highways (3 prior + 1 fresh active trail).
  const lanes = [
    // Earlier End 3 gold in-turn curling around the high guard into the top-4
    { pts: makeCurvedLane(264, 158, 982, 168, 56), team: TEAM_RIVAL, end: 3, int: 0.72 },
    // Earlier End 5 scarlet out-turn curving upward from bottom apron into the lower 8-foot
    { pts: makeCurvedLane(280, 340, 1004, 314, -54), team: TEAM_PLAYER, end: 5, int: 0.76 },
    // End 6 gold draw highway sweeping down into the upper 8-foot
    { pts: makeCurvedLane(260, 202, 962, 196, 36), team: TEAM_RIVAL, end: 6, int: 0.86 },
    // FRESH ACTIVE scarlet highway directly behind the mid-sheet moving stone (x=236..622)!
    { pts: makeCurvedLane(236, 286, 622, 258, -24), team: TEAM_PLAYER, end: 6, int: 1.00 },
  ];
  for (let i = 0; i < lanes.length; i += 1) {
    const l = lanes[i];
    iceMemory.stampLanePolyline(l.pts, l.team, l.end, i + 1, l.int);
  }
  iceMemory.totalLanesPainted = 42;

  // 9 stationary stones cleanly separated across guard zone & unclipped house (both teams).
  const stones = [
    // Front guards in FGZ (clear of mid-sheet sweepers at x~640..695!)
    createStone({ id: 101, team: TEAM_RIVAL, x: 766, y: 192, angle: 0.6 }),
    createStone({ id: 102, team: TEAM_PLAYER, x: 786, y: 312, angle: -1.1 }),
    createStone({ id: 103, team: TEAM_RIVAL, x: 822, y: 278, angle: 2.0 }),
    // House cluster around HOUSE.x = 988 (full blue ring inside 846..1130!)
    createStone({ id: 104, team: TEAM_RIVAL, x: HOUSE.x + 18, y: HOUSE.y - 26, angle: 1.3 }), // Gold biting 4-ft
    createStone({ id: 105, team: TEAM_PLAYER, x: HOUSE.x - 16, y: HOUSE.y + 34, angle: -0.4 }), // Scarlet 4-ft
    createStone({ id: 106, team: TEAM_RIVAL, x: HOUSE.x + 64, y: HOUSE.y + 18, angle: 0.9 }), // Gold 8-ft backing
    createStone({ id: 107, team: TEAM_PLAYER, x: HOUSE.x - 52, y: HOUSE.y - 58, angle: 2.4 }), // Scarlet upper 8-ft
    createStone({ id: 108, team: TEAM_RIVAL, x: HOUSE.x + 42, y: HOUSE.y - 92, angle: -1.8 }), // Gold top 12-ft
    createStone({ id: 109, team: TEAM_PLAYER, x: HOUSE.x + 68, y: HOUSE.y + 78, angle: 0.2 }), // Scarlet lower 12-ft
  ];

  // PROMINENT mid-sheet scarlet stone (~56% across) gliding on open cream ice with
  // two bold sweepers actively brushing ahead of it!
  const activeStone = createStone({
    id: 110,
    team: TEAM_PLAYER,
    x: 626,
    y: 256,
    vx: 238,
    vy: -18,
    spin: -1,
    angle: -0.75,
    endNumber: 6,
    stoneNumber: 10,
  });
  activeStone.trail = makeCurvedLane(294, 286, 626, 256, -24, 18);
  stones.push(activeStone);
  match.stones = stones;

  // Dashed unswept ghost curve visibly bending higher/shorter away from the swept highway!
  const unsweptGhostPath = makeCurvedLane(626, 256, 892, 182, -32, 16);

  match.pushLog('YOU: Sweeping scarlet road (+2.6m carry toward pin!)', TEAM_PLAYER);
  match.pushLog('FREJA: Gold draw buried top-four behind guard', TEAM_RIVAL);

  const shotCards = buildPlayerShotCards({
    stones: stones.slice(0, 9),
    iceMemory,
    rinkIce: rink.ice,
    hammer: match.hammer,
    stonesRemaining: match.stonesRemaining,
    stoneIndexInEnd: 10,
  });

  const effects = [
    ...createSweepFrostParticles(activeStone, rng, 30),
    {
      type: 'callout',
      x: 562,
      y: 204,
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
      sub: 'End 6 · Hammer: YOU · Polished scarlet highway cuts friction & curl straight through the guards',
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
// Crisp high-energy double takeout in the 4-foot: colliding scarlet stone & two flying gold stones
// completely unobstructed by ribbons or labels!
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

  // Three clean visibly curved translucent lanes — leading right to the 4-foot without cluttering the collision!
  const lanes = [
    { pts: makeCurvedLane(320, 158, 956, 178, 44), team: TEAM_RIVAL, end: 2, int: 0.66 },
    { pts: makeCurvedLane(330, 336, 970, 304, -46), team: TEAM_PLAYER, end: 3, int: 0.72 },
    { pts: makeCurvedLane(280, 260, 926, 246, -16), team: TEAM_PLAYER, end: 4, int: 0.96 },
  ];
  for (let i = 0; i < lanes.length; i += 1) {
    iceMemory.stampLanePolyline(lanes[i].pts, lanes[i].team, lanes[i].end, i + 1, lanes[i].int);
  }
  iceMemory.totalLanesPainted = 29;

  // Two gold stones clustered near the button + surrounding house/guard stones; real physics takeout!
  const stones = [
    createStone({ id: 201, team: TEAM_RIVAL, x: 762, y: 172, angle: 1.1 }), // Upper guard
    createStone({ id: 202, team: TEAM_PLAYER, x: 786, y: 322, angle: -0.7 }), // Lower guard
    createStone({ id: 203, team: TEAM_PLAYER, x: HOUSE.x - 42, y: HOUSE.y + 72, angle: 0.4 }), // Scarlet 8-ft
    createStone({ id: 204, team: TEAM_RIVAL, x: HOUSE.x + 76, y: HOUSE.y - 68, angle: 2.1 }), // Gold 12-ft
    // Target gold pair right in the red 4-foot!
    createStone({ id: 205, team: TEAM_RIVAL, x: HOUSE.x - 14, y: HOUSE.y - 6, angle: 0.3 }),
    createStone({ id: 206, team: TEAM_RIVAL, x: HOUSE.x + 19, y: HOUSE.y + 12, angle: -1.4 }),
  ];

  // Real heavy scarlet takeout down the lane, frozen 9 frames into the explosive double-peel scatter!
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

  let impactPt = { x: HOUSE.x - 14, y: HOUSE.y - 4 };
  let impactStepsAfter = -1;
  for (let step = 0; step < 360; step += 1) {
    const ev = stepPhysics({
      stones,
      activeStone: shooter,
      iceMemory,
      rinkIce: rink.ice,
      sweeping: shooter.x > 320 && shooter.x < 880,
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

  // Impact shockwaves & sparks at the collision, with CRACK label cleanly offset BELOW-LEFT of the rings!
  const effects = [
    { type: 'shock', x: impactPt.x, y: impactPt.y, maxRadius: 74, life: 0.28, maxLife: 0.55 },
    { type: 'shock', x: impactPt.x + 26, y: impactPt.y + 14, maxRadius: 52, life: 0.36, maxLife: 0.55 },
    { type: 'callout', x: HOUSE.x - 142, y: HOUSE.y - 102, text: 'CRACK! DOUBLE PEEL!', color: '#ffe26a', life: 0.9, maxLife: 1.0 },
  ];
  for (let i = 0; i < 26; i += 1) {
    const a = rng.next() * Math.PI * 2;
    const d = rng.range(16, 58);
    effects.push({
      type: 'spark',
      x: impactPt.x + Math.cos(a) * d,
      y: impactPt.y + Math.sin(a) * d,
      size: rng.range(2.0, 4.2),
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
      sub: 'Rode the polished scarlet highway (+1.8m carry) at PEEL weight · Scarlet stays for shot rock',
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
// End 5 completed scoring measurement: non-overlapping brass calipers on closest scarlet vs gold stones,
// crisp curved lane web across the sheet, full unclipped house & updated scoreboard!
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

  // Four clean, visibly curved translucent lanes from 5 ends of play!
  const lanes = [
    { pts: makeCurvedLane(315, 156, 995, 186, 56), team: TEAM_RIVAL, end: 2, int: 0.64 },
    { pts: makeCurvedLane(325, 336, 988, 294, -58), team: TEAM_PLAYER, end: 3, int: 0.72 },
    { pts: makeCurvedLane(300, 210, 962, 234, 34), team: TEAM_RIVAL, end: 4, int: 0.80 },
    { pts: makeCurvedLane(290, 282, 976, 240, -34), team: TEAM_PLAYER, end: 5, int: 0.96 },
  ];
  for (let i = 0; i < lanes.length; i += 1) {
    iceMemory.stampLanePolyline(lanes[i].pts, lanes[i].team, lanes[i].end, i + 1, lanes[i].int);
  }
  iceMemory.totalLanesPainted = 58;

  // Dramatic packed house around HOUSE.x = 988: Scarlet #1 (0.26m) & #2 (0.70m) beat Gold #3 (0.91m)!
  const stones = [
    createStone({ id: 301, team: TEAM_PLAYER, x: HOUSE.x - 10, y: HOUSE.y - 6, angle: 0.8 }), // #1 Scarlet button!
    createStone({ id: 302, team: TEAM_PLAYER, x: HOUSE.x + 26, y: HOUSE.y + 18, angle: -1.5 }), // #2 Scarlet 4-ft!
    createStone({ id: 303, team: TEAM_RIVAL, x: HOUSE.x - 24, y: HOUSE.y + 34, angle: 1.9 }), // #3 Gold biting 4-ft!
    createStone({ id: 304, team: TEAM_RIVAL, x: HOUSE.x + 56, y: HOUSE.y - 34, angle: -0.3 }), // Gold 8-ft
    createStone({ id: 305, team: TEAM_PLAYER, x: HOUSE.x - 62, y: HOUSE.y - 44, angle: 2.2 }), // Scarlet 8-ft
    createStone({ id: 306, team: TEAM_RIVAL, x: HOUSE.x + 84, y: HOUSE.y + 48, angle: 0.5 }), // Gold 12-ft
    createStone({ id: 307, team: TEAM_PLAYER, x: HOUSE.x - 80, y: HOUSE.y + 74, angle: -2.1 }), // Scarlet 12-ft
    createStone({ id: 308, team: TEAM_RIVAL, x: HOUSE.x + 28, y: HOUSE.y - 102, angle: 1.2 }), // Gold top 12-ft
    // Front guards in FGZ
    createStone({ id: 309, team: TEAM_PLAYER, x: 766, y: 236, angle: -0.9 }),
    createStone({ id: 310, team: TEAM_RIVAL, x: 806, y: 184, angle: 0.4 }),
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
      sub: 'Caliper measure: Scarlet #1 (0.26m) & #2 (0.69m) beat Gold (0.91m) · 58 remembered lanes remain',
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
// End 8 tied 6-6, 1 stone left (Hammer: YOU!), full 8-end scoreboard, rival portrait card,
// 3 shot-call cards + live dotted trajectory curving along a remembered lane to the button!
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

  // Four curved remembered lanes from 7 full ends at Inverness Grand Ice Hall!
  const lanes = [
    { pts: makeCurvedLane(318, 152, 995, 196, 54), team: TEAM_RIVAL, end: 3, int: 0.62 },
    { pts: makeCurvedLane(322, 342, 1004, 296, -52), team: TEAM_PLAYER, end: 5, int: 0.70 },
    { pts: makeCurvedLane(294, 192, 966, 224, 42), team: TEAM_RIVAL, end: 7, int: 0.82 },
    // Clean curving scarlet highway bending around the guards right toward the button!
    { pts: makeCurvedLane(276, 290, 986, 246, -42), team: TEAM_PLAYER, end: 8, int: 0.96 },
  ];
  for (let i = 0; i < lanes.length; i += 1) {
    iceMemory.stampLanePolyline(lanes[i].pts, lanes[i].team, lanes[i].end, i + 1, lanes[i].int);
  }
  iceMemory.totalLanesPainted = 114;

  // High-stakes End 8 house around HOUSE.x = 988: Gold sits #1 just behind the pin,
  // guards seal the top lane, leaving the curving scarlet bottom road open for final hammer!
  const stones = [
    createStone({ id: 401, team: TEAM_RIVAL, x: HOUSE.x + 22, y: HOUSE.y - 16, angle: 0.7 }), // #1 Gold biting button
    createStone({ id: 402, team: TEAM_PLAYER, x: HOUSE.x + 54, y: HOUSE.y + 24, angle: -1.1 }), // #2 Scarlet 8-ft
    createStone({ id: 403, team: TEAM_RIVAL, x: HOUSE.x - 42, y: HOUSE.y - 66, angle: 1.5 }), // Gold upper 8-ft
    createStone({ id: 404, team: TEAM_PLAYER, x: HOUSE.x + 72, y: HOUSE.y - 54, angle: -0.4 }), // Scarlet 12-ft
    createStone({ id: 405, team: TEAM_RIVAL, x: HOUSE.x + 18, y: HOUSE.y + 88, angle: 2.3 }), // Gold lower 12-ft
    createStone({ id: 406, team: TEAM_PLAYER, x: HOUSE.x - 72, y: HOUSE.y + 78, angle: 0.2 }), // Scarlet lower 12-ft
    // Guards creating a dramatic wide port around the curving scarlet bottom highway!
    createStone({ id: 407, team: TEAM_RIVAL, x: 758, y: 204, angle: -0.8 }),
    createStone({ id: 408, team: TEAM_RIVAL, x: 806, y: 164, angle: 1.1 }),
    createStone({ id: 409, team: TEAM_PLAYER, x: 774, y: 334, angle: -1.9 }),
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

  // Aim directly along the curving scarlet highway cleanly through the port right onto the button!
  const aimAngle = 0.088;
  const aimWeight = 0.34;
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
      sub: 'Inverness Grand Ice Hall · Last stone of the match · 114 remembered lanes on the sheet',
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
