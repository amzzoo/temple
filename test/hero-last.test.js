// 兜率天四角宝柱、夜摩天角峰（七宝节）、龙宫入海宝阶的高精度件（#783 第 14、15、17 件）：外形和原来的对得上，能走的地方没有多出东西，面数不超过说好的，用的是场景自己的材质。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import './_browser-paths.js';
import { buildTushita, PILLAR_AT, PILLAR_R } from '../shared/tushita.js';
import { buildYama, HORN, LANDS } from '../shared/yama.js';
import { buildNaga, STAIRS, REST, elevation } from '../shared/naga.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js'), S3 = '../public/scene3d/';
const PILLAR = await import(S3 + 'pillar-carve.js'), PEAK = await import(S3 + 'horn-carve.js'), SEA = await import(S3 + 'seastair-carve.js'), STAIR = await import(S3 + 'seastair-hero.js'), { geometry, pillars, horn, native } = await import(S3 + 'native-hero.js');
const TF = await import(S3 + 'tushita-forms.js'), YF = await import(S3 + 'yama-forms.js'), { BANDS } = await import(S3 + 'naga-forms.js'), { createFinish } = await import(S3 + 'finish.js'), { heroUniforms } = await import(S3 + 'near-far.js');
const MADE = Object.fromEntries(Object.entries({ PILLAR, PEAK, SEA }).map(([k, m]) => [k, [false, true].map((low) => m.carve(low))]));
const faces = (made) => Object.values(made).reduce((n, p) => n + p.index.length / 3, 0), size = (g) => { g.computeBoundingBox(); return g.boundingBox; };
const wide = (parts, y0, y1) => { let r = 0; for (const p of parts) for (let i = 0; i < p.length; i += 3) if (p[i + 1] >= y0 && p[i + 1] <= y1) r = Math.max(r, Math.hypot(p[i], p[i + 2])); return r; };

test('面数：近看是原来的 3 到 20 倍，中档在中间；数字都好好的', () => {
  for (const [k, was, most] of [['PILLAR', 1472 + 1152 + 27 * 144, [61500, 20000]], ['PEAK', 9927, [80000, 19500]], ['SEA', 590, [11700, 3500]]]) for (const [i, made] of MADE[k].entries()) {
    const n = faces(made) + (k === 'SEA' ? made.rail.index.length : 0); assert.ok(n <= most[i], `${k} ${n}`); /* 一段宝阶有四间栏楯；原来一段 590 面 */ assert.ok(n > was * [3, 1.5][i] && n < was * 20, `${k} ${n / was}`);
    for (const p of Object.values(made)) { const v = p.position.length / 3; assert.equal(p.normal.length, v * 3); assert.equal(p.color.length, v * 3); assert.equal((p.shine ?? p.uv).length, p.shine ? v : v * 2); for (const a of Object.values(p)) assert.ok(a.every(Number.isFinite)); assert.ok(p.index.every((q) => q < v)); for (let q = 0; q < v; q++) assert.ok(Math.hypot(...p.normal.subarray(q * 3, q * 3 + 3)) > 32000); }
  }
});

test('外形和原来的一样：高矮、宽窄', () => {
  const fin = createFinish({ renderer: null }), old = TF.pillar(fin, false), peak = YF.horn();
  for (const made of MADE.PILLAR) { const a = size(old), b = size(geometry(made.shaft)); assert.ok(Math.abs(a.max.y - b.max.y) < .1 && Math.abs(a.min.y - b.min.y) < .1); for (const [y0, y1] of [[0, 1.6], [12.4, 13.8], [39.4, 40.8], [75.4, 76.8]]) assert.ok(wide([made.shaft.position], y0, y1) < wide([old.attributes.position.array], y0, y1) + .16, `${y0}`); }
  for (const made of MADE.PEAK) { const a = size(peak), b = size(geometry(made.horn)); assert.ok(Math.abs(a.max.y - b.max.y) < .1 && Math.abs(a.min.y - b.min.y) < .1); assert.ok(b.max.y > HORN.height - 1.5 && b.max.y < HORN.height + .1); for (let y = 0; y < 48; y += 6) assert.ok(wide([made.horn.position], y, y + 6) < wide([peak.attributes.position.array], y, y + 6) + .45, `${y}`); }
});

