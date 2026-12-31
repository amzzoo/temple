// 龙宫的幢幡、大殿的座，夜摩天的宝铃树、宝门（#783 第 18 到 21 件）：外形和原来的对得上，能走的地方没有多出东西，面数不超过说好的，圈到的正好是那几件。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import './_browser-paths.js';
import { buildYama, GATES, GATE, GROVES, elevation } from '../shared/yama.js';
import { buildNaga, BANNERS, ROWS, FLOOR, HALL } from '../shared/naga.js';
import { walkable } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js'), S3 = '../public/scene3d/', NC = await import(S3 + 'naga-way-carve.js'), YC = await import(S3 + 'yama-way-carve.js'), NH = await import(S3 + 'naga-way-hero.js'), YH = await import(S3 + 'yama-way-hero.js');
const YB = await import(S3 + 'yama-build.js'), P = await import(S3 + 'naga-parts.js'), { BANDS } = await import(S3 + 'naga-forms.js'), { unpack } = await import(S3 + 'landscape.js'), { heroUniforms } = await import(S3 + 'near-far.js');
const TWO = [false, true], KINDS = Object.keys(YB.KINDS), f = (g) => g.index.length / 3, kit = (n) => { const b = readFileSync(new URL(`../public/models/sutra-${n}.bin`, import.meta.url)); return [...unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)).values()][0].geometry; };
const box = (p) => { const b = [9e9, 9e9, 9e9, -9e9, -9e9, -9e9]; for (let i = 0; i < p.length; i++) { b[i % 3] = Math.min(b[i % 3], p[i]); b[3 + i % 3] = Math.max(b[3 + i % 3], p[i]); } return b; }, near = (a, b, e, what) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= e, `${what} ${i}: ${v} ${b[i]}`));
const banner = TWO.map((l) => NC.carve(l).banner), seats = TWO.map((l) => NC.seats(l)), gate = TWO.map((l) => YC.gate(l).gate), trees = TWO.map((l) => Object.fromEntries(KINDS.map((k) => [k, YC.tree(l, YH.plain(k))])));
const mat = new T.ShaderMaterial({ uniforms: { clock: { value: 1 } }, vertexShader: 'void main(){}', fragmentShader: 'void main(){}' }), away = async (file, fn, ...a) => (await import(S3 + file))[fn](...a), was = () => [Object.assign(new T.InstancedMesh(new T.BoxGeometry(), mat, 4), { name: 'x' })];
const N = NH.pieces({ mat: { solid: mat, thin: mat, cut: mat }, was }), Y = YH.pieces({ mat: { bark: mat, gem: mat }, was, trees: KINDS.map((kind, i) => ({ kind, x: i * 30, y: 2, z: 5, turn: 1, k: .95, bark: 0xd9a441 })), gates: GATES.map(([x, z]) => [x, elevation(x, z), z]) });

test('面数不超过登记的；数字都好好的', () => {
  for (const [i, tier] of ['hero', 'mid'].entries()) {
    const most = (p) => p.tiers[tier].faces / p.tiers[tier].slots, s = seats[i], row = f(s.high) + 5 * f(s.seat) + 5 * f(s.meal);
    for (const [n, p, k] of [[f(banner[i]), N[0], 756], [row, N[1], 4170], [Math.max(...KINDS.map((q) => f(trees[i][q].wood) + f(trees[i][q].gems))), Y[0], 1258], [f(gate[i]), Y[1], 3364]]) { assert.ok(n <= most(p) && n > most(p) * .8, `${p.key} ${tier} ${n}`); assert.ok(n > k * 1.5, `${p.key} ${n / k}`); }
    for (const g of [banner[i], gate[i], ...Object.values(s), ...KINDS.flatMap((k) => Object.values(trees[i][k]))]) { const v = g.position.length / 3; for (const a of Object.values(g)) assert.ok(a.every(Number.isFinite)); assert.ok(g.index.every((q) => q < v)); for (let q = 0; q < v; q++) assert.ok(Math.hypot(...g.normal.subarray(q * 3, q * 3 + 3)) > 32000); }
  }
});

