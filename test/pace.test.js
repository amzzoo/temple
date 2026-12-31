// 画得慢了怎么让步（#783）：先降高精度件，仍慢才降分辨率；升回更严，不来回跳；刚进场、切回来、访客自己选过的都不动
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../public/vendor/three.module.min.js';
import './_browser-paths.js';
const { PACE, chosen, createPace } = await import('../public/scene3d/pace.js');
const { createHeroes } = await import('../public/scene3d/hero.js');

function rig(over = {}) {
  const log = [], o = { fps: 60, ...over }; let t = 0;
  const pace = createPace({ fps: () => o.fps, scale: (k) => log.push(k), ease: o.ease, fixed: o.fixed });
  return { log, o, pace, run(ms, dt, ok = true) { for (let s = 0; s < ms; s += dt) pace.tick(t += dt, ok); }, skip(ms) { t += ms; } };
}

test('一直慢才降，一级一级，最低 0.85', () => {
  const r = rig(); r.run(5500, 30); assert.deepEqual(r.log, [], '刚进场 3 秒不算，再满 3 秒才降'); r.run(1000, 30); assert.deepEqual(r.log, [.92]);
  r.run(2000, 30); assert.deepEqual(r.log, [.92], '降了以后重新量'); r.run(1500, 30); assert.deepEqual(r.log, [.92, .85]); r.run(60000, 60); assert.deepEqual(r.log, [.92, .85]); assert.equal(r.pace.scale, .85);
});

test('刚好在线上、偶尔停一下，都不降', () => {
  const r = rig(); r.run(30000, 24); assert.deepEqual(r.log, []);
  for (let k = 0; k < 20; k++) { r.run(3000, 16.7); r.run(400, 400); } assert.deepEqual(r.log, [], '每 3 秒停 0.4 秒');
});

test('网站一秒只画 30 格（静坐 10 格）：本来就隔 33、100 毫秒，不当成慢；真的跟不上才降', () => {
  for (const [fps, fine, bad] of [[30, 33.4, 50], [10, 100, 150]]) { const r = rig({ fps }); r.run(60000, fine); assert.deepEqual(r.log, [], `${fps} 格`); r.run(5000, bad); assert.deepEqual(r.log, [.92], `${fps} 格`); }
  const r = rig({ fps: 30 }); r.run(5000, 33.4); r.o.fps = 10; r.run(20000, 100); r.o.fps = 30; r.run(20000, 33.4); assert.deepEqual(r.log, [], '开始静坐、起来，换格数的时候不误判');
});

test('升回更严：连着 20 秒都快才升一级，一次进场只升一次，不来回跳', () => {
  const r = rig(); r.run(10000, 30); assert.deepEqual(r.log, [.92, .85]);
  r.run(19000, 16.7); r.run(400, 20); r.run(3000, 20); r.run(19000, 16.7); assert.deepEqual(r.log, [.92, .85], '中间慢了一下，重新算'); r.run(60000, 20); assert.equal(r.log.length, 2, '不快不慢：留在原处');
  r.run(26000, 16.7); assert.deepEqual(r.log, [.92, .85, .92]); r.run(120000, 16.7); assert.equal(r.log.length, 3, '只升一次'); r.run(8000, 30); assert.deepEqual(r.log, [.92, .85, .92, .85]); r.run(120000, 16.7); assert.equal(r.log.length, 4);
});

test('升回看中位数：一秒 30 格、机器稍抖、偶尔停一下，照样升得回；一直只有 37 毫秒就不升', () => {
  const r = rig({ fps: 30 }), shaky = (ms) => { for (let s = 0, k = 0; s < ms; k++) { const dt = k % 30 === 29 ? 120 : k % 4 ? 33.4 : 50; r.run(1, dt); s += dt; } };
  r.run(7000, 60); assert.deepEqual(r.log, [.92]); r.run(60000, 37); assert.deepEqual(r.log, [.92]); shaky(19000); assert.deepEqual(r.log, [.92], '还没满 20 秒'); shaky(8000); assert.deepEqual(r.log, [.92, 1]);
});

test('没到齐、切到别的分页、萤幕关着：那段时间和之后 3 秒都不算', () => {
  const r = rig(); r.run(30000, 40, false); assert.deepEqual(r.log, [], '还没到齐'); r.run(5500, 40); assert.deepEqual(r.log, []);
  r.skip(60000); r.run(5500, 40); assert.deepEqual(r.log, [], '切回来'); r.run(60000, 1100); assert.deepEqual(r.log, [], '萤幕关着，一秒多才一格'); r.run(7000, 40); assert.deepEqual(r.log, [.92]);
});

