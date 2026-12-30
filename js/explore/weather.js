// Weather: clear, cloudy, rain, fog, snow. Changes sun, sky, haze, wet ground, and drops around the viewer.
import * as THREE from 'three';
import { base } from './materials.js';
import { Q } from './quality.js';

//             sun   grey  cloud haze  wet  snow  fog near/far factor
export const WEATHER = { clear: { sun: 1, grey: 0, cloud: .55, haze: .15, wet: 0, snow: 0, fog: 1 }, cloudy: { sun: .22, grey: .62, cloud: 1, haze: .3, wet: 0, snow: 0, fog: .8 }, rain: { sun: .05, grey: .82, cloud: 1.2, haze: .5, wet: 1, snow: 0, fog: .42 }, fog: { sun: .30, grey: .7, cloud: .9, haze: 1.6, wet: .35, snow: 0, fog: .13 }, snow: { sun: .16, grey: .74, cloud: 1.1, haze: .5, wet: .2, snow: 1, fog: .3 } };

export class Weather {
  constructor(stage) {
    this.stage = stage; this.kind = 'clear'; stage.weather = WEATHER.clear; const N = Q.v.drops, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(N * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = N;
    this.rooms = Array.from({ length: 16 }, () => new THREE.Vector4()); this.u = { t: { value: 0 }, eye: { value: new THREE.Vector3() }, snow: { value: 0 }, a: { value: 0 }, c: { value: new THREE.Color() }, rooms: { value: this.rooms }, n: { value: 0 } };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 seed; uniform float t, snow; uniform vec3 eye; uniform vec4 rooms[16]; uniform int n; varying vec2 v; varying float k;
        void main(){ vec3 B = vec3( 26., 15., 26. ); float sp = mix( 9.5 + seed.w * 3., 1. + seed.w * .7, snow ); vec3 p = seed.xyz * B; p.y -= t * sp; p.xz += mix( vec2( .9, .3 ) * -p.y * .06, vec2( sin( t * .8 + seed.w * 40. ), cos( t * .6 + seed.x * 40. ) ) * .5, snow );
          p = eye + mod( p - eye, B ) - B * .5; k = 1.; for( int i = 0; i < 16; i++ ){ if( i >= n ) break; vec4 r = rooms[i]; if( p.x > r.x && p.x < r.z && p.z > r.y && p.z < r.w ) k = 0.; }
          vec3 d = p - eye; float D = length( d ); k *= smoothstep( .5, 2., D ) * smoothstep( 13., 8., D ); vec3 side = normalize( cross( d, vec3( 0., 1., 0. ) ) ), up = snow > .5 ? normalize( cross( side, d ) ) : normalize( vec3( -.06, 1., -.02 ) ); vec2 sz = snow > .5 ? vec2( .028 + seed.w * .03 ) : vec2( .0045 + D * .0006, .34 );
          v = uv0(); gl_Position = projectionMatrix * viewMatrix * vec4( p + side * position.x * sz.x + up * ( position.y - .5 ) * sz.y, 1. ); }`.replace('uv0()', 'position.xy + vec2( .5, 0. )'),
      fragmentShader: 'varying vec2 v; varying float k; uniform float snow, a; uniform vec3 c; void main(){ float s = snow > .5 ? smoothstep( .5, .12, length( v - .5 ) ) : ( 1. - abs( v.x * 2. - 1. ) ) * smoothstep( 0., .3, v.y ) * smoothstep( 1., .7, v.y ) * .42; if( s * k < .01 ) discard; gl_FragColor = vec4( c, s * k * a ); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false; stage.scene.add(this.mesh); this.ground = new Map();
    stage.ticks.add((dt) => { const on = this.falls && !stage.cutaway; this.mesh.visible = on; if (!on) return false; this.u.t.value += dt; this.u.eye.value.copy(stage.camera.position); return !stage.reduced; });
  }
  get falls() { return this.kind === 'rain' || this.kind === 'snow'; }
  indoors(a) { const R = a ? a.rooms.flatMap((r) => r.rects).slice(0, 16) : []; this.u.n.value = R.length; R.forEach((q, i) => this.rooms[i].set((q[0] - 150) / 1000, (q[1] - 150) / 1000, (q[2] + 150) / 1000, (q[3] + 150) / 1000)); }
  // outdoor surfaces that get wet or snowed on
  surfaces(list) { for (const m of list) if (m?.isMeshStandardMaterial && !this.ground.has(m)) this.ground.set(m, { c: m.color.clone(), r: m.roughness, e: m.envMapIntensity }); }
  set(kind) {
    const w = WEATHER[kind] || WEATHER.clear, S = this.stage; this.kind = kind; S.weather = w; S.haze = w.haze; this.u.snow.value = kind === 'snow' ? 1 : 0; const white = new THREE.Color(0xe9eef2);
    for (const [m, o] of this.ground) { m.color.copy(o.c).multiplyScalar(1 - w.wet * .42).lerp(white, w.snow * .82); m.roughness = THREE.MathUtils.lerp(o.r, o.r * .28, w.wet * (1 - w.snow)); m.envMapIntensity = o.e * (1 + w.wet * 1.4 * (1 - w.snow)); }
    S.setTime(S.hour); const k = S.skyU.h.value; this.u.c.value.copy(k).multiplyScalar(S.skyU.k.value).lerp(new THREE.Color(.8, .85, .9).multiplyScalar(S.skyU.k.value), .5); this.u.a.value = kind === 'snow' ? .95 : 1; S.dirty = true;
  }
}
export { base };
