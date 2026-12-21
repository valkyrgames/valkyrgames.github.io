// Piezas de MÁQUINA (modo infinito). Mismo lenguaje que la familia aprobada: plástico con
// chaflán fino, paleta de config, conector estándar (connectors.js) y caras al ras.
//
// Además del cuerpo fijo, una pieza puede traer:
//   ring  -> parte móvil (rueda dentada que gira sobre su buje: rodamiento, no se mueve el enchufe)
//   slots -> zócalos extra en su cara delantera (ejes laterales donde se monta otra pieza)
//
// Marco de pieza igual que la familia: forma en XY, eje +Z, cara trasera en z=0.

import * as THREE from 'three';
import { FAMILY, multiCollarGeometry, prismGeometry, prism2, PALETTE } from './snap-pieces.js';
import { socketOutline } from './connectors.js';
import { gearOutline, GEAR } from './gear-geo.js';

const { circle, toPts, flatCap, socketBlock, addPlug, finish, band, inkFloor, plastic, resolve, SEAM, SOCKET_DEPTH, V2 } = FAMILY;

export const HUB_R = 0.93; // buje de las ruedas: alcanza para el zócalo con paredes > 0.12
export const RING_Z = [0.04, 0.33]; // banda de los dientes (más fina que el recorrido de inserción)
export const FRAME = { span: GEAR.pitchR * 2, radius: 1.06, length: 0.58 };

function capsule(a, r, thetaDeg, seg = 40) {
  const t = (thetaDeg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  const pts = [];
  for (let i = 0; i <= seg; i++) { const u = -Math.PI / 2 + (i / seg) * Math.PI; pts.push([a + Math.cos(u) * r, Math.sin(u) * r]); }
  for (let i = 0; i <= seg; i++) { const u = Math.PI / 2 + (i / seg) * Math.PI; pts.push([-a + Math.cos(u) * r, Math.sin(u) * r]); }
  return V2(pts.map(([x, y]) => [x * c - y * s, x * s + y * c]));
}

/**
 * Placa de engranajes: va en la columna (enchufe atrás, zócalo central adelante) y lleva dos ejes
 * laterales a ±span en la dirección armDeg, donde se montan las ruedas.
 */
export function makeGearFrame({ color = PALETTE.violet, accent = PALETTE.white, connector = 'quad', plug = 'duo', slotPatterns = ['quad', 'quad'], armDeg = 0 } = {}) {
  const g = new THREE.Group();
  const L = FRAME.length, yS = L - SOCKET_DEPTH;
  const outer = toPts(capsule(FRAME.span, FRAME.radius, armDeg));
  const a = (armDeg * Math.PI) / 180;
  const slots = [
    { id: 'R', x: Math.cos(a) * FRAME.span, y: Math.sin(a) * FRAME.span, z: L, pattern: slotPatterns[0] },
    { id: 'L', x: -Math.cos(a) * FRAME.span, y: -Math.sin(a) * FRAME.span, z: L, pattern: slotPatterns[1] },
  ];
  const holes = [socketOutline(resolve(connector))];
  for (const s of slots) holes.push(socketOutline(resolve(s.pattern)).map(([x, y]) => [x + s.x, y + s.y]));
  const body = new THREE.Mesh(prism2(outer, 0, yS, SEAM, 0), plastic(color)); body.name = 'body'; g.add(body);
  const col = new THREE.Mesh(multiCollarGeometry(outer, holes, yS, L), plastic(color)); col.name = 'socketWall'; g.add(col);
  for (const h of holes) { const fl = new THREE.Mesh(flatCap(V2(h), yS), inkFloor()); fl.name = 'socketFloor'; g.add(fl); }
  // canto de color en la cara trasera: lee como placa, no como bloque
  g.add(new THREE.Mesh(prismGeometry(capsule(FRAME.span, FRAME.radius + 0.035, armDeg), 0.1, 0.2, 0.03, capsule(FRAME.span, FRAME.radius - 0.1, armDeg), 0.1, 0), plastic(accent)));
  addPlug(g, plug, color);
  const grp = finish(g, 'gearFrame', connector, plug, L);
  grp.userData.slots = slots;
  return grp;
}

/** Rueda dentada sobre buje. connector = zócalo delantero (null = tapa cerrada). */
export function makeGearWheel({ color = PALETTE.white, accent = PALETTE.yellow, connector = null, plug = 'quad' } = {}) {
  const g = new THREE.Group(); const L = 0.8;
  socketBlock(g, circle(HUB_R), 0, L, color, connector, 0.06);
  if (!resolve(connector)) {
    g.add(new THREE.Mesh(prism2(circle(0.4), L - 0.02, L + 0.06, 0, 0.03), plastic(accent)));
  }
  addPlug(g, plug, color);
  const grp = finish(g, 'gearWheel', connector, plug, L);
  // parte móvil: corona dentada con un pelo de aire contra el buje
  const ring = new THREE.Group();
  const gearPts = V2(gearOutline());
  ring.add(new THREE.Mesh(prismGeometry(new THREE.Shape(gearPts), RING_Z[0], RING_Z[1], 0.03, circle(HUB_R + 0.02), RING_Z[1] - RING_Z[0], 0), plastic(accent)));
  // rayos de tinta: se ve que gira
  for (let i = 0; i < 3; i++) {
    const t = (i / 3) * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.014, 0.075), plastic(PALETTE.ink));
    m.position.set(Math.cos(t) * 1.13, RING_Z[1] + 0.002, -Math.sin(t) * 1.13);
    m.rotation.y = t;
    ring.add(m);
  }
  ring.rotation.x = Math.PI / 2;
  grp.userData.ring = ring;
  return grp;
}

/** Acople de salida del módulo: cierra el eje y deja el zócalo para el módulo siguiente. */
export function makeCoupling({ color = PALETTE.white, accent = PALETTE.violet, connector = 'duo', plug = 'quad' } = {}) {
  const g = new THREE.Group(); const L = 0.9, R = 1.0;
  socketBlock(g, circle(R), 0, L, color, connector, 0.1);
  band(g, accent, R + 0.05, 0.1, 0.14);
  addPlug(g, plug, color);
  return finish(g, 'coupling', connector, plug, L);
}

export const MACHINE_MAKERS = { gearFrame: makeGearFrame, gearWheel: makeGearWheel, coupling: makeCoupling };
