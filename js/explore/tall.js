// A furnished floor inside its own tower, on its real site. Same calls as Exterior and Ground,
// so the explorer can open any typical floor, walk through a home and look out at the real street.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GEO } from './scene.js';
import { exteriorMaterial, plantMaterial } from './materials.js';
import { Terrain, loadGround } from './ground.js';
import { Tower } from './tower.js';

// a facade modelled for one tower: which ring each floor shape wears, and its rounded outline
const SKIN = {};
export async function skinOf(slug, v) { const k = SKIN[slug]; if (!k) return null; try { const [g, p] = await Promise.all([new GLTFLoader().loadAsync(`assets/models/${k.file}.glb?v=${v}`), fetch(`data/${k.file}-skin.json?v=${v}`).then((r) => r.json())]); return { scene: g.scene, paths: p, ring: k.ring }; } catch (e) { console.error('facade', e); return null; } }

export class Tall {
  static async make(stage, P, version, progress) {
    const [d, [g, mask], trees] = await Promise.all([fetch(`data/projects/${P.slug}.json?v=${version}`).then((r) => { if (!r.ok) throw new Error('project ' + r.status); return r.json(); }), loadGround(P.slug, version), new GLTFLoader().loadAsync('assets/models/tree.glb')]), kit = await skinOf(P.slug, version); progress?.(.6);
    return new Tall(stage, P, d, g, mask, trees, kit);
  }
  constructor(stage, P, d, g, mask, trees, facade) {
    this.stage = stage; Object.assign(GEO, { lat: g.lat, lon: g.lon, tz: g.tz, north: g.turn * Math.PI / 180 }); this.pick = []; this.water = g.water > -90 ? g.water : null;
    const bark = new THREE.MeshStandardMaterial({ color: 0x4a392c, roughness: 1 }), kit = (n) => { const o = trees.scene.getObjectByName(n); o.traverse((m) => { if (m.isMesh) m.material = plantMaterial(m.material.name); }); return o; };
    const T = this.tower = new Tower(stage, d, d.look, facade), b = T.box; this.land = new Terrain(stage, g, mask, { trees: kit, own: [[b[0] - 5, b[1] - 5, b[2] + 5, b[3] + 5]], skipTrees: (x, z) => z > 8 && z < 118 && x > -100 && x < 60 && Math.sin(x * 12.9 + z * 78.2) < .82 }); this.wet = this.land.wet || []; stage.scene.add(this.land.root, T.root);
    stage.fogBase = [g.sea ? 900 : 700, 9500]; stage.camera.far = 16000; stage.camera.updateProjectionMatrix();
    // the explorer keeps one group per storey; here they only carry the height
    const L = this.levels = { [P.block]: [] }; for (const v of T.levels) { const o = new THREE.Group(); o.userData = { y: v.y, v }; for (const n of ['shell', 'glassline']) { const c = new THREE.Group(); c.name = n; o.add(c); } L[P.block][v.o] = o; const lv = P.levels.find((q) => q.id === v.id); if (lv) { lv.y = v.y; lv.h = v.h; } } this.block = P.block;
  }
  v(level) { return this.levels[this.block][+level].userData.v; }
  // roof off: everything above the open floor is lifted away
  async open(b, level, on) { this.tower.open(on ? this.v(level) : null, 'bare'); }
  // walking: the whole tower stands again, only this floor's outer glass is left out
  screens(b, level, box) { if (box) this.tower.open(this.v(level), 'walk'); }
  lid(level) { this.tower.open(this.v(level), 'bare'); }
  highlight(k) { const id = k ? k.slice(1) : null, v = id ? this.tower.levels.find((q) => q.id === id) : null; if (v !== this.lit) { this.lit = v; this.tower.hot(v); } } restore() {}
  // which storey is under the pointer
  storey(ray) { const T = this.tower; T.pick.forEach((p) => { p.visible = true; p.computeBoundingSphere(); }); let h = ray.intersectObjects(T.pick, false)[0]; if (h && h.point.z > 16.6) h = null; T.pick.forEach((p) => { p.visible = false; }); return h ? h.object.userData.list[h.instanceId] : null; }
  night(v) { if (this.stage.cityNight) this.stage.cityNight.value = v; }
}
