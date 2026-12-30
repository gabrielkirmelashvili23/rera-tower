// The camera: planar reflections, contact shading, sunbeams, bloom, lens and colour grade.
// Order: mirror image -> scene (linear HDR) -> half-size shading and beams -> bloom -> lens, tone curve, grade.
import * as THREE from 'three';
import { light } from './materials.js';
import { Q } from './quality.js';

const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4( position.xy, 0., 1. ); }';
const LENS = /* glsl */`
  uniform vec2 uTan; uniform float uPan;
  // cylindrical (Panini) lens: a wide view without stretched corners. Screen -> rendered image, both -1..1
  vec2 lens( vec2 s ){ if( uPan < .001 ) return s; float d = uPan, L = atan( uTan.x ), S0 = ( d + 1. ) / ( d + cos( L ) ), hm = S0 * sin( L ); vec2 p = s * vec2( hm, hm * uTan.y / uTan.x );
    float k = p.x * p.x / ( ( d + 1. ) * ( d + 1. ) ), c = ( -k * d + sqrt( max( 0., k * k * d * d - ( k + 1. ) * ( k * d * d - 1. ) ) ) ) / ( k + 1. ), S = ( d + 1. ) / ( d + c ), lon = atan( p.x, S * c ); return vec2( tan( lon ), p.y / ( S * cos( lon ) ) ) / uTan; }`;

const SHADE = /* glsl */`
  precision highp sampler2DShadow; varying vec2 u; uniform sampler2D tDepth; uniform sampler2DShadow tSun; uniform mat4 uIP, uCam, uSunM; uniform vec2 uPx; uniform vec3 uSunDir; uniform float uR, uAO, uBeam, uFar;
  vec3 at( vec2 q ){ q = ( floor( q / uPx ) + .5 ) * uPx; vec4 v = uIP * vec4( vec3( q, texture2D( tDepth, q ).r ) * 2. - 1., 1. ); return v.xyz / v.w; }
  float bayer( vec2 p ){ ivec2 i = ivec2( p ) & 3; int a = i.x ^ i.y; return ( float( ( ( a & 1 ) << 3 ) | ( ( i.y & 1 ) << 2 ) | ( a & 2 ) | ( i.y >> 1 ) ) + .5 ) / 16.; }
  void main(){
    vec2 u0 = u + uPx * .25; vec3 p = at( u0 ); float ao = 1., beam = 0., n0 = bayer( gl_FragCoord.xy );
    if( uAO > 0. && -p.z < 120. ){
      vec3 r = at( u0 + vec2( uPx.x, 0. ) ) - p, l = p - at( u0 - vec2( uPx.x, 0. ) ), t = at( u0 + vec2( 0., uPx.y ) ) - p, b = p - at( u0 - vec2( 0., uPx.y ) );
      vec3 n = normalize( cross( abs( r.z ) < abs( l.z ) ? r : l, abs( t.z ) < abs( b.z ) ? t : b ) ); float R = uR * ( 1. + -p.z * .03 ), o = 0.; vec2 k = R / -p.z / vec2( uIP[0][0], uIP[1][1] ) * .5; k = min( k, vec2( .16 ) );
      for( int i = 0; i < 12; i++ ){ float a = ( float( i ) + n0 ) * 2.39996, q = sqrt( ( float( i ) + .5 ) / 12. ); vec3 d = at( u0 + vec2( cos( a ), sin( a ) ) * q * k ) - p; float D = length( d ); o += max( 0., dot( n, d ) / ( D + 1e-4 ) - .12 ) * smoothstep( R * 1.6, R * .3, D ); }
      ao = clamp( 1. - o / 12. * 2.1 * uAO, 0., 1. );
    }
    if( uBeam > 0. ){
      vec3 w = ( uCam * vec4( p, 1. ) ).xyz, o = uCam[3].xyz, d = w - o; float D = min( length( d ), uFar ); d = normalize( d ); float g = .62, c = dot( d, uSunDir ), ph = ( 1. - g * g ) / pow( 1. + g * g - 2. * g * c, 1.5 ) * .25 + .10;
      for( int i = 0; i < 22; i++ ){ float t = ( float( i ) + n0 ) / 22.; t *= t; vec4 s = uSunM * vec4( o + d * t * D, 1. ); vec3 q = s.xyz / s.w; float lit = all( lessThan( abs( q.xy - .5 ), vec2( .5 ) ) ) && q.z < 1. ? texture( tSun, vec3( q.xy, q.z - .0004 ) ) : 0.; beam += lit * 2. * ( float( i ) + n0 ) / 484. * D; }
      beam *= ph * uBeam;
    }
    gl_FragColor = vec4( beam, ao, -p.z, 1. );
  }`;
