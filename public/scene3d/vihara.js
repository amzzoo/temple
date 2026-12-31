// 静山寺 · 那烂陀寺的四座僧房院和大殿（#788）：把 vihara-form.js 的形体照 shared/world.js 的墙摆上，一帧做一点，做好一次换上。
// 只是画面：能走的地方、讲堂的门和座位、灯、香炉都照旧。考据见 docs/sutra/places/nalanda.md。
import * as T from '../vendor/three.module.min.js';
import { HALL, COURT } from '../shared/world.js';
import { Mason, court, courtSolids, courtRooms, hall, hallSolids, hallRooms, geometry, V, KIND, TINT } from './vihara-form.js';
import { cloudMap, soilMaterial, viharaMaterial } from './vihara-look.js';
import { trees, yard } from './vihara-yard.js';
export { inCourt } from './paving.js';

const NEAR = 30; // 小件走到这么近才画
// 四座院摆在哪里：side −1 西、1 东；院门中点 (side × x0, z)
export const courtsOf = (world) => Object.entries(world.regions || {}).filter(([k]) => /^lecture\d+$/.test(k)).map(([id, r]) => { const xs = r.poly.map((p) => Math.abs(p[0])); return { id, side: -r.door.nx, z: r.door.z, depth: Math.max(...xs) - COURT.x0 }; });
// 院里、讲堂里的地（座标同一座院）。dy：讲堂里和原来的石板顶一样高，坐垫照旧贴着
function* floors(depth, solids) {
  const m = new Mason(), { W, G, L, half } = V, K = KIND, C = TINT, r = half - W;
  m.slab(G, -half + G, L - G, half - G, .02, 1, C.pave, K.pave, 1); m.slab(-.4, -3, G, 3, .02, 1, C.floor, K.floor, 1);
  for (const s of [-1, 1]) { m.slab(W, s < 0 ? -r : half - G, L - W, s < 0 ? -half + G : r, .02, 1, C.floor, K.floor, 1); m.slab(W, s < 0 ? -half + G : 3, G, s < 0 ? -3 : half - G, .02, 1, C.floor, K.floor, 1); }
  m.slab(L - G, -half + G, L - W, half - G, .02, 1, C.floor, K.floor, 1); m.slab(L - W, -2.5, L + W, 2.5, .025, 1, C.stone, K.stone, 1); m.slab(L + W, -r, depth - W, r, .025, 1, C.floor, K.floor, 1.2);
  return yield* geometry(m, solids, courtRooms(depth));
}

// 镜头不能穿过去的地方（世界座标，geom.js armLength 用的样子）
export function viharaBoxes(world) {
  const out = [], add = ([x0, y0, z0, x1, y1, z1], f = (x, z) => [x, z]) => { const a = f(x0, z0), b = f(x1, z1); out.push({ x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0, y1, z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) }); };
  if (!world.regions?.hall || !world.blocks.court1Gate) return out;
  for (const p of courtsOf(world)) for (const b of courtSolids(p.depth)) add(b, (x, z) => [p.side * (COURT.x0 + x), p.z + p.side * z]);
  for (const b of hallSolids(HALL)) add(b); return out;
}

const mergeSides = (g, x) => { const p = g.attributes.position, n = p.count, P = new Float32Array(n * 6), N = new Float32Array(n * 6), ix = []; for (let s = 0; s < 2; s++) { for (let i = 0; i < n; i++) { P.set([p.getX(i) + (s ? x : -x), 0, p.getZ(i)], (s * n + i) * 3); N[(s * n + i) * 3 + 1] = 1; } for (const v of g.index.array) ix.push(v + s * n); } const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(P, 3)); o.setAttribute('normal', new T.BufferAttribute(N, 3)); o.setIndex(ix); return o; };

