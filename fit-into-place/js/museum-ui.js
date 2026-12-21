// Interfaz del museo (vista Explorar). Se monta sobre la pantalla #explore que ya existe, sin
// reemplazar su estética: suma botones a su barra flotante y un panel desplegable encima.
// Un solo panel abierto por vez; el centro de la pantalla queda libre para la máquina.
//
//   Barra:  Piezas · Desarmar · Velocidad | Ver interior · Más
//   Piezas:   migas (Máquina › Conjunto › …), tira de tarjetas con miniatura real, acciones
//   Desarmar: Conjuntos / Este conjunto / Paso a paso, deslizador de separación, Desarmar ⇄ Armar
//   Velocidad: ⏸ ×0.25 ×0.5 ×1 ×2 ×4
//   Más:      Recorrido automático, Cinemática
//
// Estilos e íconos se inyectan desde acá (no pisan style.css ni index.html).

import { SPEEDS } from './museum.js';

const $ = (id) => document.getElementById(id);
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const ic = (id) => `<svg class="ic"><use href="#${id}"/></svg>`;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const speedLabel = (v) => (v === 0 ? 'Pausa' : `×${v}`);

const ICONS = {
  'i-mu-parts': '<path d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm11.5 0a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z"/>',
  'i-mu-apart': '<path d="M9 3h6v5H9zM3.5 10h5v4h-5zm12 0h5v4h-5zM9 16h6v5H9z"/><path d="M12 9.5v1.6M8.9 12h1.4m3.4 0h1.4M12 13v1.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/>',
  'i-mu-speed': '<path d="M12 4a9 9 0 0 0-9 9c0 2 .7 3.9 1.8 5.4l1.6-1.2A7 7 0 1 1 19 13a7 7 0 0 1-1.4 4.2l1.6 1.2A9 9 0 0 0 12 4zm4.2 4.1l-5.4 4.1a1.8 1.8 0 1 0 2.4 2.4z"/>',
  'i-mu-more': '<circle cx="5" cy="12" r="2.3"/><circle cx="12" cy="12" r="2.3"/><circle cx="19" cy="12" r="2.3"/>',
  'i-mu-home': '<path d="M4 4h6v2.2H6.2V10H4zm10 0h6v6h-2.2V6.2H14zM4 14h2.2v3.8H10V20H4zm13.8 0H20v6h-6v-2.2h3.8z"/><circle cx="12" cy="12" r="2.6"/>',
  'i-mu-iso': '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zm0 2.1a7.4 7.4 0 1 1 0 14.8 7.4 7.4 0 0 1 0-14.8z" opacity=".45"/>',
  'i-mu-tour': '<path d="M12 3C8.1 3 5 6.1 5 10c0 5.2 7 11 7 11s7-5.8 7-11c0-3.9-3.1-7-7-7zm0 9.6a2.6 2.6 0 1 1 0-5.2 2.6 2.6 0 0 1 0 5.2z"/>',
  'i-mu-prev': '<path d="M14.8 4.6l2.1 2.1L11.6 12l5.3 5.3-2.1 2.1L7.4 12z"/>',
  'i-mu-open': '<path d="M3 6h7l2 2h9v11H3z"/>',
  'i-mu-pause': '<path d="M6 4h4.2v16H6zm7.8 0H18v16h-4.2z"/>',
  'i-mu-ctrl': '<path d="M5 3h2v6.2a2.6 2.6 0 0 1 0 5V21H5v-6.8a2.6 2.6 0 0 1 0-5zm6 0h2v2.8a2.6 2.6 0 0 1 0 5V21h-2V10.8a2.6 2.6 0 0 1 0-5zm6 0h2v10.2a2.6 2.6 0 0 1 0 5V21h-2v-2.8a2.6 2.6 0 0 1 0-5z"/>',
};

