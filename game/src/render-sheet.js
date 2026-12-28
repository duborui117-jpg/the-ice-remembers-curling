// Arena, Ice Sheet, Remembered Lane Ribbons, Granite Stones, Sweepers, and Calipers Renderer.
// Pure Canvas 2D with cached procedural textures (pebbled cream ice, warm wood boards, crowd).

import {
  CANVAS,
  HOUSE,
  HUD_RECTS,
  PALETTE,
  SHEET,
  STONE,
  TEAM_PLAYER,
  TEAM_RIVAL,
  TEAMS,
} from './config.js';
import { createRng } from './rng.js';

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

export class SheetRenderer {
  constructor() {
    this.backdropCanvas = null;
    this.backdropRinkId = null;
    this.laneCanvas = null;
    this.laneCtx = null;
    this.stonePatternSeeds = new Map();
  }

  ensureLaneCanvas() {
    if (!this.laneCanvas) {
      this.laneCanvas = document.createElement('canvas');
      this.laneCanvas.width = CANVAS.width;
      this.laneCanvas.height = CANVAS.height;
      this.laneCtx = this.laneCanvas.getContext('2d');
    }
    return this.laneCtx;
  }

  // Build or reuse the offscreen cached rink backdrop (surround, crowd, wood boards, pebbled ice, house).
  ensureBackdrop(rink) {
    if (this.backdropCanvas && this.backdropRinkId === rink.id) {
      return this.backdropCanvas;
    }
    const off = document.createElement('canvas');
    off.width = CANVAS.width;
    off.height = CANVAS.height;
    const ctx = off.getContext('2d');
    this.paintStaticBackdrop(ctx, rink);
    this.backdropCanvas = off;
    this.backdropRinkId = rink.id;
    return off;
  }

  paintStaticBackdrop(ctx, rink) {
    const rng = createRng(`rink-backdrop-${rink.id}`);
    const pal = rink.palette || {};
    const surroundBase = pal.surround || PALETTE.surroundDark;
    const woodBase = pal.wood || PALETTE.woodMid;
    const iceTint = pal.iceTint || PALETTE.iceBase;
    const bannerA = pal.bannerA || '#c92e2e';
    const bannerB = pal.bannerB || '#d99b16';

    // 1. Deep teal arena surround with subtle overhead hall lighting gradient.
    const bgGrad = ctx.createRadialGradient(
      CANVAS.width * 0.56,
      SHEET.centerY,
      80,
      CANVAS.width * 0.52,
      SHEET.centerY,
      740,
    );
    bgGrad.addColorStop(0, '#184b58');
    bgGrad.addColorStop(0.55, surroundBase);
    bgGrad.addColorStop(1, '#061a21');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

    // Subtle arena walkway planks around the sheet perimeter.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1;
    for (let x = 104; x < CANVAS.width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 56);
      ctx.lineTo(x, 422);
      ctx.stroke();
    }

    // 2. Spectator stands along top apron (y = 56..73) and right end gallery (x = 1236..1278).
    this.paintCrowdStands(ctx, rng, bannerA, bannerB);

    // 3. Warm varnished timber dasher boards around the sheet.
    const boardPad = 10;
    const bx = SHEET.left - boardPad;
    const by = SHEET.top - 12;
    const bw = SHEET.width + boardPad * 2;
    const bh = SHEET.height + 22;

    // Outer board drop shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    roundRectPath(ctx, bx - 3, by - 2, bw + 6, bh + 7, 10);
    ctx.fill();

    // Main wood board frame.
    const woodGrad = ctx.createLinearGradient(0, by, 0, by + bh);
    woodGrad.addColorStop(0, PALETTE.woodHighlight);
    woodGrad.addColorStop(0.08, woodBase);
    woodGrad.addColorStop(0.5, PALETTE.woodDark);
    woodGrad.addColorStop(0.92, woodBase);
    woodGrad.addColorStop(1, PALETTE.woodHighlight);
    ctx.fillStyle = woodGrad;
    roundRectPath(ctx, bx, by, bw, bh, 8);
    ctx.fill();

