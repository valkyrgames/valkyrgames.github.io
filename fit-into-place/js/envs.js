// ENTORNOS 3D: ocho mundos abstractos detrás de la máquina, con profundidad real.
//
// Tres capas:
//   LEJANA  — fondo CSS (centro neutro, color en los bordes) + manchas enormes desenfocadas (sprites)
//   MEDIA   — escenografía 3D instanciada (aros, columnas, paneles, prismas, arcos, cintas...)
//   CERCANA — partículas y estelas, colgadas de la cámara y SOLO en la periferia de la pantalla
//
// Zonas de exclusión: la escenografía vive en una cáscara a 80–260 u del centro de la máquina (las
// cámaras de encastre y de cinemática nunca pasan de ~65 u), y se descarta todo lo que caiga en un
// cono de ~16° alrededor de la línea de visión de juego: el centro de la pantalla queda limpio.
// La capa cercana evita un rectángulo central de la pantalla. Nada proyecta sombras.
//
// Presupuesto por entorno: ≤ 6 InstancedMesh + ≤ 2 cintas + 1 sprite instanciado + 1 Points
// + 1 estelas instanciadas ≈ 10–12 draw calls. Todo se crea al elegir el entorno (nunca en juego).

import * as THREE from 'three';
import { locate } from './campaign.js';
import { studioOf, studioCss, studioVignette, studioGlow } from './studios.js';

const TAU = Math.PI * 2;
const PREF_KEY = 'snappart.env.v1';

export function loadEnvPrefs() {
  try { return { env: 'pearl', motion: 'full', ...(JSON.parse(localStorage.getItem(PREF_KEY) || '{}') || {}) }; } catch (_) { return { env: 'pearl', motion: 'full' }; }
}
export function saveEnvPrefs(p) {
  try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch (_) { /* sin storage */ }
}

// ---------------------------------------------------------------- geometrías compartidas
let GEO = null;
function geos() {
  if (GEO) return GEO;
  const frame = new THREE.TorusGeometry(1, 0.035, 4, 4); frame.rotateZ(Math.PI / 4);
  GEO = {
    ring: new THREE.TorusGeometry(1, 0.03, 6, 72),
    thickRing: new THREE.TorusGeometry(1, 0.09, 8, 64),
    arc: new THREE.TorusGeometry(1, 0.16, 10, 40, Math.PI),
    fragment: new THREE.TorusGeometry(1, 0.05, 6, 20, Math.PI * 0.45),
    frame,
    column: new THREE.CylinderGeometry(1, 1, 1, 18, 1),
    hex: new THREE.CylinderGeometry(1, 1, 1, 6, 1),
    panel: new THREE.PlaneGeometry(1, 1),
    sphere: new THREE.IcosahedronGeometry(1, 2),
    crystal: new THREE.OctahedronGeometry(1, 0),
    shard: new THREE.TetrahedronGeometry(1, 0),
    box: new THREE.BoxGeometry(1, 1, 1),
    disc: new THREE.CylinderGeometry(1, 1, 0.12, 32, 1),
    line: new THREE.BoxGeometry(1, 0.02, 0.02),
  };
  return GEO;
}

let BLOB = null, DOT = null;
function blobTexture() {
  if (BLOB) return BLOB;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  BLOB = new THREE.CanvasTexture(c);
  BLOB.colorSpace = THREE.SRGBColorSpace;
  return BLOB;
}
function dotTexture() {
  if (DOT) return DOT;
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  DOT = new THREE.CanvasTexture(c);
  return DOT;
}

