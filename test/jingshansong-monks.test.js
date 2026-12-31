// 径山寺僧堂里的两位（#785）：一位巡堂问讯，一位点茶
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monksKeep } from './_monks.js';
import { buildJingshansong, DAN, DANS, SAINT, SENG, elevation } from '../shared/jingshansong.js';
const place = await import('../public/scene3d/jingshansong-monks.js'), { FLASK } = await import('../public/scene3d/bhikkhu-acts.js'), { THREAD } = await import('../public/scene3d/bhikkhu-props.js');
monksKeep('径山寺', place, { blocks: buildJingshansong().blocks, elevation, whole: place.TIMES.rounds, spots: [[-44, -12], [-47, -4], [-47, -20], [-60, -12], [-32, -12]], skip: (i, k) => i === 1 && k === 'dan9', // 点茶的一位站在单边上
  also: (all) => { for (const { pose: p } of all) assert.equal(elevation(p.x, p.z), SENG.y, '在僧堂里面'); assert.ok(all[0].pose.z < SENG.z + 3 && all[1].pose.z > SENG.z + 3, '一位在北边，一位在南边'); } });

test('点茶：水从嘴尖出来，落在单边上的盏里；倒的时候人正对着那个位', () => {
  const { MONKS, TIMES, play, CUP } = place; let poured = 0; const met = new Set(); assert.equal(MONKS.length, 2);
  for (let t = 0; t < TIMES.serving; t += .1) { const { monks, things } = play(t), [f, s] = things; if (Math.abs(s[5]) < .5) continue; const { pose } = monks[1], at = (m, p) => [0, 4, 8].map((r) => m[r] * p[0] + m[r + 1] * p[1] + m[r + 2] * p[2] + m[r + 3]), end = at(s, [0, -THREAD[1], THREAD[0]]), tip = at(f, FLASK.spout); poured++; assert.ok(Math.hypot(...tip.map((v, i) => v - at(s, [0, 0, 0])[i])) < .002, `${t.toFixed(1)} 秒水和嘴断开了`);
    const i = CUP.seats.findIndex((z) => Math.abs(z - pose.z) < .02); assert.ok(i >= 0, `${t.toFixed(1)} 秒不在位前`); met.add(i); assert.ok(Math.hypot(end[0] - CUP.x, end[2] - CUP.seats[i]) < .04 && end[1] > CUP.y && end[1] < CUP.y + .09, `${t.toFixed(1)} 秒水没有落进盏里：${end.map((v) => v.toFixed(3))}`); }
  assert.ok(poured > 50); assert.equal(met.size, 5); assert.ok(FLASK.cup[1] > DAN.h && DANS.length >= 14);
});
test('巡堂：绕一匝，回到圣僧的空座前，面朝着座躬身', () => {
  let bowed = 0; for (let t = 0; t < place.TIMES.rounds; t += .1) { const { pose: p } = place.play(t).monks[0]; if ((p.fore ?? 0) < -.05 || t > 7 && t < 8) { bowed++; assert.ok(p.x > SAINT.x + SAINT.half && p.x < SAINT.x + SAINT.half + 2 && Math.abs(p.z - SAINT.z) < .3); assert.ok(Math.abs(Math.sin(p.yaw) + 1) < 1e-3, '朝西，面对着座'); } } assert.ok(bowed > 5);
});
