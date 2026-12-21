// La estructura ensamblada: una cadena RÍGIDA de piezas sobre un eje que se aleja (-Z).
// El zócalo libre (frente) queda siempre en z≈0; al encastrar, la cadena "traga"
// la pieza y se desliza hacia atrás.
//
// Regla de oro: las piezas encastradas nunca se mueven entre sí. Cada una queda exactamente
// a `len` de la anterior y con el mismo giro que su zócalo: cualquier curvatura, onda o giro
// relativo abriría huecos o metería el enchufe en la pared. Todo el movimiento (retroceso por
// el golpe, sacudón por error, vaivén) se aplica al grupo entero.

import { CONFIG } from './config.js';
import * as THREE from 'three';
import { disposeTree } from './parts.js';
import { PALETTE as FAM } from './snap-pieces.js';
import { SummaryView, SUMMARY_MAX } from './endless/summary.js';

const D2R = Math.PI / 180;

export class Chain {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.pieces = []; // [0] = frente
    this.roll = 0; // giro propio de la estructura (grados)
    this.shift = 0; // desplazamiento animado tras encastrar
    this.shiftVel = 0;
    this.tilt = new THREE.Vector2();
    this.tiltVel = new THREE.Vector2();
    this.recoil = 0;
    this.recoilVel = 0;
    this.maxVisible = 48;
    this.frontSquash = 0;
    this.squashVel = 0;
    this.time = 0;
    // cola liberada (Infinito): piezas que ya no se dibujaban y se sacaron de la escena
    this.trimmed = 0;
    this.trimmedLen = 0;
    // registro compacto de la cola liberada (para la vista final): acotado a SUMMARY_MAX entradas;
    // lo más viejo se resume en una columna (tailCol = su largo)
    this.tailLog = [];
    this.tailCol = 0;
    this.tailView = null;
    this._wheelsWaiting = [];
  }

  /** Largo total armado (incluye la cola ya liberada). */
  get length() {
    return this.trimmedLen + this.visibleLength;
  }

  /** Largo de lo que sigue en la escena. */
  get visibleLength() {
    return this.pieces.reduce((a, p) => a + p.len, 0);
  }

  /**
   * Libera la cola: las piezas más allá de `keep` (que ya no se dibujaban por maxVisible) salen de
   * la escena y sueltan su geometría. Los materiales son compartidos y no se tocan. Devuelve cuántas.
   */
  trimTail(keep) {
    let n = 0;
    while (this.pieces.length > keep) {
      const p = this.pieces.pop();
      this.logTail(p);
      this.group.remove(p.mesh);
      p.mesh.traverse((o) => { o.userData.trimmed = true; });
      disposeTree(p.mesh);
      p.mesh = null;
      this.trimmedLen += p.len;
      this.trimmed++;
      n++;
    }
    return n;
  }

  clear() {
    for (const p of this.pieces) {
      this.group.remove(p.mesh);
      // las piezas de máquina llevan hijos (ruedas montadas en ejes laterales, coronas)
      p.mesh.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    }
    this.pieces = [];
    this.trimmed = 0;
    this.trimmedLen = 0;
    this.tailLog = [];
    this.tailCol = 0;
    this._wheelsWaiting = [];
    if (this.tailView) { this.tailView.dispose(); this.tailView = null; }
    this.shift = 0;
    this.shiftVel = 0;
    this.roll = 0;
  }

  /** La pieza del frente (su collar es el zócalo activo). */
  get front() {
    return this.pieces[0];
  }

  /** Ángulo de mundo del zócalo activo (grados). */
  socketAngle() {
    const f = this.front;
    return this.roll + f.roll;
  }

  /** Agrega una pieza al frente. roll = ángulo absoluto de mundo en el que quedó. */
  attach(mesh, spec, worldRoll, { animate = true } = {}) {
    const len = spec.len;
    const piece = { mesh, spec, len, roll: worldRoll - this.roll };
    if (mesh.parent !== this.group) this.group.add(mesh);
    this.pieces.unshift(piece);
    if (animate) this.shift += len; // el frente nuevo arranca adelante y se desliza a z=0
    return piece;
  }

  /** Guarda lo mínimo de una pieza que sale de la escena: tipo, colores, giro y altura desde la base. */
  logTail(p) {
    const sp = p.spec;
    const rec = { k: sp.kind, b: this.trimmedLen, len: p.len, roll: p.roll, c: FAM[sp.main] ?? 0xffffff, a: FAM[sp.accent] ?? 0xffffff, w: null };
    // ruedas montadas en los ejes laterales de una placa (son hijas de la placa)
    if (sp.kind === 'gearFrame') {
      rec.w = [];
      for (const ch of p.mesh.children) if (ch.isMesh) rec.w.push([ch.position.x, ch.position.y, ch.position.z, ch.rotation.z]);
      if (rec.w.length) this._wheelsWaiting.push(rec);
    }
    // el color de las ruedas laterales es el de la rueda central del mismo módulo (viene después)
    if (sp.kind === 'gearWheel') { for (const r of this._wheelsWaiting) r.wc = rec.a; this._wheelsWaiting = []; }
    this.tailLog.push(rec);
    while (this.tailLog.length > SUMMARY_MAX / 2) { const o = this.tailLog.shift(); this.tailCol = o.b + o.len; }
  }

  /**
   * Vista final: la cola liberada vuelve como siluetas livianas (instancias), en el mismo lugar y
   * con el mismo giro que tenían. Nunca reconstruye piezas detalladas.
   */
  showTail() {
    if (!this.tailLog.length && !this.tailCol) return null;
    if (!this.tailView) this.tailView = new SummaryView(this.group);
    const v = this.tailView;
    v.clear();
    const T = this.length;
    const M = new THREE.Matrix4(), R = new THREE.Matrix4(), S = new THREE.Matrix4(), W = new THREE.Matrix4();
    const place = (r) => M.makeTranslation(0, 0, -(T - r.b)).multiply(R.makeRotationZ(-(this.roll + r.roll) * D2R));
    for (const r of this.tailLog) {
      place(r);
      if (r.k === 'gearFrame') {
        v.add('frame', M, r.c);
        for (const [x, y, z, rz] of r.w || []) v.add('wheel', W.copy(M).multiply(S.makeTranslation(x, y, z)).multiply(R.makeRotationZ(rz)), r.wc ?? r.a);
      } else if (r.k === 'gearWheel') v.add('wheel', W.copy(M), r.a);
      else v.add('round', W.copy(M).multiply(S.makeScale(r.k === 'base' ? 1.15 : 1.0, r.k === 'base' ? 1.15 : 1.0, r.len)), r.c);
    }
    v.commit();
    if (this.tailCol > 0) v.setColumn(new THREE.Matrix4().makeTranslation(0, 0, -T), this.tailCol, 0xb9b3d6);
    return v;
  }

  /** Golpe de encastre: el conjunto entero retrocede un poco y vuelve (velocidad en u/s). */
  impact(vel = 1) {
    this.recoilVel -= vel;
  }

  shake(strength = 1) {
    this.tiltVel.x += (Math.random() < 0.5 ? -1 : 1) * 0.5 * strength;
    this.tiltVel.y += (Math.random() < 0.5 ? -1 : 1) * 0.35 * strength;
  }

  update(dt, { cullTail = true } = {}) {
    this.time += dt;
    // resortes integrados con subpasos fijos (estables aunque el frame venga lento)
    const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / steps;
    const w = 2 * Math.PI / CONFIG.feel.chainSlideTime;
    const ks = CONFIG.feel.settleStiffness, kd = CONFIG.feel.settleDamping;
    for (let k = 0; k < steps; k++) {
      // deslizamiento hacia atrás: críticamente amortiguado
      this.shiftVel += (-w * w * 0.25 * this.shift - w * this.shiftVel) * h;
      this.shift += this.shiftVel * h;
      // retroceso del conjunto por el golpe de encastre (entra a presión y vuelve)
      this.recoilVel += (-ks * this.recoil - kd * this.recoilVel) * h;
      this.recoil += this.recoilVel * h;
      // sacudón por error (inclinación de todo el conjunto alrededor del frente)
      this.tiltVel.x += (-140 * this.tilt.x - 9 * this.tiltVel.x) * h;
      this.tiltVel.y += (-140 * this.tilt.y - 9 * this.tiltVel.y) * h;
      this.tilt.x += this.tiltVel.x * h;
      this.tilt.y += this.tiltVel.y * h;
      // asentamiento: compresión mínima de la pieza recién encastrada
      this.squashVel += (-ks * this.frontSquash - kd * this.squashVel) * h;
      this.frontSquash += this.squashVel * h;
    }
    if (Math.abs(this.shift) < 1e-4 && Math.abs(this.shiftVel) < 1e-3) this.shift = this.shiftVel = 0;
    // vaivén lentísimo del conjunto: le da vida sin separar piezas
    const sway = CONFIG.chain.sway;
    this.group.rotation.set(this.tilt.x * 0.06 + Math.sin(this.time * 0.31) * 0.012 * sway, this.tilt.y * 0.06 + Math.cos(this.time * 0.23) * 0.016 * sway, 0);
    this.group.position.z = this.recoil;

    let d = -this.shift;
    for (let i = 0; i < this.pieces.length; i++) {
      const pc = this.pieces[i];
      d += pc.len; // distancia del origen (cara trasera) de esta pieza al frente
      const m = pc.mesh;
      if (cullTail && i > this.maxVisible) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(0, 0, -d);
      m.rotation.set(0, 0, -(this.roll + pc.roll) * D2R);
      // la pieza recién encastrada se comprime apenas desde su cara trasera (que no se mueve):
      // el enchufe adentro del zócalo engorda menos que la holgura, así que nunca toca la pared
      if (i === 0 && this.frontSquash !== 0) {
        const q = Math.max(-0.05, Math.min(0.05, this.frontSquash));
        m.scale.set(1 + q * 0.2, 1 + q * 0.2, 1 - q);
      } else m.scale.set(1, 1, 1);
      m.castShadow = i < 7;
    }
  }
}