// ---------------------------------------------------------------- los ocho entornos
// bg: [centro, borde, acento izq, acento der] (CSS). layers: escenografía media.
//   place: 'shell' (alrededor, sin el centro) · 'tunnel' (a lo largo de -Z, lejos del eje)
//          · 'concentric' (aros de frente, centrados detrás de la máquina)
//   motion: spin (°/s), bob (u), drift (u/s a lo largo de -Z, con vuelta), pulse (reacciona a PERFECT)
export const ENVS = [
  {
    id: 'pearl', name: 'Pearl Studio', dark: false,
    bg: ['#FCFBFF', '#DCD5F6', '#E9E2FF', '#E4E9FF'], fog: '#F1EEFB',
    blobs: ['#E3DBFF', '#FFFFFF', '#EAE6FF'],
    layers: [
      { geo: 'ring', n: 9, colors: ['#FFFFFF', '#EEE9FF'], size: [10, 26], place: 'shell', spin: 4, opacity: 0.9 },
      { geo: 'column', n: 10, colors: ['#F4F1FF', '#E6E0FA'], size: [2.2, 3.5], stretch: [30, 70], upright: true, place: 'shell', opacity: 0.55 },
      { geo: 'panel', n: 10, colors: ['#D9D1FF', '#E8E3FF'], size: [8, 16], place: 'shell', spin: 2, opacity: 0.28 },
      { geo: 'thickRing', n: 6, colors: ['#BDB2F0'], size: [4, 8], place: 'shell', spin: 10, opacity: 0.6 },
    ],
    particles: { color: '#FFFFFF', n: 70, size: 0.5, opacity: 0.85 },
  },
  {
    id: 'ivory', name: 'Soft Ivory', dark: false,
    bg: ['#FFF9F2', '#F7D6C8', '#FFD6BC', '#FBCAD6'], fog: '#FDF0E8',
    blobs: ['#FFD9C4', '#FFE7DA', '#FBCFDB'],
    layers: [
      { geo: 'arc', n: 7, colors: ['#FFE3CF', '#FBD3D3'], size: [12, 24], place: 'shell', upright: true, opacity: 0.95 },
      { geo: 'sphere', n: 12, colors: ['#FFD6C0', '#F9C7D2', '#FFE9D8'], size: [2.5, 6], place: 'shell', bob: 1.5, opacity: 0.95 },
      { geo: 'disc', n: 7, colors: ['#FFEADB', '#F8DCCF'], size: [8, 14], place: 'shell', flat: true, bob: 0.8, opacity: 0.85 },
    ],
    ribbons: { n: 2, colors: ['#FFC6A6', '#F7B8C8'], width: 0.7, opacity: 0.8 },
    particles: { color: '#FFFFFF', n: 50, size: 0.55, opacity: 0.8 },
  },
  {
    id: 'mint', name: 'Mint Lab', dark: false,
    bg: ['#F4FFFC', '#A6E8D8', '#B9F2E4', '#9FE1E6'], fog: '#E9FAF5',
    blobs: ['#BFF3E4', '#E2FFF7', '#A9E9DF'],
    layers: [
      { geo: 'hex', n: 12, colors: ['#C3F4E8', '#A9EBDD'], size: [3, 6], stretch: [1, 3], place: 'shell', spin: 6, opacity: 0.8 },
      { geo: 'ring', n: 8, colors: ['#5FD8C2', '#7DE3D0'], size: [8, 20], place: 'shell', spin: 6, opacity: 0.8 },
      { geo: 'panel', n: 10, colors: ['#CFF8EE'], size: [8, 15], place: 'shell', spin: 3, opacity: 0.3 },
      { geo: 'column', n: 7, colors: ['#F2FFFB'], size: [0.9, 1.4], stretch: [40, 80], upright: true, place: 'shell', opacity: 0.75 },
      { geo: 'line', n: 22, colors: ['#7FD8C7'], size: [14, 30], place: 'shell', opacity: 0.55 },
    ],
    particles: { color: '#E8FFF9', n: 50, size: 0.45, opacity: 0.8 },
  },
  {
    id: 'neon', name: 'Neon Workshop', dark: true,
    bg: ['#2C2758', '#110D2C', '#3B1F6E', '#123A6A'], fog: '#2A2552',
    blobs: ['#3F2C8A', '#1E4C8F', '#5B2470'],
    layers: [
      { geo: 'frame', n: 9, colors: ['#3EE6FF', '#FF5BDB'], size: [8, 18], place: 'shell', spin: 3, opacity: 0.75, pulse: true },
      { geo: 'column', n: 8, colors: ['#3A3080', '#2C2A6A'], size: [2, 3.2], stretch: [40, 80], upright: true, place: 'shell', opacity: 0.9 },
      { geo: 'ring', n: 7, colors: ['#7C5CFF', '#4FA3FF'], size: [10, 22], place: 'shell', spin: 8, opacity: 0.7, pulse: true },
      { geo: 'fragment', n: 10, colors: ['#5848B8'], size: [4, 9], place: 'shell', spin: 14, opacity: 0.8 },
    ],
    particles: { color: '#8FF3FF', n: 70, size: 0.45, opacity: 0.9 },
  },
  {
    id: 'aurora', name: 'Aurora Flow', dark: true,
    bg: ['#1F335F', '#0A1331', '#103E5E', '#2D2266'], fog: '#1D2F59',
    blobs: ['#1F6F8A', '#3A2E8F', '#145A78'],
    layers: [
      { geo: 'shard', n: 14, colors: ['#3A5DA8', '#2E4C8F'], size: [2, 5], place: 'shell', spin: 10, bob: 1, opacity: 0.85 },
      { geo: 'panel', n: 6, colors: ['#3E7BC8', '#5D4DC8'], size: [20, 34], place: 'shell', spin: 1.5, opacity: 0.16 },
      { geo: 'line', n: 26, colors: ['#5FF2E0', '#A88BFF'], size: [10, 26], place: 'shell', drift: 9, opacity: 0.6, pulse: true },
    ],
    ribbons: { n: 3, colors: ['#35E0D0', '#8E6CFF', '#4FB6FF'], width: 1.1, opacity: 0.55, additive: true, flow: true },
    particles: { color: '#B5FFF6', n: 70, size: 0.45, opacity: 0.85 },
  },
  {
    id: 'cosmic', name: 'Cosmic Wave', dark: true,
    bg: ['#2E1E55', '#160B30', '#6A2A4A', '#6A3A22'], fog: '#2B1C50',
    blobs: ['#FF8A3D', '#FF5FA2', '#FFC56B'], blobSides: true,
    layers: [
      { geo: 'fragment', n: 12, colors: ['#FF9C5B', '#FF6FAE'], size: [8, 18], place: 'shell', sides: true, spin: 8, opacity: 0.8, pulse: true },
      { geo: 'crystal', n: 14, colors: ['#FFC56B', '#FF7AB8', '#B58CFF'], size: [1.6, 4], place: 'shell', sides: true, spin: 18, bob: 1.2, opacity: 0.9 },
      { geo: 'line', n: 18, colors: ['#FFB36B', '#FF7AB8'], size: [12, 28], place: 'shell', sides: true, drift: 7, opacity: 0.55 },
    ],
    ribbons: { n: 3, colors: ['#FF8A3D', '#FF5FA2', '#FFD27A'], width: 1.3, opacity: 0.5, additive: true, flow: true, sides: true },
    particles: { color: '#FFE2B8', n: 60, size: 0.5, opacity: 0.85 },
  },
  {
    id: 'rings', name: 'Energy Rings', dark: true,
    bg: ['#20244E', '#0C0E2A', '#1E2A6E', '#3A1E6E'], fog: '#1F234B',
    blobs: ['#2B3C9C', '#4A2C9A', '#1B5A9A'],
    layers: [
      { geo: 'ring', n: 9, colors: ['#6FA8FF', '#B48CFF', '#62E6FF'], size: [26, 95], place: 'concentric', spin: 5, opacity: 0.75, pulse: true },
      { geo: 'fragment', n: 14, colors: ['#8A7CFF', '#5FB8FF'], size: [10, 30], place: 'concentric', spin: -9, opacity: 0.7, pulse: true },
      { geo: 'line', n: 24, colors: ['#6F8BFF'], size: [8, 18], place: 'radial', opacity: 0.45 },
    ],
    particles: { color: '#BFD4FF', n: 70, size: 0.45, opacity: 0.9 },
  },
  {
    id: 'tunnel', name: 'Starlight Tunnel', dark: true,
    bg: ['#1C2252', '#080B22', '#1A1F5C', '#2A1A5C'], fog: '#1A2049',
    blobs: ['#2A3A9A', '#3A2A8A', '#1A4A8A'],
    layers: [
      { geo: 'frame', n: 10, colors: ['#7FA0FF', '#C8B4FF'], size: [44, 52], place: 'tunnel', drift: 14, opacity: 0.65, pulse: true },
      { geo: 'line', n: 36, colors: ['#BFD0FF', '#FFFFFF'], size: [10, 24], place: 'tunnelLines', drift: 46, opacity: 0.7 },
      { geo: 'shard', n: 14, colors: ['#4A5CB8', '#6A4CB8'], size: [1.5, 3.5], place: 'tunnel', drift: 20, spin: 25, opacity: 0.85 },
    ],
    particles: { color: '#E6ECFF', n: 90, size: 0.4, opacity: 0.9, rush: true },
  },
];

