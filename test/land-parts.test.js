// 山水寺院一个构件一个档（#693）：档和来源一致、每个构件都有人载、地面先到、走近之前就载、失败可以再试
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { split, landList } from '../scripts/split-models.mjs';
import './_browser-paths.js';
import { staticRoutes } from '../server/static-routes.js';
import { SPIT, STOPS, buildMountain, elevation, outline } from '../shared/land.js';
import { walkable } from '../shared/room.js';
import { WALK_SPEED } from '../shared/rules.js';

const T = await import('../public/vendor/three.module.min.js');
const { deckMesh } = await import('../public/scene3d/sunset-deck.js');
const { orbit } = await import('../public/scene3d/geom.js');
const { unpack, drawn } = await import('../public/scene3d/landscape.js');
const { FIGURE_PARTS, GROUND_PARTS, NEAR, FIRST, forgetLand, leading, loadParts, wanted } = await import('../public/scene3d/land-parts.js');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), read = (f) => fs.readFileSync(path.join(root, f));
const parts = split(read('art/jingshan.bin')), routes = staticRoutes(root), size = (names) => names.reduce((n, k) => n + zlib.gzipSync(parts.get(k), { level: 9 }).length, 0);
const rest = [...parts.keys()].filter((k) => !FIGURE_PARTS.includes(k) && !GROUND_PARTS.includes(k));

// 和 mountain.js 的 visit 同一个镜头
function look(stop, yaw = stop.yaw, aspect = 1.6) {
  const dist = stop.dist || 6.6, focus = new T.Vector3(stop.x, 2.12 + Math.max(0, dist - 6.6) * .29 + elevation(stop.x, stop.z), stop.z);
  const camera = new T.PerspectiveCamera(55, aspect, .075, 330), c = orbit(focus, yaw, stop.dist ? .065 : .155, dist);
  camera.position.set(c.x, Math.max(c.y, elevation(c.x, c.z) + 1.4), c.z); camera.lookAt(focus); camera.updateMatrixWorld();
  return { focus, frustum: new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)) };
}

test('拆出来的档和来源一致，都有路由，没有多出来的旧档，位置清单是新的', () => {
  const files = fs.readdirSync(path.join(root, 'public/models')).filter((f) => /^land-.*\.bin$/.test(f));
  assert.deepEqual(files.sort(), [...parts.keys()].map((k) => `land-${k}.bin`).sort(), '重跑 node scripts/split-models.mjs land');
  for (const [k, b] of parts) { assert.ok(b.equals(read(`public/models/land-${k}.bin`)), k); assert.equal(routes[`/models/land-${k}.bin`], `public/models/land-${k}.bin`); }
  assert.equal(routes['/models/jingshan.bin'], undefined);
  assert.ok(!fs.existsSync(path.join(root, 'public/models/jingshan.bin')));
  assert.equal(read('public/scene3d/land-list.js').toString().replaceAll('\r\n', '\n'), landList(parts));
});

test('人物、地面的名单对得上来源；人物程序用到的构件都在名单里', () => {
  for (const k of [...FIGURE_PARTS, ...GROUND_PARTS]) assert.ok(parts.has(k), k);
  const used = new Set(['arm-1', 'arm1', 'leg-1', 'leg1', 'robe', 'wrap']);
  for (const f of ['pilgrims', 'mountain']) for (const m of read(`public/scene3d/${f}.js`).toString().matchAll(/(?:mesh\(\w+,|parts\.get\()'(\w+)'(?!\+)/g)) if (!/^(arm|leg)$/.test(m[1])) used.add(m[1]);
  assert.deepEqual([...used].sort(), [...FIGURE_PARTS].sort());
});

test('地面第一批就到：走得到的地方脚下都有地面', () => {
  const mat = new T.MeshBasicMaterial({ side: T.DoubleSide }), ground = GROUND_PARTS.map((k) => {
    const b = parts.get(k), { geometry, x, y, z } = unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)).get(k), m = new T.Mesh(geometry, mat);
    m.position.set(x, y, z); m.updateMatrixWorld(); return m;
  });
  assert.ok(GROUND_PARTS.includes('path')); { const deck = deckMesh(mat); deck.updateMatrixWorld(); ground.push(deck); } // 落日台跟着 path 一起出现（landscape.js 的 extras）
  for (const [x, z] of [...STOPS.map((s) => [s.x, s.z]), ...outline.map(([x, z]) => [x * .98, z * .98]), ...[21.5, 23, 24, 25, 25.5].flatMap((z) => [-2.8, 0, 2.8].map((k) => [SPIT.x + k, z]))].filter(([x, z]) => walkable(x, z, buildMountain()))) { // 乘 .98 以后落在外面的不算；最后一组是往湖里伸的那段岸
    const y = elevation(x, z), hit = new T.Raycaster(new T.Vector3(x, y + 1, z), new T.Vector3(0, -1, 0)).intersectObjects(ground)[0];
    assert.ok(hit && hit.distance < 1.35, `(${x}, ${z}) 离地 ${hit ? hit.distance - 1 : '没有地面'}`);
  }
});

