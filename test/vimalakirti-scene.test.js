// 维摩诘宅的画面：面数、绘制次数；能走的地方没有东西挡着；室外永远是小房；三万二千座一张不少；天女的花落在哪里
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { FIGURES, FLOOR, buildVimalakirti, elevation } from '../shared/vimalakirti.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
const { buildScene } = await import('../public/scene3d/vimalakirti-scene.js'), { TIME } = await import('../public/scene3d/vimalakirti-grow.js'), w = buildVimalakirti(), make = (lowPower) => buildScene({ scene: new T.Scene(), lowPower }), full = await make(false), phone = await make(true), here = { x: 3, y: 1, z: 0 };
const copies = (o) => (o.isInstancedMesh ? o.count : o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1), size = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const count = (b) => { let faces = 0, draws = 0; b.root.traverseVisible((o) => { if (!o.isMesh || !copies(o) || !o.geometry.attributes.position) return; draws++; faces += size(o.geometry) * copies(o); }); return { faces, draws }; };

test('没有人的时候：一般 ≤ 22 万面、手机 ≤ 15 万 5 千面（人和影子另占，合起来 ≤ 30 万、18 万）', () => {
  for (const [name, b, most] of [['一般', full, 2.2e5], ['手机', phone, 1.55e5]]) for (const [t, inside, where] of [[0, false, '室外'], [0, true, '小室'], [15, true, '飞座'], [60, true, '变大后']]) { b.show(t, { inside, focus: here }); const c = count(b); console.log(name, where, Math.round(c.faces), '面', c.draws, '次'); assert.ok(c.faces <= most && c.draws <= 20, `${name}${where}`); }
});
test('座一张不少：中间一档加远处的卡正好三万二千，近处用细的那几座在中间一档里跳过', () => {
  for (const b of [full, phone]) { b.show(60, { inside: true, focus: here }); const [near, mid, far] = ['throne', 'throne-mid', 'throne-far'].map((n) => b.root.getObjectByName(n)); assert.equal(copies(mid) + copies(far), 32000); assert.equal(mid.geometry.attributes.skip.array.reduce((a, v) => a + v, 0), near.count); }
});
test('能走的地方，膝盖到头顶之间没有东西挡着（变大以后）', () => {
  full.show(60, { inside: true, focus: here }); const bad = new Map(), m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3()), p = new T.Vector3(); full.root.updateMatrixWorld(true);
  for (const name of ['bed', 'west-wall', 'throne']) { const o = full.root.getObjectByName(name), a = o.geometry.attributes.position, ix = o.geometry.index;
    for (let k = 0; k < copies(o); k++) { if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); for (let i = 0; i < size(o.geometry) * 3; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(a, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); const N = Math.min(40, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) / .3)); for (let c = 0; c <= N; c++) for (let d = 0; d <= N - c; d++) { p.set(0, 0, 0).addScaledVector(v[0], c / N).addScaledVector(v[1], d / N).addScaledVector(v[2], (N - c - d) / N); const h = p.y - elevation(p.x, p.z); if (h > .5 && h < 1.95 && walkable(p.x, p.z, w) && !bad.has(name)) bad.set(name, p.toArray().map((q) => q.toFixed(2)).join()); } } } }
  assert.deepEqual([...bad], []);
});
test('走到床前变大，镜头出了门就还原；设了「减少动态效果」的直接到变大以后', async () => {
  const cam = (x) => ({ position: { x } }), far = (b) => b.root.getObjectByName('throne-far').visible, far_ = { x: 1, y: 1, z: 0 }; full.update(0, far_, cam(.5)); assert.ok(!far(full) && full.time === 0);
  full.update(1000, here, cam(1)); full.update(1000 + (TIME.last + 1) * 1000, here, cam(1)); assert.ok(far(full) && full.time > TIME.last); full.update(40000, { x: -4, y: 1, z: 0 }, cam(-9)); assert.ok(!far(full) && full.root.getObjectByName('shell').visible && full.time === 0);
  globalThis.matchMedia = () => ({ matches: true }); const calm = await make(true); delete globalThis.matchMedia; const seen = new Set(); for (let ms = 0; ms < 4000; ms += 16) { calm.update(ms, here, cam(1)); seen.add(calm.time > TIME.last ? '大' : calm.time === 0 ? '小' : '中间'); } assert.deepEqual([...seen], ['小', '大']);
});
test('花：到弟子的粘在衣上，到菩萨的都落到地上', async () => {
  const { rows } = await import('../public/scene3d/vimalakirti-petals.js'), stuck = FIGURES.disciples.map((p) => [p.x, FLOOR + 1, p.z, 0, 0, 1]), slide = FIGURES.bodhisattvas, r = rows(500, { stuck, slide }), kinds = [0, 0, 0];
  for (let i = 0; i < 500; i++) { const [x, y, z, k] = r.goal.slice(i * 4, i * 4 + 4); kinds[k]++; if (k === 2) assert.ok(FIGURES.disciples.some((p) => Math.hypot(p.x - x, p.z - z) < .05) && y > FLOOR + .5); if (k === 1) assert.ok(slide.some((p) => Math.hypot(p.x - x, p.z - z) < .01) && Math.abs(y - FLOOR) < 1e-5); } assert.deepEqual(kinds, [100, 200, 200]);
});
test('维摩诘的头：四个部分，下巴在 0，面数不过二万一千', async () => {
  const { readHead } = await import('../public/scene3d/vimalakirti-head.js'), b = readFileSync('public/models/figure-sage.bin'), h = readHead(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); assert.deepEqual(h.parts.map((p) => p.kind), ['skin', 'eye', 'cap', 'beard']); let faces = 0; for (const p of h.parts) { faces += p.index.length / 3; assert.ok(Math.max(...p.index) < p.position.length / 3 && p.position.every(Number.isFinite)); } assert.ok(faces < 21000);
});
