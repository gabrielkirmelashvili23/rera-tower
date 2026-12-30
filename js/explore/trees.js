// Real 3D trees: trunk, branches and hundreds of small leaf cards that stay where they grow. Nothing turns with the camera.
// Position and height of every tree come from the open tree-height map; the species is our choice.
import * as THREE from 'three';
import { Q } from './quality.js';
import { cityTex, hash } from './city.js';

const rnd = (s) => () => { s = Math.imul(s ^ s >>> 15, 1 | s); s = s + Math.imul(s ^ s >>> 7, 61 | s) ^ s; return ((s ^ s >>> 14) >>> 0) / 4294967296; };
// one unit tall. c: crown middle height, rx, ry: crown size, n: lumps, trunk: where branches start, w: trunk half width
const KIND = [{ c: .62, rx: .31, ry: .37, n: 17, trunk: .24, w: .017 }, { c: .60, rx: .39, ry: .35, n: 20, trunk: .22, w: .021 }, { c: .57, rx: .21, ry: .42, n: 16, trunk: .14, w: .014 }, { c: .53, rx: .115, ry: .47, n: 20, trunk: .05, w: .012 }];
const COL = [[.268, .42, .118], [.252, .36, .108], [.238, .40, .132], [.32, .30, .066]];        // hue, saturation, lightness

function make(k, seed, lod) {
  const K = KIND[k], r = rnd(seed), lumps = [], leaf = { p: [], n: [], u: [], c: [], i: [] }, bark = { p: [], n: [], u: [], i: [] };
  for (let i = 0; i < K.n; i++) { const y = 1 - 2 * (i + .5) / K.n, a = i * 2.39996 + r() * .7, q = Math.sqrt(1 - y * y), f = k === 3 ? (1 - Math.max(0, y) * .75) : 1, d = .62 + r() * .2; lumps.push(new THREE.Vector3(Math.cos(a) * q * K.rx * d * f, K.c + y * K.ry * .78, Math.sin(a) * q * K.rx * d * f)); }
  const tube = (a, b, ra, rb, m) => { const d = b.clone().sub(a).normalize(), s = new THREE.Vector3(d.y, -d.x, d.z * .3 + .01).cross(d).normalize(), t = d.clone().cross(s), o = bark.p.length / 3; for (const [q, R, v] of [[a, ra, 0], [b, rb, a.distanceTo(b) * 9]]) for (let i = 0; i <= m; i++) { const g = i / m * Math.PI * 2, x = s.clone().multiplyScalar(Math.cos(g)).addScaledVector(t, Math.sin(g)); bark.p.push(q.x + x.x * R, q.y + x.y * R, q.z + x.z * R); bark.n.push(x.x, x.y, x.z); bark.u.push(i / m * 2, v); } for (let i = 0; i < m; i++) bark.i.push(o + i, o + i + m + 1, o + i + 1, o + i + 1, o + i + m + 1, o + i + m + 2); };
  const top = new THREE.Vector3((r() - .5) * .03, K.trunk, (r() - .5) * .03), mid = new THREE.Vector3((r() - .5) * .04, K.c + K.ry * .3, (r() - .5) * .04); tube(new THREE.Vector3(0, -.03, 0), top, K.w * 1.35, K.w, lod ? 5 : 9); tube(top, mid, K.w, K.w * .35, lod ? 4 : 7);
  if (lod < 2) lumps.forEach((l, i) => { if (lod && i % 2) return; const s = top.clone().lerp(mid, .05 + .8 * Math.max(0, (l.y - K.trunk - .1) / K.ry / 1.4)), e = s.clone().lerp(l, .55); e.y -= .02; tube(s, e, K.w * .45, K.w * .26, lod ? 3 : 5); tube(e, l, K.w * .26, K.w * .1, lod ? 3 : 4); });
  // leaf cards sit on the skin of every lump, tilted at random; light treats them as part of a round crown
  const per = [k === 3 ? 70 : 150, 34, 9][lod], size = [.040, .074, .14][lod] * (k === 3 ? .72 : 1), R = K.rx * (k === 3 ? .62 : .46), c0 = new THREE.Vector3(0, K.c, 0), e = new THREE.Euler(), q = new THREE.Quaternion(), X = new THREE.Vector3(), Y = new THREE.Vector3();
  for (const l of lumps) for (let j = 0; j < per; j++) {
    const y = 1 - 2 * (j + r()) / per, a = j * 2.39996 + r(), w = Math.sqrt(Math.max(0, 1 - y * y)), dir = new THREE.Vector3(Math.cos(a) * w, y * .8, Math.sin(a) * w), dep = .55 + .5 * Math.sqrt(r()), p = l.clone().addScaledVector(dir, R * dep); if (p.y < K.trunk * .8) continue;
    q.setFromEuler(e.set((r() - .5) * 2.2, r() * 6.283, (r() - .5) * 2.2)); const s = size * (.7 + .6 * r()); X.set(s, 0, 0).applyQuaternion(q); Y.set(0, s * .62, 0).applyQuaternion(q); const n = p.clone().sub(c0); n.set(n.x / K.rx, n.y / K.ry, n.z / K.rx); const out = Math.min(1, n.length()); n.normalize().multiplyScalar(.65).addScaledVector(dir, .55); n.y += .25; n.normalize();
    const o = leaf.p.length / 3, sh = (.34 + .66 * Math.pow(out, 1.6)) * (.72 + .28 * (dir.y * .5 + .5)) * (.86 + .28 * r()), m = r() > .5 ? 1 : 0; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { leaf.p.push(p.x + X.x * u + Y.x * v, p.y + X.y * u + Y.y * v, p.z + X.z * u + Y.z * v); leaf.n.push(n.x, n.y, n.z); leaf.u.push(m ? (u + 1) / 2 : (1 - u) / 2, (v + 1) / 2); leaf.c.push(sh, sh, sh * (.92 + .1 * r())); } leaf.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const geo = (d) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(d.u, 2)); if (d.c) g.setAttribute('color', new THREE.Float32BufferAttribute(d.c, 3)); g.setIndex(d.i); return g; };
  return [geo(leaf), geo(bark)];
}

