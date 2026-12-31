// 忉利天的画面（#692、#710 放大重做）：和共享地图对得上，能走的地方没有东西挡着，宝阶的地面和 elevation 一样高，远景都在飞行边界外，画得动。
// 整个场景真的建一遍（不用浏览器、不用显卡），直接量三角形。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import './_browser-paths.js';
import { buildTrayastrimsa, elevation, CITY, GARDENS, HALL, NAGA, PALACE, POOL, STAIRS, TREE } from '../shared/trayastrimsa.js';
import { walkable, flyRoute, glide, solidAt } from '../shared/room.js';

const T = await import('../public/vendor/three.module.min.js');
const loaded = new Set();
globalThis.fetch = async (full) => { const url = String(full).replace(/^.*\/public(?=\/)/, ''), b = readFileSync(new URL('../public' + url, import.meta.url)); loaded.add(url); return { ok: true, blob: async () => ({}), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const { LAYOUT } = await import('../public/scene3d/jeweled-stairs.js');
const { buildScene, CROWN, CLOUD_Y, VIEW } = await import('../public/scene3d/trayastrimsa-scene.js');
const { CITIES, clearance } = await import('../public/scene3d/traya-far.js');
const { ROADS } = await import('../public/scene3d/traya-land.js');
const scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: false }), w = buildTrayastrimsa();
// 还没有镜头时，全部是近处的细版本；中、远的版本（-mid、-far）后面的测试才用到
const solid = []; built.root.traverse((o) => { if (o.isMesh && o.visible && !['sky', 'cloud-sea', 'billows', 'veils'].includes(o.name)) solid.push(o); });
const STAIR = solid.filter((o) => o.name.startsWith('stairs-')), REST = solid.filter((o) => !o.name.startsWith('stairs-') && !o.name.startsWith('far-') && !o.name.startsWith('backdrop'));

function triangles(o, each, near = null) { // 每个三角形的世界坐标；near：[x0, z0, x1, z1] 以外的那几个不看
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = (ix ? ix.count : p.count), m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector3()), ball = new T.Sphere(); if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
  for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
    if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity(); m.premultiply(o.matrixWorld);
    if (near) { ball.copy(o.geometry.boundingSphere).applyMatrix4(m); const { x, z } = ball.center, r = ball.radius; if (x + r < near[0] || x - r > near[2] || z + r < near[1] || z - r > near[3]) continue; }
    for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m); each(...v); }
  }
}

test('共享地图里挡路的每一样，画面上同一个地方都有东西，长宽都占到八成', () => {
  for (const [key, poly] of Object.entries(w.blocks)) {
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), box = new T.Box2(), q = new T.Vector2(), sunk = key === 'pool' || key === 'naga';
    for (const o of key.startsWith('rail') ? STAIR : REST) if (o.name !== 'ground' && o.name !== 'skirt') triangles(o, (...vs) => { for (const v of vs) if (v.x >= x0 - .05 && v.x <= x1 + .05 && v.z >= z0 - .05 && v.z <= z1 + .05 && (sunk ? v.y < -.3 : v.y > elevation(v.x) + .4 && v.y < elevation(v.x) + 9)) box.expandByPoint(q.set(v.x, v.z)); }, [x0, z0, x1, z1]);
    assert.ok(!box.isEmpty(), key); const s = box.getSize(new T.Vector2()); assert.ok(s.x >= .8 * (x1 - x0) && s.y >= .8 * (z1 - z0), `${key} 画得太小 ${s.x.toFixed(1)}×${s.y.toFixed(1)}`);
  }
});

test('能走的地方，膝盖到头顶之间没有东西挡着', () => {
  const bad = new Map(), p = new T.Vector3();
  for (const o of solid) if (!o.name.startsWith('far-') && !o.name.startsWith('backdrop')) triangles(o, (a, b, c) => {
    const lo = Math.min(a.y, b.y, c.y), hi = Math.max(a.y, b.y, c.y), top = elevation(Math.min(a.x, b.x, c.x)); if (lo > top + 1.75 || hi < elevation(Math.max(a.x, b.x, c.x)) + .5) return;
    const n = Math.min(80, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .3));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      p.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n);
      const h = p.y - elevation(p.x); if (h < .5 || h > 1.75 || !walkable(p.x, p.z, w)) continue;
      // 贴着墙边 8 厘米以内不算
      if ([[.08, .08], [-.08, .08], [.08, -.08], [-.08, -.08]].some(([x, z]) => !walkable(p.x + x, p.z + z, w))) continue;
      const k = o.name; if (!bad.has(k)) bad.set(k, [p.x, h, p.z].map((v) => v.toFixed(2)).join(','));
    }
  });
  assert.deepEqual([...bad], []);
});

