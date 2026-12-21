// MÁQUINA MODULAR del modo infinito.
//
// La estructura deja de ser una pila de piezas sueltas: se arma una máquina, módulo por módulo.
// Cada módulo es un dato (MODULES) que dice:
//   - qué piezas lleva y en qué orden (steps)
//   - dónde va cada una (host): en la COLUMNA (el eje central, como siempre) o en un ZÓCALO
//     LATERAL de una pieza ya puesta del mismo módulo (slot)
//   - qué partes se mueven al completarlo (ring: fase y sentido de giro)
//   - cuál es su salida (exit): el zócalo donde nace el módulo siguiente
// El jugador hace siempre lo mismo (girar, alinear, encastrar): el juego decide dónde va cada pieza.
//
// Crecimiento: los módulos se apilan sobre la columna (opción D del brief: secciones sobre un
// eje que se aleja, con vista general periódica). Ver README.

import { PATTERNS, period } from './connectors.js';
import { RING_Z } from './machine-pieces.js';

// Paletas por módulo (colores de la familia aprobada). Rotan de un módulo al siguiente.
const GEAR_PALETTES = [
  { frame: 'violet', frameAccent: 'white', hub: 'white', ring: 'yellow', coupling: 'sky', couplingAccent: 'yellow' },
  { frame: 'teal', frameAccent: 'white', hub: 'white', ring: 'coral', coupling: 'yellow', couplingAccent: 'violet' },
  { frame: 'sky', frameAccent: 'white', hub: 'white', ring: 'orange', coupling: 'violet', couplingAccent: 'yellow' },
  { frame: 'coral', frameAccent: 'white', hub: 'white', ring: 'yellow', coupling: 'teal', couplingAccent: 'white' },
];

export const MODULES = {
  gears: {
    id: 'gears',
    name: 'Engranajes',
    palettes: GEAR_PALETTES,
    steps: [
      // 1. placa con dos ejes laterales (columna)
      { id: 'frame', kind: 'gearFrame', host: 'spine', colors: ['frame', 'frameAccent'], slots: ['R', 'L'] },
      // 2. rueda central (columna): gira libre sobre su buje y mueve a las otras dos
      { id: 'sun', kind: 'gearWheel', host: 'spine', colors: ['hub', 'ring'], ring: { phase: 0, dir: 1 } },
      // 3-4. ruedas laterales en los ejes de la placa; engranan con la central
      { id: 'right', kind: 'gearWheel', host: { step: 'frame', slot: 'R' }, colors: ['hub', 'ring'], closed: true, ring: { phase: 15, dir: -1 } },
      { id: 'left', kind: 'gearWheel', host: { step: 'frame', slot: 'L' }, colors: ['hub', 'ring'], closed: true, ring: { phase: 15, dir: -1 } },
      // 5. acople de salida (columna): cierra el módulo y deja el zócalo del siguiente
      { id: 'exit', kind: 'coupling', host: 'spine', colors: ['coupling', 'couplingAccent'], exit: true },
    ],
    spinSpeed: 110, // °/s de la rueda central ya en marcha
  },
};

// Secuencia de módulos. Por ahora solo existe el de engranajes: se repite.
export const SEQUENCE = ['gears'];

/**
 * Zócalo de salida: la placa del módulo siguiente es simétrica a 180°, así que el zócalo donde
 * se apoya tiene que tener período ≥ 180° para que el juego pueda orientar sus brazos.
 */
export function exitPatternOK(name) {
  return period(name) >= 180;
}

export class Machine {
  constructor() {
    this.modules = []; // solo los módulos recientes (los viejos se sueltan con prune)
    this.created = 0; // módulos creados en la partida (índice de paleta y de secuencia)
    this.cur = null;
    this.spread = 0; // ángulo (en el plano del grupo) que más ancho se ve en pantalla
  }

  reset() {
    this.modules = [];
    this.created = 0;
    this.cur = null;
    this.startModule();
  }

  get count() {
    return this.created;
  }

  /**
   * Suelta los módulos viejos cuyas piezas ya salieron de la escena (Chain.trimTail): dejan de
   * animarse y de guardar referencias a mallas liberadas. Conserva siempre los `keep` más nuevos.
   */
  prune(keep = 12) {
    while (this.modules.length > keep) {
      const m = this.modules[0];
      const alive = Object.values(m.parts).some((p) => p.mesh && !p.mesh.userData.trimmed);
      if (alive) break;
      for (const k in m.parts) { m.parts[k].mesh = null; m.parts[k].piece = null; }
      m.parts = null; m.rings = null;
      this.modules.shift();
    }
  }

  startModule() {
    const index = this.created++;
    // La Máquina Imposible elige el módulo con su generador (pickDef); el clásico, con SEQUENCE
    const def = this.pickDef ? this.pickDef(index) : MODULES[SEQUENCE[index % SEQUENCE.length]];
    const mod = {
      def,
      index,
      stepIndex: 0,
      palette: def.palettes[index % def.palettes.length],
      parts: {}, // id del paso -> { mesh, spec, piece }
      rings: [],
      armDeg: 0,
      active: false,
      spin: 0,
      speed: 0,
      t: 0,
    };
    this.modules.push(mod);
    this.cur = mod;
    return mod;
  }

