// Any building from its floor outlines. Floor shapes, homes and inner walls come from the published plates.
// The facade (uprights, bands, railings, colours) is our reading of the published view: right in kind, not in detail.
import * as THREE from 'three';
import { light } from './materials.js';
import { Q } from './quality.js';
import { hash, cityTex } from './city.js';
import * as RERA from './rera.js';

const P2 = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i] / 100, a[i + 1] / 100]); return o; };
const areaOf = (P) => { let s = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; }); return s / 2; };
const shapeOf = (P, holes = []) => { const s = new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, z))); for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, z)))); return s; };
const slab = (P, t, holes) => new THREE.ExtrudeGeometry(shapeOf(P, holes), { depth: t, bevelEnabled: false }).rotateX(Math.PI / 2);     // top face at y = 0
export const OPEN = 1.25;

export class Boxes { // many boxes merged into one geometry
  constructor() { this.p = []; this.n = []; this.i = []; }
  add(x, y, z, yaw, w, h, d) { const c = Math.cos(yaw), s = Math.sin(yaw), k = this.p.length / 3, F = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]; F.forEach(([a, b, e], f) => { const u = b ? [1, 0, 0] : [e, 0, -a], v = b ? [0, 0, -b] : [0, 1, 0]; for (const [m, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = (a + u[0] * m + v[0] * q) * w / 2, Y = (b + u[1] * m + v[1] * q) * h / 2, Z = (e + u[2] * m + v[2] * q) * d / 2; this.p.push(x + X * c + Z * s, y + Y, z - X * s + Z * c); this.n.push(a * c + e * s, b, -a * s + e * c); } const o = k + f * 4; this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setIndex(this.i); return g; }
}
// edges of an outline with outward normals
function edges(P) { const s = areaOf(P) > 0 ? 1 : -1, out = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l > .05) out.push({ a, b, l, ux: dx / l, uz: dz / l, nx: dz / l * s, nz: -dx / l * s, yaw: Math.atan2(dz / l * s, -dx / l * s) }); }); return out; }
function strip(Ps, y0, y1) { const p = [], n = [], u = [], i = []; let U = 0; for (const P of Ps) for (const e of edges(P)) { const k = p.length / 3, [a, b] = e.nx * e.uz - e.nz * e.ux > 0 ? [e.a, e.b] : [e.b, e.a]; for (const [q, y, w] of [[a, y0, 0], [b, y0, e.l], [b, y1, e.l], [a, y1, 0]]) { p.push(q[0], y, q[1]); n.push(e.nx, 0, e.nz); u.push(U + w, y); } i.push(k, k + 2, k + 1, k, k + 3, k + 2); U += e.l; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(i); return g; }

// Rooms seen through the glass: walls, ceiling, floor and back wall are found per pixel, no extra geometry.
function glassMaterial(stage, L) {
  const m = new THREE.MeshStandardMaterial({ color: 0x4d5a62, roughness: .04, metalness: .72 }); const tint = new THREE.Color('#' + L.glass);
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uN: stage.cityNight ||= { value: 0 }, uSkyL: light.uSky, uT: { value: tint }, uBay: { value: L.bay }, tRm: { value: cityTex('rooms', stage) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 rP, rN, rV; varying float rH;').replace('#include <begin_vertex>', `#include <begin_vertex>
      mat4 rM = modelMatrix;
      #ifdef USE_INSTANCING
        rM = modelMatrix * instanceMatrix;
      #endif
      rH = rM[1][1]; rP = vec3( uv.x, uv.y * rH, floor( rM[3].y * 3.7 + rM[3].x ) ); rN = normalize( mat3( modelMatrix ) * normal ); rV = ( rM * vec4( position, 1. ) ).xyz - cameraPosition;`).replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 rP, rN, rV; varying float rH; uniform float uN, uBay; uniform vec3 uSkyL, uT; uniform sampler2D tRm; float gh( vec2 p ){ return fract( sin( dot( p, vec2( 12.9, 78.2 ) ) ) * 43758.5 ); }`)
      .replace('#include <emissivemap_fragment>', `
        // one photographed room behind every pair of bays; it shifts with the viewer, so it has depth
        vec3 N0 = normalize( rN ), T0 = vec3( N0.z, 0., -N0.x ), V0 = normalize( rV ); float W = uBay * 2., H0 = rH; vec2 cell = vec2( floor( rP.x / W ), floor( rP.z + .5 ) ); vec2 p0 = vec2( fract( rP.x / W ), clamp( rP.y / H0, 0., 1. ) ); vec3 d = vec3( dot( V0, T0 ), V0.y, max( .22, -dot( V0, N0 ) ) );
        float r1 = gh( cell ), r2 = gh( cell + 7.3 ), r3 = gh( cell * 1.7 + 2.1 ); int cx = int( floor( r1 * 4.999 ) ), cy = int( floor( r2 * 3.999 ) ); vec2 X = cx == 0 ? vec2( 9., 221. ) : cx == 1 ? vec2( 238., 445. ) : cx == 2 ? vec2( 462., 737. ) : cx == 3 ? vec2( 754., 960. ) : vec2( 979., 1188. ), Y = vec2( 8., 158. ) + float( cy ) * 167.2;
        vec2 q = clamp( ( p0 - .5 ) * vec2( .88, .90 ) + .5 + clamp( d.xy / d.z, -1.4, 1.4 ) * vec2( .055, .05 ), .004, .996 ); if( r3 > .5 ) q.x = 1. - q.x; vec2 at = vec2( mix( X.x, X.y, q.x ) / 1198., 1. - mix( Y.y, Y.x, q.y ) / 667. );
        vec3 c = textureGrad( tRm, at, dFdx( rP.xy / vec2( W, H0 ) ) * .18, dFdy( rP.xy / vec2( W, H0 ) ) * .18 ).rgb; float g0 = dot( c, vec3( .33 ) ), on = step( .42, r3 );
        float cu = r2 > .84 ? 1. : 0.; c = mix( c, vec3( .50, .46, .40 ) * ( .75 + .25 * sin( rP.x * 40. ) ), cu * .8 );
        float facing = pow( clamp( -dot( V0, N0 ), 0., 1. ), 1.4 ); vec3 room = mix( vec3( g0 ), c, .45 ) * uSkyL * .062 * facing + c * on * uN * 1.9 + c * ( 1. - on ) * uN * .05; // frames of the big windows
        vec2 fr = vec2( abs( fract( rP.x / 1.24 ) - .5 ) * 1.24, min( rP.y, H0 - rP.y ) ), fw = fwidth( rP.xy ) * .8 + .004; float frame = max( smoothstep( .62 - .034 - fw.x, .62 - .034 + fw.x, fr.x ), smoothstep( .07 + fw.y, .07 - fw.y, fr.y ) ); frame = max( frame, smoothstep( .025 + fw.y, .025 - fw.y, abs( rP.y - 2.32 ) ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .028 ), frame ); metalnessFactor *= 1. - frame; roughnessFactor = mix( roughnessFactor, .5, frame ); totalEmissiveRadiance += room * ( .55 + uT * 1.2 ) * ( 1. - frame );`); };
  return m;
}

