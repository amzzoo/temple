// 忉利天的七宝栏楯罗网金铃、兜率天的四十九重宝宫（#783）：面数、绘制次数不超过说好的；栏楯一格接一格没有缝；宝宫一重接一重没有洞，外沿、层高和场景里现在那座一样；细的、中的、粗的合起来每一间刚好画一次。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { TOWER } from '../shared/tushita.js';

const T = await import('../public/vendor/three.module.min.js'), S3 = '../public/scene3d/', RAIL = await import(S3 + 'traya-rail-hero.js'), railCarve = await import(S3 + 'traya-rail-carve.js'), PALACE = await import(S3 + 'tushita-palace-hero.js'), palaceCarve = await import(S3 + 'tushita-palace-carve.js'), { tierRows } = await import(S3 + 'tushita-forms.js');
const faces = (p) => p.index.length / 3, sound = (parts) => { for (const [k, p] of Object.entries(parts)) { const n = p.position.length / 3; for (const [name, a] of Object.entries(p)) { for (const v of a) if (!Number.isFinite(v)) assert.fail(`${k}.${name} 有坏数`); } assert.equal(p.aux.length, n * 4); assert.ok(p.index.every((i) => i < n)); } };
const count = (g) => g.children.reduce((n, o) => n + (o.visible ? o.geometry.instanceCount * o.geometry.index.count / 3 : 0), 0);

for (const low of [false, true]) {
  const who = low ? '手机' : '高精度', rail = railCarve.carve(low, 32), palace = palaceCarve.carve(low, 32);
  test(`栏楯一格 · ${who}：面数、绘制次数、接得上`, () => {
    sound(rail.parts); const one = Object.values(rail.parts).reduce((n, p) => n + faces(p), 0); assert.ok(one <= (low ? 800 : 3000) && one > (low ? 500 : 2400), `一格 ${one} 面`); // 一格栏、一格网、一根柱
    const bays = [...RAIL.row(-13, 0, 13, 0), ...RAIL.row(13, 0, 13, -8)], g = RAIL.buildHero(T, low, { made: rail, bays }); assert.equal(bays.length, 9); assert.equal(g.children.length, 3, '不管几格都画三次'); assert.equal(g.children.find((o) => /post/.test(o.name)).geometry.instanceCount, 11);
    const x = rail.parts.rail.position.filter((_, i) => i % 3 === 0), y = rail.parts.net.position.filter((_, i) => i % 3 === 1), z = rail.parts.net.position.filter((_, i) => i % 3 === 2); assert.ok(Math.abs(Math.min(...x) + 2) < 1e-6 && Math.abs(Math.max(...x) - 2) < 1e-6, '栏正好到两头'); assert.ok(Math.min(...y) > 2.2, `铃离地 ${Math.min(...y)}，不碰头`); assert.ok(Math.max(...z.map(Math.abs)) < .35);
    for (const [i, b] of bays.slice(0, 7).entries()) assert.ok(Math.abs(b.x - b.len / 2 - (-13 + i * 26 / 7)) < 1e-6); assert.deepEqual(bays.slice(0, 7).map((b) => b.pair), [0, 1, 2, 3, 4, 5, 6]);
    g.userData.set(RAIL.row(0, 0, 8, 0)); assert.equal(g.children.length, 3); g.userData.dispose();
  });
  test(`宝宫 · ${who}：面数、绘制次数，每一间刚好画一次`, () => {
    sound(palace.parts); const g = PALACE.buildHero(T, low, { made: palace }), all = PALACE.bays(T), eye = new T.Vector3(), of = (k) => g.children.find((o) => o.name.endsWith(k))?.geometry; g.position.copy(PALACE.SPOT); assert.equal(g.children.length, low ? 2 : 3);
    let most = 0, worst = 0; for (const [r, y, a] of [[200, 60, 1], [74, 1.7, .4], [52, 36, 0], [47, 33, 2], [48, 60, 3], [30, 80, 4], [20, 100, 5], [12, 128, 1], [90, 150, 2]]) {
      eye.set(TOWER.x + Math.sin(a) * r, y, TOWER.z + Math.cos(a) * r); g.userData.update(eye); const close = ['near', 'mid'].reduce((n, k) => n + (of(k) ? of(k).instanceCount * of(k).index.count / 3 : 0), 0); most = Math.max(most, close); worst = Math.max(worst, count(g));
      const shown = new Map(); for (const k of ['near', 'mid', 'far']) { const q = of(k); for (let i = 0; q && i < q.instanceCount; i++) { const f = q.attributes.iC.getW(i), id = `${q.attributes.iP.getX(i).toFixed(4)},${q.attributes.iP.getZ(i).toFixed(3)}`; shown.set(id, (shown.get(id) ?? 0) + (f < 0 ? 1 + f : f)); } } for (const [id, v] of shown) assert.ok(Math.abs(v - 1) < 1e-4, `${id} 画了 ${v}`);
      let hidden = 0; for (const b of all) { const id = `${Math.fround(b.a).toFixed(4)},${Math.fround(b.y).toFixed(3)}`, dx = Math.sin(b.a), dz = Math.cos(b.a); if (!shown.has(id) && (eye.x - TOWER.x - dx * b.R[0]) * dx + (eye.z - TOWER.z - dz * b.R[0]) * dz > 0) hidden++; } assert.equal(hidden, 0, '朝着镜头的一间也不少');
    }
    assert.ok(most <= (low ? 12500 : 50000), `走近的几间 ${most} 面`); assert.ok(worst <= (low ? 45000 : 82000), `整座 ${worst} 面`); g.userData.dispose();
  });
}
test('宝宫：外沿、层高和现在那座一样，一重接一重没有洞', () => {
  const rows = tierRows(), all = PALACE.bays(T), first = rows.map((_, i) => all.find((b) => b.tier === i)); assert.equal(rows.length, 49);
  first.forEach((b, i) => { assert.equal(b.R[0], rows[i].r); assert.equal(b.y, rows[i].y); assert.ok(Math.abs(b.s * palaceCarve.HIGH - rows[i].h) < 1e-9); assert.ok(b.R[1] < b.R[0] && b.R[1] > 0); if (i) { const p = first[i - 1]; assert.ok(b.R[3] <= p.R[2] + 1e-9 || b.R[3] === .2, `第 ${i} 重楼板底没有接到下面的檐`); assert.ok(p.R[2] < b.R[0], `第 ${i - 1} 重的檐没有伸进上面一重底下`); } });
  const eave = Math.max(...palaceCarve.carve(false, 32).parts.near.position.filter((_, i) => i % 3 === 2)); assert.ok(eave < .7, `檐角的瓣伸出 ${eave}`); // 原来的檐出 3.5%：最底下一重 1.5 米
});
