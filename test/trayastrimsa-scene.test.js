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
const { buildScene, CROWN } = await import('../public/scene3d/trayastrimsa-scene.js');
const scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: false }), w = buildTrayastrimsa();
const solid = built.root.children.filter((o) => o.isMesh && !['sky', 'cloud-sea', 'billows'].includes(o.name));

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
    const names = pick[key] || (key.startsWith('wall') ? ['city-wall', 'wall-corbel'] : key.startsWith('hallPost') ? ['hall'] : key.startsWith('stone_') ? ['stones-' + key.slice(6, -1)] : ['stairs']);
    const list = solid.filter((o) => names.includes(o.name)); assert.equal(list.length, names.length, key);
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
  const stairs = solid.filter((o) => o.name === 'stairs');
  for (let z = STAIRS.lanes[0].z - 2.1; z < STAIRS.lanes[2].z + 2.2; z += .3) for (let x = STAIRS.x0 + .1; x < STAIRS.x1; x += .23) { // 包括最下面三道相通的地方
    if (!walkable(x, z, w)) continue;
    const y = elevation(x); ray.set(new T.Vector3(x, y + 1.8, z), new T.Vector3(0, -1, 0));
    const hit = ray.intersectObjects(stairs, false)[0]; assert.ok(hit, `${x},${z}`); assert.ok(Math.abs(hit.point.y - y) < .1, `${x.toFixed(2)},${z.toFixed(2)} 差 ${(hit.point.y - y).toFixed(3)}`);
  }
});

test('平地没有破洞；昼度树照经文高是伸出的两倍，树冠在头顶以上', () => {
  for (let x = -83; x < 84; x += 3.7) for (let z = -83; z < 84; z += 3.7) if (walkable(x, z, w)) { const h = down(x, z, .45); assert.ok(h && h.point.y > -.01, `${x.toFixed(1)},${z.toFixed(1)}`); }
  const box = new T.Box3().setFromObject(solid.find((o) => o.name === 'day-tree-crown'), true), reach = (box.max.x - box.min.x) / 2;
  assert.equal(CROWN.height, 2 * CROWN.reach); assert.ok(Math.abs(box.max.y / reach - 2) < .35, `${box.max.y.toFixed(1)} / ${reach.toFixed(1)}`); assert.ok(box.min.y > 3); assert.ok(Math.abs((box.max.x + box.min.x) / 2 - TREE.x) < 3);
  assert.equal(solid.filter((o) => o.name.startsWith('stones-') && o.count === 2).length, Object.keys(GARDENS).length);
});

test('手机跑得动：绘制次数、三角面、下载都在上限以内；离开时放干净', () => {
  const draws = built.root.children.filter((o) => o.isMesh || o.isPoints).length;
  let tris = 0; const each = []; built.root.traverse((o) => { if (!o.isMesh) return; const n = (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : o.geometry.instanceCount !== Infinity && o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1); tris += n; each.push([o.name, n]); });
  const bytes = [...loaded].reduce((n, f) => n + statSync(new URL('../public' + f, import.meta.url)).size, 0);
  console.log(`绘制 ${draws} 次，三角面 ${tris}，模型 ${loaded.size} 个 ${(bytes / 1024).toFixed(0)} KB（未压缩）`);
  if (process.env.VERBOSE) console.log(each.sort((a, b) => b[1] - a[1]).map((e) => e.join(' ')).join(' | '));
  assert.ok(draws <= 150); assert.ok(tris <= 300000, String(tris)); assert.ok(bytes < 1.5e6);
  built.update(1000, new T.Vector3()); built.update(1000); built.dispose(); assert.equal(scene.children.length, 0);
});
