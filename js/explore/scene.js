// Renderer, sky, sun and camera moves. Renders only when something changed.
import * as THREE from 'three';
import { light, base, extMat, eachFurniture } from './materials.js';
import { Post } from './post.js';
import { Q } from './quality.js';

// Red of the ambient light = share of the plain sky glow that is switched off, because shadowed sky samples replace it.
{ const C = THREE.ShaderChunk, a = '\tirradiance += getIBLIrradiance( geometryNormal );', b = 'getAmbientLightIrradiance( ambientLightColor )'; if (!C.lights_fragment_maps.includes(a) || !C.lights_fragment_begin.includes(b)) console.error('three changed: sky samples off'); C.lights_fragment_maps = C.lights_fragment_maps.replace(a, '\tirradiance += getIBLIrradiance( geometryNormal ) * ( 1. - ambientLightColor.r );'); for (const k in C) if (typeof C[k] === 'string' && C[k].includes(b)) C[k] = C[k].replaceAll(b, 'vec3( 0. )'); }

export const GEO = { lat: 41.72, lon: 44.79, tz: 4, north: 21.1 * Math.PI / 180 };     // where the project stands and how its plate is turned
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const today = () => { const n = new Date(Date.now() + GEO.tz * 36e5); return Math.floor((Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()) - Date.UTC(n.getUTCFullYear(), 0, 1)) / 864e5) + 1; };
export const SEASONS = { today: today(), spring: 80, summer: 172, autumn: 266, winter: 355 };
// the moon: place in the sky and how much of it is lit (short series, good to about half a degree)
export function lunar(hour, day) {
  const d = Math.PI / 180, S = Math.sin, C = Math.cos, D = (Date.UTC(new Date().getUTCFullYear(), 0, 1) - Date.UTC(2000, 0, 1, 12)) / 864e5 + day - 1 + (hour - GEO.tz) / 24, M = (134.963 + 13.064993 * D) * d, l = (218.316 + 13.176396 * D + 6.289 * S(M)) * d, b = 5.128 * S((93.272 + 13.22935 * D) * d) * d, e = 23.4397 * d;
  const ra = Math.atan2(S(l) * C(e) - Math.tan(b) * S(e), C(l)), dec = Math.asin(S(b) * C(e) + C(b) * S(e) * S(l)), h = (280.16 + 360.9856235 * D + GEO.lon) * d - ra, p = GEO.lat * d, alt = Math.asin(S(p) * S(dec) + C(p) * C(dec) * C(h)), az = Math.PI + Math.atan2(S(h), C(h) * S(p) - Math.tan(dec) * C(p)), ms = (357.5291 + .98560028 * D) * d, ls = (280.460 + .9856474 * D + 1.915 * S(ms)) * d, a = az + GEO.north;
  return { alt, az, lit: (1 - C(l - ls) * C(b)) / 2, dir: V(S(a) * C(alt), S(alt), -C(a) * C(alt)) };
}
// sunrise and sunset, hours on the local clock
export function daylight(day) { let up = null, down = null; for (let h = 3; h < 23; h += 1 / 60) { const a = solar(h, day).alt > -.0145; if (a && up === null) up = h; if (!a && up !== null && down === null && h > 12) down = h; } return [up, down]; }

export function solar(hour, day) {
  const d = Math.PI / 180, g = 2 * Math.PI / 365 * (day - 1 + (hour - 12) / 24);
  const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
  const ha = ((hour * 60 + eq + 4 * GEO.lon - 60 * GEO.tz) / 4 - 180) * d;
  const alt = Math.asin(Math.sin(GEO.lat * d) * Math.sin(dec) + Math.cos(GEO.lat * d) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(GEO.lat * d) - Math.sin(GEO.lat * d) * Math.cos(ha));   // clockwise from north
  const a = az + GEO.north;                                     // clockwise from plan-up (-Z)
  return { alt, az, dir: V(Math.sin(a) * Math.cos(alt), Math.sin(alt), -Math.cos(a) * Math.cos(alt)) };
}

