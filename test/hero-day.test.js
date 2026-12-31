// 昼度树的高精度件（#783）：大小照长阿含，和场景里那棵的花云一团对一团；树下走得到的地方没有多出东西；面数、绘制次数、时间；换档圈得住原来那棵、圈不到别的。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './_browser-paths.js';
import { TREE } from '../shared/trayastrimsa.js';

const { DAY_HUES } = await import('../public/scene3d/tree-far.js');
const T = await import('../public/vendor/three.module.min.js'), S = '../public/scene3d/', C = await import(S + 'day-carve.js'), H = await import(S + 'day-hero.js'), { HUES, WAS } = await import(S + 'day-material.js'), plants = await import(S + 'traya-plants.js');
globalThis.fetch = async (full) => { const b = readFileSync(new URL('../public' + String(full).replace(/^.*\/public(?=\/)/, ''), import.meta.url)); return { ok: true, blob: async () => ({}), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; }; globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const read = (f) => readFileSync(new URL('../public/scene3d/' + f, import.meta.url), 'utf8'), old = plants.dayTree(2), bones = C.bones();
const MADE = [false, true].map((low) => { const t = performance.now(), m = C.carve(low, 32); m.ms = performance.now() - t; return m; }), HERO = MADE.map((made, i) => H.buildHero(T, !!i, { made }));
const each = (g, fn, M = null) => { const p = g.attributes.position, ix = g.index, v = [0, 1, 2].map(() => new T.Vector3()); for (let i = 0; i < (ix ? ix.count : p.count); i += 3) { v.forEach((q, j) => { q.fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j); if (M) q.applyMatrix4(M); }); fn(...v); } };
const solid = (group, fn) => { const M = new T.Matrix4(); for (const o of group.children) { if (o.name.endsWith('glow')) continue; if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); each(o.geometry, fn, M); } else each(o.geometry, fn); } };

test('骨架和场景里那棵同一串随机数：花云一团对一团，颜色也一样', () => {
  assert.equal(bones.clouds.length, old.clouds.length); bones.clouds.forEach((c, i) => c.forEach((v, k) => assert.ok(Math.abs(v - old.clouds[i][k]) < 1e-9, `第 ${i} 团`)));
  const scene = read('trayastrimsa-scene.js'); assert.ok(scene.includes('DAY_HUES[Math.floor(rnd() * 5)]')); assert.deepEqual(DAY_HUES, HUES); assert.equal(HUES.length, WAS.length); assert.ok(scene.includes('seedAt(51); const puffs = day[2].clouds')); // 花色照这一串抽
});
test('面数、绘制次数、时间', () => HERO.forEach((g, i) => {
  const n = g.children.reduce((s, o) => s + o.geometry.index.count / 3 * (o.isInstancedMesh ? o.count : 1), 0); assert.equal(n, MADE[i].stats.faces); assert.ok(n <= [80000, 20000][i] && n > [60000, 12000][i], `${n} 面`); assert.ok(g.children.length <= 6); assert.ok(MADE[i].ms < 3000, `${MADE[i].ms} 毫秒`);
  for (const o of g.children) for (const a of [...Object.values(o.geometry.attributes), o.instanceMatrix].filter(Boolean)) for (const v of a.array) if (!Number.isFinite(v)) assert.fail(o.name + ' 有坏数');
}));
test('高 30.2 米、四面各伸 15.1 米；树脚不出 2.2 米；枝和花离地 6 米以上', () => HERO.forEach((g) => {
  assert.equal(C.HEIGHT, plants.CROWN.height); assert.equal(C.REACH, plants.CROWN.reach); assert.equal(C.FOOT, TREE.r); let top = 0, reach = 0, foot = 0, under = 0;
  solid(g, (...v) => v.forEach((p) => { const r = Math.hypot(p.x, p.z); top = Math.max(top, p.y); reach = Math.max(reach, r); if (p.y < 6) foot = Math.max(foot, r); if (p.y < 1) under = Math.max(under, r); }));
  assert.ok(Math.abs(top - 30.2) < .8, `高 ${top}`); assert.ok(Math.abs(reach - 15.1) < .8, `伸 ${reach}`); assert.ok(foot <= TREE.r + .001, `6 米以下伸到 ${foot}`); assert.ok(under > 1.7, `根只有 ${under}`);
}));
test('叶、花、苞不剪不丢、不透明；光那一件只有薄薄一层', () => HERO[0].children.forEach((o) => { const k = o.name.split('-').at(-1); assert.equal(o.material.transparent, k === 'glow'); assert.equal(/discard/.test(o.material.fragmentShader), k === 'wood', k); if (k === 'glow') assert.equal(o.material.depthWrite, false); }));
test('轮廓和场景里那棵叠得上', () => {
  const Q = .5, mark = (run) => { const s = [new Set(), new Set()]; run((a, b, c) => { const n = Math.min(30, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / Q * 1.5)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const k = [i / n, j / n, 1 - (i + j) / n], q = ['x', 'y', 'z'].map((e) => a[e] * k[0] + b[e] * k[1] + c[e] * k[2]); if (q[1] > 0) [q[0], q[2]].forEach((u, e) => s[e].add(Math.floor(q[1] / Q) * 100 + Math.floor(u / Q) + 50)); } }); return s; };
  const tuft = plants.cloudTuft(1), A = mark((fn) => { each(old.wood, fn); for (const [x, y, z, s] of old.clouds) each(tuft, fn, new T.Matrix4().makeScale(s, s * .95, s).setPosition(x, y, z)); });
  for (const g of HERO) { const B = mark((fn) => solid(g, fn)); A.forEach((a, i) => { let same = 0; for (const c of a) same += B[i].has(c); const share = same / (a.size + B[i].size - same); assert.ok(share > .75, `只叠上 ${(share * 100).toFixed(0)}%`); }); }
});
test('换档的圈：原来那棵的每一件都在圈里，别的东西一件也不在', async () => {
  const { buildScene } = await import(S + 'trayastrimsa-scene.js'), scene = new T.Scene(); await buildScene({ scene, renderer: null, lowPower: false }); const M = new T.Matrix4(), p = new T.Vector3(), inside = () => H.BOXES.some(([x, y, z, a, b, c]) => Math.abs(p.x - TREE.x - x) < a && Math.abs(p.y - y) < b && Math.abs(p.z - TREE.z - z) < c); let own = 0;
  scene.traverse((o) => { if (!o.isInstancedMesh) return; const all = o.instanceMatrix.array, mine = o.name.startsWith('day-tree'); for (let i = 0; i < all.length / 16; i++) { M.fromArray(all, i * 16); p.setFromMatrixPosition(M).applyMatrix4(o.matrixWorld); if (!p.lengthSq()) continue; own += mine; assert.equal(inside(), mine, `${o.name} ${p.toArray().map((v) => v.toFixed(1))}`); } }); assert.ok(own > 127, `${own}`);
});
test('接线的形状：hero.js 要的 meshes、place、dispose', () => { const k = H.load(T, { low: true, made: MADE[1] }); assert.equal(k.meshes.length, 6); k.place([]); assert.ok(k.meshes.every((o) => !o.visible)); k.place([{ x: TREE.x, y: 0, z: TREE.z }]); assert.ok(k.meshes.every((o) => o.visible && o.position.x === TREE.x)); k.dispose(); });
