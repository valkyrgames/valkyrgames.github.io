// Diagnóstico de rendimiento (beta). Se activa con ?diag=1 y no cambia nada del juego.
//
// Mide lo que hace falta para ver si algo crece sin límite: tiempo de cuadro (promedio, p95 y peor),
// tiempo de CPU de update y de render, draw calls, triángulos, geometrías, texturas y programas
// vivos en la GPU, objetos de la escena (total y visibles), módulos de la máquina, partes animadas y
// memoria de JavaScript (solo en navegadores que la exponen). Las cifras son las del aparato donde
// se abre: en un Android real es la medición; en el navegador de las pruebas automáticas (render por
// software) solo valen los conteos, no los tiempos.

const N = 180; // cuadros de la ventana de tiempos

export class Diag {
  constructor(game, stage) {
    this.game = game;
    this.stage = stage;
    this.frames = []; // [dt, update ms, render ms]
    this.scene = { total: 0, meshes: 0, visible: 0, at: -1 };
    this.el = null;
    this.t = 0;
  }

  /** Registra un cuadro (lo llama main.js). */
  frame(dt, updMs, renMs) {
    this.frames.push([dt, updMs, renMs]);
    if (this.frames.length > N) this.frames.shift();
    this.t += dt;
    if (this.el && this.t > 0.5) { this.t = 0; this.paint(); }
  }

  /** Recorre la escena (caro: a lo sumo cada medio segundo o a pedido). */
  countScene() {
    let total = 0, meshes = 0, visible = 0, bytes = 0;
    const seen = new Set();
    this.stage.scene.traverse((o) => {
      total++;
      // memoria de vértices de las geometrías presentes en la escena (aprox. lo que ocupa en la GPU)
      const geo = o.geometry;
      if (geo && !seen.has(geo)) {
        seen.add(geo);
        for (const a of Object.values(geo.attributes)) bytes += a.array.byteLength;
        if (geo.index) bytes += geo.index.array.byteLength;
      }
      if (o.isMesh || o.isSprite || o.isPoints || o.isLine) {
        meshes++;
        let v = o.visible, p = o.parent;
        while (v && p) { v = p.visible; p = p.parent; }
        if (v) visible++;
      }
    });
    this.scene = { total, meshes, visible, geoMB: +(bytes / 1048576).toFixed(1) };
    return this.scene;
  }

  /** Muestra de todas las métricas (también la usa tools/endless-stress.mjs). */
  sample() {
    const r = this.stage.renderer;
    const info = r.info;
    const g = this.game;
    const fr = this.frames;
    const dts = fr.map((f) => f[0] * 1000).sort((a, b) => a - b);
    const avg = (a) => (a.length ? a.reduce((m, x) => m + x, 0) / a.length : 0);
    const m = g.machine;
    let rings = 0, animated = 0;
    if (g.machineOn && m) for (const mod of m.modules) if (mod.active && mod.rings) { animated++; rings += mod.rings.length; }
    if (g.inf2on && g.inf2) { const d = g.inf2.debug(); animated = d.tiers[0] + d.tiers[1]; rings = d.animatedParts; }
    const mem = performance.memory;
    return {
      frameMs: { avg: +avg(dts).toFixed(2), p95: +(dts[Math.floor(dts.length * 0.95)] || 0).toFixed(2), worst: +(dts[dts.length - 1] || 0).toFixed(2) },
      fps: dts.length ? Math.round(1000 / avg(dts)) : 0,
      updateMs: +avg(fr.map((f) => f[1])).toFixed(3),
      renderMs: +avg(fr.map((f) => f[2])).toFixed(3),
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      programs: info.programs ? info.programs.length : null,
      scene: this.countScene(),
      pieces: g.run ? g.run.pieces : 0,
      chain: g.chain.pieces.length,
      modules: g.inf2on ? g.inf2.state.modules.length - 1 : g.machineOn && m ? m.created ?? m.modules.length : 0,
      liveModules: g.inf2on ? g.inf2.debug().tiers.slice(0, 2).reduce((a, b) => a + b, 0) : g.machineOn && m ? m.modules.length : 0,
      silhouettes: g.inf2on ? g.inf2.summary.count : 0,
      tiers: g.inf2on ? g.inf2.debug().tiers.join('/') : null,
      animatedModules: animated,
      animatedParts: rings,
      heapMB: mem ? +(mem.usedJSHeapSize / 1048576).toFixed(1) : null,
      pixelRatio: +r.getPixelRatio().toFixed(2),
    };
  }

  /** Panel en pantalla (arriba a la izquierda, no toma toques). */
  show() {
    const el = document.createElement('pre');
    el.id = 'diag';
    el.style.cssText = 'position:fixed;left:6px;top:6px;z-index:9999;margin:0;padding:6px 8px;border-radius:8px;background:rgba(10,12,20,.72);color:#9ff5c6;font:11px/1.35 ui-monospace,Menlo,monospace;pointer-events:none;white-space:pre';
    document.body.appendChild(el);
    this.el = el;
    this.paint();
  }

  paint() {
    const s = this.sample();
    this.el.textContent = [
      `FPS ${s.fps}  cuadro ${s.frameMs.avg} ms (p95 ${s.frameMs.p95}, peor ${s.frameMs.worst})`,
      `CPU update ${s.updateMs} ms · render ${s.renderMs} ms`,
      `draw ${s.drawCalls} · tris ${(s.triangles / 1000).toFixed(1)}k · px ${s.pixelRatio}`,
      `geo ${s.geometries} · tex ${s.textures} · prog ${s.programs}`,
      `escena ${s.scene.total} obj · ${s.scene.meshes} mallas (${s.scene.visible} visibles) · vértices ${s.scene.geoMB} MB`,
      `piezas ${s.pieces} · columna ${s.chain} · módulos ${s.modules} (${s.liveModules} vivos, ${s.animatedModules} animados, ${s.animatedParts} partes)`,
      `heap ${s.heapMB ?? '—'} MB`,
    ].join('\n');
  }
}
