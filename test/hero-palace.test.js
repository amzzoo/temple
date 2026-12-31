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
test('宝宫：镜头停下 0.3 秒以内，换到一半的都换完，不留网点；再走动又慢慢换', () => {
  const g = PALACE.buildHero(T, false, { made: palaceCarve.carve(false, 32) }), eye = new T.Vector3(TOWER.x + 20, 40, TOWER.z + 48), half = () => g.children.reduce((n, o) => { const a = o.geometry.attributes.iC; for (let i = 0; i < o.geometry.instanceCount; i++) { const w = Math.abs(a.getW(i)) % 1; if (w > 1e-6) n++; } return n; }, 0); g.position.copy(PALACE.SPOT);
  let t = 0; for (let i = 0; i < 60; i++) { eye.x -= .1; g.userData.update(eye, t += 16); } assert.ok(half() > 0, '走动时有换到一半的'); // 每秒 6 米
  for (let i = 0; i * 16 <= PALACE.SETTLE + 16; i++) g.userData.update(eye, t += 16); assert.equal(half(), 0); assert.ok(PALACE.SETTLE <= 300);
  for (let i = 0; i < 30; i++) { eye.x -= .1; g.userData.update(eye, t += 16); } assert.ok(half() > 0); g.userData.dispose();
});

