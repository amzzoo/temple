// 七宝行树的高精度件（#783）：配对照长阿含；和场景里现在那几种树对得上（外框、轮廓），能走的地方没有多出东西；面数、绘制次数、没有 discard 的叶。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import './_browser-paths.js';
import { buildTushita, TREES } from '../shared/tushita.js';
import { buildTrayastrimsa } from '../shared/trayastrimsa.js';
import { buildSumeru } from '../shared/sumeru.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js'), S3 = '../public/scene3d/', { carve } = await import(S3 + 'tree-carve.js'), H = await import(S3 + 'tree-hero.js');
const plants = await import(S3 + 'traya-plants.js'), nature = await import(S3 + 'tushita-nature.js'), sumeru = await import(S3 + 'sumeru-forms.js'), read = (f) => readFileSync(new URL('../public/' + f, import.meta.url));
const kit = (() => { const b = read('models/sumeru-kit.bin'); return sumeru.unpackTight(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); })(), FORMS = ['row', 'grove', 'tala'];
const WAS = { row: [plants.treeWood(2), plants.treeCrown(2)], grove: [nature.tree(112, 7, 9)], tala: [kit.get('tala')] }, MADE = Object.fromEntries(FORMS.map((f) => [f, [false, true].map((low) => { const t = performance.now(), m = carve(low, f, 32); m.ms = performance.now() - t; return m; })]));
const each = (g, fn, M = null) => { const p = g.attributes.position, ix = g.index, v = [0, 1, 2].map(() => new T.Vector3()); for (let i = 0; i < (ix ? ix.count : p.count); i += 3) { v.forEach((q, j) => { q.fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j); if (M) q.applyMatrix4(M); }); fn(...v); } };
const all = (group, fn) => { const M = new T.Matrix4(); for (const o of group.children) if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); each(o.geometry, fn, M); } else each(o.geometry, fn); };

