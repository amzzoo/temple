// 龙宫的画面：和共享地图对得上，能走的地方没有东西挡着，地面和 elevation 一样高，跑得动。
// 整个场景真的建一遍（不用浏览器、不用显卡），直接量三角形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import './_browser-paths.js';
import { buildNaga, elevation, SEA, FLOOR, DAIS, HALL, STAIRS, TIERS, THRONE } from '../shared/naga.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
const loaded = new Set();
globalThis.fetch = async (full) => { const url = String(full).replace(/^.*\/public(?=\/)/, ''), b = readFileSync(new URL('../public' + url, import.meta.url)); loaded.add(url); return { ok: true, blob: async () => ({}), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const { buildScene } = await import('../public/scene3d/naga-scene.js'), { createExitGlow } = await import('../public/scene3d/exit-glow.js');
const scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: false }), w = buildNaga();
const WATER = ['sky', 'sea-surface', 'rays', 'fish', 'petals', 'waterline']; // 水、鱼、落花不是实物
const solid = []; built.root.traverse((o) => { if (o.isMesh && !WATER.includes(o.name) && !/-(depth|far|cut)$/.test(o.name)) solid.push(o); }); // 照 200 × 220 米的海城，场景真的有多大就量多大

function triangles(o, each) { // 每个三角形的世界坐标
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3());
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
    if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); m.premultiply(o.matrixWorld);
    for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); each(...v); }
  }
}

test('共享地图里挡路的每一样，画面上同一个地方都有东西', () => {
  const found = Object.entries(w.blocks).map(([key, poly]) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); return { key, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), box: new T.Box2() }; }), q = new T.Vector2();
  for (const o of solid) if (!['land', 'floor'].includes(o.name)) triangles(o, (...vs) => { for (const v of vs) for (const b of found) if (v.x >= b.x0 - .05 && v.x <= b.x1 + .05 && v.z >= b.z0 - .05 && v.z <= b.z1 + .05) { const h = v.y - elevation(v.x, v.z); if (h > .3 && h < 4) b.box.expandByPoint(q.set(v.x, v.z)); } });
  for (const { key, x0, x1, z0, z1, box } of found) { assert.ok(!box.isEmpty(), key); const s = box.getSize(new T.Vector2()); assert.ok(Math.max(s.x / (x1 - x0), s.y / (z1 - z0)) >= .55, `${key} 画得太小 ${s.x.toFixed(1)}×${s.y.toFixed(1)}`); }
});

test('能走的地方，膝盖到头顶之间没有东西挡着', () => {
  const bad = new Map(), p = new T.Vector3(), near = [[.06, .06], [-.06, .06], [.06, -.06], [-.06, -.06]];
  for (const o of solid) triangles(o, (a, b, c) => {
    const n = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .25));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      p.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n);
      const h = p.y - elevation(p.x, p.z); if (h < .5 || h > 1.95 || !walkable(p.x, p.z, w) || near.some(([x, z]) => !walkable(p.x + x, p.z + z, w))) continue; // 贴着边 6 厘米以内不算
      if (!bad.has(o.name)) bad.set(o.name, [p.x, h, p.z].map((v) => v.toFixed(2)).join(','));
    }
  });
  assert.deepEqual([...bad], []);
});

test('脚下的地面和 elevation 差不到 12 厘米，没有破洞', () => {
  const cell = new Map(), key = (x, z) => Math.floor(x / 2) + ',' + Math.floor(z / 2); // 朝下量：先照格子分好三角形
  for (const o of solid) triangles(o, (a, b, c) => { const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z); if (x1 < -101 || x0 > 101 || z1 < -307 || z0 > 66) return; const t = [a.clone(), b.clone(), c.clone()]; for (let i = Math.floor(Math.max(-101, x0) / 2); i <= Math.floor(Math.min(101, x1) / 2); i++) for (let j = Math.floor(Math.max(-307, z0) / 2); j <= Math.floor(Math.min(66, z1) / 2); j++) { const k = i + ',' + j; (cell.get(k) || cell.set(k, []).get(k)).push(t); } });
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0)), hit = new T.Vector3();
  for (let x = -98.63; x < 99; x += 2.37) for (let z = -304.41; z < 65; z += 1.13) {
    if (!walkable(x, z, w)) continue; const y = elevation(x, z); ray.origin.set(x, y + .5, z); let top = -1e9; for (const t of cell.get(key(x, z)) || []) if (ray.intersectTriangle(...t, false, hit)) top = Math.max(top, hit.y);
    assert.ok(top > y - .12 && top < y + .5, `${x.toFixed(2)},${z.toFixed(2)} 地面 ${top.toFixed(2)}，应该 ${y.toFixed(2)}`);
  }
});