// ---------------------------------------------------------------- utilidades
const VIEW = new THREE.Vector3(0, 0, -1); // línea de visión de juego (de la cámara hacia el fondo)
function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const lerp = (a, b, t) => a + (b - a) * t;
const pick = (arr, r) => arr[Math.floor(r() * arr.length) % arr.length];

/** Dirección en la cáscara: sesgada hacia atrás y los costados, nunca en el cono central. */
function shellDir(r, sides) {
  const d = new THREE.Vector3();
  for (let i = 0; i < 40; i++) {
    d.set(r() * 2 - 1, (r() * 2 - 1) * 0.75, -0.25 - r() * 1.1);
    if (sides) d.x += Math.sign(d.x || 1) * 0.9;
    d.normalize();
    if (d.angleTo(VIEW) > 0.3) return d; // ~17°: el centro de la pantalla queda limpio
  }
  return d.set(1, 0.2, -0.6).normalize();
}

// ---------------------------------------------------------------- sistema
export class Environments {
  static list = ENVS;
  constructor(stage) {
    this.stage = stage;
    this.root = new THREE.Group();
    this.root.name = 'entorno';
    stage.scene.add(this.root);
    this.near = new THREE.Group(); // capa cercana: cuelga de la cámara
    this.near.name = 'entorno-cercano';
    stage.camera.add(this.near);
    stage.scene.add(stage.camera);
    this.prefs = loadEnvPrefs();
    this.mode = 'menu'; // 'menu' | 'level' | 'endless'
    this.intensity = 1; // brillo de la escenografía (baja durante los encastres)
    this.intensityTarget = 1;
    this.energy = 0; // 0..1 combos en infinito
    this.pulseV = 0;
    this.speed = 1;
    this.t = 0;
    this.items = [];
    this.mats = [];
    this.studio = null; // estudio del taller activo (solo en niveles de campaña)
    this.studioLayers = null;
    this.studioPulse = 0;
    // sin selector de fondos en Ajustes: siempre el fondo de siempre (Pearl Studio), aunque antes se hubiera elegido otro
    this.set(ENVS[0].id, true);
  }

