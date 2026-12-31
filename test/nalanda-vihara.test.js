// 那烂陀寺的僧房院和大殿（#788）：照义净的记载，三层、每面九间、平顶；不占能走的地方。依据见 docs/sutra/places/nalanda.md
import './_browser-paths.js';
import test from 'node:test'; import assert from 'node:assert/strict';
import { buildWorld, HALL, COURT } from '../shared/world.js';
const T = await import('../public/vendor/three.module.min.js'), F = await import('../public/scene3d/vihara-form.js'), { createVihara, courtsOf, viharaBoxes } = await import('../public/scene3d/vihara.js'), { PLANTED, spots } = await import('../public/scene3d/vihara-yard.js');
const { V, KIND } = F, world = buildWorld();

test('四座院：东边的门朝西；三层，南北两面每层九扇门，屋顶是平的', () => {
  const places = courtsOf(world); assert.equal(places.length, 4);
  for (const p of places.filter((q) => q.side > 0)) assert.equal(world.blocks[p.id.replace('lecture', 'court') + 'Gate'][0][0] > 0, true);
  assert.equal(V.bays, 9); assert.equal(V.F.length, 3); assert.ok(V.R > 9 && V.R < 13);
  for (const depth of new Set(places.map((p) => p.depth))) {
    const { inside: big } = F.court(depth), doors = new Map();
    for (let i = 0; i < big.k.length; i += 3) if (big.k[i] === KIND.dark && big.n[i * 3 + 2] > .9) { const ys = [0, 1, 2].map((j) => big.p[(i + j) * 3 + 1]), y = Math.min(...ys); if (Math.max(...ys) - y > 1.9 && V.F.includes(y) && big.p[i * 3 + 2] < -12) { const xs = [0, 1, 2].map((j) => big.p[(i + j) * 3]), u = (Math.min(...xs) + Math.max(...xs)) / 2; doors.set(y + ':' + u.toFixed(1), y); } }
    for (const y of V.F) assert.equal([...doors.values()].filter((v) => v === y).length, 9, '第 ' + y + ' 米那层');
  }
});
test('人头顶以下没有东西伸进能走的地方', () => {
  const low = (m, wide, name) => { for (let i = 0; i < m.p.length; i += 3) { const [x, y, z] = m.p.slice(i, i + 3); if (y > .08 && y < 2.2) assert.ok(wide(x, z), `${name} ${[x, y, z].map((v) => v.toFixed(2))}`); } };
  for (const D of [24, 29]) { const { L, half } = V, c = F.court(D), ok = (x, z) => x <= .41 && x >= -.41 || Math.abs(x - L) <= .41 || x >= D - .41 && x <= D + .41 || Math.abs(Math.abs(z) - half) <= (x > L ? .51 : .41); low(c.big, ok, '院'); low(c.inside, ok, '院里'); low(c.fine, ok, '院细'); }
  const h = F.hall(HALL), ok = (x, z) => HALL.x1 - Math.abs(x) <= .57 && Math.abs(x) - HALL.x1 <= .41 || Math.abs(z - HALL.z0) <= .41 || Math.abs(z - HALL.z1) <= .41; low(h.big, ok, '殿'); low(h.fine, ok, '殿细');
});
test('一步一步建得完，换上以后每帧跑得动；面数在上限里；拆得干净', () => {
  const scene = new T.Scene(), v = createVihara(scene, world, { heightAt: (x, z) => .01 * Math.sin(x + z) }); let n = 0; while (!v.ready && n++ < 9999) { assert.equal(v.root.visible, false); v.step(); }
  assert.ok(v.ready && v.root.visible); v.update({ x: 36, y: 2, z: -4 }, new T.Color(1, 1, 1), 1, {});
  let faces = 0; for (const o of v.root.children) if (o.visible) faces += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.count ?? 1); assert.ok(faces < 200000, faces + ' 面'); assert.ok(v.root.children.length <= 28);
  const old = new T.MeshBasicMaterial(), ground = new T.Mesh(new T.PlaneGeometry(), old); v.lay(ground, true); assert.equal(ground.visible, false); v.lay(ground, false); assert.equal(ground.visible, true);
  assert.equal(Object.keys(PLANTED).length, 8); for (const s of spots(world).filter((q) => q.tree)) for (const g of [-35, -4]) assert.ok(Math.abs(s.z - g) > 5, s.id + ' 挡在院门前');
  v.dispose(); assert.equal(scene.children.length, 0); assert.ok(viharaBoxes(world).length > 40); assert.equal(COURT.d, V.half * 2);
});

test('院里的比丘：站在能走的地方，不穿墙、不踩井，动作接得上', async () => {
  const M = await import('../public/scene3d/nalanda-monks.js'), { buildWorld } = await import('../shared/world.js'), { WELL } = await import('../public/scene3d/vihara-life.js'), { inPolygon } = await import('../public/scene3d/effects-config.js'), w = buildWorld();
  const play = M.createPlay([{ side: 1, z: -4, x0: 28 }, { side: -1, z: -35, x0: 28 }], () => 0), wells = [[28 + WELL[0], -4 + WELL[1]], [-28 - WELL[0], -35 - WELL[1]]]; let last = null;
  for (let t = 0; t < 140; t += .1) { const r = play(t); assert.equal(r.monks.length, M.MONKS.length); assert.equal(r.things.length, M.THINGS.length);
    r.monks.forEach((m, i) => { const { x, z } = m.pose; assert.ok(!Object.values(w.blocks).some((p) => inPolygon(x, z, p)), `${i} ${x} ${z}`); for (const [a, b] of wells) assert.ok(Math.hypot(x - a, z - b) > .9, `井 ${i}`); if (last) assert.ok(Math.hypot(x - last[i][0], z - last[i][1]) < .15, `${i} 跳了 ${t}`); });
    last = r.monks.map((m) => [m.pose.x, m.pose.z]); }
});

{ const { MONKS, THINGS, createPlay } = await import('../public/scene3d/nalanda-monks.js'), { monksKeep } = await import('./_monks.js'), { buildWorld } = await import('../shared/world.js');
  monksKeep('那烂陀的院子', { MONKS, THINGS, FLAT: true, play: createPlay([{ side: 1, z: -4, x0: 28 }, { side: -1, z: -35, x0: 28 }], () => 0) }, { blocks: buildWorld().blocks, elevation: () => 0, whole: 110, spots: [[37, -6], [-37, -35]], skip: (i, k) => i === 1 && k.startsWith('yardWell') }); /* 第二位在井边打水，本来就挨着井 */ }

// 大殿檐下的齿饰一度被并进行尾注释，没有人发现：每一件都要真的摆上
test('那烂陀：四座院、大殿、塔、树、地，一件不少', async () => {
  const T = await import('../public/vendor/three.module.min.js'), { createVihara } = await import('../public/scene3d/vihara.js');
  const v = createVihara(new T.Scene(), world), names = () => v.root.children.map((o) => o.name); while (!v.ready) v.step(1e6);
  const want = [1, 2, 3, 4].flatMap((n) => ['walls', 'inside', 'fine', 'floor'].map((k) => `lecture${n}-${k}`)).concat('hall-walls', 'hall-fine', 'shrines', 'land', 'lawn', 'drift');
  assert.deepEqual(want.filter((n) => !names().includes(n)), []); v.dispose();
});
