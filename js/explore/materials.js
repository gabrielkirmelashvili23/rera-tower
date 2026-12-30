// Materials are named in the Blender files and defined here once, so every
// apartment, chair and brick bay shares the same textures.
import * as THREE from 'three';

const T = 'assets/tex/';
const loader = new THREE.TextureLoader();

// Light state shared by every interior material. Values are set by scene.js.
export const light = {
  uSky: { value: new THREE.Color(1, 1, 1) },     // radiance of the sky dome through the windows
  uLamp: { value: new THREE.Color(0, 0, 0) },    // colour and strength of lamps
  uNight: { value: 0 },
  uOpen: { value: new THREE.Color(0, 0, 0) },    // extra top light while the roof is off
  tMirror: { value: null }, uMirrorM: { value: new THREE.Matrix4() }, uMirror: { value: 0 },    // planar reflection, set by post.js
};

function tex(name, metres, { srgb = false, aniso = 8 } = {}) {
  const t = loader.load(T + name, () => tex.onload?.());
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / metres, 1 / metres);
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const set = (n, m) => ({ map: tex(n + '_c.webp', m, { srgb: true }), normalMap: tex(n + '_n.webp', m), roughnessMap: tex(n + '_r.webp', m) });

// Perforated copper screen, drawn once on a canvas: no image needed.
function perforated() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#000';
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.beginPath(); g.arc(x * 32 + (y % 2 ? 16 : 0) + 8, y * 32 + 16, 10.5, 0, 7); g.fill(); g.beginPath(); g.arc(x * 32 + (y % 2 ? 16 : 0) - 120, y * 32 + 16, 10.5, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); t.anisotropy = 8; return t;
}

// Clean porcelain, 60 x 120 cm with 3 mm joints, drawn once: soft clouding, no photo of worn stone.
function porcelain() {
  const n = 1024, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#d9d6cf'; g.fillRect(0, 0, n, n);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { const x = r() * n, y = r() * n, q = 40 + r() * 170, v = r() < .5 ? '255,252,246' : '120,116,108', a = .02 + r() * .035; for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { if (x + dx + q < 0 || x + dx - q > n || y + dy + q < 0 || y + dy - q > n) continue; const d = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, q); d.addColorStop(0, `rgba(${v},${a})`); d.addColorStop(1, `rgba(${v},0)`); g.fillStyle = d; g.fillRect(x + dx - q, y + dy - q, q * 2, q * 2); } }
  g.fillStyle = 'rgba(70,66,60,.05)'; g.fillRect(0, 0, n, n / 2); g.fillStyle = '#a5a199'; g.fillRect(0, 0, n, 3); g.fillRect(0, n / 2, n, 3); g.fillRect(0, 0, 3, n / 2); g.fillRect(n / 2, n / 2, 3, n / 2);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 1.2, 1 / 1.2); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export const base = {};