const DOWN = 'varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float cut; void main(){ vec3 c = vec3( 0. ); for( int i = 0; i < 4; i++ ){ vec2 o = vec2( i & 1, i >> 1 ) * 2. - 1.; vec3 s = min( texture2D( t, u + o * px ).rgb, vec3( 60. ) ); if( cut > 0. ){ float l = max( s.r, max( s.g, s.b ) ); s *= smoothstep( cut, cut * 2.4, l ) / ( 1. + l * .12 ); } c += s; } gl_FragColor = vec4( c * .25, 1. ); }';
const UP = 'varying vec2 u; uniform sampler2D t, base; uniform vec2 px; uniform float w; void main(){ vec3 c = texture2D( t, u ).rgb * 4.; for( int i = 0; i < 4; i++ ){ vec2 o = vec2( i & 1, i >> 1 ) * 2. - 1.; c += texture2D( t, u + o * px ).rgb * 2. ; } gl_FragColor = vec4( texture2D( base, u ).rgb + c / 12. * w, 1. ); }';
const FINAL = /* glsl */`
  varying vec2 u; uniform sampler2D tScene, tShade, tBloom, tDepth; uniform vec2 uPx, uNF; uniform vec3 uBeamC, uCool, uWarm; uniform float uLite, uBloom, uBlur, uGrain, uVig, uSat; uniform mat4 uRe; ${LENS}
  // The shading noise repeats every 4 x 4 texels, so a 4 x 4 box cancels it exactly. Depth comes from the full-size image.
  vec3 shade( vec2 q, float z ){ vec3 s = vec3( 0. ); float W = 0.; vec2 S = .5 / uPx, b = q * S - 2., f = fract( b ); b = floor( b ); for( int y = 0; y < 5; y++ ) for( int x = 0; x < 5; x++ ){ vec3 k = texture2D( tShade, ( b + vec2( x, y ) + .5 ) / S ).rgb; float w = ( x == 0 ? 1. - f.x : x == 4 ? f.x : 1. ) * ( y == 0 ? 1. - f.y : y == 4 ? f.y : 1. ) / ( .03 + abs( k.b - z ) / z ); s += k * w; W += w; } return s / max( W, 1e-5 ); }
  void main(){
    vec2 q = lens( u * 2. - 1. ) * .5 + .5; float z = uNF.x * uNF.y / ( uNF.y - texture2D( tDepth, q ).r * ( uNF.y - uNF.x ) ); vec3 c = texture2D( tScene, q ).rgb;
    if( uBlur > 0. ){ vec4 h = uRe * vec4( vec3( q, texture2D( tDepth, q ).r ) * 2. - 1., 1. ); vec2 v = clamp( ( q - ( h.xy / h.w * .5 + .5 ) ) * uBlur, -.03, .03 ); if( dot( v, v ) > 1e-7 ){ for( int i = 1; i < 7; i++ ) c += texture2D( tScene, q - v * ( float( i ) / 6. - .5 ) ).rgb; c /= 7.; } }
    vec3 s = uLite > .5 ? vec3( 0., 1., 1. ) : shade( q, z ); float lum = dot( c, vec3( .3, .55, .15 ) ); c *= mix( s.g, 1., smoothstep( 1.2, 5., lum ) ); c += uBeamC * s.r + texture2D( tBloom, q ).rgb * uBloom;
    float r = length( ( u - .5 ) * vec2( 1., .82 ) ); c *= 1. - uVig * smoothstep( .32, .82, r );
    gl_FragColor = vec4( c, 1. );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    vec3 g = gl_FragColor.rgb; float l = dot( g, vec3( .3, .55, .15 ) ); g = mix( vec3( l ), g, uSat ); g += uCool * ( 1. - smoothstep( 0., .5, l ) ) * smoothstep( 0., .06, l ) + uWarm * smoothstep( .45, 1., l ); g = mix( g, g * g * ( 3. - 2. * g ), .30 );
    g += ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - .5 ) * uGrain; gl_FragColor.rgb = g;
  }`;

const ADD = 'varying vec2 u; uniform sampler2D a, b; uniform float k; void main(){ gl_FragColor = vec4( mix( texture2D( a, u ).rgb, min( texture2D( b, u ).rgb, vec3( 26. ) ), k ), 1. ); }';

