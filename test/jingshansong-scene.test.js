// 南宋径山寺的画面：和共享地图对得上，能走的地方没有东西挡着，地面和 elevation 一样高，跑得动。
// 整个场景真的建一遍（不用浏览器、不用显卡），直接量三角形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import './_browser-paths.js';
import { buildJingshansong, elevation, HALL, SENG, DAN, SAINT } from '../shared/jingshansong.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
const loaded = new Set();
globalThis.fetch = async (url) => { const b = readFileSync(new URL('../public' + url, import.meta.url)); loaded.add(url); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { buildScene } = await import('../public/scene3d/jingshansong-scene.js');
const scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: false }), w = buildJingshansong();
const AIR = ['sky', 'contact', 'mist', 'water']; // 天、雾、水、贴地的暗影不是实物
const monk = (o) => !!o && (o.name === 'bhikkhus' || monk(o.parent)); // 走动的比丘（jingshansong-monks.test.js 另外查）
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
  for (const o of solid) if (!['land'].includes(o.name)) triangles(o, (...vs) => { for (const v of vs) for (const b of found) if (v.x >= b.x0 - .05 && v.x <= b.x1 + .05 && v.z >= b.z0 - .05 && v.z <= b.z1 + .05) { const h = v.y - elevation(v.x, v.z); if (h > .3 && h < 4) b.box.expandByPoint(q.set(v.x, v.z)); } });
  for (const { key, x0, x1, z0, z1, box } of found) { assert.ok(!box.isEmpty(), key); const s = box.getSize(new T.Vector2()); assert.ok(Math.max(s.x / (x1 - x0), s.y / (z1 - z0)) >= .55, `${key} 画得太小 ${s.x.toFixed(1)}×${s.y.toFixed(1)}`); }
});

test('能走的地方，膝盖到头顶之间没有东西挡着', () => {
  const bad = new Map(), p = new T.Vector3(), near = [[.06, .06], [-.06, .06], [.06, -.06], [-.06, -.06]];
  for (const o of solid) if (o.name !== 'ferns') triangles(o, (a, b, c) => { // 伸到路边的蕨叶是软的，不算
    const n = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .25));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      p.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n);
      const h = p.y - elevation(p.x, p.z); if (h < .5 || h > 1.95 || !walkable(p.x, p.z, w) || near.some(([x, z]) => !walkable(p.x + x, p.z + z, w))) continue; // 贴着边 6 厘米以内不算
      if (!bad.has(o.name)) bad.set(o.name, [p.x, h, p.z].map((v) => v.toFixed(2)).join(','));
    }
  });
  assert.deepEqual([...bad], []);
});

test('脚下的地面和 elevation 差不到 20 厘米，没有破洞', () => {
  const cell = new Map(), key = (x, z) => Math.floor(x / 2) + ',' + Math.floor(z / 2); // 朝下量：先照格子分好三角形
  for (const o of solid) triangles(o, (a, b, c) => { const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z); if (x1 < -64 || x0 > 50 || z1 < -48 || z0 > 68) return; const t = [a.clone(), b.clone(), c.clone()]; for (let i = Math.floor(Math.max(-64, x0) / 2); i <= Math.floor(Math.min(50, x1) / 2); i++) for (let j = Math.floor(Math.max(-48, z0) / 2); j <= Math.floor(Math.min(68, z1) / 2); j++) { const k = i + ',' + j; (cell.get(k) || cell.set(k, []).get(k)).push(t); } });
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0)), hit = new T.Vector3();
  const wrong = [];
  for (let x = -62.3; x < 48; x += .47) for (let z = -47.41; z < 66; z += .83) {
    if (!walkable(x, z, w)) continue; const y = elevation(x, z); ray.origin.set(x, y + .5, z); let top = -1e9; for (const t of cell.get(key(x, z)) || []) if (ray.intersectTriangle(...t, false, hit)) top = Math.max(top, hit.y);
    if (Math.abs(top - y) > .2) wrong.push(`${x.toFixed(2)},${z.toFixed(2)} 地面 ${top.toFixed(2)}，应该 ${y.toFixed(2)}`);
  }
  assert.deepEqual(wrong, []);
});

test('僧堂的尺寸照图：单高 1 尺 6 寸、深 7 尺；窗上沿、柱高；殿、楼的高', () => {
  const box = (n) => new T.Box3().setFromObject(solid.find((o) => o.name === n), true), wood = solid.find((o) => o.name === 'sengtang-mats').geometry.attributes.position; let mat = 0; for (let i = 0; i < wood.count; i++) { const x = wood.getX(i), y = wood.getY(i) - SENG.y; if (Math.abs(x - SAINT.x) > 3 && x < SENG.rows[3]) mat = Math.max(mat, y); }
  assert.ok(Math.abs(mat - DAN.h) < .05, String(mat)); assert.ok(box('middle-roof').max.y - HALL.y > 12 && box('middle-roof').max.y - HALL.y < 20, String(box('middle-roof').max.y)); assert.ok(box('north-roof').max.y > 17); assert.ok(box('sengtang-roof').max.y - SENG.y > 8);
});

test('跑得动：全部都算进去（连镜头外的），绘制次数、三角面、下载都在上限以内；离开时放干净', async () => {
  let raw = 0, zip = 0; for (const f of loaded) { const u = new URL('../public' + f, import.meta.url); raw += statSync(u).size; zip += gzipSync(readFileSync(u)).length; } assert.ok(zip < 1e6);
  for (const [lowPower, most] of [[false, 300000], [true, 200000]]) {
    const scene = new T.Scene(), b = await buildScene({ scene, renderer: null, lowPower }); let draws = 0, tris = 0;
    b.root.traverse((o) => { if (!o.isMesh && !o.isPoints || monk(o)) return; draws++; if (o.isMesh) tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1); });
    console.log(`${lowPower ? '手机' : '一般'}：${draws} 次、${tris} 面；模型 ${loaded.size} 个 ${(raw / 1024).toFixed(0)} KB，压缩后 ${(zip / 1024).toFixed(0)} KB`);
    assert.ok(draws <= 60); assert.ok(tris <= most, String(tris));
    for (const [x, z] of [[0, 62], [0, 20], [-32, -12], [-45, -12]]) b.update(1000, new T.Vector3(x, 2 + elevation(x, z), z));
    const all = new Set(), freed = new Set(); b.root.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { all.add(r); r.addEventListener('dispose', () => freed.add(r)); } });
    b.dispose(); assert.equal(scene.children.length, 0); assert.equal(freed.size, all.size);
  }
});