test('大殿、海城全在海面以下；宝阶从海面上走进水里；海边在海面以上', () => {
  const box = (n) => new T.Box3().setFromObject(solid.find((o) => o.name === n), true);
  const hall = box('hall-top'); assert.ok(hall.max.y <= -8 && hall.max.y > -14, String(hall.max.y)); for (const n of ['wall-tower', 'gate-tower', 'palace', 'far-palaces']) assert.ok(box(n).max.y < SEA - 4, n); const s = box('stairs'); assert.ok(s.max.y > SEA && s.min.y < HALL.high + elevation(0, STAIRS.z1));
});

test('泡泡从水底冒到水面，不穿过大殿和楼；海草不长在能走的地方', () => {
  const g = built.root.getObjectByName('bubbles').geometry, p = g.attributes.position, high = g.attributes.high; assert.ok(p.count > 400);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), top = p.getY(i) + high.getX(i); assert.ok(high.getX(i) > 1 && Math.abs(top - (SEA - .12)) < 1e-3, `${x},${z}`); assert.ok(Math.abs(x) > HALL.hw + 6 || Math.abs(z - HALL.z) > HALL.hd + 6, `殿里冒泡 ${x},${z}`); }
  for (const n of ['fish', 'petals', 'rays']) assert.ok(built.root.getObjectByName(n), n);
  const lawn = built.root.getObjectByName('sea-grass'), m = new T.Matrix4(); assert.ok(lawn.count > 100);
  for (let i = 0; i < lawn.count; i++) { lawn.getMatrixAt(i, m); assert.ok(!walkable(m.elements[12], m.elements[14], w)); }
});

test('飞的时候撞得到的外形包得住画面上的大殿：檐、二重、三重屋顶都在 TIERS 里面，也没有大出很多', () => {
  const o = solid.find((q) => q.name === 'hall-top'), over = [0, 0, 0], reach = TIERS.map(() => [0, 0, 0]); // 台阶、殿身不算：只看 12.2 米以上
  triangles(o, (...vs) => { for (const v of vs) { const x = Math.abs(v.x), z = Math.abs(v.z - HALL.z), h = v.y - FLOOR; if (h < 12.3) continue; const k = TIERS.findIndex(([hx, hz, low, high]) => h >= low && h <= high && x <= hx && z <= hz); if (k < 0) over.push([x, h, z].map((q) => q.toFixed(1)).join()); else { const r = reach[k]; r[0] = Math.max(r[0], x); r[1] = Math.max(r[1], z); r[2] = Math.max(r[2], h); } } });
  assert.deepEqual(over.slice(3), []); TIERS.forEach(([hx, hz, , high], k) => assert.ok(hx - reach[k][0] < 1.6 && hz - reach[k][1] < 1.6 && high - reach[k][2] < 3, `${k} ${reach[k]}`));
});

test('大殿正对着大道：从半路的平台、城门口望过去，师子座前面没有东西挡', () => {
  const eye = new T.Vector3(0, FLOOR + 2.5, -92), to = new T.Vector3(0, FLOOR + HALL.high + 5.6, THRONE.z + 4.6), ray = new T.Ray(eye, to.clone().sub(eye).normalize()), far = eye.distanceTo(to), hit = new T.Vector3(), seen = [];
  for (const o of solid) triangles(o, (a, b, c) => { if (ray.intersectTriangle(a, b, c, false, hit) && hit.distanceTo(eye) < far - .5) seen.push(o.name); }); assert.deepEqual([...new Set(seen)], []);
});

test('减少动态：水、泡泡、草都放慢；过水面没有水花', async () => {
  const run = async (reduce) => { globalThis.matchMedia = () => ({ matches: reduce }); const b = await buildScene({ scene: new T.Scene(), renderer: null, lowPower: true }), sea = b.root.getObjectByName('sea-surface'), cam = new T.PerspectiveCamera();
    const at = (y, t) => { b.update(t, new T.Vector3(0, y, 40)); cam.position.y = y; cam.updateMatrixWorld(); sea.onBeforeRender(null, null, cam); }; at(SEA + 2, 0); for (let t = 100; t <= 1000; t += 100) at(SEA + 2, t); const line = b.root.getObjectByName('waterline'), off = line.visible; at(SEA - 1, 1016); const u = sea.material.uniforms, r = { clock: u.clock.value, wash: u.wash.value.x, off, on: line.visible }; b.dispose(); return r; };
  const usual = await run(false), calm = await run(true); delete globalThis.matchMedia;
  assert.ok(Math.abs(usual.clock - 1.016) < 1e-6); assert.ok(calm.clock < .2); assert.equal(usual.wash, 1); assert.equal(calm.wash, 0); assert.deepEqual([usual.off, usual.on, calm.on], [false, true, false]);
});