export function plant(stage, land, list, snow, root) {
  const map = cityTex('twig', stage); map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const lm = new THREE.MeshStandardMaterial({ map, alphaTest: .34, roughness: .78, side: THREE.DoubleSide, vertexColors: true, envMapIntensity: .6 });
  lm.onBeforeCompile = (s) => { s.uniforms.uSn = snow; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSn;')
    .replace('#include <color_fragment>', '#include <color_fragment>\n { float lg = dot( texture2D( map, vMapUv ).rgb, vec3( .3, .55, .15 ) ); diffuseColor.rgb = vColor.rgb * ( .30 + 3.6 * lg ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .8, .84, .88 ), uSn * .5 ); }')
    // the same soft normal from both sides, and sun glowing through thin leaves
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize( vNormal );')
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        { float th = pow( max( 0., dot( normalize( vViewPosition ), - directionalLights[ 0 ].direction ) ), 3. ); reflectedLight.directDiffuse += diffuseColor.rgb * vec3( 1.15, 1.2, .35 ) * directionalLights[ 0 ].color * th * .10; }
      #endif`); };
  const bm = new THREE.MeshStandardMaterial({ map: null, color: 0x5b4a3c, roughness: 1 }), dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .34, side: THREE.DoubleSide });
  new THREE.TextureLoader().load('assets/tex/bark_c.webp', (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; bm.map = t; bm.color.set(0xd8cfc4); bm.needsUpdate = true; stage.dirty = true; });
  const [, near, midR] = Q.v.lods, cap = [2600, 5200, 9999, 9999][Q.level], bin = new Map();
  list.slice(0, cap).forEach(([x, z, h, kd], i) => { const D = Math.hypot(x, z), lod = D < near ? 0 : D < midR ? 1 : 2, a = hash(x * 1.31, z), k = kd ?? (h > 12 ? (a < .55 ? 0 : a < .85 ? 2 : 1) : h > 7 ? (a < .45 ? 0 : a < .75 ? 1 : a < .9 ? 2 : 3) : a < .8 ? 1 : 0), key = `${k}|${lod}|${lod < 2 ? i % 2 : 0}`; if (!bin.has(key)) bin.set(key, []); bin.get(key).push([x, z, h]); });
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), G = new THREE.Group(); G.name = 'trees'; let n = 0;
  for (const [key, L] of bin) { const [k, lod, v] = key.split('|').map(Number), [lg, bg] = make(k, 71 + k * 13 + v * 5, lod), a = new THREE.InstancedMesh(lg, lm, L.length), b = new THREE.InstancedMesh(bg, bm, L.length);
    L.forEach(([x, z, h], i) => { const r = hash(z * 1.7, x), w = h * (.86 + r * .3) * (h < 6 ? 1.18 : 1); M.compose(new THREE.Vector3(x, land.y(x, z) - .06, z), q.setFromAxisAngle(up, r * 40), new THREE.Vector3(w, h, w)); a.setMatrixAt(i, M); b.setMatrixAt(i, M); const [H, S, V] = COL[k]; a.setColorAt(i, c.setHSL(H + (hash(x, 2) - .5) * .045, S * (.8 + .4 * r), V * (.82 + .36 * hash(z, 4)))); });
    a.customDepthMaterial = dm; a.castShadow = true; a.receiveShadow = lod < 2; b.castShadow = lod < 2; b.receiveShadow = true; for (const m of [a, b]) { m.computeBoundingSphere(); G.add(m); } n += L.length; }
  root.add(G); return n;
}