test('三道宝阶：每一级的踏面和 elevation 差不到半级，三道都从头走到底；顶端底下是封住的石座', () => {
  const ray = new T.Raycaster();
  for (let z = STAIRS.lanes[0].z - 2.1; z < STAIRS.lanes[2].z + 2.2; z += .7) for (let x = STAIRS.x0 + .1; x < STAIRS.x1; x += .43) { // 包括最下面三道相通的地方
    if (!walkable(x, z, w)) continue;
    const y = elevation(x); ray.set(new T.Vector3(x, y + 1.6, z), new T.Vector3(0, -1, 0));
    const hit = ray.intersectObjects(STAIR, false)[0]; assert.ok(hit, `${x},${z}`); assert.ok(Math.abs(hit.point.y - y) <= LAYOUT.RISE / 2 + .02, `${x.toFixed(2)},${z.toFixed(2)} 差 ${(hit.point.y - y).toFixed(3)}`);
  }
  const seal = [...STAIR, solid.find((o) => o.name === 'skirt')];
  for (let z = STAIRS.lanes[0].z - 3.2; z <= STAIRS.lanes[2].z + 3.2; z += .31) for (let y = -.03; y > CLOUD_Y; y -= .7) { ray.set(new T.Vector3(STAIRS.x0 + .6, y, z), new T.Vector3(-1, 0, 0)); const hit = ray.intersectObjects(seal, false)[0]; assert.ok(hit && hit.distance < .75, `${y.toFixed(2)},${z.toFixed(2)}`); }
});

test('平地没有破洞；高低照经文：昼度树高是伸出的两倍，帝释宫比全城都高，城门比人高十几倍', () => {
  const ray = new T.Raycaster(), floor = solid.find((o) => o.name === 'ground');
  for (let x = -211; x < 212; x += 6.7) for (let z = -211; z < 212; z += 6.7) if (walkable(x, z, w)) { ray.set(new T.Vector3(x, .45, z), new T.Vector3(0, -1, 0)); assert.ok(ray.intersectObject(floor, false)[0], `${x.toFixed(1)},${z.toFixed(1)}`); }
  const box = (name) => { const b = new T.Box3(); triangles(solid.find((o) => o.name === name), (...v) => { for (const p of v) b.expandByPoint(p); }); return b; };
  const crown = box('day-tree-crown'), reach = (crown.max.x - crown.min.x) / 2; assert.equal(CROWN.height, 2 * CROWN.reach); assert.ok(Math.abs(crown.max.y / reach - 2) < .35, `${crown.max.y.toFixed(1)} / ${reach.toFixed(1)}`); assert.ok(crown.min.y > 3); assert.ok(Math.abs((crown.max.x + crown.min.x) / 2 - TREE.x) < 3);
  const top = box('palace').max.y; for (const n of ['hall', 'gate', 'corner', 'wall', 'palace-big']) assert.ok(box(n).max.y < top - 5, `${n} ${box(n).max.y.toFixed(1)} / ${top.toFixed(1)}`); console.log('帝释宫高', top.toFixed(1), '善法堂', box('hall').max.y.toFixed(1), '角楼', box('corner').max.y.toFixed(1), '门楼', box('gate').max.y.toFixed(1));
  assert.ok(CITY.gateHeight / 1.3 > 15); const b = box('palace'); assert.ok(b.max.x <= PALACE.half + .2 && b.min.z >= PALACE.z - PALACE.half - .2); for (const [k, n] of ['plain', 'jewel'].map((q) => [q, 4])) assert.equal(solid.find((o) => o.name === 'stones-' + k).count, n); // 东园、北园一种，南园、西园夹七宝的压线
  assert.ok(box('hall').max.y > HALL.height + 10); assert.ok(NAGA.half > POOL.half * 3);
});