export class Tower {
  constructor(stage, data, look, kit) {
    this.stage = stage; this.d = data; this.look = look; this.root = new THREE.Group(); this.root.name = 'tower'; this.cutaway = new THREE.Group(); this.root.add(this.cutaway); const L = look, C = (h) => new THREE.Color('#' + h), S = (o) => new THREE.MeshStandardMaterial(o);
    this.mat = { band: S({ color: C(L.band), roughness: .7 }), frame: S({ color: C(L.frame), roughness: .55, metalness: L.fin > .3 ? 0 : .3 }), roof: S({ color: C(L.roof), roughness: .92 }), soffit: S({ color: C(L.soffit || L.band), roughness: .8 }), glass: glassMaterial(stage, L), rail: S({ color: 0x86989c, roughness: .03, metalness: .55, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide }), metal: S({ color: 0x1d2022, metalness: .7, roughness: .4 }), plant: S({ color: 0x4c6a2c, vertexColors: true, roughness: .95 }), white: S({ color: 0xe9e6e0, roughness: .9 }), cap: S({ color: 0x22292b, roughness: 1 }), oak: S({ color: 0xc9a27a, roughness: .55 }) };
    if (kit) { this.kit = kit; const B = this.mat.frame = S({ color: 0x80604a, metalness: .5, roughness: .48, vertexColors: true, envMapIntensity: 1.1 }), W = this.mat.pale = S({ color: 0xe6e0d5, roughness: .62, vertexColors: true, emissive: 0xffc68a, emissiveIntensity: 0 }); this.mat.band = S({ color: 0x6f4631, metalness: .4, roughness: .5 }); this.mat.frame.name = 'frame'; stage.ticks.add(() => { const v = (stage.cityNight?.value || 0) * .8; if (Math.abs(W.emissiveIntensity - v) > .001) W.emissiveIntensity = v; return false; }); }
    if (L.custom) Object.assign(this.mat, RERA.materials());
    // storeys: every published floor, plus plain storeys below or between where no plate exists
    this.shapes = data.shapes.map((s) => ({ out: s.outline.map(P2), glass: (s.glass || s.outline).map(P2), walls: s.walls.map((w) => w.map(P2)), floors: [] })); if (kit) this.shapes.forEach((s, i) => { const k = kit.ring[i], a = kit.paths[k].reduce((o, v, n) => (n % 2 ? o.at(-1).push(v) : o.push([v]), o), []); s.skin = k; s.glass = [a]; s.edge = s.out; s.out = [a]; }); this.levels = []; const blocks = [...new Set(data.floors.map((f) => f.b))]; this.blocks = blocks; this.top = 0;
    for (const b of blocks) { const F = data.floors.filter((f) => f.b === b).sort((x, y) => x.o - y.o), at = data.blocks?.[b] || [0, 0, 0]; let y = 0; const lo = Math.min(1, F[0].o), hi = F.at(-1).o; for (let o = lo; o <= hi; o++) { if (o === 0 && F[0].o > 0) continue; const f = F.find((q) => q.o === o), ref = f || F.find((q) => q.o > o) || F.at(-1), h = o === lo ? L.ground : kit && o === hi ? 5.45 : L.floor, v = { b, o, id: f?.id ?? String(o), f, y, h, shape: ref.shape, at }; y += h; this.levels.push(v); this.shapes[ref.shape].floors.push(v); } const last = this.levels.at(-1); last.roof = y; this.top = Math.max(this.top, y); }
    this.meshes = []; this.pick = []; const Ps = this.levels.flatMap((v) => this.shapes[v.shape].out.flat().map(([x, z]) => [x + v.at[0], z + v.at[1]])); this.box = [Math.min(...Ps.map((p) => p[0])), Math.min(...Ps.map((p) => p[1])), Math.max(...Ps.map((p) => p[0])), Math.max(...Ps.map((p) => p[1]))];
    for (const s of this.shapes) if (s.floors.length) this.#shape(s); this.#roofs(); this.#plants(); this.#base(); this.root.traverse((o) => { if (o.isMesh && !o.material.transparent && !o.userData.pick) { o.castShadow = o.receiveShadow = true; } }); this.open(null);
  }
  // one set of meshes per floor shape, repeated for each storey that uses it
  #inst(geo, mat, s, kind, fit) { const im = new THREE.InstancedMesh(geo, mat, s.floors.length); im.userData = { s, kind, fit }; im.frustumCulled = false; this.root.add(im); this.meshes.push(im); return im; }
  #shape(s) {
    const L = this.look, T = .32, gl = s.glass.map(edges), ol = s.out.map(edges); const sg = s.out.map((P) => slab(P, T)); const merged = this.#merge(sg); this.#inst(merged, this.mat.band, s, 'slab', false);
    this.#inst(strip(s.glass, 0, 1), this.mat.glass, s, 'skin', true);
    if (L.custom) { const i = this.shapes.indexOf(s); for (const q of i ? RERA.typical(this.d.glazing) : RERA.podium()) Object.assign(this.#inst(q.geo, this.mat[q.mat], s, 'skin', false).userData, { only: q.only, keep: !q.hide }); this.#pick(s); return; }
    if (s.skin) { const put = (n, m) => { const o = this.kit.scene.getObjectByName(n); o.updateMatrixWorld(true); o.traverse((q) => { if (q.isMesh) this.#inst(q.geometry, q.material.name === 'white' ? this.mat.pale : q.material.name === 'bronze' ? this.mat.frame : this.mat.metal, s, 'skin', false).userData.only = n.startsWith('base') ? 0 : null; }); }; for (const n of { main: ['ring', 'ring_frame'], crown: ['crown', 'crown_frame'], base: ['base', 'base_frame'] }[s.skin]) put(n); this.#pick(s); return; }
    // uprights at every bay, deeper fins where the building has them, sill and head rails
    const U = new Boxes(), R = new Boxes(), step = L.bay; for (const E of gl) for (const e of E) { const n = Math.max(1, Math.round(e.l / step)); for (let i = 0; i <= n; i++) { const t = e.l * i / n, x = e.a[0] + e.ux * t, z = e.a[1] + e.uz * t, d = i % 2 && L.fin < .3 ? .10 : Math.max(.12, L.fin); U.add(x + e.nx * d / 2, .5, z + e.nz * d / 2, e.yaw, L.fin > .3 ? .26 : .075, 1, d); } if (e.l > .6 && Q.level > 0) { const x = (e.a[0] + e.b[0]) / 2, z = (e.a[1] + e.b[1]) / 2; R.add(x + e.nx * .05, .04, z + e.nz * .05, e.yaw, e.l, .09, .13); R.add(x + e.nx * .04, .80, z + e.nz * .04, e.yaw, e.l, .05, .10); } }
    this.#inst(U.geo(), this.mat.frame, s, 'skin', true); if (R.p.length) this.#inst(R.geo(), L.fin > .3 ? this.mat.metal : this.mat.frame, s, 'skin', false).userData.lift = .02;
    // railings along the outer edge
    if (L.rail === 'glass' || L.rail === 'bars') { const pull = s.out.map((P) => P); if (L.rail === 'glass') this.#inst(strip(pull, .08, 1.06), this.mat.rail, s, 'rail', false).renderOrder = 4; const H = new Boxes(); for (const E of ol) for (const e of E) { const x = (e.a[0] + e.b[0]) / 2 - e.nx * .04, z = (e.a[1] + e.b[1]) / 2 - e.nz * .04; H.add(x, 1.08, z, e.yaw, e.l, .05, .06); if (L.rail === 'bars' && Q.level > 0) { const n = Math.max(1, Math.round(e.l / (Q.level > 1 ? .22 : .45))); for (let i = 0; i < n; i++) { const t = e.l * (i + .5) / n; H.add(e.a[0] + e.ux * t - e.nx * .04, .56, e.a[1] + e.uz * t - e.nz * .04, e.yaw, .022, .98, .022); } } } this.#inst(H.geo(), this.mat.metal, s, 'rail', false); }
    if (L.rail === 'louvre') { const H = new Boxes(); for (const E of ol) for (const e of E) { const x = (e.a[0] + e.b[0]) / 2, z = (e.a[1] + e.b[1]) / 2; for (let i = 0; i < 5; i++) H.add(x - e.nx * .08, 2.05 + i * .2, z - e.nz * .08, e.yaw, e.l, .13, .05); H.add(x - e.nx * .05, 1.0, z - e.nz * .05, e.yaw, e.l, .05, .05); const n = Math.max(1, Math.round(e.l / 2.4)); for (let i = 0; i <= n; i++) H.add(e.a[0] + e.ux * e.l * i / n - e.nx * .05, 1.45, e.a[1] + e.uz * e.l * i / n - e.nz * .05, e.yaw, .05, 2.9, .05); } this.#inst(H.geo(), this.mat.band, s, 'rail', false); }
    this.#pick(s);
  }
  #pick(s) {
    const pk = this.#inst(this.#merge(s.out.map((P) => slab(P, 1).translate(0, 1, 0))), this.pickMat ||= new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), s, 'pick', true); pk.userData.pick = true; pk.visible = false; this.pick.push(pk);
  }
  #merge(L) { if (L.length === 1) return L[0]; const p = [], n = []; for (const g0 of L) { const g = g0.index ? g0.toNonIndexed() : g0; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; }
  // roof slab wherever a storey is not covered by the one above
  #roofs() {
    const L = this.look; this.roofs = []; for (const v of this.levels) { const up = this.levels.find((q) => q.b === v.b && q.o > v.o); if (up && up.shape === v.shape) continue; const g = new THREE.Group(), s = this.shapes[v.shape], y = v.y + v.h, bx = new Boxes(); for (const P of s.out) { g.add(new THREE.Mesh(slab(P, .34), this.mat.roof)); if (!up || this.shapes[up.shape].out.length !== s.out.length) for (const e of edges(P)) bx.add((e.a[0] + e.b[0]) / 2 - e.nx * .12, .45, (e.a[1] + e.b[1]) / 2 - e.nz * .12, e.yaw, e.l, .9, .2); }
      if (!up && L.custom) { g.add(RERA.crown(this.mat)); } else if (!up) { const K = new Boxes(); for (const P of s.glass) { const A = Math.abs(areaOf(P)); if (A < 60) continue; const cx = P.reduce((q, p) => q + p[0], 0) / P.length, cz = P.reduce((q, p) => q + p[1], 0) / P.length, w = Math.sqrt(A); K.add(cx, 1.4, cz, 0, w * .34, 2.8, w * .22); for (let i = 0; i < 7; i++) K.add(cx + (hash(i, w) - .5) * w * .6, .6, cz + (hash(w, i) - .5) * w * .45, 0, 1.6, 1.2, 1.1);
          if (L.crown === 'canopy') { const c = new THREE.Mesh(slab(P.map(([x, z]) => [cx + (x - cx) * 1.12, cz + (z - cz) * 1.12]), .4), this.mat.band); c.position.y = 3.6; g.add(c); for (const e of edges(P)) K.add(e.a[0], 1.7, e.a[1], 0, .3, 3.4, .3); }
          if (L.crown === 'pergola') for (const e of edges(P)) { const n = Math.max(1, Math.round(e.l / 1.6)); for (let i = 0; i < n; i++) { const t = e.l * (i + .5) / n; K.add(e.a[0] + e.ux * t, 1.6, e.a[1] + e.uz * t, e.yaw, .08, 3.2, .08); K.add(e.a[0] + e.ux * t - e.nx * 1.1, 3.2, e.a[1] + e.uz * t - e.nz * 1.1, e.yaw, .1, .16, 2.6); } }
          if (L.crown === 'fins') for (const e of edges(P)) { const n = Math.max(1, Math.round(e.l / L.bay)); for (let i = 0; i <= n; i++) { const t = e.l * i / n; K.add(e.a[0] + e.ux * t + e.nx * .4, 1.9, e.a[1] + e.uz * t + e.nz * .4, e.yaw, .3, 3.8, .9); } }
          if (L.crown === 'glass') { const r = new THREE.Mesh(strip([P], .3, 2.2), this.mat.rail); g.add(r); } } if (K.p.length) g.add(new THREE.Mesh(K.geo(), L.crown === 'fins' || L.crown === 'canopy' ? this.mat.frame : this.mat.metal)); }
      if (bx.p.length) g.add(new THREE.Mesh(bx.geo(), this.mat.band)); g.position.set(v.at[0], y, v.at[1]); g.userData.v = v; this.roofs.push(g); this.root.add(g); }
  }
  #plants() { const k = this.look.plants; if (!k || !Q.level) return; const L = []; for (const v of this.levels) { if (v.o < 2) continue; for (const P of this.shapes[v.shape].out) for (const e of edges(P)) for (let t = .4; t < e.l; t += .9) if (hash(t + e.a[0] * 3 + v.o * 7, e.a[1] + v.o) < k * .55) L.push([e.a[0] + e.ux * t - e.nx * .3 + v.at[0], v.y + .35, e.a[1] + e.uz * t - e.nz * .3 + v.at[1], .32 + hash(t, v.o) * .42, v]); } const lim = [0, 900, 3200, 6000][Q.level], use = L.length > lim ? L.filter((_, i) => hash(i, 1) < lim / L.length) : L; if (!use.length) return; const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const q = .75 + .4 * hash(Math.round(p.getX(i) * 9), Math.round(p.getZ(i) * 9)); p.setXYZ(i, p.getX(i) * q, p.getY(i) * q, p.getZ(i) * q); const s = .45 + .55 * (p.getY(i) + 1) / 2; c.push(s, s, s); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); const im = this.plants = new THREE.InstancedMesh(g, this.mat.plant, use.length); im.userData.L = use; im.frustumCulled = false; this.root.add(im); }
  #base() { for (const b of this.blocks) { const v = this.levels.find((q) => q.b === b); for (const P of this.shapes[v.shape].out) { const m = new THREE.Mesh(slab(P, 4), this.mat.band); m.position.set(v.at[0], .02, v.at[1]); m.scale.set(1, 1, 1); this.root.add(m); } } }

  // open(level): lift off everything above it and its own facade; open(null): whole building
  open(v, how = 'cut') {
    this.at = v; const walk = how === 'walk'; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), S = (x, y, z) => new THREE.Vector3(x, y, z); const see = (f, k) => !v || walk || f.b !== v.b || (k === 'slab' ? f.o <= v.o : f.o < v.o);
    for (const m of this.meshes) { const { s, kind, fit } = m.userData; let n = 0; m.userData.list = []; for (const f of s.floors) if ((m.userData.only == null || (typeof m.userData.only === 'function' ? m.userData.only(f) : f.o === m.userData.only)) && see(f, kind) && !(walk && f === v && kind === 'skin' && !m.userData.keep && m.material !== this.mat.frame)) { const h = f.h - .32; m.setMatrixAt(n++, M.compose(S(f.at[0], f.y + (fit ? 0 : kind === 'skin' ? 0 : 0), f.at[1]), q, S(1, kind === 'pick' ? f.h : fit ? h : 1, 1))); m.userData.list.push(f); } m.count = n; m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
    for (const g of this.roofs) g.visible = see(g.userData.v, 'roof'); if (this.plants) { let n = 0; for (const t of this.plants.userData.L) if (see(t[4], 'rail')) this.plants.setMatrixAt(n++, M.compose(S(t[0], t[1], t[2]), q, S(t[3], t[3] * .9, t[3]))); this.plants.count = n; this.plants.instanceMatrix.needsUpdate = true; }
    this.cutaway.children.forEach((c) => c.traverse((o) => o.geometry?.dispose())); this.cutaway.clear(); this.homes = []; if (v?.f && how === 'cut') this.#cut(v); this.stage.shadowDirty = this.stage.dirty = true;
  }
  #cut(v) {
    const g = this.cutaway, s = this.shapes[v.shape]; g.position.set(v.at[0], v.y, v.at[1]); const floor = new THREE.Mesh(this.#merge(s.out.map((P) => slab(P, .02))), this.mat.white); floor.position.y = .015; floor.receiveShadow = true; g.add(floor);
    for (const [n, f] of v.f.homes) { const P = P2(f), u = this.unit(v.f.id, n, v.b), m = new THREE.Mesh(new THREE.ShapeGeometry(shapeOf(P)).rotateX(Math.PI / 2), this.oakFor()); m.position.y = .03; m.material.side = THREE.DoubleSide; m.receiveShadow = true; const t = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); t.position.y = .045; t.renderOrder = 3; m.userData.home = n; g.add(m, t); this.homes.push({ n, u, P, floor: m, tint: t }); }
    if (s.walls.length) { const W = this.#merge(s.walls.map((w) => { const e = new THREE.ExtrudeGeometry(shapeOf(w[0], w.slice(1)), { depth: OPEN, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, OPEN, 0); return e; })); const cap = new THREE.Mesh(W, this.wallMat ||= (() => { const m = new THREE.MeshStandardMaterial({ color: 0xe9e6e0, roughness: .92, side: THREE.DoubleSide }); m.onBeforeCompile = (q) => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying float wY;').replace('#include <begin_vertex>', '#include <begin_vertex>\n wY = position.y;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying float wY;').replace('#include <color_fragment>', `#include <color_fragment>\n if( wY > ${(OPEN - .004).toFixed(3)} ) diffuseColor.rgb = vec3( .018, .024, .026 );`); }; return m; })()); cap.castShadow = cap.receiveShadow = true; g.add(cap); }
    // party lines between homes where the plate shows no wall, and the outer glass as a low edge
    const B = new Boxes(); if (!s.walls.length || s.walls.length < v.f.homes.length) for (const [, f] of v.f.homes) for (const e of edges(P2(f))) if (e.l > .5) B.add((e.a[0] + e.b[0]) / 2, OPEN * .36, (e.a[1] + e.b[1]) / 2, e.yaw, e.l, OPEN * .72, .1); for (const P of s.glass) for (const e of edges(P)) B.add((e.a[0] + e.b[0]) / 2, .05, (e.a[1] + e.b[1]) / 2, e.yaw, e.l, .1, .12); const bm = new THREE.Mesh(B.geo(), this.mat.white); bm.castShadow = true; g.add(bm); const gl = new THREE.Mesh(strip(s.glass, .1, OPEN), this.mat.rail); gl.renderOrder = 4; g.add(gl);
  }
  oakFor() { if (this.oakM) return this.oakM; const m = this.oakM = this.mat.oak, tl = new THREE.TextureLoader(); if (Q.v.tex) { const t = tl.load('assets/tex/oak_veneer_01_c.webp', () => { m.map = t; m.color.set(0xffffff); m.needsUpdate = true; this.stage.dirty = true; }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 1.9, 1 / 1.9); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; } return m; }
  unit(f, n, b) { return this.d.byKey ? this.d.byKey.get(f + '|' + n) : null; }
  level(b, id) { return this.levels.find((v) => v.b === b && v.id === id); }
  tint(fn) { for (const h of this.homes) { const t = fn(h), m = h.tint.material, a = m.opacity, z = t ? t[1] : 0; if (t) m.color.set(t[0]); this.stage.tween(.25, (k) => { m.opacity = a + (z - a) * k; }); } this.stage.dirty = true; }
  // glowing band round one storey, on hover
  hot(v) {
    const S = this.stage, O = S.post.over; if (this.band) { O.remove(this.band); this.band.geometry.dispose(); this.band = null; }
    if (v) { const m = this.bandMat ||= new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { tD: { value: S.post.main.depthTexture } }, vertexShader: 'void main(){ gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4( position, 1. ); }',
        fragmentShader: 'uniform sampler2D tD; void main(){ vec2 s = vec2( textureSize( tD, 0 ) ); if( gl_FragCoord.z > texture2D( tD, gl_FragCoord.xy / s ).r + .00002 ) discard; gl_FragColor = vec4( 1., .80, .50, .42 ); }' });
      const P = RERA.ONE, w = []; for (let i = 0; i < P.length - 1; i++) w.push([P[i], P[i + 1]]); const p = [], ix = []; for (const [a, b] of w) { const k = p.length / 3; p.push(a[0], 0, a[1], b[0], 0, b[1], b[0], v.h, b[1], a[0], v.h, a[1]); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
      this.band = new THREE.Mesh(g, m); this.band.frustumCulled = false; this.band.position.set(v.at[0], v.y, v.at[1]); O.add(this.band); } S.overDirty = true; }
  // where to stand to look out of a home: the middle of its longest edge that is on the facade
  outlook(v, n) {
    const f = v.f.homes.find((h) => h[0] === n); if (!f) return null; const out = this.shapes[v.shape].out.flatMap(edges), away = (x, z) => Math.min(...out.map((e) => { const t = Math.max(0, Math.min(e.l, (x - e.a[0]) * e.ux + (z - e.a[1]) * e.uz)); return Math.hypot(x - e.a[0] - e.ux * t, z - e.a[1] - e.uz * t); }));
    const L = edges(P2(f[1])).map((e) => { const x = (e.a[0] + e.b[0]) / 2, z = (e.a[1] + e.b[1]) / 2; return { l: e.l, x, z, nx: e.nx, nz: e.nz, d: away(x, z), front: away(x + e.nx * .6, z + e.nz * .6) }; });
    // some homes sit behind a deep terrace: take the nearest edge that faces the outside, and stand at the facade
    for (const far of [.9, 2, 4]) { const q = L.filter((e) => e.d < far && (far < 1 || e.front < e.d)).sort((a, b) => b.l - a.l)[0]; if (q) { const k = far < 1 ? -.45 : q.d - .45; return { l: q.l, x: q.x + q.nx * k + v.at[0], z: q.z + q.nz * k + v.at[1], nx: q.nx, nz: q.nz }; } } return null;
  }
}
export { P2, areaOf };