test('七宝节：七节、每节一道臂钏，头上七重枸栏照经文的次序', () => {
  assert.deepEqual(PEAK.SEVEN, YF.SEVEN ?? PEAK.SEVEN); const { position: p, color: c } = MADE.PEAK[0].horn, hue = (h) => new T.Color(h), seen = []; const tier = (16.3 * PEAK.S - PEAK.BODY) / 7;
  PEAK.SEVEN.forEach((hex, i) => { const h = hue(hex).multiplyScalar(PEAK.TONE[0]), y = PEAK.BODY + .62 * PEAK.S + i * tier * .92, r = (2.95 - i * .34) * PEAK.S; let n = 0; for (let k = 0; k < p.length; k += 3) if (p[k + 1] > y + .05 && p[k + 1] < y + tier * .6 && Math.abs(Math.hypot(p[k], p[k + 2]) - r) < .3 && Math.abs(c[k] - h.r) + Math.abs(c[k + 1] - h.g) + Math.abs(c[k + 2] - h.b) < .02) n++; seen.push(n > 100); });
  assert.deepEqual(seen, Array(7).fill(true));
});

test('能走的地方没有多出东西', () => {
  const T0 = buildTushita(), Y = buildYama(), low = (p, fn) => { for (let i = 0; i < p.length; i += 3) if (p[i + 1] > .25 && p[i + 1] < 4.2) fn(p[i], p[i + 2]); };
  for (const made of MADE.PILLAR) for (const [x, z] of PILLAR_AT) for (const g of Object.values(made)) low(g.position, (a, b) => { assert.ok(Math.hypot(a, b) < PILLAR_R + .1); assert.ok(!walkable(x + a * .97, z + b * .97, T0)); });
  for (const made of MADE.PEAK) low(made.horn.position, (a, b) => assert.ok(!walkable(HORN.x + a, HORN.z + b, Y)));
  const N = buildNaga(); for (const made of MADE.SEA) {
    let top = -1; for (let i = 0, p = made.steps.position; i < p.length; i += 3) { const k = Math.floor(Math.max(0, -p[i + 2] - 1e-4) / (SEA.LONG / SEA.STEPS)), y = -(k + .5) * SEA.DROP / SEA.STEPS; if (Math.abs((-p[i + 2]) % (SEA.LONG / SEA.STEPS)) > .04) top = Math.max(top, p[i + 1] - y); } assert.ok(top <= SEA.LIFT + 1e-3, `高出级面 ${top}`);
    for (const s of STAIR.spots()) for (const x of s.rails) { const p = made.rail.position; for (let i = 0; i < p.length; i += 3 * 7) assert.ok(Math.abs(p[i]) < .23 && !walkable(x + p[i], s.at[1] + p[i + 2], N), `${x + p[i]},${s.at[1] + p[i + 2]}`); }
  }
});

test('入海宝阶：四十段接满两段坡；圈到的正好是那一间的栏楯，级面贴着原来的级', () => {
  const list = STAIR.spots(), at = STAIR.spots.parts(); assert.equal(list.length, 40); assert.deepEqual(SEA.SCROLL, BANDS.scroll);
  for (const s of list) { const [y, z, d] = s.at, [M] = at.steps(s), v = new T.Vector3(0, -SEA.DROP / SEA.STEPS / 2, 0).applyMatrix4(M); assert.ok(Math.abs(y - elevation(0, z)) < 1e-9 && z <= STAIRS.z0 && z - SEA.LONG >= STAIRS.z1 - 1e-6); assert.ok(z > REST.z0 || z <= REST.z1); assert.ok(Math.abs(v.y - (y - d / 12)) < 1e-6);
    for (const r of at.rail(s)) { const o = new T.Vector3().setFromMatrixPosition(r), [cx, cy, cz, hx, hy, hz] = s.boxes[0]; assert.ok(Math.abs(o.x - cx) < hx && Math.abs(o.y - cy) < hy && Math.abs(o.z - cz) < hz); const end = new T.Vector3(0, -SEA.DROP, -SEA.LONG).applyMatrix4(r); assert.ok(Math.abs(end.y - (y + .02 - d)) < 1e-6, '下一间接得上'); } }
  const hits = (x, y, z) => list.filter((s) => { const [a, b, c, p, q, r] = s.boxes[0]; return Math.abs(x - a) < p && Math.abs(y - b) < q && Math.abs(z - c) < r; }).length; // 阶首的宝柱、平台的栏楯不跟着换
  for (const [x, y, z] of [[7.75, 0, STAIRS.z0 - .35], [7.75, REST.y, REST.z0 + .1], [7.75, REST.y, REST.z1 - .1], [7.9, REST.y, REST.z1 + .3], [7.9, REST.y, REST.z0 - .3]]) assert.equal(hits(x, y, z), 0, `${x},${z}`);
});

