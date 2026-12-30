// 化乐天的画面：和共享地图对得上，倒影和地上的一样，自己变化出来的会长、会化、会让开；一般 30 万面、手机 20 万面以内。
// 整个场景真的建一遍（不用浏览器、不用显卡），直接量三角形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { buildNirmanarati, HALL, HALL_POSTS, VAULT, VAULT_POSTS, TOWER, CLOUD, GROVES, TREES, FAR_FROM } from '../shared/nirmanarati.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
const { armLength } = await import('../public/scene3d/geom.js');
globalThis.fetch = async () => { throw new Error('化乐天没有要下载的模型'); };
const { buildScene } = await import('../public/scene3d/nirmanarati-scene.js'), { createBloom, KINDS, HIGH } = await import('../public/scene3d/nirmanarati-bloom.js');
const scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: false }), w = buildNirmanarati();
const FREE = /^(sky|ground|glows|rain|shade|far-palaces|sprout-.*|.*-under)$/, solid = []; built.root.updateMatrixWorld(true); built.root.traverse((o) => { if (o.isMesh && !FREE.test(o.name)) solid.push(o); });
const clear = (x, z) => [[.15, .15], [-.15, .15], [.15, -.15], [-.15, -.15]].every(([a, b]) => walkable(x + a, z + b, w));
function triangles(o, each, top = 3) {
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3());
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); m.premultiply(o.matrixWorld); for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); if (Math.min(v[0].y, v[1].y, v[2].y) < top) each(...v); } }
}
const far = (z = 0) => new T.Vector3(0, 1.3, z);

test('能走的地方，膝盖到头顶之间没有东西挡着', () => {
  const bad = new Map(), p = new T.Vector3();
  for (const o of solid) triangles(o, (a, b, c) => {
    const big = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)), n = Math.min(80, Math.ceil(big / .3));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { p.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n); if (p.y > .5 && p.y < 1.95 && walkable(p.x, p.z, w) && clear(p.x, p.z) && !bad.has(o.name)) bad.set(o.name, [p.x, p.y, p.z].map((v) => v.toFixed(2)).join()); }
  });
  assert.deepEqual([...bad], []);
});

test('共享地图里挡路的每一样，画面上同一个地方都有东西；高物（flySolid）包住了建筑', () => {
  const hit = new Set(), blocks = Object.entries(w.blocks).map(([k, poly]) => { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); return [k, Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; }), bad = new Map();
  for (const o of solid) triangles(o, (...vs) => { for (const v of vs) { for (const [k, x0, x1, z0, z1] of blocks) if (!hit.has(k) && v.x > x0 && v.x < x1 && v.z > z0 && v.z < z1 && v.y < 2) hit.add(k);
    if (o.name !== 'trees' && v.y > 14 && v.y < 40 && !bad.has(o.name) && !w.flySolid.some((s) => Math.hypot(v.x - s.x, v.z - s.z) < s.r + 1 && v.y > (s.low ?? 0) - 1.8 && v.y < s.high)) bad.set(o.name, [v.x, v.y, v.z].map((q) => q.toFixed(1)).join()); } }, 40);
  assert.deepEqual(blocks.map((b) => b[0]).filter((k) => !hit.has(k)), []); assert.deepEqual([...bad], []);
});

test('宝地像镜子：地上有的，倒影里都有一份，位置一样；画的顺序是地上、倒影、天、宝地', () => {
  const at = (n) => built.root.getObjectByName(n), P = new T.Vector3();
  for (const n of ['hall', 'vault', 'tower', 'cloud', 'trees', 'great-lotus', 'far-palaces']) { const a = at(n), b = at(n + '-under'); assert.ok(b, n); assert.ok(a.getWorldPosition(P).distanceTo(b.getWorldPosition(new T.Vector3())) < .01); assert.equal(b.renderOrder, 2); assert.match(b.material.name, /under/); if (a.isInstancedMesh) assert.equal(a.instanceMatrix, b.instanceMatrix); }
  assert.ok(at('sky').renderOrder > 2 && at('ground').renderOrder > at('sky').renderOrder); assert.equal(at('ground').material.depthWrite, false);
  const hall = new T.Box3().setFromObject(at('hall')); assert.ok(hall.max.y > 80 && hall.min.y > -.1);
  assert.ok(new T.Box3().setFromObject(at('tower')).min.y > 16 && new T.Box3().setFromObject(at('cloud')).min.y > 30, '论「住依空宮殿」：两座浮在空中');
  const m = new T.Matrix4(); for (let i = 0; i < at('far-palaces').count; i++) { at('far-palaces').getMatrixAt(i, m); assert.ok(Math.hypot(m.elements[12], m.elements[14]) > FAR_FROM); }
});

test('人的倒影：在场几个人就是几个，各在自己正下方，姿势一样；不多画一个影子；人走了、看不到大家时都没有', () => {
  // 照 monk-vat.js 的样子：一整批实例，直接放在 realm.js 的 crowd 里
  const g = new T.BoxGeometry(.4, 1.3, .4), crowd = new T.Group(), who = new T.InstancedMesh(g, new T.MeshLambertMaterial(), 64), at = (i, x, z) => { who.setMatrixAt(i, new T.Matrix4().makeTranslation(x, .65, z)); g.attributes.aAnim.setXYZ(i, 5, 30, i); };
  for (const k of ['aAnim', 'aFade']) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(192).fill(1), 3)); who.count = 2; at(0, 20, 90); at(1, 0, 100); crowd.add(who); scene.add(crowd);
  const see = (y = 1.3) => { built.update(5000, new T.Vector3(0, y, 100)); scene.updateMatrixWorld(true); scene.onBeforeRender(); return built.root.children.filter((o) => o.name === 'shade' && o.visible); };
  const [s, ...more] = see(), m = new T.Matrix4(), n = new T.Matrix4(); assert.equal(more.length, 0, '一次画完'); assert.equal(s.count, 2);
  for (let i = 0; i < 2; i++) { s.getMatrixAt(i, m); m.premultiply(s.matrixWorld); who.getMatrixAt(i, n); assert.ok(m.elements[13] < 0 && m.elements[5] < 0); assert.deepEqual([m.elements[12], m.elements[14]], [n.elements[12], n.elements[14]]); assert.equal(s.geometry.attributes.aAnim.getZ(i), i); }
  assert.equal(see(20)[0].count, 2); who.count = 60; assert.equal(see()[0].count, 60); who.count = 1; assert.equal(see()[0].count, 1); who.count = 0; assert.equal(see().length, 0); who.count = 2; crowd.visible = false; assert.equal(see().length, 0); crowd.removeFromParent(); assert.equal(see().length, 0);
});