test('先降高精度件，仍慢才降分辨率', () => {
  let left = 2; const r = rig({ ease: () => left-- > 0 }); r.run(12500, 30); assert.equal(left, 0); assert.deepEqual(r.log, [], '还有得换'); r.run(6500, 30); assert.deepEqual(r.log, [.92]);
});

test('访客自己动过画质设定：高精度件、分辨率都不替他们改', () => {
  let asked = 0; const r = rig({ fixed: true, ease: () => { asked++; return true; } }); r.run(60000, 50); assert.deepEqual([r.log, asked], [[], 0]);
  assert.equal(chosen({ getItem: (k) => (k === 'js_effects_v1' ? '{}' : null) }), true); assert.equal(chosen({ getItem: () => null }), false); assert.equal(chosen({ getItem() { throw new Error('不给用'); } }), false);
  assert.match(readFileSync(new URL('../public/scene3d/effects.js', import.meta.url), 'utf8'), /STORAGE='js_effects_v1'/, '和存设定的地方同一个名字');
});

test('接上高精度件：慢了把细的换成中的，没有细的就回传没得换', async () => {
  const root = new T.Scene(), log = [], h = createHeroes({ root }), pace = createPace(), rest = () => new Promise((r) => setTimeout(r, 5)); h.share(pace); let t = 1000;
  const mesh = () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(90), 3)); return new T.Mesh(g, new T.MeshBasicMaterial()); };
  h.add({ key: '件', spots: [{ x: 0, y: 0, z: 0, boxes: [[0, 0, 0, 1, 1, 1]] }], preload: 40, near: 10, far: 14, free: 60, fade: 200, tiers: { hero: { slots: 1, faces: 1000 }, mid: { slots: 1, faces: 200 } }, load: async ({ tier }) => { log.push(tier); return { meshes: [mesh()], place() {}, dispose() {} }; } });
  const go = async (ms) => { for (let k = 0; k < ms; k += 16) { pace.tick(t += 16); h.update(t, { x: 2, y: 0, z: 0 }); if (k % 320 === 0) await rest(); } await rest(); };
  await rest(); assert.equal(h.ease(), false, '还没换上'); await go(3000); assert.deepEqual(log, ['hero']); assert.equal(h.state()[0].on, true);
  assert.equal(h.ease(), true); await go(3000); assert.deepEqual(log, ['hero', 'mid']); assert.equal(h.state()[0].tier, 'mid'); assert.equal(h.state()[0].on, true); assert.equal(h.ease(), false, '中的不再往下拿：留着给分辨率'); h.dispose();
});

test('高精度件自己先降了、还在换的时候，分辨率要等它换完、再慢满 3 秒才降', async () => {
  const root = new T.Scene(), log = [], rest = () => new Promise((r) => setTimeout(r, 2)); let t = 1000, h = null; const pace = createPace({ fps: () => 30, ease: () => h.ease(), scale: (k) => log.push([t, k]) });
  h = createHeroes({ root }); h.share(pace); const mesh = () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(90), 3)); return new T.Mesh(g, new T.MeshBasicMaterial()); };
  h.add({ key: '树', spots: [{ x: 0, y: 0, z: 0, boxes: [[0, 0, 0, 1, 1, 1]] }], preload: 40, near: 12, far: 16, free: 60, fade: 1100, tiers: { hero: { slots: 1, faces: 1000 }, mid: { slots: 1, faces: 200 } }, load: async ({ tier }) => { log.push([t, tier]); return { meshes: [mesh()], place() {}, dispose() {} }; } });
  const go = async (ms, dt) => { for (let k = 0; k < ms; k += dt) { pace.tick(t += dt); h.update(t, { x: 2, y: 0, z: 0 }); await rest(); } };
  await rest(); await go(9000, 33.4); assert.deepEqual(log.map((l) => l[1]), ['hero']); const began = t; await go(16000, 52); // 52：高精度件自己的规矩（中间值慢三成）比平均先到
  const mid = log.find((l) => l[1] === 'mid'), drop = log.find((l) => l[1] === .92); assert.ok(mid && mid[0] - began < 6000, '先换成中的'); assert.ok(drop, '还是慢，才轮到分辨率'); assert.ok(drop[0] - mid[0] >= 3000, `换成中的以后 ${Math.round(drop[0] - mid[0])} 毫秒就降了`); h.dispose();
});

test('realm.js 接的就是这一个：到齐了、看得见这一页才量，倍数乘在平常的分辨率上', () => {
  const s = readFileSync(new URL('../public/scene3d/realm.js', import.meta.url), 'utf8');
  assert.match(s, /pace\.tick\(tms, !!times\.all && !document\.hidden\)/); assert.match(s, /setPixelRatio\(sharp \* k\)/); assert.match(s, /heroes\?\.share\?\.\(pace\)/); assert.deepEqual(PACE.ladder, [1, .92, .85]);
});