  get motion() { return this.prefs.motion === 'off' ? 0 : this.prefs.motion === 'reduced' ? 0.35 : 1; }

  setMotion(m) { this.prefs.motion = m; saveEnvPrefs(this.prefs); this._applyMotion(); }

  set(id, initial = false) {
    const env = ENVS.find((e) => e.id === id) || ENVS[0];
    this.prefs.env = env.id;
    if (!initial) saveEnvPrefs(this.prefs);
    if (this.studio) return; // en campaña manda el estudio del taller; el elegido vuelve al salir
    this.env = env;
    this._clear();
    this._build(env);
    this._css(env);
    this.stage.envFog = new THREE.Color(env.fog);
    this.stage.targetFog = this.stage.envFog.clone();
    if (initial) this.stage.fogColor.copy(this.stage.targetFog);
    this._applyMotion();
  }

  _css(env) {
    const bg = document.getElementById('bg');
    if (!bg) return;
    const [c, e, l, r] = env.bg;
    bg.style.background = `radial-gradient(120% 75% at 50% 42%, ${c} 0%, ${c} 18%, transparent 62%),`
      + `linear-gradient(90deg, ${l} 0%, transparent 34%, transparent 66%, ${r} 100%),`
      + `linear-gradient(180deg, ${e} 0%, ${c} 46%, ${e} 100%)`;
    document.body.classList.toggle('env-dark', !!env.dark);
    document.documentElement.style.setProperty('--env-edge', e);
  }

