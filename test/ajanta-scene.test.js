// 阿旃陀的画面：和共享地图对得上，能走的地方没有东西挡着，地面和 elevation 一样高，跑得动。
// 整个场景真的建一遍（不用浏览器、不用显卡），直接量三角形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { buildAjanta, elevation, at, inner, C16, C17, C19, TERRACE } from '../shared/ajanta.js';
import { walkable } from '../shared/room.js';
import { paintClock } from './_paint-clock.js';

const T = await import('../public/vendor/three.module.min.js');
const loaded = new Set();
globalThis.fetch = async (url) => { const b = readFileSync(new URL('../public' + url, import.meta.url)); loaded.add(url); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { buildScene } = await import('../public/scene3d/ajanta-scene.js');
const scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: false }), w = buildAjanta();
const WATER = ['sky', 'river', 'falls', 'mist', 'shafts', 'flames', 'contact']; // 天、水、水汽、光柱、灯火不是实物
const monk = (o) => !!o && (o.name === 'bhikkhus' || monk(o.parent)); // 走动的比丘（ajanta-monks.test.js 另外查）
const solid = []; built.root.traverse((o) => { if (o.isMesh && !monk(o) && !WATER.includes(o.name)) solid.push(o); });

function triangles(o, each) { // 每个三角形的世界坐标
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3());
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
    if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); m.premultiply(o.matrixWorld);
    for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); each(...v); }
  }
}

test('共享地图里挡路的每一样，画面上同一个地方都有东西', () => {
  const found = Object.entries(w.blocks).map(([key, poly]) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); return { key, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), box: new T.Box2() }; }), q = new T.Vector2();
  for (const o of solid) if (o.name !== 'land' && !o.name.includes('leaf')) triangles(o, (...vs) => { for (const v of vs) for (const b of found) if (v.x >= b.x0 - .05 && v.x <= b.x1 + .05 && v.z >= b.z0 - .05 && v.z <= b.z1 + .05) { const h = v.y - elevation(v.x, v.z); if (h > .3 && h < 4) b.box.expandByPoint(q.set(v.x, v.z)); } });
  for (const { key, x0, x1, z0, z1, box } of found) { assert.ok(!box.isEmpty(), key); const s = box.getSize(new T.Vector2()); assert.ok(Math.max(s.x / (x1 - x0), s.y / (z1 - z0)) >= .55, `${key} 画得太小 ${s.x.toFixed(1)}×${s.y.toFixed(1)}`); }
});

test('能走的地方，膝盖到头顶之间没有东西挡着', () => {
  const low = (x, z) => [C16, C17].some((c) => Math.abs(x - c.x) > c.half - .1 && Math.abs(x - c.x) < c.half + 3.5 && z < c.z - inner(c)), bad = new Map(), p = new T.Vector3(), near = [[.06, .06], [-.06, .06], [.06, -.06], [-.06, -.06]];
  for (const o of solid) triangles(o, (a, b, c) => { if (Math.min(a.y, b.y, c.y) > TERRACE + 2 || Math.min(a.x, b.x, c.x) > 93 || Math.max(a.x, b.x, c.x) < -75 || /grass|fern|hill|vines/.test(o.name)) return;
    const n = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .25));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      p.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n);
      const h = p.y - elevation(p.x, p.z); if (h < .5 || h > (low(p.x, p.z) ? 1.7 : 1.95) || // 小室的门只有一米八高
         !walkable(p.x, p.z, w) || near.some(([x, z]) => !walkable(p.x + x, p.z + z, w))) continue; // 贴着边 6 厘米以内不算
      if (!bad.has(o.name)) bad.set(o.name, [p.x, h, p.z].map((v) => v.toFixed(2)).join(','));
    }
  });
  assert.deepEqual([...bad], []);
});

