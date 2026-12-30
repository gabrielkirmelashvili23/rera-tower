// A flat slab from an outline in plan metres.
import * as THREE from 'three';
const shapeOf = (P) => new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, z)));
export function slab(P, y, t, mat) {
  const g = new THREE.ExtrudeGeometry(shapeOf(P), { depth: t, bevelEnabled: false }); g.rotateX(Math.PI / 2);       // (x, z, d) -> (x, -d, z)
  const m = new THREE.Mesh(g, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; return m;
}
