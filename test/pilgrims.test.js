// 天上各处、山水寺院的访客（#709）：和那烂陀寺同一个小和尚；只画服务器确认过的人；步子照走过的路；光照场景的灯、背面不黑
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './_browser-paths.js';

const T = await import('../public/vendor/three.module.min.js');
const { STRIDE, TOP, eyeFloor, eyeLevel, feetOf, feetOn, lightOn, pilgrims, shapeOf } = await import('../public/scene3d/pilgrims.js');
const { CLIPS, VAT } = await import('../public/scene3d/monk-vat.js');
const { WALK_SPEED } = await import('../shared/rules.js');
const models = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/models');
const bytes = (f) => { const b = fs.readFileSync(path.join(models, f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const vatOptions = { fetchBytes: async (u) => bytes(path.basename(new URL(u).pathname)), loadImage: async () => new T.Texture() };
const person = (id, x = 0, z = 0) => ({ id, x, z, dx: x, dz: z, mt: 0, seat: 0, anim: null });

async function stage(more = {}) {
  const scene = new T.Scene(), S = { status: 'live', me: 'me', people: new Map([['me', person('me')], ['you', person('you', 1)]]) };
  scene.add(new T.HemisphereLight(0xffffff, 0x888888, 2));
  const camera = new T.PerspectiveCamera(55, 1.6, .075, 330); camera.position.set(0, 2, 6); camera.lookAt(0, 1, 0); camera.updateMatrixWorld();
  const all = pilgrims(scene, S, { heightAt: (x) => 5 + x, selected: () => null, vatOptions, loadAtlas: () => new Promise(() => {}), ...more });
  await all.ready; camera.position.y += 5; camera.updateMatrixWorld();
  return { scene, S, all, camera, draw: (t = 0) => all.update(t, 0, camera, 600), mesh: () => scene.children.find((o) => o.name === 'monk-vat') };
}

test('画的是服务器确认过的人；看不到大家时一个都不画；离开以后拿掉', async () => {
  const { S, all, draw, mesh } = await stage(); draw();
  assert.equal(mesh().count, 2); assert.equal(mesh().castShadow, false);
  S.people.delete('you'); draw(); assert.equal(mesh().count, 1); assert.deepEqual([...all.figures.keys()], ['me']);
  S.status = 'connecting'; draw(); assert.equal(mesh().count, 0); assert.equal(all.figures.size, 0);
  S.status = 'live'; draw(); all.dispose();
});

test('脚在场景给的高度上；place 改高度、姿势，影子和自己的圈留在地面', async () => {
  const { S, all, draw, mesh, scene } = await stage({ place: (spot, p) => { if (p.fly) { spot.y += 3; spot.pitch = .5; } } }); draw();
  const m = new T.Matrix4(); mesh().getMatrixAt(1, m); assert.equal(m.elements[13], 6);
  S.people.get('me').fly = true; draw(); const f = all.figures.get('me');
  assert.equal(f.group.position.y, 8); assert.ok(Math.abs(f.group.position.y + f.mark.position.y - 5) < .03);
  const s = scene.getObjectByName('ground-shadow').geometry; assert.equal(s.instanceCount, 2); assert.equal(s.getAttribute('at').getY(0), 5, '影子在地上，不跟着飞起来'); assert.ok(f.mark.visible); assert.ok(!all.figures.get('you').mark.visible);
  mesh().getMatrixAt(0, m); assert.ok(Math.abs(m.elements[5] - Math.cos(.5)) < 1e-6, '身体前倾');
});

test('点得到人：碰到身体就算，正在离开的点不到', async () => {
  const { S, all, draw, scene } = await stage(); draw(); scene.updateMatrixWorld(true);
  const ray = new T.Raycaster(new T.Vector3(1, 6 + TOP.stand - .1, 9), new T.Vector3(0, 0, -1)), hit = () => ray.intersectObject(all.figures.get('you').group, true).find((h) => h.object.visible);
  assert.ok(hit()); S.people.get('you').leaving = 1; draw(1); assert.ok(!hit());
});

test('动作照服务器的时间：三拜、中断后回到站着、静坐', async () => {
  const { S, draw, mesh } = await stage(), me = S.people.get('me'), clip = () => mesh().geometry.getAttribute('aAnim').array.slice(0, 3);
  me.anim = { type: 'worship', t0: 1000, dur: 18000 };
  for (const [t, k] of [[1000, 0], [4000, .5], [10000, .5], [16000, .5]]) { draw(t); assert.equal(clip()[0], CLIPS.worshipV34[0]); assert.ok(Math.abs(clip()[2] - k * CLIPS.worshipV34[1]) < .01, String(t)); }
  me.anim = null; draw(16100); assert.equal(clip()[0], CLIPS.idle[0]);
  me.sitting = true; draw(16200); assert.equal(clip()[0], CLIPS.sit[0]);
});

test('步子照走过的路换帧，脚不滑：着地的脚往后蹬的速度等于走路的速度', async () => {
  const { S, draw, mesh } = await stage(), me = S.people.get('me'), t = Date.now(); let now = t; const real = Date.now; Date.now = () => now;
  try {
    Object.assign(me, { dx: 20, mt: t }); draw(); const at = () => mesh().geometry.getAttribute('aAnim').array[2], a = at(); now = t + 100; draw(100);
    const n = CLIPS.walk[1]; assert.ok(Math.abs(((at() - a + n) % n) - WALK_SPEED * .1 / STRIDE * n) < .02);
  } finally { Date.now = real; }
  const data = new Uint16Array(bytes('monk-vat.bin')), [start, frames] = CLIPS.walk, pt = (f, v) => { const o = ((start + f) * 3 * VAT.width + v * 2) * 4; return [1, 2].map((k) => T.DataUtils.fromHalfFloat(data[o + k]) * VAT.scale); };
  let sum = 0; for (let f = 0; f < frames; f++) { const back = []; for (let v = 0; v < VAT.verts; v++) { const p = pt(f, v), q = pt((f + 1) % frames, v); if (p[0] < .02 && q[0] < .02) back.push(p[1] - q[1]); } sum += back.sort((x, y) => x - y)[back.length >> 1]; }
  assert.ok(Math.abs(sum - STRIDE) < .1, `一圈往后蹬 ${sum}`);
  // 影子里的脚跟着画出来的脚
  const whole = (f, v) => { const o = ((start + f) * 3 * VAT.width + v * 2) * 4; return [0, 1, 2].map((k) => T.DataUtils.fromHalfFloat(data[o + k]) * VAT.scale); };
  for (let f = 0; f < frames; f++) { const feet = feetOf([start, frames, f]); for (const [i, side] of [-1, 1].entries()) { const P = []; for (let v = 0; v < VAT.verts; v++) { const p = whole(f, v); if (p[0] * side > 0 && p[1] < .05) P.push(p[2]); } const z = P.reduce((a, b) => a + b, 0) / P.length; assert.ok(Math.abs(z - feet[i][1]) < .1, `第 ${f} 格 ${side} ${z} ${feet[i][1]}`); } }
});

test('影子照身体的高低：拜、坐、鞠躬、起身，和画出来的身体差不到一掌', () => {
  const data = new Uint16Array(bytes('monk-vat.bin'));
  for (const k of ['idle', 'sit', 'rise', 'bow', 'worshipV34']) { const [start, n] = CLIPS[k]; for (let f = 0; f < n; f++) {
    let top = 0; for (let v = 0; v < VAT.verts; v++) top = Math.max(top, T.DataUtils.fromHalfFloat(data[((start + f) * 3 * VAT.width + v * 2) * 4 + 1]) * VAT.scale);
    assert.ok(Math.abs(shapeOf([start, n, f]).tall - top) < .13, `${k} 第 ${f} 格 ${top} ${shapeOf([start, n, f]).tall}`); } }
});

test('光照场景的灯：暗的地方人也暗，颜色跟着灯，最暗也看得清', () => {
  const at = (sky, k, sun = 0) => lightOn([new T.HemisphereLight(sky, sky, k), new T.DirectionalLight(0xffffff, sun)]);
  assert.ok(at(0xffffff, 2).brightness > at(0xffffff, 1).brightness); assert.ok(at(0, 0).brightness >= .42); assert.ok(at(0xffffff, 9, 9).brightness <= .9);
  const wet = at(0x40a0e0, 1.5); assert.ok(wet.tint[0] < wet.tint[2]);
});

test('阶道上脚不陷进踏步：平地照旧，斜线上抬高一点', () => {
  assert.equal(feetOn(() => 3)(1, 1), 3); const up = feetOn((x) => x * .4)(0, 0); assert.ok(up > .07 && up < .1);
});

test('镜头：平常照旧，拉到最近时看着脸、也低到和脸差不多高', () => {
  assert.ok(Math.abs(eyeLevel(6.6) - 2.12) < 1e-9); assert.ok(eyeLevel(1.2) > .9 && eyeLevel(1.2) < TOP.stand); assert.ok(eyeFloor(1.2) < TOP.stand); assert.equal(eyeFloor(6.6), 1.4);
});