test('外形和原来的一样：高矮、宽窄', () => {
  const old = (g) => box(g.attributes.position.array); for (const i of [0, 1]) {
    near(box(banner[i].position), old(kit('banner')), .08, '幢幡'); near(box(gate[i].position), old(YB.gate(false)), .08, '宝门'); near(box(seats[i].meal.position), old(kit('meal')), .03, '几');
    for (const high of [true, false]) { const a = old(P.seatRow(high, false)), b = box(seats[i][high ? 'high' : 'low'].position), c = box(seats[i].seat.position), y = NC.TOP[high ? 'high' : 'low']; near([b[0], b[1], b[2], b[3], c[4] + y, b[5]], a, .06, '座'); }
    for (const k of KINDS) { const a = old(YB.gemTree(k, 2).wood), b = box(trees[i][k].wood.position), e = YB.KINDS[k].r * .3 + .15; near(b, a, e, `树 ${k}`); }
  }
});

test('贴图上的那几条、座的颜色和原来的对得上', () => {
  assert.deepEqual([NC.SCROLL, NC.DRAGON, NC.GEMS], [BANDS.scroll, BANDS.dragon, BANDS.gems]); const src = readFileSync(new URL('../public/scene3d/naga-parts.js', import.meta.url)).toString(); for (const h of Object.values(NC.HUES)) assert.ok(src.includes(`[${h.map((q) => `'${q}'`).join(', ')}]`));
});

test('枝照原来的骨架长：每一枝的末端都在', () => {
  for (const k of KINDS) { const p = trees[0][k].wood.position; for (const { line: [, , c] } of YH.plain(k).limbs) { let d = 9; for (let i = 0; i < p.length; i += 3) d = Math.min(d, Math.hypot(p[i] - c[0], p[i + 1] - c[1] + .15, p[i + 2] - c[2])); assert.ok(d < .2, `${k} ${d}`); } }
});

test('能走的地方没有多出东西；头上留得出人', () => {
  const Yw = buildYama(), Nw = buildNaga(), low = (p, fn) => { for (let i = 0; i < p.length; i += 3) if (p[i + 1] > .25 && p[i + 1] < 2.3) fn(p[i], p[i + 2], p[i + 1]); };
  for (const i of [0, 1]) {
    low(gate[i].position, (x, z) => { assert.ok(Math.hypot(Math.abs(x) - GATE.half, z) < GATE.r + .045, `宝门 ${x},${z}`); }); for (const [gx, gz] of GATES) assert.ok(!walkable(gx + GATE.half - GATE.r * .97, gz, Yw)); /* 原来的莲瓣也出来 4 厘米 */ let least = 9; for (let q = 0; q < gate[i].position.length; q += 3) if (Math.abs(gate[i].position[q]) < GATE.half - 1.3) least = Math.min(least, gate[i].position[q + 1]); assert.ok(least > 7);
    low(banner[i].position.map((v) => v * 1.6), (x, z) => { for (const b of BANNERS) assert.ok(!walkable(b.x + x * .97, b.z + z * .97, Nw), `幢幡 ${x},${z}`); });
    for (const part of [seats[i].high, seats[i].low]) low(part.position, (x, z) => { const r = ROWS[0]; assert.ok(!walkable(r.x + x * .97, r.z + z * .99, Nw)); });
    for (const k of KINDS) { const { r } = YB.KINDS[k], old = box(YB.gemTree(k, 2).wood.attributes.position.array.filter((_, q, a) => a[q - q % 3 + 1] < 1.2)), b = box(trees[i][k].wood.position.filter((_, q, a) => a[q - q % 3 + 1] < 1.2)); assert.ok(Math.max(-b[0], b[3], -b[2], b[5]) < Math.max(-old[0], old[3], -old[2], old[5]) + .12, `${k} 脚下不比原来的宽`); low(trees[i][k].gems.position, (x, z, y) => assert.ok(Math.hypot(x, z) < r * 1.35 + .2, `${k} 铃垂得太低 ${x},${y},${z}`)); }
  }
  assert.ok(Object.values(GROVES).flat().length > 4);
});

