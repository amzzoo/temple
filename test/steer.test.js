// WASD / 方向键走路（#10、#27）：方向、最远走得到哪里；W/A/S/D 是保留键
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import { WORLD } from '../shared/rules.js';
import { walkable, clearPath } from '../shared/room.js';

const { steerDir, farthest, STEER_KEYS } = await import('../public/steer.js');
const { validKey, keyMap, parseCommand, MOVE_KEYS } = await import('../public/commands.js');
const near = (a, b) => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.z - b.z) < 1e-9;

test('方向：照镜头的前后左右；前后、左右同时按会抵消；斜着走是单位向量', () => {
  // yaw = 0：镜头在南边看向北（-z）
  assert.ok(near(steerDir(['KeyW'], 0), { x: 0, z: -1 }), 'W = 往北（大殿）');
  assert.ok(near(steerDir(['KeyS'], 0), { x: 0, z: 1 }));
  assert.ok(near(steerDir(['KeyD'], 0), { x: 1, z: 0 }), 'D = 往东');
  assert.ok(near(steerDir(['ArrowLeft'], 0), { x: -1, z: 0 }), '方向键也可以');
  assert.equal(steerDir(['KeyW', 'KeyS'], 0), null);
  assert.equal(steerDir([], 1), null);
  const dg = steerDir(['KeyW', 'KeyD'], 0); assert.ok(Math.abs(Math.hypot(dg.x, dg.z) - 1) < 1e-9 && dg.x > 0 && dg.z < 0);
  // 镜头转到东边（yaw = π/2，镜头在东、看向西）：W 往西
  assert.ok(near(steerDir(['KeyW'], Math.PI / 2), { x: -1, z: 0 }));
  assert.deepEqual(Object.keys(STEER_KEYS).sort(), ['ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'KeyA', 'KeyD', 'KeyS', 'KeyW']);
});

test('最远走得到哪里：直线不穿过障碍、不出可走范围；到公分；一步都走不了是 null', () => {
  const from = { x: 0, z: 14 }; // 山门内侧
  const north = farthest(from, { x: 0, z: -1 }, 30);
  assert.ok(north && north.z < 14, '往北走得动');
  assert.ok(walkable(north.x, north.z) && clearPath(from, north), '终点能站、直线走得过去');
  // 正北方 z = 3 是香炉（障碍）：停在它前面
  const burner = WORLD.objects.burner;
  assert.ok(north.z > burner.z, `停在香炉前面（z ${north.z}）`);
  for (const v of [north.x, north.z]) assert.equal(Math.round(v * 100) / 100, v);
  // 往东走到可走范围的边就停
  const east = farthest(from, { x: 1, z: 0 }, 40);
  assert.ok(east.x <= Math.max(...WORLD.walk.map((p) => p[0])));
  // 贴着边往外：一步都走不了
  const edge = farthest({ x: 13.9, z: 0 }, { x: 1, z: 0 }, 5);
  assert.equal(edge, null);
});

test('W / A / S / D 是保留键（#27 选项 2）：/key 不接受，以前存过的也不用', () => {
  assert.deepEqual(MOVE_KEYS, ['w', 'a', 's', 'd']);
  for (const k of MOVE_KEYS) assert.equal(validKey(k), false, k);
  assert.equal(validKey('q'), true); assert.equal(validKey('5'), true);
  assert.equal(parseCommand('/key bow w', 'en').error, 'badkey');
  const m = keyMap({ bow: 'w', gassho: 'q' });
  assert.notEqual(m.bow, 'w', '存过的 w 不用（回到默认）');
  assert.equal(m.gassho, 'q');
});