const CSS = `
#explore .mu-dock { align-self: center; display: flex; flex-direction: column; align-items: center; gap: 10px; width: 100%; pointer-events: none; }
#explore .mu-dock > * { pointer-events: auto; }
#explore .ex-bar.mu { gap: 2px; padding: 5px; flex-wrap: nowrap; max-width: 100%; }
#explore .ex-bar.mu .ex-btn { flex-direction: column; gap: 3px; padding: 6px 9px 5px; min-height: 52px; min-width: 58px; font-size: 12.5px; line-height: 1; border-radius: 15px; white-space: nowrap; }
#explore .ex-bar.mu .ex-btn .ic { width: 22px; height: 22px; }
#explore .ex-bar.mu .ex-btn.open:not(.sel) { background: var(--ui-soft); color: var(--ui-violet-d); }
#explore .ex-bar.mu .mu-spd b { font-variant-numeric: tabular-nums; }
#explore .mu-sheet { width: min(560px, 100%); background: rgba(255, 255, 255, .97); color: var(--ui-ink); border-radius: 22px; padding: 10px; box-shadow: 0 5px 0 rgba(36, 19, 95, .16), 0 12px 24px rgba(20, 8, 70, .18);
  transform-origin: 50% 100%; animation: mu-in .2s ease-out; touch-action: pan-x; cursor: default; }
#explore .mu-sheet[hidden] { display: none; }
@keyframes mu-in { from { opacity: 0; transform: translateY(10px) scale(.98); } to { opacity: 1; transform: none; } }
.mu-head { display: flex; align-items: center; gap: 6px; min-height: 30px; margin: 0 2px 8px; }
.mu-head .mu-t { font-weight: 700; font-size: 15px; flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mu-crumbs { display: flex; align-items: center; gap: 2px; flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: none; }
.mu-crumbs::-webkit-scrollbar { display: none; }
.mu-crumb { flex: none; border: 0; background: none; font: 700 13.5px var(--font); color: var(--ui-violet-d); padding: 6px 8px; border-radius: 10px; cursor: pointer; max-width: 46vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mu-crumb:last-child { color: var(--ui-ink); background: var(--ui-soft); }
.mu-crumbs .sep { color: var(--ui-ink-soft); font-size: 13px; flex: none; }
.mu-strip { display: flex; gap: 8px; overflow-x: auto; padding: 2px 2px 6px; scroll-snap-type: x proximity; scrollbar-width: thin; -webkit-overflow-scrolling: touch; touch-action: pan-x; }
.mu-card { position: relative; flex: none; width: 88px; scroll-snap-align: start; border: 0; border-radius: 16px; background: var(--ui-soft); color: var(--ui-ink); padding: 6px 6px 7px; display: flex; flex-direction: column; align-items: center; gap: 3px; cursor: pointer; font: 600 12px/1.15 var(--font); transition: transform .09s, background .15s, box-shadow .15s; }
.mu-card:active { transform: translateY(2px); }
.mu-card.sel { background: #fff; box-shadow: inset 0 0 0 3px var(--ui-violet); }
.mu-card .mu-th { width: 72px; height: 72px; border-radius: 12px; background: radial-gradient(circle at 50% 40%, #fff 0%, #E9E3FF 80%); display: grid; place-items: center; overflow: hidden; }
.mu-card .mu-th canvas { width: 72px; height: 72px; display: block; }
.mu-card .mu-nm { width: 100%; text-align: center; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 2.3em; }
.mu-card .mu-ct { font-size: 11px; color: var(--ui-ink-soft); font-weight: 600; }
.mu-card .mu-tag { position: absolute; top: 4px; left: 4px; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 8px; background: var(--ui-violet); color: #fff; font: 700 11.5px/20px var(--font); }
.mu-card .mu-x { position: absolute; top: 4px; right: 4px; height: 20px; padding: 0 6px; border-radius: 8px; background: var(--ui-yellow); color: var(--ui-ink); font: 700 11.5px/20px var(--font); }
.mu-card .mu-in { position: absolute; right: 4px; top: 56px; width: 22px; height: 22px; border-radius: 8px; background: #fff; display: grid; place-items: center; box-shadow: 0 2px 0 rgba(36,19,95,.14); }
.mu-card .mu-in .ic { width: 16px; height: 16px; fill: var(--ui-violet); }
.mu-acts { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
.mu-act { flex: 1 1 0; min-width: 0; border: 0; border-radius: 14px; background: var(--ui-soft); color: var(--ui-violet-d); font: 700 13.5px var(--font); padding: 9px 10px; min-height: 42px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; cursor: pointer; white-space: nowrap; transition: transform .09s; }
.mu-act .ic { width: 18px; height: 18px; fill: currentColor; }
.mu-act:active { transform: translateY(2px); }
.mu-act.on, .mu-act.primary { background: var(--ui-violet); color: #fff; box-shadow: 0 3px 0 var(--ui-violet-d); }
.mu-act:disabled { opacity: .45; cursor: default; }
.mu-hint { font-size: 12.5px; color: var(--ui-ink-soft); text-align: center; padding: 4px 6px 2px; }
.mu-seg { display: flex; gap: 4px; padding: 4px; border-radius: 16px; background: var(--ui-soft); margin-bottom: 10px; }
.mu-seg button { flex: 1; border: 0; background: none; border-radius: 12px; padding: 8px 4px; min-height: 38px; font: 700 13px var(--font); color: var(--ui-ink-soft); cursor: pointer; white-space: nowrap; }
.mu-seg button.on { background: #fff; color: var(--ui-violet-d); box-shadow: 0 2px 0 rgba(36, 19, 95, .14); }
.mu-row { display: flex; align-items: center; gap: 10px; }
.mu-range { flex: 1; min-width: 0; -webkit-appearance: none; appearance: none; height: 34px; background: none; touch-action: pan-x; cursor: pointer; }
.mu-range::-webkit-slider-runnable-track { height: 10px; border-radius: 6px; background: linear-gradient(90deg, var(--ui-violet) var(--p, 0%), #E3DCFB var(--p, 0%)); }
.mu-range::-moz-range-track { height: 10px; border-radius: 6px; background: linear-gradient(90deg, var(--ui-violet) var(--p, 0%), #E3DCFB var(--p, 0%)); }
.mu-range::-webkit-slider-thumb { -webkit-appearance: none; width: 28px; height: 28px; margin-top: -9px; border-radius: 50%; background: #fff; border: 3px solid var(--ui-violet); box-shadow: 0 2px 0 var(--ui-violet-d); }
.mu-range::-moz-range-thumb { width: 22px; height: 22px; border-radius: 50%; background: #fff; border: 3px solid var(--ui-violet); }
.mu-row .mu-act { flex: none; min-width: 112px; }
.mu-lbl { display: flex; justify-content: space-between; font-size: 12px; color: var(--ui-ink-soft); margin: 0 4px 2px; }
.mu-steps { display: flex; align-items: center; gap: 8px; }
.mu-steps .mu-nav { flex: none; width: 46px; height: 46px; border: 0; border-radius: 14px; background: var(--ui-soft); display: grid; place-items: center; cursor: pointer; }
.mu-steps .mu-nav .ic { fill: var(--ui-violet-d); }
.mu-steps .mu-nav.on { background: var(--ui-violet); }
.mu-steps .mu-nav.on .ic { fill: #fff; }
.mu-steps .mu-nav:disabled { opacity: .4; }
.mu-stepinfo { flex: 1; min-width: 0; text-align: center; }
.mu-stepinfo b { display: block; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mu-stepinfo span { display: block; font-size: 12px; color: var(--ui-ink-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mu-bar { height: 6px; border-radius: 4px; background: #E3DCFB; margin: 8px 4px 0; overflow: hidden; }
.mu-bar i { display: block; height: 100%; background: var(--ui-violet); border-radius: 4px; transition: width .25s; }
.mu-speeds { display: flex; gap: 5px; }
.mu-speeds button { flex: 1; min-width: 0; border: 0; border-radius: 14px; background: var(--ui-soft); color: var(--ui-ink); font: 700 14px var(--font); min-height: 46px; cursor: pointer; display: grid; place-items: center; font-variant-numeric: tabular-nums; }
.mu-speeds button .ic { width: 20px; height: 20px; fill: currentColor; }
.mu-speeds button.on { background: var(--ui-violet); color: #fff; box-shadow: 0 3px 0 var(--ui-violet-d); }
.mu-list { display: flex; flex-direction: column; gap: 6px; }
.mu-list .mu-act, .mu-list .ex-btn { justify-content: flex-start; min-height: 48px; padding: 8px 14px; font-size: 15px; flex: none; width: 100%; }
.mu-list .mu-act .mu-s { margin-left: auto; font-size: 12px; font-weight: 600; color: var(--ui-ink-soft); }
.mu-list .ex-btn { background: var(--ui-soft); color: var(--ui-violet-d); border-radius: 14px; }
.mu-list .ex-btn .ic { fill: currentColor; }
#explore .mu-cap { position: absolute; left: 0; right: 0; margin: 0 auto; width: max-content; top: calc(var(--safe-top) + 72px); max-width: calc(100% - 32px); display: flex; align-items: center; gap: 8px; padding: 6px 8px 6px 14px; min-height: 36px; border-radius: 999px; background: var(--ui-glass); color: #fff; font: 700 14px var(--font); pointer-events: auto; box-shadow: 0 3px 0 rgba(20, 8, 70, .18); transition: opacity .25s; }
#explore .mu-cap[hidden] { display: none; }
#explore .mu-cap .t { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
#explore .mu-cap .s { font-weight: 500; opacity: .8; font-size: 12.5px; white-space: nowrap; }
#explore .mu-cap button { flex: none; border: 0; border-radius: 999px; background: rgba(255,255,255,.95); color: var(--ui-violet-d); font: 700 12.5px var(--font); padding: 6px 10px; cursor: pointer; }
#explore .mu-cap.big { flex-direction: column; gap: 0; padding: 8px 18px; border-radius: 18px; }
#explore .mu-cap.big .t { font-size: 18px; }
#explore .lv-side .iconbtn { width: 46px; height: 46px; }
#explore .lv-side .iconbtn[hidden] { display: none; }
@media (max-width: 380px) {
  #explore .ex-bar.mu .ex-btn { min-width: 52px; padding: 6px 6px 5px; font-size: 11.5px; }
  .mu-card { width: 80px; } .mu-card .mu-th, .mu-card .mu-th canvas { width: 64px; height: 64px; } .mu-card .mu-in { top: 48px; }
}
@media (orientation: landscape) and (max-height: 560px) {
  #explore .mu-sheet { position: fixed; right: var(--ui-gutter-r); top: calc(var(--safe-top) + 72px); max-height: calc(100% - var(--safe-top) - 156px); width: min(330px, 42vw); overflow-y: auto; touch-action: pan-y; animation-name: mu-side; }
  #explore .mu-sheet .mu-strip { flex-wrap: wrap; overflow: visible; touch-action: pan-y; }
  #explore .mu-sheet .mu-row { flex-wrap: wrap; } #explore .mu-sheet .mu-row .mu-act { flex: 1; }
  #explore .mu-sheet .mu-speeds { flex-wrap: wrap; } #explore .mu-sheet .mu-speeds button { flex: 1 0 28%; }
  #explore .mu-sheet .mu-seg button { font-size: 12px; }
}
#explore .ex-bar.mu .ex-btn[hidden] { display: none; }
#explore .mu-sheet.ctrl { max-height: min(48vh, 430px); overflow-y: auto; touch-action: pan-y; }
.mu-jt { display: flex; justify-content: space-between; align-items: baseline; font: 700 13px var(--font); margin: 2px 4px -4px; }
.mu-jt b { font-variant-numeric: tabular-nums; color: var(--ui-violet-d); font-size: 13px; }
.mu-jrow .mu-range { width: 100%; height: 32px; }
.mu-jacts { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 6px; }
.mu-jacts .mu-act { flex: 0 0 auto; padding-left: 10px; padding-right: 10px; }
.mu-jhead { flex-basis: 100%; font-size: 11px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; opacity: .6; margin: 6px 0 0; }
@keyframes mu-side { from { opacity: 0; transform: translateX(12px); } to { opacity: 1; transform: none; } }
@media (max-height: 520px) {
  #explore .mu-dock { gap: 6px; }
  .mu-card { width: 74px; padding: 4px; } .mu-card .mu-th, .mu-card .mu-th canvas { width: 54px; height: 54px; } .mu-card .mu-in { top: 36px; }
  .mu-card .mu-nm { min-height: 0; -webkit-line-clamp: 1; }
  #explore .mu-sheet { padding: 8px; } .mu-head { margin-bottom: 4px; } .mu-seg { margin-bottom: 6px; }
  #explore .ex-bar.mu .ex-btn { min-height: 46px; }
  #explore .mu-cap { top: calc(var(--safe-top) + 62px); }
}
`;

