// Efectos con pool fijo (sin asignaciones por frame): chispas/confeti instanciados
// y anillos de destello. Todo sutil: el protagonista es el encastre.

import * as THREE from 'three';

const MAX_PARTICLES = 220;
const dummy = new THREE.Object3D();
const col = new THREE.Color();

export class Effects {
  constructor(scene) {
    const geo = new THREE.OctahedronGeometry(0.07, 0);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0, emissive: 0x222222 });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) this.mesh.setColorAt(i, col.set(0xffffff));
    scene.add(this.mesh);
    this.p = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.p.push({ alive: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), rot: new THREE.Euler(), spin: new THREE.Vector3(), life: 0, max: 1, size: 1, drag: 2, grav: 0 });
    }
    this.cursor = 0;

    // anillos de destello (planos, aditivos)
    this.rings = [];
    const rgeo = new THREE.RingGeometry(0.92, 1.0, 64);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(rgeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.visible = false;
      m.userData = { t: 0, dur: 0.4, from: 1, to: 2, op: 1 };
      scene.add(m);
      this.rings.push(m);
    }
  }

  _spawn(o) {
    const idx = this.cursor;
    const p = this.p[idx];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    p.alive = true;
    this._spawned = true;
    p.pos.copy(o.pos);
    p.vel.copy(o.vel);
    p.rot.set(Math.random() * 6, Math.random() * 6, 0);
    p.spin.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18, 0);
    p.life = 0;
    p.max = o.life;
    p.size = o.size;
    p.drag = o.drag ?? 2.5;
    p.grav = o.grav ?? -5;
    this.mesh.setColorAt(idx, col.set(o.color));
    this.mesh.instanceColor.needsUpdate = true;
  }

  /** Destello radial en el plano del zócalo. kind: perfect | good | miss */
  burst(kind, center, colors, combo = 0) {
    const n = kind === 'perfect' ? 14 + Math.min(combo, 20) : kind === 'good' ? 10 : 8;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = kind === 'perfect' ? 2.6 + Math.random() * 2.4 : kind === 'good' ? 1.6 + Math.random() * 2.2 : 1 + Math.random() * 1.5;
      const r = 1.25;
      const pos = new THREE.Vector3(center.x + Math.cos(a) * r, center.y + Math.sin(a) * r, center.z + 0.05);
      const vel = new THREE.Vector3(Math.cos(a) * sp, Math.sin(a) * sp, 0.6 + Math.random() * 1.5);
      const color = kind === 'miss' ? '#C9C2D6' : kind === 'good' ? (Math.random() < 0.6 ? '#FFB347' : '#FFE08A') : colors[i % colors.length];
      this._spawn({ pos, vel, life: 0.35 + Math.random() * 0.3, size: kind === 'good' ? 0.6 : 0.8 + Math.random() * 0.6, color, grav: kind === 'miss' ? -6 : -3.5, drag: 3.2 });
    }
  }

  /** Polvillo fino que se abre en el plano de la unión al asentar (niveles). r: radio de la boca. */
  dust(center, r = 0.8, n = 18) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.3;
      const sp = (1.4 + Math.random() * 1.6) * Math.max(0.4, r);
      const pos = new THREE.Vector3(center.x + Math.cos(a) * r, center.y + Math.sin(a) * r, center.z + 0.02);
      const vel = new THREE.Vector3(Math.cos(a) * sp, Math.sin(a) * sp, 0.3 + Math.random() * 0.6);
      this._spawn({ pos, vel, life: 0.3 + Math.random() * 0.25, size: (0.35 + Math.random() * 0.3) * Math.max(0.5, r), color: ['#1EE8B6', '#8B4DFF', '#FFC21A', '#FFFFFF'][i % 4], grav: -1.5, drag: 5 });
    }
  }

  /** Chispas puntuales (roce de un GOOD). Ángulos antihorarios desde +X (convención de piezas). */
  sparks(center, anglesDeg, radius = 0.85) {
    for (const aDeg of anglesDeg) {
      const a = aDeg * Math.PI / 180;
      for (let i = 0; i < 4; i++) {
        const pos = new THREE.Vector3(center.x + Math.cos(a) * radius, center.y + Math.sin(a) * radius, center.z + 0.05);
        const vel = new THREE.Vector3(Math.cos(a) * 2 + (Math.random() - 0.5) * 2, Math.sin(a) * 2 + (Math.random() - 0.5) * 2, 1 + Math.random());
        this._spawn({ pos, vel, life: 0.22 + Math.random() * 0.15, size: 0.45, color: Math.random() < 0.5 ? '#FFD36B' : '#FFFFFF', grav: -8, drag: 2 });
      }
    }
  }

  /** soft: aparece y se apaga suave (sin destello inicial) y frena al llegar. */
  ring(center, { color = 0xffffff, from = 1.0, to = 1.9, dur = 0.38, opacity = 0.9, solid = false, soft = false } = {}) {
    const m = this.rings.find((r) => !r.visible) || this.rings[0];
    m.visible = true;
    m.position.copy(center);
    m.material.color.set(color);
    // solid: mezcla normal (el aditivo no se ve sobre fondos claros)
    const blend = solid ? THREE.NormalBlending : THREE.AdditiveBlending;
    if (m.material.blending !== blend) { m.material.blending = blend; m.material.needsUpdate = true; }
    m.userData = { t: 0, dur, from, to, op: opacity, soft };
    m.scale.setScalar(from);
  }

  update(dt) {
    let alive = 0;
    // sin partículas vivas no hay nada que mover ni que subir a la GPU (solo los anillos)
    if (this._idle && !this._spawned) { this._updateRings(dt); return; }
    this._spawned = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.p[i];
      if (!p.alive) {
        dummy.scale.setScalar(0);
        dummy.updateMatrix();
        this.mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      p.life += dt;
      if (p.life >= p.max) {
        p.alive = false;
        continue;
      }
      alive++;
      p.vel.multiplyScalar(Math.exp(-p.drag * dt));
      p.vel.y += p.grav * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.rot.x += p.spin.x * dt;
      p.rot.y += p.spin.y * dt;
      const k = 1 - p.life / p.max;
      dummy.position.copy(p.pos);
      dummy.rotation.copy(p.rot);
      dummy.scale.setScalar(p.size * (0.3 + 0.7 * k));
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }
    this.mesh.count = MAX_PARTICLES;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = alive > 0;
    this._idle = alive === 0;
    this._updateRings(dt);
  }

  _updateRings(dt) {
    for (const r of this.rings) {
      if (!r.visible) continue;
      const u = r.userData;
      u.t += dt;
      const k = Math.min(1, u.t / u.dur);
      const e = u.soft ? 1 - Math.pow(1 - k, 4) : 1 - Math.pow(1 - k, 3);
      r.scale.setScalar(u.from + (u.to - u.from) * e);
      r.material.opacity = u.soft ? u.op * Math.sin(Math.min(1, k * 1.6) * Math.PI / 2) * Math.pow(1 - k, 1.5) : u.op * (1 - k) * (1 - k);
      if (k >= 1) r.visible = false;
    }
  }
}
