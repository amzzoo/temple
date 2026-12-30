// 忉利天的画面（#692）：和共享地图对得上，能走的地方没有东西挡着，宝阶的地面和 elevation 一样高。
// 整个场景真的建一遍（不用浏览器、不用显卡），直接量三角形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import './_browser-paths.js';
import { buildTrayastrimsa, elevation, STAIRS, GARDENS, TREE } from '../shared/trayastrimsa.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
const loaded = new Set();
globalThis.fetch = async (url) => { const b = readFileSync(new URL('../public' + url, import.meta.url)); loaded.add(url); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { LAYOUT } = await import('../public/scene3d/jeweled-stairs.js');
const { buildScene, CROWN, CLOUD_Y } = await import('../public/scene3d/trayastrimsa-scene.js');
const scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: false }), w = buildTrayastrimsa();
// 还没有访客的位置时，全部是近处的细版本；远处的粗版本（-far）最后一个测试才用到
const solid = []; built.root.traverse((o) => { if (o.isMesh && o.visible && !['sky', 'cloud-sea', 'billows'].includes(o.name)) solid.push(o); });
const STAIR = solid.filter((o) => o.name.startsWith('stairs-'));

function triangles(o, each) { // 每个三角形的世界坐标
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = (ix ? ix.count : p.count), m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3());
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
    if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); m.premultiply(o.matrixWorld);
    for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); each(...v); }
  }
}
const ray = new T.Raycaster();
const down = (x, z, from = 60) => { ray.set(new T.Vector3(x, from, z), new T.Vector3(0, -1, 0)); return ray.intersectObjects(solid, false)[0]; };

test('共享地图里挡路的每一样，画面上同一个地方都有东西', () => {
  const pick = { hallPillar: ['hall-pillar', 'throne'], palace: ['palace', 'palace-roof', 'palace-crest'], pool: ['pool', 'pool-water', 'lotus'], tree: ['day-tree', 'day-tree-crown'], naga: ['naga', 'naga-palace', 'naga-water', 'naga-kiosk'] };
  for (const [key, poly] of Object.entries(w.blocks)) {
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const names = pick[key] || (key.startsWith('wall') ? ['city-wall', 'wall-corbel'] : key.startsWith('hallPost') ? ['hall'] : key.startsWith('stone_') ? ['stones-' + key.slice(6, -1)] : null);
    const list = names ? solid.filter((o) => names.includes(o.name)) : STAIR; assert.equal(list.length, names ? names.length : STAIR.length, key);
    // 高出地面 0.4 米以上、落在这一块里的顶点，要把这一块的长宽都占到六成；池是挖下去的，看低于地面的
    const box = new T.Box2(), q = new T.Vector2();
    for (const o of list) triangles(o, (...vs) => { for (const v of vs) if (v.x >= x0 - .05 && v.x <= x1 + .05 && v.z >= z0 - .05 && v.z <= z1 + .05 && (key === 'pool' ? v.y < -.4 : v.y > elevation(v.x) + .4)) box.expandByPoint(q.set(v.x, v.z)); });
    assert.ok(!box.isEmpty(), key); const s = box.getSize(new T.Vector2());
    assert.ok(s.x >= .6 * (x1 - x0) && s.y >= .6 * (z1 - z0), `${key} 画得太小 ${s.x.toFixed(1)}×${s.y.toFixed(1)}`);
  }
});

test('能走的地方，膝盖到头顶之间没有东西挡着', () => {
  const bad = new Map(), p = new T.Vector3();
  for (const o of solid) triangles(o, (a, b, c) => {
    const lo = Math.min(a.y, b.y, c.y), hi = Math.max(a.y, b.y, c.y), top = elevation(Math.min(a.x, b.x, c.x)); if (lo > top + 1.95 || hi < elevation(Math.max(a.x, b.x, c.x)) + .5) return;
    const n = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .25));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      p.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n);
      const h = p.y - elevation(p.x); if (h < .5 || h > 1.95 || !walkable(p.x, p.z, w)) continue;
      // 贴着墙边 5 厘米以内不算
      if ([[.05, .05], [-.05, .05], [.05, -.05], [-.05, -.05]].some(([x, z]) => !walkable(p.x + x, p.z + z, w))) continue;
      const k = o.name; if (!bad.has(k)) bad.set(k, [p.x, h, p.z].map((v) => v.toFixed(2)).join(','));
    }
  });
  assert.deepEqual([...bad], []);
});

test('三道宝阶：每一级的踏面和 elevation 差不到半级，三道都从头走到底', () => {
  for (let z = STAIRS.lanes[0].z - 2.1; z < STAIRS.lanes[2].z + 2.2; z += .3) for (let x = STAIRS.x0 + .1; x < STAIRS.x1; x += .23) { // 包括最下面三道相通的地方
    if (!walkable(x, z, w)) continue;
    const y = elevation(x); ray.set(new T.Vector3(x, y + 1.8, z), new T.Vector3(0, -1, 0));
    const hit = ray.intersectObjects(STAIR, false)[0]; assert.ok(hit, `${x},${z}`); assert.ok(Math.abs(hit.point.y - y) <= LAYOUT.RISE / 2 + .02, `${x.toFixed(2)},${z.toFixed(2)} 差 ${(hit.point.y - y).toFixed(3)}`);
  }
});

