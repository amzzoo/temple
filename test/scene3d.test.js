import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import './_browser-paths.js';
import { FLAGS, WORLD } from '../shared/rules.js';

const G = await import('../public/scene3d/geom.js');
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('参数开关：每个都登记 Issue 和期限，过期就不通过；同时最多 3 个', () => {
  const names = Object.keys(FLAGS);
  assert.ok(names.length <= 3, `开关有 ${names.length} 个，最多 3 个`);
  for (const [name, f] of Object.entries(FLAGS)) {
    assert.ok(Number.isInteger(f.issue) && f.issue > 0, `${name} 没有 Issue 编号`);
    assert.match(f.until, /^\d{4}-\d{2}-\d{2}$/, `${name} 的期限格式`);
    const end = Date.parse(f.until + 'T23:59:59Z');
    assert.ok(Date.now() <= end, `开关 ${name}（#${f.issue}）已经过了期限 ${f.until}：请维护者决定转正、延期或拆掉`);
  }
});

test('scene3d 开关只有一个入口：2D 的代码不依赖 3D；3D 只依赖 shared/ 和 vendor/', () => {
  const app = read('public/app.js');
  assert.equal(app.match(/scene3d/g).length >= 1, true);
  assert.equal(app.split('\n').filter((l) => /import\(['"]\.\/scene3d\//.test(l)).length, 1, 'app.js 里只有一处载入 3D');
  assert.doesNotMatch(app, /^import .*scene3d/m, '不能静态 import（开关关着时不能载入 3D）');
  for (const f of ['public/scene.js', 'public/walk.js', 'public/demo.js', 'public/audio.js', 'public/i18n.js', 'public/commands.js', 'shared/room.js', 'shared/rules.js']) {
    assert.doesNotMatch(read(f), /(from|import\()\s*['"][^'"]*(scene3d|vendor\/)/, `${f} 不能依赖 3D`);
  }
  for (const f of fs.readdirSync(new URL('../public/scene3d/', import.meta.url))) {
    for (const [, spec] of read('public/scene3d/' + f).matchAll(/from ['"]([^'"]+)['"]/g)) {
      assert.match(spec, /^(\.\/|\.\.\/shared\/|\.\.\/vendor\/)/, `scene3d/${f} 载入了 ${spec}`);
    }
  }
});

test('3D 和第三方文件都在服务器的固定路由里', () => {
  const main = read('server/main.js');
  for (const f of fs.readdirSync(new URL('../public/scene3d/', import.meta.url))) assert.ok(main.includes(`'/scene3d/${f}': 'public/scene3d/${f}'`), `scene3d/${f} 没有路由`);
  for (const f of fs.readdirSync(new URL('../public/vendor/', import.meta.url)).filter((f) => f.endsWith('.js'))) assert.ok(main.includes(`'/vendor/${f}': 'public/vendor/${f}'`), `vendor/${f} 没有路由`);
});

test('第三方文件没有被改过（three.js 0.187.0，SHA-256）', () => {
  const SHA = {
    'three.module.js': '104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341',
    'three.core.js': '613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578',
    'three.LICENSE': '8b378ebe60e2fe500158cb0ac71cb5e8b7d92953c2abcc63a0eb90499653b5bc',
  };
  const dir = new URL('../public/vendor/', import.meta.url);
  for (const f of fs.readdirSync(dir).filter((f) => f !== 'README.md')) assert.ok(f in SHA, `vendor/${f} 没有登记`);
  for (const [f, h] of Object.entries(SHA)) assert.equal(crypto.createHash('sha256').update(fs.readFileSync(new URL(f, dir))).digest('hex'), h, f);
});

test('3D 视角：镜头绕着自己转；yaw = 0 时在南边看向大殿；看出去的方向和人物转身一致', () => {
  const t = { x: 2, y: 1.2, z: 5 };
  const c = G.orbit(t, 0, 0.5, 10);
  assert.ok(c.z > t.z && Math.abs(c.x - t.x) < 1e-9 && c.y > t.y, '在南边、高一点');
  assert.ok(Math.abs(Math.hypot(c.x - t.x, c.y - t.y, c.z - t.z) - 10) < 1e-9, '距离不变');
  for (const yaw of [0, 0.7, 2, -2.5]) {
    const o = G.orbit(t, yaw, 0.3, 8), look = { x: t.x - o.x, z: t.z - o.z };
    const f = G.cameraFacing(yaw);
    assert.ok(Math.abs(Math.atan2(Math.sin(f - G.facing(look.x, look.z)), Math.cos(f - G.facing(look.x, look.z)))) < 1e-9, `yaw ${yaw}`);
  }
  assert.equal(G.facing(0, -1), Math.PI, '面向大殿（z 负方向）');
});

test('3D 点地面：视线和地面的交点；朝上看没有交点；拖动超过几像素就不算点', () => {
  assert.deepEqual(G.groundHit({ x: 0, y: 10, z: 0 }, { x: 0, y: -1, z: 1 }), { x: 0, z: 10 });
  assert.equal(G.groundHit({ x: 0, y: 10, z: 0 }, { x: 0, y: 0.2, z: 1 }), null);
  assert.equal(G.groundHit({ x: 0, y: 10, z: 0 }, { x: 1, y: 0, z: 0 }), null);
  assert.equal(G.isTap({ button: 0, moved: 0, pinched: false }), true);
  assert.equal(G.isTap({ button: 0, moved: G.TAP_PX, pinched: false }), true);
  assert.equal(G.isTap({ button: 0, moved: G.TAP_PX + 1, pinched: false }), false, '拖动');
  assert.equal(G.isTap({ button: 2, moved: 0, pinched: false }), false, '右键不走');
  assert.equal(G.isTap({ button: 0, moved: 0, pinched: true }), false, '双指缩放不走');
});

test('3D 地图从 WORLD 生成：每个障碍都画出来，物件标成 object', () => {
  const list = G.blockList();
  assert.deepEqual(list.map((b) => b.key).sort(), Object.keys(WORLD.blocks).sort());
  for (const k of Object.keys(WORLD.objects)) assert.equal(list.find((b) => b.key === k).kind, 'object', k);
  assert.equal(list.find((b) => b.key === 'pool').kind, 'water');
  for (const b of list) assert.ok(b.h > 0 && b.poly.length >= 3, b.key);
});
