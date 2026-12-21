// Piezas propias de La Máquina Imposible, hechas con la misma familia que el resto (snap-pieces).
//
// Cruce: un buje redondo (gira sin que se note mientras el jugador lo alinea) con el zócalo de
// salida arriba, o con un BRAZO lateral que termina en el zócalo. El brazo es una malla aparte
// (hija de la pieza) que el juego mantiene apuntando a la dirección planificada.

import * as THREE from 'three';
import { FAMILY } from '../snap-pieces.js';
import { registerMaker, createPieceMesh } from '../pieces.js';
import { JUNCTION_DIM as J } from './modules.js';

const { circle, socketBlock, addPlug, finish } = FAMILY;
const ARM0 = 0.4; // el brazo arranca adentro del buje (sin rendija)

/** Buje del cruce: siempre con su zócalo arriba; las salidas laterales son brazos (mallas hijas). */
function makeJunction({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const g = new THREE.Group();
  socketBlock(g, circle(J.half), 0, J.len, color, connector, 0.08);
  FAMILY.band(g, accent, J.half + 0.04, J.len * 0.18, 0.14);
  addPlug(g, plug, color);
  return finish(g, 'junction', connector, plug, J.len);
}

/** Brazo lateral: apunta a +X de la pieza, a media altura del buje, con el zócalo en la punta. */
function makeJunctionArm({ color, accent, connector = 'duo' } = {}) {
  const inner = new THREE.Group();
  const sub = new THREE.Group();
  socketBlock(sub, circle(J.armR), ARM0, J.half + J.armLen, color, connector, 0.06);
  FAMILY.band(sub, accent, J.armR + 0.03, J.half + 0.1, 0.12);
  sub.rotation.z = -Math.PI / 2; // su +Y (eje del zócalo) pasa a +X
  sub.position.y = J.len / 2; // altura (será z de la pieza)
  inner.add(sub);
  return finish(inner, 'junctionArm', connector, null, J.len);
}

registerMaker('junction', makeJunction);
registerMaker('junctionArm', makeJunctionArm);

/**
 * Marco del zócalo de la punta del brazo, en el marco de la pieza (eje +X): origen en la boca,
 * su Z = +X de la pieza. El X del zócalo (referencia del patrón) se toma igual que lo hace
 * socketBlock: la forma (u, v) a la altura h va a (u, h, -v) del sub-grupo.
 */
export function armSocketMatrix() {
  const sub = new THREE.Object3D();
  sub.rotation.z = -Math.PI / 2;
  sub.position.y = J.len / 2;
  const inner = new THREE.Object3D();
  inner.add(sub);
  const outer = new THREE.Object3D();
  inner.rotation.x = Math.PI / 2; // lo mismo que finish()
  outer.add(inner);
  outer.updateMatrixWorld(true);
  // base de la forma: u -> (1,0,0), v -> (0,0,-1), h -> (0,1,0) del sub-grupo
  const B = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0));
  B.setPosition(0, J.half + J.armLen, 0);
  return sub.matrixWorld.clone().multiply(B);
}

/** Malla del brazo (para agregar como hija del buje). */
export function createArmMesh(spec, pattern = spec.collarPattern) {
  const m = createPieceMesh({ kind: 'junctionArm', main: spec.main, accent: spec.accent, collarPattern: pattern, plugPattern: null, opts: {} });
  m.userData.pattern = pattern;
  return m;
}
