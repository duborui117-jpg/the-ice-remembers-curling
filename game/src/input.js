// Unified pointer + keyboard input handler for THE ICE REMEMBERS.
// Maps screen coordinates cleanly to logical 1280x480 canvas space, supports mouse aim,
// weight drag / wheel / arrow keys, curl toggle (A/D or Q/E), clickable shot-call cards,
// hold-to-sweep (Space or mouse), and compact keyboard shortcuts.

import { CANVAS, HUD_RECTS, SHEET } from './config.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export class InputController {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.cb = callbacks;

    this.pointerX = SHEET.teeX;
    this.pointerY = SHEET.centerY;
    this.pointerDown = false;
    this.draggingGauge = false;
    this.draggingWeightOnSheet = false;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.dragStartWeight = 0.42;
    this.dragMoved = false;

    this.spaceHeld = false;
    this.keysHeld = new Set();
    this.hoverId = null;

    // Bind listeners cleanly.
    this.onPointerDown = this.handlePointerDown.bind(this);
    this.onPointerMove = this.handlePointerMove.bind(this);
    this.onPointerUp = this.handlePointerUp.bind(this);
    this.onWheel = this.handleWheel.bind(this);
    this.onKeyDown = this.handleKeyDown.bind(this);
    this.onKeyUp = this.handleKeyUp.bind(this);

    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  destroy() {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }

  // Convert client pointer position to logical 1280x480 canvas coordinates.
  toLogical(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = CANVAS.width / Math.max(1, rect.width);
    const scaleY = CANVAS.height / Math.max(1, rect.height);
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  isSweepingRequested() {
    return this.spaceHeld || (this.pointerDown && !this.draggingGauge);
  }

  // Process continuous keyboard weight adjustments (Up/Down or W/S).
  tickContinuousKeys(dt) {
    const up = this.keysHeld.has('ArrowUp') || this.keysHeld.has('KeyW');
    const down = this.keysHeld.has('ArrowDown') || this.keysHeld.has('KeyS');
    if (up && !down) {
      this.cb.adjustWeight(0.45 * dt);
    } else if (down && !up) {
      this.cb.adjustWeight(-0.45 * dt);
    }
  }

  updateHover(x, y) {
    let hover = null;
    for (let i = 0; i < HUD_RECTS.shotCards.length; i += 1) {
      if (pointInRect(x, y, HUD_RECTS.shotCards[i])) {
        hover = `card-${i}`;
        break;
      }
    }
    if (!hover && pointInRect(x, y, HUD_RECTS.turnToggle)) hover = 'turn';
    if (!hover && pointInRect(x, y, HUD_RECTS.muteBtn)) hover = 'mute';
    if (!hover && pointInRect(x, y, HUD_RECTS.ladderBtn)) hover = 'ladder';
    if (!hover && pointInRect(x, y, HUD_RECTS.actionBtn)) hover = 'action';
    if (!hover && pointInRect(x, y, HUD_RECTS.weightGauge)) hover = 'gauge';
    this.hoverId = hover;
    this.canvas.style.cursor = hover ? 'pointer' : (this.isPointOnSheet(x, y) ? 'crosshair' : 'default');
  }

  isPointOnSheet(x, y) {
    return x >= SHEET.left && x <= SHEET.right && y >= SHEET.top && y <= SHEET.bottom;
  }

  updateWeightFromGaugeY(y) {
    const g = HUD_RECTS.weightGauge;
    const barTop = g.y + 32;
    const barH = g.h - 40;
    const frac = 1 - clamp((y - barTop) / barH, 0, 1);
    this.cb.setWeight(frac);
  }

  handlePointerDown(event) {
    if (event.button !== 0) return;
    this.cb.onFirstInteraction();
    const { x, y } = this.toLogical(event);
    this.pointerX = x;
    this.pointerY = y;
    this.pointerDown = true;
    this.dragMoved = false;

    // 1. If Campaign Ladder overlay is open, handle rink selection or close.
    if (this.cb.isLadderOpen()) {
      const handled = this.cb.onLadderClick(x, y);
      if (handled) return;
    }

    // 2. HUD button hit tests.
    if (pointInRect(x, y, HUD_RECTS.muteBtn)) {
      this.cb.toggleMute();
      return;
    }
    if (pointInRect(x, y, HUD_RECTS.ladderBtn)) {
      this.cb.toggleLadder();
      return;
    }
    if (pointInRect(x, y, HUD_RECTS.turnToggle)) {
      this.cb.toggleSpin();
      return;
    }
    for (let i = 0; i < HUD_RECTS.shotCards.length; i += 1) {
      if (pointInRect(x, y, HUD_RECTS.shotCards[i])) {
        this.cb.selectShotCard(i);
        return;
      }
    }
    if (pointInRect(x, y, HUD_RECTS.actionBtn)) {
      this.cb.onPrimaryAction();
      return;
    }
    if (pointInRect(x, y, HUD_RECTS.weightGauge)) {
      this.draggingGauge = true;
      this.updateWeightFromGaugeY(y);
      return;
    }

    // 3. Click on the curling sheet:
    // During AIMING: drag horizontally adjusts weight, or simple click throws!
    // During END_SUMMARY / MATCH_OVER: advances.
    if (this.isPointOnSheet(x, y)) {
      const phase = this.cb.getPhase();
      if (phase === 'AIMING') {
        this.cb.aimAtPoint(x, y);
        this.draggingWeightOnSheet = true;
        this.dragStartX = x;
        this.dragStartY = y;
        this.dragStartWeight = this.cb.getWeight();
      } else if (phase === 'END_SUMMARY' || phase === 'MATCH_OVER') {
        this.cb.onPrimaryAction();
      }
    }
  }

  handlePointerMove(event) {
    const { x, y } = this.toLogical(event);
    this.pointerX = x;
    this.pointerY = y;
    this.updateHover(x, y);

    if (this.draggingGauge) {
      this.updateWeightFromGaugeY(y);
      return;
    }

    if (this.draggingWeightOnSheet && this.cb.getPhase() === 'AIMING') {
      const dx = x - this.dragStartX;
      const dy = y - this.dragStartY;
      if (Math.hypot(dx, dy) > 10) {
        this.dragMoved = true;
      }
      if (this.dragMoved) {
        // Pull back (left) or push forward (right) to fine-tune weight, while aiming toward cursor.
        const deltaW = (x - this.dragStartX) / 360;
        this.cb.setWeight(clamp(this.dragStartWeight + deltaW, 0.04, 1.0));
        this.cb.aimAtPoint(x, y);
      }
      return;
    }

    if (this.isPointOnSheet(x, y) && this.cb.getPhase() === 'AIMING' && !this.cb.isLadderOpen()) {
      this.cb.aimAtPoint(x, y);
    }
  }

  handlePointerUp(event) {
    const wasDraggingSheet = this.draggingWeightOnSheet;
    const didDrag = this.dragMoved;
    this.pointerDown = false;
    this.draggingGauge = false;
    this.draggingWeightOnSheet = false;
    this.dragMoved = false;

    if (wasDraggingSheet && this.cb.getPhase() === 'AIMING') {
      // Release to throw! (Both quick click and drag-and-release throw naturally.)
      const { x, y } = this.toLogical(event);
      if (!didDrag && this.isPointOnSheet(x, y)) {
        this.cb.aimAtPoint(x, y);
      }
      this.cb.releaseThrow();
    }
  }

  handleWheel(event) {
    event.preventDefault();
    this.cb.onFirstInteraction();
    if (this.cb.getPhase() !== 'AIMING') return;
    const step = event.deltaY < 0 ? 0.042 : -0.042;
    this.cb.adjustWeight(step);
  }

  handleKeyDown(event) {
    this.cb.onFirstInteraction();
    this.keysHeld.add(event.code);

    if (event.code === 'Space') {
      event.preventDefault();
      if (!this.spaceHeld) {
        this.spaceHeld = true;
        const phase = this.cb.getPhase();
        if (phase === 'AIMING' || phase === 'END_SUMMARY' || phase === 'MATCH_OVER') {
          this.cb.onPrimaryAction();
        }
      }
      return;
    }

    if (event.code === 'KeyA' || event.code === 'KeyQ' || event.code === 'ArrowLeft') {
      this.cb.setSpin(-1);
      return;
    }
    if (event.code === 'KeyD' || event.code === 'KeyE' || event.code === 'ArrowRight') {
      this.cb.setSpin(1);
      return;
    }
    if (event.code === 'Digit1') {
      this.cb.selectShotCard(0);
      return;
    }
    if (event.code === 'Digit2') {
      this.cb.selectShotCard(1);
      return;
    }
    if (event.code === 'Digit3') {
      this.cb.selectShotCard(2);
      return;
    }
    if (event.code === 'KeyM') {
      this.cb.toggleMute();
      return;
    }
    if (event.code === 'KeyL') {
      this.cb.toggleLadder();
      return;
    }
    if (event.code === 'KeyR') {
      this.cb.restartMatch();
      return;
    }
    if (event.code === 'Enter') {
      this.cb.onPrimaryAction();
    }
  }

  handleKeyUp(event) {
    this.keysHeld.delete(event.code);
    if (event.code === 'Space') {
      this.spaceHeld = false;
    }
  }
}