  _clear() {
    for (const it of this.items) { it.mesh.removeFromParent(); if (it.ownGeo) it.mesh.geometry.dispose(); }
    for (const m of this.mats) m.dispose();
    this.items = []; this.mats = [];
  }

  _mat(color, opacity, additive = false) {
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: !additive && opacity > 0.85, fog: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    m.userData.base = opacity;
    this.mats.push(m);
    return m;
  }

  _build(env) {
    const G = geos();
    const r = mulberry(env.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
    const fog = new THREE.Color(env.fog);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    // ---- capa lejana: manchas enormes y desenfocadas (un solo InstancedMesh de planos)
    {
      const n = 7;
      const mat = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, opacity: env.dark ? 0.55 : 0.7, depthWrite: false, fog: false });
      mat.userData.base = mat.opacity;
      this.mats.push(mat);
      const inst = new THREE.InstancedMesh(G.panel, mat, n);
      inst.frustumCulled = false;
      inst.renderOrder = -10;
      const data = [];
      for (let i = 0; i < n; i++) {
        const d = shellDir(r, env.blobSides);
        if (env.blobSides) d.x = Math.sign(d.x || 1) * Math.max(0.55, Math.abs(d.x));
        d.normalize();
        const s = lerp(90, 170, r());
        data.push({ p: d.multiplyScalar(lerp(230, 300, r())), s, ph: r() * TAU });
        inst.setColorAt(i, col.set(pick(env.blobs, r)));
      }
      this.items.push({ mesh: inst, kind: 'blobs', data });
      this.root.add(inst);
    }