test('七站：看得到的、身边的都会载；没有构件永远载不到；进门比全部少一半', () => {
  const ever = new Set();
  for (const stop of STOPS) {
    const { focus, frustum } = look(stop), list = wanted(focus, frustum);
    for (const k of rest) {
      const b = parts.get(k), g = unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)).get(k), box = g.geometry.boundingBox.clone().translate(new T.Vector3(g.x, g.y, g.z));
      if (drawn(k, g.x, focus.x) && frustum.intersectsBox(box)) assert.ok(list.includes(k), `${stop.key} 看得到 ${k}`);
      if (box.distanceToPoint(new T.Vector3(focus.x, box.min.y, focus.z)) < NEAR - .1) assert.ok(list.includes(k), `${stop.key} 身边 ${k}`);
    }
    for (let a = 0; a < 6; a++) for (const k of wanted(focus, look(stop, a).frustum)) ever.add(k);
  }
  assert.deepEqual([...ever].sort(), [...rest].sort());
  const { focus, frustum } = look(STOPS[0]), first = [...GROUND_PARTS, ...FIGURE_PARTS, ...wanted(focus, frustum, ...FIRST)];
  for (const k of ['hall', 'gate', 'bell', 'burner', 'lampstand', 'pool']) assert.ok(first.includes(k), k);
  const list = wanted(focus, frustum, ...FIRST), [front, others] = leading(list, focus, { x: 0, z: -1 }); // 山门里往北看：大殿和灯先下载，两廊、树、背后的山门随后，一件不少
  assert.ok(front.includes('hall') && front.includes('lampstand')); for (const k of ['gate', 'cloister1', 'cloister-1', 'tree0']) assert.ok(others.includes(k), k); assert.deepEqual([...front, ...others].sort(), [...list].sort()); assert.ok(size(front) < size(list) / 3);
  assert.ok(size(first) < size([...parts.keys()]) / 2, String(size(first)));
  assert.ok(NEAR / WALK_SPEED > 15, '走到之前至少有 15 秒可以下载');
});

test('同一个构件只下载一次；失败可以再试；要的人都走了才停；离开后都放掉', async (t) => {
  const asked = []; let broken = true;
  t.mock.method(globalThis, 'fetch', async (url, { signal }) => {
    const k = url.match(/land-(.*)\.bin/)[1]; asked.push(k);
    await new Promise((r) => setTimeout(r, 5)); signal.throwIfAborted();
    if (k === 'bell' && broken) return { ok: false, status: 503 };
    const b = parts.get(k); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) };
  });
  const [a, b] = await Promise.all([loadParts(['robe', 'burner']), loadParts(['burner'])]);
  assert.deepEqual([...a.keys()], ['robe', 'burner']); assert.equal(a.get('burner'), b.get('burner')); assert.ok(a.get('robe').geometry.index.count);
  assert.deepEqual(asked, ['robe', 'burner']);
  await assert.rejects(loadParts(['burner', 'bell']), /503/); broken = false;
  assert.ok((await loadParts(['burner', 'bell'])).get('bell')); assert.equal(asked.filter((k) => k === 'burner').length, 1);
  const one = new AbortController(), two = new AbortController();
  const p = loadParts(['pool'], { signal: one.signal }), q = loadParts(['pool'], { signal: two.signal });
  one.abort(); await assert.rejects(p); assert.ok((await q).get('pool'));
  const r = loadParts(['wheels'], { signal: AbortSignal.timeout(1) }); await assert.rejects(r);
  assert.ok((await loadParts(['wheels'])).get('wheels'));
  asked.length = 0; forgetLand(); await loadParts(['robe', 'burner']); assert.deepEqual(asked, ['robe', 'burner']);
});