test('平地没有破洞；昼度树照经文高是伸出的两倍，树冠在头顶以上', () => {
  for (let x = -83; x < 84; x += 3.7) for (let z = -83; z < 84; z += 3.7) if (walkable(x, z, w)) { const h = down(x, z, .45); assert.ok(h && h.point.y > -.01, `${x.toFixed(1)},${z.toFixed(1)}`); }
  const box = new T.Box3().setFromObject(solid.find((o) => o.name === 'day-tree-crown'), true), reach = (box.max.x - box.min.x) / 2;
  assert.equal(CROWN.height, 2 * CROWN.reach); assert.ok(Math.abs(box.max.y / reach - 2) < .35, `${box.max.y.toFixed(1)} / ${reach.toFixed(1)}`); assert.ok(box.min.y > 3); assert.ok(Math.abs((box.max.x + box.min.x) / 2 - TREE.x) < 3);
  assert.equal(solid.filter((o) => o.name.startsWith('stones-') && o.count === 2).length, Object.keys(GARDENS).length);
});

test('地面在 x=84 收边：宝阶顶端底下是封住的石座，从下面往回看没有洞', () => {
  for (let z = STAIRS.lanes[0].z - 2.6; z <= STAIRS.lanes[2].z + 2.6; z += .13) for (let y = -.03; y > CLOUD_Y; y -= .31) {
    ray.set(new T.Vector3(STAIRS.x0 + .6, y, z), new T.Vector3(-1, 0, 0)); const hit = ray.intersectObjects(solid, false)[0];
    assert.ok(hit && hit.distance < .75, `${y.toFixed(2)},${z.toFixed(2)}`);
  }
});

const cost = (root) => { const each = new Map(); let draws = 0, tris = 0; root.traverse((o) => {
  if (!o.isMesh && !o.isPoints || !o.visible) return; draws++; if (!o.isMesh) return;
  const n = (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1); tris += n; each.set(o.name, n);
}); return { draws, tris, each }; };

test('跑得动：站在能走的任何一处，连镜头外的都算进去，绘制次数和三角面都在上限以内；离开时放干净', async () => {
  const bytes = [...loaded].reduce((n, f) => n + statSync(new URL('../public' + f, import.meta.url)).size, 0); assert.ok(bytes < 1.5e6);
  for (const [lowPower, most] of [[false, 350000], [true, 250000]]) {
    const scene = new T.Scene(), b = await buildScene({ scene, renderer: null, lowPower }), top = { tris: 0, draws: 0 };
    for (let x = -80; x < 108; x += 6) for (let z = -80; z < 84; z += 6) if (walkable(x, z, w)) {
      b.update(1000, new T.Vector3(x, 2 + elevation(x), z)); const c = cost(b.root); top.draws = Math.max(top.draws, c.draws); if (c.tris > top.tris) Object.assign(top, { tris: c.tris, at: [x, z], each: c.each });
    }
    console.log(`${lowPower ? '手机' : '一般'}：最多 ${top.draws} 次、${top.tris} 面（站在 ${top.at}）；模型 ${loaded.size} 个 ${(bytes / 1024).toFixed(0)} KB（未压缩）`);
    if (process.env.VERBOSE) console.log([...top.each].sort((a, b) => b[1] - a[1]).map((e) => e.join(' ')).join(' | '));
    assert.ok(top.draws <= 80); assert.ok(top.tris <= most, String(top.tris));
    const all = new Set(), freed = new Set(); b.root.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { all.add(r); r.addEventListener('dispose', () => freed.add(r)); } });
    b.dispose(); assert.equal(scene.children.length, 0); assert.equal(freed.size, all.size);
  }
});

test('近细远粗：每一样东西在每个距离都有一种在画，换的那一圈两种都在', () => {
  const at = (x, z) => { built.update(1000, new T.Vector3(x, 2, z)); return Object.fromEntries(['tree-crown', 'tree-crown-far'].map((n) => { const o = built.root.children.find((q) => q.name === n); return [n, o.visible ? o.count : 0]; })); };
  const all = built.root.children.find((o) => o.name === 'tree-trunk').count;
  for (const [x, z] of [[0, 0], [60, 60], [80, 27], [-60, 10]]) { const n = at(x, z); assert.ok(n['tree-crown'] + n['tree-crown-far'] >= all, `${x},${z}`); assert.ok(n['tree-crown'] < all); }
  built.update(1000); built.dispose(); assert.equal(scene.children.length, 0);
});
