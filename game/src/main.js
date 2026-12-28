// Boot, Fixed-Timestep Loop, Turn State Machine, and Live Opening Staging for THE ICE REMEMBERS.
// Normal play (?seed=N) opens immediately in a LIVE mid-end curling turn (no title screen,
// no modal tutorial) with remembered lanes already glowing on the ice and your stone ready to aim.
// Screenshot mode (?shot=cover|takeout|house|score&seed=7) renders the deterministic scene twice
// and sets window.__shotReady = true.

import {
  CANVAS,
  MAX_FRAME_DT,
  RULES,
  SHEET,
  STEP,
  SWEEP,
  TEAM_PLAYER,
  TEAM_RIVAL,
  TEAMS,
} from './config.js';
import { createRng } from './rng.js';
import { IceMemory } from './ice-memory.js';
import {
  computeLaneCarryDelta,
  createStone,
  createThrownStone,
  simulateShotRollout,
  stepPhysics,
} from './physics.js';
import {
  MatchState,
  capturePreShotSnapshot,
  resolveShotOutcome,
  scoreHouse,
} from './rules.js';
import {
  getRinkByIndex,
  loadCampaignSave,
  persistCampaignSave,
  recordMatchResult,
} from './campaign.js';
import { buildPlayerShotCards, chooseAiShot } from './ai-skip.js';
import { SheetRenderer } from './render-sheet.js';
import { HudRenderer } from './render-hud.js';
import { AudioEngine } from './audio.js';
import { InputController } from './input.js';
import { stageScreenshotScene } from './shots.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const initialSeed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

const sheetRenderer = new SheetRenderer();
const hudRenderer = new HudRenderer();

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

