// 夜摩天的画面：和共享地图对得上，能走的地方没有东西挡着，地面和 elevation 一样高，手机跑得动。
// 整个场景真的建一遍（不用浏览器、不用显卡），直接量三角形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { buildYama, elevation, LANDS, POOL, HORN, PEAK, STUPA } from '../shared/yama.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
globalThis.fetch = async () => { throw new Error('夜摩天没有要下载的模型'); };
const { buildScene, PEAKS } = await import('../public/scene3d/yama-scene.js');
const { outside, SEVEN, HILLS } = await import('../public/scene3d/yama-forms.js');
const scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: false }), w = buildYama();
const AIRY = ['sky', 'mist', 'halo', 'petals', 'birds'], solid = [], named = (n) => solid.filter((o) => o.name === n);
built.root.updateMatrixWorld(true); built.root.traverse((o) => { if (o.isMesh && !AIRY.includes(o.name)) solid.push(o); });

const clear = (x, z) => [[.1, .1], [-.1, .1], [.1, -.1], [-.1, -.1]].every(([a, b]) => walkable(x + a, z + b, w)); // 贴着边 10 厘米以内不算
function triangles(o, each) {
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3());
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
    if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); m.premultiply(o.matrixWorld);
    for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); each(...v); }
  }
}

test('共享地图里挡路的每一样，画面上同一个地方都有东西', () => {
  for (const [key, poly] of Object.entries(w.blocks)) {
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), water = /^po(nd|ol)/.test(key);
    const list = water ? named('waters') : key.startsWith('tree') ? solid.filter((o) => /^tree-trunk-(?!far)/.test(o.name)) : key.startsWith('gate') ? named('gates') : key.startsWith('mast') ? named('masts') : key.startsWith('stand') ? named('stands') : named('stupa'); assert.ok(list.length, key);
    const box = new T.Box2(), q = new T.Vector2();
    for (const o of list) triangles(o, (...vs) => { for (const v of vs) if (v.x > x0 - .3 && v.x < x1 + .3 && v.z > z0 - .3 && v.z < z1 + .3) { const h = v.y - elevation(v.x, v.z); if (water ? h < -.4 : h > .4 && h < 2) box.expandByPoint(q.set(v.x, v.z)); } });
    assert.ok(!box.isEmpty(), key); const s = box.getSize(q); assert.ok(s.x >= .6 * (x1 - x0) && s.y >= .6 * (z1 - z0), `${key} 画得太小 ${s.x.toFixed(1)}×${s.y.toFixed(1)}`);
  }
});

test('能走的地方，膝盖到头顶之间没有东西挡着（云、树、山、塔、柱子都算）', () => {
  const bad = new Map(), p = new T.Vector3();
  for (const o of solid) triangles(o, (a, b, c) => {
    if (Math.min(a.y, b.y, c.y) > elevation(0, Math.min(a.z, b.z, c.z)) + 1.95 || Math.max(a.y, b.y, c.y) < elevation(0, Math.max(a.z, b.z, c.z)) + .5) return;
    const n = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .25));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      p.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n);
      const h = p.y - elevation(p.x, p.z); if (h < .5 || h > 1.95 || !walkable(p.x, p.z, w)) continue;
      if (!clear(p.x, p.z)) continue;
      if (!bad.has(o.name)) bad.set(o.name, [p.x, h, p.z].map((v) => v.toFixed(2)).join());
    }
  });
  assert.deepEqual([...bad], []);
});

test('地面没有破洞，和 elevation 差不到 8 厘米', () => {
  const ray = new T.Raycaster(), floor = [...named('ground')], tops = [...floor, ...named('stupa')];
  for (let x = -98; x < 91; x += 3.7) for (let z = -212; z < 183; z += 3.7) if (walkable(x, z, w) && clear(x, z)) {
    const y = elevation(x, z); ray.set(new T.Vector3(x, y + 1.5, z), new T.Vector3(0, -1, 0)); const hit = ray.intersectObjects(tops, false)[0];
    assert.ok(hit && Math.abs(hit.point.y - y) < .08, `${x.toFixed(1)},${z.toFixed(1)} ${hit?.point.y} ${y}`);
  }
});