test('脚下的地面和 elevation 差不到 12 厘米，没有破洞', () => {
  const bad = [], cell = new Map(), key = (x, z) => Math.floor(x / 2) + ',' + Math.floor(z / 2); // 朝下量：先照格子分好三角形
  for (const o of solid) triangles(o, (a, b, c) => { const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z); if (x1 < -76 || x0 > 94 || z1 < -62 || z0 > 62) return; const t = [a.clone(), b.clone(), c.clone()]; for (let i = Math.floor(Math.max(-76, x0) / 2); i <= Math.floor(Math.min(94, x1) / 2); i++) for (let j = Math.floor(Math.max(-62, z0) / 2); j <= Math.floor(Math.min(62, z1) / 2); j++) { const k = i + ',' + j; (cell.get(k) || cell.set(k, []).get(k)).push(t); } });
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0)), hit = new T.Vector3();
  for (let x = -75; x < 93; x += .57) for (let z = -58; z < 55; z += .43) {
    if (!walkable(x, z, w)) continue; const y = elevation(x, z); let top = -1e9; for (const d of [0, .025]) { ray.origin.set(x, y + .5, z + d); for (const t of cell.get(key(x, z + d)) || []) if (ray.intersectTriangle(...t, false, hit)) top = Math.max(top, hit.y); } // 板和板之间有一厘米的缝
    if (!(top > y - .12 && top < y + .5)) bad.push(`${x.toFixed(2)},${z.toFixed(2)} 地面 ${top.toFixed(2)}，应该 ${y.toFixed(2)}`);
  }
  assert.deepEqual(bad, []);
});

test('壁画一点一点画：每一格只占几毫秒，画完才淡入；进窟眼睛慢慢适应，出来又回去', async () => {
  const r = { shadowMap: {}, toneMappingExposure: 1 }, scene = new T.Scene(), b = await buildScene({ scene, renderer: r, lowPower: true }), v3 = (x, y, z) => new T.Vector3(x, y, z); const [hx, hz] = at(C17, 0, 12), hall = [hx, TERRACE, hz]; let t = 0, n = 0;
  const c = paintClock(), took = []; try { while (!b.painted && n++ < 20000) { const a = c.ms; b.update(t += 16, v3(85, 1, 9)); took.push(c.ms - a); } } finally { c.stop(); } took.sort((p, q) => q - p); assert.ok(b.painted);
  assert.ok(took[0] < 60, `最多的一格 ${took[0].toFixed(1)}`); assert.ok(took.filter((v) => v > 20).length < 8, took.slice(0, 12).map((v) => v.toFixed(1)).join()); assert.ok(c.ms > 500, `画的都数到了：${c.ms.toFixed(0)}`); // 照份量算的毫秒，见 _paint-clock.js
  const out = r.toneMappingExposure;
  b.update(t += 16, v3(...hall)); assert.ok(r.toneMappingExposure < out + .1, '一进去还是暗的'); for (let i = 0; i < 400; i++) b.update(t += 16, v3(...hall)); assert.ok(r.toneMappingExposure > out * 2); b.dispose(); assert.equal(r.toneMappingExposure, 1);
});

test('跑得动：全部都算进去（连镜头外的），绘制次数、三角面都在上限以内；不用下载模型；离开时放干净', async () => {
  assert.equal(loaded.size, 0);
  for (const [lowPower, most] of [[false, 320000], [true, 200000]]) {
    const scene = new T.Scene(), b = await buildScene({ scene, renderer: null, lowPower }); let draws = 0, tris = 0;
    b.root.traverse((o) => { if (!o.isMesh && !o.isPoints || monk(o)) return; draws++; if (o.isMesh) tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1); });
    console.log(`${lowPower ? '手机' : '一般'}：${draws} 次、${tris} 面`);
    assert.ok(draws <= 70); assert.ok(tris <= most, String(tris));
    for (const [x, z] of [[85, 9], [0, -26], at(C17, 0, 10), at(C19, 0, 5)]) b.update(1000, new T.Vector3(x, 2 + elevation(x, z), z));
    const all = new Set(), freed = new Set(); b.root.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { all.add(r); r.addEventListener('dispose', () => freed.add(r)); } });
    b.dispose(); assert.equal(scene.children.length, 0); assert.equal(freed.size, all.size);
  }
});