test('飞的路上不穿过画出来的东西：服务器放行的每一段，照那条线的高度走一遍，人身上没有墙、屋顶（枝叶、丛石、旗可以擦过）', () => {
  const X0 = -265, W = 565, L = 7, grid = new Int32Array(W * W * L), q = new T.Vector3(), who = new Map(), pts = new Map(), at = (x, y, z) => { const i = Math.floor(x - X0), j = Math.floor(z - X0), k = Math.floor(y * 2); return i < 0 || j < 0 || i >= W || j >= W || k < 0 || k >= L * 32 ? -1 : ((i * W + j) * L + (k >> 5)) * 32 + (k & 31); };
  for (const o of solid) if (!/^(far-|backdrop|tree-|day-tree-crown|stones-|planter|banner)/.test(o.name)) triangles(o, (a, b, c) => {
    if (Math.max(a.y, b.y, c.y) < 1) return; const n = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / .6));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { q.set(0, 0, 0).addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, (n - i - j) / n); const k = at(q.x, q.y, q.z); if (k >= 0) { grid[k >> 5] |= 1 << (k & 31); who.set(k, o.name); const l = pts.get(k); if (!l) pts.set(k, [q.x, q.y, q.z]); else if (l.length < 60) l.push(q.x, q.y, q.z); } }
  });
  let s = 5, flown = 0; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, spot = () => { for (;;) { const p = { x: (rnd() * 2 - 1) * 211, z: (rnd() * 2 - 1) * 211 }; if (walkable(p.x, p.z, w)) return p; } }, bad = new Map();
  const look = (c, h) => { // 身子：半径 .45，脚上 .15 到头 1.6 米；先看格子，再看那一格里的点
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let y = h; y < h + 2; y += .5) { const k = at(c.x + dx, y, c.z + dz); if (k < 0 || !(grid[k >> 5] >>> (k & 31) & 1)) continue; const l = pts.get(k);
      for (let n = 0; n < l.length; n += 3) if (Math.hypot(l[n] - c.x, l[n + 2] - c.z) < .45 && l[n + 1] > h + .15 && l[n + 1] < h + 1.6) bad.set(who.get(k), [(bad.get(who.get(k))?.[0] || 0) + 1, [c.x, h, c.z].map((v) => v.toFixed(1)).join()]); } };
  for (let i = 0; i < 900; i++) { // 随便一个高度平着飞，撞到为止；能去的地方照导航的走法再飞一次
    const a = spot(), b = spot(), h = 2 + rnd() * 88; const up = glide({ ...a, h: 1.5 }, { ...a, h }, w); if (up.h < 1.6 || solidAt(a.x, a.z, 1.5, w, .8)) continue;
    { const p = { ...a, h: up.h }, q = glide(p, { ...b, h: up.h }, w); flown++; const len = Math.hypot(q.x - p.x, q.z - p.z); for (let y = 1.6; y < up.h; y += .5) look(a, y); for (let d = 0; d < len; d += .5) look({ x: p.x + (q.x - p.x) * d / len, z: p.z + (q.z - p.z) * d / len }, up.h); }
    const legs = flyRoute(a, b, w); if (legs) for (let y = legs[0].h ?? 4; y > 1.6; y -= .5) look(b, y);
  }
  assert.ok(flown > 150, `只有 ${flown} 段飞得成`); assert.deepEqual([...bad], []);
});

test('远景都在飞行边界外 30 米以上；路不压在挡路的东西上', () => {
  assert.ok(clearance() > 30, String(clearance())); assert.equal(CITIES.length, 32); // 「四面各八城」
  const b = built.root.getObjectByName('backdrop-city').geometry, p = b.attributes.position, fb = w.flyBounds, f = { x0: fb[0][0], x1: fb[1][0], z0: fb[0][1], z1: fb[2][1] }; assert.ok(b.index.count / 3 < 29000, String(b.index.count / 3)); for (let i = 0; i < p.count; i++) assert.ok(Math.max(f.x0 - p.getX(i), p.getX(i) - f.x1, f.z0 - p.getZ(i), p.getZ(i) - f.z1) > 30);
  for (const [x0, z0, x1, z1] of ROADS) for (let i = 0; i <= 20; i++) { const x = x0 + (x1 - x0) * i / 20, z = z0 + (z1 - z0) * i / 20; if (Math.max(Math.abs(x), Math.abs(z)) < 211) assert.ok(Object.values(w.blocks).filter((p) => p.length < 14).every((p) => { const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); return !(x > Math.min(...xs) + 1 && x < Math.max(...xs) - 1 && z > Math.min(...zs) + 1 && z < Math.max(...zs) - 1); }) || Math.max(Math.abs(x), Math.abs(z)) > 105 || Math.max(Math.abs(x), Math.abs(z)) < 16, `${x},${z}`); }
});

