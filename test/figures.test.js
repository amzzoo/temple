// 经典场景的人物（#698）：模型合约、转出来的档、站得稳不挡路、下载失败再试、离开就停
import './_browser-paths.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pack, readGlb, TURN } from '../scripts/figures.mjs';
import { staticRoutes, MODEL_FILE } from '../server/static-routes.js';
import { buildSumeru, elevation, PALACES } from '../shared/sumeru.js';
import { walkable } from '../shared/room.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), ART = path.join(ROOT, 'art/figures');
const T = await import('../public/vendor/three.module.min.js');
const { unpackFigure, createFigures } = await import('../public/scene3d/figures.js');
const { SPOTS } = await import('../public/scene3d/sumeru-scene.js');
const keys = fs.readdirSync(ART).filter((k) => fs.existsSync(path.join(ART, k, 'model.glb')));
const load = (k) => { const b = fs.readFileSync(path.join(ROOT, `public/models/figure-${k}.bin`)); return unpackFigure(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };

test('#698 每一位：档和 art/figures 同一版、有路由、2,100 面以内、合计 250 KB 以内', () => {
  const routes = staticRoutes(ROOT);
  assert.ok(keys.includes('vaisravana'));
  for (const k of keys) {
    const glb = readGlb(fs.readFileSync(path.join(ART, k, 'model.glb')));
    let bytes = 0;
    for (const f of [`figure-${k}.bin`, `figure-${k}.webp`]) { assert.equal(routes['/models/' + f], 'public/models/' + f); bytes += fs.statSync(path.join(ROOT, 'public/models', f)).size; }
    assert.ok(pack(glb, TURN[k]).equals(fs.readFileSync(path.join(ROOT, `public/models/figure-${k}.bin`))), `${k}：重跑 node scripts/figures.mjs`);
    assert.ok(glb.index.length / 3 <= 2100, `${k} ${glb.index.length / 3} 面`);
    assert.ok(bytes <= 250 * 1024, `${k} ${bytes} 字节`);
  }
  for (const f of ['figure-a.glb', 'figure-a.bin.bak', 'figure-../x.bin', 'figure-.bin']) assert.ok(!MODEL_FILE.test(f), f);
});

test('#698 连冠约 1 高（矛可以高一点），脚底在 0，脚在正中', () => {
  for (const k of keys) {
    const g = load(k), p = g.getAttribute('position'); g.computeBoundingBox();
    const { min, max } = g.boundingBox; assert.ok(Math.abs(min.y) < .01 && max.y > .97 && max.y < 1.15, `${k} ${min.y} ${max.y}`);
    let x = 0, z = 0, n = 0; for (let i = 0; i < p.count; i++) if (p.getY(i) < .06) { x += p.getX(i); z += p.getZ(i); n++; }
    assert.ok(Math.hypot(x / n, z / n) < .08, `${k} 脚 ${x / n} ${z / n}`);
  }
});

test('#698 十个位置：站在座上，不伸到路上，不超出宫殿，不碰门楣', () => {
  const W = buildSumeru(), v = new T.Vector3(), q = new T.Quaternion();
  for (const s of SPOTS) {
    assert.match(s.figure, /^[a-z]+$/);
    if (!keys.includes(s.figure)) continue;
    const p = load(s.figure).getAttribute('position'), m = new T.Matrix4().compose(new T.Vector3(s.x, s.y, s.z), q.setFromAxisAngle(new T.Vector3(0, 1, 0), s.angle), new T.Vector3().setScalar(s.height));
    for (let i = 0; i < p.count; i++) {
      const feet = p.getY(i) < .05; v.fromBufferAttribute(p, i).applyMatrix4(m);
      assert.ok(!walkable(v.x, v.z, W), `${s.figure} (${v.x.toFixed(2)},${v.z.toFixed(2)}) 在路上`);
      if (feet) assert.ok(Math.hypot(v.x - s.x, v.z - s.z) < 1.45, `${s.figure} 脚在座外`);
      if (s.role === 'king') { const c = PALACES[s.key]; assert.ok(Math.max(Math.abs(v.x - c.x), Math.abs(v.z - c.z)) < 4.4 && v.y < s.y + 6, `${s.figure} 碰到宫殿`); }
      else assert.ok(v.y < elevation(s.x, s.z) + 7);
    }
  }
});

test('#698 一次下载一位、近的先；失败了照旧能走、过一阵再试；离开就停', async () => {
  const old = { fetch: globalThis.fetch, bitmap: globalThis.createImageBitmap, warn: console.warn }, asked = []; let down = true, arrived = 0;
  const bin = fs.readFileSync(path.join(ROOT, 'public/models/figure-vaisravana.bin')), tick = () => new Promise((r) => setTimeout(r, 5));
  globalThis.fetch = async (u, { signal }) => { signal.throwIfAborted(); asked.push(u.replace(/^.*(?=\/models\/)/, '')); return down ? { ok: false, status: 503 } : { ok: true, arrayBuffer: async () => bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), blob: async () => ({}) }; };
  globalThis.createImageBitmap = async () => ({ width: 4, height: 4, close() {} }); console.warn = () => {};
  try {
    const f = createFigures([{ figure: 'b', x: 0, y: 0, z: -50, angle: 0, height: 2 }, { figure: 'a', x: 0, y: 0, z: 0, angle: 0, height: 2 }, { figure: 'c', x: 0, y: 0, z: -500, angle: 0, height: 2 }], { onArrive: () => arrived++ });
    f.update(0, null); assert.equal(asked.length, 0);
    f.update(16, { x: 0, z: 5 }); await tick();
    assert.deepEqual(asked, ['/models/figure-a.bin', '/models/figure-a.webp']); assert.equal(f.group.children.length, 0);
    down = false; asked.length = 0;
    f.update(32, { x: 0, z: 5 }); await tick(); assert.equal(asked[0], '/models/figure-b.bin'); // a 刚失败，先等着
    f.update(48, { x: 0, z: 5 }); await tick(); assert.equal(asked.length, 2);
    f.update(6000, { x: 0, z: 5 }); await tick(); assert.equal(asked[2], '/models/figure-a.bin');
    f.update(6016, { x: 0, z: 5 }); await tick(); assert.equal(asked.length, 4, '太远的 c 不下载'); assert.equal(arrived, 2); assert.equal(f.group.children.length, 2);
    f.update(6032, { x: 0, z: -430 }); assert.ok(f.group.children.every((m) => !m.visible));
    f.dispose(); await tick(); const n = asked.length; f.update(7000, { x: 0, z: -430 }); await tick(); assert.equal(asked.length, n); assert.equal(arrived, 2);
  } finally { globalThis.fetch = old.fetch; globalThis.createImageBitmap = old.bitmap; console.warn = old.warn; }
});