test('镜头挡得住：窟里站着往四面八方退 6 米，碰不到墙的地方都还在窟里；路上的人不会被当成在石头里', () => {
  const { solids } = built, inBox = (x, y, z) => solids.some((b) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1), bad = [];
  for (let x = -75; x < 92; x += .7) for (let z = -58; z < 45; z += .7) if (walkable(x, z, w)) { const y = elevation(x, z) + 1.45; if (inBox(x, y, z)) bad.push([x, z].map((v) => v.toFixed(1)).join()); }
  assert.deepEqual(bad, []);
  const out = []; for (const [c, u, d] of [[C17, 0, 13], [C17, -7.5, 8], [C17, 0, 26], [C16, 7, 20], [C16, 0, 27], [C19, 0, 3], [C19, 2.9, 11]]) { const [x, z] = at(c, u, d), y = TERRACE + 1.45; // 窟的四周和顶都要有
    for (let a = 0; a < 6.28; a += .2) for (const t of [0, .35, .7]) { let r = 0; for (; r < 30; r += .05) if (inBox(x + Math.cos(a) * Math.cos(t) * r, y + Math.sin(t) * r, z + Math.sin(a) * Math.cos(t) * r)) break; const ex = x + Math.cos(a) * Math.cos(t) * r, ez = z + Math.sin(a) * Math.cos(t) * r; if (r >= 30 && !(c.turn ? ex > C19.x : ez > c.z)) out.push(`${c.key} ${u},${d} ${a.toFixed(1)} ${t}`); } }
  assert.deepEqual(out, []);
});

test('只有真的挡在镜头和人之间的柱才淡，整根一起淡；平常的材质里没有 discard', async () => {
  const s = new T.Scene(), b = await buildScene({ scene: s, renderer: null, lowPower: false }), get = (n) => b.root.getObjectByName(n), cam = new T.PerspectiveCamera(), base = Object.fromEntries(['nave', 'hall', 'porch', 'gate'].map((k) => [k, get('pillar-' + k).count]));
  let ms = 1000; const look = (c, [ex, ez], [px, pz], h = 1.7) => { const [x, z] = at(c, ex, ez), [u, v] = at(c, px, pz); cam.position.set(x, TERRACE + h, z); cam.updateMatrixWorld(); b.update(ms, new T.Vector3(u, TERRACE + 1.2, v)); for (let i = 0; i < 30; i++) { ms += 40; b.update(ms, new T.Vector3(u, TERRACE + 1.2, v)); s.onBeforeRender(null, s, cam); } };
  const real = performance.now, tick = { t: 0 }; performance.now = () => (tick.t += 40);
  try {
    look(C19, [0, 3], [0, 8]); for (const k in base) assert.equal(get(`pillar-${k}-cut`).count, 0, k); // 走在殿身正中：两边的柱都不淡
    look(C19, [0, 5], [3, 8.4]); { const n = get('pillar-nave-cut').count; assert.ok(n >= 1 && n <= 2, String(n)); assert.equal(get('pillar-nave').count, base.nave - n); const f = get('pillar-nave-cut').geometry.attributes.fade.array; assert.ok(f[0] > .7 && f[0] < 1); } // 从殿身斜看侧廊里的人
    look(C19, [0, 3], [0, 8]); assert.equal(get('pillar-nave').count, base.nave); assert.equal(get('pillar-nave-cut').visible, false); // 走开了又回来
  } finally { performance.now = real; }
  const cut = []; b.root.traverse((o) => { if (!o.isMesh || !o.material.isMeshStandardMaterial) return; const sh = { uniforms: {}, vertexShader: '#include <project_vertex>', fragmentShader: '#include <common>\nvoid main() {\n#include <map_fragment>\n}' }; o.material.onBeforeCompile(sh); if (sh.fragmentShader.includes('discard')) cut.push(o.name); });
  assert.ok(cut.length); assert.deepEqual(cut.filter((n) => !/-cut$|leaf/.test(n)), []); b.dispose(); assert.equal(s.onBeforeRender, T.Object3D.prototype.onBeforeRender);
});