const cost = (root) => { const each = new Map(); let draws = 0, tris = 0; root.traverseVisible((o) => {
  if (!o.isMesh && !o.isPoints) return; draws++; if (!o.isMesh) return;
  const n = (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1); tris += n; each.set(o.name, n);
}); return { draws, tris, each }; };

test('跑得动：站在能走的任何一处往八面看，绘制次数和看得见的面都在上限以内；离开时放干净', async () => {
  const bytes = [...loaded].reduce((n, f) => n + statSync(new URL('../public' + f, import.meta.url)).size, 0); assert.ok(bytes < 1.5e6);
  for (const [lowPower, most] of [[false, 320000], [true, 200000]]) {
    const scene = new T.Scene(), t = performance.now(), b = await buildScene({ scene, renderer: null, lowPower }), ms = performance.now() - t, top = { tris: 0, draws: 0 }, all = [], camera = new T.PerspectiveCamera(55, lowPower ? .5 : 1.6, .075, 330); let sort = 0;
    for (let x = -206; x < 270; x += 13) for (let z = -206; z < 208; z += 13) if (walkable(x, z, w)) for (let k = 0; k < 8; k++) {
      camera.position.set(x, elevation(x) + 2.6, z); camera.rotation.set(0, k * Math.PI / 4, 0); camera.updateMatrixWorld(); b.update(1000, new T.Vector3(x, 1.4 + elevation(x), z));
      const s = performance.now(); scene.onBeforeRender(null, scene, camera); sort = Math.max(sort, performance.now() - s); const c = cost(b.root); all.push(c.tris); top.draws = Math.max(top.draws, c.draws); if (c.tris > top.tris) Object.assign(top, { tris: c.tris, at: [x, z, k], each: c.each });
    }
    assert.equal(camera.far, VIEW.far); all.sort((p, q) => p - q);
    console.log(`${lowPower ? '手机' : '一般'}：最多 ${top.draws} 次、${top.tris | 0} 面（站在 ${top.at}），中位 ${all[all.length >> 1] | 0} 面；建 ${ms | 0} 毫秒，重排最久 ${sort.toFixed(1)} 毫秒；模型 ${loaded.size} 个 ${(bytes / 1024).toFixed(0)} KB（未压缩）`);
    if (process.env.VERBOSE) console.log([...top.each].sort((a, b) => b[1] - a[1]).map((e) => e.map((v) => (v | 0) || v).join(' ')).join(' | '));
    assert.ok(top.draws <= 71, `${top.draws} 次`); assert.ok(top.tris <= most, String(top.tris));
    const res = new Set(), freed = new Set(); b.root.traverse((o) => { for (const r of [o.geometry, o.material]) if (r) { res.add(r); r.addEventListener('dispose', () => freed.add(r)); } });
    b.dispose(); assert.equal(scene.children.length, 0); assert.equal(freed.size, res.size); assert.equal(scene.userData.ground, undefined);
  }
});

test('近细远粗：每一样东西在每个距离都有一种在画；镜头外的不画', () => {
  const camera = new T.PerspectiveCamera(55, 1.6, .12, VIEW.far), look = (x, y, z, to) => { camera.position.set(x, y, z); camera.lookAt(...to); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); built.field.update(camera, true); };
  look(0, 1200, 1, [0, 0, 0]); for (const k of built.field.kinds) if (k.meshes.at(-1).userData.to === Infinity) assert.ok(k.meshes.reduce((n, m) => n + m.count, 0) >= k.n, k.name); // 从高空看下来：一座不少
  look(0, 3, 205, [0, 3, 300]); const wall = built.field.kinds.find((k) => k.name === 'wall'); assert.equal(wall.meshes.reduce((n, m) => n + m.count, 0), 0); // 背对城
  look(0, 3, 150, [0, 3, 0]); const n = wall.meshes.map((m) => m.count); assert.ok(n[0] > 0 && n[1] > 0 && n[2] > 0, n.join()); assert.ok(n[0] + n[1] + n[2] < wall.n);
  built.dispose(); assert.equal(scene.children.length, 0);
});