export class MuseumUI {
  constructor(game) {
    this.game = game;
    this.mu = null;
    this.panel = null;
    this.mounted = false;
  }

  mount() {
    if (this.mounted) return;
    const root = $('explore');
    const bar = root && root.querySelector('.ex-bar');
    if (!bar) return;
    this.mounted = true;
    const st = h('style');
    st.id = 'mu-style';
    st.textContent = CSS;
    document.head.appendChild(st);
    const sprite = document.querySelector('svg symbol')?.parentNode;
    if (sprite) for (const [id, body] of Object.entries(ICONS)) {
      if (document.getElementById(id)) continue;
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'symbol');
      s.id = id; s.setAttribute('viewBox', '0 0 24 24'); s.innerHTML = body;
      sprite.appendChild(s);
    }
    // dock: el panel desplegable encima de la barra flotante existente
    const dock = h('div', 'mu-dock');
    bar.parentNode.insertBefore(dock, bar);
    this.sheet = h('div', 'mu-sheet');
    this.sheet.hidden = true;
    dock.append(this.sheet, bar);
    bar.classList.add('mu');
    const xray = $('ex-xray');
    const sep = bar.querySelector('.ex-sep');
    const mk = (id, icon, label, panel) => {
      const b = h('button', 'ex-btn', `${ic(icon)}<span>${label}</span>`);
      b.id = id;
      b.type = 'button';
      b.addEventListener('click', (e) => { e.stopPropagation(); this.toggle(panel); });
      return b;
    };
    this.bParts = mk('mu-b-parts', 'i-mu-parts', 'Piezas', 'parts');
    this.bApart = mk('mu-b-apart', 'i-mu-apart', 'Desarmar', 'apart');
    this.bSpeed = mk('mu-b-speed', 'i-mu-speed', '<b>×1</b>', 'speed');
    this.bSpeed.classList.add('mu-spd');
    this.bMore = mk('mu-b-more', 'i-mu-more', 'Más', 'more');
    this.bCtrl = mk('mu-b-ctrl', 'i-mu-ctrl', 'Mover', 'ctrl');
    this.bCtrl.hidden = true;
    bar.insertBefore(this.bParts, bar.firstChild);
    bar.insertBefore(this.bApart, xray);
    bar.insertBefore(this.bSpeed, xray);
    if (sep) bar.insertBefore(sep, xray);
    bar.insertBefore(this.bCtrl, xray);
    bar.appendChild(this.bMore);
    // la cinemática pasa al panel Más (mismo botón, mismo comportamiento)
    this.replay = $('ex-replay');
    if (this.replay) this.replay.remove();
    // botón restaurar vista (arriba a la derecha) y leyenda contextual (debajo del título)
    const side = root.querySelector('.ex-top .lv-side');
    this.bHome = h('button', 'iconbtn', ic('i-mu-home'));
    this.bHome.id = 'mu-restore';
    this.bHome.type = 'button';
    this.bHome.title = 'Ver la máquina completa';
    this.bHome.setAttribute('aria-label', 'Ver la máquina completa');
    this.bHome.hidden = true;
    this.bHome.addEventListener('click', (e) => { e.stopPropagation(); if (this.mu) this.mu.restore(); });
    if (side) side.appendChild(this.bHome);
    this.cap = h('div', 'mu-cap');
    this.cap.hidden = true;
    root.appendChild(this.cap);
    // los toques dentro del panel no giran la cámara
    for (const el of [this.sheet, this.cap]) for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  }

  attach(mu) {
    this.mount();
    if (!this.mounted) return;
    this.detach();
    this.mu = mu;
    this.panel = null;
    this.sheet.hidden = true;
    this.bCtrl.hidden = !mu.def.controls;
    this.off = mu.on((m, kind, node) => (kind === 'thumb' ? this.onThumb(node) : this.refresh()));
    // zona libre para el encuadre: entre la barra de arriba (y la leyenda) y el panel de abajo
    mu.measure = () => {
      const H = window.innerHeight || 1;
      const top = document.querySelector('#explore .ex-top');
      let t = top ? top.getBoundingClientRect().bottom : 0;
      if (!this.cap.hidden) t = Math.max(t, this.cap.getBoundingClientRect().bottom);
      const W = window.innerWidth || 1;
      const barTop = this.sheet.parentNode.querySelector('.ex-bar').getBoundingClientRect().top;
      let dockTop = barTop, right = 0;
      if (!this.sheet.hidden) {
        const r = this.sheet.getBoundingClientRect();
        if (r.left > W * 0.4) right = (W - r.left + 8) / W; // panel al costado (horizontal)
        else dockTop = r.top;
      }
      return { top: Math.min(0.4, (t + 8) / H), bottom: Math.min(0.6, (H - dockTop + 8) / H), right: Math.min(0.5, right) };
    };
    const hint = document.querySelector('#explore .ex-hint');
    if (hint) hint.textContent = 'Arrastrá para girar · pellizcá para zoom · dos dedos para mover · tocá una pieza';
    this.refresh();
  }

  detach() {
    if (this._ctrlRaf) { cancelAnimationFrame(this._ctrlRaf); this._ctrlRaf = 0; }
    if (this.off) this.off();
    this.off = null;
    this.mu = null;
    if (this.mounted) { this.sheet.hidden = true; this.cap.hidden = true; this.bHome.hidden = true; }
    this.panel = null;
    this._key = null;
  }

  toggle(panel) {
    if (!this.mu) return;
    this.game.audio.ui();
    this.panel = this.panel === panel ? null : panel;
    if (this.panel === 'apart' && this.mu.mode === 'none') this.mu.setMode(this.mu.sel && this.mu.sel.type === 'group' ? 'asm' : 'groups');
    this._key = null;
    this.refresh();
  }

  /** Toque sin arrastre sobre la máquina. */
  tap(x, y) {
    if (!this.mu) return;
    if (this.mu.pickAt(x, y)) this.game.audio.ui();
  }

  onThumb(node) {
    for (const c of this.sheet.querySelectorAll('.mu-card')) if (c._node === node) this._paintThumb(c, node);
  }

  _paintThumb(card, node) {
    const box = card.querySelector('.mu-th');
    const src = this.mu.thumb(node);
    if (!node._thumbReady) return;
    let cv = box.querySelector('canvas');
    if (!cv) { cv = document.createElement('canvas'); cv.width = cv.height = 128; box.innerHTML = ''; box.appendChild(cv); }
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 128, 128);
    c.drawImage(src, 0, 0);
  }

  // ------------------------------------------------------------ dibujo
  refresh() {
    const mu = this.mu;
    if (!mu) return;
    // botones de la barra
    for (const [b, p] of [[this.bParts, 'parts'], [this.bApart, 'apart'], [this.bSpeed, 'speed'], [this.bMore, 'more'], [this.bCtrl, 'ctrl']]) b.classList.toggle('open', this.panel === p);
    this.sheet.classList.toggle('ctrl', this.panel === 'ctrl');
    this.bApart.classList.toggle('sel', mu.mode !== 'none' && (mu.amount > 0 || mu.mode === 'steps'));
    this.bSpeed.querySelector('b').textContent = mu.steps ? 'Pausa' : speedLabel(mu.speed);
    this.bSpeed.classList.toggle('sel', mu.speed !== 1 && !mu.steps);
    this.bMore.classList.toggle('sel', !!mu.tour);
    this.bHome.hidden = !mu.modified;
    this._caption();
    // panel
    if (!this.panel) { this.sheet.hidden = true; this._key = null; return; }
    this.sheet.hidden = false;
    const key = this._panelKey();
    if (key !== this._key) {
      this._key = key;
      this.sheet.innerHTML = '';
      this.sheet.scrollTop = 0;
      this[`_build_${this.panel}`]();
    }
    this[`_upd_${this.panel}`]?.();
  }

  _panelKey() {
    const mu = this.mu;
    if (this.panel === 'parts') return `parts|${mu.path.length}|${mu.path.map((n) => n.name).join('/')}`;
    if (this.panel === 'apart') return `apart|${mu.mode}`;
    return this.panel;
  }

  _caption() {
    const mu = this.mu;
    const cap = this.cap;
    const tour = mu.tourInfo;
    let html = '';
    let big = false;
    if (tour) {
      big = true;
      html = `<span class="t">${esc(tour.title)}</span>${tour.sub ? `<span class="s">${esc(tour.sub)}</span>` : ''}`;
    } else if (mu.sel && mu.mode !== 'steps') {
      const n = mu.sel;
      const extra = n.type === 'piece' ? (n.count > 1 ? `×${n.count}` : '') : `${n.nPieces} piezas`;
      html = `<span class="t">${esc(n.name)}</span>${extra ? `<span class="s">${esc(extra)}</span>` : ''}<button type="button" data-a="iso">${mu.iso ? 'Ver todo' : 'Aislar'}</button>`;
    }
    cap.hidden = !html;
    if (html) document.getElementById('explore')?.classList.add('hint-off');
    cap.classList.toggle('big', big);
    if (cap._html !== html) {
      cap._html = html;
      cap.innerHTML = html;
      const b = cap.querySelector('[data-a="iso"]');
      if (b) b.addEventListener('click', (e) => { e.stopPropagation(); this.game.audio.ui(); mu.isolate(mu.sel); });
    }
  }

  // ------------------------------------------------------------ Piezas
  _build_parts() {
    const mu = this.mu;
    const head = h('div', 'mu-head');
    const cr = h('div', 'mu-crumbs');
    const crumb = (label, i) => {
      const b = h('button', 'mu-crumb', esc(label));
      b.type = 'button';
      b.addEventListener('click', () => { this.game.audio.ui(); mu.upTo(i); });
      return b;
    };
    cr.appendChild(crumb('Máquina', -1));
    mu.path.forEach((n, i) => { cr.appendChild(h('span', 'sep', '›')); cr.appendChild(crumb(n.name, i)); });
    head.appendChild(cr);
    this.sheet.appendChild(head);
    const strip = h('div', 'mu-strip');
    const list = mu.path.length ? mu.path[mu.path.length - 1].children : mu.tree.children;
    for (const n of list) {
      const card = h('button', 'mu-card');
      card.type = 'button';
      card._node = n;
      const group = n.type === 'group';
      const count = group ? `${n.nPieces} ${n.nPieces === 1 ? 'pieza' : 'piezas'}` : '';
      card.innerHTML = `<span class="mu-th"></span>${n.tag && !mu.path.length ? `<span class="mu-tag">${esc(n.tag)}</span>` : ''}${(n.count || 1) > 1 ? `<span class="mu-x">×${n.count}</span>` : ''}${group ? `<span class="mu-in">${ic('i-mu-open')}</span>` : ''}<span class="mu-nm">${esc(n.name)}</span>${count ? `<span class="mu-ct">${count}</span>` : ''}`;
      card.addEventListener('click', () => {
        this.game.audio.ui();
        if (mu.sel === n && group) mu.openGroup(n);
        else mu.select(n);
      });
      strip.appendChild(card);
      this._paintThumb(card, n);
    }
    this.sheet.appendChild(strip);
    this.acts = h('div', 'mu-acts');
    this.sheet.appendChild(this.acts);
  }

  _upd_parts() {
    const mu = this.mu;
    let first = null;
    for (const c of this.sheet.querySelectorAll('.mu-card')) {
      const on = c._node === mu.sel || (mu.iso && c._node === mu.iso);
      c.classList.toggle('sel', on);
      if (on && !first) first = c;
    }
    if (first && this._scrolled !== mu.sel) { this._scrolled = mu.sel; first.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }
    const n = mu.sel;
    const key = `${n ? n.name : ''}|${!!mu.iso}|${mu.mode}|${mu.path.length}`;
    if (this.acts._key === key) return;
    this.acts._key = key;
    this.acts.innerHTML = '';
    if (!n) {
      this.acts.appendChild(h('div', 'mu-hint', mu.path.length ? 'Tocá una pieza para verla de cerca' : 'Tocá un conjunto para explorarlo, o una pieza de la máquina'));
      return;
    }
    const act = (icon, label, fn, cls = '') => {
      const b = h('button', `mu-act ${cls}`, `${ic(icon)}<span>${label}</span>`);
      b.type = 'button';
      b.addEventListener('click', (e) => { e.stopPropagation(); this.game.audio.ui(); fn(); });
      this.acts.appendChild(b);
    };
    if (n.type === 'group' && mu.path[mu.path.length - 1] !== n) act('i-mu-open', 'Ver piezas', () => mu.openGroup(n), 'primary');
    act('i-mu-iso', mu.iso ? 'Ver todo' : 'Aislar', () => mu.isolate(n), mu.iso ? 'on' : '');
    if (n.type === 'group' && n.nPieces > 1) act('i-mu-apart', 'Desarmar', () => { mu.setMode('asm', n); mu.setAmount(1); this.panel = 'apart'; this._key = null; this.refresh(); });
  }

  // ------------------------------------------------------------ Desarmar
  _build_apart() {
    const mu = this.mu;
    const seg = h('div', 'mu-seg');
    const modes = mu.single ? [['asm', 'Toda la pieza'], ['steps', 'Paso a paso']] : [['groups', 'Conjuntos'], ['asm', 'Un conjunto'], ['steps', 'Paso a paso']];
    for (const [m, label] of modes) {
      const b = h('button', mu.mode === m ? 'on' : '', label);
      b.type = 'button';
      b.addEventListener('click', () => {
        this.game.audio.ui();
        const keep = mu.amount;
        mu.setMode(m);
        if (m !== 'steps' && keep > 0) mu.setAmount(keep);
      });
      seg.appendChild(b);
    }
    this.sheet.appendChild(seg);
    if (mu.mode === 'steps') {
      const row = h('div', 'mu-steps');
      const nav = (icon, fn, cls = '') => { const b = h('button', `mu-nav ${cls}`, ic(icon)); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); this.game.audio.ui(); fn(); }); return b; };
      this.sPrev = nav('i-mu-prev', () => mu.stepGo(-1));
      this.sNext = nav('i-next', () => mu.stepGo(1));
      this.sPlay = nav('i-play', () => mu.stepAuto());
      this.sInfo = h('div', 'mu-stepinfo', '<b></b><span></span>');
      row.append(this.sPrev, this.sInfo, this.sNext, this.sPlay);
      this.sheet.appendChild(row);
      this.sBar = h('div', 'mu-bar', '<i></i>');
      this.sheet.appendChild(this.sBar);
      return;
    }
    this.aName = h('div', 'mu-lbl', '<span></span><span>Separación</span>');
    this.sheet.appendChild(this.aName);
    const row = h('div', 'mu-row');
    this.range = h('input', 'mu-range');
    this.range.type = 'range';
    this.range.min = 0; this.range.max = 100; this.range.step = 1;
    this.range.addEventListener('input', () => { mu.setAmount(this.range.value / 100, true); this.range.style.setProperty('--p', `${this.range.value}%`); });
    this.go = h('button', 'mu-act primary', '');
    this.go.type = 'button';
    this.go.addEventListener('click', (e) => { e.stopPropagation(); this.game.audio.ui(); mu.toggleApart(); });
    row.append(this.range, this.go);
    this.sheet.appendChild(row);
  }

  _upd_apart() {
    const mu = this.mu;
    if (mu.mode === 'steps') {
      const s = mu.stepInfo;
      if (!s) return;
      this.sInfo.querySelector('b').textContent = s.join ? `Unión: ${s.label}` : s.label;
      this.sInfo.querySelector('span').textContent = `Paso ${s.n} de ${s.total}${s.stage ? ` · ${s.stage}` : ''}`;
      this.sPrev.disabled = s.n <= 1;
      this.sNext.disabled = s.n >= s.total;
      this.sPlay.classList.toggle('on', s.auto);
      this.sPlay.innerHTML = ic(s.auto ? 'i-mu-pause' : 'i-play');
      this.sBar.firstChild.style.width = `${(100 * s.n) / s.total}%`;
      return;
    }
    const a = mu.amount;
    if (document.activeElement !== this.range) { this.range.value = Math.round(a * 100); this.range.style.setProperty('--p', `${Math.round(a * 100)}%`); }
    const apart = a > 0.5;
    this.go.innerHTML = `${ic('i-mu-apart')}<span>${apart ? 'Armar' : 'Desarmar'}</span>`;
    const label = mu.mode === 'asm' ? (mu.asmNode ? mu.asmNode.name : 'Elegí un conjunto en Piezas') : 'Toda la máquina, por conjuntos';
    this.aName.firstChild.textContent = label;
    this.range.disabled = this.go.disabled = mu.mode === 'asm' && !mu.asmNode;
  }

  // ------------------------------------------------------------ Velocidad
  _build_speed() {
    const mu = this.mu;
    const row = h('div', 'mu-speeds');
    this.spBtns = SPEEDS.map((v) => {
      const b = h('button', '', v === 0 ? ic('i-mu-pause') : `×${v}`);
      b.type = 'button';
      b.setAttribute('aria-label', speedLabel(v));
      b.addEventListener('click', (e) => { e.stopPropagation(); this.game.audio.ui(); if (mu.steps) mu.setMode('none'); mu.setSpeed(v); });
      b._v = v;
      row.appendChild(b);
      return b;
    });
    this.sheet.appendChild(row);
    this.spHint = h('div', 'mu-hint', '');
    this.sheet.appendChild(this.spHint);
  }

  _upd_speed() {
    const mu = this.mu;
    for (const b of this.spBtns) b.classList.toggle('on', !mu.steps && b._v === mu.speed);
    this.spHint.textContent = mu.steps ? 'En el paso a paso el mecanismo espera quieto' : mu.speed === 0 ? 'Mecanismo en pausa: girala y miralo congelado' : 'Toda la máquina gira sincronizada';
  }

  // ------------------------------------------------------------ Mover (articulaciones del nivel: def.controls)
  _build_ctrl() {
    const mu = this.mu;
    const C = mu.def.controls;
    const L = mu.L;
    const head = h('div', 'mu-head', `<span class="mu-t">${esc(C.title || 'Mover')}</span>`);
    this.sheet.appendChild(head);
    const acts = h('div', 'mu-jacts');
    this.cActs = (C.actions || []).map((a) => {
      if (a.head) { acts.appendChild(h('div', 'mu-jhead', esc(a.label))); return null; }
      const b = h('button', 'mu-act', esc(a.label));
      b.type = 'button';
      b.addEventListener('click', (e) => { e.stopPropagation(); this.game.audio.ui(); a.fn(L); this._upd_ctrl(); });
      b._a = a;
      acts.appendChild(b);
      return b;
    }).filter(Boolean);
    this.sheet.appendChild(acts);
    this.cRows = C.items.map((it, i) => {
      const row = h('div', 'mu-jrow');
      const t = h('div', 'mu-jt', `<span>${esc(it.label)}</span><b></b>`);
      const r = h('input', 'mu-range');
      r.type = 'range'; r.min = it.min; r.max = it.max; r.step = 1;
      r.addEventListener('input', () => { C.set(L, i, Number(r.value)); this._paintRow(row, Number(r.value)); this._upd_ctrl(); });
      row.append(t, r);
      row._r = r; row._it = it;
      this.sheet.appendChild(row);
      return row;
    });
    if (C.hint) this.sheet.appendChild(h('div', 'mu-hint', esc(C.hint)));
    // los deslizadores siguen al robot mientras se mueve solo
    const loop = () => {
      if (this.panel !== 'ctrl' || !this.mu) { this._ctrlRaf = 0; return; }
      this.cRows.forEach((row, i) => { if (document.activeElement !== row._r) { const v = C.get(L, i); row._r.value = v; this._paintRow(row, v); } });
      this._ctrlRaf = requestAnimationFrame(loop);
    };
    if (this._ctrlRaf) cancelAnimationFrame(this._ctrlRaf);
    this._ctrlRaf = requestAnimationFrame(loop);
  }

  _paintRow(row, v) {
    const it = row._it;
    const k = ((v - it.min) / (it.max - it.min)) * 100;
    row._r.style.setProperty('--p', `${k}%`);
    row.querySelector('b').textContent = `${Math.round(v)}${it.unit || ''}`;
  }

  _upd_ctrl() {
    const L = this.mu?.L;
    for (const b of this.cActs || []) b.classList.toggle('on', !!b._a.on?.(L));
  }

  // ------------------------------------------------------------ Más
  _build_more() {
    const mu = this.mu;
    const list = h('div', 'mu-list');
    this.bTour = h('button', 'mu-act', '');
    this.bTour.type = 'button';
    this.bTour.addEventListener('click', (e) => { e.stopPropagation(); this.game.audio.ui(); if (mu.tour) mu.stopTour(); else { mu.startTour(); this.panel = null; this._key = null; this.refresh(); } });
    list.appendChild(this.bTour);
    if (this.replay) list.appendChild(this.replay);
    this.sheet.appendChild(list);
  }

  _upd_more() {
    const on = !!this.mu.tour;
    this.bTour.classList.toggle('on', on);
    this.bTour.innerHTML = `${ic('i-mu-tour')}<span>${on ? 'Detener recorrido' : 'Recorrido automático'}</span><span class="mu-s">${on ? '' : 'visita cada conjunto'}</span>`;
  }
}
