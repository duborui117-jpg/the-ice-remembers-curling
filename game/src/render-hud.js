// Canvas HUD, Curling Scoreboard, Weight Gauge, Shot-Call Cards, Rival Portrait,
// Giant Consequence Banner, Lane-Memory Legend, and Campaign Ladder Overlay.
// Designed for 10/10 poster clarity at both full 1280x480 and 768x480 thumbnail scale.

import {
  CANVAS,
  FGZ,
  HUD_RECTS,
  PALETTE,
  RULES,
  SHEET,
  SWEEP,
  TEAM_PLAYER,
  TEAM_RIVAL,
  TEAMS,
  WEIGHT_BANDS,
  getWeightBand,
} from './config.js';
import { CAMPAIGN_RINKS } from './campaign.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export class HudRenderer {
  // Draw the entire HUD layer over the sheet.
  draw(ctx, view) {
    this.drawTopScoreboard(ctx, view);
    this.drawLeftControlRail(ctx, view);
    this.drawLaneLegendAndShotLog(ctx, view);
    this.drawBottomTacticalBar(ctx, view);

    // Giant poster consequence banner (largest typography on screen!).
    if (view.banner && view.banner.title && (view.banner.timer > 0 || view.forceShowBanner)) {
      this.drawConsequenceBanner(ctx, view.banner);
    }

    // Optional End Summary or Match Over strip (non-obscuring so the house stays visible!).
    if (view.phase === 'MATCH_OVER') {
      this.drawMatchOverCard(ctx, view);
    }

    // Optional 12-Rink Campaign Ladder drawer (toggled with L or Trophy button).
    if (view.showLadder) {
      this.drawCampaignLadderOverlay(ctx, view);
    }
  }

  // ---- 1. Top Club-Style Curling Scoreboard Bar (y = 0..56) ----
  drawTopScoreboard(ctx, view) {
    const match = view.match;
    const rink = view.rink;
    const laneCount = view.iceMemory ? view.iceMemory.totalLanesPainted : 0;

    // Deep slate-teal header bar with warm wood bottom bevel.
    const barGrad = ctx.createLinearGradient(0, 0, 0, 56);
    barGrad.addColorStop(0, '#0a252e');
    barGrad.addColorStop(1, '#103642');
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, 0, CANVAS.width, 55);

    ctx.fillStyle = '#b97a42';
    ctx.fillRect(0, 54, CANVAS.width, 2);

    // Left block: Game Title + Rink & Lane Counter (x = 12..342).
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe182';
    ctx.font = '900 17px system-ui, -apple-system, sans-serif';
    ctx.fillText('THE ICE REMEMBERS', 14, 18);

    ctx.fillStyle = '#c5dfe0';
    ctx.font = '700 10.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(`RINK ${rink.index + 1}/${RULES.campaignRinks} · ${rink.name.toUpperCase()}`, 14, 36);

    // Remembered lanes badge pill.
    ctx.fillStyle = 'rgba(240, 186, 48, 0.16)';
    roundRectPath(ctx, 224, 9, 128, 19, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 186, 48, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffdf7e';
    ctx.font = '800 9.5px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${laneCount} REMEMBERED LANES`, 288, 18.8);

    // Center block: Authentic End-by-End Curling Scoreboard (x = 364..868).
    const sbX = 364;
    const sbY = 6;
    const labelW = 84;
    const totalEndsShown = Math.max(RULES.endsPerMatch, match.endNumber);
    const cellW = 36;
    const totalColW = 46;
    const sbW = labelW + totalEndsShown * cellW + totalColW;
    const sbH = 44;

    ctx.fillStyle = '#071c23';
    roundRectPath(ctx, sbX, sbY, sbW, sbH, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(216, 236, 238, 0.30)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Header row (END 1..8, T)
    ctx.fillStyle = '#133d4b';
    ctx.fillRect(sbX + 1, sbY + 1, sbW - 2, 13);

    ctx.font = '800 9px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#a4c7cb';
    ctx.fillText('TEAM / HAMMER', sbX + labelW * 0.5, sbY + 7.5);

    for (let e = 1; e <= totalEndsShown; e += 1) {
      const cx = sbX + labelW + (e - 1) * cellW;
      const isCurr = e === match.endNumber;
      if (isCurr) {
        ctx.fillStyle = 'rgba(255, 222, 102, 0.22)';
        ctx.fillRect(cx, sbY + 1, cellW, sbH - 2);
      }
      ctx.fillStyle = isCurr ? '#ffe278' : '#b2cfd3';
      ctx.fillText(e > RULES.endsPerMatch ? 'EE' : String(e), cx + cellW * 0.5, sbY + 7.5);
    }

    const totX = sbX + labelW + totalEndsShown * cellW;
    ctx.fillStyle = '#ffe278';
    ctx.fillText('TOT', totX + totalColW * 0.5, sbY + 7.5);

    // Team rows (YOU = Scarlet, RIVAL = Gold).
    const rows = [
      { team: TEAM_PLAYER, label: 'YOU', y: sbY + 14, color: TEAMS[0].bright, score: match.scores[0] },
      { team: TEAM_RIVAL, label: 'RIVAL', y: sbY + 29, color: TEAMS[1].bright, score: match.scores[1] },
    ];

    for (let r = 0; r < rows.length; r += 1) {
      const row = rows[r];
      // Horizontal divider
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sbX + 1, row.y);
      ctx.lineTo(sbX + sbW - 1, row.y);
      ctx.stroke();

      // Team colour swatch
      ctx.fillStyle = row.color;
      ctx.fillRect(sbX + 4, row.y + 3, 6, 9);

      // Team label
      ctx.fillStyle = '#f7f3e6';
      ctx.font = '800 10px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(row.label, sbX + 14, row.y + 8);

      // Golden HAMMER badge on the row that holds last-stone advantage!
      if (match.hammer === row.team) {
        this.drawHammerIcon(ctx, sbX + 66, row.y + 7.5, 5.5);
      }

      // Per-end scores
      ctx.textAlign = 'center';
      ctx.font = '800 11px system-ui, -apple-system, sans-serif';
      for (let e = 1; e <= totalEndsShown; e += 1) {
        const cx = sbX + labelW + (e - 1) * cellW;
        const hist = match.endHistory.find((h) => h.end === e);
        if (hist) {
          const pts = row.team === TEAM_PLAYER ? hist.playerPts : hist.rivalPts;
          ctx.fillStyle = pts > 0 ? row.color : 'rgba(182, 206, 210, 0.45)';
          ctx.fillText(String(pts), cx + cellW * 0.5, row.y + 8);
        } else if (e === match.endNumber) {
          ctx.fillStyle = 'rgba(255, 226, 120, 0.55)';
          ctx.fillText('·', cx + cellW * 0.5, row.y + 8);
        }
      }

      // Row total
      ctx.fillStyle = '#fff9e6';
      ctx.font = '900 12px system-ui, -apple-system, sans-serif';
      ctx.fillText(String(row.score), totX + totalColW * 0.5, row.y + 8);
    }

    // Vertical column gridlines.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.lineWidth = 1;
    for (let e = 0; e <= totalEndsShown; e += 1) {
      const gx = sbX + labelW + e * cellW;
      ctx.beginPath();
      ctx.moveTo(gx, sbY + 1);
      ctx.lineTo(gx, sbY + sbH - 1);
      ctx.stroke();
    }

    // Right block: HUGE Broadcast Readout — END X · HAMMER: YOU · YOU 5 – 4 RIVAL (x = 890..1268).
    const pillX = 886;
    const pillW = 382;
    ctx.fillStyle = '#071b22';
    roundRectPath(ctx, pillX, 6, pillW, 44, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 198, 72, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Left half of right pill: END & HAMMER status.
    const hammerName = match.hammer === TEAM_PLAYER ? 'YOU' : 'RIVAL';
    const endTag = match.endNumber > RULES.endsPerMatch ? `EXTRA END` : `END ${match.endNumber}/${RULES.endsPerMatch}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe278';
    ctx.font = '900 13px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${endTag}`, pillX + 12, 19);

    ctx.fillStyle = match.hammer === TEAM_PLAYER ? '#ff8b8b' : '#ffd86b';
    ctx.font = '800 11px system-ui, -apple-system, sans-serif';
    ctx.fillText(`HAMMER: ${hammerName}`, pillX + 12, 37);

    // Vertical divider inside pill.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.moveTo(pillX + 132, 11);
    ctx.lineTo(pillX + 132, 45);
    ctx.stroke();

    // Big bold score numerals: YOU 5 – 4 RIVAL.
    ctx.textAlign = 'center';
    ctx.fillStyle = TEAMS[0].bright;
    ctx.font = '900 13px system-ui, -apple-system, sans-serif';
    ctx.fillText('YOU', pillX + 168, 28);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${match.scores[0]} – ${match.scores[1]}`, pillX + 240, 29);

    ctx.fillStyle = TEAMS[1].bright;
    ctx.font = '900 13px system-ui, -apple-system, sans-serif';
    ctx.fillText('RIVAL', pillX + 320, 28);
  }

  drawHammerIcon(ctx, cx, cy, sz) {
    ctx.save();
    ctx.translate(cx, cy);
    // Handle
    ctx.strokeStyle = '#d9a46d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-sz, sz * 0.7);
    ctx.lineTo(sz * 0.4, -sz * 0.4);
    ctx.stroke();
    // Golden hammer head
    ctx.fillStyle = '#ffe066';
    ctx.strokeStyle = '#4a3204';
    ctx.lineWidth = 0.8;
    ctx.save();
    ctx.translate(sz * 0.35, -sz * 0.35);
    ctx.rotate(-0.7);
    roundRectPath(ctx, -4.5, -2.5, 9, 5, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  // ---- 2. Left Control Rail: Stones Rack, Big Weight Gauge, Curl Toggle, Stamina, Utility Buttons ----
  drawLeftControlRail(ctx, view) {
    const match = view.match;

    // Backing panel rail (x = 4..102, y = 60..414)
    ctx.fillStyle = 'rgba(8, 28, 35, 0.90)';
    roundRectPath(ctx, 5, 60, 96, 355, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(182, 214, 214, 0.25)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // A. Stones-Remaining Rack (y = 64..116).
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#a6c4c7';
    ctx.font = '800 8.5px system-ui, -apple-system, sans-serif';
    ctx.fillText('STONES LEFT', 53, 71);

    for (let team = 0; team < 2; team += 1) {
      const rem = match.stonesRemaining[team];
      const ry = 85 + team * 17;
      for (let i = 0; i < RULES.stonesPerTeam; i += 1) {
        const sx = 16 + i * 10.6;
        const alive = i < rem;
        ctx.fillStyle = alive ? (team === 0 ? TEAMS[0].bright : TEAMS[1].bright) : 'rgba(255, 255, 255, 0.12)';
        ctx.beginPath();
        ctx.arc(sx, ry, 4.1, 0, Math.PI * 2);
        ctx.fill();
        if (alive) {
          ctx.strokeStyle = 'rgba(15, 24, 28, 0.65)';
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
    }

    // Active turn or FGZ shield micro-status line.
    const fgzActive = match.stonesThrownInEnd < FGZ.maxProtectedThrows;
    ctx.fillStyle = fgzActive ? '#7be0d8' : '#f5d27a';
    ctx.font = '800 8px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      fgzActive ? `FGZ ON (${match.stonesThrownInEnd}/${FGZ.maxProtectedThrows})` : `STONE ${Math.min(16, match.stonesThrownInEnd + 1)}/16`,
      53,
      113,
    );

    // B. BIG WEIGHT GAUGE (y = 122..296) naming PEEL / HIT / FREEZE / DRAW / GUARD!
    const g = HUD_RECTS.weightGauge;
    ctx.fillStyle = '#071b22';
    roundRectPath(ctx, g.x, g.y, g.w, g.h, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const band = getWeightBand(view.aimWeight);
    // Active band header pill inside gauge.
    ctx.fillStyle = band.color;
    roundRectPath(ctx, g.x + 4, g.y + 4, g.w - 8, 22, 4);
    ctx.fill();
    ctx.fillStyle = '#0c181d';
    ctx.font = '900 11.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(band.label, g.x + g.w * 0.5, g.y + 15.5);

    // Vertical segmented weight scale (PEEL top -> GUARD bottom), clear separation between bar & text.
    const barX = g.x + 8;
    const barY = g.y + 32;
    const barW = 13;
    const barH = g.h - 40;
    const labelX = barX + barW + 8;
    const labelMaxW = g.x + g.w - labelX - 4;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < WEIGHT_BANDS.length; i += 1) {
      const b = WEIGHT_BANDS[i];
      // Invert Y so PEEL (1.0) is at top, GUARD (0.0) at bottom.
      const yTop = barY + (1 - b.max) * barH;
      const segH = (b.max - b.min) * barH;
      ctx.fillStyle = b.color;
      ctx.globalAlpha = b.id === band.id ? 0.96 : 0.42;
      ctx.fillRect(barX, yTop + 0.5, barW, Math.max(2, segH - 1));
      ctx.globalAlpha = 1;

      // Zone name cleanly to the right of the bar (never colliding with bar or needle).
      ctx.font = b.id === band.id ? '900 9px system-ui, -apple-system, sans-serif' : '700 8.5px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = b.id === band.id ? '#fff9e6' : '#95b9bd';
      ctx.fillText(b.label, labelX, yTop + segH * 0.5 + 0.5, labelMaxW);
    }

    // Live glowing weight needle pointer on the LEFT flank of the bar (zero overlap with band labels!).
    const needleY = barY + (1 - clamp(view.aimWeight, 0, 1)) * barH;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#081b22';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(barX - 5, needleY - 4);
    ctx.lineTo(barX - 5, needleY + 4);
    ctx.lineTo(barX + 1, needleY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(barX, needleY);
    ctx.lineTo(barX + barW + 1, needleY);
    ctx.stroke();
    ctx.textAlign = 'center';

    // C. Curl Turn Toggle Button (y = 304..338).
    const tt = HUD_RECTS.turnToggle;
    const inTurn = view.aimSpin >= 0;
    ctx.fillStyle = view.hoverId === 'turn' ? '#1c5666' : '#103540';
    roundRectPath(ctx, tt.x, tt.y, tt.w, tt.h, 6);
    ctx.fill();
    ctx.strokeStyle = '#f2c648';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe588';
    ctx.font = '900 10.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(inTurn ? 'IN-TURN ↻' : 'OUT-TURN ↺', tt.x + tt.w * 0.5, tt.y + 12);
    ctx.fillStyle = '#b4d2d6';
    ctx.font = '700 8.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(inTurn ? 'Curls Down [A/D]' : 'Curls Up [A/D]', tt.x + tt.w * 0.5, tt.y + 25);

    // D. Sweeper Stamina Meter (y = 346..376).
    const sb = HUD_RECTS.staminaBar;
    const stamFrac = clamp((view.sweepStamina ?? SWEEP.maxStamina) / SWEEP.maxStamina, 0, 1);
    ctx.fillStyle = '#071b22';
    roundRectPath(ctx, sb.x, sb.y, sb.w, sb.h, 5);
    ctx.fill();
    ctx.strokeStyle = view.isSweeping ? '#ffe26a' : 'rgba(182, 214, 214, 0.25)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.fillStyle = view.isSweeping ? '#ffe26a' : '#a6c4c7';
    ctx.font = '800 8.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(view.isSweeping ? 'SWEEPING!' : 'SWEEP STAMINA', sb.x + sb.w * 0.5, sb.y + 9);

    const fillW = Math.max(0, (sb.w - 10) * stamFrac);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    roundRectPath(ctx, sb.x + 5, sb.y + 16, sb.w - 10, 9, 3);
    ctx.fill();
    ctx.fillStyle = stamFrac > 0.35 ? '#4dd4c6' : '#e05848';
    roundRectPath(ctx, sb.x + 5, sb.y + 16, fillW, 9, 3);
    ctx.fill();

    // E. Mute & Campaign Ladder buttons (y = 382..410).
    const mb = HUD_RECTS.muteBtn;
    ctx.fillStyle = view.hoverId === 'mute' ? '#1c5666' : '#103540';
    roundRectPath(ctx, mb.x, mb.y, mb.w, mb.h, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = view.muted ? '#e07a68' : '#e8f5f5';
    ctx.font = '800 10px system-ui, -apple-system, sans-serif';
    ctx.fillText(view.muted ? 'MUTE' : 'SFX', mb.x + mb.w * 0.5, mb.y + 14.5);

    const lb = HUD_RECTS.ladderBtn;
    ctx.fillStyle = view.showLadder || view.hoverId === 'ladder' ? '#8c6414' : '#103540';
    roundRectPath(ctx, lb.x, lb.y, lb.w, lb.h, 5);
    ctx.fill();
    ctx.strokeStyle = '#f2c648';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffe588';
    ctx.font = '800 9px system-ui, -apple-system, sans-serif';
    ctx.fillText('RINKS', lb.x + lb.w * 0.5, lb.y + 14.5);
  }

  // ---- 3. Lane-Memory Legend Pill & Compact Running Shot Log ----
  drawLaneLegendAndShotLog(ctx, view) {
    // Lane-Memory Legend badge pinned cleanly along bottom-left corner of the sheet apron
    // (x = 122..516, y = 382..402) so every screenshot explains THE ONE STRANGE LAW at a glance!
    const lx = 120;
    const ly = 382;
    const lw = 412;
    const lh = 20;

    ctx.fillStyle = 'rgba(9, 30, 38, 0.86)';
    roundRectPath(ctx, lx, ly, lw, lh, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 198, 72, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Scarlet & Gold glossy lane swatches
    ctx.fillStyle = '#ef4747';
    roundRectPath(ctx, lx + 7, ly + 5, 16, 10, 3);
    ctx.fill();
    ctx.fillStyle = '#f7c948';
    roundRectPath(ctx, lx + 27, ly + 5, 16, 10, 3);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff5d6';
    ctx.font = '800 9.5px system-ui, -apple-system, sans-serif';
    ctx.fillText('POLISHED LANE = STRAIGHTER + FARTHER  ·  SCRAPED EDGE = EXTRA CURL', lx + 50, ly + 10.5);

    // Compact 2-line running shot log tucked cleanly along bottom-mid-right of ice (x = 542..848, y = 374..402)
    // only when not overlapping house stones.
    const log = view.match?.shotLog || [];
    if (log.length > 0) {
      const logX = 542;
      const logY = 378;
      const logW = 294;
      const logH = 24;
      ctx.fillStyle = 'rgba(9, 30, 38, 0.82)';
      roundRectPath(ctx, logX, logY, logW, logH, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(182, 214, 214, 0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const latest = log[0];
      const dotColor = latest.team === TEAM_PLAYER ? TEAMS[0].bright : latest.team === TEAM_RIVAL ? TEAMS[1].bright : '#a6c4c7';
      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(logX + 10, logY + 12, 3.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#dceeed';
      ctx.font = '700 9.5px system-ui, -apple-system, sans-serif';
      ctx.fillText(`LAST: ${latest.text}`, logX + 19, logY + 12.5, logW - 26);
    }
  }

  // ---- 4. Bottom Tactical Bar: 3 Shot-Call Cards, Rival Portrait Card, Action Button, Controls Strip ----
  drawBottomTacticalBar(ctx, view) {
    // Deep teal bottom deck backdrop.
    ctx.fillStyle = '#09232c';
    ctx.fillRect(0, 412, CANVAS.width, 68);
    ctx.fillStyle = '#8a5528';
    ctx.fillRect(0, 411, CANVAS.width, 2);

    // A. Three Interactive Shot-Call Cards.
    const cards = view.shotCards || [];
    for (let i = 0; i < HUD_RECTS.shotCards.length; i += 1) {
      const rect = HUD_RECTS.shotCards[i];
      const card = cards[i] || {
        id: ['draw', 'takeout', 'guard'][i],
        title: ['DRAW TO THE BUTTON', 'TAKEOUT', 'GUARD THE LANE'][i],
        shortKey: String(i + 1),
        band: ['DRAW', 'HIT', 'GUARD'][i],
        spin: 1,
        riskText: 'Click to set shot preset',
        accent: ['#45a365', '#d9483b', '#e0a81c'][i],
      };

      const isSelected = view.selectedCardId === card.id;
      const isHovered = view.hoverId === `card-${i}`;

      ctx.fillStyle = isSelected ? '#154756' : (isHovered ? '#123e4c' : '#0d2e39');
      roundRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 7);
      ctx.fill();

      ctx.strokeStyle = isSelected ? '#ffe26a' : (isHovered ? '#a2d2d8' : 'rgba(182, 214, 214, 0.30)');
      ctx.lineWidth = isSelected ? 2.0 : 1.1;
      ctx.stroke();

      // Left vertical colour accent bar.
      ctx.fillStyle = card.accent;
      roundRectPath(ctx, rect.x + 3, rect.y + 4, 5, rect.h - 8, 3);
      ctx.fill();

      // Key badge [1] [2] [3]
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      roundRectPath(ctx, rect.x + 13, rect.y + 7, 17, 16, 4);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe588';
      ctx.font = '900 10px system-ui, -apple-system, sans-serif';
      ctx.fillText(card.shortKey, rect.x + 21.5, rect.y + 15.5);

      // Card Title
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fbf6e8';
      ctx.font = '900 11.5px system-ui, -apple-system, sans-serif';
      ctx.fillText(card.title, rect.x + 35, rect.y + 15.5, rect.w - 86);

      // Weight & Turn preset pill on right
      ctx.fillStyle = card.accent;
      roundRectPath(ctx, rect.x + rect.w - 50, rect.y + 7, 44, 15, 4);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#09181d';
      ctx.font = '900 8.5px system-ui, -apple-system, sans-serif';
      ctx.fillText(`${card.band} ${card.spin >= 0 ? '↻' : '↺'}`, rect.x + rect.w - 28, rect.y + 14.8);

      // Tactical plan & risk line in plain words.
      ctx.textAlign = 'left';
      ctx.fillStyle = '#bdd8dc';
      ctx.font = '700 10px system-ui, -apple-system, sans-serif';
      ctx.fillText(card.riskText, rect.x + 14, rect.y + 36.5, rect.w - 22);
    }

    // B. Rival Skip Portrait + Live Speech Card (x = 804..1110).
    this.drawRivalPortraitCard(ctx, view);

    // C. Context Action Button (x = 1118..1270).
    this.drawActionButton(ctx, view);

    // D. Single compact Controls Help line along the bottom edge (y = 468..479).
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8cb2b8';
    ctx.font = '700 9.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      'AIM: Mouse   ·   WEIGHT: Drag / Wheel / ↑↓   ·   CURL: A/D   ·   THROW & HOLD TO SWEEP: Click / Space   ·   CARDS: 1–3   ·   M: Mute   ·   L: 12-Rink Ladder   ·   R: Restart',
      CANVAS.width * 0.5,
      473,
    );
  }

  drawRivalPortraitCard(ctx, view) {
    const r = HUD_RECTS.rivalCard;
    const rival = view.rink.rival;
    const speech = view.rivalSpeech || rival.calls?.draw || `${rival.name} eyes the house`;

    ctx.fillStyle = '#0c2c37';
    roundRectPath(ctx, r.x, r.y + 2, r.w, r.h - 4, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(247, 201, 72, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Hand-drawn vector portrait avatar (left side of card).
    const px = r.x + 26;
    const py = r.y + 28;
    this.drawRivalPortraitAvatar(ctx, px, py, 20, rival.portrait);

    // Rival Name & Archetype stacked cleanly on separate lines (zero overlap for any name length!).
    const textX = r.x + 54;
    const maxW = r.w - 62;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#ffd966';
    ctx.font = '900 10.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(rival.name.toUpperCase(), textX, r.y + 12.5, maxW);

    ctx.fillStyle = '#92c0c6';
    ctx.font = '700 8.8px system-ui, -apple-system, sans-serif';
    ctx.fillText(rival.title.toUpperCase(), textX, r.y + 24.5, maxW);

    // Speech callout text cleanly below name & archetype.
    ctx.fillStyle = '#f6f2e4';
    ctx.font = '700 10px system-ui, -apple-system, sans-serif';
    ctx.fillText(`“${speech}”`, textX, r.y + 40.5, maxW);
  }

  drawRivalPortraitAvatar(ctx, cx, cy, rad, trait) {
    const p = trait || {
      coat: '#d99b16',
      toque: '#1e4a5f',
      scarf: '#f5e8cc',
      hair: '#4a3524',
      skin: '#ecc3a2',
      beard: false,
      glasses: false,
    };

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.clip();

    // Backdrop circle
    ctx.fillStyle = '#184b5c';
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

    // Winter coat shoulders
    ctx.fillStyle = p.coat;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 16, 17, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm scarf
    ctx.fillStyle = p.scarf;
    roundRectPath(ctx, cx - 9, cy + 7, 18, 6, 3);
    ctx.fill();

    // Head
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(cx, cy - 1, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Hair sides
    ctx.fillStyle = p.hair;
    ctx.beginPath();
    ctx.arc(cx, cy - 3, 9.8, Math.PI, Math.PI * 2);
    ctx.fill();

    // Knit curling toque hat
    ctx.fillStyle = p.toque;
    ctx.beginPath();
    ctx.arc(cx, cy - 6, 10.2, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.scarf;
    ctx.fillRect(cx - 10, cy - 8, 20, 3);

    // Eyes
    ctx.fillStyle = '#1d1c1a';
    ctx.beginPath();
    ctx.arc(cx - 3.2, cy - 1.2, 1.3, 0, Math.PI * 2);
    ctx.arc(cx + 3.2, cy - 1.2, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Optional glasses
    if (p.glasses) {
      ctx.strokeStyle = '#1c2428';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(cx - 6.2, cy - 3.4, 5.2, 4.2);
      ctx.strokeRect(cx + 1.0, cy - 3.4, 5.2, 4.2);
    }

    // Beard or confident smile
    if (p.beard) {
      ctx.fillStyle = p.hair;
      ctx.beginPath();
      ctx.arc(cx, cy + 2.2, 7.6, 0.15, Math.PI - 0.15);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#6c382a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy + 1.8, 3.2, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }

    ctx.restore();

    // Brass avatar ring frame.
    ctx.strokeStyle = '#f2c648';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawActionButton(ctx, view) {
    const b = HUD_RECTS.actionBtn;
    let label = 'THROW STONE';
    let sub = 'Click Ice / Space';
    let bg = '#c92a2a';
    let border = '#ff9a8b';

    if (view.phase === 'DELIVERY') {
      label = view.isSweeping ? 'SWEEPING!' : 'HOLD TO SWEEP';
      sub = 'Hold Space / Mouse';
      bg = view.isSweeping ? '#d99b16' : '#1b6d72';
      border = '#ffe26a';
    } else if (view.phase === 'AI_THINK' || view.phase === 'AI_DELIVERY') {
      label = 'RIVAL THROW';
      sub = 'Watch the lane...';
      bg = '#7c580e';
      border = '#f5ca54';
    } else if (view.phase === 'END_SUMMARY') {
      label = 'NEXT END →';
      sub = 'Click or Space';
      bg = '#2c8a56';
      border = '#9ff0be';
    } else if (view.phase === 'MATCH_OVER') {
      const won = view.match.matchWinner === TEAM_PLAYER;
      label = won && view.rink.index < RULES.campaignRinks - 1 ? 'NEXT RINK →' : 'REMATCH →';
      sub = 'Click or Space';
      bg = won ? '#2c8a56' : '#c92a2a';
      border = '#ffe26a';
    }

    ctx.fillStyle = view.hoverId === 'action' ? '#e34234' : bg;
    roundRectPath(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fffaf0';
    ctx.font = '900 13.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(label, b.x + b.w * 0.5, b.y + 18);

    ctx.fillStyle = 'rgba(255, 248, 226, 0.86)';
    ctx.font = '700 9.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(sub, b.x + b.w * 0.5, b.y + 34);
  }

  // ---- 5. GIANT CONSEQUENCE BANNER (Largest Text on Screen — Poster-Grade Readability!) ----
  drawConsequenceBanner(ctx, banner) {
    const title = banner.title || '';
    const sub = banner.sub || '';
    const tone = banner.tone || 'scarlet';

    const accent = tone === 'gold'
      ? '#f5bf32'
      : tone === 'warning'
        ? '#f26a4b'
        : tone === 'muted'
          ? '#7fb3ba'
          : '#ef4444';

    const bx = HUD_RECTS.banner.x;
    const by = HUD_RECTS.banner.y;
    const bw = HUD_RECTS.banner.w;
    const bh = sub ? 56 : 42;

    ctx.save();

    // Crisp dark sports-broadcast shadow.
    ctx.fillStyle = 'rgba(4, 14, 18, 0.55)';
    roundRectPath(ctx, bx + 4, by + 5, bw, bh, 9);
    ctx.fill();

    // Rich deep teal-navy banner plate.
    const grad = ctx.createLinearGradient(bx, by, bx + bw, by);
    grad.addColorStop(0, 'rgba(9, 28, 36, 0.96)');
    grad.addColorStop(0.5, 'rgba(13, 40, 50, 0.97)');
    grad.addColorStop(1, 'rgba(9, 28, 36, 0.96)');
    ctx.fillStyle = grad;
    roundRectPath(ctx, bx, by, bw, bh, 8);
    ctx.fill();

    // Saturated left & right broadcast ribbons.
    ctx.fillStyle = accent;
    roundRectPath(ctx, bx, by, 10, bh, 4);
    ctx.fill();
    roundRectPath(ctx, bx + bw - 10, by, 10, bh, 4);
    ctx.fill();

    // Crisp gold-tinted border.
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.2;
    roundRectPath(ctx, bx, by, bw, bh, 8);
    ctx.stroke();

    // GIANT HEADLINE TYPE (largest text anywhere on the 1280x480 canvas!).
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 26px system-ui, -apple-system, sans-serif';
    // Dark outline for extreme readability even at thumbnail size.
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(4, 14, 18, 0.9)';
    const titleY = sub ? by + 22 : by + bh * 0.5;
    ctx.strokeText(title, bx + bw * 0.5, titleY, bw - 34);
    ctx.fillStyle = '#fff9e6';
    ctx.fillText(title, bx + bw * 0.5, titleY, bw - 34);

    // Subtitle line below.
    if (sub) {
      ctx.font = '700 12px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = tone === 'gold' ? '#ffe38c' : '#d2ecee';
      ctx.fillText(sub, bx + bw * 0.5, by + 44, bw - 36);
    }

    ctx.restore();
  }

  // ---- 6. Match Over Card (Compact, centered over left-mid sheet so the final house stays visible!) ----
  drawMatchOverCard(ctx, view) {
    const won = view.match.matchWinner === TEAM_PLAYER;
    const cx = 420;
    const cy = 246;
    const w = 440;
    const h = 154;

    ctx.save();
    ctx.fillStyle = 'rgba(7, 24, 30, 0.95)';
    roundRectPath(ctx, cx - w * 0.5, cy - h * 0.5, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = won ? '#ffe26a' : '#ef4747';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = won ? '#ffe26a' : '#ff8c7a';
    ctx.font = '900 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(won ? 'RINK CONQUERED!' : 'MATCH COMPLETE', cx, cy - 42);

    ctx.fillStyle = '#fbf6e8';
    ctx.font = '800 17px system-ui, -apple-system, sans-serif';
    ctx.fillText(`FINAL SCORE: YOU ${view.match.scores[0]} – ${view.match.scores[1]} ${view.rink.rival.name.split(' ')[0].toUpperCase()}`, cx, cy - 8);

    ctx.fillStyle = '#b4d6da';
    ctx.font = '700 12px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `${view.iceMemory.totalLanesPainted} lanes carved into ${view.rink.name} · Campaign Rink ${view.rink.index + 1}/12`,
      cx,
      cy + 22,
    );

    ctx.fillStyle = '#ffe588';
    ctx.font = '800 12px system-ui, -apple-system, sans-serif';
    ctx.fillText('Press Space or click the bottom-right button to continue', cx, cy + 52);
    ctx.restore();
  }

  // ---- 7. 12-Rink Campaign Ladder Overlay (Toggled by L or RINKS button) ----
  drawCampaignLadderOverlay(ctx, view) {
    const save = view.campaignSave;
    const ox = 136;
    const oy = 68;
    const ow = 1008;
    const oh = 336;

    ctx.save();
    ctx.fillStyle = 'rgba(6, 20, 26, 0.96)';
    roundRectPath(ctx, ox, oy, ow, oh, 12);
    ctx.fill();
    ctx.strokeStyle = '#f2c648';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe278';
    ctx.font = '900 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('THE ICE REMEMBERS — 12-RINK CHAMPIONSHIP LADDER', ox + 22, oy + 24);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#b0d2d6';
    ctx.font = '700 11.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `96 ENDS · 1,536 LANES  |  PLAYED: ${save.totalEndsPlayed} ENDS · ${save.totalLanesRemembered} LANES  |  CLICK ANY UNLOCKED RINK  [L TO CLOSE]`,
      ox + ow - 22,
      oy + 24,
    );

    // 4 x 3 grid of 12 campaign rinks.
    const cols = 4;
    const cardW = 232;
    const cardH = 84;
    const gapX = 12;
    const gapY = 11;
    const startX = ox + 22;
    const startY = oy + 48;

    for (let i = 0; i < CAMPAIGN_RINKS.length; i += 1) {
      const r = CAMPAIGN_RINKS[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const rx = startX + col * (cardW + gapX);
      const ry = startY + row * (cardH + gapY);

      const unlocked = i < save.unlockedRinks;
      const isCurrent = i === view.rink.index;
      const wins = save.winsByRink[i] || 0;
      const losses = save.lossesByRink[i] || 0;

      ctx.fillStyle = isCurrent ? '#174d5c' : (unlocked ? '#0e323d' : '#092028');
      roundRectPath(ctx, rx, ry, cardW, cardH, 7);
      ctx.fill();
      ctx.strokeStyle = isCurrent ? '#ffe26a' : (unlocked ? 'rgba(182, 214, 214, 0.35)' : 'rgba(120, 140, 145, 0.18)');
      ctx.lineWidth = isCurrent ? 2.0 : 1.0;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = unlocked ? '#ffe278' : '#5e7a80';
      ctx.font = '900 11px system-ui, -apple-system, sans-serif';
      ctx.fillText(`${i + 1}. ${r.shortName}`, rx + 10, ry + 16);

      ctx.textAlign = 'right';
      ctx.fillStyle = wins > 0 ? '#7be69e' : (unlocked ? '#a6c4c7' : '#5e7a80');
      ctx.font = '800 9.5px system-ui, -apple-system, sans-serif';
      ctx.fillText(unlocked ? (wins > 0 ? `WON (${wins}-${losses})` : 'OPEN') : 'LOCKED', rx + cardW - 10, ry + 16);

      ctx.textAlign = 'left';
      ctx.fillStyle = unlocked ? '#f6f2e4' : '#647d82';
      ctx.font = '700 10.5px system-ui, -apple-system, sans-serif';
      ctx.fillText(`vs ${r.rival.name}`, rx + 10, ry + 36);

      ctx.fillStyle = unlocked ? '#9ec4c9' : '#50676c';
      ctx.font = '700 9px system-ui, -apple-system, sans-serif';
      ctx.fillText(r.tagline, rx + 10, ry + 54, cardW - 20);

      // Ice chemistry mini bars: curl & lane memory strength.
      const memPct = Math.round(r.ice.laneMemoryStrength * 100);
      const curlPct = Math.round(r.ice.curlStrength * 100);
      ctx.fillStyle = unlocked ? '#d6be7a' : '#4a5f64';
      ctx.font = '700 8.5px system-ui, -apple-system, sans-serif';
      ctx.fillText(`CURL ${curlPct}%  ·  LANE MEMORY ${memPct}%`, rx + 10, ry + 71);
    }

    ctx.restore();
  }

  // Hit-test campaign ladder cards so the player can click any unlocked rink directly.
  hitTestLadderRink(x, y) {
    const ox = 136;
    const oy = 68;
    const cols = 4;
    const cardW = 232;
    const cardH = 84;
    const gapX = 12;
    const gapY = 11;
    const startX = ox + 22;
    const startY = oy + 48;

    for (let i = 0; i < CAMPAIGN_RINKS.length; i += 1) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const rx = startX + col * (cardW + gapX);
      const ry = startY + row * (cardH + gapY);
      if (x >= rx && x <= rx + cardW && y >= ry && y <= ry + cardH) {
        return i;
      }
    }
    return -1;
  }
}