// 真的送去画的：照 WebGLRenderer 的次序，先 scene.onBeforeRender（naga-cull.js 挑），再每个物件照外接球看在不在镜头里
const lens = (cam, look, tall) => { const c = new T.PerspectiveCamera(50, tall ? .5 : 16 / 9, .1, 720); c.position.set(...cam); c.lookAt(...look); c.updateMatrixWorld(); return c; };
const each = (o) => (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1);
function drawn(scene, b, cam, at) {
  b.update(1000, new T.Vector3(...at)); b.root.updateMatrixWorld(); scene.onBeforeRender(null, scene, cam); const f = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let draws = 0, tris = 0;
  b.root.traverseVisible((o) => { if (!o.isMesh && !o.isPoints || o.isInstancedMesh && !o.count || o.frustumCulled && !f.intersectsObject(o)) return; draws++; if (o.isMesh) tris += each(o); }); return { draws, tris };
}
const { VIEWS } = await import('../scripts/shots/naga.mjs');
const looks = Object.values(VIEWS).map((v) => [lens(v.cam, v.look, v.tall), [v.at[0], elevation(...v.at) + .9, v.at[1]]]); // 固定机位，再加沿路每一处、飞着的，八个方向
for (const [x, z] of [[0, 56], [0, 40], [0, 20], [0, 4], [0, -17], [0, -40], [0, -58], [0, -80], [0, -100], [0, -126], [0, -150], [0, -172], [0, -196], [46, -121], [-44, -120], [58, -193], [2, -242]]) for (const up of [0, 18]) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, y = elevation(x, z) + .9 + up; looks.push([lens([x + Math.sin(a) * 6.5, y + 2.4, z + Math.cos(a) * 6.5], [x, y + .4, z]), [x, y, z]]); }

test('不送去画的，镜头里真的看不到：每一件的每个顶点都在镜头外，或被不透明的海面盖住（#762 变快）', async () => {
  const scene = new T.Scene(), b = await buildScene({ scene, renderer: null, lowPower: false }), whole = [], m = new T.Matrix4(), v = new T.Vector3(), key = (e) => [e[12], e[13], e[14], e[0], e[2]].map((q) => q.toFixed(3)).join();
  b.root.traverse((o) => { if (o.isInstancedMesh && !/-(depth|far|cut)$/.test(o.name)) whole.push([o, o.instanceMatrix.array.slice(0, o.count * 16)]); }); let gone = 0;
  for (const [cam, at] of looks.filter((_, i) => i < 16 || i % 5 === 0)) {
    drawn(scene, b, cam, at); const pv = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    for (const [o, all] of whole) {
      const left = new Set(); for (const t of [o, b.root.getObjectByName(o.name + '-far'), b.root.getObjectByName(o.name + '-cut')]) if (t?.visible) for (let i = 0; i < t.count; i++) left.add(key(t.instanceMatrix.array.subarray(i * 16)));
      const p = o.geometry.attributes.position; for (let i = 0; i < all.length; i += 16) { if (left.has(key(all.subarray(i)))) continue; gone++; m.fromArray(all, i); for (let k = 0; k < p.count; k += 3) { v.fromBufferAttribute(p, k).applyMatrix4(m); if (cam.position.y > SEA ? v.y < SEA : v.y > SEA) continue; v.applyMatrix4(pv); assert.ok(!(Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && Math.abs(v.z) < 1), `${o.name} 看得到却没有画，镜头 ${cam.position.toArray().map((q) => q.toFixed(1))}`); } }
    }
  }
  assert.ok(gone > 1000, String(gone)); b.dispose();
});

