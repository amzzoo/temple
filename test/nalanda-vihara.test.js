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
  let faces = 0; for (const o of v.root.children) if (o.visible) faces += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.count ?? 1); assert.ok(faces < 200000, faces + ' 面'); assert.ok(v.root.children.length <= 26);
  const old = new T.MeshBasicMaterial(), ground = new T.Mesh(new T.PlaneGeometry(), old); v.lay(ground, true); assert.equal(ground.material, v.soil); v.lay(ground, false); assert.equal(ground.material, old);
  assert.equal(Object.keys(PLANTED).length, 8); for (const s of spots(world).filter((q) => q.tree)) for (const g of [-35, -4]) assert.ok(Math.abs(s.z - g) > 5, s.id + ' 挡在院门前');
  v.dispose(); assert.equal(scene.children.length, 0); assert.ok(viharaBoxes(world).length > 40); assert.equal(COURT.d, V.half * 2);
});