export function createVihara(scene, world, { heightAt = () => 0, lampLight = null, low = false } = {}) {
  if (!world.regions?.hall || !world.blocks.court1Gate) return null;
  const places = courtsOf(world), root = new T.Group(), uniforms = { vhCloud: { value: null }, vhSky: { value: new T.Color(1, 1, 1) }, vhBounce: { value: 1 }, clock: { value: 0 }, peek: { value: new T.Vector4() } }, soil = soilMaterial(uniforms, lampLight), drift = soilMaterial(uniforms, lampLight, true), outer = [], material = viharaMaterial(uniforms, lampLight), fine = [], yards = [], ground = [], kept = new Set();
  root.name = 'vihara'; root.visible = false; scene.add(root);
  const put = (g, name, at = null) => { kept.add(g); const o = new T.Mesh(g, material); o.name = name; o.castShadow = o.receiveShadow = true; if (at) { o.position.set(at.side * COURT.x0, 0, at.z); o.rotation.y = at.side < 0 ? Math.PI : 0; } root.add(o); return o; };
  function* build() {
    uniforms.vhCloud.value = yield* cloudMap(); yield;
    for (const depth of [...new Set(places.map((p) => p.depth))]) {
      const shape = court(depth), solids = courtSolids(depth); yield; const big = yield* geometry(shape.big, solids, courtRooms(depth)); yield; const inside = yield* geometry(shape.inside, solids, courtRooms(depth)); yield; const small = yield* geometry(shape.fine, solids), floor = yield* floors(depth, solids); yield;
      for (const p of places.filter((q) => q.depth === depth)) { put(big, p.id + '-walls', p); yards.push({ mesh: put(inside, p.id + '-inside', p), side: p.side, z: p.z, x: p.side * (COURT.x0 + depth / 2) }); const f = put(small, p.id + '-fine', p); f.castShadow = false; fine.push({ mesh: f, x: p.side * (COURT.x0 + depth / 2), z: p.z, r: depth / 2 });
        const o = put(floor.clone(), p.id + '-floor', p); o.castShadow = false; ground.push({ mesh: o, p, base: Float32Array.from({ length: floor.attributes.position.count }, (_, i) => floor.attributes.position.getY(i)) }); }
      floor.dispose(); yield;
    }
    const shape = hall(HALL), solids = hallSolids(HALL); yield; put(yield* geometry(shape.big, solids, hallRooms(HALL)), 'hall-walls'); const f = put(yield* geometry(shape.fine, solids), 'hall-fine'); f.castShadow = false; fine.push({ mesh: f, x: 0, z: (HALL.z0 + HALL.z1) / 2, r: 14 });
    const m = new Mason(); m.slab(HALL.x0 + V.W, HALL.z0 + V.W, HALL.x1 - V.W, HALL.z1 + V.W, .025, 1, TINT.floor, KIND.floor, 1.5); put(yield* geometry(m, solids, hallRooms(HALL)), 'hall-floor').castShadow = false;
    put(yield* yard(world, heightAt), 'shrines'); yield; plants = yield* trees(world, heightAt, uniforms, low); root.add(...plants.meshes); yield;
    // 寺外四面的地、石路边上的沙
    const wide = new T.Mesh(new T.PlaneGeometry(260, 280).rotateX(-Math.PI / 2), soil); wide.position.set(0, -.035, 10); wide.name = 'land'; const zs = world.walk.map((p) => p[1]), z0 = HALL.z1 + .6, z1 = Math.max(...zs) - 1.2, n = Math.round((z1 - z0) / 1.2), g = new T.PlaneGeometry(1.6, z1 - z0, 2, n).rotateX(-Math.PI / 2).translate(0, 0, (z0 + z1) / 2), both = mergeSides(g, 2.3); g.dispose(); const a = both.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, heightAt(a.getX(i), a.getZ(i)) + .03); const band = new T.Mesh(both, drift); band.name = 'drift'; band.renderOrder = 1; for (const o of [wide, band]) { o.receiveShadow = true; kept.add(o.geometry); root.add(o); outer.push(o); }
  }
  // 砖地贴着地势；地势的设定改了就重贴
  let fitted = null; const fit = (v) => { if (fitted === v) return; fitted = v; for (const { mesh, p, base } of ground) { const a = mesh.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setY(i, base[i] + heightAt(p.side * (COURT.x0 + a.getX(i)), p.z + p.side * a.getZ(i))); a.needsUpdate = true; mesh.geometry.computeBoundingSphere(); } };
  let steps = build(), plants = null, bare = null;
  return {
    root, material, soil, get ready() { return !steps; },
    // 一帧做 6 毫秒；做好的那一刻回 true
    step(ms = 6) { if (!steps) return false; const t = performance.now(); do if (steps.next().done) { steps = null; root.visible = true; return true; } while (performance.now() - t < ms); return false; },
    update(eye, sky, light, relief = 0, focus = null, tms = 0) { if (steps) return; fit(relief); uniforms.clock.value = tms * .001 % 3600; if (focus) uniforms.peek.value.set(focus.x, focus.y, focus.z, 1); for (const f of fine) f.mesh.visible = Math.hypot(eye.x - f.x, eye.z - f.z) - f.r < (low ? NEAR * .4 : NEAR); for (const y of yards) { const dz = Math.abs(eye.z - y.z), dx = COURT.x0 - eye.x * y.side; y.mesh.visible = eye.y > 9 || Math.hypot(eye.x - y.x, dz) < 30 || dx > 0 && dz < dx * 1.05 + 3; } if (sky) uniforms.vhSky.value.copy(sky); if (light !== undefined) uniforms.vhBounce.value = light; },
    // 地面换成细沙土和草；「地面纹理」关掉就换回原来的纯色
    lay(ground, on) { if (steps || (on === !!bare && (!on || ground.material === soil))) return; if (on) { bare = ground.material; ground.material = soil; } else { ground.material = bare; bare = null; } for (const o of outer) o.visible = on; },
    meshes: () => (root.visible ? root.children.filter((o) => /walls$|inside$/.test(o.name)) : []),
    dispose() { steps = null; scene.remove(root); for (const g of kept) g.dispose(); uniforms.vhCloud.value?.dispose(); material.dispose(); soil.dispose(); drift.dispose(); for (const o of plants?.own || []) o.dispose(); },
  };
}
