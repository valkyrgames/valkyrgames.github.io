// Lupa del encastre: un círculo en la pantalla con la boca del zócalo activo vista de frente (como
// si la miraras desde la pieza que llega) y la silueta del enchufe de esa pieza encima, girando con
// ella. Cuando coinciden, el borde se pone verde igual que en la escena. Sirve en los niveles cuya
// cámara mira la boca de costado (def.view.socketCam).
import * as THREE from 'three';
import { PATTERNS, CONNECTOR, plugOutline, socketOutline, period } from './connectors.js';

const D2R = Math.PI / 180;
const FOV = 26;
const LAYER = 1; // la silueta del enchufe solo se ve en la lupa

const GEO = new Map();
function shapeGeometry(pattern, hole) {
  const key = (hole ? 'h:' : 'p:') + pattern;
  let g = GEO.get(key);
  if (!g) {
    let P = (hole ? socketOutline : plugOutline)(PATTERNS[pattern].slots);
    let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }
    if (a < 0) P = P.slice().reverse();
    g = new THREE.ShapeGeometry(new THREE.Shape(P.map(([x, y]) => new THREE.Vector2(x, y))), 1);
    GEO.set(key, g);
  }
  return g;
}

export class SocketCam {
  constructor(game) {
    this.game = game;
    this.stage = game.stage;
    this.alpha = 0;
    this.rt = new THREE.WebGLRenderTarget(2, 2, { samples: 4 });
    this.cam = new THREE.PerspectiveCamera(FOV, 1, 0.05, 400);
    this.cam.layers.enable(LAYER);
    // silueta del enchufe (en el grupo de la estructura, como el borde del zócalo)
    this.plugMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.62, depthTest: false, depthWrite: false, fog: false });
    this.plug = new THREE.Mesh(new THREE.BufferGeometry(), this.plugMat);
    this.plug.layers.set(LAYER);
    this.plug.renderOrder = 30;
    this.plug.visible = false;
    this.plugKey = null;
    game.chain.group.add(this.plug);
    // la boca, oscura y nítida (en la lupa se ve aunque la escena la tenga tapada o con poca luz)
    this.holeMat = new THREE.MeshBasicMaterial({ color: 0x1b1638, depthTest: false, depthWrite: false, fog: false });
    this.hole = new THREE.Mesh(new THREE.BufferGeometry(), this.holeMat);
    this.hole.layers.set(LAYER);
    this.hole.renderOrder = 29;
    this.hole.visible = false;
    this.holeKey = null;
    game.chain.group.add(this.hole);
    // marca de orientación (piezas que entran en una sola posición aunque el conector tenga varias):
    // un puntito dorado en la boca y uno blanco en la pieza; cuando coinciden, va derecha
    const dot = (color, r, order) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, fog: false, transparent: true }));
      m.layers.set(LAYER); m.renderOrder = order; m.visible = false; game.chain.group.add(m); return m;
    };
    this.markHole = dot(0xffc21a, 0.2, 31);
    this.markPlug = dot(0xffffff, 0.13, 32);
    // capa de pantalla: el círculo con la imagen y un aro
    this.ui = new THREE.Scene();
    this.ortho = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
    this.discMat = new THREE.MeshBasicMaterial({ map: this.rt.texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(1, 72), this.discMat);
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.07, 72), this.ringMat);
    this.shadeMat = new THREE.MeshBasicMaterial({ color: 0x2a1f55, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    this.shade = new THREE.Mesh(new THREE.RingGeometry(1.06, 1.16, 72), this.shadeMat);
    this.shade.position.y = -0.04;
    this.box = new THREE.Group();
    this.box.add(this.shade, this.disc, this.ring);
    this.ui.add(this.box);
    this._v = new THREE.Vector3(); this._n = new THREE.Vector3(); this._u = new THREE.Vector3(); this._p = new THREE.Vector3();
    this._c = new THREE.Color();
  }

  /** ¿Se muestra ahora? Solo en los niveles que la piden, con una pieza en camino. */
  _want() {
    const g = this.game, inc = g.incoming;
    if (!(g.level && g.level.def.view && g.level.def.view.socketCam && g.state === 'playing' && inc && !inc.judged && g.level.phase === 'build')) return false;
    // asiento liso (sin dientes): no hay nada que alinear, la lupa no hace falta
    return !g.socketInfo(inc.host).virtual;
  }

  update(dt) {
    const g = this.game, inc = g.incoming;
    const want = this._want();
    this.alpha += ((want ? 1 : 0) - this.alpha) * Math.min(1, dt * (want ? 9 : 12));
    this.plug.visible = this.hole.visible = this.markHole.visible = this.markPlug.visible = false;
    if (this.alpha < 0.01) { this.alpha = want ? this.alpha : 0; return; }
    if (!inc || !g.level) return;
    const sk = g.socketInfo(inc.host);
    if (sk.virtual || !PATTERNS[inc.spec.plugPattern] || !PATTERNS[sk.pattern]) return;
    if (this.holeKey !== sk.pattern) { this.holeKey = sk.pattern; this.hole.geometry = shapeGeometry(sk.pattern, true); }
    this.hole.position.set(sk.pos.x, sk.pos.y, sk.pos.z + 0.015);
    this.hole.rotation.set(0, 0, -sk.angle * D2R);
    this.hole.scale.setScalar(sk.s || 1);
    this.hole.visible = true;
    // silueta del enchufe sobre la boca, girada como la pieza
    if (this.plugKey !== inc.spec.plugPattern) { this.plugKey = inc.spec.plugPattern; this.plug.geometry = shapeGeometry(this.plugKey, false); }
    const s = sk.s || 1;
    this.plug.position.set(sk.pos.x, sk.pos.y, sk.pos.z + 0.02);
    this.plug.rotation.set(0, 0, -inc.angle * D2R);
    this.plug.scale.setScalar(s);
    this.plug.visible = true;
    const fit = inc.spec.fitStep || 0;
    if (fit && !inc.spec.free && fit > period(inc.spec.plugPattern) + 0.5) {
      const R = CONNECTOR.coreR * 0.55 * s;
      const put = (m, deg, z) => { m.position.set(sk.pos.x + Math.cos(deg * D2R) * R, sk.pos.y + Math.sin(deg * D2R) * R, sk.pos.z + z); m.scale.setScalar(s); m.visible = true; };
      put(this.markHole, -sk.angle, 0.025);
      put(this.markPlug, -inc.angle, 0.03);
    }
    // cámara de la lupa: sobre el eje del zócalo, mirando la boca de frente
    const G = g.chain.group;
    G.updateWorldMatrix(true, false);
    const P = this._p.copy(sk.pos).applyMatrix4(G.matrixWorld);
    const N = this._n.set(0, 0, 1).transformDirection(G.matrixWorld);
    const gs = this._v.setFromMatrixScale(G.matrixWorld).x;
    const r = CONNECTOR.tipR * s * gs;
    const dist = r / (0.42 * Math.tan((FOV / 2) * D2R));
    this.cam.position.copy(P).addScaledVector(N, dist);
    // "arriba" en la lupa = lo que en la pantalla queda lejos de la cámara (como mirar el banco desde arriba)
    const cam = this.stage.camera;
    const U = this._u.copy(P).sub(cam.position);
    U.addScaledVector(N, -U.dot(N));
    if (U.lengthSq() < 1e-6) { U.set(0, 1, 0).applyQuaternion(cam.quaternion); U.addScaledVector(N, -U.dot(N)); }
    this.cam.up.copy(U.normalize());
    this.cam.lookAt(P);
    this.cam.near = Math.max(0.05, dist - r * 2.2); // lo que tapa la boca desde adelante queda afuera
    this.cam.far = dist + r * 60;
    this.cam.updateProjectionMatrix();
    // borde: el mismo color que el brillo del zócalo (rojo / verde)
    const rimOn = g.rimMat && g.rimMat.opacity > 0.4;
    this._c.setHex(0xffffff);
    if (rimOn) this._c.lerp(g.rimMat.color, 0.85);
    this.ringMat.color.copy(this._c);
  }

  /**
   * Dónde va el círculo: arriba a la derecha, debajo de la barra del nivel y del puntaje/combo, con el
   * mismo margen derecho que los botones; tamaño según la pantalla y nunca fuera de ella. Se mide del
   * DOM cada tanto (no en cada fotograma).
   */
  _layout(W, H) {
    const now = performance.now();
    if (this._lay && this._lay.W === W && this._lay.H === H && now - this._lay.at < 400) return this._lay;
    const cv = this.stage.renderer.domElement.getBoundingClientRect();
    const rect = (id) => { const e = document.getElementById(id); if (!e) return null; const b = e.getBoundingClientRect(); return b.width || b.height ? b : null; };
    let top = 10, right = W - 14;
    const bar = rect('lvhud');
    if (bar) {
      top = Math.max(top, bar.bottom - cv.top);
      const kids = [...document.getElementById('lvhud').children].map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0);
      if (kids.length) right = Math.min(right, Math.max(...kids.map((b) => b.right)) - cv.left);
    }
    for (const id of ['score', 'combo']) { const b = rect(id); if (b && b.bottom - cv.top < H * 0.3) top = Math.max(top, b.bottom - cv.top); }
    top += 10;
    const ring = 1.16; // el aro de sombra sobresale del disco
    let rad = Math.max(40, Math.min(120, Math.min(W, H) * 0.16));
    rad = Math.min(rad, (H * 0.5 - top) / (2 * ring), (W * 0.42) / (2 * ring)); // no come más que media pantalla
    rad = Math.max(28, Math.round(rad));
    const cx = Math.min(right - rad * ring, W - 6 - rad * ring);
    const cy = Math.min(top + rad * ring, H - 6 - rad * ring);
    this._lay = { W, H, at: now, rad, cx: Math.max(rad * ring + 6, cx), cy: Math.max(rad * ring + 6, cy) };
    return this._lay;
  }

  render() {
    if (this.alpha < 0.01) return;
    const g = this.game, inc = g.incoming;
    const R = this.stage.renderer;
    const size = R.getSize(this._v);
    const W = size.x, H = size.y;
    const pr = R.getPixelRatio();
    const L = this._layout(W, H);
    const rad = L.rad;
    const px = Math.max(64, Math.round(rad * 2 * pr));
    if (this.rt.width !== px) this.rt.setSize(px, px);
    // la boca, sin la pieza que llega (tapa la vista)
    const vis = inc && inc.mesh ? inc.mesh.visible : null;
    if (inc && inc.mesh) inc.mesh.visible = false;
    const prevT = R.getRenderTarget();
    const cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha();
    const bg = this.stage.scene.background;
    this.stage.scene.background = null;
    R.setRenderTarget(this.rt);
    R.setClearColor(0xf6efe4, 1);
    R.clear(true, true, true);
    R.render(this.stage.scene, this.cam);
    R.setRenderTarget(prevT);
    R.setClearColor(cc, ca);
    this.stage.scene.background = bg;
    if (inc && inc.mesh) inc.mesh.visible = vis;
    // el círculo arriba a la derecha, debajo del marcador (marco de la capa: y hacia arriba)
    this.ortho.left = 0; this.ortho.right = W; this.ortho.top = H; this.ortho.bottom = 0;
    this.ortho.updateProjectionMatrix();
    const a = this.alpha, k = 0.8 + 0.2 * a;
    this.box.position.set(L.cx, H - L.cy, 0);
    this.box.scale.setScalar(rad * k);
    this.discMat.opacity = a; this.ringMat.opacity = a; this.shadeMat.opacity = 0.18 * a;
    const auto = R.autoClear;
    R.autoClear = false;
    R.clearDepth();
    R.render(this.ui, this.ortho);
    R.autoClear = auto;
  }
}