export function initMaterials() {
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const oak = set('white_oak_veneer', 1.1), parquet = set('oak_veneer_01', 1.83), herr = set('herringbone_parquet', 3.4), linen = set('rough_linen', .5), wool = set('boucle', .42), herringb = set('herring', .34),
    plaster = set('plastered_wall_04', 3.2), conc = set('concrete_floor_02', 2), brick = set('neu_brick', 2.15), tile = porcelain(), marble = set('marble_01', 1.5);
  Object.assign(base, {
    linen: S({ ...linen, color: 0xb9ab97 }), boucle: S({ ...wool, color: 0xeee6da, roughness: 1, normalScale: new THREE.Vector2(1.3, 1.3) }), bedding: S({ normalMap: linen.normalMap, color: 0xefece6, roughness: .95, normalScale: new THREE.Vector2(.35, .35) }),
    throw: S({ ...herringb, color: 0xc9b79c, roughness: 1 }), oak: S({ ...oak, color: 0xf4e6cf }), oak_dark: S({ ...oak, color: 0x5a4030 }),
    steel_black: S({ color: 0x17191a, metalness: .7, roughness: .42 }), steel: S({ color: 0xb9bcbd, metalness: 1, roughness: .28 }), ceramic: S({ color: 0xf3f2ef, roughness: .16 }),
    stone: S({ map: marble.map, color: 0xb3aca1, roughness: .34 }), matte: S({ color: 0x6b736d, roughness: .6 }), screen: S({ color: 0x060708, roughness: .12 }),
    shade: S({ color: 0xf4e6cc, roughness: .9, emissive: 0xffc98a, emissiveIntensity: 0 }), emissive: S({ color: 0xffffff, emissive: 0xffd9a8, emissiveIntensity: 0 }), rug: S({ map: Object.assign(loader.load(T + 'rug.webp', () => tex.onload?.()), { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 }), color: 0xe6ded0, roughness: 1 }), art: S({ map: Object.assign(loader.load(T + 'art.webp', () => tex.onload?.()), { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 }), color: 0xf2f0ec, roughness: .8 }), paper: S({ color: 0xf1ede4, roughness: .95 }), curtain: S({ ...linen, color: 0xddd6ca, side: THREE.DoubleSide }),
    mirror: S({ color: 0xcfd3d3, metalness: 1, roughness: .04 }), plaster: S({ normalMap: plaster.normalMap, color: 0xe9e6e0, roughness: .93, normalScale: new THREE.Vector2(.25, .25) }), ceiling: S({ color: 0xf8f7f4, roughness: .95 }),
    floor_oak: S({ ...herr, color: 0xf6ecdc, normalScale: new THREE.Vector2(.5, .5) }), floor_tile: S({ map: tile, color: 0xa9a59d, roughness: .42 }), wall_tile: S({ map: tile, color: 0xf4f1ea, roughness: .3 }), door: S({ ...oak, color: 0xe6d2b6 }), cut: S({ color: 0x1c2323, roughness: 1 }),
    brick: S({ ...brick, color: 0xb9aca3, normalScale: new THREE.Vector2(1.1, 1.1) }), brick_ring: S({ ...brick, color: 0xb09c90, normalScale: new THREE.Vector2(1.1, 1.1) }), lattice: S({ ...brick, color: 0xb8a497 }),
    ring: S({ color: 0xa98a72, metalness: .75, roughness: .38 }), zinc: S({ color: 0x9b9793, metalness: .75, roughness: .42 }), needle: S({ color: 0x2c3a22, roughness: 1, envMapIntensity: .45, side: THREE.DoubleSide }), mesh_copper: S({ color: 0x5f3f30, metalness: .7, roughness: .42, alphaMap: perforated(), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    copper: S({ color: 0x553728, metalness: .85, roughness: .45 }), slab: S({ ...conc, color: 0x7d7f7d }), soffit: S({ ...oak, color: 0x94755a }),
    leaf: S({ color: 0x3f5c2a, roughness: .46, side: THREE.DoubleSide }), fruit: S({ color: 0xb9a53a, roughness: .5 }),
    mesh: S({ color: 0x8f8b88, metalness: .6, roughness: .5, opacity: 1.1, alphaMap: perforated(), transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    glass: S({ color: 0x9fb3b4, roughness: .04, metalness: 0, transparent: true, opacity: .22, envMapIntensity: 1.5, depthWrite: false, side: THREE.DoubleSide }),
    room: S({ color: 0x6d5b48, roughness: 1, emissive: 0xff8a36, emissiveIntensity: 0, side: THREE.DoubleSide }),
    corridor: S({ ...linen, color: 0xb9b6ae, roughness: 1 }),
  });
  for (const [k, m] of Object.entries(base)) m.name = k;
  // alpha-tested mesh dissolves into noise at distance unless coverage is antialiased
  
  return base;
}

// photographed oak is too orange under warm lamps: keep the grain, calm the colour
const WOOD = { floor_oak: '.62', oak: '.66', door: '.62', oak_dark: '.8' }, calm = (s, name) => { if (WOOD[name]) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( .3, .59, .11 ) ) ), diffuseColor.rgb, ${WOOD[name]} );`); };
const DECODE = /* glsl */`
  uniform vec3 uSky; uniform vec3 uLamp; uniform vec3 uOpen;
`;

// Walls, floors and joinery: replace sky ambient with the baked maps.
const baked = new Map();
export function bakedMaterial(name, map) {
  const key = name + map.uuid; if (baked.has(key)) return baked.get(key);
  const m = (base[name] || base.plaster).clone(); m.lightMap = map; m.lightMap.channel = 1; m.name = name; m.vertexColors = false;
  m.onBeforeCompile = (s) => { calm(s, name);
    s.uniforms.uSky = light.uSky; s.uniforms.uLamp = light.uLamp; s.uniforms.uOpen = light.uOpen;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + DECODE)
      .replace('#include <lights_fragment_maps>', /* glsl */`
        vec3 lm = texture2D( lightMap, vLightMapUv ).rgb;
        float bDay = pow( lm.r, 2.2 ), bLamp = pow( lm.g, 2.2 ) * 4.0;
        ${name === 'ceiling' ? 'bDay = bDay * 1.25 + .012; bLamp *= 1.25;' : name === 'plaster' ? 'bDay = bDay * 1.12 + .014;' : ''} irradiance += PI * ( bDay * uSky + bLamp * uLamp + ( .10 + min( bLamp, .7 ) ) * uOpen );
        #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
          vec3 ibl = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ); radiance += mix( ibl, vec3( dot( ibl, vec3( .3, .55, .15 ) ) ), .8 ) * clamp( bDay * 1.6 + .02, 0., 1. );
        #endif`);
  };
  if (name === 'floor_oak' || name === 'floor_tile') {     // lacquered floors mirror the room, blurred by their roughness map
    const plain = m.onBeforeCompile, gloss = name === 'floor_tile' ? '1.25' : '1.';
    m.onBeforeCompile = (s) => { plain(s); s.uniforms.tMirror = light.tMirror; s.uniforms.uMirrorM = light.uMirrorM; s.uniforms.uMirror = light.uMirror;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vFp = ( modelMatrix * vec4( position, 1. ) ).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFp; uniform sampler2D tMirror; uniform mat4 uMirrorM; uniform float uMirror;')
        .replace('#include <opaque_fragment>', `if( uMirror > 0. ){ vec4 q = uMirrorM * vec4( vFp, 1. ); vec3 wn = inverseTransformDirection( normal, viewMatrix ); vec2 muv = q.xy / q.w + wn.xz * .035; float F = .035 + .62 * pow( 1. - max( dot( normalize( vViewPosition ), nonPerturbedNormal ), 0. ), 4. ); outgoingLight += textureLod( tMirror, muv, clamp( roughnessFactor * 5.2, .6, 5. ) ).rgb * F * ${gloss} * ( 1.15 - roughnessFactor * .7 ); }
          #include <opaque_fragment>`); };
  }
  if (name === 'mirror') {     // a bathroom mirror shows the tiled wall opposite, 1.7 m away, lit by the same lamps; furniture is not reflected
    const plain = m.onBeforeCompile;
    m.onBeforeCompile = (s) => { plain(s); s.uniforms.tTile = { value: base.wall_tile.map };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp, vLn, vEye;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vLp = position; vLn = normal; vEye = position - ( inverse( modelMatrix ) * vec4( cameraPosition, 1. ) ).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp, vLn, vEye; uniform sampler2D tTile;')
        .replace('#include <opaque_fragment>', `vec3 mn = normalize( vLn ), mr = reflect( normalize( vEye ), mn ); vec3 mh = vLp + mr * ( 1.7 / max( dot( mr, mn ), .12 ) ); float side = dot( mh, vec3( mn.z, 0., -mn.x ) );
          vec3 seen = texture2D( tTile, vec2( side, mh.y ) / 1.2 ).rgb * .8; seen = mix( seen, vec3( .82 ), smoothstep( 2.88, 2.9, mh.y ) ); seen = mix( vec3( .3, .28, .26 ), seen, smoothstep( -.01, .01, mh.y ) );
          outgoingLight = seen * ( .003 * uSky + max( bLamp, .22 ) * uLamp + .3 * uOpen ) * ( .92 - .18 * smoothstep( .3, 2.2, abs( mh.y - 1.6 ) ) );
          #include <opaque_fragment>`); };
  }
  m.customProgramCacheKey = () => ['floor_oak', 'floor_tile', 'mirror', 'ceiling', 'plaster'].includes(name) ? name : 'baked' + (WOOD[name] || '');
  baked.set(key, m); return m;
}

