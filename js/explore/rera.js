// Rera Tower's own facade, read by eye from the one published view: a long white-framed bar with deep balconies,
// a brown roof and side frame, a wing whose white grid climbs in steps, a glass end, and a glazed two-storey base.
// Right in kind, not in every detail. Balconies, dividers and window lines follow the published floor picture.
import * as THREE from 'three';
import { Boxes } from './tower.js';

const X = (p) => (p - 960) * .041, Z = (p) => (p - 511) * .041, H = 3.3, WZ = Z(907), BAY = 3.6, GX = X(1228), CAP = [11, 12, 13, 14, 15, 17], ZO = Z(792) + .45;
const S_PIER = [345, 500, 650.5, 804, 965, 1047, 1131, 1214], N_PIER = [341, 498, 650, 804, 965, 1047, 1131, 1300, 1462];

// outline of block 1 only, from the corner where block 2 begins, all the way round and back to it. The glow follows this line
export const ONE = [[GX - .5, ZO], [X(124) - .2, ZO], [X(124) - .2, -ZO + .2], [X(1786) + .4, -ZO + .2], [X(1786) + .4, Z(850)]];
export function materials() {
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const T = (m, u) => { m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 sP, sN;').replace('#include <begin_vertex>', `#include <begin_vertex>
      mat4 sM = modelMatrix;
      #ifdef USE_INSTANCING
        sM = modelMatrix * instanceMatrix;
      #endif
      sP = ( sM * vec4( position, 1. ) ).xyz; sN = normalize( mat3( sM ) * normal );`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 sP, sN; float sh1( vec2 p ){ return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); } float sn1( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( sh1( i ), sh1( i + vec2( 1, 0 ) ), f.x ), mix( sh1( i + vec2( 0, 1 ) ), sh1( i + 1. ), f.x ), f.y ); }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n { vec3 an = abs( sN ); vec2 w = an.y > .6 ? sP.xz : an.x > an.z ? sP.zy : sP.xy; float far = 1. / ( 1. + length( vViewPosition ) * .012 ); ' + u + ' }'); }; return m; };
  const STONE = 'vec2 g = w / vec2( 1.8, .9 ); g.x += .5 * step( 1., mod( g.y, 2. ) ); vec2 j = abs( fract( g ) - .5 ); vec2 aw = fwidth( g ) + .004; float jt = max( smoothstep( .5 - aw.x * 1.6, .5, j.x ), smoothstep( .5 - aw.y * 1.6, .5, j.y ) ); float v = sn1( vec2( w.x * .9, w.y * 7. ) ) * .5 + sn1( w * 3.1 ) * .3 + sh1( floor( g ) ) * .22; diffuseColor.rgb *= ( .92 + .10 * v ) * ( 1. - .16 * jt * far ); diffuseColor.rgb *= 1. - .10 * sn1( vec2( w.x * 1.7, w.y * .16 ) );';
  const RENDER = 'diffuseColor.rgb *= .88 + .10 * sn1( w * 2.3 ) + .10 * sn1( vec2( w.x * 1.1, w.y * .22 ) );', WOOD = 'float sl = abs( fract( ( an.y > .6 ? w.y : w.x ) / .16 ) - .5 ); diffuseColor.rgb *= ( .72 + .42 * sn1( vec2( floor( ( an.y > .6 ? w.y : w.x ) / .16 ) * 3.7, ( an.y > .6 ? w.x : w.y ) * 1.4 ) ) ) * ( 1. - .45 * smoothstep( .40, .5, sl ) * far );';
  const CO = new THREE.TextureLoader().load('assets/tex/concrete_floor_02_c.webp', (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; }); CO.wrapS = CO.wrapT = THREE.RepeatWrapping; void CO;
  return { stone: T(S({ color: 0xe9e6df, roughness: .66, envMapIntensity: .75 }), STONE), sand: T(S({ color: 0xb3a899, roughness: .85 }), RENDER), brown: T(S({ color: 0x5c3423, roughness: .55 }), WOOD), grey: T(S({ color: 0x55534f, roughness: .8, envMapIntensity: .55 }), RENDER), wall: T(S({ color: 0x77797b, roughness: .85 }), RENDER), dark: S({ color: 0x1d2124, roughness: .4, metalness: .6 }), curtain: S({ color: 0x8aa3b0, roughness: .035, metalness: .9, envMapIntensity: 1.25 }) };
}

class Kit { // boxes by material, given by their two corners
  constructor() { this.m = new Map(); }
  box(mat, x0, y0, z0, x1, y1, z1, only = null, tag = '') { const k = mat + '|' + tag; if (!this.m.has(k)) this.m.set(k, { mat, only, tag, b: new Boxes() }); this.m.get(k).b.add((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)); }
  list() { return [...this.m.values()].map((q) => ({ mat: q.mat, only: q.only, hide: q.tag === 'win', geo: q.b.geo() })); }
}
// clear balcony glass with a slim handrail
function rail(k, x0, z0, x1, z1, only, tag) { const h = Math.abs(x1 - x0) > Math.abs(z1 - z0), t = .012, a = h ? [x0, z0 - t, x1, z0 + t] : [x0 - t, z0, x0 + t, z1], c = h ? [x0, z0 - .03, x1, z0 + .03] : [x0 - .03, z0, x0 + .03, z1]; k.box('rail', a[0], .03, a[1], a[2], 1.05, a[3], only, tag); k.box('dark', c[0], 1.05, c[1], c[2], 1.09, c[3], only, tag); }

export function typical(glazing) {
  const k = new Kit(), lo = -.32, hi = H - .32, zs = Z(752), ze = Z(792), nz = Z(270), ne = Z(207);
  // window frames exactly where the furnished floor has its glass
  for (const g of glazing) { const c = g.c / 1000; for (const q of g.mullions) { const m = q / 1000; g.axis === 'h' ? k.box('dark', m - .035, 0, c - .06, m + .035, hi, c + .06, null, 'win') : k.box('dark', c - .06, 0, m - .035, c + .06, hi, m + .035, null, 'win'); } const a = g.a / 1000, b = g.b / 1000; for (const y of [.03, hi - .05]) g.axis === 'h' ? k.box('dark', a, y - .04, c - .06, b, y + .04, c + .06, null, 'win') : k.box('dark', c - .06, y - .04, a, c + .06, y + .04, b, null, 'win'); }
  // south: deep white piers between homes, clear railings, grey service closets
  for (const p of S_PIER) k.box('stone', X(p) - .3, lo, zs - .1, X(p) + .3, hi, ze + .32); for (let i = 0; i < S_PIER.length - 1; i++) rail(k, X(S_PIER[i]) + .3, ze - .05, X(S_PIER[i + 1]) - .3, ze - .05);
  for (const [a, b] of [[349, 358], [484, 496], [641, 648], [790, 801], [950, 962], [1050, 1059], [1124, 1130]]) k.box('grey', X(a), 0, zs + .15, X(b), hi, ze - .1);
  // north
  for (const p of N_PIER) k.box('stone', X(p) - .3, lo, ne - .32, X(p) + .3, hi, p > 341 && p < 1400 ? nz + .1 : Z(250)); for (let i = 0; i < N_PIER.length - 1; i++) rail(k, X(N_PIER[i]) + .3, ne + .05, X(N_PIER[i + 1]) - .3, ne + .05); rail(k, X(1470), ne + .05, X(1785), ne + .05);
  for (const [a, b] of [[485, 494], [632, 646], [786, 798], [945, 961], [1032, 1043], [1113, 1127], [1280, 1296], [1376, 1390], [1537, 1549]]) k.box('grey', X(a), 0, ne + .1, X(b), hi, (b < 497 || a > 1500 ? Z(249) : nz) - .1);
  k.box('sand', X(414), 0, Z(247), X(498), hi, Z(249.5));
  // east: long terraces
  rail(k, X(1785), ne + .05, X(1785), Z(806)); for (const p of [207, 405, 586, 806]) k.box('stone', X(1744), lo, Z(p) - .22, X(1786) + .28, hi, Z(p) + .22); for (const [a, b] of [[566, 582], [590, 603], [789, 803]]) k.box('grey', X(1748), 0, Z(a), X(1780), hi, Z(b)); k.box('stone', X(1742), 0, Z(808), X(1746), hi, Z(850));
  // the two west corners: plain walls with small hung balconies
  for (const [a, b] of [[249, 346], [397, 420], [584, 607], [658, 755]]) k.box('stone', X(172), lo, Z(a), X(175), hi, Z(b)); for (const [a, b] of [[418, 437], [461, 543], [567, 588]]) k.box('stone', X(124), lo, Z(a), X(127), hi, Z(b)); for (const p of [418, 588]) k.box('stone', X(124), lo, Z(p) - .06, X(175), hi, Z(p) + .06);
  for (const z of [251, 753]) { const o = z < 500 ? -.12 : .02; for (const [a, b] of [[172, 193], [235, 262], [316, 343]]) k.box('sand', X(a), 0, Z(z) + o, X(b), hi, Z(z) + o + .1); }
  for (const [a, b, d] of [[189, 238, 770], [263, 318, 812]]) for (const s of [1, -1]) { const e = s > 0 ? Z(d) : Z(1004 - d); rail(k, X(a), e, X(b), e); for (const x of [a, b]) rail(k, X(x), s > 0 ? zs : e, X(x), s > 0 ? e : Z(252)); }
  for (const [a, b] of [[348, 416], [588, 656]]) { rail(k, X(127), Z(a), X(127), Z(b)); k.box('stone', X(124), lo, Z(a < 500 ? a : b) - .12, X(174), hi, Z(a < 500 ? a : b) + .12); }
  k.box('brown', X(174) - 1.5, lo, Z(733), X(174) - .1, hi, Z(767));        // the brown frame that runs up the side
  // wing, west side: a white grid of square bays that climbs in steps; above it a plain grey wall
  const zz = (i) => WZ + BAY * i; CAP.forEach((c, i) => { const on = (f) => f.o <= c && f.o > 2, off = (f) => f.o > c, t = 'g' + i, a = zz(i), b = zz(i + 1); for (const z of i ? [b] : [a, b]) k.box('stone', GX - .1, lo, z - .24, X(1262), hi, z + .24, on, t); k.box('stone', GX - .1, -.5, a, X(1262), .06, b, on, t); k.box('stone', GX - .1, hi - .16, a, GX + .3, hi, b, on, t); rail(k, GX + .06, a + .24, GX + .06, b - .24, on, t); k.box('sand', X(1262) - .12, 0, a + .24, X(1262) - .02, hi, a + 1.3, on, t); k.box('wall', X(1262) - .14, lo, a, X(1262) - .02, hi, a + 1.25, off, 'w' + i); k.box('wall', X(1262) - .14, lo, a + 2.35, X(1262) - .02, hi, b, off, 'w' + i); });
  // wing, glass end and far side
  const wz = zz(CAP.length), x0 = GX - .1, x1 = X(1744); k.box('curtain', x0, lo, wz + .02, x1 + .25, hi, wz + .16); for (let x = x0; x <= x1 + .3; x += 1.42) k.box('dark', x - .025, lo, wz + .16, x + .025, hi, wz + .27); k.box('dark', x0, 0, wz + .16, x1 + .25, .05, wz + .22); k.box('stone', x0 - .1, lo, wz - .24, x0 + .24, hi, wz + .3); k.box('stone', x1 + .1, lo, wz - .24, x1 + .4, hi, wz + .3);
  for (let i = 0; i <= CAP.length; i++) k.box('stone', x1 - .05, lo, zz(i) - .3, x1 + .3, hi, zz(i) + .3); k.box('stone', x1, lo, WZ, x1 + .12, .5, wz); return k.list();
}

export function podium() {
  const k = new Kit(), P = [[-33.6, -13.2], [33.8, -13.2], [33.8, WZ + 23], [9, WZ + 23], [9, 12.8], [-33.6, 12.8]], one = (f) => f.o === 1, two = (f) => f.o === 2;
  P.forEach((a, i) => { const b = P[(i + 1) % P.length], h = a[1] === b[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 1.7); for (let j = 0; j <= n; j++) { const x = a[0] + (b[0] - a[0]) * j / n, z = a[1] + (b[1] - a[1]) * j / n; k.box('dark', x - .04, 0, z - .04, x + .04, 5.08, z + .04, one, 'one'); k.box('dark', x - .04, 0, z - .04, x + .04, 2.98, z + .04, two, 'two'); if (j % 4 === 0) { k.box('stone', x - .28, 0, z - .28, x + .28, 5.08, z + .28, one, 'one'); } }
    const [x0, x1, z0, z1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]; k.box('dark', x0 - .05, 3.5, z0 - .05, x1 + .05, 3.58, z1 + .05, one, 'one'); void h; });
  // white band over the shops, and the terrace rail on top of the base
  const O = [[-35, -14.6], [35.2, -14.6], [35.2, WZ + 24.4], [7.6, WZ + 24.4], [7.6, 14.2], [-35, 14.2]]; O.forEach((a, i) => { const b = O[(i + 1) % O.length], [x0, x1, z0, z1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]; k.box('stone', x0 - .12, 2.86, z0 - .12, x1 + .12, 3.5, z1 + .12, two, 'two'); rail(k, x0, z0, x1, z1, one, 'r1'); }); return k.list();
}

// one piece on top of everything: roofs, raised frame, plant room
export function crown(mat) {
  const k = new Kit(); k.box('brown', X(126) - 1.6, 2.75, -14.4, X(1500), 3.25, 14.1); k.box('brown', X(174) - 1.5, 0, Z(733), X(174) - .1, 2.8, Z(767)); for (const p of [174, 345, 500, 650.5, 804, 965, 1131, 1300, 1462]) for (const z of [-9.6, 9.6]) k.box('stone', X(p) - .2, 0, z - .2, X(p) + .2, 2.8, z + .2); k.box('sand', X(300), 0, -5.4, X(1400), 2.7, 5.4); k.box('wall', X(1375), 0, Z(557), X(1640), 3.8, Z(905));
  const a = WZ + BAY * (CAP.length - 1), b = WZ + BAY * CAP.length; for (const z of [a, b]) { k.box('stone', GX - .1, 0, z - .24, GX + .34, 3.3, z + .24); k.box('stone', X(1262) - .4, 0, z - .24, X(1262), 3.3, z + .24); } k.box('stone', GX - .1, 2.9, a, GX + .34, 3.3, b); k.box('stone', X(1262) - .4, 2.9, a, X(1262), 3.3, b); k.box('stone', GX - .1, 2.9, b - .24, X(1262), 3.3, b + .24);
  for (let x = GX; x <= X(1744) + .3; x += 1.42) k.box('dark', x - .025, 0, b + .05, x + .025, 2.3, b + .12); k.box('rail', GX, 0, b + .06, X(1744), 2.3, b + .09); k.box('stone', X(1262), 0, WZ, X(1262) + .25, .9, b); k.box('stone', X(1744) - .25, 0, WZ, X(1744) + .2, .9, b); const g = new THREE.Group(); for (const q of k.list()) { const m = new THREE.Mesh(q.geo, mat[q.mat]); g.add(m); } return g;
}