test('照经文：角峰和山峰一样高、都立在爱见池里；七重枸栏七宝；七宝峰只在云处游行地；主峰的山腰有栏道、楼阁', () => {
  const top = (n) => new T.Box3().setFromObject(named(n)[0], true).max.y - LANDS.peak.y;
  assert.ok(Math.abs(top('peak') - PEAK.height) < .5); assert.ok(Math.abs(top('horn') - HORN.height) < 1.5);
  assert.equal(new Set(SEVEN).size, 7);
  for (const [x, z, r] of PEAKS) { assert.ok(outside(x, z) > r * .5, `${x},${z} ${outside(x, z)}`); assert.ok(z > POOL.z + POOL.r); }
  const g = new T.Box3().setFromObject(named('gallery')[0], true); assert.ok(g.min.y > LANDS.peak.y && g.max.y < LANDS.peak.y + PEAK.height && g.max.x < HORN.x - HORN.r + 1, `${g.max.x}`); // 栏道不碰角峰
  for (const h of HILLS) assert.ok(new T.Box3().setFromObject(named('hill-' + h.key)[0], true).max.y - LANDS.stupa.y > STUPA.height * 2.5); // 山比塔高得多
  assert.ok(new T.Box3().setFromObject(named('stupa')[0], true).max.y - LANDS.stupa.y > STUPA.height - .6);
});

test('跑得动：连镜头外的都算进去，绘制次数和三角面都在上限以内；离开时放干净', async () => {
  for (const [lowPower, most] of [[false, 320000], [true, 200000]]) {
    const scene = new T.Scene(), b = await buildScene({ scene, renderer: null, lowPower }); let draws = 0, tris = 0, at = '';
    const measure = (x, z) => { b.update(0, new T.Vector3(x, 2, z)); let d = 0, n = 0; b.root.traverse((o) => { if (!o.isMesh || !o.visible) return; d++; const g = o.geometry; n += (g.index?.count ?? g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1); }); draws = Math.max(draws, d); if (n > tris) { tris = n; at = `${x},${z}`; } };
    for (let x = -90; x <= 90; x += 15) for (let z = -205; z <= 175; z += 15) if (walkable(x, z, w)) measure(x, z);
    console.log(`${lowPower ? '手机' : '一般'}：最多 ${draws} 次、${Math.round(tris)} 面（站在 ${at}，连镜头外的都算），没有模型下载`);
    assert.ok(draws <= 70); assert.ok(tris <= most, String(tris));
    b.update(1000, new T.Vector3(0, 2, 167)); b.update(1000);
    const all = new Set(), freed = new Set(); b.root.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { all.add(r); r.addEventListener('dispose', () => freed.add(r)); } });
    b.dispose(); assert.equal(scene.children.length, 0); assert.equal(freed.size, all.size);
  }
});

test('塔里的壁画：说明只在走进塔里时浮出（飞在上面不算），「天」那一幅前面另说空座；两档图都在，手机的小', async () => {
  const { noteAt, createNote, FILES, SHOW_MS } = await import('../public/scene3d/yama-mural.js'), { statSync } = await import('node:fs'), y = LANDS.stupa.y + 1, at = (x, z, h = y) => ({ x: STUPA.x + x, y: h, z: STUPA.z + z });
  assert.equal(noteAt(at(0, 9)), null); assert.equal(noteAt(at(0, 0, y + 22)), null); assert.equal(noteAt(at(0, 0)), 'wall'); assert.equal(noteAt(at(-4, 2)), 'wall'); assert.equal(noteAt(at(4, 2)), 'heaven');
  const node = () => ({ style: {}, children: [], on: false, classList: { add() { this.at.on = true; }, remove() { this.at.on = false; } }, setAttribute() {}, append(...n) { this.children.push(...n); }, remove() { this.gone = true; }, get offsetWidth() { return 0; } });
  const made = [], doc = { documentElement: { lang: 'zh-Hans' }, head: node(), body: node(), createElement: () => { const n = node(); n.classList.at = n; made.push(n); return n; } }, note = createNote(doc);
  note.update(0, at(0, 9)); assert.equal(made.length, 0); note.update(1000, at(0, 0)); const box = doc.body.children[0]; assert.ok(box.on); assert.match(box.children[0].textContent, /如镜相似/); assert.match(box.children[1].textContent, /正法念处经.*卷四十七/);
  note.update(2000, at(4, 2)); assert.match(box.children[0].textContent, /如镜相似/); note.update(5000, at(4, 2)); assert.match(box.children[0].textContent, /释迦牟尼佛.*空座/); note.update(5001 + SHOW_MS, at(4, 2)); assert.ok(!box.on);
  note.update(30000, at(0, 0)); assert.ok(!box.on); note.dispose(); assert.ok(box.gone);
  const kb = (f) => statSync(new URL('../public/' + f, import.meta.url)).size / 1024; assert.ok(kb(FILES.full) < 720 && kb(FILES.half) < 280);
});
