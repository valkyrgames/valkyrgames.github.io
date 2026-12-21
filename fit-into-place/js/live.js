// Máquina viva: cada encastre hace algo en el momento (niveles).
//
// Hasta ahora la máquina cobraba vida recién en la cinemática final. Con esto, cada pieza que entra
// tiene una reacción corta, automática y válida para cualquier nivel:
//   1. GIRO: lo redondo (ruedas, engranajes, poleas, pernos, perillas) da una vuelta con impulso y
//      frena, como si se atornillara.
//   2. RALENTÍ: en las máquinas con motor (def.spinners), lo que ya está conectado a la fuente gira
//      despacio mientras se arma; cada pieza de la cadena suma movimiento.
// (Hubo una "chispa" de brillo con tics por la cadena de montaje: se sacó, lavaba los colores.)
//
// Regla de seguridad: nada de esto puede mover el zócalo de la pieza siguiente. Las reacciones
// duran menos que el respiro posterior al encastre (fase 'admire', que espera a que terminen) y
// vuelven EXACTO a su pose; el giro se saltea si la pieza siguiente se monta sobre esa pieza (o
// sobre algo montado en ella), y el ralentí se frena mientras vuela una pieza hacia un zócalo de la
// cadena.

import { ghostTools } from './tool-clash.js';
import * as THREE from 'three';
import { makeKit } from './live-kit.js';

export const LIVE = {
  spinDur: 0.62,     // s de la vuelta (arranca rápido y frena)
  round: 0.84,       // "redonda": la relación entre sus dos anchos alrededor del eje (1 = círculo)
  idle: 0.07,        // motor en ralentí (1 = el de la cinemática final)
};

const _q = new THREE.Quaternion();
const _z = new THREE.Vector3(0, 0, 1);
const easeOut3 = (u) => 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), 3);

export class LiveBuild {
  constructor(level) {
    this.L = level;
    this.spins = []; // { mesh, base, t }
    this.acts = [];  // momentos a medida del nivel (def.live[stepId]): { act, k, t }
    this.seen = new Map(); // cuántas veces pasó cada momento (las repetidas van cortas)
    this.slams = []; // herramienta que acompaña el toque de encastre (def.liveSlam)
    this.t = 0;
    this.roundCache = new WeakMap();
  }

  /** ¿Sigue alguna reacción en curso? (el respiro después del encastre la espera) */
  get busy() { return this.spins.length > 0 || this.acts.length > 0; }
  // (los golpes de toque no cuentan como "ocupado": duran lo mismo que el encastre)
  /** Cuánto puede esperar el respiro a las reacciones (un acto largo, como abrir una tapa, más). */
  get maxWait() { return Math.max(1.2, ...this.acts.map((x) => (x.act.dur || 0) + 0.2)); }

  // ------------------------------------------------------------ al encastrar
  onSeat(mesh, stepId) {
    // momento a medida del nivel (si lo tiene, reemplaza la vuelta genérica de esa pieza)
    const make = this.L.def.live && stepId && this.L.def.live[stepId];
    if (make) {
      this.L.game.input?.consumeTap?.(); // un toque viejo no saltea el momento recién empezado
      const k = makeKit(this.L, mesh);
      const act = make(k);
      if (act) { this.acts.push({ act, k, t: 0 }); return; }
    }
    // lo redondo da su vuelta (si la pieza siguiente no va montada sobre ella)
    if (this._isRound(mesh) && !this._carriesNext(mesh)) this.spins.push({ mesh, base: mesh.quaternion.clone(), t: 0 });
  }

