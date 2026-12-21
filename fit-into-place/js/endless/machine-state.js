// Estado lógico y generador de La Máquina Imposible (fase 2). Sin three.js: se prueba en node.
//
// La máquina es una lista de registros livianos { id, type, F (marco), boxes (mundo), ports }.
// Lo caro (mallas, animaciones) lo pone la vista en fases siguientes, solo para lo cercano.
//
// Rendimiento acotado del lado lógico:
//   - grilla FINA (celdas de 4 u) solo con los últimos WINDOW módulos: choques exactos, acotada;
//   - módulos más viejos pasan a una grilla GRUESA (celdas de 8 u, solo "ocupado"): choques
//     conservadores y memoria mínima por módulo (resumen por regiones);
//   - puertos candidatos: los libres de los últimos FRONT módulos + una reserva FIFO de SPARE;
//   - los registros viejos sueltan sus cajas y puertos (keepHistory = false): queda { id, type, F }.
//
// Generación (cada vez que se completa un módulo):
//   1. sortea el tipo entre los desbloqueados (pesos, sin repetir el anterior, máx. 2 en 5);
//   2. prueba cada puerto candidato × 4 giros: sólido + barrido libres, llegada de las piezas
//      libre, nada debajo del piso y al menos un puerto propio con lugar para seguir creciendo;
//   3. elige la mejor según una puntuación de forma (sube un poco, se abre hacia afuera, no
//      repite la misma dirección, no vuelve hacia el núcleo);
//   4. si ningún tipo entra, un TALLO; si tampoco, prueba la reserva de puertos (rescate).

import { V, rot, toWorld, frameAt, boxToWorld, boxHit, boxUnion, box, perps, mulberry32 } from './geom.js';
import { ALL, CATALOG, STEM, stepCount } from './modules.js';

const FINE = 4, COARSE = 8;
const WINDOW = 60; // módulos con choque exacto
const FRONT = 4; // módulos cuyos puertos se usan para crecer
const SPARE = 16; // reserva de puertos libres de módulos anteriores
const FLOOR = 0; // nada debajo del piso del taller
const COHESION = 26;
const FRESH = 3.0; // seguir desde el módulo recién armado (la cámara no salta de una punta a otra) // módulos seguidos en la misma dirección antes de pedir un Cruce para doblar // u: cuánto pesa alejarse del centro de masa (más chico = más compacta)


const CORE = {
  id: 'core', name: 'Núcleo', boxes: [box(-2, 2, 0, 2.6, -2, 2)], swept: [], approach: [],
  ports: [{ id: 'top', kind: 'mech', at: [0, 2.6, 0], dir: [0, 1, 0] }],
};

const key = (i, j, k) => `${i},${j},${k}`;
function cells(b, size) {
  const out = [];
  const lo = b.min.map((v) => Math.floor(v / size)), hi = b.max.map((v) => Math.floor((v - 1e-6) / size));
  for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) out.push(key(i, j, k));
  return out;
}