test('配对照经：金银、银金、水精琉璃、琉璃水精、赤珠马瑙、马瑙赤珠、车𤦲众宝', () => {
  const said = H.SUTRA.split('，').map((s) => /^(?:其)?(.+?)樹者?(.+?)根(?:(.+?)枝|枝)(.+?)(?:葉花實|花葉)$/u.exec(s)); assert.equal(said.length, 7);
  said.forEach((m, i) => { assert.ok(m, `第 ${i} 句`); const [, tree, root, limb, leaf] = m, [a, b] = H.PAIRS[i]; assert.equal(tree, root); assert.ok(!limb || limb === root); assert.equal(H.TREASURES[a], root); assert.equal(H.TREASURES[b], leaf); });
  assert.deepEqual(H.PAIRS, sumeru.PAIRS); assert.equal(plants.PAIRS.length, 7); // 三个景的配对次序一样
});
for (const form of FORMS) {
  const built = [false, true].map((low, i) => H.buildHero(T, low, { form, made: MADE[form][i] }));
  test(`${form}：面数、绘制次数、时间、下载`, () => {
    built.forEach((g, i) => { const n = g.children.reduce((s, o) => s + o.geometry.index.count / 3 * (o.isInstancedMesh ? o.count : 1), 0); assert.ok(n <= [30000, 8000][i] && n > [15000, 3000][i], `${n} 面`); assert.equal(n, MADE[form][i].stats.faces); assert.ok(g.children.length <= 4); assert.ok(g.children.slice(1).every((o) => o.isInstancedMesh)); assert.ok(MADE[form][i].ms < 3000);
      for (const o of g.children) for (const a of [...Object.values(o.geometry.attributes), o.instanceMatrix].filter(Boolean)) for (const v of a.array) if (!Number.isFinite(v)) assert.fail(o.name + ' 有坏数'); });
    const size = ['carve-kit.js', 'carve-material.js', 'tree-carve.js', 'tree-material.js', 'tree-hero.js'].reduce((n, f) => n + gzipSync(read('scene3d/' + f)).length, 0); assert.ok(size < 60 * 1024, `${size}`);
  });
  test(`${form}：叶、花、果不剪不丢，也不透明`, () => { for (const place of ['traya', 'tushita', 'sumeru']) for (const o of H.buildHero(T, true, { form, place, made: MADE[form][1] }).children) { assert.equal(o.material.transparent, false); assert.equal(/discard/.test(o.material.fragmentShader), o.name.endsWith('wood')); } });
  test(`${form}：外框和现在那种树差不到一成，轮廓叠得上`, () => {
    const was = new T.Box3(); for (const g of WAS[form]) each(g, (...v) => v.forEach((p) => was.expandByPoint(p))); const size = was.getSize(new T.Vector3()), slack = { x: size.x * .1, y: size.y * .06, z: size.z * .1 }, C = size.y / 60, W = 90, cell = (u, y) => Math.floor((y - was.min.y) / C + 4) * W + Math.floor(u / C + W / 2);
    const mark = (run) => { const s = [new Set(), new Set()]; run((a, b, c) => { const n = Math.min(40, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / C * 1.5)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const k = [i / n, j / n, 1 - (i + j) / n], q = ['x', 'y', 'z'].map((e) => a[e] * k[0] + b[e] * k[1] + c[e] * k[2]); s[0].add(cell(q[0], q[1])); s[1].add(cell(q[2], q[1])); } }); return s; }, A = mark((fn) => WAS[form].forEach((g) => each(g, fn)));
    built.forEach((g) => { const now = new T.Box3(); all(g, (...v) => v.forEach((p) => now.expandByPoint(p))); for (const e of 'xyz') for (const k of ['min', 'max']) assert.ok(Math.abs(was[k][e] - now[k][e]) < slack[e], `${k}.${e}：${was[k][e].toFixed(2)} → ${now[k][e].toFixed(2)}`);
      const B = mark((fn) => all(g, fn)); A.forEach((a, i) => { let same = 0; for (const c of a) same += B[i].has(c); const share = same / (a.size + B[i].size - same); assert.ok(share > .72, `从 ${'zx'[i]} 看只叠上 ${(share * 100).toFixed(0)}%`); }); });
  });
}
test('能走的地方没有多出东西：伸到走得到的地方的，都不比原来那棵的干粗', () => {
  const low = (form, h) => { const p = [], R = { was: 0 }; for (const g of WAS[form]) each(g, (...v) => v.forEach((q) => { if (q.y < h) R.was = Math.max(R.was, Math.hypot(q.x, q.z)); })); for (const m of [0, 1]) all(H.buildHero(T, !!m, { form, made: MADE[form][m] }), (...v) => v.forEach((q) => { if (q.y < h) p.push([q.x, q.z]); })); return { p, was: R.was }; };
  const put = ({ p, was }, x, z, s, r, w, name) => { for (const [a, b] of p) { const X = x + (a * Math.cos(r) + b * Math.sin(r)) * s, Z = z + (b * Math.cos(r) - a * Math.sin(r)) * s; if (Math.hypot(a, b) > was + .02) assert.ok(!walkable(X, Z, w), `${name} ${X.toFixed(2)}, ${Z.toFixed(2)}：${Math.hypot(a, b).toFixed(2)} > ${was.toFixed(2)}`); } };
  const g = low('grove', 2), r = low('row', 1.4), t = low('tala', 2.6); for (const [x, z] of TREES) put(g, x, z, 1.8, 0, buildTushita(), '兜率天');
  const W = buildTrayastrimsa(); for (const e of plants.planting(false).trees) put(r, e.x, e.z, e.s, e.r, W, '忉利天');
  const S = buildSumeru(); for (const o of sumeru.layout().filter((e) => e.part === 'tala')) { const e = o.m.elements; put(t, e[12], e[14], Math.hypot(e[0], e[2]), Math.atan2(e[8], e[0]), S, '须弥山'); }
});
test('几棵共用一份形体；摆的时候照每一棵换配对', () => {
  const k = H.load(T, { form: 'row', made: MADE.row[0] }); assert.equal(k.meshes.length, 12); assert.equal(new Set(k.meshes.map((o) => o.geometry)).size, 4); assert.equal(new Set(k.meshes.filter((o) => o.isInstancedMesh).map((o) => o.instanceMatrix)).size, 3);
  k.place([{ x: 1, y: .5, z: 2, turn: 1, scale: [2, 2, 2], pair: 4 }]); assert.deepEqual(k.meshes.map((o) => o.visible), [...Array(4).fill(true), ...Array(8).fill(false)]); assert.equal(k.meshes[0].material.uniforms.uWood.value, 4); assert.equal(k.meshes[1].material.uniforms.uLeaf.value, 5); k.dispose();
});
test('粗细两种对颜色的数：七种配对都有干、有冠，都是正的', async () => {
  const { GAIN, DIM, TALA, tinge } = await import(S3 + 'tree-far.js'); for (const form of ['row', 'grove']) { assert.deepEqual(GAIN[form].map((v) => v.length), Array(7).fill(2)); assert.deepEqual(DIM[form].map((p) => p.map((v) => v.length)), Array(7).fill([3, 3])); }
  assert.deepEqual(TALA.map((v) => v.length), Array(8).fill(3)); assert.ok([GAIN.row, GAIN.grove, DIM.row, DIM.grove, TALA].flat(3).every((v) => v > .2 && v < 4));
  const g = new T.BufferGeometry(); g.setAttribute('color', new T.Float32BufferAttribute([.9, .5, 1.4], 3)); assert.deepEqual([...tinge(T, g, [1.2, 1.2, 1], 1).attributes.color.array].map((v) => +v.toFixed(2)), [1, .6, 1.4]); // 不超过 1 的乘完封顶，本来就发光的照旧
});
