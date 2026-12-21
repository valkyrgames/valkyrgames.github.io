import { levelTotal, loadProgress } from './level.js';
import { rachaTier } from './rules.js';
import { LEVELS } from './levels/index.js';
import { LANG, locale, setLang } from './i18n.js';
// Interfaz DOM (HUD, menú, niveles, pausa, resultados, ajustes). Barata y nítida en cualquier resolución.
//
// Navegación: cada pantalla es una <section class="screen">. El menú tiene lugares fijos para
// PERFIL, TIENDA y COLECCIÓN (data-future): hoy se ven apagados con "PRONTO" y no hacen nada.
// Para sumarlos: crear su <section>, quitarle .soon al botón y registrar la apertura en FUTURE.

const $ = (id) => document.getElementById(id);
const PREFS_KEY = 'snappart.ui.v1'; // preferencias de interfaz (sonido, vibración, último nivel)
const FUTURE = {}; // { profile: () => {...}, shop: ..., collection: ... } cuando existan

function loadPrefs() {
  try { return { sound: true, vibrate: true, lastLevel: null, ...(JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {}) }; } catch (_) { return { sound: true, vibrate: true, lastLevel: null }; }
}
function savePrefs(p) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch (_) { /* sin storage */ }
}
const fmt = (n) => (n || 0).toLocaleString(locale());
const svg = (id, cls = 'ic') => `<svg class="${cls}"><use href="#i-${id}"/></svg>`;
// build de un solo archivo (dist): las imágenes vienen embebidas en window.__SNAP_IMG
const asset = (path) => (globalThis.__SNAP_IMG && globalThis.__SNAP_IMG[path]) || path;
const stageTag = (def, i) => def.assemblies[i]?.tag || String.fromCharCode(65 + i);

export class UI {
  constructor() {
    this.el = {
      hud: $('hud'), score: $('score'), pieces: $('pieces'), lives: $('lives'), combo: $('combo'), comboN: $('combo-n'),
      pop: $('pop'), start: $('start'), over: $('over'), best: $('best'), hint: $('hint'), hintText: $('hint-text'),
      oScore: $('o-score'), oPieces: $('o-pieces'), oCombo: $('o-combo'), oBest: $('o-best'), oRecord: $('o-record'),
      play: $('play'), retry: $('retry'), flash: $('flash'),
    };
    this.shownScore = 0;
    this.targetScore = 0;
    this.prefs = loadPrefs();
    this.audio = null;
    if (/[?&]dev\b/.test(location.search)) document.body.classList.add('dev');
    // vibración: el juego llama a navigator.vibrate; acá se respeta el ajuste sin tocar el audio
    const nav = navigator;
    if (nav.vibrate) {
      const orig = nav.vibrate.bind(nav);
      try { nav.vibrate = (p) => (this.prefs.vibrate ? orig(p) : false); } catch (_) { /* navegador sin permiso para envolverlo */ }
    }
    for (const b of document.querySelectorAll('[data-future]')) {
      b.addEventListener('click', (e) => { e.stopPropagation(); const f = FUTURE[b.dataset.future]; if (f) f(); });
    }
    // confirmación genérica
    $('c-no').addEventListener('click', (e) => { e.stopPropagation(); this.confirm(null); });
    $('c-yes').addEventListener('click', (e) => { e.stopPropagation(); const f = this._onYes; this.confirm(null); if (f) f(); });
    // los toques en botones de estas capas no le llegan al juego
    for (const id of ['start', 'confirm', 'over']) {
      for (const ev of ['pointerdown', 'touchstart', 'mousedown']) $(id).addEventListener(ev, (e) => { if (e.target.closest('button')) e.stopPropagation(); });
    }
  }

  /** El juego pasa su Audio para que el ajuste de sonido lo silencie. */
  bindAudio(audio) {
    this.audio = audio;
    audio.muted = !this.prefs.sound;
  }

