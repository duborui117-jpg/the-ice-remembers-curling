// THE ONE STRANGE LAW: Ice Memory Lane Field.
// Every brushstroke swept in front of a moving stone polishes a glowing ribbon lane
// into a real sampled 2D grid covering the sheet. Lanes fade slightly between ends
// but never fully disappear. Later stones riding inside a polished lane experience
// lower friction and less curl; stones crossing the rough scraped edge ridge of a
// lane get kicked into extra lateral curl.

import { MEMORY_GRID, SHEET, SWEEP, TEAM_PLAYER, TEAM_RIVAL } from './config.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export class IceMemory {
  constructor(memoryStrength = 1.0, endDecay = MEMORY_GRID.defaultEndDecay) {
    this.cols = MEMORY_GRID.cols;
    this.rows = MEMORY_GRID.rows;
    this.size = this.cols * this.rows;
    this.memoryStrength = memoryStrength;
    this.endDecay = endDecay;

    this.cellW = SHEET.width / this.cols;
    this.cellH = SHEET.height / this.rows;

    // Sampled scalar fields per grid cell:
    // polish: [0..1] smoothness of the glazed lane.
    // teamBias: [-1..1] where +1 = Scarlet (player), -1 = Gold (rival).
    // ridge: [0..1] scraped frost berm pushed to the borders of brushed lanes.
    // freshness: [0..1] recent glow highlight that softens gently over time.
    this.polish = new Float32Array(this.size);
    this.teamBias = new Float32Array(this.size);
    this.ridge = new Float32Array(this.size);
    this.freshness = new Float32Array(this.size);

    // Structured list of brushed ribbons for crisp glossy rendering & lane counts.
    this.ribbons = [];
    this.activeRibbon = null;
    this.totalLanesPainted = 0;
  }

  reset(memoryStrength = this.memoryStrength, endDecay = this.endDecay) {
    this.memoryStrength = memoryStrength;
    this.endDecay = endDecay;
    this.polish.fill(0);
    this.teamBias.fill(0);
    this.ridge.fill(0);
    this.freshness.fill(0);
    this.ribbons = [];
    this.activeRibbon = null;
    this.totalLanesPainted = 0;
  }

  // Fast lightweight clone of the grid ONLY (for AI lookahead & physics trajectory preview).
  cloneGrid() {
    const copy = new IceMemory(this.memoryStrength, this.endDecay);
    copy.polish.set(this.polish);
    copy.teamBias.set(this.teamBias);
    copy.ridge.set(this.ridge);
    copy.freshness.set(this.freshness);
    copy.totalLanesPainted = this.totalLanesPainted;
    return copy;
  }

  // Full clone including ribbons (useful for FGZ rollback or scene staging).
  cloneFull() {
    const copy = this.cloneGrid();
    copy.ribbons = this.ribbons.map((r) => ({
      ...r,
      points: r.points.map((p) => ({ ...p })),
    }));
    return copy;
  }

  // Convert world (sheet) coordinates to continuous grid coordinates.
  worldToGrid(x, y) {
    const gx = (x - SHEET.left) / this.cellW - 0.5;
    const gy = (y - SHEET.top) / this.cellH - 0.5;
    return { gx, gy };
  }

  // Bilinear sample of a Float32Array grid field at continuous grid coordinates.
  sampleField(field, gx, gy) {
    const x0 = clamp(Math.floor(gx), 0, this.cols - 1);
    const y0 = clamp(Math.floor(gy), 0, this.rows - 1);
    const x1 = clamp(x0 + 1, 0, this.cols - 1);
    const y1 = clamp(y0 + 1, 0, this.rows - 1);
    const tx = clamp(gx - x0, 0, 1);
    const ty = clamp(gy - y0, 0, 1);

    const row0 = y0 * this.cols;
    const row1 = y1 * this.cols;
    const v00 = field[row0 + x0];
    const v10 = field[row0 + x1];
    const v01 = field[row1 + x0];
    const v11 = field[row1 + x1];

    const top = v00 + (v10 - v00) * tx;
    const bot = v01 + (v11 - v01) * tx;
    return top + (bot - top) * ty;
  }

  // Sample polish, team ownership, ridge intensity, and spatial polish gradient at world (x, y).
  // Called on every physics substep for every moving stone.
  sampleAt(x, y) {
    if (x < SHEET.left || x > SHEET.right || y < SHEET.top || y > SHEET.bottom) {
      return {
        polish: 0,
        teamBias: 0,
        owner: -1,
        ridge: 0,
        gradX: 0,
        gradY: 0,
        edgeStrength: 0,
      };
    }

    const { gx, gy } = this.worldToGrid(x, y);
    const p = this.sampleField(this.polish, gx, gy);
    const tb = this.sampleField(this.teamBias, gx, gy);
    const rd = this.sampleField(this.ridge, gx, gy);

    // Central finite-difference gradient of polish (detects crossing a lane's scraped edge).
    const pRight = this.sampleField(this.polish, gx + 1.0, gy);
    const pLeft = this.sampleField(this.polish, gx - 1.0, gy);
    const pDown = this.sampleField(this.polish, gx, gy + 1.0);
    const pUp = this.sampleField(this.polish, gx, gy - 1.0);

    const gradX = (pRight - pLeft) * 0.5;
    const gradY = (pDown - pUp) * 0.5;
    const gradMag = Math.hypot(gradX, gradY);

    // Combine explicit scraped ridge and polish steepness.
    const edgeStrength = clamp(gradMag * 1.4 + rd * 0.65, 0, 1.2);
    const owner = Math.abs(tb) < 0.08 ? -1 : tb > 0 ? TEAM_PLAYER : TEAM_RIVAL;

    return {
      polish: clamp(p * this.memoryStrength, 0, 1),
      teamBias: tb,
      owner,
      ridge: rd,
      gradX,
      gradY,
      edgeStrength,
    };
  }

  // Begin a new visual ribbon stroke when a stone starts being swept.
  beginRibbon(team, endNumber, stoneNumber, x, y) {
    const ribbon = {
      id: this.totalLanesPainted + 1,
      team,
      endNumber,
      stoneNumber,
      intensity: 1.0,
      width: 28, // ~one stone diameter max, rendered with tapered ends & translucent ice sheen
      points: [{ x, y, polish: 0.75, phase: 0 }],
    };
    this.activeRibbon = ribbon;
    this.ribbons.push(ribbon);
    this.totalLanesPainted += 1;
    if (this.ribbons.length > MEMORY_GRID.maxRibbons) {
      this.ribbons.shift();
    }
    return ribbon;
  }

  endRibbon() {
    if (this.activeRibbon && this.activeRibbon.points.length < 2) {
      // Discard trivial tap ribbon that did not travel.
      const idx = this.ribbons.indexOf(this.activeRibbon);
      if (idx !== -1) this.ribbons.splice(idx, 1);
      this.totalLanesPainted = Math.max(0, this.totalLanesPainted - 1);
    }
    this.activeRibbon = null;
  }

  // Paint a brushstroke into the sampled grid AND append to the active visual ribbon.
  // Deposits smooth polish in the center of the broom path and scraped frost ridges on both flanks.
  paintBrushstroke(x, y, vx, vy, team, strength, dt, endNumber = 1, stoneNumber = 1, recordRibbon = true) {
    if (x < SHEET.left || x > SHEET.right || y < SHEET.top || y > SHEET.bottom) return;
    const speed = Math.hypot(vx, vy);
    const dirX = speed > 1 ? vx / speed : 1;
    const dirY = speed > 1 ? vy / speed : 0;

    // Brooms scrub ~24 px ahead of the stone center.
    const brushX = clamp(x + dirX * 22, SHEET.left + 4, SHEET.right - 4);
    const brushY = clamp(y + dirY * 22, SHEET.top + 4, SHEET.bottom - 4);

    const teamSign = team === TEAM_PLAYER ? 1 : -1;
    const radius = SWEEP.brushRadius;
    const ridgeOuter = radius * 1.48;
    const deposit = clamp(strength * SWEEP.paintRate * dt * 2.4 * this.memoryStrength, 0, 0.55);

    const minCol = clamp(Math.floor((brushX - ridgeOuter - SHEET.left) / this.cellW), 0, this.cols - 1);
    const maxCol = clamp(Math.ceil((brushX + ridgeOuter - SHEET.left) / this.cellW), 0, this.cols - 1);
    const minRow = clamp(Math.floor((brushY - ridgeOuter - SHEET.top) / this.cellH), 0, this.rows - 1);
    const maxRow = clamp(Math.ceil((brushY + ridgeOuter - SHEET.top) / this.cellH), 0, this.rows - 1);

    for (let r = minRow; r <= maxRow; r += 1) {
      const cy = SHEET.top + (r + 0.5) * this.cellH;
      const dy = cy - brushY;
      const rowOffset = r * this.cols;
      for (let c = minCol; c <= maxCol; c += 1) {
        const cx = SHEET.left + (c + 0.5) * this.cellW;
        const dx = cx - brushX;
        const dist = Math.hypot(dx, dy);
        if (dist > ridgeOuter) continue;

        const idx = rowOffset + c;
        if (dist <= radius) {
          // Inside the polished broom lane: smooth bell curve.
          const falloff = 1 - (dist / radius) * (dist / radius);
          const add = deposit * falloff;
          const prev = this.polish[idx];
          const nextPolish = clamp(prev + add * (1 - prev * 0.35), 0, 1);
          this.polish[idx] = nextPolish;
          // Shift team ownership toward the team actively polishing this lane.
          this.teamBias[idx] = clamp(this.teamBias[idx] * (1 - add * 0.7) + teamSign * add * 1.35, -1, 1);
          this.freshness[idx] = clamp(this.freshness[idx] + add * 1.6, 0, 1);
          // Polishing flattens any old scraped ridge inside the core.
          this.ridge[idx] = Math.max(0, this.ridge[idx] - add * 0.9);
        } else {
          // Outer flank: brooms push frost shavings outward into a rough scraped ridge!
          const t = (dist - radius) / (ridgeOuter - radius);
          const ridgeBell = Math.sin(t * Math.PI);
          // Only raise ridge strongly perpendicular to travel direction.
          const perp = Math.abs(-dirY * dx + dirX * dy) / Math.max(1, dist);
          const ridgeAdd = deposit * 0.62 * ridgeBell * perp;
          this.ridge[idx] = clamp(this.ridge[idx] + ridgeAdd, 0, 0.95);
        }
      }
    }

    // Append point to visual ribbon if recording (skip during read-only AI simulation).
    if (recordRibbon && strength > 0.25) {
      if (!this.activeRibbon || this.activeRibbon.team !== team) {
        this.beginRibbon(team, endNumber, stoneNumber, brushX, brushY);
      } else {
        const pts = this.activeRibbon.points;
        const last = pts[pts.length - 1];
        const segDist = Math.hypot(brushX - last.x, brushY - last.y);
        if (segDist >= 7.5) {
          pts.push({
            x: brushX,
            y: brushY,
            polish: clamp(0.55 + strength * 0.45, 0.4, 1.0),
            phase: (last.phase + segDist * 0.14) % (Math.PI * 2),
          });
        }
      }
    }
  }

  // Paint a subtle natural track polish behind an unswept moving stone (very faint, does not add ribbon).
  paintNaturalTrack(x, y, dt) {
    if (x < SHEET.left || x > SHEET.right || y < SHEET.top || y > SHEET.bottom) return;
    const { gx, gy } = this.worldToGrid(x, y);
    const c = clamp(Math.round(gx), 0, this.cols - 1);
    const r = clamp(Math.round(gy), 0, this.rows - 1);
    const idx = r * this.cols + c;
    const add = SWEEP.naturalSlidePolish * dt * 0.4;
    this.polish[idx] = clamp(this.polish[idx] + add * (1 - this.polish[idx]), 0, 0.28);
  }

  // Stamp a complete pre-baked lane along a polyline (used for staged mid-end starts & screenshot scenes).
  stampLanePolyline(points, team, endNumber, stoneNumber, intensity = 0.88) {
    if (!points || points.length < 2) return;
    this.endRibbon();
    this.beginRibbon(team, endNumber, stoneNumber, points[0].x, points[0].y);
    this.activeRibbon.intensity = intensity;
    this.activeRibbon.points = [];

    let phase = 0;
    for (let i = 0; i < points.length; i += 1) {
      const curr = points[i];
      const next = points[Math.min(i + 1, points.length - 1)];
      const prev = points[Math.max(i - 1, 0)];
      const vx = next.x - prev.x;
      const vy = next.y - prev.y;
      const seg = i > 0 ? Math.hypot(curr.x - points[i - 1].x, curr.y - points[i - 1].y) : 0;
      phase = (phase + seg * 0.14) % (Math.PI * 2);

      // Paint multiple dense samples between points so the grid field is completely smooth.
      const subSteps = Math.max(1, Math.ceil(seg / 6));
      for (let s = 0; s < subSteps; s += 1) {
        const t = subSteps === 1 ? 1 : s / subSteps;
        const sx = i > 0 ? points[i - 1].x + (curr.x - points[i - 1].x) * t : curr.x;
        const sy = i > 0 ? points[i - 1].y + (curr.y - points[i - 1].y) * t : curr.y;
        this.paintBrushstroke(sx - 20, sy, vx || 1, vy, team, intensity * 1.1, 0.16, endNumber, stoneNumber, false);
      }
      this.activeRibbon.points.push({
        x: curr.x,
        y: curr.y,
        polish: clamp(0.65 + intensity * 0.35, 0.5, 1.0),
        phase,
      });
    }
    this.endRibbon();
  }

  // Called between ends: lanes fade slightly, freshness cools, but strong lanes never vanish!
  decayBetweenEnds(customFactor = null) {
    const factor = customFactor ?? this.endDecay;
    const floor = MEMORY_GRID.minPersistentPolish;
    for (let i = 0; i < this.size; i += 1) {
      const p = this.polish[i];
      if (p > 0.005) {
        const decayed = p * factor;
        this.polish[i] = p >= floor ? Math.max(floor, decayed) : decayed;
      } else {
        this.polish[i] = 0;
      }
      this.ridge[i] *= Math.min(0.92, factor + 0.03);
      this.freshness[i] *= 0.45;
    }

    for (let i = 0; i < this.ribbons.length; i += 1) {
      const r = this.ribbons[i];
      r.intensity = Math.max(0.32, r.intensity * factor);
    }
  }

  // Gently fade freshness glow over real-time frames without eroding lane memory.
  tickVisualGlow(dt) {
    const rate = Math.exp(-dt * 0.35);
    for (let i = 0; i < this.size; i += 1) {
      if (this.freshness[i] > 0.01) {
        this.freshness[i] *= rate;
      }
    }
  }

  // Compute summary stats for HUD & AI awareness.
  getCoverageStats() {
    let scarletCells = 0;
    let goldCells = 0;
    let totalPolish = 0;
    for (let i = 0; i < this.size; i += 1) {
      const p = this.polish[i];
      if (p > 0.12) {
        totalPolish += p;
        if (this.teamBias[i] > 0.08) scarletCells += 1;
        else if (this.teamBias[i] < -0.08) goldCells += 1;
      }
    }
    const activeCells = scarletCells + goldCells;
    return {
      laneCount: this.totalLanesPainted,
      ribbonCount: this.ribbons.length,
      scarletShare: activeCells > 0 ? scarletCells / activeCells : 0.5,
      goldShare: activeCells > 0 ? goldCells / activeCells : 0.5,
      coveragePct: (activeCells / this.size) * 100,
      avgPolish: activeCells > 0 ? totalPolish / activeCells : 0,
    };
  }

  // Find prominent lane corridors in the scoring half (used by AI skip to discover rideable lanes!).
  findRideableCorridors() {
    const corridors = [];
    const sampleXs = [540, 680, 820, 940];
    for (let xi = 0; xi < sampleXs.length; xi += 1) {
      const sx = sampleXs[xi];
      let bestY = SHEET.centerY;
      let bestP = 0.22;
      let bestOwner = -1;
      for (let sy = SHEET.top + 36; sy <= SHEET.bottom - 36; sy += 12) {
        const s = this.sampleAt(sx, sy);
        if (s.polish > bestP) {
          bestP = s.polish;
          bestY = sy;
          bestOwner = s.owner;
        }
      }
      if (bestP > 0.25) {
        corridors.push({ x: sx, y: bestY, polish: bestP, owner: bestOwner });
      }
    }
    return corridors;
  }
}
