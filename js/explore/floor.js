// One residential floor of building B: 25 baked apartment shells, shared furniture,
// dark wall caps for the cutaway, and pick surfaces for homes and rooms.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { base, bakedMaterial, furnitureMaterial } from './materials.js';
import { slab } from './slab.js';
import { Q } from './quality.js';

const mm = (v) => v / 1000;
export class Floor {
  constructor(stage, data) {
    this.stage = stage; this.data = data; this.root = new THREE.Group(); this.root.visible = false; stage.scene.add(this.root); this.units = new Map(); this.loader = new GLTFLoader(); this.files = new Map(); this.H = mm(data.height); this.pre = data.prefix || 'b'; this.v = '?v=' + (data.v || 1);
    this.clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 100); this.cut = this.H; this.pick = [];
  }
  file(url) { if (!this.files.has(url)) this.files.set(url, this.loader.loadAsync(url).catch((e) => { this.files.delete(url); throw e; })); return this.files.get(url); }

  async load(progress) {
    if (this.loading) return this.loading;
    return this.loading = (async () => {
      const A = this.data.apartments; let n = 0; const total = A.length + 1, step = () => progress?.(++n / total); this.#shared();
      const small = this.stage.touch || Q.v.small, tl = new THREE.TextureLoader(), maps = new Map();
      const lightOf = (m) => { if (!maps.has(m)) maps.set(m, tl.loadAsync(`assets/light/${this.pre}${m}${small ? '-s' : ''}.webp${this.v}`).then((t) => { t.flipY = false; t.channel = 1; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; })); return maps.get(m); };
      const furn = this.file('assets/models/furniture.glb').then((g) => { step(); return g; });
      const queue = [...A], failed = []; const worker = async () => { while (queue.length) { const a = queue.shift(); try { const [g, l] = await Promise.all([this.file(`assets/models/units/${this.pre}${a.model}.glb${this.v}`), lightOf(a.model)]); this.#unit(a, g, l); } catch (e) { failed.push(a.id); console.error('apartment', a.id, e); } step(); this.stage.dirty = true; } };
      await Promise.all(Array.from({ length: small ? 3 : 6 }, worker)); this.#furniture(await furn); this.failed = failed; this.stage.shadowDirty = this.stage.dirty = true;
    })().catch((e) => { this.loading = null; throw e; });
  }

  #clipped(m) { m.clippingPlanes = [this.clip]; m.clipShadows = true; return m; }
  #shared() {
    const D = this.data, box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, .5, 0); const M = new THREE.Matrix4(), q = new THREE.Quaternion();
    // wall cores, inset 6 mm so they never fight with the baked faces
    const side = this.coreSide = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: .95 }), cap = this.capMat = new THREE.MeshStandardMaterial({ color: 0x232a2b, roughness: 1, envMapIntensity: .5 });
    const im = this.core = new THREE.InstancedMesh(box, [side, side, cap, side, side, side], D.solid.length); im.userData.boxes = D.solid; im.castShadow = im.receiveShadow = true; this.root.add(im); this.setCut(this.H);
    const fl = slab(D.outline, -.008, .3, base.corridor); fl.name = 'corridor'; this.root.add(fl);
    // no floor above in this model: a plain cover keeps the sun out of the rooms while walking
    if (D.cover) { this.cover = slab(D.cover, this.H + .3, .28, side); this.cover.visible = false; this.root.add(this.cover); }
    const st = new THREE.MeshStandardMaterial({ color: 0x9ea19d, roughness: .9 }); for (const [x0, z0, x1, z1] of D.stairs) { const n = 11, along = x1 - x0 > z1 - z0, g = new THREE.InstancedMesh(box, st, n); for (let i = 0; i < n; i++) { const t = (i + .5) / n, L = mm(along ? x1 - x0 : z1 - z0) / n; g.setMatrixAt(i, M.compose(new THREE.Vector3(mm(along ? x0 + (x1 - x0) * t : (x0 + x1) / 2), 0, mm(along ? (z0 + z1) / 2 : z0 + (z1 - z0) * t)), q, new THREE.Vector3(along ? L : mm(x1 - x0), .05 + i * .11, along ? mm(z1 - z0) : L))); } g.castShadow = g.receiveShadow = true; this.root.add(g); }
    for (const [x0, z0, x1, z1] of D.lifts) { const o = new THREE.Mesh(box, base.steel_black); o.position.set(mm(x0 + x1) / 2, 0, mm(z0 + z1) / 2); o.scale.set(mm(x1 - x0) - .1, .06, mm(z1 - z0) - .1); this.root.add(o); }
    for (const a of D.apartments) {
      // pick surface and tint per apartment, one rectangle set per room
      const g = new THREE.Group(); g.userData.apt = a; a.rooms.forEach((r, i) => { const p = this.#rects(r.rects, .02), o = new THREE.Mesh(p, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); o.userData = { apt: a.id, room: i }; o.renderOrder = 3; g.add(o); this.pick.push(o); });
      this.root.add(g); this.units.set(a.id, { tint: g, data: a });
    }
  }
  #rects(R, y) { const pos = [], idx = []; for (const [a, b, c, d] of R) { const k = pos.length / 3; pos.push(mm(a), y, mm(b), mm(c), y, mm(b), mm(c), y, mm(d), mm(a), y, mm(d)); idx.push(k, k + 2, k + 1, k, k + 3, k + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }

  #unit(a, gltf, light) {
    const g = new THREE.Group(); g.name = 'B' + a.id; g.position.set(mm(a.origin[0]), 0, mm(a.origin[1])); const rec = this.units.get(a.id); rec.group = g; rec.ceil = [];
    for (const src of gltf.scene.children) {
      const o = src.clone(); o.traverse((m) => { if (!m.isMesh) return; const n = m.material.name; m.receiveShadow = true;
        if (src.name === 'glass') { m.material = this.aptGlass ||= this.#clipped(Object.assign(base.glass.clone(), { opacity: .07, envMapIntensity: .14, color: new THREE.Color(.10, .13, .13) })); m.renderOrder = 4; m.castShadow = false; }
        else if (src.name.startsWith('fixtures') || src.name.startsWith('entry')) { m.material = this.#clipped(this.#plain(n)); m.castShadow = true; }
        else { m.material = this.#clipped(bakedMaterial(n, light)); m.castShadow = src.name !== 'ceiling'; } });
      if (src.name === 'ceiling') { o.position.y -= .07; o.visible = this.ceilings; rec.ceil.push(o); }
      if (src.name.startsWith('entry')) { rec.leaf = o; o.userData.yaw = o.rotation.y; o.userData.open = src.userData.open ?? o.userData.open ?? 1.5; }
      g.add(o);
    }
    this.root.add(g);
  }
  #plain(n) { const c = this.plainMats ||= new Map(); if (!c.has(n)) { const m = furnitureMaterial(n, false).clone(); m.onBeforeCompile = furnitureMaterial(n, false).onBeforeCompile; m.customProgramCacheKey = furnitureMaterial(n, false).customProgramCacheKey; m.defaultAttributeValues = undefined; c.set(n, m); m.envMapIntensity = .5; } return c.get(n); }

  // how much light reaches a point: distance to the nearest glass run, and its direction
  lightAt(a, x, z) {
    let best = [1e9, 0, -1]; for (const g of a.glazing) { const h = g.axis === 'h', t = THREE.MathUtils.clamp(h ? x : z, g.a, g.b), dx = (h ? t : g.c) - x, dz = (h ? g.c : t) - z, d = Math.hypot(dx, dz); const wet = a.id && (h && g.b - g.a > 0 && this.solidWall?.(g)); if (!wet && d < best[0]) best = [d, dx / (d || 1), dz / (d || 1)]; }
    const d = best[0] / 1000, inWet = a.rooms.some((r) => r.kind === 'bathroom' && r.rects.some(([p, q, r2, s]) => x > p && x < r2 && z > q && z < s)); return [inWet ? .03 : .40 * Math.exp(-d / 2.1) + .035, .42, best[1], best[2]];
  }
  #furniture(gltf) {
    const parts = this.parts = {}; for (const n of gltf.scene.children) { const l = []; n.updateMatrixWorld(true); n.traverse((o) => { if (o.isMesh) l.push(o); }); parts[n.name] = l; }
    const g = this.#place(this.data.apartments); this.furn = [...g.children]; this.root.add(g);
    this.#fixtureLight();
  }
  #place(apts) {
    const parts = this.parts, out = new THREE.Group(), lists = {}; for (const a of apts) for (const p of a.place) (lists[p.m] ||= []).push({ ...p, a });
    for (const a of apts) for (const [x, y] of a.lamps) (lists.spot ||= []).push({ x, y, yaw: 0, z: this.data.height - 74, a, ceil: true });
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (const [name, list] of Object.entries(lists)) for (const src of parts[name] || []) {
      const geo = src.geometry.clone(), im = new THREE.InstancedMesh(geo, this.#clipped(furnitureMaterial(src.material.name)), list.length), L = new Float32Array(list.length * 4);
      list.forEach((p, i) => { const s = p.s || [1, 1]; im.setMatrixAt(i, M.compose(new THREE.Vector3(mm(p.x), mm(p.z || 0), mm(p.y)), q.setFromAxisAngle(up, p.yaw * Math.PI / 180), new THREE.Vector3(s[0], 1, s[1]))); L.set(this.lightAt(p.a, p.x, p.y), i * 4); });
      geo.setAttribute('aLight', new THREE.InstancedBufferAttribute(L, 4)); im.castShadow = name !== 'spot' && name !== 'rug'; im.receiveShadow = true; im.computeBoundingSphere(); if (name === 'spot' || name === 'pendant') { im.userData.high = true; im.visible = !!this.ceilings; } out.add(im);
    }
    return out;
  }
  #fixtureLight() {
    // fixtures are single meshes: give them one constant light value
    for (const { group, data } of this.units.values()) group?.traverse((o) => { if (o.isMesh && !o.geometry.attributes.aLight && /fixtures|entry/.test(o.parent?.name + o.name)) { const n = o.geometry.attributes.position.count, L = new Float32Array(n * 4), P = o.geometry.attributes.position; o.updateMatrix(); for (let i = 0; i < n; i++) L.set(this.lightAt(data, P.getX(i) * 1000 + data.origin[0], P.getZ(i) * 1000 + data.origin[1]), i * 4); o.geometry.setAttribute('aLight', new THREE.BufferAttribute(L, 4)); } });
  }

  // walking: only this home's shell and furniture stay in the scene
  solo(id) {
    for (const [k, u] of this.units) if (u.group) u.group.visible = id == null || k === id; this.furn?.forEach((f) => { f.visible = id == null && (!f.userData.high || this.ceilings); });
    if (this.one) { this.one.children.forEach((c) => c.geometry.dispose()); this.root.remove(this.one); this.one = null; }
    if (id != null) { const a = this.units.get(id).data, q = a.rooms.flatMap((r) => r.rects), k = (i, f) => f(...q.map((r) => r[i])); this.focus = [k(0, Math.min) - 700, k(1, Math.min) - 700, k(2, Math.max) + 700, k(3, Math.max) + 700]; this.one = this.#place([a]); this.one.children.forEach((c) => { c.visible = true; }); this.root.add(this.one); } else this.focus = null; this.setCut(this.cut); this.stage.shadowDirty = this.stage.dirty = true;
  }

  setY(y) { this.root.position.y = y; this.clip.constant = y + this.cut; }
  // cut height for the roof-off view: floor.H = whole walls, 1.3 m = open model
  setCut(h) {
    this.cut = h; const full = h >= this.H - .001; this.clip.constant = this.root.position.y + (full ? 60 : h); const im = this.core, M = new THREE.Matrix4(), q = new THREE.Quaternion(), i6 = .006;
    if (im) { const F = this.focus; im.userData.boxes.forEach(([a, b, c, d], i) => F && (c < F[0] || a > F[2] || d < F[1] || b > F[3]) ? im.setMatrixAt(i, M.makeScale(0, 0, 0)) : im.setMatrixAt(i, M.compose(new THREE.Vector3(mm(a + c) / 2, 0, mm(b + d) / 2), q, new THREE.Vector3(Math.max(.01, mm(c - a) - i6 * 2), full ? this.H : h, Math.max(.01, mm(d - b) - i6 * 2))))); im.instanceMatrix.needsUpdate = true; }
    this.stage.dirty = true;
  }
  setCeilings(on) { this.ceilings = on; if (this.cover) this.cover.visible = on; for (const u of this.units.values()) u.ceil?.forEach((c) => { c.visible = on; }); this.furn?.forEach((f) => { if (f.userData.high) f.visible = on; }); this.stage.shadowDirty = this.stage.dirty = true; }
  // tint: colour homes by status, or mark one selected home or room
  tint(f) { for (const [id, u] of this.units) u.tint.children.forEach((o) => { const t = f?.(id, o.userData.room); const to = t ? t[1] : 0; if (t) o.material.color.set(t[0]); o.visible = true; const from = o.material.opacity; if (from === to) { o.visible = to > 0; return; } o.userData.goal = to; this.stage.tween(.25, (k) => { if (o.userData.goal !== to) return; o.material.opacity = from + (to - from) * k; o.visible = o.material.opacity > .004; }); }); this.stage.dirty = true; }
  async door(id, open) { const l = this.units.get(id)?.leaf; if (!l) return; const a = l.rotation.y, b = l.userData.yaw + (open ? l.userData.open : 0); await this.stage.tween(open ? 1.05 : .5, (k) => { l.rotation.y = a + (b - a) * k; }, (t) => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2); this.stage.shadowDirty = true; }
}