// ---------- 栏楯接进忉利天（traya-rail-far.js） ----------
const FAR = await import(S3 + 'traya-rail-far.js'), { ROWS, buildTrayastrimsa } = await import('../shared/trayastrimsa.js'), { walkable } = await import('../shared/room.js'), { heroUniforms, HERO_FRAG, HERO_VERT } = await import(S3 + 'near-far.js'), { planting, treeCrown, treeWood } = await import(S3 + 'traya-plants.js');
const { carve: treeCarve } = await import(S3 + 'tree-carve.js'), spots = FAR.railRows(), placed = (b, x, y, z) => { const c = Math.cos(b.turn), s = Math.sin(b.turn), X = x * b.len / 4; return [b.x + X * c + z * s, b.y + y, b.z - X * s + z * c]; };
test('行树外圈的栏楯：一圈接得上，细的、粗的都不伸进能走的地方，不碰树和别的墙，罗网在头顶以上', () => {
  const w = buildTrayastrimsa(), others = Object.entries(w.blocks).filter(([k, p]) => !k.startsWith('row') && p.length === 4).map(([, p]) => [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))]);
  const far = FAR.railFar().attributes.position, shapes = [far.array, ...[false, true].flatMap((low) => { const { rail, net, post } = railCarve.carve(low, 32).parts; return [rail.position, net.position, post.position.map((v, i) => (i % 3 ? v : v - 2))]; })]; let top = 0, low = 9;
  for (const a of shapes) for (let i = 0; i < a.length; i += 3) { top = Math.max(top, a[i + 1]); if (Math.abs(a[i]) < 1.6 && a[i + 1] > 1.6) low = Math.min(low, a[i + 1]); }
  assert.ok(low + FAR.BASE > 2.5, `网底离地 ${low + FAR.BASE}`);
  for (const b of spots) { const own = ROWS.some(([x, z, hx, hz]) => shapes.every((a) => { for (let i = 0; i < a.length; i += 21) { const [X, , Z] = placed(b, a[i], a[i + 1], a[i + 2]); if (Math.abs(X - x) > hx || Math.abs(Z - z) > hz) return false; } return true; })); assert.ok(own, `${b.x},${b.z} 伸出了行树那一块`); assert.ok(!walkable(b.x, b.z, w)); assert.ok(others.every(([x0, x1, z0, z1]) => b.x < x0 || b.x > x1 || b.z < z0 || b.z > z1)); }
  spots.forEach((b, i) => { const q = placed(b, 2, 0, 0), next = spots.some((o) => { const p = placed(o, -2, 0, 0); return Math.hypot(p[0] - q[0], p[2] - q[2]) < 1e-6; }); assert.ok(next, `第 ${i} 格后面断了`); });
  // 树：贴着台面的根尖以上、罗网以下，干、根、枝、叶离树多远（照每一棵的大小和转角）；碰不到栏楯的里面（离中线 .2）
  let reach = 0; const inside = FAR.OUT - .2, all = [treeCrown(2), treeCrown(1), treeWood(2), treeWood(1)].map((g) => g.attributes.position.array), hero = treeCarve(false, 'row', 32); all.push(hero.parts.wood.position, ...Object.values(hero.crowds).map((c) => Float32Array.from({ length: c.at.length / 16 * 3 }, (_, i) => c.at[Math.floor(i / 3) * 16 + 12 + i % 3])));
  for (const t of planting(false).trees) { const long = ROWS.find(([x, z, hx, hz]) => Math.abs(t.x - x) <= hx && Math.abs(t.z - z) <= hz), c = Math.cos(t.r) * t.s, s = Math.sin(t.r) * t.s, wide = long[2] > long[3]; for (const a of all) for (let i = 0; i < a.length; i += 3) { const y = a[i + 1] * t.s; if (y < .16 || y > top) continue; reach = Math.max(reach, Math.abs(wide ? a[i + 2] * c - a[i] * s : a[i] * c + a[i + 2] * s)); } }
  assert.ok(reach < inside, `树伸到 ${reach}，栏楯里面 ${inside}`);
});
test('走近换上的几格：各换各的，画三次，面数不多报', () => {
  const fade = { uniforms: heroUniforms(), vert: HERO_VERT, frag: HERO_FRAG }, kit = RAIL.load(T, { slots: 8, made: railCarve.carve(false, 32), fade }); assert.equal(kit.meshes.length, 3); assert.equal(FAR.RAIL_TINT.length, RAIL.PAIRS.length);
  for (const m of kit.meshes) { assert.ok(m.material.vertexShader.includes('heroAt=iAt.xyz') && m.material.vertexShader.includes('#ifdef HERO')); assert.ok('HERO' in m.material.defines); }
  const near = spots.slice(3, 9); kit.place(near); for (const m of kit.meshes) { assert.equal(m.geometry.instanceCount, 6); assert.ok(m.visible); for (const b of near) assert.ok(m.geometry.boundingSphere.containsPoint(new T.Vector3(b.x, b.y + 2, b.z))); }
  assert.ok(kit.meshes.reduce((n, m) => n + m.geometry.index.count / 3 * 6, 0) <= 18000); kit.place([]); assert.ok(kit.meshes.every((m) => !m.visible)); kit.dispose();
});
test('栏楯很轻，不占「同时最多两件」的名额；面数照样算', async () => {
  const { createHeroes } = await import(S3 + 'hero.js'), rest = () => new Promise((r) => setTimeout(r, 5)), one = (key, x, over) => ({ key, spots: [{ x, y: 0, z: 0, boxes: [[x, 0, 0, .1, .1, .1]] }], preload: 40, near: 10, far: 14, free: 60, tiers: { hero: { slots: 1, faces: 1000 }, mid: { slots: 1, faces: 200 } }, load: async () => ({ meshes: [], place() {}, dispose() {} }), ...over });
  const run = async (most) => { const h = createHeroes({ root: new T.Scene(), most }); h.add(one('栏', 0, { light: true })); for (const i of [1, 2, 3]) h.add(one('k' + i, i)); await rest(); for (let i = 0; i < 400; i++) { h.update(i * 16, { x: 0, y: 0, z: 0 }); if (i % 10 === 0) await rest(); } const out = h.state().map((s) => (s.state === 'ready' ? s.tier : '-')).join(); h.dispose(); return out; };
  assert.equal(await run(5000), 'hero,hero,hero,-'); const tight = (await run(2100)).split(',').reduce((n, k) => n + ({ hero: 1000, mid: 200 }[k] ?? 0), 0); assert.ok(tight <= 2100, `${tight} 面`);
  const h = createHeroes({ root: new T.Scene() }); h.add(one('栏', 0, { light: true })); h.add(one('树', 1)); await rest(); let t = 0; for (const ms of [16, 40]) for (let i = 0; i < 300; i++) { h.update(t += ms, { x: ms === 16 && i < 100 ? 30 : 0, y: 0, z: 0 }); if (i % 10 === 0) await rest(); } assert.deepEqual(h.state().map((s) => s.tier), ['hero', 'mid'], '画面变慢，降重的那件'); h.dispose();
});
test('只露出一头的一格也算看得到：镜头站在栏楯旁边，眼前那几格都是细的', async () => {
  const { VIEW } = await import(S3 + 'trayastrimsa-scene.js'), { createHeroes } = await import(S3 + 'hero.js'), rest = () => new Promise((r) => setTimeout(r, 5)), got = [], h = createHeroes({ root: new T.Scene() }), cam = new T.PerspectiveCamera(60, 1.7, .1, 500), view = new T.Frustum(); let t = 0;
  h.add({ key: '栏', light: true, near: 9, far: 13, preload: 32, free: 44, fade: 100, tiers: { hero: { slots: 6, faces: 18000 } }, load: async () => ({ meshes: [], place(s) { got.splice(0, 99, ...s); }, dispose() {} }), spots: spots.map((b) => ({ ...b, mid: 1.8, size: 2.9, boxes: [[b.x, b.y, b.z, .05, .05, .05]] })) }); await rest();
  for (const [x, z, tx, tz, ty] of [[150, 30, 137, 45], [-5.2, 68, -9.6, 60], [-6.6, 64, -9, 61.5]].flatMap((v) => [1, 2.2, 4, 6].map((y) => [...v, y]))) { // 镜头、看哪里（前面看出过不对的那几处）
    Object.assign(cam, VIEW, { fov: 60 }); cam.updateProjectionMatrix(); cam.position.set(x, 2.6, z); cam.lookAt(tx, ty, tz); cam.updateMatrixWorld(); for (let i = 0; i < 300; i++) { h.update(t += 16, { x, y: 0, z }, cam); if (i % 10 === 0) await rest(); }
    view.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const seen = spots.map((b) => [Math.hypot(b.x - x, b.z - z), b]).filter(([d, b]) => d < 4.5 && [-1.8, -.9, 0, .9, 1.8].some((u) => [.6, 1.8, 3].some((y) => view.containsPoint(new T.Vector3(...placed(b, u, y, 0)))))).slice(0, 6);
    assert.ok(seen.length && got.length === 6, `${seen.length} ${got.length}`); for (const [d, b] of seen) assert.ok(got.some((g) => g.x === b.x && g.z === b.z), `${x},${z}：${d.toFixed(1)} 米外的一格还是粗的`);
  }
  h.dispose();
});