export class Post {
  constructor(stage) {
    this.stage = stage; this.r = stage.renderer; this.on = true; this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.size = new THREE.Vector2();
    const H = THREE.HalfFloatType, rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: H, depthBuffer: false, ...o }), M = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false });
    this.main = rt({ depthBuffer: true, samples: Q.v.samples, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) }); this.shade = rt({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.chain = Array.from({ length: 6 }, () => rt()); this.upc = Array.from({ length: 5 }, () => rt());
    this.mir = rt({ depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true; light.tMirror.value = this.black;
    const v2 = () => new THREE.Vector2(), m4 = () => new THREE.Matrix4(), c3 = (x = 0) => new THREE.Color(x, x, x);
    this.acc = [rt({ type: THREE.FloatType }), rt({ type: THREE.FloatType })]; this.held = rt(); this.mixed = rt(); this.mA = M(ADD, { a: null, b: null, k: 1 }); this.over = new THREE.Scene(); this.seen = 0; this.mS = M(SHADE, { tDepth: this.main.depthTexture, tSun: null, uIP: m4(), uCam: m4(), uSunM: m4(), uPx: v2(), uSunDir: new THREE.Vector3(), uR: .4, uAO: 1, uBeam: 0, uFar: 12 }); this.mD = M(DOWN, { t: null, px: v2(), cut: 0 }); this.mU = M(UP, { t: null, base: null, px: v2(), w: 1 });
    this.mF = M(FINAL, { tScene: this.main.texture, tShade: this.shade.texture, tBloom: this.upc[0].texture, tDepth: this.main.depthTexture, uPx: v2(), uNF: v2(), uBeamC: c3(), uCool: new THREE.Vector3(-.010, .0, .012), uWarm: new THREE.Vector3(.006, .004, -.002), uBloom: .1, uBlur: 0, uLite: 0, uGrain: .016, uVig: .3, uSat: 1.26, uRe: m4(), uTan: v2(), uPan: 0 }); this.mF.toneMapped = true;
    this.vp = m4(); this.prev = null; this.vcam = new THREE.PerspectiveCamera(); this.level = Q.v.post;
  }
  resize() { const s = this.r.getDrawingBufferSize(this.size), w = Math.max(2, s.x), h = Math.max(2, s.y); if (this.w === w && this.h === h) return; this.w = w; this.h = h; this.main.setSize(w, h); this.shade.setSize(w >> 1, h >> 1); this.mir.setSize(w >> 1, h >> 1); for (const t of [...this.acc, this.held, this.mixed]) t.setSize(w, h); this.prev = null; this.chain.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); this.upc.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); }
  pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }

  // mirror image of the scene under a level surface (polished floor, river)
  mirror(y) {
    const c = this.stage.camera, v = this.vcam, P = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld); if (y == null || this.level < 2 || P.y < y + .05) { light.uMirror.value = 0; return; }
    const d = new THREE.Vector3(0, 0, -1).transformDirection(c.matrixWorld), up = new THREE.Vector3(0, 1, 0).transformDirection(c.matrixWorld); d.y *= -1; up.y *= -1; v.position.set(P.x, 2 * y - P.y, P.z); v.up.copy(up).negate(); v.lookAt(v.position.clone().add(d)); v.updateMatrixWorld(); v.projectionMatrix.copy(c.projectionMatrix); v.far = c.far;
    light.uMirrorM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    // slanted near plane cuts away everything under the surface
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(y + .004)).applyMatrix4(v.matrixWorldInverse), C = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = v.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(C.x) + e[8]) / e[0], (Math.sign(C.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); C.multiplyScalar(2 / C.dot(q)); e[2] = C.x; e[6] = C.y; e[10] = C.z + 1; e[14] = C.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const keep = light.uMirror.value; light.tMirror.value = this.black; light.uMirror.value = 0; this.r.setRenderTarget(this.mir); this.r.clear(); this.r.render(this.stage.scene, v); light.tMirror.value = this.mir.texture; light.uMirror.value = 1; return keep;
  }
  blend(a, b, k, to) { const U = this.mA.uniforms; U.a.value = a.texture; U.b.value = b.texture; U.k.value = k; this.pass(this.mA, to); }
  // the moving picture, kept while the better one is being collected
  hold() { this.blend(this.main, this.main, 1, this.held); this.seen = 0; this.got = 0; }
  add(i) { const r = this.r, S = this.stage; r.setRenderTarget(this.main); r.clear(); r.render(S.scene, S.camera); const [a, b] = this.acc; this.blend(a, this.main, 1 / (i + 1), b); this.acc.reverse(); this.got = i + 1; }
  show(k = this.seen) { this.seen = k; this.blend(this.held, this.acc[0], this.got ? k * k * (3 - 2 * k) : 0, this.mixed); this.finish(this.mixed.texture, true); }
  render() { const S = this.stage, r = this.r, c = S.camera; this.resize(); c.updateMatrixWorld(); this.mirror(S.mirrorY); r.setRenderTarget(this.main); r.clear(); r.render(S.scene, c); this.finish(this.main.texture); }
  finish(tex, still) {
    const S = this.stage, r = this.r, c = S.camera, F = this.mF.uniforms, G = this.mS.uniforms; c.updateMatrixWorld(); F.tScene.value = tex;
    const lite = this.level < 1 && !still && !S.sharp; F.uLite.value = lite ? 1 : 0; F.uBlur.value = 0;
    if (!lite) {
    // contact shading and sunbeams, half size
    const sh = S.sun.shadow, lit = S.sun.castShadow && sh.map && S.sunI > .1; G.uIP.value.copy(c.projectionMatrixInverse); G.uCam.value.copy(c.matrixWorld); G.uPx.value.set(1 / this.w, 1 / this.h); G.uR.value = S.inside ? .42 : S.cutaway ? .5 : 1.5; G.uAO.value = (S.inside ? .8 : 1) * (S.inside || S.cutaway ? 1 : 1 - .55 * this.seen * (still ? 1 : 0)); G.tSun.value = lit ? sh.map.depthTexture : null; G.uSunM.value.copy(sh.matrix); if (S.sunDir) G.uSunDir.value.copy(S.sunDir); G.uFar.value = S.inside ? 13 : 260; G.uBeam.value = lit && !S.cutaway && !lite ? (S.inside ? .009 : .00042) * (1 + (S.haze || 0) * 3) : 0; F.uBeamC.value.copy(S.sun.color).multiplyScalar((S.sunI || 0) * (S.inside ? .5 : .32));
    if (G.tSun.value) this.pass(this.mS, this.shade); else { G.uBeam.value = 0; this.pass(this.mS, this.shade); }
    // bloom: six halvings, added back up
    const D = this.mD.uniforms, U = this.mU.uniforms; let src = { texture: tex }; this.chain.forEach((t, i) => { D.t.value = src.texture; D.px.value.set(.5 / t.width, .5 / t.height); D.cut.value = i ? 0 : 1.15; this.pass(this.mD, t); src = t; });
    for (let i = 4; i >= 0; i--) { U.t.value = src.texture; U.base.value = this.chain[i].texture; U.px.value.set(1 / src.width, 1 / src.height); U.w.value = .82; this.pass(this.mU, this.upc[i]); src = this.upc[i]; }
    }
    this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); F.uBlur.value = this.prev && this.level > 1 && !S.reduced && !S.sharp && S.flight ? .2 : 0; F.uRe.value.copy(this.prev || this.vp).multiply(this.vp.clone().invert()); (this.prev ||= new THREE.Matrix4()).copy(this.vp);
    F.uPx.value.set(1 / this.w, 1 / this.h); F.uNF.value.set(c.near, c.far); F.uBloom.value = lite ? 0 : .085 + (S.lamps || 0) * .07; F.uTan.value.set(Math.tan(c.fov * Math.PI / 360) * c.aspect, Math.tan(c.fov * Math.PI / 360)); F.uPan.value = S.pan || 0; this.pass(this.mF, null); if (this.over.children.length) { r.autoClear = false; r.render(this.over, c); r.autoClear = true; }
  }
}

// The same lens in script, for clicks and floating labels. All values are -1..1 across the screen.
export function lensIn(sx, sy, c, d) { if (!d) return [sx, sy]; const ty = Math.tan(c.fov * Math.PI / 360), tx = ty * c.aspect, L = Math.atan(tx), hm = (d + 1) / (d + Math.cos(L)) * Math.sin(L), x = sx * hm, y = sy * hm * ty / tx, k = x * x / (d + 1) ** 2, q = (-k * d + Math.sqrt(Math.max(0, k * k * d * d - (k + 1) * (k * d * d - 1)))) / (k + 1), S = (d + 1) / (d + q), lon = Math.atan2(x, S * q); return [Math.tan(lon) / tx, y / (S * Math.cos(lon)) / ty]; }
export function lensOut(nx, ny, c, d) { if (!d) return [nx, ny]; const ty = Math.tan(c.fov * Math.PI / 360), tx = ty * c.aspect, L = Math.atan(tx), hm = (d + 1) / (d + Math.cos(L)) * Math.sin(L), lon = Math.atan(nx * tx), S = (d + 1) / (d + Math.cos(lon)); return [S * Math.sin(lon) / hm, S * ny * ty * Math.cos(lon) / (hm * ty / tx)]; }