  get step() {
    return this.cur.def.steps[this.cur.stepIndex];
  }

  /** Dónde va la pieza actual: null = columna; si no, { part, slot } del módulo en curso. */
  host() {
    const st = this.step;
    if (st.host === 'spine') return null;
    const part = this.cur.parts[st.host.step];
    const slot = part.mesh.userData.slots.find((s) => s.id === st.host.slot);
    return { part, slot };
  }

  /** Arma el spec de la pieza actual. pick(k) elige un patrón de zócalo k encastres más adelante. */
  makeSpec(index, plugPattern, hostAngle, pick, clearanceAt) {
    const mod = this.cur;
    const st = this.step;
    const pal = mod.palette;
    const spec = {
      index, kind: st.kind, main: pal[st.colors[0]], accent: pal[st.colors[1]], plugPattern,
      collarPattern: null, clearance: 0, module: mod.index, step: st.id, opts: {},
    };
    if (st.kind === 'gearFrame') {
      // los brazos quedan siempre a lo ancho de la pantalla: el zócalo donde se apoya es
      // simétrico a 180° y la placa también, así que cualquier encastre válido da la misma vista
      const armDeg = this.spread + hostAngle;
      mod.armDeg = armDeg;
      spec.collarPattern = pick(1); // zócalo central (rueda central)
      spec.clearance = clearanceAt(spec.collarPattern, 1);
      const sp = [pick(2), pick(3)];
      spec.opts = { armDeg, slotPatterns: sp };
      spec.slotClearance = sp.map((p, i) => clearanceAt(p, 2 + i));
    } else if (st.exit) {
      spec.collarPattern = pick(1, exitPatternOK);
      spec.clearance = clearanceAt(spec.collarPattern, 1);
    } else if (!st.closed) {
      // la rueda central: su zócalo lo usa el acople de salida, 3 encastres después
      spec.collarPattern = pick(3);
      spec.clearance = clearanceAt(spec.collarPattern, 3);
    }
    if (mod.extraOpts) spec.opts = { ...spec.opts, ...mod.extraOpts };
    return spec;
  }

  /** Recién creada la malla: deja la corona en la fase que engrana con sus vecinas. */
  prepareMesh(mesh) {
    const st = this.step;
    const ring = mesh.userData.ring;
    if (ring && st.ring) {
      ring.userData.base = ((this.cur.armDeg + st.ring.phase) * Math.PI) / 180;
      ring.userData.dir = st.ring.dir;
      ring.userData.rate = st.ring.rate ?? 1;
      ring.rotation.z = ring.userData.base;
    }
  }

  /** La pieza quedó encastrada. Devuelve { completed, module }. */
  seated(mesh, spec, piece) {
    const mod = this.cur;
    const st = this.step;
    mod.parts[st.id] = { mesh, spec, piece };
    if (mesh.userData.ring) mod.rings.push(mesh.userData.ring);
    if (st.id === 'frame') {
      // los zócalos laterales guardan su patrón y su tolerancia
      mesh.userData.slots.forEach((s, i) => { s.clearance = spec.slotClearance[i]; });
    }
    mod.stepIndex++;
    if (mod.stepIndex >= mod.def.steps.length) {
      mod.active = true;
      mod.t = 0;
      this.startModule();
      return { completed: true, module: mod };
    }
    return { completed: false, module: mod };
  }

  /** Partes móviles: cada módulo completo sigue andando. */
  update(dt) {
    // rendimiento: solo los 2 módulos más nuevos proyectan sombra (el resto queda lejos y chico)
    const old = this.modules.length - 3;
    if (old >= 0 && !this.modules[old].noShadow && this.modules[old].active && this.modules[old].parts) {
      const m = this.modules[old];
      m.noShadow = true;
      for (const id in m.parts) m.parts[id].mesh.traverse((o) => { if (o.isMesh && o !== m.parts[id].mesh) o.castShadow = false; });
    }
    for (const mod of this.modules) {
      if (!mod.active || !mod.rings) continue;
      mod.t += dt;
      // arranque de motor: acelera en ~0.9 s con un pequeño exceso
      const target = mod.def.spinSpeed;
      mod.speed += (target - mod.speed) * Math.min(1, dt * 3.2);
      mod.spin += mod.speed * dt;
      const a = (mod.spin * Math.PI) / 180;
      for (const r of mod.rings) {
        if (!r.parent || !r.parent.visible) continue;
        r.rotation.z = r.userData.base + r.userData.dir * (r.userData.rate ?? 1) * a;
      }
    }
  }

  debug() {
    const m = this.cur;
    return { modules: this.created - 1, live: this.modules.length, current: m ? { def: m.def.id, step: m.stepIndex, stepId: this.step?.id } : null, active: this.modules.filter((x) => x.active).length };
  }
}

export { RING_Z, PATTERNS };