    // ---- capa media: escenografía
    for (const L of env.layers) {
      const mat = this._mat(0xffffff, L.opacity ?? 0.8);
      const inst = new THREE.InstancedMesh(G[L.geo], mat, L.n);
      inst.frustumCulled = false;
      inst.renderOrder = -5;
      const data = [];
      for (let i = 0; i < L.n; i++) {
        const s = lerp(L.size[0], L.size[1], r());
        const q = new THREE.Quaternion();
        let p;
        if (L.place === 'tunnel') {
          const a = r() * TAU;
          const rad = L.geo === 'frame' ? 0 : lerp(26, 40, r());
          p = new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, -lerp(70, 260, i / L.n + r() * 0.05));
          if (L.geo === 'frame') q.setFromEuler(new THREE.Euler(0, 0, (i % 2) * 0.12));
          else q.setFromEuler(new THREE.Euler(r() * TAU, r() * TAU, r() * TAU));
        } else if (L.place === 'tunnelLines') {
          const a = r() * TAU, rad = lerp(18, 34, r());
          p = new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, -lerp(40, 260, r()));
          q.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
        } else if (L.place === 'concentric') {
          p = new THREE.Vector3((r() - 0.5) * 6, (r() - 0.5) * 6, -lerp(110, 260, i / L.n));
          q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.25, (r() - 0.5) * 0.25, r() * TAU));
        } else if (L.place === 'radial') {
          const a = (i / L.n) * TAU;
          const rad = lerp(55, 95, r());
          p = new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, -lerp(150, 230, r()));
          q.setFromEuler(new THREE.Euler(0, 0, a));
        } else {
          const d = shellDir(r, L.sides);
          p = d.multiplyScalar(lerp(85, 210, r()));
          if (L.upright) { p.y = lerp(-40, 30, r()); q.setFromEuler(new THREE.Euler(0, r() * TAU, 0)); }
          else if (L.flat) q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.3, r() * TAU, (r() - 0.5) * 0.3));
          else q.setFromEuler(new THREE.Euler(r() * TAU, r() * TAU, r() * TAU));
        }
        if (L.place === 'shell') {
          // zona de exclusión: fuera del cono central y lejos de cualquier cámara
          if (p.clone().normalize().angleTo(VIEW) < 0.3) p.x = Math.sign(p.x || 1) * Math.max(Math.abs(p.x), Math.abs(p.z) * 0.34 + 8);
          if (p.length() < 85) p.setLength(85);
        }
                const st = L.stretch ? lerp(L.stretch[0], L.stretch[1], r()) : 1;
        const scale = L.geo === 'line' ? new THREE.Vector3(s, 1.4, 1.4) : L.geo === 'column' || L.geo === 'hex' ? new THREE.Vector3(s, st * (L.geo === 'hex' ? s * 0.5 : 1), s) : new THREE.Vector3(s, s, s);
        // profundidad: lo lejano se funde con la neblina del entorno
        const far = Math.min(1, Math.max(0, (p.length() - 80) / 200));
        inst.setColorAt(i, col.set(pick(L.colors, r)).lerp(fog, far * 0.55));
        const axis = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
        if (L.geo === 'ring' || L.geo === 'fragment' || L.geo === 'frame' || L.geo === 'thickRing') axis.set(0, 0, 1);
        data.push({ p, q, scale, axis, spin: (L.spin || 0) * (0.6 + r() * 0.8) * (r() < 0.5 ? -1 : 1) * (L.spin < 0 ? -1 : 1), bob: (L.bob || 0) * (0.5 + r()), ph: r() * TAU, drift: L.drift || 0, z0: p.z });
      }
      this.items.push({ mesh: inst, kind: 'mid', L, data, pulse: !!L.pulse });
      this.root.add(inst);
    }

    // ---- cintas de energía (TubeGeometry, construidas una vez)
    if (env.ribbons) {
      const R = env.ribbons;
      for (let k = 0; k < R.n; k++) {
        const pts = [];
        const side = R.sides ? (k % 2 ? 1 : -1) : (k - (R.n - 1) / 2);
        const y0 = lerp(-30, 30, r()), z0 = -lerp(120, 200, r());
        for (let i = 0; i <= 10; i++) {
          const u = i / 10;
          pts.push(new THREE.Vector3(lerp(-170, 170, u), y0 + Math.sin(u * TAU * 1.2 + k) * 22 + side * 18, z0 + Math.cos(u * TAU + k) * 30));
        }
        if (R.sides) for (const p of pts) p.x = side * (60 + Math.abs(p.x) * 0.7), p.z -= Math.abs(p.x) * 0.1;
        const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, R.width * (env.dark ? 1 : 1.5), 6, false);
        const mat = this._mat(R.colors[k % R.colors.length], R.opacity, !!R.additive);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = -6;
        mesh.frustumCulled = false;
        this.items.push({ mesh, kind: 'ribbon', ownGeo: true, ph: r() * TAU, flow: !!R.flow, base: mesh.position.clone() });
        this.root.add(mesh);
      }
    }

    // ---- capa cercana: partículas en la periferia de la pantalla (espacio de cámara)
    if (env.particles) {
      const P = env.particles;
      const pos = new Float32Array(P.n * 3);
      const seeds = [];
      for (let i = 0; i < P.n; i++) {
        const sd = this._peripheral(r);
        seeds.push(sd);
        pos.set([sd.x, sd.y, sd.z], i * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({ color: P.color, size: P.size, map: dotTexture(), transparent: true, opacity: P.opacity, depthWrite: false, fog: false, blending: env.dark ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true });
      mat.userData.base = P.opacity;
      this.mats.push(mat);
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.renderOrder = 8;
      this.items.push({ mesh: pts, kind: 'particles', ownGeo: true, seeds, rush: !!P.rush });
      this.near.add(pts);
    }
  }

  /** Punto en espacio de cámara, lejos del rectángulo central donde se encastra. */
  _peripheral(r) {
    const z = -lerp(14, 36, r());
    const halfH = Math.tan((this.stage.camera.fov * Math.PI) / 360) * -z;
    const halfW = halfH * Math.max(0.45, this.stage.camera.aspect || 0.5);
    let x, y;
    for (let i = 0; i < 30; i++) {
      x = (r() * 2 - 1) * halfW * 1.1; y = (r() * 2 - 1) * halfH * 1.05;
      if (Math.abs(x) > halfW * 0.58 || Math.abs(y) > halfH * 0.62) break;
    }
    return { x, y, z, vx: (r() - 0.5) * 0.25, vy: 0.15 + r() * 0.35, ph: r() * TAU, halfW, halfH };
  }

  _applyMotion() {
    const off = this.motion === 0;
    for (const it of this.items) if (it.kind === 'particles') it.mesh.visible = !off;
  }

  /** Modo de juego actual: cambia cuánta energía tiene el entorno. */
  setMode(mode) { this.mode = mode; if (mode !== 'level') this.setStudio(null); }

  /**
   * Campaña: el fondo es el Estudio del taller del nivel (studios.js). Con un id que no es de la campaña
   * (o null) vuelve al entorno elegido por el jugador, que es el que usan el menú y el Infinito.
   */
  setStudio(levelId) {
    const ws = levelId ? locate(levelId)?.ws : null;
    const st = ws ? studioOf(ws.id) : null;
    if (st === this.studio) return;
    this.studio = st;
    for (const el of this.studioLayers || []) el.remove();
    this.studioLayers = null;
    if (!st) { this.set(this.prefs.env, true); return; }
    this._clear();
    this.studioPulse = 0;
    const bg = document.getElementById('bg');
    if (bg) {
      bg.style.background = studioCss(st);
      const layer = (background, opacity = 1) => {
        const el = document.createElement('div');
        el.style.cssText = `position:absolute;inset:0;pointer-events:none;background:${background};opacity:${opacity}`;
        bg.appendChild(el);
        return el;
      };
      this.studioLayers = [layer(studioVignette(st)), layer(studioGlow(st), 0)];
    }
    document.body.classList.remove('env-dark');
    document.documentElement.style.setProperty('--env-edge', st.top);
    this.stage.envFog = new THREE.Color(st.horizon);
    this.stage.targetFog = this.stage.envFog.clone();
  }

  /** Encastre (lo llama game.js tras seatFlourish): pulso de luz y velocidad en infinito; en campaña, la luz del estudio se aclara un instante. */
  pulse(strength = 1) {
    if (this.mode === 'endless') this.pulseV = Math.min(1.6, this.pulseV + 0.7 * strength);
    else if (this.studio) this.studioPulse = Math.min(1.2, this.studioPulse + 0.6 * strength);
  }

  setCombo(c) { this.energy = this.mode === 'endless' ? Math.min(1, c / 25) : 0; }

  _studioUpdate(dt) {
    this.studioPulse *= Math.exp(-dt * 2.4);
    const glow = this.studioLayers?.[1];
    if (!glow) return;
    const o = (this.motion ? Math.min(1, this.studioPulse * 0.5) : 0).toFixed(2);
    if (glow.style.opacity !== o) glow.style.opacity = o;
  }

  // ---------------------------------------------------------------- bucle (se congela con la pausa)
  update(dt, { building = false, cine = false } = {}) {
    if (this.studio) { this._studioUpdate(dt); return; }
    const mot = this.motion;
    const calm = this.mode === 'level' ? 0.55 : this.mode === 'menu' ? 0.7 : 1;
    this.pulseV *= Math.exp(-dt * 2.6);
    const speedT = (1 + this.energy * 1.4 + this.pulseV * 1.6) * calm;
    this.speed += (speedT - this.speed) * Math.min(1, dt * 3);
    this.t += dt * this.speed * mot;
    // durante los encastres la escenografía baja; en cinemáticas recupera intensidad
    this.intensityTarget = cine ? 1 : building ? (this.mode === 'level' ? 0.62 : 0.72) : 0.9;
    this.intensity += (this.intensityTarget - this.intensity) * Math.min(1, dt * 2.5);
    const glow = 1 + this.pulseV * 0.35 + this.energy * 0.2;
    // racha del Infinito: con cielo de noche la escenografía clara se retira (combo-drive.js)
    const dim = 1 - (this.backdrop || 0);
    for (const m of this.mats) m.opacity = Math.min(1, m.userData.base * this.intensity * dim * (m.blending === THREE.AdditiveBlending ? glow : 1));

    const t = this.t;
    const dummy = this._d || (this._d = new THREE.Object3D());
    const cam = this.stage.camera;
    for (const it of this.items) {
      if (it.kind === 'blobs') {
        it.data.forEach((b, i) => {
          dummy.position.copy(b.p);
          dummy.quaternion.copy(cam.quaternion); // siempre de frente
          const s = b.s * (1 + Math.sin(t * 0.07 + b.ph) * 0.06);
          dummy.scale.set(s, s, 1);
          dummy.updateMatrix();
          it.mesh.setMatrixAt(i, dummy.matrix);
        });
        it.mesh.instanceMatrix.needsUpdate = true;
      } else if (it.kind === 'mid') {
        const pulseScale = it.pulse ? 1 + this.pulseV * 0.06 : 1;
        it.data.forEach((d, i) => {
          dummy.position.copy(d.p);
          if (d.bob) dummy.position.y += Math.sin(t * 0.35 + d.ph) * d.bob;
          if (d.drift) {
            // avanza desde el fondo hacia la cámara y vuelve a empezar (siempre lejos del centro)
            let z = d.z0 + ((t * d.drift) % 200);
            if (z > -78) z -= 200;
            dummy.position.z = z;
          }
          dummy.quaternion.copy(d.q);
          if (d.spin) { this._q = this._q || new THREE.Quaternion(); this._q.setFromAxisAngle(d.axis, (t * d.spin * Math.PI) / 180); dummy.quaternion.multiply(this._q); }
          dummy.scale.copy(d.scale).multiplyScalar(pulseScale);
          dummy.updateMatrix();
          it.mesh.setMatrixAt(i, dummy.matrix);
        });
        it.mesh.instanceMatrix.needsUpdate = true;
      } else if (it.kind === 'ribbon') {
        it.mesh.position.y = Math.sin(t * 0.18 + it.ph) * 6;
        it.mesh.position.x = it.flow ? Math.sin(t * 0.11 + it.ph) * 14 : 0;
        it.mesh.rotation.z = Math.sin(t * 0.07 + it.ph) * 0.05;
      } else if (it.kind === 'particles') {
        if (mot === 0) continue;
        const a = it.mesh.geometry.attributes.position;
        it.seeds.forEach((s, i) => {
          let x = s.x + Math.sin(t * 0.3 + s.ph) * 0.6, y = s.y, z = s.z;
          if (it.rush) {
            z = -36 + ((s.ph * 5.7 + t * 9) % 24); // hacia la cámara, por los bordes
          } else {
            y = s.y + ((t * s.vy) % (s.halfH * 2.1));
            if (y > s.halfH * 1.05) y -= s.halfH * 2.1;
            // dentro del rectángulo central: se corre al costado
            if (Math.abs(x) < s.halfW * 0.58 && Math.abs(y) < s.halfH * 0.62) x = Math.sign(x || 1) * s.halfW * 0.6;
          }
          a.setXYZ(i, x, y, z);
        });
        a.needsUpdate = true;
      }
    }
  }
}
