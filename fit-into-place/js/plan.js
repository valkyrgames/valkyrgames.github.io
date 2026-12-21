// Plano del nivel: qué se arma (conjuntos) y con qué piezas, en nombres cortitos.
// "Pata delantera izquierda" → "Pata"; las piezas iguales se juntan: "Pata ×4".

const KEEP = new Set(['de', 'del']); // "Frente del cajón" se queda en "Frente"
/** Nombre corto de una pieza: la primera palabra (con mayúscula). */
export function shortName(name = '') {
  const w = String(name).trim().split(/\s+/).filter((x) => !KEEP.has(x.toLowerCase()));
  const first = w[0] || name;
  return first.charAt(0).toUpperCase() + first.slice(1);
}

/** Nombre de lo que entra en un paso (pieza, subconjunto o conjunto que se une). */
function stepLabel(step, def) {
  if (step.sub) return step.sub.name;
  if (step.assembly) { const a = def.assemblies.find((x) => x.id === step.assembly); return a ? a.name : step.name; }
  return step.name;
}

/**
 * Grupos de piezas de un conjunto, en orden de aparición: [{ label, idx: [índices de pasos] }].
 * Los conjuntos que se unen enteros se nombran completos (son pocos y se distinguen así).
 */
export function groupsOf(asm, def) {
  const out = [];
  const by = new Map();
  asm.steps.forEach((s, i) => {
    const whole = s.sub || s.assembly;
    const label = whole ? stepLabel(s, def) : shortName(stepLabel(s, def));
    let g = by.get(label);
    if (!g) { g = { label, idx: [], whole: !!whole, step: s }; by.set(label, g); out.push(g); }
    g.idx.push(i);
  });
  return out;
}

/** Plano completo: [{ tag, name, items: [{ label, n }] }] por conjunto principal. */
export function planOf(def) {
  return def.assemblies.map((a, i) => ({
    tag: a.tag || String.fromCharCode(65 + i),
    name: a.name,
    items: groupsOf(a, def).map((g) => ({ label: g.label, n: g.idx.length, whole: g.whole, step: g.step })),
  }));
}

/**
 * Páginas del plano (se pasan con el dedo): el mueble entero y, si tiene varios, cada conjunto y
 * subconjunto. { kind: 'all' | 'part', label, asm, items }
 */
export function planPages(def) {
  const plan = planOf(def);
  const pages = [{ kind: 'all', label: def.name, items: plan.length > 1 ? def.assemblies.filter((a) => !a.target).map((a) => ({ label: a.name, n: 1, whole: true, asm: a })) : plan[0].items }];
  const seen = new Set();
  def.assemblies.forEach((a, i) => {
    for (const s of a.steps) {
      if (!s.sub || seen.has(s.sub.kind || s.sub.id)) continue;
      seen.add(s.sub.kind || s.sub.id);
      pages.push({ kind: 'part', label: s.sub.name, asm: s.sub, items: groupsOf(s.sub, def).map((g) => ({ label: g.label, n: g.idx.length, whole: g.whole, step: g.step })) });
    }
    if (plan.length > 1 && !a.target) pages.push({ kind: 'part', label: `${plan[i].tag} · ${a.name}`, asm: a, items: plan[i].items });
  });
  return pages;
}