// Maintain crisp HiDPI rendering while keeping exact 1280x480 logical coordinates fitted to the viewport.
function resizeCanvas() {
  const vw = window.innerWidth || CANVAS.width;
  const vh = window.innerHeight || CANVAS.height;
  const targetAspect = CANVAS.width / CANVAS.height;
  let cssW = vw;
  let cssH = vw / targetAspect;
  if (cssH > vh) {
    cssH = vh;
    cssW = vh * targetAspect;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = `${Math.round(cssW)}px`;
  canvas.style.height = `${Math.round(cssH)}px`;
  canvas.style.left = `${Math.round((vw - cssW) * 0.5)}px`;
  canvas.style.top = `${Math.round((vh - cssH) * 0.5)}px`;

  const pxW = Math.round(CANVAS.width * dpr);
  const pxH = Math.round(CANVAS.height * dpr);
  if (canvas.width !== pxW || canvas.height !== pxH) {
    canvas.width = pxW;
    canvas.height = pxH;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ---- SCREENSHOT MODE (?shot=cover|takeout|house|score) ----
function runScreenshotMode(name, seed) {
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  const view = stageScreenshotScene(name, seed);
  let painted = 0;
  function paint() {
    resizeCanvas();
    sheetRenderer.draw(ctx, view);
    hudRenderer.draw(ctx, view);
    painted += 1;
    if (painted < 2) {
      requestAnimationFrame(paint);
    } else {
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

// ---- LIVE PLAY MODE ----
function runLiveGame(seed) {
  const rng = createRng(seed);
  const campaignSave = loadCampaignSave();
  const audio = new AudioEngine(campaignSave.muted);

  let rink = getRinkByIndex(campaignSave.currentRinkIndex);
  let match = new MatchState(rink, rink.rival);
  let iceMemory = new IceMemory(rink.ice.laneMemoryStrength, rink.ice.laneDecay);

  // Live turn state machine:
  // AIMING -> DELIVERY -> (resolution) -> AI_THINK -> AI_DELIVERY -> AIMING ... -> END_SUMMARY -> MATCH_OVER
  let phase = 'AIMING';
  let activeStone = null;
  let preShotSnapshot = null;
  let currentThrowMeta = null;
  let aiShotPlan = null;
  let aiThinkTimer = 0;

  let aimAngle = -0.04;
  let aimWeight = 0.42;
  let aimSpin = 1; // +1 in-turn, -1 out-turn
  let previewRollout = null;
  let unsweptGhostPath = null;
  let shotCards = [];
  let selectedCardId = 'draw';
  let rivalSpeech = rink.rival.calls?.draw || `${rink.rival.name} studies the ice`;

  let isSweeping = false;
  let sweepPhase = 0;
  let sweepStamina = SWEEP.maxStamina;
  let showLadder = false;
  let timeSec = 0;
  let effects = [];

  // Recompute exact physics-matched dotted preview path from current aim/weight/spin.
  function refreshPreview() {
    if (phase !== 'AIMING') {
      previewRollout = null;
      return;
    }
    previewRollout = simulateShotRollout({
      stones: match.stones,
      iceMemory,
      rinkIce: rink.ice,
      team: TEAM_PLAYER,
      aimAngle,
      weight: aimWeight,
      spin: aimSpin,
      sweepPlan: null,
      endNumber: match.endNumber,
      stoneNumber: match.stonesThrownInEnd + 1,
      sampleInterval: 4,
    });
  }

  function refreshShotCards() {
    shotCards = buildPlayerShotCards({
      stones: match.stones,
      iceMemory,
      rinkIce: rink.ice,
      hammer: match.hammer,
      stonesRemaining: match.stonesRemaining,
      stoneIndexInEnd: match.stonesThrownInEnd + 1,
    });
  }

  function spawnCollisionFx(col) {
    effects.push({
      type: 'shock',
      x: col.x,
      y: col.y,
      maxRadius: clamp(28 + col.impulse * 0.14, 34, 82),
      life: 0.42,
      maxLife: 0.42,
    });
    const sparkCount = clamp(Math.round(col.impulse / 22), 6, 18);
    for (let i = 0; i < sparkCount; i += 1) {
      const a = rng.next() * Math.PI * 2;
      const sp = rng.range(45, 165);
      effects.push({
        type: 'spark',
        x: col.x,
        y: col.y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: rng.range(1.8, 3.6),
        color: i % 2 === 0 ? '#ffe582' : '#ff9068',
        life: rng.range(0.22, 0.48),
        maxLife: 0.48,
      });
    }
  }

  function spawnSweepFrost(stone) {
    const speed = Math.hypot(stone.vx, stone.vy) || 1;
    const dx = stone.vx / speed;
    const dy = stone.vy / speed;
    for (let i = 0; i < 2; i += 1) {
      const side = rng.range(-15, 15);
      effects.push({
        type: 'frost',
        x: stone.x + dx * 22 - dy * side,
        y: stone.y + dy * 22 + dx * side,
        vx: -dx * rng.range(8, 28) + rng.range(-12, 12),
        vy: rng.range(-20, 20),
        size: rng.range(1.6, 3.4),
        life: 0.34,
        maxLife: 0.34,
      });
    }
  }

  function spawnCallout(x, y, text, color = '#ffe26a') {
    effects.push({
      type: 'callout',
      x: clamp(x, SHEET.left + 70, SHEET.right - 70),
      y: clamp(y - 28, SHEET.top + 24, SHEET.bottom - 24),
      vx: 0,
      vy: -18,
      text,
      color,
      life: 1.45,
      maxLife: 1.45,
    });
  }

  // Start a match on a chosen rink. On the very first boot (`warmMidEnd = true`),
  // open directly in a lively mid-end position so the player immediately sees stones,
  // glowing remembered lanes, and aims their throw with zero menus or empty-ice delay!
  function startMatchOnRink(rinkIndex, warmMidEnd = false) {
    rink = getRinkByIndex(rinkIndex);
    campaignSave.currentRinkIndex = rink.index;
    persistCampaignSave(campaignSave);

    match = new MatchState(rink, rink.rival);
    iceMemory = new IceMemory(rink.ice.laneMemoryStrength, rink.ice.laneDecay);
    effects = [];
    activeStone = null;
    unsweptGhostPath = null;
    isSweeping = false;
    sweepStamina = SWEEP.maxStamina;
    showLadder = false;

    if (warmMidEnd) {
      // Live opening position: End 3, tied 2-2, Hammer: YOU, 4 stones already played + 3 glowing lanes!
      match.endNumber = 3;
      match.hammer = TEAM_PLAYER;
      match.scores = [2, 2];
      match.endHistory = [
        { end: 1, playerPts: 2, rivalPts: 0, hammerTeam: TEAM_PLAYER },
        { end: 2, playerPts: 0, rivalPts: 2, hammerTeam: TEAM_RIVAL },
      ];
      match.stonesThrownInEnd = 4;
      match.stonesRemaining = [6, 6];

      const makeLane = (x0, y0, x1, y1, bendY) => {
        const pts = [];
        for (let i = 0; i <= 22; i += 1) {
          const t = i / 22;
          pts.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t + bendY * t * t * (1.3 - 0.3 * t) });
        }
        return pts;
      };
      iceMemory.stampLanePolyline(makeLane(236, 174, 948, 198, 44), TEAM_RIVAL, 1, 1, 0.78);
      iceMemory.stampLanePolyline(makeLane(246, 320, 956, 282, -46), TEAM_PLAYER, 2, 2, 0.84);
      iceMemory.stampLanePolyline(makeLane(230, 212, 920, 224, 28), TEAM_RIVAL, 3, 3, 0.90);
      iceMemory.totalLanesPainted = 14;

      match.stones = [
        createStone({ id: 10, team: TEAM_RIVAL, x: 664, y: 200, angle: 0.7 }),
        createStone({ id: 11, team: TEAM_PLAYER, x: 688, y: 300, angle: -0.9 }),
        createStone({ id: 12, team: TEAM_RIVAL, x: 974, y: 218, angle: 1.4 }),
        createStone({ id: 13, team: TEAM_PLAYER, x: 932, y: 282, angle: -0.3 }),
      ];
      match.pushLog(`${rink.rival.name.split(' ')[0].toUpperCase()}: Gold bites 4-foot along top lane`, TEAM_RIVAL);
      match.setBanner(
        `END 3 · HAMMER: YOU — YOUR THROW!`,
        `${rink.name} · Brush with Space/Mouse to polish lanes that stay all match`,
        'scarlet',
        6.5,
      );
      rivalSpeech = rink.rival.calls?.lane || `${rink.rival.name}: watch those glossy lanes!`;
      enterPlayerAiming();
    } else {
      match.reset(rink, rink.rival, TEAM_PLAYER);
      rivalSpeech = rink.rival.calls?.draw || `${rink.rival.name}: good curling!`;
      beginNextTurn();
    }
  }

  function enterPlayerAiming() {
    phase = 'AIMING';
    activeStone = null;
    unsweptGhostPath = null;
    isSweeping = false;
    sweepStamina = Math.min(SWEEP.maxStamina, sweepStamina + 28);
    refreshShotCards();
    if (shotCards.length > 0) {
      // Snap default aim gently toward the recommended draw card so first throw feels intuitive!
      aimAngle = shotCards[0].aimAngle;
      aimWeight = shotCards[0].weight;
      aimSpin = shotCards[0].spin;
      selectedCardId = shotCards[0].id;
    }
    refreshPreview();
    announce(`End ${match.endNumber}. Your throw. ${match.stonesRemaining[0]} stones left.`);
  }

  function beginNextTurn() {
    if (match.isEndComplete()) {
      const summary = match.finalizeEnd();
      phase = match.matchOver ? 'MATCH_OVER' : 'END_SUMMARY';
      activeStone = null;
      unsweptGhostPath = null;
      isSweeping = false;
      audio.playEndChime(summary.winner === TEAM_PLAYER || match.matchWinner === TEAM_PLAYER);

      if (match.matchOver) {
        recordMatchResult(
          campaignSave,
          rink.index,
          match.scores[TEAM_PLAYER],
          match.scores[TEAM_RIVAL],
          match.endNumber,
          iceMemory.totalLanesPainted,
        );
        announce(`Match over. Final score You ${match.scores[0]}, Rival ${match.scores[1]}.`);
      } else {
        announce(`End ${match.endNumber} finished. Score You ${match.scores[0]}, Rival ${match.scores[1]}.`);
      }
      return;
    }

    const thrower = match.getCurrentThrower();
    if (thrower === TEAM_PLAYER) {
      enterPlayerAiming();
    } else {
      // Rival AI Skip turn!
      phase = 'AI_THINK';
      activeStone = null;
      unsweptGhostPath = null;
      isSweeping = false;
      aiShotPlan = chooseAiShot({
        stones: match.stones,
        iceMemory,
        rink,
        rival: rink.rival,
        hammer: match.hammer,
        stonesRemaining: match.stonesRemaining,
        stoneIndexInEnd: match.stonesThrownInEnd + 1,
        rng,
      });
      rivalSpeech = aiShotPlan.callText;
      aiThinkTimer = 0.85;
      match.setBanner(
        `${rink.rival.name.split(' ')[0].toUpperCase()} CALLS: ${aiShotPlan.weightBand} ${aiShotPlan.label.toUpperCase()}`,
        aiShotPlan.callText,
        'gold',
        2.6,
      );
      announce(aiShotPlan.callText);
    }
  }

  // Launch a stone (either player or AI) and precompute its unswept ghost line + lane carry delta.
  function launchStone({ team, angle, weight, spin, sweepPlan }) {
    preShotSnapshot = capturePreShotSnapshot(match.stones);
    match.consumeStoneForTeam(team);
    iceMemory.endRibbon();

    // Compute unswept ghost path BEFORE stone slides so sweeping visibly bends away from it!
    const unsweptRollout = simulateShotRollout({
      stones: match.stones,
      iceMemory,
      rinkIce: rink.ice,
      team,
      aimAngle: angle,
      weight,
      spin,
      sweepPlan: null,
      endNumber: match.endNumber,
      stoneNumber: match.stonesThrownInEnd,
      sampleInterval: 5,
    });
    unsweptGhostPath = unsweptRollout.path;

    // Precompute virgin-ice vs lane-field carry difference for accurate consequence banners.
    const carryInfo = computeLaneCarryDelta({
      stonesBefore: match.stones,
      iceMemory,
      rinkIce: rink.ice,
      team,
      aimAngle: angle,
      weight,
      spin,
      sweepPlan,
    });

    activeStone = createThrownStone({
      team,
      aimAngle: angle,
      weight,
      spin,
      endNumber: match.endNumber,
      stoneNumber: match.stonesThrownInEnd,
    });
    match.stones.push(activeStone);

    currentThrowMeta = {
      team,
      angle,
      weight,
      spin,
      sweepPlan,
      carryDeltaMeters: Math.max(0, carryInfo.deltaCarryMeters),
      laneBonusShown: false,
    };

    phase = team === TEAM_PLAYER ? 'DELIVERY' : 'AI_DELIVERY';
    previewRollout = null;
    audio.playRelease();
  }

  function finishDelivery() {
    iceMemory.endRibbon();
    isSweeping = false;

    const outcome = resolveShotOutcome({
      stones: match.stones,
      thrown: activeStone,
      preSnapshot: preShotSnapshot,
      stoneIndexInEnd: match.stonesThrownInEnd,
      carryDeltaMeters: currentThrowMeta?.carryDeltaMeters ?? 0,
      rivalName: rink.rival.name,
    });

    match.setBanner(outcome.bannerTitle, outcome.bannerSub, outcome.bannerTone, 4.8);
    match.pushLog(outcome.logLine, activeStone.team);
    if (outcome.isBigShot) {
      audio.playCrowdSwell(outcome.removedOppCount >= 2 ? 1.0 : 0.72);
    }
    announce(`${outcome.bannerTitle}. ${outcome.bannerSub}`);

    activeStone = null;
    unsweptGhostPath = null;
    beginNextTurn();
  }

  // ---- Input controller callbacks ----
  const input = new InputController(canvas, {
    onFirstInteraction: () => audio.unlock(),
    getPhase: () => phase,
    getWeight: () => aimWeight,
    isLadderOpen: () => showLadder,
    toggleMute: () => {
      const m = audio.toggleMute();
      campaignSave.muted = m;
      persistCampaignSave(campaignSave);
    },
    toggleLadder: () => {
      showLadder = !showLadder;
    },
    onLadderClick: (x, y) => {
      const idx = hudRenderer.hitTestLadderRink(x, y);
      if (idx >= 0 && idx < campaignSave.unlockedRinks) {
        startMatchOnRink(idx, false);
        return true;
      }
      showLadder = false;
      return true;
    },
    toggleSpin: () => {
      aimSpin = aimSpin >= 0 ? -1 : 1;
      selectedCardId = null;
      refreshPreview();
    },
    setSpin: (dir) => {
      if (phase !== 'AIMING') return;
      aimSpin = dir >= 0 ? 1 : -1;
      selectedCardId = null;
      refreshPreview();
    },
    setWeight: (w) => {
      if (phase !== 'AIMING') return;
      aimWeight = clamp(w, 0.04, 1.0);
      selectedCardId = null;
      refreshPreview();
    },
    adjustWeight: (delta) => {
      if (phase !== 'AIMING') return;
      aimWeight = clamp(aimWeight + delta, 0.04, 1.0);
      selectedCardId = null;
      refreshPreview();
    },
    aimAtPoint: (x, y) => {
      if (phase !== 'AIMING') return;
      const dx = Math.max(40, x - SHEET.deliveryX);
      const dy = y - SHEET.centerY;
      aimAngle = clamp(Math.atan2(dy, dx), -0.32, 0.32);
      selectedCardId = null;
      refreshPreview();
    },
    selectShotCard: (idx) => {
      if (phase !== 'AIMING' || !shotCards[idx]) return;
      const card = shotCards[idx];
      aimAngle = card.aimAngle;
      aimWeight = card.weight;
      aimSpin = card.spin;
      selectedCardId = card.id;
      refreshPreview();
    },
    releaseThrow: () => {
      if (phase !== 'AIMING') return;
      launchStone({
        team: TEAM_PLAYER,
        angle: aimAngle,
        weight: aimWeight,
        spin: aimSpin,
        sweepPlan: null,
      });
    },
    onPrimaryAction: () => {
      if (showLadder) {
        showLadder = false;
        return;
      }
      if (phase === 'AIMING') {
        launchStone({
          team: TEAM_PLAYER,
          angle: aimAngle,
          weight: aimWeight,
          spin: aimSpin,
          sweepPlan: null,
        });
      } else if (phase === 'END_SUMMARY') {
        match.beginNextEnd(iceMemory);
        beginNextTurn();
      } else if (phase === 'MATCH_OVER') {
        const won = match.matchWinner === TEAM_PLAYER;
        const nextIdx = won && rink.index < RULES.campaignRinks - 1 ? rink.index + 1 : rink.index;
        startMatchOnRink(nextIdx, false);
      }
    },
    restartMatch: () => {
      startMatchOnRink(rink.index, false);
    },
  });

  // ---- Fixed-Timestep Simulation Step ----
  function simStep(dt) {
    timeSec += dt;
    iceMemory.tickVisualGlow(dt);

    // Tick banner visibility timer.
    if (match.currentBanner && match.currentBanner.timer > 0 && phase !== 'END_SUMMARY' && phase !== 'MATCH_OVER') {
      match.currentBanner.timer = Math.max(0, match.currentBanner.timer - dt);
    }

    // Tick particle & callout effects.
    for (let i = effects.length - 1; i >= 0; i -= 1) {
      const fx = effects[i];
      fx.life -= dt;
      if (fx.life <= 0) {
        effects.splice(i, 1);
        continue;
      }
      if (fx.vx) fx.x += fx.vx * dt;
      if (fx.vy) fx.y += fx.vy * dt;
    }

    // Continuous keyboard weight adjust while aiming.
    if (phase === 'AIMING' && !showLadder) {
      input.tickContinuousKeys(dt);
      sweepStamina = Math.min(SWEEP.maxStamina, sweepStamina + SWEEP.recoverPerSecond * dt);
      audio.updateMotion(0, false, dt);
      return;
    }

    if (phase === 'AI_THINK') {
      aiThinkTimer -= dt;
      audio.updateMotion(0, false, dt);
      if (aiThinkTimer <= 0 && aiShotPlan) {
        launchStone({
          team: TEAM_RIVAL,
          angle: aiShotPlan.aimAngle,
          weight: aiShotPlan.weight,
          spin: aiShotPlan.spin,
          sweepPlan: aiShotPlan.sweepPlan,
        });
      }
      return;
    }

    if (phase === 'DELIVERY' || phase === 'AI_DELIVERY') {
      let sweepNow = false;
      let sweepPower = 1.0;

      if (phase === 'DELIVERY') {
        const wantsSweep = input.isSweepingRequested() && activeStone && activeStone.inPlay && !activeStone.touchedOther && activeStone.x >= SHEET.nearHogX - 40;
        if (wantsSweep && (isSweeping ? sweepStamina > 1 : sweepStamina >= SWEEP.minToStart)) {
          sweepNow = true;
          sweepStamina = Math.max(0, sweepStamina - SWEEP.drainPerSecond * dt);
        } else {
          sweepStamina = Math.min(SWEEP.maxStamina, sweepStamina + SWEEP.recoverPerSecond * 0.6 * dt);
        }
      } else if (phase === 'AI_DELIVERY' && currentThrowMeta?.sweepPlan && activeStone && activeStone.inPlay) {
        const sp = currentThrowMeta.sweepPlan;
        if (activeStone.x >= sp.startX && activeStone.x <= sp.endX && !activeStone.touchedOther) {
          sweepNow = true;
          sweepPower = sp.intensity ?? 0.85;
        }
      }

      if (isSweeping && !sweepNow) {
        iceMemory.endRibbon();
      }
      isSweeping = sweepNow;
      if (isSweeping) {
        sweepPhase += dt;
        if (activeStone) spawnSweepFrost(activeStone);
      }

      const ev = stepPhysics({
        stones: match.stones,
        activeStone,
        iceMemory,
        rinkIce: rink.ice,
        sweeping: isSweeping,
        sweepIntensity: sweepPower,
        recordMemory: true,
        dt,
      });

      // Handle collision audio & visual shockwaves.
      for (let i = 0; i < ev.collisions.length; i += 1) {
        const col = ev.collisions[i];
        audio.playCollision(col.impulse);
        spawnCollisionFx(col);
      }

      // Handle scraped lane-edge curl kick feedback!
      for (let i = 0; i < ev.edgeKicks.length; i += 1) {
        const ek = ev.edgeKicks[i];
        audio.playEdgeKick();
        spawnCallout(ek.x, ek.y, 'EDGE KICK!', '#7be8ff');
      }

      // Trigger inline floating callout when a stone visibly rides a remembered lane!
      if (activeStone && !currentThrowMeta.laneBonusShown && activeStone.laneDistancePx > 58) {
        currentThrowMeta.laneBonusShown = true;
        const laneOwner = activeStone.laneTeamRidden === TEAM_PLAYER ? 'SCARLET' : 'GOLD';
        spawnCallout(activeStone.x, activeStone.y, `RIDING ${laneOwner} LANE!`, '#ffe26a');
      }

      // Track peak moving speed for continuous rumble audio.
      let maxSpd = 0;
      for (let i = 0; i < match.stones.length; i += 1) {
        const s = match.stones[i];
        if (!s.inPlay) continue;
        const sp = Math.hypot(s.vx, s.vy);
        if (sp > maxSpd) maxSpd = sp;
      }
      audio.updateMotion(maxSpd, isSweeping, dt);

      if (!ev.anyMoving) {
        finishDelivery();
      }
      return;
    }

    // END_SUMMARY / MATCH_OVER idle audio fade.
    audio.updateMotion(0, false, dt);
  }

  // Boot immediately into live curling play!
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  startMatchOnRink(campaignSave.currentRinkIndex, true);

  let accumulator = 0;
  let lastTime = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - lastTime) / 1000, MAX_FRAME_DT);
    lastTime = now;
    accumulator += elapsed;

    while (accumulator >= STEP) {
      simStep(STEP);
      accumulator -= STEP;
    }

    const houseResult = scoreHouse(match.stones);
    const view = {
      match,
      rink,
      iceMemory,
      stones: match.stones,
      activeStone,
      houseResult,
      phase,
      isSweeping,
      forceShowSweepers: false,
      showHeroSkip: phase === 'AIMING' || phase === 'DELIVERY',
      heroSkipTeam: TEAM_PLAYER,
      sweepPhase,
      sweepStamina,
      aimAngle,
      aimWeight,
      aimSpin,
      previewRollout,
      unsweptGhostPath,
      shotCards,
      selectedCardId,
      rivalSpeech,
      banner: match.currentBanner,
      forceShowBanner: phase === 'END_SUMMARY' || phase === 'MATCH_OVER',
      showCalipers: phase === 'END_SUMMARY' || phase === 'MATCH_OVER',
      effects,
      hoverId: input.hoverId,
      muted: audio.muted,
      showLadder,
      campaignSave,
      timeSec,
    };

    sheetRenderer.draw(ctx, view);
    hudRenderer.draw(ctx, view);
  }

  requestAnimationFrame(frame);
}

if (shotParam) {
  runScreenshotMode(shotParam, initialSeed);
} else {
  runLiveGame(initialSeed);
}