test('圈到的正好是那几件：幢幡、一排座和它的五张几、一棵树、一座门；和原来摆的一样', () => {
  const M = (m) => new T.Vector3().setFromMatrixPosition(m), hit = (s, o) => s.boxes.some(([x, y, z, a, b, c]) => Math.abs(o.x - x) < a && Math.abs(o.y - y) < b && Math.abs(o.z - z) < c), HY = FLOOR + HALL.high;
  assert.equal(N[0].spots.length, BANNERS.length); assert.equal(N[1].spots.length, ROWS.length); for (const s of N[0].spots) assert.ok(hit(s, M(NH.place.banner(s)[0])));
  for (const s of N[1].spots) { const r = s.row, all = [...NH.place.high(s), ...NH.place.low(s)]; assert.equal(all.length, 1); assert.ok(hit(s, M(all[0]))); const meals = NH.place.meal(s); assert.equal(meals.length, 5); for (const m of meals) assert.ok(hit(s, M(m))); assert.equal(N[1].spots.filter((q) => hit(q, { x: r.x, y: HY, z: r.z })).length, 1); const v = new T.Vector3(1, 0, 0).transformDirection(NH.place.seat(s)[0]); assert.ok(v.x * r.x < 0, '都朝着中道'); for (const m of NH.place.seat(s)) assert.ok(Math.abs(Math.abs(M(m).x - r.x) - .35) < 1e-6 && Math.abs(M(m).z - r.z) < 4.7); }
});

test('装起来：换上几处就画几处，树干照自己的颜色，收掉以后不留东西', async () => {
  const uniforms = heroUniforms(); for (const p of [...N, ...Y]) { const kit = await p.load({ tier: 'mid', slots: p.tiers.mid.slots, uniforms, away }); kit.place([]); assert.ok(kit.meshes.every((m) => !m.visible)); kit.place(p.spots.slice(0, p.tiers.mid.slots)); assert.ok(kit.meshes.some((m) => m.visible)); if (p.key === '宝铃树') { const on = kit.meshes.filter((m) => m.visible); assert.equal(on.length, 4); const m = new T.Matrix4(); on[0].getMatrixAt(0, m); assert.ok(Math.abs(new T.Vector3().setFromMatrixScale(m).y - .95) < 1e-6, '和原来那棵一样大'); const a = on[0].instanceColor.array, c = new T.Color(0xd9a441); assert.ok(Math.abs(a[0] - c.r) + Math.abs(a[1] - c.g) + Math.abs(a[2] - c.b) < 1e-3); } if (p.key === '大殿的座') assert.deepEqual(kit.meshes.map((m) => m.count), [0, 2, 10, 10].map((n, i) => (i === 0 ? p.spots.slice(0, 2).filter((s) => s.row.high).length : i === 1 ? p.spots.slice(0, 2).filter((s) => !s.row.high).length : n))); kit.dispose(); }
});

test('平常不用会挖洞的材质；挡在镜头和人之间的才换上', async () => {
  const solid = mat.clone(), cut = mat.clone(), kits = new Set(), [, P] = NH.pieces({ mat: { solid, thin: solid, cut }, was, kits }), kit = await P.load({ tier: 'mid', slots: 1, uniforms: heroUniforms(), away }), r = P.spots.find((s) => s.row.high && s.x > 0); assert.equal(kits.size, 1); kit.place([r]);
  const seat = kit.meshes.find((m) => m.name === 'hero-seats-seat'), calm = seat.material, y = r.y + 1; kit.tend(new T.Vector3(0, y + 2, r.z), new T.Vector3(0, y, r.z - 5)); assert.equal(seat.material, calm); kit.tend(new T.Vector3(r.x - 5, y + 1, r.z), new T.Vector3(r.x + 3, y, r.z)); assert.notEqual(seat.material, calm); assert.ok(kit.also.some((o) => o.material === seat.material), '先编译好'); kit.tend(new T.Vector3(r.x - 5, y + 1, r.z), null); assert.equal(seat.material, calm); kit.dispose(); assert.equal(kits.size, 0);
});

test('手机不登记；四件加起来下载不到 25 KB', () => {
  const read = (n) => readFileSync(new URL('../public/scene3d/' + n, import.meta.url)); for (const p of ['naga', 'yama']) assert.match(read(p + '-scene.js').toString(), new RegExp(`if \\(!lowPower\\) for \\(const i of \\[0, 1\\]\\) heroes\\.soon\\(async \\(\\) => \\(await import\\('\\./${p}-way-hero\\.js'`));
  const n = ['naga-way-carve.js', 'naga-way-hero.js', 'yama-way-carve.js', 'yama-way-hero.js'].reduce((a, q) => a + gzipSync(read(q)).length, 0); assert.ok(n < 25 * 1024, `${n}`);
});