  /** Redonda: simetría de giro declarada y huella casi circular y centrada alrededor de su eje. */
  _isRound(mesh) {
    if (this.roundCache.has(mesh)) return this.roundCache.get(mesh);
    let ok = false;
    const part = mesh.userData.part;
    if (part && part.sym > 0 && part.sym < 360 && part.plug && !part.plug.virtual && mesh.geometry) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const b = mesh.geometry.boundingBox; // marco de pieza: enchufe en el origen, eje +Z
      const ex = Math.max(Math.abs(b.min.x), Math.abs(b.max.x));
      const ey = Math.max(Math.abs(b.min.y), Math.abs(b.max.y));
      const cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2;
      const r = Math.max(ex, ey);
      ok = r > 0.05 && Math.min(ex, ey) / r >= LIVE.round && Math.hypot(cx, cy) < r * 0.12;
      if (ok) {
        // un cuadrado también tiene los dos anchos iguales: lo redondo no tiene "esquinas" más
        // lejos del eje que sus anchos (en un cuadrado llegan a √2)
        const P = mesh.geometry.attributes.position;
        let rmax = 0;
        for (let i = 0; i < P.count; i++) rmax = Math.max(rmax, Math.hypot(P.getX(i), P.getY(i)));
        ok = rmax <= r * 1.06;
      }
    }
    this.roundCache.set(mesh, ok);
    return ok;
  }

  /** ¿La pieza siguiente se monta sobre esta (o sobre algo que esta lleva)? */
  _carriesNext(mesh) {
    const L = this.L;
    const next = L.assembly && L.assembly.steps[L.si];
    if (!next) return false;
    let host;
    try { host = L.hostOf(next).mesh; } catch (_) { return true; } // ante la duda, quieta
    for (let p = host; p; p = p.parent) if (p === mesh) return true;
    return false;
  }

  // ------------------------------------------------------------ cada cuadro
  update(dt) {
    this.t += dt;
    this._updateSlams(dt);
    for (let i = this.acts.length - 1; i >= 0; i--) {
      const x = this.acts[i];
      x.t += dt;
      if (x.t >= x.act.dur) { x.act.end && x.act.end(x.k); this.acts.splice(i, 1); continue; }
      x.act.update && x.act.update(x.t, x.k);
      ghostTools(x.k.root); // lo tapado de la herramienta, en silueta
    }
    for (let i = this.spins.length - 1; i >= 0; i--) {
      const s = this.spins[i];
      s.t += dt;
      const u = s.t / LIVE.spinDur;
      if (u >= 1 || !s.mesh.parent) { s.mesh.quaternion.copy(s.base); this.spins.splice(i, 1); continue; }
      s.mesh.quaternion.copy(s.base).multiply(_q.setFromAxisAngle(_z, easeOut3(u) * Math.PI * 2));
    }
  }

  /** Corta todo y deja cada pieza en su pose (cambio de fase, salida del nivel). */
  /**
   * El toque del jugador ES el golpe: al tocar para encastrar, un mazo aparece levantado detrás de
   * la pieza (sobre su eje de entrada, que en pantalla está siempre en el mismo lugar) y la clava
   * justo cuando arranca el empujón. No agrega tiempo, no gira nada y no mueve la cámara.
   */
  _slamTool(stepId) {
    const d = this.L.def.liveSlam;
    return d && (typeof d === 'string' ? d : d[stepId]);
  }

  /** Mazo listo: la pieza espera en la boca y el mazo ya está levantado detrás, esperando el toque. */
  prepSlam(inc, stepId) {
    if (this._slamTool(stepId) !== 'mallet' || !inc || !inc.mesh) return;
    if (this.slams.some((s) => s.mesh === inc.mesh)) return;
    const s = this._makeMallet(inc.mesh);
    if (s) { s.state = 'ready'; this.slams.push(s); }
  }

  /** El toque: el mazo (listo o recién aparecido) baja y clava la pieza cuando arranca el empujón. */
  onSlam(inc, stepId) {
    if (this._slamTool(stepId) !== 'mallet' || !inc || !inc.mesh) return;
    let s = this.slams.find((x) => x.mesh === inc.mesh);
    if (!s) { s = this._makeMallet(inc.mesh); if (!s) return; this.slams.push(s); s.ang = -40; s.sc = 1; }
    s.state = 'strike'; s.t = 0; s.a0 = Math.min(-40, (s.ang ?? -40) - 14); s.hit = false; // toma un poco de envión
  }

  _makeMallet(mesh) {
    // el "lomo" de la pieza: su extremo más lejano sobre el eje de entrada (+Z de la pieza)
    const box = new THREE.Box3();
    mesh.updateWorldMatrix(true, true);
    const inv = mesh.matrixWorld.clone().invert();
    mesh.traverse((o) => {
      if (!o.isMesh || !o.geometry || o.name === 'ghostDepth' || o.name === 'ghostPlug') return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.union(o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
    });
    if (box.isEmpty()) return null;
    let sx = 0, sy = 0, n = 0;
    const g = mesh.geometry;
    if (g && g.attributes.position) {
      const P = g.attributes.position;
      for (let i = 0; i < P.count; i++) if (P.getZ(i) > box.max.z - 0.08) { sx += P.getX(i); sy += P.getY(i); n++; }
    }
    const back = [n ? sx / n : (box.min.x + box.max.x) / 2, n ? sy / n : (box.min.y + box.max.y) / 2, box.max.z];
    const size = box.getSize(new THREE.Vector3()).length();
    const f = Math.min(1.1, Math.max(0.35, size / 6));
    const k = makeKit(this.L, mesh);
    k.root = mesh; // el mazo vive pegado a la pieza: la acompaña mientras entra
    const m = k.mallet(back, null, { up: [0, 0, 1], len: 1.5 * f, r: 0.42 * f, handle: 2.6 * f });
    m.scale(0.001);
    return { m, k, mesh, t: 0, sc: 0, ang: -26, state: 'ready', hit: false };
  }

  _updateSlams(dt) {
    const W = 0.12; // = FEEL_LV.windup: el golpe cae cuando la pieza arranca a entrar
    for (let i = this.slams.length - 1; i >= 0; i--) {
      const s = this.slams[i];
      s.t += dt;
      const t = s.t;
      if (!s.mesh.parent || (s.state === 'strike' && t > 0.62) || (s.state === 'ready' && (!this.L.game.incoming || this.L.game.incoming.mesh !== s.mesh))) {
        s.m.dispose(); this.slams.splice(i, 1); continue;
      }
      if (s.state === 'ready') {
        // aparece y espera levantado, con un vaivén chico (listo para el toque)
        s.sc = Math.min(1, s.sc + dt / 0.18);
        s.ang = -26 + 3 * Math.sin(this.t * 5);
      } else {
        s.sc = t > 0.44 ? Math.max(0, 1 - (t - 0.44) / 0.16) : Math.min(1, s.sc + dt / 0.05);
        if (t < W) { const u = t / W; s.ang = s.a0 * (1 - u * u * u); }               // baja acelerando
        else if (t < W + 0.1) s.ang = 0;                                              // apoyado mientras entra
        else s.ang = -16 * Math.sin(Math.min(1, (t - W - 0.1) / 0.25) * Math.PI / 2); // rebota y se va
        if (!s.hit && t >= W) { s.hit = true; s.k.sound.knock(0, 1.1); }
      }
      s.m.scale(s.sc);
      s.m.swing(s.ang);
    }
  }

  /** Tocar la pantalla durante un momento lo termina ya (todo a su pose). */
  skip() {
    for (const x of this.acts) x.act.end && x.act.end(x.k);
    this.acts.length = 0;
    for (const sp of this.spins) sp.mesh.quaternion.copy(sp.base);
    this.spins.length = 0;
  }

  stop() {
    for (const s of this.slams) s.m.dispose();
    this.slams.length = 0;
    for (const x of this.acts) x.act.end && x.act.end(x.k);
    this.acts.length = 0;
    for (const s of this.spins) s.mesh.quaternion.copy(s.base);
    this.spins.length = 0;
  }

  // ------------------------------------------------------------ ralentí del motor
  /**
   * Cuánto motor mientras se arma: ralentí si ya hay algo conectado a la fuente. null = FRENO: el
   * zócalo de la pieza que sigue está montado en la cadena (no puede moverse ni un poco).
   */
  idleMotor() {
    const L = this.L;
    const sp = L.def.spinners;
    if (!sp || !sp.length) return 0;
    const live = this.drivenPrefix();
    if (live.length < 2) return 0;
    if (L.step) {
      let host;
      try { host = L.hostOf().mesh; } catch (_) { return null; }
      for (let p = host; p; p = p.parent) if (live.includes(p)) return null;
    }
    return LIVE.idle;
  }

  /** Mallas de los mecanismos conectados a la fuente: la lista de spinners hasta el primero que falta. */
  drivenPrefix() {
    const out = [];
    for (const s of this.L.def.spinners || []) {
      const m = this.L.asm[s.asm]?.parts[s.part];
      if (!m || !m.parent) break;
      out.push(m);
    }
    return out;
  }
}
