// 佛光寺的画面：和共享地图对得上，能走的地方没有东西挡着，地面和 elevation 一样高，跑得动。
// 整个场景真的建一遍（不用浏览器、不用显卡），直接量三角形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import './_browser-paths.js';
import { buildFoguang, elevation, HALL, FLOOR, ROWS, PILLAR857, PILLAR877, TOP } from '../shared/foguang.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
const loaded = new Set();
globalThis.fetch = async (url) => { const b = readFileSync(new URL('../public' + url, import.meta.url)); loaded.add(url); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { buildScene } = await import('../public/scene3d/foguang-scene.js');
const scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: false }), w = buildFoguang();
const AIR = ['sky', 'contact']; // 天、贴地的暗影不是实物
const monk = (o) => !!o && (o.name === 'bhikkhus' || monk(o.parent)); // 走动的比丘（foguang-monks.test.js 另外查）
const solid = []; built.root.traverse((o) => { if (o.isMesh && !monk(o) && !AIR.includes(o.name)) solid.push(o); });

function triangles(o, each) { // 每个三角形的世界坐标
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3());
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
    if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); m.premultiply(o.matrixWorld);
    for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); each(...v); }
  }
}

test('共享地图里挡路的每一样，画面上同一个地方都有东西', () => {
  const found = Object.entries(w.blocks).map(([key, poly]) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); return { key, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), box: new T.Box2() }; }), q = new T.Vector2();
  for (const o of solid) if (!['land', 'grounds'].includes(o.name)) triangles(o, (...vs) => { for (const v of vs) for (const b of found) if (v.x >= b.x0 - .05 && v.x <= b.x1 + .05 && v.z >= b.z0 - .05 && v.z <= b.z1 + .05) { const h = v.y - elevation(v.x, v.z); if (h > .3 && h < 4) b.box.expandByPoint(q.set(v.x, v.z)); } });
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

test('脚下的地面和 elevation 差不到 20 厘米（陡阶一级 30 厘米，量的是斜面），没有破洞', () => {
  const cell = new Map(), key = (x, z) => Math.floor(x / 2) + ',' + Math.floor(z / 2); // 朝下量：先照格子分好三角形
  for (const o of solid) triangles(o, (a, b, c) => { const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z); if (x1 < -58 || x0 > 62 || z1 < -28 || z0 > 32) return; const t = [a.clone(), b.clone(), c.clone()]; for (let i = Math.floor(Math.max(-58, x0) / 2); i <= Math.floor(Math.min(62, x1) / 2); i++) for (let j = Math.floor(Math.max(-28, z0) / 2); j <= Math.floor(Math.min(32, z1) / 2); j++) { const k = i + ',' + j; (cell.get(k) || cell.set(k, []).get(k)).push(t); } });
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0)), hit = new T.Vector3();
  for (let x = -55.3; x < 60; x += .37) for (let z = -25.41; z < 30; z += .83) {
    if (!walkable(x, z, w)) continue; const y = elevation(x, z); ray.origin.set(x, y + .5, z); let top = -1e9; for (const t of cell.get(key(x, z)) || []) if (ray.intersectTriangle(...t, false, hit)) top = Math.max(top, hit.y);
    assert.ok(top > y - .2 && top < y + .2, `${x.toFixed(2)},${z.toFixed(2)} 地面 ${top.toFixed(2)}，应该 ${y.toFixed(2)}`);
  }
});

test('照资料的高：两座石经幢、斗拱约是柱高的一半、出檐 3.69 米、鸱尾 3.07 米', () => {
  const of = (n) => new T.Box3().setFromObject(solid.find((o) => o.name === n), true), g = (n) => { const o = solid.find((q) => q.name === n); o.geometry.computeBoundingBox(); return o.geometry.boundingBox; };
  const p = solid.find((o) => o.name === 'pillars').geometry.attributes.position; let a = 0, b = 0; for (let i = 0; i < p.count; i++) { if (Math.abs(p.getX(i) - PILLAR857.x) < 1) a = Math.max(a, p.getY(i) - TOP); if (Math.abs(p.getX(i) - PILLAR877.x) < 1.2) b = Math.max(b, p.getY(i)); } assert.ok(Math.abs(a - PILLAR857.h) < .02); assert.ok(Math.abs(b - PILLAR877.h) < .02);
  assert.ok(Math.abs(g('bracket').max.y - 2.5) < .35, String(g('bracket').max.y)); assert.ok(Math.abs(ROWS[0] - of('hall-roof').min.x - 3.69) < .25); assert.ok(Math.abs(of('hall-roof').max.z - HALL.hz - 3.69) < .25); assert.ok(Math.abs(g('chiwei').max.y - 3.07) < .1); assert.ok(of('column').min.y > FLOOR - .1);
});

test('跑得动：全部都算进去（连镜头外的），绘制次数、三角面、下载都在上限以内；离开时放干净', async () => {
  let raw = 0, zip = 0; for (const f of loaded) { const u = new URL('../public' + f, import.meta.url); raw += statSync(u).size; zip += gzipSync(readFileSync(u)).length; } assert.ok(zip < 1e6);
  for (const [lowPower, most] of [[false, 300000], [true, 200000]]) {
    const scene = new T.Scene(), b = await buildScene({ scene, renderer: null, lowPower }); let draws = 0, tris = 0;
    b.root.traverse((o) => { if (monk(o) || !o.isMesh && !o.isPoints) return; draws++; if (o.isMesh) tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1); });
    console.log(`${lowPower ? '手机' : '一般'}：${draws} 次、${tris} 面；模型 ${loaded.size} 个 ${(raw / 1024).toFixed(0)} KB，压缩后 ${(zip / 1024).toFixed(0)} KB`);
    assert.ok(draws <= 60); assert.ok(tris <= most, String(tris));
    for (const [x, z] of [[-44, 0], [24, 0], [33, 0], [46, 0]]) b.update(1000, new T.Vector3(x, 2 + elevation(x, z), z));
    const all = new Set(), freed = new Set(); b.root.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { all.add(r); r.addEventListener('dispose', () => freed.add(r)); } });
    b.dispose(); assert.equal(scene.children.length, 0); assert.equal(freed.size, all.size);
  }
});