  /** La música de fondo (js/music.js) se prende y apaga desde el menú, la pausa y Ajustes. */
  bindMusic(music) {
    this.music = music;
    for (const id of ['music-toggle', 'p-music']) {
      const b = $(id);
      if (!b) continue;
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        music.setEnabled(!music.enabled);
        this.syncMusic();
        if (this.audio) this.audio.ui();
      });
    }
    this.syncMusic();
  }

  /** Muestra el estado de la música en todos sus botones. */
  syncMusic() {
    const on = !!this.music?.enabled;
    for (const id of ['music-toggle', 'p-music', 'set-music']) {
      const b = $(id);
      if (!b) continue;
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.classList.toggle('off', !on);
      const use = b.querySelector('use');
      if (use) use.setAttribute('href', on ? '#i-music' : '#i-music-off');
    }
    const t = $('p-music-t');
    if (t) t.textContent = on ? 'Música: sí' : 'Música: no';
    const mt = $('music-toggle');
    if (mt) mt.title = on ? 'Música: sí (tocá para sacarla)' : 'Música: no (tocá para ponerla)';
  }

  /** Bienvenida de la primera vez (lanza el tutorial). */
  welcome(on) { $('welcome').classList.toggle('show', !!on); }

  rememberLevel(id) { this.prefs.lastLevel = id; savePrefs(this.prefs); }

  /** Nivel con partida guardada para CONTINUAR (el último jugado primero). */
  continueTarget(progress = loadProgress()) {
    const withCp = LEVELS.filter((d) => progress[d.id]?.checkpoint);
    return withCp.find((d) => d.id === this.prefs.lastLevel) || withCp[0] || null;
  }

  // ------------------------------------------------------------ menú principal
  showStart(best) {
    const progress = loadProgress();
    this.el.best.textContent = best > 0 ? fmt(best) : '—';
    // sin estrellas: el contador del menú muestra cuántas máquinas armaste
    $('m-stars').textContent = `${LEVELS.filter((d) => progress[d.id]?.completed).length} / ${LEVELS.length}`;
    $('levels-sub').textContent = 'Talleres';
    $('play-sub').textContent = best > 0 ? `Récord ${fmt(best)}` : 'Construí sin límites';
    const def = this.continueTarget(progress);
    const cont = $('continue');
    cont.hidden = !def;
    $('levels-hero').hidden = !!def;
    $('levels-open').hidden = !def;
    $('m-duo').classList.toggle('one', !def);
    if (def) {
      const cp = progress[def.id].checkpoint;
      const total = levelTotal(def);
      const a = def.assemblies[cp.next];
      $('continue-sub').textContent = `${def.name} · ${stageTag(def, cp.next)} ${a ? a.name : ''} · ${cp.placed}/${total}`;
      $('continue-bar').style.width = `${Math.round((100 * cp.placed) / Math.max(1, total))}%`;
    }
    this.el.start.classList.add('show');
    this.el.hud.classList.remove('show');
    $('lvhud').classList.remove('show');
    this.el.over.classList.remove('show');
    document.body.classList.remove('endless');
  }

  /** HUD del modo infinito (puntos, vidas, piezas, combo + pausa). */
  showHud() {
    this.el.start.classList.remove('show');
    this.el.over.classList.remove('show');
    document.body.classList.add('endless');
    this.welcome(false);
    this.el.hud.classList.add('show');
    $('lvhud').classList.add('show');
  }

  showOver({ score, pieces, bestCombo, best, isRecord, revive = null, prevBest = 0, tier = 0, tierName = '' }) {
    // una línea que invita a la revancha: cuánto faltó, o por cuánto se superó el récord
    const note = $('o-note');
    if (note) {
      let html = '';
      if (isRecord && prevBest > 0) html = `Superaste tu récord por <b>${fmt(score - prevBest)}</b>`;
      else if (!isRecord && best > 0 && score >= best * 0.6) html = `Te faltaron <b>${fmt(best - score + 1)}</b> para tu récord`;
      note.innerHTML = html;
    }
    // revive: null (no se ofrece) | 'provider' (anuncio real) | 'test' (modo prueba, sin anuncio)
    const rb = $('o-revive');
    rb.hidden = !revive;
    rb.classList.toggle('test', revive === 'test');
    $('o-revive-s').textContent = revive === 'test' ? '+1 vida · MODO PRUEBA (sin anuncio real)' : '+1 vida · mirando un anuncio';
    this.el.hud.classList.remove('show');
    $('lvhud').classList.remove('show');
    this.el.oScore.textContent = fmt(score);
    this.el.oPieces.textContent = pieces;
    this.el.oCombo.textContent = bestCombo;
    this.el.oBest.textContent = fmt(best);
    this.el.oRecord.classList.toggle('show', isRecord);
    this.el.over.classList.add('show');
  }

  hideOver() { this.el.over.classList.remove('show'); }

  setScore(v, instant = false) {
    this.targetScore = v;
    if (instant) this.shownScore = v;
  }

  setPieces(n) {
    this.el.pieces.textContent = n;
  }

  setLives(n, max) {
    let html = '';
    for (let i = 0; i < max; i++) html += `<i class="${i < n ? 'on' : ''}"></i>`;
    this.el.lives.innerHTML = html;
  }

  bumpLives() {
    this._restart(this.el.lives, 'bump');
  }

  setCombo(c) {
    const el = this.el.combo;
    if (c >= 2) {
      this.el.comboN.textContent = `×${c}`;
      el.classList.add('show');
      el.dataset.tier = String(rachaTier(c)); // mismos escalones que el cielo de la racha
      this._restart(el, 'tick');
    } else {
      el.classList.remove('show');
    }
  }

  // ---------------------------------------------------------------- racha del Infinito
  /** Puntos que acaba de sumar el encastre: "+120" al lado del puntaje, del color del escalón. */
  scoreGain(points, tier = 0, { exact = false } = {}) {
    const el = document.getElementById('gain');
    if (!el || !points) return;
    el.textContent = exact ? `✦ +${fmt(points)}` : `+${fmt(points)}`;
    el.classList.toggle('exact', exact);
    el.dataset.tier = String(tier);
    // justo a la derecha del número (que crece): ancho real del texto del puntaje
    const r = document.createRange();
    r.selectNodeContents(this.el.score);
    const w = r.getBoundingClientRect().width || 60;
    el.style.left = `calc(50% + ${Math.round(w / 2 + 8)}px)`;
    this._restart(el, 'go');
    this._restart(this.el.score, 'bump');
  }

  /** Nombre del escalón de racha al subir (o "¡NUEVO RÉCORD!" con record = true). */
  rachaName(name, { record = false, sub = 'racha', tier = 0, overdrive = false } = {}) {
    const el = document.getElementById('racha-name');
    if (!el) return;
    el.classList.toggle('od', overdrive);
    el.dataset.tier = String(tier);
    el.innerHTML = `<small>${sub}</small>${name}`;
    el.classList.toggle('record', record);
    this._restart(el, 'go');
  }

  /** Barra de sobremarcha (debajo del combo): frac 0..1; on = activa (se vacía y late). */
  overdrive(frac, on) {
    const el = document.getElementById('od');
    if (!el) return;
    const show = on || frac > 0.001;
    el.classList.toggle('show', show);
    el.classList.toggle('on', on);
    el.classList.toggle('full', !on && frac >= 0.85);
    const w = `${(Math.max(0, Math.min(1, frac)) * 100).toFixed(1)}%`;
    const i = el.firstElementChild;
    if (i.style.width !== w) i.style.width = w;
  }

  /** Barra de persecución del récord. best 0 = sin récord todavía (se oculta). */
  chase(score, best, { hit = false } = {}) {
    const el = document.getElementById('chase');
    if (!el) return;
    if (!best) { el.className = ''; return; }
    const k = Math.min(1, score / best);
    const done = score > best;
    el.classList.add('show');
    el.classList.toggle('near', !done && k >= 0.85);
    el.classList.toggle('done', done);
    el.querySelector('i').style.width = `${(k * 100).toFixed(1)}%`;
    el.querySelector('span').textContent = done ? `RÉCORD +${fmt(score - best)}` : `RÉCORD ${fmt(best)}`;
    if (hit) this._restart(el, 'hit');
  }

  /** kind: perfect | good | miss | snap | info */
  pop(text, kind) {
    const el = this.el.pop;
    el.textContent = text;
    el.className = '';
    void el.offsetWidth;
    el.className = `show ${kind}`;
  }

  /** kind: 'swipe' (dedo que se desliza) | 'tap' (dedo que toca). */
  hint(text, kind = 'swipe') {
    if (!text) {
      this.el.hint.classList.remove('show');
      return;
    }
    this.el.hint.classList.toggle('tap', kind === 'tap');
    this.el.hintText.textContent = text;
    this.el.hint.classList.add('show');
  }

  flash(kind) {
    this._restart(this.el.flash, kind);
  }

  _restart(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  // ------------------------------------------------------------ confirmación
  /** confirm({ title, text, yes, onYes }) muestra el diálogo; confirm(null) lo cierra. */
  confirm(opts) {
    const el = $('confirm');
    if (!opts) { el.classList.remove('show'); this._onYes = null; return; }
    $('c-title').textContent = opts.title;
    $('c-text').textContent = opts.text || '';
    $('c-yes').textContent = opts.yes || 'Sí';
    this._onYes = opts.onYes;
    el.classList.add('show');
  }

  // ------------------------------------------------------------ niveles
  /** Tarjetas de nivel: número, máquina, vista previa, estrellas, estado y acción. */
  showLevels(levels, progress, onPick, onExplore = null) {
    const list = $('lv-list');
    list.innerHTML = '';
    let built = 0;
    levels.forEach((def, i) => {
      const p = progress[def.id] || {};
      if (p.completed) built++;
      const total = levelTotal(def);
      const cp = p.checkpoint;
      const state = cp ? ['prog', 'EN CURSO'] : p.completed ? ['done', svg('check')] : ['new', 'NUEVO'];
      const act = cp ? ['prog', 'CONTINUAR'] : p.completed ? ['done', 'REPETIR'] : ['', 'JUGAR'];
      const meta = cp
        ? `${stageTag(def, cp.next)} · ${def.assemblies[cp.next]?.name || ''} · ${cp.placed}/${total}`
        : `${total} encastres · ${def.assemblies.length} etapas`;
      const b = document.createElement('button');
      b.className = 'lv-card';
      b.innerHTML = `<div class="thumb"><div class="ph">${svg('box')}</div><img alt="" src="${asset(`img/levels/${def.id}.webp`)}" loading="lazy"><span class="badge" title="Nivel ${i + 1}">${i + 1}</span><span class="state ${state[0]}"${p.completed && !cp ? ' title="Completado"' : ''}>${state[1]}</span></div>`
        + `<div class="name">${def.name}</div><div class="meta">${meta}</div>`
        + `<span class="act ${act[0]}">${svg(cp || !p.completed ? 'play' : 'redo')}${act[1]}</span>`;
      const thumb = b.querySelector('.thumb');
      const tools = document.createElement('div');
      tools.className = 'tools';
      thumb.appendChild(tools);
      const img = b.querySelector('img');
      img.addEventListener('error', () => img.remove());
      b.addEventListener('click', () => onPick(def, !!cp));
      if (p.completed && onExplore) {
        // máquina ya construida: se puede explorar sin rearmarla
        const x = document.createElement('span');
        x.className = 'explore';
        x.setAttribute('role', 'button');
        x.setAttribute('aria-label', 'Explorar máquina');
        x.title = 'Explorar máquina';
        x.innerHTML = svg('box');
        x.addEventListener('click', (e) => { e.stopPropagation(); onExplore(def); });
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
          this.confirm({ title: '¿Empezar de cero?', text: `Vas a arrancar ${def.name} desde el principio. El avance guardado (${cp.placed}/${total}) se reemplaza con tu primer encastre.`, yes: 'Empezar', onYes: () => onPick(def, false) });
        });
        tools.appendChild(r);
      }
      list.appendChild(b);
    });
    // lugares preparados para los próximos niveles
    const soon = Math.max(1, Math.min(2, 10 - levels.length));
    for (let k = 0; k < soon; k++) {
      const n = levels.length + k + 1;
      const b = document.createElement('div');
      b.className = 'lv-card locked';
      b.innerHTML = `<div class="thumb"><div class="ph">${svg('lock')}</div><span class="badge" title="Nivel ${n}">${n}</span></div><div class="name">Próximamente</div><div class="meta">Una máquina nueva en camino</div>`;
      list.appendChild(b);
    }
    $('l-stars').textContent = `${built} / ${levels.length}`;
    list.scrollTop = 0;
    this.el.start.classList.remove('show');
    $('levels').classList.add('show');
  }

  hideLevels() { $('levels').classList.remove('show'); }

  // ------------------------------------------------------------ ajustes
  /** Ajustes: sonido, música, vibración, fondo animado, idioma y tutorial (sin selector de fondos de colores). inGame: abierto desde la pausa. */
  showSettings(env, inGame = false) {
    const rowSet = (id, on, fn) => {
      const r = $(id);
      r.setAttribute('aria-checked', on ? 'true' : 'false');
      r.onclick = (ev) => { ev.stopPropagation(); fn(r.getAttribute('aria-checked') !== 'true'); render(); };
    };
    const render = () => {
      rowSet('set-sound', this.prefs.sound, (v) => { this.prefs.sound = v; savePrefs(this.prefs); if (this.audio) { this.audio.muted = !v; if (v) this.audio.ui(); } });
      if (this.music) rowSet('set-music', this.music.enabled, (v) => { this.music.setEnabled(v); this.syncMusic(); });
      rowSet('set-vibrate', this.prefs.vibrate, (v) => { this.prefs.vibrate = v; savePrefs(this.prefs); if (v && navigator.vibrate) navigator.vibrate(18); });
      rowSet('set-motion', env.prefs.motion !== 'off', (v) => env.setMotion(v ? 'full' : 'off'));
      // idioma: al elegir otro se guarda y el juego se vuelve a abrir en ese idioma
      for (const lb of document.querySelectorAll('#set-lang [data-lang]')) {
        lb.setAttribute('aria-checked', lb.dataset.lang === LANG ? 'true' : 'false');
        lb.onclick = (ev) => { ev.stopPropagation(); if (lb.dataset.lang !== LANG) setLang(lb.dataset.lang); };
      }
    };
    render();
    $('tut-replay').hidden = inGame;
    $('settings').classList.add('show');
  }

  hideSettings() { $('settings').classList.remove('show'); }

  // ------------------------------------------------------------ partida
  /** HUD del nivel (true/false) */
  hud(on) {
    if (on) { document.body.classList.remove('endless'); this.welcome(false); }
    $('lvhud').classList.toggle('show', !!on);
    this.el.hud.classList.toggle('show', !!on);
  }

  levelHud(tag, placed, total) {
    this._tag = tag;
    if (!this._pieceOn) $('lv-tag').textContent = tag;
    $('lv-count').textContent = `${placed}/${total}`;
    $('lv-fill').style.width = `${(100 * placed) / Math.max(1, total)}%`;
  }

  banner(title, sub = '', kind = '') {
    const el = $('banner');
    $('banner-t').textContent = title;
    $('banner-s').textContent = sub;
    $('banner-s').style.display = sub ? '' : 'none';
    el.className = '';
    void el.offsetWidth;
    el.className = `show ${kind}`;
  }

  /** Pausa unificada. mode: 'level' | 'endless'. on false = ocultar. */
  pause(on, name = '', mode = 'level') {
    const el = $('pause');
    if (!on) { el.classList.remove('show'); this.confirm(null); return; }
    $('p-name').textContent = name;
    $('p-exit-t').textContent = mode === 'level' ? 'Guardar y salir' : 'Salir';
    el.classList.add('show');
  }

  /** Cuenta regresiva al volver de la pausa: muestra el número (3, 2, 1); 0 la oculta. */
  countdown(n) {
    const el = $('countdown');
    if (!el) return;
    if (!n) { el.classList.remove('show'); return; }
    const b = el.querySelector('b');
    b.textContent = String(n);
    b.classList.remove('tick');
    void b.offsetWidth;
    b.classList.add('tick');
    el.classList.add('show');
  }

  /** Conjunto terminado: cartel chico (nombre + botón) hasta que el jugador toque. name null = ocultar. */
  /** Un conjunto terminado llegó a la barra de progreso: la píldora late. */
  levelStored() {
    const el = document.querySelector('.lv-pill');
    if (!el) return;
    el.classList.remove('stored');
    void el.offsetWidth;
    el.classList.add('stored');
  }

  /**
   * Plano del nivel al entrar: dibujos de plano que se pasan con el dedo o con las flechas (el
   * mueble entero y cada conjunto), Volver, Piezas y Empezar. Piezas abre un modal visual con el
   * dibujo de cada pieza de lo que se está mirando y cuántas van (×4).
   * pages: [{ label, items, img(cb) }]; draw(item, cb): dibujo de una pieza. def null = ocultar.
   */
  plan(def, pages, draw, onGo, onBack, resume = null) {
    const el = $('plan'), modal = $('plan-pieces');
    if (!def) { el.classList.remove('show'); modal.classList.remove('show'); return; }
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const track = $('plan-track'), dots = $('plan-dots'), prev = $('plan-prev'), next = $('plan-nextp');
    const load = (im, url) => { if (url) { im.onload = () => im.classList.add('on'); im.src = url; } else im.parentNode.querySelector('.wait')?.remove(); };
    // cada lámina lleva su rótulo de plano abajo, siempre en el mismo lugar: qué es (el mueble
    // terminado o una parte) y cómo se llama, con el número de lámina
    const kindOf = (p, i) => {
      if (resume) return { k: resume.k, n: resume.n };
      if (!i) return { k: 'Así queda terminado', n: def.name };
      const m = /^([A-Z0-9]+) · (.+)$/.exec(p.label);
      return m ? { k: `Parte ${m[1]}`, n: m[2] } : { k: 'Se arma aparte', n: p.label };
    };
    const many = pages.length > 1;
    track.innerHTML = pages.map((p, i) => {
      const { k, n } = kindOf(p, i);
      return `<div class="plan-sheet${i ? '' : ' final'}"><img alt=""><i class="wait"></i>`
        + `<div class="plan-tb"><small>${esc(k)}</small><b>${esc(n)}</b>${resume ? `<em>${esc(resume.prog)}</em>` : many ? `<em>${i + 1}/${pages.length}</em>` : ''}</div></div>`;
    }).join('');
    dots.innerHTML = pages.map((_, i) => `<i class="${i ? '' : 'fin on'}"></i>`).join('');
    [...track.querySelectorAll('.plan-sheet > img')].forEach((im, i) => pages[i].img && pages[i].img((url) => load(im, url)));
    // al continuar: la pieza que sigue, chiquita en una esquina de la lámina
    if (resume?.next) {
      const sh = track.querySelector('.plan-sheet');
      sh.classList.add('resume');
      const box = document.createElement('div');
      box.className = 'plan-next';
      box.innerHTML = `<img alt=""><small>Sigue</small><b>${esc(resume.next.label)}</b>`;
      sh.appendChild(box);
      const im = box.querySelector('img');
      draw(resume.next, (url) => { if (url) { im.onload = () => im.classList.add('on'); im.src = url; } });
    }
    $('plan-name').textContent = def.name;
    $('plan-go').textContent = resume ? 'Continuar' : 'Empezar';
    let cur = 0;
    const nav = () => { prev.hidden = cur <= 0; next.hidden = cur >= pages.length - 1; };
    const go = (i) => track.scrollTo({ left: i * track.clientWidth, behavior: 'smooth' });
    track.scrollLeft = 0;
    nav();
    track.onscroll = () => {
      const i = Math.max(0, Math.min(pages.length - 1, Math.round(track.scrollLeft / Math.max(1, track.clientWidth))));
      if (i === cur) return;
      cur = i;
      [...dots.children].forEach((d, k) => d.classList.toggle('on', k === cur));
      nav();
    };
    prev.onclick = (e) => { e.stopPropagation(); go(cur - 1); };
    next.onclick = (e) => { e.stopPropagation(); go(cur + 1); };
    // Piezas: las del dibujo que se está mirando, cada una con su dibujito y cuántas van
    $('plan-info').onclick = (e) => {
      e.stopPropagation();
      const pg = pages[cur];
      $('pieces-title').textContent = pg.kind === 'all' ? def.name : pg.label.replace(/^[A-Z0-9]+ · /, '');
      const list = $('pieces-list');
      // en el mueble entero, arriba y grande: cómo queda terminado; después lo que lleva
      const hero = cur === 0 && pg.kind === 'all';
      list.innerHTML = (hero ? `<div class="pc hero"><div class="pic"><img alt=""></div><small>Así queda terminado</small></div>` : '')
        + pg.items.map((it) => `<div class="pc"><div class="pic"><img alt="">${it.n > 1 ? `<b class="n">×${it.n}</b>` : ''}</div><small>${esc(it.label)}</small></div>`).join('');
      const ims = [...list.querySelectorAll('img')];
      const put = (im) => (url) => { if (url) { im.onload = () => im.classList.add('on'); im.src = url; } };
      if (hero) pages[0].img(put(ims.shift()));
      ims.forEach((im, i) => draw(pg.items[i], put(im)));
      modal.classList.add('show');
    };
    $('pieces-back').onclick = (e) => { e.stopPropagation(); modal.classList.remove('show'); };
    $('plan-go').onclick = (e) => { e.stopPropagation(); el.classList.remove('show'); onGo(); };
    $('plan-back').onclick = (e) => { e.stopPropagation(); el.classList.remove('show'); onBack && onBack(); };
    el.classList.add('show');
  }

  /** La barra anuncia la pieza que toca ("TRAVESAÑO ×2") un ratito y vuelve al nombre del conjunto. */
  pieceHint(text) {
    const el = $('lv-tag');
    clearTimeout(this._pieceT);
    if (!text) { el.classList.remove('piece'); this._pieceOn = false; if (this._tag) el.textContent = this._tag; return; }
    this._pieceOn = true;
    el.textContent = text;
    el.classList.remove('piece'); void el.offsetWidth; el.classList.add('piece');
    this._pieceT = setTimeout(() => { this._pieceOn = false; el.classList.remove('piece'); el.textContent = this._tag || ''; }, 2200);
  }

  stageDone(name, label, onGo) {
    const el = $('stagedone');
    if (!name) { el.classList.remove('show'); return; }
    $('sd-name').textContent = name;
    $('sd-next').textContent = (label || 'Siguiente').toUpperCase();
    const b = $('sd-go');
    b.onclick = (e) => { e.stopPropagation(); el.classList.remove('show'); onGo(); };
    el.classList.add('show');
  }

  /** Explorar máquina: on false = ocultar. */
  explore(on, name = '') {
    const el = $('explore');
    if (!on) { el.classList.remove('show'); return; }
    $('ex-name').textContent = name;
    $('ex-xray-t').textContent = 'Ver interior';
    $('ex-xray').classList.remove('sel');
    el.classList.remove('hint-off');
    clearTimeout(this._exHint);
    this._exHint = setTimeout(() => el.classList.add('hint-off'), 4000);
    el.classList.add('show');
  }

  exploreXray(on) {
    $('ex-xray-t').textContent = on ? 'Ver exterior' : 'Ver interior';
    $('ex-xray').classList.toggle('sel', !!on);
  }

  /** Panel de fin de nivel. result null = ocultar. */
  levelDone(result, def, saved, next = null) {
    const el = $('lvdone');
    if (!result) { el.classList.remove('show'); return; }
    $('d-name').textContent = def.name;
    $('d-title').textContent = def.doneTitle || '¡NIVEL COMPLETADO!';
    $('d-acc').textContent = `${Math.round((100 * result.perfects) / Math.max(1, result.total))}%`;
    // sin puntos ni combos: los niveles son para armar tranquilo (eso queda para el Infinito)
    $('d-parts').textContent = fmt(result.total);
    $('d-best').textContent = saved && saved.plays > 1 ? `Armada ${saved.plays} veces` : 'Máquina guardada en tu colección';
    $('d-replay').hidden = typeof def.noReplay === 'boolean' && def.noReplay;
    $('d-next').hidden = !next; // siguiente proyecto del taller (o del próximo taller)
    $('lvhud').classList.remove('show');
    this.el.hud.classList.remove('show');
    el.classList.remove('min');
    el.classList.add('show');
  }

  update(dt) {
    if (this.shownScore !== this.targetScore) {
      const d = this.targetScore - this.shownScore;
      this.shownScore += Math.sign(d) * Math.max(1, Math.ceil(Math.abs(d) * Math.min(1, dt * 14)));
      if (Math.sign(this.targetScore - this.shownScore) !== Math.sign(d)) this.shownScore = this.targetScore;
      this.el.score.textContent = this.shownScore.toLocaleString(locale());
    }
  }
}