test('装起来：用场景自己的材质，换上的段数对，收掉以后不留东西', async () => {
  const mat = new T.ShaderMaterial({ uniforms: { clock: { value: 1 } }, vertexShader: 'void main(){}', fragmentShader: 'void main(){}' }), was = (name, n = 4) => Object.assign(new T.InstancedMesh(new T.BoxGeometry(), mat, n), { name }), uniforms = heroUniforms(), away = async (file, fn, ...a) => (await import(S3 + file))[fn](...a);
  const olds = ['pillars', 'strings', 'kiosks'].map((n) => was(n)), P = pillars({ at: PILLAR_AT, was: () => olds }), kit = await P.load({ tier: 'mid', slots: 1, uniforms, away }); assert.equal(P.spots.length, 4); assert.equal(kit.meshes.length, 3); kit.place([]); assert.ok(kit.meshes.every((m) => !m.visible)); assert.equal(olds[0].material, mat);
  kit.place([P.spots[2]]); const M = new T.Matrix4(); for (const m of kit.meshes) { assert.ok(m.visible && m.count === 1); m.getMatrixAt(0, M); const o = new T.Vector3().setFromMatrixPosition(M), [cx, cy, cz, hx, hy, hz] = P.spots[2].boxes[0]; assert.ok(Math.abs(o.x - cx) < hx && Math.abs(o.y - cy) < hy && Math.abs(o.z - cz) < hz); assert.equal(m.material.uniforms.clock, mat.uniforms.clock, '时钟和原来的共用'); assert.ok(m.material.defines.HERO === ''); } assert.notEqual(olds[0].material, mat); kit.dispose(); assert.equal(olds[0].material, mat);
  const one = Object.assign(new T.Mesh(new T.BoxGeometry(), mat), { name: 'horn' }), H = horn({ at: { x: HORN.x, y: LANDS.peak.y, z: HORN.z }, was: () => [one] }), k = await H.load({ tier: 'mid', slots: 1, uniforms, away }); k.place(H.spots); assert.equal(k.meshes.length, 1); assert.equal(H.saves(), 12); k.dispose();
  const s = STAIR.load({ made: MADE.SEA[1], material: mat, cut: mat, was: [was('stair-rail', 156)], slots: 4, uniforms }); s.place(STAIR.spots().slice(0, 4)); assert.deepEqual(s.meshes.map((m) => m.count), [4, 14]); assert.ok(s.meshes.every((m) => m.instanceColor)); const c = s.meshes[0].instanceColor.array[0]; assert.ok(c > .8 && c <= 1); assert.equal(s.meshes[1].instanceColor.array[0], 1); s.dispose(); assert.ok(native);
});

test('下载小：三件加起来不到 30 KB；兜率天的手机不登记宝柱（面数已经满了）', () => {
  const read = (f) => readFileSync(new URL('../public/scene3d/' + f, import.meta.url)), n = ['native-carve.js', 'native-hero.js', 'pillar-carve.js', 'horn-carve.js', 'seastair-carve.js', 'seastair-hero.js'].reduce((a, f) => a + gzipSync(read(f)).length, 0); assert.ok(n < 30 * 1024, `${n}`);
  assert.match(read('tushita-scene.js').toString(), /if \(!low\) heroes\.soon\(async \(\) => \(await import\('\.\/native-hero\.js'\)\)\.pillars\(/);
});