// sky keyframes by sun altitude in degrees: zenith, horizon, sun colour, sun strength, sky strength, lamps
const KEY = [
  [-20, 0x0e1a3c, 0x2a3a60, 0x000000, 0, .46, 1], [-8, 0x182a5c, 0x4a5880, 0x000000, 0, .50, 1], [-2, 0x2b4684, 0xd98a62, 0xff8a4a, .0, .46, .9],
  [4, 0x4a6fa0, 0xf0b27c, 0xff9a58, 4.2, .56, .35], [14, 0x3f78b8, 0xcfd5da, 0xffd6aa, 7.6, .70, 0], [35, 0x2f6fbd, 0xa9c8de, 0xfff0de, 8.8, .80, 0], [75, 0x2a66b8, 0xa3c4e0, 0xfff4e4, 9.2, .8, 0],
].map(([a, z, h, s, ss, sk, l]) => ({ a, z: new THREE.Color(z), h: new THREE.Color(h), s: new THREE.Color(s), ss, sk, l }));

export class Stage {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.AgXToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.localClippingEnabled = true; r.info.autoReset = true;
    this.touch = matchMedia('(pointer: coarse)').matches; this.maxDpr = Math.min(devicePixelRatio || 1, this.touch ? 1.5 : Q.v.dpr); this.minDpr = Math.min(this.maxDpr, Q.v.min); this.good = 0; this.restDpr = Math.max(this.maxDpr, Math.min(devicePixelRatio || 1, Q.level ? 2 : 1.5)); this.dpr = this.maxDpr;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(36, 1, .08, 3000);
    this.target = V(30, 8, 10); this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(Q.v.shadow); this.sun.shadow.bias = -.0003; this.sun.shadow.normalBias = .03;
    this.skyL = new THREE.DirectionalLight(0xffffff, 0); this.skyL.castShadow = true; this.skyL.shadow.mapSize.setScalar(Q.v.sky); this.skyL.shadow.bias = -.0004; this.skyL.shadow.normalBias = .12; this.skyL.shadow.autoUpdate = false; this.skyL.shadow.needsUpdate = true; this.amb = new THREE.AmbientLight(0x000000, 1); this.scene.add(this.sun, this.sun.target, this.skyL, this.skyL.target, this.amb); this.scene.fog = new THREE.Fog(0xffffff, 420, 2600);
    this.#sky(); this.exposure = 1; this.fps = []; this.dirty = true; this.tweens = new Set(); this.ticks = new Set();
    this.hour = 17.5; this.season = 'today'; this.shadowBox = { c: V(40, 8, 0), r: 85 };
    this.pan = 0; this.post = new Post(this); addEventListener('resize', () => this.resize()); this.resize();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onLost?.(); }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setTime(this.hour); this.dirty = true; this.onRestored?.(); });
    let last = performance.now(); r.setAnimationLoop((t) => { const real = (t - last) / 1000; last = t; this.frame(Math.min(.05, real), t, Math.min(.3, real)); });
  }
  #sky() {
    const u = this.skyU = { z: { value: new THREE.Color() }, h: { value: new THREE.Color() }, sc: { value: new THREE.Color() }, sd: { value: V(0, 1, 0) }, k: { value: 1 }, n: { value: 0 }, cv: { value: .55 }, tA: { value: null }, tB: { value: null }, pm: { value: new THREE.Vector4(0, 0, 0, 0) }, al: { value: new THREE.Vector2(0, 0) }, tint: { value: new THREE.Color(1, 1, 1) }, md: { value: V(0, -1, 0) }, mk: { value: 0 } };
    const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 z,h,sc,sd; uniform float k,n,cv; uniform sampler2D tA,tB; uniform vec4 pm; uniform vec2 al; uniform vec3 tint, md; uniform float mk;
        // photographed sky: pm = blend, sun column of A and of B, how much of the photo is used
        vec3 ph(sampler2D t,vec3 v,float s,float at){ float az=atan(v.z,v.x)/6.2831853, sa=atan(sd.z,sd.x)/6.2831853; float el=asin(clamp(v.y,0.,1.)), se=asin(clamp(sd.y,-1.,1.)); if(at>0.&&se>.03){ el=el<se?el*at/se:at+(el-se)*(1.5708-at)/(1.5708-se); } vec2 u=vec2(az-sa+s,el/1.5707963); vec2 dx=dFdx(u),dy=dFdy(u); dx.x-=floor(dx.x+.5); dy.x-=floor(dy.x+.5); vec3 c=textureGrad(t,u,dx,dy).rgb; return pow(c,vec3(2.4))*6.; }
        float H(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float N(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y); }
        float F(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*N(p); p=p*2.03+7.; a*=.5; } return s; }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(h,z,1.-pow(1.-y,3.2)); float s=max(dot(v,normalize(sd)),0.);
          c+=sc*(pow(s,6.)*.16+pow(s,60.)*.30+pow(s,1400.)*5.);
          if(v.y>.015){ vec2 p=v.xz/(v.y+.22); float f=smoothstep(mix(.62,.18,clamp((cv-.4)/.7,0.,1.)),mix(.94,.66,clamp((cv-.4)/.7,0.,1.)),F(p*1.5+3.)); vec3 cl=mix(h*1.06+sc*.10,vec3(1.)*max(max(h.r,h.g),h.b),.35); float sh=F(p*1.5+3.+normalize(sd).xz*.12); cl*=1.12-.42*smoothstep(.45,.95,sh)*clamp(cv,0.,1.); c=mix(c,cl,f*mix(.55,.92,clamp(cv-.55,0.,1.)*2.)*smoothstep(.015,.2,v.y)); }
          if(n>0.){ vec2 sp=v.xz/(v.y+.3)*95., si=floor(sp); float sr=H(si); vec2 so=vec2(H(si+3.1),H(si+8.7))*.7+.15; c+=n*step(.93,sr)*smoothstep(.09,.02,length(fract(sp)-so))*smoothstep(.05,.4,v.y)*(.12+.8*pow(H(si+1.7),5.)); }
          if(pm.w>0.){ vec3 q=vec3(v.x,max(v.y,.004),v.z); vec3 a=ph(tA,q,pm.y,al.x), b=ph(tB,q,pm.z,al.y); vec3 pc=mix(a,b,pm.x); { float pl=dot(pc,vec3(.3,.55,.15)); pc=max(vec3(0.),mix(vec3(pl),pc,1.32)); } pc*=tint; pc+=sc*(pow(s,60.)*.10+pow(s,1400.)*5.)*step(0.,v.y); c=mix(c,mix(pc,mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(.80,.97,1.24),.55),mix(.62,.18,clamp(dot(normalize(vec3(v.x,.02,v.z)),normalize(vec3(sd.x,.02,sd.z)))*.5+.5,0.,1.))*(1.-n))*(1.75-.55*max(dot(v,normalize(sd)),0.)),pm.w); }
          // the moon, lit from where the sun really is
          if(mk>0.){ float q=dot(v,md); c+=vec3(.55,.62,.75)*mk*(pow(max(q,0.),900.)*.35+pow(max(q,0.),60.)*.05); if(q>.9998){ vec3 o=(v-md*q)/.0166; float r2=dot(o,o); if(r2<1.){ vec3 nn=o-md*sqrt(1.-r2); float li=smoothstep(-.06,.16,dot(nn,normalize(sd))); c=mix(c,vec3(1.,.97,.90)*(1.5+.5*F(o.xy*3.+o.z*2.))*mix(.02,1.,li)*(.5+mk),smoothstep(1.,.9,r2)); } } }
          if(v.y<0.) c=mix(h,h*.45,min(1.,-v.y*5.));
          gl_FragColor=vec4(c*k,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.scene.add(this.dome);
    this.envScene = new THREE.Scene(); const em = m.clone(); this.envU = em.uniforms = { z: { value: new THREE.Color() }, h: { value: new THREE.Color() }, sc: { value: new THREE.Color() }, sd: u.sd, k: { value: 1 }, n: { value: 0 }, cv: u.cv, tA: u.tA, tB: u.tB, pm: u.pm, al: u.al, tint: { value: new THREE.Color(1, 1, 1) }, md: u.md, mk: { value: 0 } }; em.toneMapped = false; this.envScene.add(new THREE.Mesh(this.dome.geometry, em)); this.pmrem = new THREE.PMREMGenerator(this.renderer);
  }
  // which two photographs stand for this sun height; loaded when first needed
  #photo(deg, grey) {
    const P = [['night', -13], ['dusk', -4.5], ['sunset', 3], ['late', 17], ['day', 38]], T = this.skyT ||= {}, u = this.skyU; if (!this.skyMeta) { if (this.skyMeta === undefined) { this.skyMeta = null; fetch('data/sky.json').then((r) => r.json()).then((d) => { this.skyMeta = d; this.setTime(this.hour); }).catch(() => {}); } return null; }
    const get = (n) => { if (T[n] === undefined) { T[n] = null; new THREE.TextureLoader().load(`assets/sky/${n}${Q.level > 1 ? '' : '-s'}.webp`, (t) => { t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; T[n] = t; this.setTime(this.hour); }); } return T[n]; };
    let i = P.findIndex((k) => k[1] > deg); i = i < 0 ? P.length - 1 : Math.max(1, i); let a = P[i - 1][0], b = P[i][0], x = THREE.MathUtils.clamp((deg - P[i - 1][1]) / (P[i][1] - P[i - 1][1]), 0, 1); x = x * x * (3 - 2 * x); if (grey > .3 && deg > -6) { a = x < .5 ? a : b; b = 'grey'; x = Math.min(1, grey * 1.3); }
    const A = x < .995 ? get(a) : get(b), B = x > .005 ? get(b) : get(a); if (!A || !B) return this.skyLast || null; u.tA.value = A; u.tB.value = B; u.pm.value.set(x, this.skyMeta[x < .995 ? a : b].sun, this.skyMeta[x > .005 ? b : a].sun, 1); { const h = (n) => ['day', 'late', 'sunset'].includes(n) ? this.skyMeta[n].alt * Math.PI / 180 : 0; u.al.value.set(h(x < .995 ? a : b), h(x > .005 ? b : a)); } const ha = this.skyMeta[a].hz, hb = this.skyMeta[b].hz; return this.skyLast = new THREE.Color(ha[0] + (hb[0] - ha[0]) * x, ha[1] + (hb[1] - ha[1]) * x, ha[2] + (hb[2] - ha[2]) * x);
  }
  setTime(hour, season = this.season) {
    this.hour = hour; this.season = season; const s = solar(hour, SEASONS[season]), deg = s.alt * 180 / Math.PI;
    let i = KEY.findIndex((k) => k.a > deg); i = i < 0 ? KEY.length - 1 : Math.max(1, i); const A = KEY[i - 1], B = KEY[i], t = THREE.MathUtils.clamp((deg - A.a) / (B.a - A.a), 0, 1), L = THREE.MathUtils.lerp;
    const u = this.skyU; u.z.value.lerpColors(A.z, B.z, t); u.h.value.lerpColors(A.h, B.h, t); u.sc.value.lerpColors(A.s, B.s, t); u.sd.value.copy(s.dir); u.k.value = L(A.sk, B.sk, t) * 1.3; const sat = deg < -3 ? 1 : 1 + .45 * Math.min(1, (deg + 3) / 9); for (const q of [u.z.value, u.h.value]) { const l = q.r * .3 + q.g * .55 + q.b * .15; q.setRGB(Math.max(0, l + (q.r - l) * sat), Math.max(0, l + (q.g - l) * sat), Math.max(0, l + (q.b - l) * sat)); } const W = this.weather || { sun: 1, grey: 0, cloud: .55, fog: 1 }; u.cv.value = W.cloud; if (W.grey) for (const q of [u.z.value, u.h.value]) { const l = q.r * .3 + q.g * .55 + q.b * .15; q.lerp(new THREE.Color(l * .96, l, l * 1.05).multiplyScalar(.92), W.grey); } u.sc.value.multiplyScalar(.25 + W.sun * .75); { const e = this.envU, g = (c, w) => { const l = c.r * .3 + c.g * .55 + c.b * .15; c.lerp(new THREE.Color(l * 1.03, l, l * .96), w); }; e.z.value.copy(u.z.value); g(e.z.value, .85); e.h.value.copy(u.h.value); g(e.h.value, .55); e.sc.value.copy(u.sc.value).multiplyScalar(.4); e.k.value = u.k.value * .92; } u.n.value = THREE.MathUtils.clamp(-deg / 8, 0, 1);
    // the photo brings colour and clouds; its brightness follows the same curve as before, so rooms stay calibrated
    { const H = this.#photo(deg, W.grey), lum = (c) => c.r * .3 + c.g * .55 + c.b * .15; if (H) { const m = (lum(u.z.value) * .6 + lum(u.h.value) * .4) * 1.0; u.tint.value.setScalar(m); this.envU.tint.value.copy(u.tint.value); { const l = lum(H); H.setRGB(l + (H.r - l) * 1.4, l + (H.g - l) * 1.4, l + (H.b - l) * 1.4); } u.h.value.copy(H).multiplyScalar(m * (deg < -6 ? 1.5 : 1)); const e = this.envU.h.value; e.copy(u.h.value); { const l = lum(e); e.lerp(new THREE.Color(l * 1.03, l, l * .96), .4); } } }
    this.sun.color.lerpColors(A.s, B.s, t); this.sunI = L(A.ss, B.ss, t) * W.sun; this.fogBase ||= [this.scene.fog.near, this.scene.fog.far]; this.scene.fog.near = this.fogBase[0] * W.fog * W.fog; this.scene.fog.far = this.fogBase[1] * W.fog; this.sunDir = s.dir; { const M = this.moon = lunar(hour, SEASONS[season]), k = THREE.MathUtils.clamp((-deg - 2) / 6, 0, 1) * THREE.MathUtils.clamp(M.alt * 12, 0, 1) * W.sun; u.md.value.copy(M.dir); u.mk.value = THREE.MathUtils.clamp((8 - deg) / 14, 0, 1) * (M.alt > -.02 ? 1 : 0) * W.sun; if (k > 0) { this.sunDir = M.dir; this.sunI = k * (.10 + .55 * M.lit); this.sun.color.setRGB(.62, .74, 1); } } this.lamps = Math.min(1, L(A.l, B.l, t) + (W.grey || 0) * .22); this.alt = deg;
    this.scene.fog.color.copy(u.h.value).multiplyScalar(u.k.value * .9);
    this.placeSun(); this.applyLight(); this.envDue = performance.now() + (this.envRT ? 60 : 0); this.dirty = true; this.shadowDirty = true; this.onTime?.(s);
  }
  // interior light: the baked maps are for a white sky of strength 1; sunlit hours add bounce
  applyLight() {
    { const n = this.inside ? .08 : .7; if (this.camera.near !== n) { this.camera.near = n; this.camera.updateProjectionMatrix(); } } const u = this.skyU, k = u.k.value, night = this.lamps, inside = this.inside ? 1 : 0, bounce = 1.45 + (this.sunI || 0) * .26;
    light.uSky.value.copy(u.z.value).lerp(u.h.value, .62).multiplyScalar(k * bounce * (inside ? 3.1 : 1.3)); { const g = light.uSky.value.g; light.uSky.value.lerp(new THREE.Color(g * 1.03, g, g * .95), .72); } light.uOpen.value.setRGB(1, .985, .96).multiplyScalar(this.cutaway ? .55 + k * .95 : inside ? .10 + k * .16 : 0); this.scene.environmentIntensity = (this.cutaway ? 1.9 : 1.25) * (1 + night * 3.4);
    const manual = this.lampsOn == null ? (inside ? Math.max(.5, night) : night) : this.lampsOn ? Math.max(.5, night) : 0; light.uLamp.value.setRGB(1, .74, .48).multiplyScalar(manual * 1.05); light.uNight.value = manual;
    eachFurniture((m) => { if (m.name === 'shade') m.emissiveIntensity = manual * 1.5; if (m.name === 'emissive') m.emissiveIntensity = manual * 5; if (m.name === 'screen') m.envMapIntensity = .6; });
    const rm = extMat('room'); if (rm) { rm.emissiveIntensity = night * 2.1; rm.color.setHex(0x2b2622); }
    const lampGlow = base.streetGlow; if (lampGlow) lampGlow.emissiveIntensity = night * 7;
    this.dirty = true;
  }
  placeSun() { const { c, r } = this.shadowBox, k = this.sun; k.intensity = (this.sunI ?? 0) * (this.cutaway ? .42 : 1); k.target.position.copy(c); k.position.copy(c).addScaledVector(this.sunDir || V(0, 1, 0), r * 2.2); const s = k.shadow.camera; s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = r * 4.6; s.updateProjectionMatrix(); k.castShadow = k.intensity > .05; }
  shadowsAround(c, r) { this.shadowBox = { c, r }; this.placeSun(); this.shadowDirty = this.dirty = true; }
  #env() { const rt = this.pmrem.fromScene(this.envScene, 0, .1, 10); this.envRT?.dispose(); this.envRT = rt; this.scene.environment = rt.texture; this.envDue = 0; }
  resize() { const c = this.renderer.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight; this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.dirty = true; this.onResize?.(); }
  // fly with one eased curve; the look target moves on the same clock so nothing swings
  fly({ pos, target, fov = this.camera.fov, exposure = this.exposure, dur = 1.8, arc = 0, ease = (t) => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2 }) {
    this.flight?.cancel(); const p0 = this.camera.position.clone(), t0 = this.target.clone(), f0 = this.camera.fov, e0 = this.exposure; if (this.reduced) dur = 0;
    return new Promise((res) => {
      const tw = { t: 0, cancel: () => { this.tweens.delete(tw); this.flight = null; res(false); }, step: (dt) => {
        tw.t += dt; const k = dur ? Math.min(1, tw.t / dur) : 1, e = ease(k); this.camera.position.lerpVectors(p0, pos, e); this.camera.position.y += Math.sin(Math.PI * e) * arc; this.target.lerpVectors(t0, target, e); this.camera.fov = f0 + (fov - f0) * e; this.exposure = e0 + (exposure - e0) * e; this.camera.updateProjectionMatrix(); this.camera.lookAt(this.target);
        if (k >= 1) { this.tweens.delete(tw); this.flight = null; res(true); } } };
      this.flight = tw; this.tweens.add(tw);
    });
  }
  tween(dur, fn, ease = (t) => 1 - (1 - t) ** 3) { if (this.reduced) dur = 0; return new Promise((res) => { const tw = { t: 0, step: (dt) => { tw.t += dt; const k = dur ? Math.min(1, tw.t / dur) : 1; fn(ease(k)); if (k >= 1) { this.tweens.delete(tw); res(); } } }; this.tweens.add(tw); }); }
  frame(dt, now, real = dt) {
    if (this.lost || this.paused) return;
    for (const t of [...this.tweens]) { t.step(this.hurry ? real * 12 : real); this.dirty = true; } for (const f of this.ticks) if (f(dt)) this.dirty = true;
    if (this.envDue && now >= this.envDue) { this.#env(); this.dirty = true; }
    // the picture that stays on screen is always redrawn at full sharpness, without motion blur
    if (!this.dirty) { this.fps.length = 0; if (!this.sharp && now - (this.moved || 0) > 130) { this.sharp = true; if (this.dpr < this.restDpr) { this.renderer.setPixelRatio(this.restDpr); this.resizeOnly(); } this.draw(); this.post.hold(); this.n = 0; this.per = 1; } else if (this.sharp && !this.done) this.refine(real); else if (this.overDirty) { this.post.show(); this.onDraw?.(); } this.overDirty = false; return; }
    this.moved = now; this.done = false;
    if (this.sharp) { this.sharp = false; if (this.dpr < this.restDpr) { this.renderer.setPixelRatio(this.dpr); this.resizeOnly(); } }
    this.dirty = false; this.draw();
    // adaptive resolution while moving; the still frame is always redrawn sharp
    this.fps.push(now); if (this.fps.length > 40) { const ms = (this.fps.at(-1) - this.fps[0]) / (this.fps.length - 1); this.ms = ms; this.fps.length = 0; let d = this.dpr; const P = this.post;
      // too slow: drop effects first, sharpness last. Fast again for a while: bring them back, but never past what failed
      if (ms > 25) { this.good = 0; if (P.level > 0 && Q.auto) { P.cap = P.level - 1; P.level--; } else d = Math.max(this.minDpr, d * .86); } else if (ms < 13.5 && ++this.good > 2) { this.good = 0; if (d < this.maxDpr) d = Math.min(this.maxDpr, d * 1.14); else if (P.level < Math.min(Q.v.post, P.cap ?? 9)) P.level++; }
      if (Math.abs(d - this.dpr) > .04) { this.dpr = d; this.renderer.setPixelRatio(d); this.resizeOnly(); } }
  }
  // While nothing moves the picture keeps getting better: many slightly different suns and pieces of sky, each with its own
  // shadows, are averaged. Edges turn smooth, shadows soft, corners and balconies get the light they would get outside.
  refine(real) {
    const N = this.touch ? Math.min(40, Q.v.still) : Q.v.still, c = this.camera, w = this.post.w, h = this.post.h, out = !this.inside && !this.cutaway, r = this.renderer; this.per = real < .012 ? Math.min(6, this.per + 1) : real > .026 ? Math.max(1, this.per - 1) : this.per;
    const sun0 = this.sun.position.clone(), H = (i, b) => { let f = 1, v = 0; for (i++; i; i = Math.floor(i / b)) { f /= b; v += f * (i % b); } return v; };
    for (let k = 0; k < this.per && this.n < N; k++, this.n++) { const i = this.n; c.setViewOffset(w, h, H(i, 2) - .5, H(i, 3) - .5, w, h);
      if (this.sun.castShadow) { const { c: o, r: R } = this.shadowBox, d = sun0.clone().sub(o), l = d.length(), a = H(i, 5) * 6.2832, q = Math.sqrt(H(i, 7)) * (this.inside ? .011 : .0095) * l, t = V(d.z, 0, -d.x).normalize(), b = t.clone().cross(d).normalize(); void R; this.sun.position.copy(sun0).addScaledVector(t, Math.cos(a) * q).addScaledVector(b, Math.sin(a) * q); }
      if (out) { const y = .03 + .97 * H(i, 2), a = H(i, 3) * 6.2832, x = Math.sqrt(1 - y * y), { c: o, r: R } = this.shadowBox, L = this.skyL, m = 1 - (1 - y) ** 3.2, e = this.envU, share = .82, g = 6.2832 * e.k.value * this.scene.environmentIntensity * share; this.amb.color.setRGB(share, 0, 0); L.color.copy(e.h.value).lerp(e.z.value, m); { const l = L.color.r * .3 + L.color.g * .55 + L.color.b * .15; L.color.lerp(new THREE.Color(l * .80, l * .98, l * 1.30), .72); } L.intensity = g * (this.skyGain ?? 1); L.target.position.copy(o); L.position.copy(o).addScaledVector(V(x * Math.cos(a), y, x * Math.sin(a)), R * 2.2); const s = L.shadow.camera; s.left = s.bottom = -R; s.right = s.top = R; s.near = 1; s.far = R * 4.6; s.updateProjectionMatrix(); L.shadow.needsUpdate = true; }
      r.shadowMap.needsUpdate = true; this.post.add(i); }
    c.clearViewOffset(); this.sun.position.copy(sun0); this.sun.updateMatrixWorld(); this.skyL.intensity = 0; this.amb.color.setRGB(0, 0, 0); const t = this.n / N; this.post.show(Math.min(1, Math.max(0, (t - .10) / .45))); this.onDraw?.(); if (this.n >= N) { this.done = true; this.shadowDirty = true; }
  }
  resizeOnly() { const c = this.renderer.domElement; this.renderer.setSize(c.clientWidth, c.clientHeight, false); }
  draw() { this.done = false; if (this.shadowDirty) { this.renderer.shadowMap.needsUpdate = true; this.shadowDirty = false; } this.renderer.toneMappingExposure = this.exposure; this.post.render(); }
}