test('镜头停在树干、柱子前面，不钻进去、不让它挡住人；自己长出来的树也算，化去就不算', () => {
  const eye = (x, z) => new T.Vector3(x, 2.1, z), n = built.solids.length;
  for (const [x, z] of [...TREES, ...HALL_POSTS]) for (let k = 0; k < 8; k++) { const yaw = k * Math.PI / 4, f = eye(x - Math.sin(yaw) * 4, z - Math.cos(yaw) * 4); assert.ok(armLength(f, yaw, .1, 9, built.solids, .15) < 3.4); }
  const t = built.bloom.lists.tree[0]; let now = 1e7; for (let i = 0; i < 120; i++) built.update(now += 100, new T.Vector3(t.x + 5, 1.3, t.z)); assert.ok(built.solids.length > n && built.solids.some((b) => Math.abs((b.x0 + b.x1) / 2 - t.x) < .01));
  for (let i = 0; i < 200; i++) built.update(now += 100, new T.Vector3(0, 60, 0)); assert.equal(built.solids.length, TREES.length + HALL_POSTS.length + VAULT_POSTS.length + 4);
});

test('「自化」：走近长出来，走开化去，飞高了不长；长的地方不压在宫殿、树、落脚处上；同一个地方每次都一样', () => {
  const b = createBloom(), c = createBloom(), all = Object.entries(b.lists); assert.deepEqual(all.map(([k, l]) => [k, l.length, l[0].x]), Object.entries(c.lists).map(([k, l]) => [k, l.length, l[0].x])); assert.ok(b.lists.flower.length > 400 && b.lists.tree.length > 50 && b.lists.house.length > 12);
  for (const [k, l] of all) for (const a of l) { assert.ok(walkable(a.x, a.z, w), k); assert.ok(Math.hypot(a.x - HALL.x, a.z - HALL.z) > HALL.r + 3); assert.ok(Math.hypot(a.x, a.z - 178) > 11); if (k !== 'flower') assert.ok(TREES.every(([x, z]) => Math.hypot(a.x - x, a.z - z) > 7)); }
  const go = (s, at) => { for (let i = 0; i < s * 20; i++) b.step(.05, at); }, here = { x: 20, y: 0, z: 70 }, count = () => Object.fromEntries(Object.keys(KINDS).map((k) => [k, b.showing(k, here).length]));
  assert.deepEqual(count(), { flower: 0, tree: 0, house: 0 }); go(1, here); const young = b.showing('flower', here); assert.ok(young.length && young.every((v) => v.g < 1)); go(12, here); const full = count(); assert.ok(full.flower > 30 && full.tree >= 2, JSON.stringify(full)); assert.ok(b.showing('flower', here).every((v) => v.g === 1));
  go(3, { x: -150, y: 0, z: -40 }); assert.ok(b.lists.flower.some((a) => a.g > 0 && a.g < 1 && Math.hypot(a.x - 20, a.z - 70) < 25), '慢慢化去，不是一下没有'); go(12, { x: 20, y: HIGH + 1, z: 70 }); assert.deepEqual(count(), { flower: 0, tree: 0, house: 0 });
});

test('跑得动：站在各处（都长满了），一般 30 万面、手机 20 万面、绘制 60 次以内，不下载模型；离开时放干净', async () => {
  for (const [lowPower, most] of [[false, 300000], [true, 200000]]) {
    const scene = new T.Scene(), t = performance.now(), b = await buildScene({ scene, renderer: null, lowPower }), ms = performance.now() - t, seen = [];
    let now = 0; for (const [x, z] of [[0, 178], [-6, 60], [HALL.x + 14, HALL.z], [HALL.x + 40, HALL.z + 30], [VAULT.x, VAULT.z], [TOWER.x, TOWER.z], [CLOUD.x, CLOUD.z], [GROVES[2].x, GROVES[2].z]]) {
      for (let i = 0; i < 120; i++) b.update(now += 100, new T.Vector3(x, 1.3, z)); let draws = 0, tris = 0;
      b.root.traverse((o) => { if (!o.isMesh || !o.visible) return; draws++; const g = o.geometry; tris += (g.index?.count ?? g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1); });
      assert.ok(draws <= 60, String(draws)); assert.ok(tris <= most, `${x},${z}：${tris}`); seen.push(`${Math.round(tris)}（${draws} 次）`);
    }
    console.log(`${lowPower ? '手机' : '一般'}：各处 ${seen.join('、')} 面，建场景 ${Math.round(ms)} 毫秒`);
    const all = new Set(), freed = new Set(); b.root.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { all.add(r); r.addEventListener('dispose', () => freed.add(r)); } });
    b.dispose(); assert.equal(scene.children.length, 0); assert.equal(freed.size, all.size);
  }
});
