// 维摩诘宅的画面（白模）：面数、绘制次数；能走的地方没有东西挡着；室外永远是小房；天女在变大以后才现身；花在菩萨脚下、在弟子身上
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { FIGURES, FLOOR, buildVimalakirti, elevation } from '../shared/vimalakirti.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
globalThis.fetch = async (url) => { const b = readFileSync(new URL('../public' + url, import.meta.url)); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { buildScene } = await import('../public/scene3d/vimalakirti-scene.js'), w = buildVimalakirti(), make = async (lowPower) => { const scene = new T.Scene(); return buildScene({ scene, lowPower }); }, full = await make(false), phone = await make(true);
const count = (b) => { let faces = 0, draws = 0; b.root.traverseVisible((o) => { if (!o.isMesh || o.isInstancedMesh && !o.count) return; const g = o.geometry, n = Math.min(g.index ? g.index.count : g.attributes.position.count, g.drawRange.count); draws++; faces += n / 3 * (o.isInstancedMesh ? o.count : 1); }); return { faces, draws }; };

test('一般 ≤ 30 万面、手机 ≤ 18 万面，绘制 ≤ 71 次', () => {
  for (const [name, b, most] of [['一般', full, 3e5], ['手机', phone, 1.8e5]]) for (const [t, where] of [[0, '小室'], [30, '变大后']]) { b.show(t); const c = count(b); console.log(name, where, Math.round(c.faces), '面', c.draws, '次'); assert.ok(c.faces <= most && c.draws <= 71); }
});
test('能走的地方，膝盖到头顶之间没有东西挡着（变大以后；宅的外壳在室里不画）', () => {
  full.show(30); const bad = new Map(), m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3()), p = new T.Vector3(); full.root.updateMatrixWorld(true);
  full.root.traverse((o) => {
    if (!o.isMesh || ['petals', 'floor', 'throne-far', 'chamber'].includes(o.name) || o.name.startsWith('devi')) return; const a = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : a.count;
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { if (o.isInstancedMesh) { o.getMatrixAt(k, m); if (m.elements[12] > 66 || Math.abs(m.elements[14]) > 40) continue; } else m.identity(); for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(a, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); const N = Math.min(40, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) / .3)); for (let c = 0; c <= N; c++) for (let d = 0; d <= N - c; d++) { p.set(0, 0, 0).addScaledVector(v[0], c / N).addScaledVector(v[1], d / N).addScaledVector(v[2], (N - c - d) / N); const h = p.y - elevation(p.x, p.z); if (h > .5 && h < 1.95 && !(o.name === 'shell' && p.x > -.05) && walkable(p.x, p.z, w) && !bad.has(o.name)) bad.set(o.name, p.toArray().map((q) => q.toFixed(2)).join()); } } }
  });
  assert.deepEqual([...bad], []);
});
test('走到床前变大，镜头出了门就还原；天女后来才现身', () => {
  const cam = (x) => ({ position: { x } }), far = () => full.root.getObjectByName('throne-far').count, devi = full.root.getObjectByName('devi'); full.show(0);
  full.update(0, { x: 1, y: 1, z: 0 }, cam(.5)); assert.equal(far(), 0); full.update(1000, { x: 3, y: 1, z: 0 }, cam(1)); full.update(8000, { x: 3, y: 1, z: 0 }, cam(1)); assert.ok(far() > 0 && !devi.visible); full.update(17000, { x: 3, y: 1, z: 0 }, cam(1)); assert.ok(devi.visible);
  full.update(18000, { x: -4, y: 1, z: 0 }, cam(-9)); assert.equal(far(), 0); assert.ok(full.root.getObjectByName('shell').visible);
});
test('花：弟子身上的停着；菩萨身边的都落到地上', () => {
  full.show(60); const m = new T.Matrix4(), q = full.root.getObjectByName('petals'); let stuck = 0; for (let i = 0; i < q.count; i++) { q.getMatrixAt(i, m); const [x, y, z] = m.elements.slice(12, 15), near = (p) => Math.hypot(p.x - x, p.z - z) < .3; if (y > FLOOR + .1) { assert.ok(FIGURES.disciples.some(near)); stuck++; } } assert.ok(stuck > 200);
});