export class MachineState {
  constructor(seed = 1, { keepHistory = false, types = CATALOG } = {}) {
    this.seed = seed >>> 0;
    this.types = types; // módulos que puede sortear (en la fase 3, solo los que ya tienen piezas)
    this.rng = mulberry32(this.seed ^ 0x9e3779b9);
    this.keepHistory = keepHistory;
    this.modules = []; // registros (los viejos, compactados)
    this.fine = new Map(); // celda -> Set(id) (solo la ventana)
    this.coarse = new Set(); // celdas gruesas ocupadas por módulos retirados
    this.window = []; // ids con choque exacto
    this.spare = []; // puertos de reserva [{ mod, port }]
    this.lastTypes = [];
    this.lastDirs = [];
    // estilo de esta partida (sale de la semilla, así cada partida crece distinto): para qué lado se
    // enrosca (hand), cuánto le gusta subir (up), cada cuántos módulos en recta dobla (turnAfter) y
    // cada cuántos giros cambia de mano (flipEvery). La máquina va girando en espiral, no en escalones.
    const r = this.rng;
    this.style = { hand: r() < 0.5 ? 1 : -1, up: 0.15 + 0.45 * r(), turnAfter: 1 + Math.floor(r() * 3), flipEvery: 5 + Math.floor(r() * 8) };
    this.lastH = null; // última dirección horizontal en la que creció
    this.hTurns = 0;
    this.pieces = 0; // encastres de los módulos ya generados
    this.stats = { stems: 0, turns: 0, branches: 0, repeats: 0, rescues: 0, rails: 0, tries: 0 };
    // extensión de la máquina (para la forma): O(1)
    this.ext = { minY: 0, maxY: 2.6, r: 2 };
    this.bbox = { min: [-2, 0, -2], max: [2, 2.6, 2] }; // caja de toda la máquina (para la vista final)
    this.mass = [0, 1.3, 0];
    this.place(CORE, { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] }, null);
  }

  // ------------------------------------------------------------------ registro y grilla
  place(def, F, parent) {
    const id = this.modules.length;
    const solid = [...def.boxes, ...def.swept].map((b) => boxToWorld(F, b));
    const rec = {
      id, type: def.id, F, solid, bounds: boxUnion(solid),
      approach: def.approach.map((b) => boxToWorld(F, b)),
      ports: def.ports.map((p) => ({ ...p, w: toWorld(F, p.at), wd: rot(F.R, p.dir), armW: p.arm ? boxToWorld(F, p.arm) : null, used: false })),
      parent: parent ? { id: parent.mod.id, port: parent.port.id, mech: parent.port.kind === 'mech' } : null,
      steps: def === CORE ? 0 : stepCount(def),
    };
    // recta de la rama: cuántos módulos seguidos van en la misma dirección por esta cadena
    rec.inDir = parent ? parent.port.wd : [0, 1, 0];
    rec.run = parent && parent.mod.inDir && V.eq(parent.mod.inDir, rec.inDir) ? (parent.mod.run || 1) + 1 : 1;
    if (parent) {
      parent.port.used = true;
      // brazo del cruce que se usa: pasa a ser parte sólida del padre
      if (parent.port.armW && parent.mod.solid) {
        parent.port.armW.addedBy = this.modules.length; // (se agrega con el módulo hijo)
        parent.mod.solid.push(parent.port.armW);
        parent.mod.bounds = boxUnion([parent.mod.bounds, parent.port.armW]);
        for (const c of cells(parent.port.armW, FINE)) { if (!this.fine.has(c)) this.fine.set(c, new Set()); this.fine.get(c).add(parent.mod.id); }
      }
    }
    this.modules.push(rec);
    for (const b of solid) for (const c of cells(b, FINE)) { if (!this.fine.has(c)) this.fine.set(c, new Set()); this.fine.get(c).add(id); }
    this.window.push(id);
    while (this.window.length > WINDOW) this.retire(this.window.shift());
    // forma
    const B = rec.bounds;
    for (let k = 0; k < 3; k++) { this.bbox.min[k] = Math.min(this.bbox.min[k], B.min[k]); this.bbox.max[k] = Math.max(this.bbox.max[k], B.max[k]); }
    this.ext.minY = Math.min(this.ext.minY, B.min[1]);
    this.ext.maxY = Math.max(this.ext.maxY, B.max[1]);
    for (const x of [B.min[0], B.max[0]]) for (const z of [B.min[2], B.max[2]]) this.ext.r = Math.max(this.ext.r, Math.hypot(x, z));
    const c = V.scale(V.add(B.min, B.max), 0.5);
    const n = this.modules.length;
    this.mass = V.add(V.scale(this.mass, (n - 1) / n), V.scale(c, 1 / n));
    this.pieces += rec.steps;
    return rec;
  }

  /** Sale de la ventana: pasa a la grilla gruesa y suelta cajas y puertos. */
  retire(id) {
    const rec = this.modules[id];
    for (const b of rec.solid) {
      for (const c of cells(b, FINE)) { const s = this.fine.get(c); if (s) { s.delete(id); if (!s.size) this.fine.delete(c); } }
      for (const c of cells(b, COARSE)) this.coarse.add(c);
    }
    this.spare = this.spare.filter((x) => x.mod !== rec);
    if (!this.keepHistory) { rec.solid = null; rec.approach = null; rec.ports = null; rec.retired = true; }
  }

  /** ¿La caja (mundo) choca con algo ya puesto? (ignore: id que no cuenta, p. ej. el padre al tocarlo) */
  blocked(b, ignore = -1) {
    if (b.min[1] < FLOOR - 1e-6) return true;
    for (const c of cells(b, COARSE)) if (this.coarse.has(c)) return true;
    const seen = new Set();
    for (const c of cells(b, FINE)) {
      const s = this.fine.get(c);
      if (!s) continue;
      for (const id of s) {
        if (id === ignore || seen.has(id)) continue;
        seen.add(id);
        for (const o of this.modules[id].solid) if (boxHit(b, o)) return true;
      }
    }
    return false;
  }

  // ------------------------------------------------------------------ puertos
  candidates() {
    const out = [];
    const front = this.window.slice(-FRONT);
    for (const id of front) {
      const m = this.modules[id];
      for (const p of m.ports) if (!p.used) out.push({ mod: m, port: p, fresh: id === front[front.length - 1] });
    }
    return out;
  }

  /** Valida un módulo en un puerto con un giro. Devuelve { F, rec boxes } o null. */
  fits(def, cand, roll) {
    const F = frameAt(cand.port.w, cand.port.wd, roll);
    this.stats.tries++;
    const solid = [...def.boxes, ...def.swept].map((b) => boxToWorld(F, b));
    // el brazo del cruce por el que sale (si el puerto lo tiene) tiene que estar libre
    if (cand.port.armW && this.blocked(cand.port.armW, cand.mod.id)) return null;
    if (cand.port.armW && solid.some((s) => boxHit(cand.port.armW, s))) return null;
    for (const b of solid) if (this.blocked(b)) return null;
    // las piezas tienen que llegar por un camino libre (no cuenta el propio módulo)
    for (const b of def.approach) if (this.blocked(boxToWorld(F, b))) return null;
    // tiene que dejar al menos un puerto propio donde entre un cruce de verdad (sólido y llegada):
    // el cruce es el módulo de escape, así que la máquina nunca queda sin por dónde seguir
    let room = false;
    // un cruce para doblar tiene que tener lugar en algún costado (si no, no dobla)
    for (const p of this._turning ? def.ports.filter((q) => q.id !== 'top') : def.ports) {
      const pw = toWorld(F, p.at), pd = rot(F.R, p.dir);
      for (const r2 of perps(pd)) {
        const F2 = frameAt(pw, pd, r2);
        const need = [...STEM.boxes, ...STEM.approach].map((b) => boxToWorld(F2, b));
        if (p.arm) need.push(boxToWorld(F, p.arm));
        if (need.every((b) => !this.blocked(b) && !solid.some((s) => boxHit(b, s)))) { room = true; break; }
      }
      if (room) break;
    }
    if (!room) return null;
    return F;
  }

  score(cand, F) {
    const d = cand.port.wd;
    const ratio = (this.ext.maxY - this.ext.minY) / Math.max(1, this.ext.r);
    // ligera preferencia hacia arriba; si se está volviendo torre, se abre; si se aplasta, sube
    const upW = (ratio > 1.8 ? 0.15 : ratio > 1.3 ? 0.25 : ratio < 0.8 ? 1.1 : 0.55) * (this.style.up / 0.5);
    // espiral: de costado, dobla siempre para el mismo lado (la mano de la partida); volver para
    // atrás no gusta. Así la máquina se va enroscando en vez de hacer escalones en L.
    let spiral = 0;
    if (d[1] === 0 && this.lastH) {
      const L = this.lastH, dot = L[0] * d[0] + L[2] * d[2], turnY = L[2] * d[0] - L[0] * d[2];
      if (dot < -0.5) spiral = -1.2;
      else if (Math.abs(turnY) > 0.5) spiral = turnY * this.style.hand > 0 ? 1.8 : -0.3;
    }
    const toP = V.sub(cand.port.w, this.mass);
    const h = Math.hypot(toP[0], toP[2]) || 1;
    const out = d[1] === 0 ? (d[0] * toP[0] + d[2] * toP[2]) / h : 0;
    // cuántos módulos seguidos ya van en esta dirección POR ESTA RAMA: cuanto más larga la recta, más castiga
    const run = this.runAt(cand);
    // el cruce que se puso para doblar no sigue derecho
    const noStraight = cand.mod.turn && V.eq(cand.port.wd, cand.mod.inDir) ? 8 : 0;
    const same = run >= 2 ? run - 1 : 0;
    const once = run >= 1 ? 1 : 0;
    // cohesión: se abre hacia afuera, pero sin alejarse demasiado del cuerpo de la máquina
    const far = V.len(V.sub(F.p, this.mass)) / COHESION;
    return upW * Math.max(0, d[1]) - 1.2 * Math.max(0, -d[1]) + 0.5 * out + (cand.fresh ? FRESH : 0) - 1.4 * same - 0.6 * once - noStraight - far + spiral + 0.7 * this.rng();
    void F;
  }

  /** Largo de la recta que seguiría un módulo puesto en este puerto (por su rama). */
  runAt(cand) {
    return cand.mod.inDir && V.eq(cand.port.wd, cand.mod.inDir) ? cand.mod.run || 1 : 0;
  }

  pickType(pieces) {
    const open = this.types.filter((d) => pieces >= d.unlockAt);
    const last = this.lastTypes[0];
    const recent = this.lastTypes.slice(0, 5);
    let pool = open.filter((d) => d.id !== last && recent.filter((t) => t === d.id).length < 2);
    if (!pool.length) pool = open.filter((d) => d.id !== last);
    if (!pool.length) pool = open;
    const tot = pool.reduce((m, d) => m + d.weight, 0);
    let r = this.rng() * tot;
    for (const d of pool) { r -= d.weight; if (r <= 0) return d; }
    return pool[pool.length - 1];
  }

  /** Agrega el módulo siguiente de una vez (pruebas y arranque). */
  next(pieces = this.pieces) {
    const it = this.nextIter(pieces);
    let r = it.next();
    while (!r.done) r = it.next();
    return r.value;
  }

  /**
   * Planificador por partes: rinde el control cada pocas pruebas para repartir el trabajo entre
   * cuadros (ver plan()). El resultado es idéntico a next(): mismo orden, misma semilla.
   */
  *nextIter(pieces = this.pieces) {
    const first = this.pickType(pieces);
    const open = this.types.filter((d) => pieces >= d.unlockAt);
    // variedad: primero los tipos que no repiten (ni el anterior ni más de 2 en los últimos 5)
    const fresh = (d) => d.id !== this.lastTypes[0] && this.lastTypes.slice(0, 5).filter((t) => t === d.id).length < 2;
    const good = [first, ...open.filter((d) => d !== first && fresh(d))].filter((d, i) => i === 0 ? fresh(d) || open.length === 1 : true);
    const types = [...good, ...open.filter((d) => !good.includes(d))];
    const front = this.candidates();
    const spare = this.spare.filter((x) => !x.port.used).map((x) => ({ ...x, fresh: false }));
    const all = [];
    for (const id of this.window) for (const p of this.modules[id].ports) if (!p.used) all.push({ mod: this.modules[id], port: p, fresh: false });
    // de lo más deseable a lo más seguro; todo acotado (frente, reserva y ventana)
    // el Cruce solo cuando hace falta: para doblar después de una recta larga (o como escape)
    const fr = front.find((c) => c.fresh && c.port.id === 'top');
    const turn = this.types.length > 1 && fr && this.runAt(fr) >= this.style.turnAfter && this.lastTypes[0] !== STEM.id;
    const plan = [
      ...(turn ? [[[STEM], front, 'turns']] : []),
      [good, front, null], [good, spare, 'branches'], [good, all, 'branches'],
      [[STEM], front, 'stems'], [types, front, 'repeats'],
      [[STEM], spare, 'rescues'], [types, all, 'rescues'], [[STEM], all, 'rescues'],
    ];
    for (const [defs, cands, stat] of plan) {
      for (const def of defs) {
        this._turning = stat === 'turns';
        const best = yield* this.bestIter(def, cands);
        this._turning = false;
        if (best) { const rec = this.commit(def, best, stat); if (stat === 'turns') rec.turn = true; return rec; }
      }
    }
    return this.rail();
  }

  /**
   * Último recurso (nunca debería pasar; se cuenta): un tallo nuevo por encima de todo, unido a la
   * máquina por un riel visual. Arriba de la máquina siempre hay lugar, así que nunca se bloquea.
   */
  rail() {
    this.stats.rails = (this.stats.rails || 0) + 1;
    const p = [Math.round(this.mass[0]), Math.ceil(this.ext.maxY + 2), Math.round(this.mass[2])];
    const F = { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p };
    const rec = this.place(STEM, F, null);
    rec.rail = true;
    this.lastTypes.unshift(STEM.id); if (this.lastTypes.length > 6) this.lastTypes.pop();
    this.lastDirs.unshift([0, 1, 0]); if (this.lastDirs.length > 6) this.lastDirs.pop();
    return rec;
  }

  bestFor(def, cands) {
    const it = this.bestIter(def, cands);
    let r = it.next();
    while (!r.done) r = it.next();
    return r.value;
  }

  *bestIter(def, cands) {
    let best = null, n = 0;
    for (const cand of cands) {
      for (const roll of perps(cand.port.wd)) {
        if (++n % 2 === 0) yield n;
        const F = this.fits(def, cand, roll);
        if (!F) continue;
        const s = this.score(cand, F);
        if (!best || s > best.s) best = { cand, F, s };
      }
    }
    return best;
  }

  /**
   * Avanza un planificador hasta agotar el presupuesto (ms). Devuelve el módulo cuando termina o
   * null si todavía falta. Uso: const p = state.nextIter(); cada cuadro: state.plan(p, 2).
   */
  plan(it, budgetMs = 2, now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())) {
    const t0 = now();
    for (;;) {
      const r = it.next();
      if (r.done) return r.value;
      if (now() - t0 >= budgetMs) return null;
    }
  }

  commit(def, best, stat) {
    if (stat) this.stats[stat]++;
    // los puertos libres del frente que quedan atrás pasan a la reserva
    for (const c of this.candidates()) if (c.port !== best.cand.port && !this.spare.some((x) => x.port === c.port)) this.spare.push({ mod: c.mod, port: c.port });
    while (this.spare.length > SPARE) this.spare.shift();
    const rec = this.place(def, best.F, best.cand);
    this.lastTypes.unshift(def.id); if (this.lastTypes.length > 6) this.lastTypes.pop();
    this.lastDirs.unshift(best.cand.port.wd); if (this.lastDirs.length > 6) this.lastDirs.pop();
    const wd = best.cand.port.wd;
    if (wd[1] === 0) {
      if (this.lastH && !V.eq(this.lastH, wd) && ++this.hTurns % this.style.flipEvery === 0) this.style.hand *= -1;
      this.lastH = wd;
    }
    return rec;
  }

  /** Tamaños internos (para verificar que lo que se recorre por cuadro está acotado). */
  sizes() {
    let fineIds = 0;
    for (const s of this.fine.values()) fineIds += s.size;
    return { modules: this.modules.length, window: this.window.length, fineCells: this.fine.size, fineIds, coarseCells: this.coarse.size, spare: this.spare.length, candidates: this.candidates().length };
  }

  /** Huella determinista de la máquina (para comparar corridas con la misma semilla). */
  hash() {
    let h = 2166136261;
    for (const m of this.modules) {
      const s = `${m.type}|${m.F.p.map((v) => v.toFixed(3)).join(',')}|${m.F.R.join('')}`;
      for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    }
    return (h >>> 0).toString(16);
  }
}

export const _limits = { WINDOW, FRONT, SPARE, FINE, COARSE };
export { ALL };
