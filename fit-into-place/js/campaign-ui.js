// Pantallas de la CAMPAÑA: talleres → proyectos. Usa la sección #levels del juego (encabezado con
// volver, título y contador; lista #lv-list) y las tarjetas .lv-card de style.css; lo propio se
// inyecta desde acá (no pisa style.css ni index.html). Sin estrellas: completar es el objetivo.

import { WORKSHOPS, workshopOpen, projectSlots, workshopProgress, locate } from './campaign.js';
import { levelTotal } from './level.js';
import { thumbFor, has3DThumb } from './thumbs.js';

const $ = (id) => document.getElementById(id);
const asset = (path) => (globalThis.__SNAP_IMG && globalThis.__SNAP_IMG[path]) || path;
const svg = (id, cls = 'ic') => `<svg class="${cls}"><use href="#i-${id}"/></svg>`;
const ICONS = {
  plug: '<path d="M8 2.5h2v4h4v-4h2v4h1.5a1 1 0 0 1 1 1V11a6 6 0 0 1-5 5.9V21.5h-3v-4.6A6 6 0 0 1 5.5 11V7.5a1 1 0 0 1 1-1H8z"/>',
  hammer: '<path d="M14.2 2.6l3.4 3.4-1.5 1.5 4.9 4.9-2.3 2.3-4.9-4.9-1.4 1.4-3.4-3.4zM9.4 10.6l2.3 2.3-7.4 7.4a1.6 1.6 0 0 1-2.3-2.3z"/>',
  lathe: '<path fill-rule="evenodd" d="M12 2.3l8.4 4.85v9.7L12 21.7l-8.4-4.85v-9.7zm0 6.1a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z"/>',
  chip: '<path fill-rule="evenodd" d="M8 2.5h2v2.3h4V2.5h2v2.3h3.2V8h2.3v2h-2.3v4h2.3v2h-2.3v3.2H16v2.3h-2v-2.3h-4v2.3H8v-2.3H4.8V16H2.5v-2h2.3v-4H2.5V8h2.3V4.8H8zM7 7v10h10V7zm3 3h4v4h-4z"/>',
  wrench: '<path d="M21.3 6.9a5.6 5.6 0 0 1-7.6 5.6l-7.5 7.6a2.2 2.2 0 0 1-3.1-3.1l7.6-7.5a5.6 5.6 0 0 1 5.6-7.6l-3.4 3.4 1 2.9 2.9 1z"/>',
  turbine: '<path d="M12 9.6a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8zM11 2.4c3.4-.3 5.3 2.2 4.4 5.6l-2.2-.1c-.4-1.9-1.2-3.4-2.2-5.5zm10.4 9c.6 3.3-1.8 5.4-5.2 4.8l.1-2.2c1.9-.5 3.3-1.4 5.1-2.6zM13.6 21.5c-3.3.6-5.4-1.8-4.7-5.2l2.2.1c.4 1.9 1.3 3.3 2.5 5.1zM2.6 13c-.6-3.3 1.8-5.4 5.2-4.8l-.1 2.2C5.8 10.9 4.4 11.8 2.6 13z"/>',
};
const icon = (k, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24">${ICONS[k] || ICONS.turbine}</svg>`;

const CSS = `
#levels .l-head .chip { flex: none; white-space: nowrap; }
#levels .l-head .panel-t { min-width: 0; white-space: nowrap; }
#lv-list.cp-ws { grid-template-columns: minmax(0, 1fr); grid-auto-rows: max-content; gap: 12px; }
.ws-body > * { flex-shrink: 0; }
@media (min-width: 720px) { #lv-list.cp-ws { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
#lv-list.cp-pj { max-width: 1180px; }
@media (min-width: 640px) { #lv-list.cp-pj { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (min-width: 880px) { #lv-list.cp-pj { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@media (min-width: 1100px) { #lv-list.cp-pj { grid-template-columns: repeat(5, minmax(0, 1fr)); } #levels .l-head.cp-wide { max-width: 1180px; } }
#lv-list.cp-in > * { animation: cp-in .42s cubic-bezier(.2, .9, .3, 1.15) both; animation-delay: calc(var(--i, 0) * 45ms); }
#lv-list.cp-back > * { animation: cp-back .34s cubic-bezier(.2, .9, .3, 1) both; animation-delay: calc(var(--i, 0) * 30ms); }
@keyframes cp-in { from { opacity: 0; transform: translateX(26px) scale(.96); } to { opacity: 1; transform: none; } }
@keyframes cp-back { from { opacity: 0; transform: translateX(-22px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { #lv-list.cp-in > *, #lv-list.cp-back > * { animation: none; } }
.ws-card { pointer-events: auto; position: relative; border: 0; text-align: left; font-family: var(--font); color: var(--ui-ink); cursor: pointer; background: #fff; border-radius: 24px; padding: 8px;
  display: flex; align-items: stretch; gap: 12px; min-height: 112px; box-shadow: 0 5px 0 rgba(36, 19, 95, .2), 0 12px 22px rgba(20, 8, 70, .18); transition: transform .09s, box-shadow .09s; }
.ws-card:active { transform: translateY(3px); box-shadow: 0 2px 0 rgba(36, 19, 95, .2); }
.ws-card.go { transform: scale(.97); transition: transform .12s; }
.ws-art { position: relative; flex: none; width: 104px; border-radius: 18px; overflow: hidden; display: grid; place-items: center; background: var(--ws-bg); }
.ws-art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.ws-art .big { width: 52px; height: 52px; fill: rgba(255, 255, 255, .92); filter: drop-shadow(0 3px 0 rgba(36, 19, 95, .18)); }
.ws-art .badge-ic { position: absolute; left: 6px; bottom: 6px; width: 28px; height: 28px; border-radius: 10px; display: grid; place-items: center; background: rgba(255, 255, 255, .92); box-shadow: 0 2px 0 rgba(36, 19, 95, .15); }
.ws-art .badge-ic .ic { width: 17px; height: 17px; fill: var(--ws-ink); }
.ws-body { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: 3px; padding: 2px 0; }
.ws-tag { font-weight: 700; font-size: 11px; letter-spacing: .12em; color: var(--ws-ink); text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ws-name { font-weight: 700; font-size: 20px; line-height: 1.1; overflow-wrap: anywhere; }
.ws-name.fit { overflow-wrap: normal; white-space: nowrap; }
.ws-blurb { font-size: 12.5px; font-weight: 500; color: var(--ui-ink-soft); line-height: 1.25; }
.ws-prog { display: flex; align-items: center; gap: 8px; margin-top: 5px; font-weight: 700; font-size: 12.5px; font-variant-numeric: tabular-nums; }
.ws-prog .bar { flex: 1; height: 8px; border-radius: 8px; background: rgba(36, 19, 95, .1); overflow: hidden; }
.ws-prog .bar i { display: block; height: 100%; border-radius: 8px; background: var(--ws-fill); min-width: 0; }
.ws-soon { display: inline-flex; align-self: flex-start; align-items: center; gap: 5px; margin-top: 5px; font-weight: 700; font-size: 11px; letter-spacing: .08em; padding: 4px 9px; border-radius: 9px; background: var(--ui-lock); color: #fff; }
.ws-soon .ic { width: 12px; height: 12px; fill: #fff; }
.ws-go { flex: none; align-self: center; width: 34px; height: 34px; border-radius: 12px; display: grid; place-items: center; background: var(--ui-yellow); box-shadow: 0 3px 0 var(--ui-yellow-d); margin-right: 4px; }
.ws-go .ic { width: 18px; height: 18px; fill: var(--ui-ink); }
.ws-card.locked { cursor: default; background: rgba(255, 255, 255, .6); box-shadow: none; }
.ws-card.locked:active { transform: none; }
.ws-card.locked .ws-art { filter: saturate(.35); opacity: .75; }
.ws-card.locked .ws-name, .ws-card.locked .ws-blurb { color: rgba(36, 19, 95, .5); }
.hue-wood { --ws-bg: radial-gradient(120% 90% at 30% 25%, #FFE2B8, #E9A35A); --ws-ink: #B4602A; --ws-fill: linear-gradient(90deg, #F2B26B, #D98B44); }
.hue-steel { --ws-bg: radial-gradient(120% 90% at 30% 25%, #EEF2FA, #9CA8C0); --ws-ink: #5D6A86; --ws-fill: #8A97B2; }
.hue-teal { --ws-bg: radial-gradient(120% 90% at 30% 25%, #C9F5EA, #17C3A5); --ws-ink: #0E8C77; --ws-fill: #17C3A5; }
.hue-orange { --ws-bg: radial-gradient(120% 90% at 30% 25%, #FFE0BF, #FF8A1F); --ws-ink: #C8640E; --ws-fill: #FF8A1F; }
.hue-red { --ws-bg: radial-gradient(120% 90% at 30% 25%, #FFD6D2, #E8483C); --ws-ink: #B8322A; --ws-fill: #E8483C; }
.hue-violet { --ws-bg: radial-gradient(120% 90% at 30% 25%, #E9E2FF, #8B6DFF); --ws-ink: #5B3FD6; --ws-fill: linear-gradient(90deg, #8B6DFF, #5B3FD6); }
.lv-card .thumb.cp-3d { background: radial-gradient(90% 80% at 50% 38%, #FFF8EE, #F4DDBE); }
.lv-card .thumb.cp-3d img { object-fit: contain; padding: 4%; }
.lv-card .thumb img.cp-fade { opacity: 0; transition: opacity .3s; }
.lv-card.soon .thumb .ph .ic { fill: rgba(36, 19, 95, .16); }
.lv-card .act.lock { background: var(--ui-lock); color: #fff; box-shadow: 0 3px 0 var(--ui-lock-d); }
`;

export class CampaignUI {
  /** handlers: { pick(def, resume), explore(def), confirm(opts) } */
  constructor(handlers) {
    this.h = handlers;
    this.ws = null; // taller abierto (null = lista de talleres)
    if (!$('cp-style')) {
      const st = document.createElement('style');
      st.id = 'cp-style';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
  }

  /** Abre la selección: la lista de talleres (o directo el taller de un proyecto). */
  open(progress, wsId = null) {
    const ws = wsId ? WORKSHOPS.find((w) => w.id === wsId) : null;
    if (ws) this.showProjects(ws, progress, 'cp-in');
    else this.showWorkshops(progress, 'cp-in');
    $('start').classList.remove('show');
    $('levels').classList.add('show');
  }

  /** Volver: del taller a la lista de talleres. false = ya estaba en la lista (salir al menú). */
  back(progress) {
    if (!this.ws) return false;
    this.showWorkshops(progress, 'cp-back');
    return true;
  }

  _head(title, count, wide) {
    const head = document.querySelector('#levels .l-head');
    const t = head.querySelector('.panel-t');
    t.textContent = title;
    head.classList.toggle('cp-wide', !!wide);
    $('l-stars').textContent = count;
    fitLine(t, 30, 14, () => { t.style.whiteSpace = ''; }, () => { t.style.whiteSpace = 'normal'; t.style.overflowWrap = 'anywhere'; }); // "WORKSHOPS", "ELECTRODOMÉSTICOS": en 360 px no entraban

  }

  _list(cls, anim) {
    const list = $('lv-list');
    list.innerHTML = '';
    list.className = `${cls} ${anim || ''}`;
    list.scrollTop = 0;
    return list;
  }

  showWorkshops(progress, anim) {
    this.ws = null;
    let built = 0, playable = 0;
    for (const w of WORKSHOPS) { const p = workshopProgress(w, progress); built += p.done; playable += p.playable; }
    this._head('TALLERES', `${built} / ${playable}`, false);
    const list = this._list('cp-ws', anim);
    WORKSHOPS.forEach((w, i) => {
      const open = workshopOpen(w, progress);
      const pr = workshopProgress(w, progress);
      const b = document.createElement(open ? 'button' : 'div');
      b.className = `ws-card hue-${w.hue}${open ? '' : ' locked'}`;
      b.style.setProperty('--i', i);
      const foot = w.soon
        ? `<span class="ws-soon">${svg('lock')}PRÓXIMAMENTE</span>`
        : open
          ? `<div class="ws-prog"><div class="bar"><i style="width:${Math.round((100 * pr.done) / Math.max(1, pr.total))}%"></i></div><span>${pr.done}/${pr.total}</span></div>`
          : `<span class="ws-soon">${svg('lock')}BLOQUEADO</span>`;
      b.innerHTML = `<div class="ws-art">${icon(w.icon, 'big')}</div>`
        + `<div class="ws-body"><div class="ws-tag">Taller ${w.order}${w.soon ? ' · en preparación' : ''}</div>`
        + `<div class="ws-name">${w.name}</div><div class="ws-blurb">${w.blurb}</div>${foot}</div>`
        + (open ? `<span class="ws-go">${svg('next')}</span>` : '');
      const art = b.querySelector('.ws-art');
      // la imagen del taller: el primer proyecto (modelo real) o su foto
      const cover = w.projects[0];
      if (cover && !w.soon) {
        const put = (url) => {
          if (!url) return;
          const img = new Image();
          img.alt = '';
          img.src = url;
          art.querySelector('.big')?.remove();
          art.appendChild(img);
          const bi = document.createElement('span');
          bi.className = 'badge-ic';
          bi.innerHTML = icon(w.icon);
          art.appendChild(bi);
        };
        if (has3DThumb(cover)) thumbFor(cover, put);
        else {
          const img = new Image();
          img.onload = () => put(img.src);
          img.src = asset(`img/levels/${cover.id}.webp`);
        }
      }
      if (open) {
        b.addEventListener('click', () => {
          b.classList.add('go');
          setTimeout(() => this.showProjects(w, progress, 'cp-in'), 110);
        });
      }
      list.appendChild(b);
    });
    fitWorkshopCards(list);
  }

  showProjects(ws, progress, anim) {
    this.ws = ws;
    const pr = workshopProgress(ws, progress);
    this._head(ws.name.toUpperCase(), `${pr.done} / ${pr.total}`, true);
    const list = this._list('cp-pj', anim);
    const slots = projectSlots(ws, progress);
    slots.forEach((sl, i) => {
      const { def, state } = sl;
      const b = document.createElement(def && state !== 'locked' ? 'button' : 'div');
      b.style.setProperty('--i', Math.min(i, 12));
      if (!def || state === 'locked') {
        const soon = !def;
        b.className = `lv-card locked${soon ? ' soon' : ''}`;
        b.innerHTML = `<div class="thumb"><div class="ph">${svg('lock')}</div><span class="badge" title="Proyecto ${sl.n}">${sl.n}</span></div>`
          + `<div class="name">${sl.name}</div><div class="meta">${soon ? 'Próximamente' : 'Completá el proyecto anterior'}</div>`
          + `<span class="act lock">${svg('lock')}${soon ? 'PRÓXIMAMENTE' : 'BLOQUEADO'}</span>`;
        list.appendChild(b);
        return;
      }
      const p = progress[def.id] || {};
      const cp = p.checkpoint;
      const total = levelTotal(def);
      const chip = state === 'prog' ? ['prog', 'EN CURSO'] : state === 'done' ? ['done', svg('check')] : ['new', 'NUEVO'];
      const act = state === 'prog' ? ['prog', 'play', 'CONTINUAR'] : state === 'done' ? ['done', 'redo', 'REPETIR'] : ['', 'play', 'JUGAR'];
      const meta = state === 'prog'
        ? `${cp.placed}/${total} encastres`
        : `${total} encastres${def.assemblies.length > 1 ? ` · ${def.assemblies.length} etapas` : ''}`;
      const three = has3DThumb(def);
      b.className = 'lv-card';
      b.innerHTML = `<div class="thumb${three ? ' cp-3d' : ''}"><div class="ph">${svg('box')}</div><span class="badge" title="Proyecto ${sl.n}">${sl.n}</span><span class="state ${chip[0]}"${state === 'done' ? ' title="Completado"' : ''}>${chip[1]}</span></div>`
        + `<div class="name">${def.name}</div><div class="meta">${meta}</div>`
        + `<span class="act ${act[0]}">${svg(act[1])}${act[2]}</span>`;
      const thumb = b.querySelector('.thumb');
      const img = new Image();
      img.alt = '';
      img.className = 'cp-fade';
      img.onload = () => { thumb.querySelector('.ph')?.remove(); requestAnimationFrame(() => img.classList.remove('cp-fade')); };
      img.onerror = () => img.remove();
      thumb.insertBefore(img, thumb.querySelector('.badge'));
      if (three) thumbFor(def, (url) => { if (url) img.src = url; else img.src = asset(`img/levels/${def.id}.webp`); });
      else img.src = asset(`img/levels/${def.id}.webp`);
      const tools = document.createElement('div');
      tools.className = 'tools';
      thumb.appendChild(tools);
      b.addEventListener('click', () => this.h.pick(def, !!cp));
      if (p.completed) {
        const x = document.createElement('span');
        x.className = 'explore';
        x.setAttribute('role', 'button');
        x.setAttribute('aria-label', 'Explorar');
        x.title = 'Explorar';
        x.innerHTML = svg('box');
        x.addEventListener('click', (e) => { e.stopPropagation(); this.h.explore(def); });
        tools.appendChild(x);
      }
      if (cp) {
        const r = document.createElement('span');
        r.className = 'restart';
        r.setAttribute('role', 'button');
        r.setAttribute('aria-label', 'Empezar de cero');
        r.innerHTML = svg('redo');
        r.addEventListener('click', (e) => {
          e.stopPropagation();
          this.h.confirm({ title: '¿Empezar de cero?', text: `Vas a arrancar ${def.name} desde el principio. El avance guardado (${cp.placed}/${total}) se reemplaza con tu primer encastre.`, yes: 'Empezar', onYes: () => this.h.pick(def, false) });
        });
        tools.appendChild(r);
      }
      list.appendChild(b);
    });
  }

  /** Taller de un proyecto (para volver a él). */
  static workshopOf(id) { return locate(id)?.ws.id || null; }
}

// En celulares angostos (360 px) un nombre de una sola palabra larga ("Electrodomésticos") se partía
// en dos renglones y el texto de la tarjeta se salía y pisaba la de arriba. Se achica la letra del
// nombre hasta que entre en un renglón, y las filas de la lista crecen con su contenido.
function fitWorkshopCards(list) {
  for (const name of list.querySelectorAll('.ws-name')) {
    fitLine(name, 20, 14, () => name.classList.add('fit'), () => name.classList.remove('fit'));
  }
}

/** Achica la letra de un renglón hasta que entre (mín. `min` px); si ni así entra, deja el tamaño original. */
function fitLine(el, max, min, before = () => {}, giveUp = () => {}) {
  const run = () => {
    if (!el.isConnected || !el.clientWidth) return;
    el.style.fontSize = '';
    before();
    let size = max;
    while (el.scrollWidth > el.clientWidth + 1 && size > min) el.style.fontSize = `${--size}px`;
    if (el.scrollWidth > el.clientWidth + 1) { el.style.fontSize = ''; giveUp(); }
  };
  requestAnimationFrame(run);
  document.fonts?.ready?.then(() => requestAnimationFrame(run));
}