    // Fine wood grain lines on top and bottom dasher rails.
    ctx.strokeStyle = 'rgba(42, 20, 8, 0.34)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i += 1) {
      const ty = by + 2 + i * 2.5;
      ctx.beginPath();
      ctx.moveTo(bx + 8, ty);
      ctx.lineTo(bx + bw - 8, ty);
      ctx.stroke();
    }

    // Painted rink sponsor plaques & club banners along the top wood dasher board.
    this.paintBoardBanners(ctx, rink, bannerA, bannerB);

    // 4. Playable Cream Pebbled Ice Surface.
    ctx.save();
    roundRectPath(ctx, SHEET.left, SHEET.top, SHEET.width, SHEET.height, 4);
    ctx.clip();

    // Base warm-cream ice fill with subtle cool perimeter frost vignette.
    const iceGrad = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
    iceGrad.addColorStop(0, '#e3e7df');
    iceGrad.addColorStop(0.08, iceTint);
    iceGrad.addColorStop(0.5, '#f7f3e7');
    iceGrad.addColorStop(0.92, iceTint);
    iceGrad.addColorStop(1, '#e1e5dd');
    ctx.fillStyle = iceGrad;
    ctx.fillRect(SHEET.left, SHEET.top, SHEET.width, SHEET.height);

    // Overhead rink lamp pools subtly warming the ice.
    const lampXs = [280, 560, 820, 1045];
    for (let i = 0; i < lampXs.length; i += 1) {
      const lg = ctx.createRadialGradient(lampXs[i], SHEET.centerY, 12, lampXs[i], SHEET.centerY, 175);
      lg.addColorStop(0, 'rgba(255, 252, 240, 0.30)');
      lg.addColorStop(1, 'rgba(255, 252, 240, 0)');
      ctx.fillStyle = lg;
      ctx.fillRect(SHEET.left, SHEET.top, SHEET.width, SHEET.height);
    }

    // Fine pebbled ice texture with subtle organic frost clusters for believable left-half life.
    for (let i = 0; i < 3000; i += 1) {
      const px = SHEET.left + rng.next() * SHEET.width;
      const py = SHEET.top + rng.next() * SHEET.height;
      const r = 0.6 + rng.next() * 1.25;
      ctx.fillStyle = rng.chance(0.55) ? 'rgba(255, 255, 255, 0.44)' : 'rgba(148, 166, 174, 0.19)';
      ctx.fillRect(px, py, r, r);
    }

    // Subtle longitudinal resurfacer sheen tracks.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    for (let y = SHEET.top + 14; y < SHEET.bottom; y += 20) {
      ctx.beginPath();
      ctx.moveTo(SHEET.left, y);
      ctx.lineTo(SHEET.right, y);
      ctx.stroke();
    }

    // Delivery-zone slider scuffs fanning out from the hack toward the near hog line.
    ctx.strokeStyle = 'rgba(122, 146, 158, 0.20)';
    ctx.lineWidth = 1.0;
    for (let i = 0; i < 28; i += 1) {
      const sx = SHEET.hackX + 12 + rng.next() * 145;
      const sy = SHEET.centerY + (rng.next() - 0.5) * 84;
      const len = 18 + rng.next() * 34;
      const ang = (rng.next() - 0.5) * 0.22;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Delicate skate & gripper scuffs across the full sheet.
    ctx.strokeStyle = 'rgba(130, 150, 160, 0.16)';
    ctx.lineWidth = 0.9;
    for (let i = 0; i < 75; i += 1) {
      const sx = SHEET.left + 20 + rng.next() * (SHEET.width - 40);
      const sy = SHEET.top + 16 + rng.next() * (SHEET.height - 32);
      const len = 8 + rng.next() * 22;
      const ang = (rng.next() - 0.5) * 0.8;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      ctx.stroke();
    }

    // 5. Regulation Ice Markings, Under-Ice Club Crest & HUGE Iconic House on the right.
    this.paintHouseAndLines(ctx, rink);

    // 6. Spare Stone Rack along the bottom-left apron corner (authentic club detail, clear of play).
    this.paintSpareStoneRack(ctx);

    // Soft inner shadow cast by the wooden dasher boards onto the ice edges.
    const topShadow = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.top + 10);
    topShadow.addColorStop(0, 'rgba(15, 36, 46, 0.24)');
    topShadow.addColorStop(1, 'rgba(15, 36, 46, 0)');
    ctx.fillStyle = topShadow;
    ctx.fillRect(SHEET.left, SHEET.top, SHEET.width, 10);

    const botShadow = ctx.createLinearGradient(0, SHEET.bottom - 10, 0, SHEET.bottom);
    botShadow.addColorStop(0, 'rgba(15, 36, 46, 0)');
    botShadow.addColorStop(1, 'rgba(15, 36, 46, 0.22)');
    ctx.fillStyle = botShadow;
    ctx.fillRect(SHEET.left, SHEET.bottom - 10, SHEET.width, 10);

    ctx.restore();

    // Inner brass trim strip along the inside edge of the timber boards.
    ctx.strokeStyle = 'rgba(235, 198, 134, 0.45)';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, SHEET.left, SHEET.top, SHEET.width, SHEET.height, 4);
    ctx.stroke();
  }

  paintCrowdStands(ctx, rng, bannerA, bannerB) {
    // Top spectator row nestled above the north dasher board (y = 57..74).
    const jacketColors = ['#c93b3b', '#e0a81c', '#246894', '#2e7d63', '#8c3c6b', '#d97236', '#d8d2c0', '#395568'];
    const hatColors = ['#f5efe0', '#c92a2a', '#f0bf3a', '#1d5d9b', '#3a7d5c', '#7a2c2c'];

    // Bleacher rail with two staggered spectator tiers for livelier arena character.
    ctx.fillStyle = '#0a1f27';
    ctx.fillRect(102, 56, 1172, 18);

    // Back tier spectators (slightly smaller & darker)
    for (let x = 114; x < 1236; x += 13) {
      if (rng.chance(0.18)) continue;
      const cx = x + (rng.next() - 0.5) * 3;
      const cy = 60.5;
      ctx.fillStyle = rng.pick(jacketColors);
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3, 5.2, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rng.pick(hatColors);
      ctx.beginPath();
      ctx.arc(cx, cy - 0.5, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Front tier spectators along the top gallery with coats, scarves, and knit hats.
    for (let x = 118; x < 1234; x += 12.5) {
      if (rng.chance(0.10)) continue;
      const jitterX = (rng.next() - 0.5) * 3.5;
      const jitterY = (rng.next() - 0.5) * 1.8;
      const cx = x + jitterX;
      const cy = 66.5 + jitterY;
      // Shoulders / winter coat
      ctx.fillStyle = rng.pick(jacketColors);
      ctx.beginPath();
      ctx.ellipse(cx, cy + 3.5, 6.2, 4.0, 0, 0, Math.PI * 2);
      ctx.fill();
      // Scarf accent
      if (rng.chance(0.45)) {
        ctx.fillStyle = '#f5ebd2';
        ctx.fillRect(cx - 3.5, cy + 1.2, 7, 1.8);
      }
      // Knit toque hat
      ctx.fillStyle = rng.pick(hatColors);
      ctx.beginPath();
      ctx.arc(cx, cy - 1, 3.3, 0, Math.PI * 2);
      ctx.fill();
      // Tiny pom-pom
      ctx.fillStyle = '#fff9eb';
      ctx.beginPath();
      ctx.arc(cx, cy - 3.6, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // End gallery spectators behind the back glass on the right (cleanly past the right wood board).
    for (let y = 94; y < 400; y += 17) {
      if (rng.chance(0.15)) continue;
      const cx = SHEET.right + 36 + (rng.next() - 0.5) * 14;
      const cy = y + (rng.next() - 0.5) * 4;
      ctx.fillStyle = rng.pick(jacketColors);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 5.2, 6.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rng.pick(hatColors);
      ctx.beginPath();
      ctx.arc(cx - 1.5, cy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Small festive pennant bunting triangles at corners.
    const flags = [120, 148, 176, 1116, 1144, 1172];
    for (let i = 0; i < flags.length; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? bannerA : bannerB;
      ctx.beginPath();
      ctx.moveTo(flags[i], 57);
      ctx.lineTo(flags[i] + 12, 57);
      ctx.lineTo(flags[i] + 6, 65);
      ctx.closePath();
      ctx.fill();
    }
  }

  paintBoardBanners(ctx, rink, bannerA, bannerB) {
    const sponsors = rink.sponsors || ['THE ICE REMEMBERS', rink.shortName, 'GRANITE CLUB'];
    const plaques = [
      { x: 140, w: 196, text: sponsors[0], bg: bannerA },
      { x: 372, w: 232, text: rink.name.toUpperCase(), bg: '#153f4e' },
      { x: 642, w: 196, text: sponsors[1] || 'CLUB CURLING', bg: bannerB },
      { x: 876, w: 196, text: rink.city.toUpperCase(), bg: '#184b58' },
    ];

    ctx.font = '800 9.5px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < plaques.length; i += 1) {
      const p = plaques[i];
      ctx.fillStyle = p.bg;
      roundRectPath(ctx, p.x, SHEET.top - 11.5, p.w, 10.5, 2.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 240, 200, 0.50)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.fillStyle = p.bg === bannerB ? '#1d1404' : '#fbf6e8';
      ctx.fillText(p.text, p.x + p.w * 0.5, SHEET.top - 6.0, p.w - 10);
    }
  }

  // Painted wooden spare-stone tray nestled cleanly along the bottom-left apron & top-left broom rack
  // so the left half of the rink feels rich and authentic without interfering with play.
  paintSpareStoneRack(ctx) {
    // 1. Bottom-left timber stone rail (x = 122..270, y = 354..378) holding 5 spare stones.
    const rx = 122;
    const ry = 354;
    const rw = 148;
    const rh = 24;

    ctx.save();
    ctx.fillStyle = 'rgba(12, 30, 38, 0.22)';
    roundRectPath(ctx, rx + 2, ry + 3, rw, rh, 5);
    ctx.fill();

    ctx.fillStyle = '#5c3619';
    roundRectPath(ctx, rx, ry, rw, rh, 5);
    ctx.fill();
    ctx.strokeStyle = '#c48a4f';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#253b42';
    roundRectPath(ctx, rx + 4, ry + 4, rw - 8, rh - 8, 3);
    ctx.fill();

    const spareTeams = [TEAM_PLAYER, TEAM_PLAYER, TEAM_PLAYER, TEAM_RIVAL, TEAM_RIVAL];
    for (let i = 0; i < spareTeams.length; i += 1) {
      const sx = rx + 18 + i * 28;
      const sy = ry + rh * 0.5;
      const t = TEAMS[spareTeams[i]];
      ctx.fillStyle = '#7c8288';
      ctx.beginPath();
      ctx.arc(sx, sy, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#343a40';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.arc(sx, sy, 5.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = t.bright;
      ctx.fillRect(sx - 1.5, sy - 4.2, 3.0, 8.4);
    }

    // 2. Top-left small wooden broom stand behind the hack (x = 122..230, y = 95..112).
    ctx.fillStyle = '#5c3619';
    roundRectPath(ctx, 122, 95, 108, 17, 4);
    ctx.fill();
    ctx.strokeStyle = '#c48a4f';
    ctx.lineWidth = 1.0;
    ctx.stroke();

    ctx.strokeStyle = '#d49d62';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(132, 101);
    ctx.lineTo(204, 101);
    ctx.moveTo(136, 106.5);
    ctx.lineTo(208, 106.5);
    ctx.stroke();
    ctx.fillStyle = '#c92a2a';
    roundRectPath(ctx, 202, 98.5, 12, 5, 1.5);
    ctx.fill();
    ctx.fillStyle = '#d99b16';
    roundRectPath(ctx, 206, 104, 12, 5, 1.5);
    ctx.fill();

    ctx.restore();
  }

  paintHouseAndLines(ctx, rink) {
    // Subtle under-ice tournament club medallion & rink lettering on the left-mid sheet
    // (gives authentic curling sheet presence without competing with lanes or stones).
    const midSheetX = (SHEET.nearHogX + SHEET.farHogX) * 0.5;
    ctx.save();
    ctx.strokeStyle = 'rgba(38, 74, 92, 0.085)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(midSheetX, SHEET.centerY, 54, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(midSheetX, SHEET.centerY, 44, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(38, 74, 92, 0.095)';
    ctx.font = '900 18px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rink.shortName, midSheetX, SHEET.centerY - 98);
    ctx.font = '800 9.5px system-ui, -apple-system, sans-serif';
    ctx.fillText(rink.city.toUpperCase(), midSheetX, SHEET.centerY + 102);

    // Subtle delivery-lane guide rails between hack and near hog line.
    ctx.strokeStyle = 'rgba(40, 74, 92, 0.14)';
    ctx.setLineDash([5, 6]);
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(SHEET.hackX + 4, SHEET.centerY - 34);
    ctx.lineTo(SHEET.nearHogX, SHEET.centerY - 34);
    ctx.moveTo(SHEET.hackX + 4, SHEET.centerY + 34);
    ctx.lineTo(SHEET.nearHogX, SHEET.centerY + 34);
    ctx.stroke();
    ctx.setLineDash([]);

    // Faint centre-line distance hash ticks between near hog and far hog.
    ctx.strokeStyle = 'rgba(38, 74, 92, 0.22)';
    ctx.lineWidth = 1.2;
    for (let tx = SHEET.nearHogX + 68; tx < SHEET.farHogX - 30; tx += 68) {
      ctx.beginPath();
      ctx.moveTo(tx, SHEET.centerY - 7);
      ctx.lineTo(tx, SHEET.centerY + 7);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(44, 76, 93, 0.14)';
    ctx.font = '700 9.5px system-ui, -apple-system, sans-serif';
    ctx.fillText('FREE GUARD ZONE', (SHEET.farHogX + HOUSE.x - HOUSE.r12) * 0.5 + 8, SHEET.top + 14);
    ctx.restore();

    // Subtle shaded band showing the Free Guard Zone between far hog line and house front.
    ctx.fillStyle = 'rgba(28, 94, 168, 0.032)';
    ctx.fillRect(SHEET.farHogX, SHEET.top, SHEET.teeX - SHEET.farHogX, SHEET.height);

    // ---- HUGE ICONIC HOUSE ON THE RIGHT (300px diameter = 150px radius) ----
    // 12-foot outer ring (saturated cobalt/royal blue)
    const blueGrad = ctx.createRadialGradient(HOUSE.x - 24, HOUSE.y - 24, 20, HOUSE.x, HOUSE.y, HOUSE.r12);
    blueGrad.addColorStop(0, '#2772c4');
    blueGrad.addColorStop(0.75, PALETTE.ringBlue);
    blueGrad.addColorStop(1, PALETTE.ringBlueDark);
    ctx.fillStyle = blueGrad;
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, HOUSE.r12, 0, Math.PI * 2);
    ctx.fill();

    // 8-foot middle ring (bright crisp frost-white)
    ctx.fillStyle = PALETTE.ringWhite;
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, HOUSE.r8, 0, Math.PI * 2);
    ctx.fill();

    // 4-foot inner ring (saturated vermilion/crimson red)
    const redGrad = ctx.createRadialGradient(HOUSE.x - 10, HOUSE.y - 10, 6, HOUSE.x, HOUSE.y, HOUSE.r4);
    redGrad.addColorStop(0, '#de3a3a');
    redGrad.addColorStop(0.8, PALETTE.ringRed);
    redGrad.addColorStop(1, PALETTE.ringRedDark);
    ctx.fillStyle = redGrad;
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, HOUSE.r4, 0, Math.PI * 2);
    ctx.fill();

    // Button (warm golden-cream circle)
    ctx.fillStyle = PALETTE.buttonGold;
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, HOUSE.button, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(92, 42, 24, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Subtle frosted ice glaze over the painted rings so they sit authentically beneath the ice!
    const houseGlaze = ctx.createLinearGradient(HOUSE.x - HOUSE.r12, HOUSE.y - HOUSE.r12, HOUSE.x + HOUSE.r12, HOUSE.y + HOUSE.r12);
    houseGlaze.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    houseGlaze.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
    houseGlaze.addColorStop(1, 'rgba(220, 240, 245, 0.12)');
    ctx.fillStyle = houseGlaze;
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, HOUSE.r12, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crisp ring boundary strokes.
    ctx.strokeStyle = 'rgba(20, 44, 62, 0.25)';
    ctx.lineWidth = 1.2;
    for (const r of [HOUSE.r12, HOUSE.r8, HOUSE.r4]) {
      ctx.beginPath();
      ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // ---- REGULATION CURLING LINES ----
    // Hog lines (thick curling red stripes).
    ctx.strokeStyle = PALETTE.hogLine;
    ctx.lineWidth = 4.5;
    for (const hx of [SHEET.nearHogX, SHEET.farHogX]) {
      ctx.beginPath();
      ctx.moveTo(hx, SHEET.top);
      ctx.lineTo(hx, SHEET.bottom);
      ctx.stroke();
    }

    // Hog line stencil labels.
    ctx.save();
    ctx.fillStyle = 'rgba(184, 50, 42, 0.52)';
    ctx.font = '800 9px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NEAR HOG', SHEET.nearHogX, SHEET.bottom - 8);
    ctx.fillText('FAR HOG', SHEET.farHogX, SHEET.bottom - 8);
    ctx.restore();

    // Tee line and Back line.
    ctx.strokeStyle = 'rgba(30, 58, 74, 0.62)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(SHEET.teeX, SHEET.top);
    ctx.lineTo(SHEET.teeX, SHEET.bottom);
    ctx.stroke();

    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(SHEET.backX, SHEET.top);
    ctx.lineTo(SHEET.backX, SHEET.bottom);
    ctx.stroke();

    // Centre line running from hack through the button to back line.
    ctx.strokeStyle = 'rgba(30, 58, 74, 0.56)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(SHEET.hackX - 18, SHEET.centerY);
    ctx.lineTo(SHEET.backX + 18, SHEET.centerY);
    ctx.stroke();

    // Button brass pin crosshair.
    ctx.fillStyle = '#332818';
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, HOUSE.pin, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8e6b4';
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Delivery hack (twin rubber footholds on the left).
    ctx.fillStyle = '#242c34';
    roundRectPath(ctx, SHEET.hackX - 10, SHEET.centerY - 19, 14, 13, 3);
    ctx.fill();
    roundRectPath(ctx, SHEET.hackX - 10, SHEET.centerY + 6, 14, 13, 3);
    ctx.fill();
    ctx.strokeStyle = '#6c7c88';
    ctx.lineWidth = 1;
    ctx.strokeRect(SHEET.hackX - 8, SHEET.centerY - 17, 10, 9);
    ctx.strokeRect(SHEET.hackX - 8, SHEET.centerY + 8, 10, 9);

    // Subtle hack label.
    ctx.fillStyle = 'rgba(34, 58, 70, 0.52)';
    ctx.font = '800 9px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HACK', SHEET.hackX - 2, SHEET.centerY + 34);
  }

  // Build near-parallel left/right ribbon edges along a gently curved path (~28–30px consistent width)
  // so lanes read as polished ice highways rather than pointed petals or tongues.
  buildHighwayEdges(pts, halfW) {
    const n = pts.length;
    const leftEdge = new Array(n);
    const rightEdge = new Array(n);
    for (let i = 0; i < n; i += 1) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(n - 1, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      // Consistent near-parallel highway width (~94%–100% of full width, no leaf/petal pinch!).
      const t = n > 1 ? i / (n - 1) : 0.5;
      const subtleFlare = 0.94 + 0.06 * Math.sin(t * Math.PI);
      const hw = halfW * subtleFlare;

      leftEdge[i] = { x: pts[i].x + nx * hw, y: pts[i].y + ny * hw, nx, ny, hw };
      rightEdge[i] = { x: pts[i].x - nx * hw, y: pts[i].y - ny * hw, nx, ny, hw };
    }
    return { leftEdge, rightEdge };
  }

  // ---- THE ONE STRANGE LAW: Physically Brushed Curved Ice Lanes ----
  // Renders each remembered lane as organic, broom-scrubbed ice (broken angled brush strokes,
  // varying alpha, white crystalline scraped-frost edge berms, fading tails, and rich deep amber
  // contrast for Gold lanes) — never flat tape or continuous laser stripes.
  renderIceMemory(ctx, iceMemory, timeSec) {
    if (!iceMemory || !iceMemory.ribbons || iceMemory.ribbons.length === 0) return;

    const lctx = this.ensureLaneCanvas();
    lctx.clearRect(0, 0, CANVAS.width, CANVAS.height);

    lctx.save();
    roundRectPath(lctx, SHEET.left, SHEET.top, SHEET.width, SHEET.height, 4);
    lctx.clip();

    const ribbons = iceMemory.ribbons;
    for (let i = 0; i < ribbons.length; i += 1) {
      const rib = ribbons[i];
      const pts = rib.points;
      if (!pts || pts.length < 2) continue;

      const isScarlet = rib.team === TEAM_PLAYER;
      const intensity = clamp(rib.intensity, 0.42, 1.0);
      const halfW = clamp((rib.width || 28) * 0.5, 13.5, 16);
      const { leftEdge, rightEdge } = this.buildHighwayEdges(pts, halfW);
      const brng = createRng(`lane-brush-${rib.id}-${rib.team}-${pts.length}`);

      const pStart = pts[0];
      const pEnd = pts[pts.length - 1];
      // Strong deep amber-ochre for Gold so it contrasts dramatically against cream ice!
      const baseRgb = isScarlet ? '212, 38, 42' : '196, 118, 8';
      const strokeRgb = isScarlet ? '242, 86, 82' : '226, 154, 22';
      const darkEdgeRgb = isScarlet ? '122, 18, 22' : '112, 60, 4';
      const shineRgb = isScarlet ? '255, 236, 232' : '255, 242, 190';
      const peakA = clamp(0.46 + intensity * 0.28, 0.46, 0.74);

      // 1. Soft translucent brushed-ice underlay glaze with organic fading tails at both ends.
      const bodyGrad = lctx.createLinearGradient(pStart.x, pStart.y, pEnd.x, pEnd.y);
      bodyGrad.addColorStop(0.0, `rgba(${baseRgb}, 0.0)`);
      bodyGrad.addColorStop(0.18, `rgba(${baseRgb}, ${(peakA * 0.85).toFixed(3)})`);
      bodyGrad.addColorStop(0.80, `rgba(${baseRgb}, ${peakA.toFixed(3)})`);
      bodyGrad.addColorStop(1.0, `rgba(${baseRgb}, 0.0)`);

      lctx.beginPath();
      lctx.moveTo(leftEdge[0].x, leftEdge[0].y);
      for (let k = 1; k < leftEdge.length; k += 1) lctx.lineTo(leftEdge[k].x, leftEdge[k].y);
      for (let k = rightEdge.length - 1; k >= 0; k -= 1) lctx.lineTo(rightEdge[k].x, rightEdge[k].y);
      lctx.closePath();
      lctx.fillStyle = bodyGrad;
      lctx.fill();

      // 2. Broken angled broom-brush texture strokes inside the lane (varying alpha & tilt!).
      lctx.lineCap = 'round';
      for (let k = 1; k < pts.length; k += 1) {
        const p0 = pts[k - 1];
        const p1 = pts[k];
        const segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        const dirAng = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        const nx = -Math.sin(dirAng);
        const ny = Math.cos(dirAng);
        const subCount = Math.max(2, Math.ceil(segLen / 7.5));

        for (let s = 0; s < subCount; s += 1) {
          const frac = (k - 1 + s / subCount) / Math.max(1, pts.length - 1);
          const tailFade = frac < 0.18 ? frac / 0.18 : (frac > 0.82 ? (1 - frac) / 0.18 : 1);
          if (tailFade <= 0.05) continue;

          const cx = p0.x + (p1.x - p0.x) * (s / subCount);
          const cy = p0.y + (p1.y - p0.y) * (s / subCount);

          // Short angled cross-scrub broom stroke inside the lane body.
          const scrubTilt = (brng.next() - 0.5) * 0.52;
          const strokeSpan = halfW * (0.58 + brng.next() * 0.36);
          const scx = cx + (brng.next() - 0.5) * 3.5;
          const scy = cy + (brng.next() - 0.5) * 3.5;
          const bx = Math.cos(dirAng + Math.PI * 0.5 + scrubTilt) * strokeSpan;
          const by = Math.sin(dirAng + Math.PI * 0.5 + scrubTilt) * strokeSpan;
          const aStroke = (0.24 + brng.next() * 0.42) * intensity * tailFade;

          lctx.strokeStyle = brng.chance(0.45)
            ? `rgba(${shineRgb}, ${(aStroke * 0.78).toFixed(3)})`
            : `rgba(${strokeRgb}, ${aStroke.toFixed(3)})`;
          lctx.lineWidth = 1.6 + brng.next() * 2.2;
          lctx.beginPath();
          lctx.moveTo(scx - bx, scy - by);
          lctx.lineTo(scx + bx, scy + by);
          lctx.stroke();

          // Occasional broken longitudinal wet-ice polish streak (NOT a solid laser line!).
          if (brng.chance(0.48)) {
            const offN = (brng.next() - 0.5) * halfW * 0.72;
            const gLen = 8 + brng.next() * 14;
            const gx = cx + nx * offN;
            const gy = cy + ny * offN;
            lctx.strokeStyle = `rgba(${shineRgb}, ${(0.45 * intensity * tailFade * (0.5 + brng.next() * 0.5)).toFixed(3)})`;
            lctx.lineWidth = 1.4 + brng.next() * 1.4;
            lctx.beginPath();
            lctx.moveTo(gx - Math.cos(dirAng) * gLen * 0.5, gy - Math.sin(dirAng) * gLen * 0.5);
            lctx.lineTo(gx + Math.cos(dirAng) * gLen * 0.5, gy + Math.sin(dirAng) * gLen * 0.5);
            lctx.stroke();
          }

          // 3. Frosty scraped edge berms: broken dark scraped frost dashes + white crystalline speckles
          //    pushed to both flanks of the brushed path!
          for (const side of [-1, 1]) {
            const ex = cx + nx * side * (halfW + (brng.next() - 0.5) * 2.0);
            const ey = cy + ny * side * (halfW + (brng.next() - 0.5) * 2.0);

            // Broken darker scraped ridge micro-segment
            if (brng.chance(0.76)) {
              const eLen = 4.5 + brng.next() * 6.5;
              lctx.strokeStyle = `rgba(${darkEdgeRgb}, ${(0.62 * intensity * tailFade * (0.6 + brng.next() * 0.4)).toFixed(3)})`;
              lctx.lineWidth = 1.6 + brng.next() * 0.9;
              lctx.beginPath();
              lctx.moveTo(ex - Math.cos(dirAng) * eLen * 0.5, ey - Math.sin(dirAng) * eLen * 0.5);
              lctx.lineTo(ex + Math.cos(dirAng) * eLen * 0.5, ey + Math.sin(dirAng) * eLen * 0.5);
              lctx.stroke();
            }

            // White frosty snow-shaving berm speckles just outside the scraped edge!
            for (let sp = 0; sp < 2; sp += 1) {
              const fx = ex + nx * side * (1.2 + brng.next() * 3.8) + (brng.next() - 0.5) * 5;
              const fy = ey + ny * side * (1.2 + brng.next() * 3.8) + (brng.next() - 0.5) * 5;
              const fSz = 1.0 + brng.next() * 1.8;
              lctx.fillStyle = `rgba(255, 255, 255, ${(0.72 * intensity * tailFade).toFixed(3)})`;
              lctx.fillRect(fx, fy, fSz, fSz);
            }
          }
        }
      }
    }

    lctx.restore();

    // Composite the entire organically brushed lane field onto the pebbled ice in ONE glaze pass!
    ctx.save();
    roundRectPath(ctx, SHEET.left, SHEET.top, SHEET.width, SHEET.height, 4);
    ctx.clip();
    ctx.globalAlpha = 0.54;
    ctx.drawImage(this.laneCanvas, 0, 0);
    ctx.globalAlpha = 1;

    // Re-accent key painted ice lines subtly over the lane glaze so hog lines, tee line,
    // centre line, and button crosshair ALWAYS remain crystal clear beneath the stones!
    ctx.strokeStyle = 'rgba(184, 50, 42, 0.56)';
    ctx.lineWidth = 3.0;
    for (const hx of [SHEET.nearHogX, SHEET.farHogX]) {
      ctx.beginPath();
      ctx.moveTo(hx, SHEET.top);
      ctx.lineTo(hx, SHEET.bottom);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(30, 58, 74, 0.38)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(SHEET.teeX, SHEET.top);
    ctx.lineTo(SHEET.teeX, SHEET.bottom);
    ctx.moveTo(SHEET.hackX - 18, SHEET.centerY);
    ctx.lineTo(SHEET.backX + 12, SHEET.centerY);
    ctx.stroke();
    ctx.restore();
  }

  // ---- Hero Focal Skip Figure at Back of House (~120px tall, calling the shot with raised broom!) ----
  // Anchors the right edge of the frame behind the back line (x = 1152..1186) without covering the
  // 288px house (right edge 1102) or any remembered lanes — gives poster-grade foreground-subject scale!
  renderHeroSkip(ctx, view) {
    if (!view.showHeroSkip) return;
    const teamIdx = view.heroSkipTeam ?? TEAM_PLAYER;
    const team = TEAMS[teamIdx] || TEAMS[0];
    const cx = 1158;
    const cy = SHEET.centerY + 4;

    ctx.save();
    ctx.translate(cx, cy);

    // Grounded soft ambient shadow on the back-house ice (~118px vertical hero footprint).
    ctx.fillStyle = 'rgba(8, 22, 30, 0.34)';
    ctx.beginPath();
    ctx.ellipse(5, 8, 30, 54, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Raised wooden calling broom held dramatically across the back-line space (~122px span!).
    // Broom shaft angled from upper-left target air toward skip's lower-right hip.
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#180d06';
    ctx.lineWidth = 7.6;
    ctx.beginPath();
    ctx.moveTo(-26, -54);
    ctx.lineTo(22, 56);
    ctx.stroke();

    ctx.strokeStyle = '#d49a5a';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(-26, -54);
    ctx.lineTo(22, 56);
    ctx.stroke();

    // Prominent raised calling broom head at top (-26, -56) with bright team stripes & white bristles.
    ctx.save();
    ctx.translate(-27, -56);
    ctx.rotate(-0.42);
    ctx.fillStyle = team.bright;
    ctx.strokeStyle = '#101a20';
    ctx.lineWidth = 2.0;
    roundRectPath(ctx, -18, -9, 36, 18, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff9ec';
    ctx.fillRect(-14, -7, 28, 4.5);
    ctx.restore();

    // Fluttering winter scarf trailing gently behind the skip's shoulder.
    ctx.fillStyle = '#f5e4b4';
    ctx.strokeStyle = '#142630';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8, 12);
    ctx.quadraticCurveTo(32, 26, 26, 48);
    ctx.lineTo(14, 46);
    ctx.quadraticCurveTo(18, 28, 2, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Upper calling arm reaching out toward the house, gripping the raised broom!
    ctx.strokeStyle = '#0e222c';
    ctx.lineWidth = 13.5;
    ctx.beginPath();
    ctx.moveTo(-4, -18);
    ctx.lineTo(-22, -32);
    ctx.stroke();
    ctx.strokeStyle = '#faf5e8';
    ctx.lineWidth = 8.8;
    ctx.beginPath();
    ctx.moveTo(-4, -18);
    ctx.lineTo(-22, -32);
    ctx.stroke();

    // Lower arm pointing decisively toward the button/lane target!
    ctx.strokeStyle = '#0e222c';
    ctx.lineWidth = 13.5;
    ctx.beginPath();
    ctx.moveTo(-4, 22);
    ctx.lineTo(-26, 14);
    ctx.stroke();
    ctx.strokeStyle = team.bright;
    ctx.lineWidth = 8.8;
    ctx.beginPath();
    ctx.moveTo(-4, 22);
    ctx.lineTo(-26, 14);
    ctx.stroke();

    // Gloved pointing hand
    ctx.fillStyle = '#1b262e';
    ctx.beginPath();
    ctx.arc(-28, 13, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Broad Hero Parka Shoulders (~62px vertical torso span, dramatic foreground presence).
    ctx.fillStyle = '#0d2632';
    ctx.strokeStyle = '#fff9ec';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(2, 2, 21, 33, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const coatGrad = ctx.createLinearGradient(-16, -24, 18, 26);
    coatGrad.addColorStop(0, team.bright);
    coatGrad.addColorStop(0.55, team.color);
    coatGrad.addColorStop(1, team.deep);
    ctx.fillStyle = coatGrad;
    ctx.beginPath();
    ctx.ellipse(2, 2, 17.5, 29, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp cream winter chevron piping down the jacket shoulders.
    ctx.strokeStyle = '#fff8e6';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(4, -22);
    ctx.lineTo(-4, 2);
    ctx.lineTo(4, 26);
    ctx.stroke();

    // Hero Skip Head with detailed knit toque hat, warm brim cuff, and gold pom-pom (facing left toward house!).
    ctx.fillStyle = '#103448';
    ctx.beginPath();
    ctx.arc(-4, 0, 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff6dc';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Knit rib pattern on hat
    ctx.strokeStyle = 'rgba(255, 246, 220, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-4, 0, 10.5, 0, Math.PI * 2);
    ctx.stroke();

    // Pom-pom
    ctx.fillStyle = '#ffe26a';
    ctx.strokeStyle = '#122630';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-1, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  // ---- Top-Down Delivery Player Figure at the Hack (gives left half authentic curling life!) ----
  renderDeliveryPlayer(ctx, view) {
    const phase = view.phase;
    const activeTeam = phase === 'AI_THINK' || phase === 'AI_DELIVERY'
      ? TEAM_RIVAL
      : (view.activeStone ? view.activeStone.team : TEAM_PLAYER);
    const team = TEAMS[activeTeam] || TEAMS[0];
    const isAiming = phase === 'AIMING' || phase === 'AI_THINK';
    const lungeX = isAiming ? SHEET.hackX + 14 : SHEET.hackX + 38;
    const lungeY = SHEET.centerY;

    ctx.save();
    ctx.translate(lungeX, lungeY);
    const aimTilt = isAiming ? clamp(view.aimAngle || 0, -0.25, 0.25) : 0;
    ctx.rotate(aimTilt);

    ctx.fillStyle = 'rgba(10, 26, 36, 0.30)';
    ctx.beginPath();
    ctx.ellipse(2, 4, 24, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trailing push-off leg extended back toward the rubber hack.
    ctx.strokeStyle = '#172834';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.lineTo(-26, 8);
    ctx.stroke();

    // Stabilizer curling broom tucked cleanly under the upper arm.
    ctx.strokeStyle = '#2b180c';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-18, -14);
    ctx.lineTo(24, -18);
    ctx.stroke();
    ctx.strokeStyle = '#c88b4b';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-18, -14);
    ctx.lineTo(24, -18);
    ctx.stroke();
    ctx.fillStyle = team.bright;
    ctx.strokeStyle = '#12181c';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, -25, -20, 10, 12, 2.5);
    ctx.fill();
    ctx.stroke();

    // Extended forward delivery arm reaching along the line of delivery.
    ctx.strokeStyle = '#10242e';
    ctx.lineWidth = 8.4;
    ctx.beginPath();
    ctx.moveTo(4, 5);
    ctx.lineTo(26, 2);
    ctx.stroke();
    ctx.strokeStyle = '#faf4e6';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(4, 5);
    ctx.lineTo(26, 2);
    ctx.stroke();

    // Broad crouched parka torso in team colours with crisp white shoulder trim.
    ctx.fillStyle = '#0f2834';
    ctx.strokeStyle = '#fff9ec';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 16.5, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.ellipse(-1, 0, 13.5, 10.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fff8e6';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.lineTo(7, 6);
    ctx.stroke();

    // Head with knit curling toque looking down the sheet toward the house.
    ctx.fillStyle = '#16384a';
    ctx.beginPath();
    ctx.arc(8, 0, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff5dc';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = team.bright;
    ctx.beginPath();
    ctx.arc(6.5, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // While AIMING, show the waiting stone poised right in front of the thrower's delivery hand!
    if (isAiming) {
      ctx.translate(34, 0);
      ctx.fillStyle = 'rgba(12, 26, 34, 0.35)';
      ctx.beginPath();
      ctx.arc(2, 3, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7e848a';
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2f353b';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = team.color;
      ctx.beginPath();
      ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = team.bright;
      ctx.strokeStyle = '#1b1614';
      ctx.lineWidth = 1;
      roundRectPath(ctx, -3, -2.5, 10, 5, 2.2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  // ---- Predicted Aiming Trajectory & Unswept Ghost Comparison ----
  renderTrajectories(ctx, { previewRollout, unsweptGhostPath, activeStone, isAiming, isSweeping, aimSpin }) {
    // 1. During live delivery: show the unswept ghost line so sweeping visibly bends the path!
    if (unsweptGhostPath && unsweptGhostPath.length >= 2) {
      ctx.save();
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(20, 46, 58, 0.44)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(unsweptGhostPath[0].x, unsweptGhostPath[0].y);
      for (let i = 1; i < unsweptGhostPath.length; i += 1) {
        ctx.lineTo(unsweptGhostPath[i].x, unsweptGhostPath[i].y);
      }
      ctx.stroke();

      // Ghost resting circle where stone WOULD have stopped without sweeping.
      const gEnd = unsweptGhostPath[unsweptGhostPath.length - 1];
      ctx.strokeStyle = 'rgba(20, 46, 58, 0.58)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(gEnd.x, gEnd.y, STONE.radius * 0.78, 0, Math.PI * 2);
      ctx.stroke();

      // Place UNSWEPT LINE pill cleanly inside sheet bounds, below the banner, never clipped!
      const ux = clamp(gEnd.x, SHEET.left + 58, SHEET.right - 108);
      const minSafeY = HUD_RECTS.banner.y + HUD_RECTS.banner.h + 16;
      const uy = gEnd.y - 26 >= minSafeY ? gEnd.y - 26 : clamp(gEnd.y + 26, minSafeY, SHEET.bottom - 26);

      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(20, 46, 58, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(gEnd.x, gEnd.y);
      ctx.lineTo(ux, uy);
      ctx.stroke();

      ctx.fillStyle = 'rgba(13, 34, 44, 0.90)';
      roundRectPath(ctx, ux - 42, uy - 9, 84, 18, 4.5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(195, 224, 228, 0.55)';
      ctx.lineWidth = 1.0;
      ctx.stroke();
      ctx.fillStyle = '#eef8f8';
      ctx.font = '800 9.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('UNSWEPT LINE', ux, uy + 0.5);
      ctx.restore();

      // Also draw active stone's real path in crisp glowing white-scarlet while sweeping!
      if (activeStone && activeStone.trail && activeStone.trail.length >= 2) {
        ctx.save();
        ctx.strokeStyle = activeStone.team === TEAM_PLAYER ? 'rgba(255, 240, 230, 0.85)' : 'rgba(255, 245, 200, 0.85)';
        ctx.lineWidth = isSweeping ? 3.2 : 2.0;
        ctx.beginPath();
        ctx.moveTo(activeStone.trail[0].x, activeStone.trail[0].y);
        for (let i = 1; i < activeStone.trail.length; i += 1) {
          ctx.lineTo(activeStone.trail[i].x, activeStone.trail[i].y);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. During player aiming: exact physics-matched dotted preview path!
    if (isAiming && previewRollout && previewRollout.path && previewRollout.path.length >= 2) {
      const pts = previewRollout.path;
      ctx.save();

      // Draw dotted curve, glowing brighter gold/scarlet on segments riding a remembered lane!
      for (let i = 1; i < pts.length; i += 1) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        ctx.strokeStyle = p1.inLane ? '#ffdf5e' : 'rgba(20, 48, 62, 0.78)';
        ctx.lineWidth = p1.inLane ? 4.0 : 2.6;
        ctx.setLineDash(p1.inLane ? [7, 5] : [4, 7]);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // First contact reticle if a collision is predicted.
      if (previewRollout.firstContact) {
        const fc = previewRollout.firstContact;
        ctx.strokeStyle = '#e63939';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(fc.x, fc.y, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(fc.x - 17, fc.y);
        ctx.lineTo(fc.x + 17, fc.y);
        ctx.moveTo(fc.x, fc.y - 17);
        ctx.lineTo(fc.x, fc.y + 17);
        ctx.stroke();
      }

      // Final resting marker ring.
      const endPt = pts[pts.length - 1];
      ctx.strokeStyle = previewRollout.hogViolation ? '#d9483b' : '#143848';
      ctx.fillStyle = previewRollout.hogViolation ? 'rgba(217, 72, 59, 0.22)' : 'rgba(232, 66, 66, 0.20)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(endPt.x, endPt.y, STONE.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Spin direction mini arc around resting marker.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (aimSpin > 0) {
        ctx.arc(endPt.x, endPt.y, 9, -0.6, 1.5);
      } else {
        ctx.arc(endPt.x, endPt.y, 9, 0.6, -1.5, true);
      }
      ctx.stroke();

      // Lane-boost callout pill docked cleanly clear of the banner, house stones, and frame edges!
      if (previewRollout.laneDistanceMeters >= 0.65) {
        const estBonus = clamp(previewRollout.laneDistanceMeters * 0.19, 0.5, 3.2);
        const minSafeY = HUD_RECTS.banner.y + HUD_RECTS.banner.h + 18;
        const lx = clamp(endPt.x - 108, SHEET.left + 74, SHEET.right - 134);
        const ly = clamp(endPt.y > SHEET.centerY ? SHEET.bottom - 26 : Math.max(minSafeY, endPt.y - 34), minSafeY, SHEET.bottom - 26);

        ctx.strokeStyle = 'rgba(242, 198, 72, 0.72)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(endPt.x, endPt.y);
        ctx.lineTo(lx, ly);
        ctx.stroke();

        ctx.fillStyle = 'rgba(12, 34, 42, 0.94)';
        roundRectPath(ctx, lx - 64, ly - 10.5, 128, 21, 5);
        ctx.fill();
        ctx.strokeStyle = '#f2c648';
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.fillStyle = '#ffe588';
        ctx.font = '800 10px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`LANE BOOST · +${estBonus.toFixed(1)}m`, lx, ly + 0.5);
      }

      ctx.restore();
    }
  }

  // ---- Large Speckled Granite Curling Stones ----
  renderStones(ctx, stones, houseResult, activeStone, timeSec, showCalipers = false) {
    const shotRockId = houseResult?.shotRock?.stone?.id ?? -1;
    const countingIds = new Set((houseResult?.countingStones || []).map((c) => c.stone.id));

    for (let i = 0; i < stones.length; i += 1) {
      const s = stones[i];
      if (!s.inPlay) continue;
      const isShotRock = s.id === shotRockId;
      const isCounting = countingIds.has(s.id);
      const isActive = activeStone && s.id === activeStone.id;
      this.drawSingleStone(ctx, s, {
        isShotRock,
        isCounting,
        isActive,
        timeSec,
        allStones: stones,
        suppressShotBadge: showCalipers,
      });
    }
  }

  // Helper: check whether point (x, y) with half-extents (hw, hh) overlaps the top banner rect.
  overlapsBanner(x, y, hw, hh) {
    const b = HUD_RECTS.banner;
    return x + hw > b.x - 8 && x - hw < b.x + b.w + 8 && y + hh > b.y - 8 && y - hh < b.y + b.h + 8;
  }

  // Find a non-overlapping radial offset around (cx, cy) that stays strictly clear of stones, button, and banner!
  findClearLabelOffset(cx, cy, radius, allStones, ignoreId = -1, preferredAngle = -Math.PI * 0.5) {
    const candidates = [
      preferredAngle,
      -0.65,
      0.65,
      -2.45,
      2.45,
      Math.PI * 0.5,
      -Math.PI * 0.5,
      0,
      Math.PI,
    ];
    let best = { x: cx + Math.cos(preferredAngle) * radius, y: cy + Math.sin(preferredAngle) * radius, score: -Infinity };
    for (let i = 0; i < candidates.length; i += 1) {
      const a = candidates[i];
      for (const rad of [radius, radius + 24, radius + 48]) {
        const lx = clamp(cx + Math.cos(a) * rad, SHEET.left + 44, SHEET.right - 96);
        const ly = clamp(cy + Math.sin(a) * rad, SHEET.top + 22, SHEET.bottom - 22);
        let minDist = Infinity;
        for (let j = 0; j < allStones.length; j += 1) {
          const s = allStones[j];
          if (!s.inPlay || s.id === ignoreId) continue;
          const d = Math.hypot(lx - s.x, ly - s.y) - (STONE.radius + 14);
          if (d < minDist) minDist = d;
        }
        const btnDist = Math.hypot(lx - HOUSE.x, ly - HOUSE.y) - 30;
        if (btnDist < minDist) minDist = btnDist;
        if (this.overlapsBanner(lx, ly, 20, 12)) minDist -= 120;
        const score = Math.min(minDist, 42) - (rad - radius) * 0.12 - i * 0.6;
        if (score > best.score) {
          best = { x: lx, y: ly, score };
        }
      }
    }
    return best;
  }

  drawSingleStone(ctx, stone, { isShotRock, isCounting, isActive, timeSec, allStones = [], suppressShotBadge = false }) {
    const r = STONE.radius;
    const team = TEAMS[stone.team] || TEAMS[0];

    ctx.save();
    ctx.translate(stone.x, stone.y);

    const speed = Math.hypot(stone.vx || 0, stone.vy || 0);
    // Crisp kinetic speed-streak trail behind high-speed stones (makes takeouts read dynamically even frozen!).
    if (speed > 105) {
      const ang = Math.atan2(stone.vy, stone.vx);
      const streakLen = clamp(speed * 0.22, 24, 72);
      ctx.save();
      ctx.rotate(ang);
      const stGrad = ctx.createLinearGradient(-r, 0, -r - streakLen, 0);
      stGrad.addColorStop(0, stone.team === TEAM_PLAYER ? 'rgba(255, 140, 124, 0.72)' : 'rgba(255, 224, 110, 0.76)');
      stGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = stGrad;
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, -r * 0.78);
      ctx.lineTo(-r - streakLen, -r * 0.24);
      ctx.lineTo(-r - streakLen, r * 0.24);
      ctx.lineTo(-r * 0.4, r * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 1. Counting / Shot-Rock glowing indicator ring on the ice under the stone.
    if (isShotRock) {
      const pulse = 1 + 0.08 * Math.sin(timeSec * 5.2);
      ctx.strokeStyle = '#ffe26a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, (r + 5.5) * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(12, 34, 42, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, (r + 7.5) * pulse, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isCounting) {
      ctx.strokeStyle = 'rgba(255, 240, 170, 0.85)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. Dual soft ambient ice shadow + tight contact shadow directly under granite base!
    const isMoving = speed > 20;
    ctx.fillStyle = isMoving ? 'rgba(6, 18, 26, 0.36)' : 'rgba(10, 24, 32, 0.24)';
    ctx.beginPath();
    ctx.ellipse(isMoving ? 5.5 : 4.2, isMoving ? 7.0 : 5.4, r * (isMoving ? 1.18 : 1.10), r * (isMoving ? 1.10 : 1.04), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isMoving ? 'rgba(6, 18, 26, 0.54)' : 'rgba(10, 22, 30, 0.42)';
    ctx.beginPath();
    ctx.ellipse(2.0, 2.8, r * 0.99, r * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Sculpted 3D Ailsa Craig granite stone body (outer chamfer + dome shading + striking band bevel).
    // Dark outer chamfer rim
    ctx.fillStyle = '#252b31';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Rich directional 3D dome-shaded granite
    const bodyGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.08, 0, 0, r * 0.98);
    bodyGrad.addColorStop(0.0, '#d8dad6');
    bodyGrad.addColorStop(0.42, '#9fa4a8');
    bodyGrad.addColorStop(0.76, '#676e74');
    bodyGrad.addColorStop(0.93, '#444b52');
    bodyGrad.addColorStop(1.0, '#2a3036');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.8, 0, Math.PI * 2);
    ctx.fill();

    // Distinct 3D polished striking band bevel (bright upper-left catchlight + darker bottom-right undercut).
    ctx.strokeStyle = 'rgba(248, 250, 246, 0.62)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, r - 2.6, -Math.PI * 0.92, -Math.PI * 0.08);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(20, 26, 32, 0.46)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r - 2.6, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();

    // Rotate granite mineral speckle + 3D gooseneck handle by `stone.angle` so spin is unmistakable!
    ctx.save();
    ctx.rotate(stone.angle || 0);

    let specks = this.stonePatternSeeds.get(stone.id);
    if (!specks) {
      const srng = createRng(`stone-granite3d-${stone.id}`);
      specks = [];
      for (let k = 0; k < 30; k += 1) {
        const a = srng.next() * Math.PI * 2;
        const d = r * 0.63 + srng.next() * (r * 0.30);
        specks.push({
          x: Math.cos(a) * d,
          y: Math.sin(a) * d,
          sz: 1.1 + srng.next() * 1.6,
          light: srng.chance(0.52),
        });
      }
      this.stonePatternSeeds.set(stone.id, specks);
    }

    for (let k = 0; k < specks.length; k += 1) {
      const sp = specks[k];
      ctx.fillStyle = sp.light ? 'rgba(244, 242, 232, 0.70)' : 'rgba(28, 32, 36, 0.70)';
      ctx.fillRect(sp.x - sp.sz * 0.5, sp.y - sp.sz * 0.5, sp.sz, sp.sz);
    }

    // Recessed coloured top cap bowl with inner bevel shadow.
    ctx.fillStyle = '#1f2326';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
    ctx.fill();

    const capGrad = ctx.createRadialGradient(-r * 0.18, -r * 0.18, 1.5, 0, 0, r * 0.60);
    capGrad.addColorStop(0.0, team.handleLight);
    capGrad.addColorStop(0.32, team.bright);
    capGrad.addColorStop(0.76, team.color);
    capGrad.addColorStop(1.0, team.deep);
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.59, 0, Math.PI * 2);
    ctx.fill();

    // Crisp cream porcelain collar ring separating granite shoulder and team bowl.
    ctx.strokeStyle = 'rgba(254, 250, 238, 0.86)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.stroke();

    // Sculpted 3D gooseneck curling handle (scaled for 44px stone, rotating clearly with spin!).
    // Cast drop shadow onto top cap
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    roundRectPath(ctx, -4.8, -3.5, 18.5, 9.2, 4.4);
    ctx.fill();

    // Handle body with glossy highlight gradient
    const hGrad = ctx.createLinearGradient(0, -5, 0, 5);
    hGrad.addColorStop(0, team.handleLight);
    hGrad.addColorStop(0.45, team.bright);
    hGrad.addColorStop(1, team.deep);
    ctx.fillStyle = hGrad;
    ctx.strokeStyle = '#181412';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, -6.2, -4.8, 19.0, 8.8, 4.2);
    ctx.fill();
    ctx.stroke();

    // Glossy specular ridge highlight along top of handle
    ctx.strokeStyle = 'rgba(255, 252, 240, 0.80)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-2.5, -2.1);
    ctx.lineTo(8.5, -2.1);
    ctx.stroke();

    // Handle nose dot (spin orientation mark) & brushed steel center bolt.
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.arc(9.4, -0.4, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e8e4d8';
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(-2.2, -0.4, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Top-left overhead rink light specular crescent on the granite shoulder (world-fixed lighting).
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r - 4.4, -Math.PI * 0.86, -Math.PI * 0.34);
    ctx.stroke();

    // Crisp motion spotlight aura on the currently sliding stone so it stands out immediately.
    if (isActive && Math.hypot(stone.vx, stone.vy) > 15) {
      ctx.strokeStyle = 'rgba(255, 232, 118, 0.88)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(12, 34, 42, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 6.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // Crisp "#1" tag on the shot rock — placed strictly OUTSIDE all stones & button with a thin leader line!
    if (isShotRock && !suppressShotBadge) {
      const prefAng = Math.atan2(stone.y - HOUSE.y, stone.x - HOUSE.x);
      const pos = this.findClearLabelOffset(stone.x, stone.y, r + 30, allStones, stone.id, prefAng);
      ctx.save();
      const lAng = Math.atan2(pos.y - stone.y, pos.x - stone.x);
      ctx.strokeStyle = 'rgba(255, 226, 106, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(stone.x + Math.cos(lAng) * (r + 3), stone.y + Math.sin(lAng) * (r + 3));
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();

      ctx.fillStyle = '#0e2832';
      roundRectPath(ctx, pos.x - 13, pos.y - 7.5, 26, 15, 4);
      ctx.fill();
      ctx.strokeStyle = '#ffe26a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#ffe26a';
      ctx.font = '900 9.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('#1', pos.x, pos.y + 0.5);
      ctx.restore();
    }
  }

  // ---- Two Large (~1.6x) Clearly Separated Sweeper Figures with Angled Brooms ----
  renderSweepers(ctx, activeStone, isSweeping, sweepPhase) {
    if (!activeStone || !activeStone.inPlay) return;
    const speed = Math.hypot(activeStone.vx, activeStone.vy);
    if (speed < 12 && !isSweeping) return;

    const dirX = speed > 1 ? activeStone.vx / speed : 1;
    const dirY = speed > 1 ? activeStone.vy / speed : 0;
    const ang = Math.atan2(dirY, dirX);
    const team = TEAMS[activeStone.team] || TEAMS[0];

    ctx.save();
    ctx.translate(activeStone.x, activeStone.y);
    ctx.rotate(ang);

    const scrub = isSweeping ? Math.sin(sweepPhase * 18) * 14 : 0;
    const sides = [-1, 1];

    // Active glossy brush sheen + crisp ice-scrub motion arcs right ahead of the stone's nose!
    if (isSweeping) {
      const sheenGrad = ctx.createRadialGradient(36, 0, 4, 36, 0, 34);
      sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0.90)');
      sheenGrad.addColorStop(0.5, activeStone.team === TEAM_PLAYER ? 'rgba(255, 134, 120, 0.45)' : 'rgba(255, 220, 108, 0.45)');
      sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheenGrad;
      ctx.beginPath();
      ctx.ellipse(36, 0, 28, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(32, 0, 17, -0.95, 0.95);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(44, 0, 14, -0.85, 0.85);
      ctx.stroke();
    }

    for (let i = 0; i < sides.length; i += 1) {
      const side = sides[i];
      // Cleanly staggered along X & widely separated along Y (±48px) so sweepers NEVER tangle!
      const sx = 54 + (i === 0 ? 10 : -8);
      const sy = side * (isSweeping ? 48 : 54);
      const broomTipX = 34 + (i === 0 ? 10 : -4);
      const broomTipY = isSweeping ? scrub * (i === 0 ? 1 : -1) * 0.55 + side * 6 : side * 18;

      ctx.fillStyle = 'rgba(10, 24, 34, 0.38)';
      ctx.beginPath();
      ctx.ellipse(sx + 4, sy + 5, 22, 15, side * -0.18, 0, Math.PI * 2);
      ctx.fill();

      // Long diagonal mahogany broom shaft angling decisively into the stone's path!
      ctx.strokeStyle = '#180d06';
      ctx.lineWidth = 5.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + 8, sy + side * 6);
      ctx.lineTo(broomTipX, broomTipY);
      ctx.stroke();

      ctx.strokeStyle = '#d29656';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(sx + 8, sy + side * 6);
      ctx.lineTo(broomTipX, broomTipY);
      ctx.stroke();

      // Crisp angled broom head scrubbing across the stone's path (bright team pad + white bristles).
      ctx.save();
      ctx.translate(broomTipX, broomTipY);
      ctx.rotate(side * 0.18);
      ctx.fillStyle = team.bright;
      ctx.strokeStyle = '#11181c';
      ctx.lineWidth = 1.8;
      roundRectPath(ctx, -6, -13, 12, 26, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3.8, -10.5, 3.2, 21);
      ctx.restore();

      // Two distinct gloved arms reaching out to grip the broom shaft!
      const grip1X = sx * 0.62 + broomTipX * 0.38;
      const grip1Y = sy * 0.62 + broomTipY * 0.38;
      const grip2X = sx * 0.38 + broomTipX * 0.62;
      const grip2Y = sy * 0.38 + broomTipY * 0.62;

      ctx.strokeStyle = '#10222c';
      ctx.lineWidth = 8.5;
      ctx.beginPath();
      ctx.moveTo(sx - 6, sy - side * 7);
      ctx.lineTo(grip2X, grip2Y);
      ctx.moveTo(sx + 6, sy - side * 5);
      ctx.lineTo(grip1X, grip1Y);
      ctx.stroke();

      ctx.strokeStyle = '#faf5e8';
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(sx - 6, sy - side * 7);
      ctx.lineTo(grip2X, grip2Y);
      ctx.moveTo(sx + 6, sy - side * 5);
      ctx.lineTo(grip1X, grip1Y);
      ctx.stroke();

      // Broad high-contrast curling jacket torso (~1.6x size, bold dark outline + team colour yoke).
      ctx.fillStyle = '#0d2632';
      ctx.strokeStyle = '#fff9ec';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 19.5, 13.5, side * -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = team.color;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 16.0, 10.6, side * -0.18, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fff9ec';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy - side * 3);
      ctx.lineTo(sx + 12, sy + side * 2);
      ctx.stroke();

      // Distinct head silhouette with dark knit toque hat, cream brim ring, and golden pom-pom!
      ctx.fillStyle = i === 0 ? '#11374c' : '#1b2b38';
      ctx.beginPath();
      ctx.arc(sx + 3, sy - side * 1, 9.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff7df';
      ctx.lineWidth = 2.0;
      ctx.stroke();

      ctx.fillStyle = '#ffe26a';
      ctx.beginPath();
      ctx.arc(sx + 3, sy - side * 1, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // ---- Thin Precision Brass Measurement Calipers + Outer Cluster-Free Measure Tags ----
  renderCalipers(ctx, houseResult, allStones = [], showDetailed = false) {
    if (!houseResult || !houseResult.caliperTargets || houseResult.caliperTargets.length === 0) return;

    const targets = houseResult.caliperTargets;
    const closeBattle = targets.length >= 2 && Math.abs(targets[0].dist - targets[1].dist) < 68;
    if (!showDetailed && !closeBattle) return;

    ctx.save();
    const placedPills = [];

    for (let i = targets.length - 1; i >= 0; i -= 1) {
      const t = targets[i];
      const s = t.stone;
      const dist = t.dist;
      const isWinner = i === 0;
      const color = isWinner ? '#ffe26a' : '#d6e8ee';

      // Thin precision dashed measurement arc around the button at this stone's radius.
      ctx.strokeStyle = isWinner ? 'rgba(255, 224, 96, 0.85)' : 'rgba(20, 48, 62, 0.50)';
      ctx.lineWidth = isWinner ? 1.5 : 1.1;
      ctx.setLineDash(isWinner ? [6, 4] : [3, 5]);
      ctx.beginPath();
      ctx.arc(HOUSE.x, HOUSE.y, dist, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Sleek thin brass caliper arm from button pin to stone center.
      ctx.strokeStyle = 'rgba(18, 34, 44, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(HOUSE.x, HOUSE.y);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(HOUSE.x, HOUSE.y);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();

      // Offset measure tag strictly OUTSIDE the stone cluster, button, banner, and right hero skip!
      const meters = (dist / SHEET.pixelsPerMeter).toFixed(2);
      const label = isWinner ? `#1 · ${meters}m` : `#2 · ${meters}m`;
      const candidateAngles = isWinner
        ? [-0.56, -2.42, -0.25, -2.72, -1.18, -1.96]
        : [0.58, 2.38, 0.25, 2.70, 1.18, 1.96];

      let bestPill = { x: HOUSE.x + 122, y: isWinner ? HOUSE.y - 102 : HOUSE.y + 108, score: -Infinity };
      for (let aIdx = 0; aIdx < candidateAngles.length; aIdx += 1) {
        const a = candidateAngles[aIdx];
        for (const rad of [136, 154, 170]) {
          const px = clamp(HOUSE.x + Math.cos(a) * rad, SHEET.left + 64, SHEET.right - 92);
          const py = clamp(HOUSE.y + Math.sin(a) * rad, SHEET.top + 24, SHEET.bottom - 20);

          const btnClear = Math.hypot(px - HOUSE.x, py - HOUSE.y) - 72;
          let minClear = Math.min(btnClear, 44);
          if (this.overlapsBanner(px, py, 40, 13)) minClear -= 140;

          for (let j = 0; j < allStones.length; j += 1) {
            const st = allStones[j];
            if (!st.inPlay) continue;
            const dx = Math.max(0, Math.abs(px - st.x) - 40);
            const dy = Math.max(0, Math.abs(py - st.y) - 13);
            const d = Math.hypot(dx, dy) - (STONE.radius + 8);
            if (d < minClear) minClear = d;
          }
          for (let pIdx = 0; pIdx < placedPills.length; pIdx += 1) {
            const pp = placedPills[pIdx];
            const dx = Math.max(0, Math.abs(px - pp.x) - 82);
            const dy = Math.max(0, Math.abs(py - pp.y) - 28);
            if (Math.hypot(dx, dy) < 12) minClear -= 60;
          }
          const score = Math.min(minClear, 36) - (rad - 136) * 0.05 - aIdx * 0.4;
          if (score > bestPill.score) {
            bestPill = { x: px, y: py, score };
          }
        }
      }
      placedPills.push(bestPill);
      const bx = bestPill.x;
      const by = bestPill.y;

      const leadAng = Math.atan2(by - s.y, bx - s.x);
      const rimX = s.x + Math.cos(leadAng) * (STONE.radius + 2);
      const rimY = s.y + Math.sin(leadAng) * (STONE.radius + 2);

      ctx.strokeStyle = 'rgba(14, 30, 40, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(rimX, rimY);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.strokeStyle = isWinner ? 'rgba(255, 226, 106, 0.94)' : 'rgba(220, 238, 244, 0.86)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(rimX, rimY);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(rimX, rimY, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isWinner ? 'rgba(12, 34, 44, 0.95)' : 'rgba(20, 40, 50, 0.92)';
      roundRectPath(ctx, bx - 37, by - 10.5, 74, 21, 5);
      ctx.fill();
      ctx.strokeStyle = isWinner ? '#ffe26a' : 'rgba(210, 230, 235, 0.65)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.fillStyle = isWinner ? '#ffe26a' : '#ebf5f7';
      ctx.font = '800 10px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx, by + 0.5);
    }

    ctx.fillStyle = '#ffe26a';
    ctx.strokeStyle = '#162830';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(HOUSE.x, HOUSE.y, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  // ---- Dynamic Particles, Collision Shockwaves, Frost Spray & Floating Labels ----
  renderEffects(ctx, effects) {
    if (!effects || effects.length === 0) return;

    ctx.save();
    for (let i = 0; i < effects.length; i += 1) {
      const fx = effects[i];
      const t = clamp(1 - fx.life / fx.maxLife, 0, 1);
      const alpha = 1 - t;

      if (fx.type === 'shock') {
        const radius = 14 + t * (fx.maxRadius || 68);
        ctx.strokeStyle = `rgba(255, 242, 184, ${(alpha * 0.92).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, 5.5 * alpha);
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, radius, 0, Math.PI * 2);
        ctx.stroke();

        // Inner bright flash ring.
        ctx.strokeStyle = `rgba(255, 118, 92, ${(alpha * 0.72).toFixed(3)})`;
        ctx.lineWidth = Math.max(1, 2.5 * alpha);
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, radius * 0.65, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.type === 'spark') {
        ctx.fillStyle = fx.color || `rgba(255, 245, 210, ${alpha.toFixed(3)})`;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (fx.type === 'frost') {
        ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.75).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.size * (0.6 + t * 0.9), 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.type === 'callout') {
        ctx.globalAlpha = Math.min(1, alpha * 1.4);
        ctx.font = '900 13px system-ui, -apple-system, sans-serif';
        const tw = ctx.measureText(fx.text).width + 18;
        ctx.fillStyle = 'rgba(11, 34, 42, 0.92)';
        roundRectPath(ctx, fx.x - tw * 0.5, fx.y - 12, tw, 22, 6);
        ctx.fill();
        ctx.strokeStyle = fx.color || '#ffe26a';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = fx.color || '#ffe26a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fx.text, fx.x, fx.y - 0.5);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  // Master sheet render entry point.
  draw(ctx, view) {
    const backdrop = this.ensureBackdrop(view.rink);
    ctx.drawImage(backdrop, 0, 0);

    // Remembered polished ice highways sit right on the pebbled ice surface under stones.
    this.renderIceMemory(ctx, view.iceMemory, view.timeSec || 0);

    // Top-down delivery player at the hack (lends authentic curling presence to the left half).
    this.renderDeliveryPlayer(ctx, view);

    // Trajectory preview (aiming) and unswept ghost comparison (delivery).
    this.renderTrajectories(ctx, {
      previewRollout: view.previewRollout,
      unsweptGhostPath: view.unsweptGhostPath,
      activeStone: view.activeStone,
      isAiming: view.phase === 'AIMING',
      isSweeping: view.isSweeping,
      aimSpin: view.aimSpin,
    });

    // Stones always drawn crisp and on top of remembered lanes.
    this.renderStones(ctx, view.stones, view.houseResult, view.activeStone, view.timeSec || 0, Boolean(view.showCalipers));

    // Animated sweeper figures ahead of the active stone.
    if (view.activeStone && (view.phase === 'DELIVERY' || view.phase === 'AI_DELIVERY' || view.forceShowSweepers)) {
      this.renderSweepers(ctx, view.activeStone, view.isSweeping, view.sweepPhase || 0);
    }

    // Hero Skip figure standing behind the back line (~120px tall focal presence, never covering house/lanes!).
    this.renderHeroSkip(ctx, view);

    // Measurement calipers on close stones / end scoring (smart clearance avoids all stones & banner).
    this.renderCalipers(ctx, view.houseResult, view.stones || [], Boolean(view.showCalipers));

    // Collision shockwaves, frost spray, and callout popups.
    this.renderEffects(ctx, view.effects);
  }
}