test('跑得动：每个机位和沿路八个方向真的画的（连先画的深度、出口的光）、下载，都在上限以内；离开时放干净', async () => {
  let raw = 0, zip = 0; for (const f of loaded) { const u = new URL('../public' + f, import.meta.url); raw += statSync(u).size; zip += gzipSync(readFileSync(u)).length; } assert.ok(zip < 1.2e6);
  for (const [lowPower, most] of [[false, 312500], [true, 192500]]) {
    const scene = new T.Scene(), b = await buildScene({ scene, renderer: null, lowPower }); let draws = 0, tris = 0;
    b.root.traverse((o) => { if (!o.isMesh && !o.isPoints) return; if (/-(depth|far|cut)$/.test(o.name)) return; draws++; if (o.isMesh) tris += each(o); });
    const glow = createExitGlow(new T.Scene(), { S: { map: 'naga', people: new Map() }, heightAt: elevation, lowPower, still: null, doc: {}, world: w }), [pool, motes] = glow.root.children; draws += 2; tris += pool.geometry.index.count / 3 + motes.geometry.instanceCount * 2; glow.dispose(); // realm.js 另外加上去的
    const worst = { draws: 0, tris: 0, at: '' }; for (const [cam, at] of looks) { const n = drawn(scene, b, cam, at); worst.draws = Math.max(worst.draws, n.draws + 2); if (n.tris > worst.tris) { worst.tris = n.tris; worst.at = cam.position.toArray().map((q) => q.toFixed(0)).join(); } }
    console.log(`${lowPower ? '手机' : '一般'}：${draws} 次、${tris} 面；模型 ${loaded.size} 个 ${(raw / 1024).toFixed(0)} KB，压缩后 ${(zip / 1024).toFixed(0)} KB`);
    console.log(`  ${looks.length} 个镜头里最多：${worst.draws} 次、${worst.tris} 面（镜头 ${worst.at}）`);
    assert.ok(worst.draws <= 70, `${worst.draws} 次`); assert.ok(worst.tris <= most, `${worst.tris} 面，镜头 ${worst.at}`);
    for (const [x, z] of [[0, 56], [0, 17], [0, -126], [0, -196]]) b.update(1000, new T.Vector3(x, 2 + elevation(x, z), z));
    const kinds = new Set(), sorts = new Set(); b.root.traverse((o) => { if (!o.material) return; kinds.add(o.material); sorts.add([o.material.vertexShader, o.material.fragmentShader, JSON.stringify(o.material.defines), !!o.isInstancedMesh, !!o.instanceColor].join()); }); assert.ok(sorts.size <= 15, `着色器 ${sorts.size} 种`); // 进场卡顿几乎全是编译（#758）
    const all = new Set(), freed = new Set(); b.root.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { all.add(r); r.addEventListener('dispose', () => freed.add(r)); } });
    b.dispose(); assert.equal(scene.children.length, 0); assert.equal(freed.size, all.size);
  }
});

test('飞过大殿时镜头跟着人留在水里；在海边、上一段阶，镜头照旧可以在水面上', async () => {
  const scene = new T.Scene(), b = await buildScene({ scene, renderer: null, lowPower: true }), cam = new T.PerspectiveCamera(50, 16 / 9, .1, 720);
  const at = (z, y, up) => { cam.position.set(0, y + up, z + 10); cam.lookAt(0, y, z); cam.updateMatrixWorld(); b.update(1000, new T.Vector3(0, y, z)); scene.onBeforeRender(null, scene, cam); return cam.position.y; };
  assert.equal(at(-190, -5, 7), SEA - .7); assert.ok(Math.abs(cam.getWorldDirection(new T.Vector3()).y - (-5 - SEA + .7) / Math.hypot(10, -5 - SEA + .7)) < 1e-6); // 还看着人
  assert.equal(at(-120, -45, 7), -38); assert.equal(at(56, 1, 3), 4); assert.equal(at(36, -3, 4), 1); b.dispose();
});

test('走近大殿、龙柱不会停：要打网点的格子建好场景后分段算，一段不过 25 毫秒；没算好以前照样会打网点', async () => {
  const { cells, createCull } = await import('../public/scene3d/naga-cull.js'); await built.holes; let top = 0, all = 0, n = 0;
  built.root.traverse((o) => { if (!o.isInstancedMesh || !built.root.getObjectByName(o.name + '-cut')) return; n++; let least = null; for (let k = 0; k < 2; k++) { let worst = 0; const g = cells(o.geometry); for (;;) { const t = performance.now(), { done } = g.next(), d = performance.now() - t; worst = Math.max(worst, d); all += d / 2; if (done) break; } least = Math.min(least ?? 1e9, worst); } top = Math.max(top, least); });
  assert.ok(n > 10); assert.ok(top < 25, `最长一段 ${top.toFixed(0)} 毫秒，一共 ${all.toFixed(0)}`);
  const peek = new T.Vector4(0, -30, -10, 1), cull = createCull(peek), make = () => { const m = new T.InstancedMesh(new T.BoxGeometry(2, 8, 2), new T.MeshBasicMaterial(), 1); m.setMatrixAt(0, new T.Matrix4().makeTranslation(0, -30, -6)); m.setColorAt(0, new T.Color(1, 1, 1)); return m; }, m = make(), cut = make(); cull.add(m, { cut });
  const cam = new T.PerspectiveCamera(55, 1.6, .1, 300); cam.position.set(0, -30, 0); cam.lookAt(0, -30, -10); cam.updateMatrixWorld(); cull.run(cam); assert.equal(cut.visible, true); assert.equal(m.visible, false); // 还没算好
  await cull.ready(Object.assign(async () => {}, { run: async (g) => { for (;;) { const { done, value } = g.next(); if (done) return value; } } })); cull.run(cam); assert.equal(cut.visible, true); peek.set(0, -30, -4, 1); cull.run(cam); assert.equal(cut.visible, true, '还是近得打网点'); peek.set(40, -30, 0, 1); cull.run(cam); assert.equal(cut.visible, false); assert.equal(m.visible, true);
});