// Furniture: each instance carries how much daylight and lamplight reaches it,
// and which way the window is (aLight = day, lamp, dirX, dirZ).
const furn = new Map();
export function furnitureMaterial(name, vertexAO = true) {
  const key = name + vertexAO; if (furn.has(key)) return furn.get(key);
  const m = (base[name] || base.linen).clone(); m.name = name; m.vertexColors = vertexAO;
  m.onBeforeCompile = (s) => { calm(s, name);
    s.uniforms.uSky = light.uSky; s.uniforms.uLamp = light.uLamp; s.uniforms.uOpen = light.uOpen;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLight; varying vec4 vLight; varying vec3 vWN;')
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n vLight = aLight; vWN = inverseTransformDirection( transformedNormal, viewMatrix );');
    // a rug and a painting are whole pictures, not repeating cloth
    if (name === 'rug') s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vec2 ru = uv - vec2( 0., 1. ); if( length( instanceMatrix[2].xyz ) > length( instanceMatrix[0].xyz ) ) ru = ru.yx; vMapUv = ru + .5;');
    if (name === 'art') s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n float an = floor( 6. * fract( sin( dot( floor( instanceMatrix[3].xz * 4. ), vec2( 12.9, 78.2 ) ) ) * 43758.5 ) ); vMapUv = vec2( ( an + .015 + .97 * ( uv.x / .46 + .5 ) ) / 6., ( .90 - uv.y ) / .92 );');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vLight; varying vec3 vWN;\n' + DECODE)
      .replace('#include <lights_fragment_maps>', /* glsl */`
        vec3 wn = normalize( vWN ) * ( gl_FrontFacing ? 1. : -1. );
        float d = vLight.x * ( .62 + .42 * dot( wn.xz, vLight.zw ) + .16 * wn.y );
        irradiance += PI * ( max( d, 0. ) * uSky + vLight.y * ( .62 + .38 * wn.y ) * uLamp + ( .30 + .24 * wn.y ) * uOpen );
        #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
          vec3 ibl = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ); radiance += mix( ibl, vec3( dot( ibl, vec3( .3, .55, .15 ) ) ), .8 ) * clamp( vLight.x * 1.6 + .02, 0., 1. );
        #endif`);
  };
  m.customProgramCacheKey = () => 'furn' + (WOOD[name] || '') + (name === 'rug' || name === 'art' ? name : '');
  furn.set(key, m); return m;
}
export const eachFurniture = (f) => furn.forEach(f);

