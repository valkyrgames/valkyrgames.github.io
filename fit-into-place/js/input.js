// Entrada de un dedo (pointer events: táctil y mouse) + teclado para PC.
// Arrastre horizontal => gira la pieza 1:1. Toque corto sin arrastre => "¡SNAP!" (la clava ya).

import { CONFIG } from './config.js';

export class Input {
  constructor(el) {
    this.el = el;
    this.rotateDelta = 0; // grados acumulados desde el último consumo
    this.tapped = false;
    this.dragging = false;
    this.anyInput = false;
    this.enabled = false;
    this.keys = new Set();
    this.down = null;

    el.addEventListener('pointerdown', (e) => this._down(e));
    window.addEventListener('pointermove', (e) => this._move(e));
    window.addEventListener('pointerup', (e) => this._up(e));
    window.addEventListener('pointercancel', (e) => this._up(e, true));
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) this.keys.add(e.code);
      if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') && this.enabled && !e.repeat) {
        this.tapped = true;
        this.anyInput = true;
      }
      if (e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  _down(e) {
    if (!this.enabled) return;
    if (this.down) return; // un solo dedo
    this.down = { id: e.pointerId, x: e.clientX, lastX: e.clientX, t: performance.now(), moved: 0 };
    this.dragging = true;
    try { this.el.setPointerCapture(e.pointerId); } catch (_) { /* no-op */ }
  }

  _move(e) {
    const d = this.down;
    if (!d || e.pointerId !== d.id || !this.enabled) return;
    const dx = e.clientX - d.lastX;
    d.lastX = e.clientX;
    d.moved += Math.abs(dx);
    const w = Math.max(320, Math.min(window.innerWidth, 900));
    this.rotateDelta += (dx / w) * CONFIG.input.degPerScreenWidth;
    if (d.moved > CONFIG.input.tapMaxMovePx) this.anyInput = true;
  }

  _up(e, cancel = false) {
    const d = this.down;
    if (!d || e.pointerId !== d.id) return;
    this.down = null;
    this.dragging = false;
    if (!this.enabled || cancel) return;
    const dt = performance.now() - d.t;
    if (d.moved <= CONFIG.input.tapMaxMovePx && dt <= CONFIG.input.tapMaxMs) {
      this.tapped = true;
      this.anyInput = true;
    }
  }

  /** Devuelve los grados de giro de este frame y consume el acumulado. */
  consumeRotation(dt) {
    let r = this.rotateDelta;
    this.rotateDelta = 0;
    const k = CONFIG.input.keyboardDegPerSec * dt;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) { r -= k; this.anyInput = true; }
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) { r += k; this.anyInput = true; }
    return r;
  }

  consumeTap() {
    const t = this.tapped;
    this.tapped = false;
    return t;
  }

  reset() {
    this.rotateDelta = 0;
    this.tapped = false;
    this.down = null;
    this.dragging = false;
  }
}