let leaves; const leafMap = () => { if (!leaves) { leaves = loader.load('assets/city/leaves.webp', () => tex.onload?.()); leaves.colorSpace = THREE.SRGBColorSpace; leaves.anisotropy = 4; } return leaves; };
let barkMat; export const bark = () => (barkMat ||= new THREE.MeshStandardMaterial({ map: tex('bark_c.webp', 1, { srgb: true }), normalMap: tex('bark_n.webp', 1), color: 0x9a9186, roughness: 1 }));
export const plantMaterial = (n) => (n === 'leaf' || n === 'needle' ? exteriorMaterial(n) : bark());
// Baked ambient occlusion lives in the vertex colours of the exterior kit.
const ext = new Map();
export function exteriorMaterial(name) {
  if (ext.has(name)) return ext.get(name);
  const m = (base[name] || base.slab).clone(); m.name = name; m.vertexColors = !['glass', 'room', 'mesh', 'mesh_copper'].includes(name);
  if (['brick', 'brick_ring', 'lattice', 'ring', 'soffit', 'slab', 'copper'].includes(name)) {
    // wall washers at dusk: warm light that starts at each sill and fades upward
    m.onBeforeCompile = (s) => {
      s.uniforms.uNight = light.uNight;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp, vOp;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vOp = position;
        vec4 wq = vec4( position, 1. );
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq;
        #endif
        vWp = ( modelMatrix * wq ).xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp, vOp; uniform float uNight;')
        .replace('#include <emissivemap_fragment>', `float yy = vWp.y, px = abs( vOp.x ) - 1.36;   // one small uplight at the foot of every pier, one on each sill
          float b1 = exp( -yy / 2.6 ) * exp( -px * px / ( .05 + .10 * yy ) ), y2 = max( yy - 5.5, 0. ), y3 = max( yy - 9.1, 0. );
          float up = yy < 12.75 ? b1 * 1.9 + step( 5.5, yy ) * exp( -y2 / 1.4 ) * exp( -px * px / ( .04 + .12 * y2 ) ) * .9 + step( 9.1, yy ) * exp( -y3 / 1.4 ) * exp( -px * px / ( .04 + .12 * y3 ) ) * .8 + .05 : .10;
          vec3 warm = vec3( 1., .60, .30 );
          ${name === 'lattice' ? `// open brickwork: every second brick is left out and light comes through
          vec2 cl = vec2( vOp.x / .235, vOp.y / .15 ); float rw = floor( cl.y ); cl.x += mod( rw, 2. ) * .5; vec2 cf = fract( cl ) - .5; vec2 fw = fwidth( cl ) * .8 + .01; float hole = smoothstep( .27 + fw.x, .27 - fw.x, abs( cf.x ) ) * smoothstep( .34 + fw.y, .34 - fw.y, abs( cf.y ) ) * step( .3, vOp.y );
          diffuseColor.rgb *= 1. - .86 * hole; totalEmissiveRadiance += warm * hole * uNight * ( .10 + .75 * exp( -vOp.y / 1.9 ) );` : ''}
          totalEmissiveRadiance += diffuseColor.rgb * warm * uNight * up * ${name === 'ring' ? '1.6' : '2.7'};`);
    };
  }
  if (name === 'glass') { m.color.set(0x1d2b2e); m.opacity = .34; m.envMapIntensity = 2.0; }
  if (name === 'leaf') { m.color.set(0xb9c4a0); m.map = leafMap(); m.alphaTest = .36; m.roughness = .85; m.envMapIntensity = .5; m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize( vNormal );'); }; }
  if (name === 'needle') m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize( vNormal );'); };
  if (name === 'room') {
    // a photographed room on the back wall of every bay; the real depth of the bay gives it parallax. Instance colour: 0 = dark, 1 = lights on
    const at = loader.load('assets/city/rooms.webp', () => tex.onload?.()); at.colorSpace = THREE.SRGBColorSpace; at.anisotropy = 4; m.emissive.set(0xffffff);
    m.onBeforeCompile = (s) => { s.uniforms.tRm = { value: at }; s.uniforms.uSky = light.uSky;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRp, vRn; varying float vRs;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vRp = position; vRn = normal; vRs = 0.;
        #ifdef USE_INSTANCING
          vRs = fract( sin( dot( floor( instanceMatrix[3].xyz * 2. + instanceMatrix[0].xyz * 3. ), vec3( 12.9, 78.2, 37.7 ) ) ) * 43758.5 );
        #endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRp, vRn; varying float vRs; uniform sampler2D tRm; uniform vec3 uSky;').replace('#include <color_fragment>', '')
        .replace('#include <emissivemap_fragment>', `float r2 = fract( vRs * 7.31 ), r3 = fract( vRs * 13.7 ); int cx = int( vRs * 4.999 ), cy = int( r2 * 3.999 ); vec2 X = cx == 0 ? vec2( 9., 221. ) : cx == 1 ? vec2( 238., 445. ) : cx == 2 ? vec2( 462., 737. ) : cx == 3 ? vec2( 754., 960. ) : vec2( 979., 1188. ), Y = vec2( 8., 158. ) + float( cy ) * 167.2;
          vec2 q = vec2( vRp.x / 3.15 + .5, clamp( vRp.y / 3.3, 0., 1. ) ); if( r3 > .5 ) q.x = 1. - q.x; q = clamp( q, .01, .99 ); vec3 rc = abs( vRn.y ) > .5 ? vec3( .42, .38, .33 ) : texture2D( tRm, vec2( mix( X.x, X.y, q.x ) / 1198., 1. - mix( Y.y, Y.x, q.y ) / 667. ) ).rgb;
          float lit = 0.;
          #if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
            lit = vColor.r;
          #endif
          diffuseColor.rgb = vec3( 0. ); totalEmissiveRadiance *= rc * ( .06 + lit ) * .95; totalEmissiveRadiance += mix( vec3( dot( rc, vec3( .33 ) ) ), rc, .6 ) * uSky * .075;`);
    };
  }
  ext.set(name, m); return m;
}
export const extMat = (n) => ext.get(n);
export const onTexture = (f) => { tex.onload = f; };
