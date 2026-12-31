// 刚进门的那一眼（#783）：每一处的面数、绘制次数有上限，连人物、访客自己、出口的光一起算。
// 面数不含先画深度的那一遍（prepass.js）：那一遍重复的面不设上限，省得比花得多就留着，以毫秒为准；含深度的数印出来看，和网站上 __js.scene.debug.stats() 数的一样。绘制次数是连深度一起的。
// 过了：先跑 node scripts/arrive-count.mjs <地图> --list 看花在哪里；真的值得才改这里的上限，并在提交里写为什么。
import './_browser-paths.js';
import test from 'node:test'; import assert from 'node:assert/strict';
import { PLACES } from '../scripts/build-stall.mjs'; import { SELF, arrive } from '../scripts/arrive-count.mjs';

const MOST = { high: [340000, 71], low: [200000, 71] }; // 一般、手机：[面, 绘制次数]
const OWN = { 'foguang/': { low: [204000, 71] } }; // 只准往下改。佛光寺手机没有先画深度，定上限那天（2026-12-31）就是 203,230 面，先照现状守住

for (const map of Object.keys(PLACES)) test(map + '：刚进门的那一眼不超过上限', async (t) => {
  for (const tier of ['high', 'low']) {
    const all = await arrive(map, tier === 'low'); assert.ok(all.length);
    for (const r of all) {
      const at = `${map}${r.from && ' 从 ' + r.from + ' 来'} ${tier}`, depth = r.list.reduce((s, o) => s + (o.depth ? o.faces : 0), 0), n = Math.round(r.triangles - depth) + SELF.triangles, k = r.calls + SELF.calls, [faces, calls] = OWN[map + '/' + r.from]?.[tier] ?? MOST[tier]; t.diagnostic(`${at}：${n} 面，连深度 ${n + depth} 面、${k} 次`);
      assert.ok(r.calls > 5 && r.triangles > 5000, at + '：没有画出来'); assert.ok(n <= faces, `${at}：${n} 面，上限 ${faces}`); assert.ok(k <= calls, `${at}：${k} 次绘制，上限 ${calls}`);
    }
  }
});

test('须弥山一百米外的那一档：比「远」的省三成以上，大小、颜色、明暗照旧，三角形没有绕反', async () => {
  const T = await import('../public/vendor/three.module.min.js'), fs = await import('node:fs'), { unpackTight } = await import('../public/scene3d/sumeru-forms.js'), { tiny } = await import('../public/scene3d/sumeru-tiny.js');
  const b = fs.readFileSync(new URL('../public/models/sumeru-kit.bin', import.meta.url)), kit = unpackTight(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), small = tiny(kit), v = [0, 1, 2].map(() => new T.Vector3()), n = new T.Vector3(), m = new T.Vector3();
  const look = (g) => { const { position: p, normal, color } = g.attributes, ix = g.index.array; let area = 0, shade = 0, bad = 0; for (let i = 0; i < ix.length; i += 3) { v.forEach((q, k) => q.fromBufferAttribute(p, ix[i + k])); n.copy(v[1]).sub(v[0]).cross(m.copy(v[2]).sub(v[0])); const a = n.length() / 2; area += a; m.set(0, 0, 0); for (let k = 0; k < 3; k++) { m.x += normal.getX(ix[i + k]); m.y += normal.getY(ix[i + k]); m.z += normal.getZ(ix[i + k]); shade += a * color.getX(ix[i + k]) / 3; } if (n.dot(m) < 0) bad++; } g.computeBoundingBox(); return { faces: ix.length / 3, area, shade: shade / area, bad, size: g.boundingBox.getSize(new T.Vector3()) }; };
  for (const [k, from] of [['strip', 'strip'], ['tala', 'talaFar'], ['scent', 'scentFar']]) {
    const was = look(kit.get(from)), now = look(small[k]); assert.equal(now.bad, 0, k); assert.ok(now.faces <= was.faces * .7, `${k} ${now.faces}/${was.faces}`);
    assert.ok(Math.abs(now.area / was.area - 1) < .05 && Math.abs(now.shade / was.shade - 1) < .08, `${k} ${JSON.stringify([was, now])}`); for (const a of ['x', 'y', 'z']) assert.ok(Math.abs(now.size[a] - was.size[a]) < .5, k + a);
  }
});

test('须弥山的三档照距离换，换的时候两档一起淡，不会忽然换；远处那一档不和「远」的重复画', async () => {
  const T = await import('../public/vendor/three.module.min.js'), { createField } = await import('../public/scene3d/sumeru-field.js'), box = () => { const g = new T.BoxGeometry(); g.computeBoundingSphere(); return g; }, group = new T.Group(), field = createField(group);
  field.add({ name: 'a', items: [{ m: new T.Matrix4() }], near: box(), far: box(), tiny: box(), radius: 20, reach: 100, material: new T.MeshBasicMaterial() });
  const cam = new T.PerspectiveCamera(55, 1.6, .1, 900), [near, far, tiny] = group.children, at = (z) => { cam.position.set(0, 0, z); cam.updateMatrixWorld(); field.update(cam, cam.position); return [near, far, tiny].map((o) => (o.count ? [...o.geometry.attributes.pair.array.slice(2, 4)] : 0)); };
  assert.deepEqual(at(10), [[20, -1], 0, 0]); assert.deepEqual(at(23), [[20, -1], [20, 1], 0]); assert.deepEqual(at(60), [0, [20, 1], 0]); assert.deepEqual(at(103), [0, [100, -1], [100, 1]]); assert.deepEqual(at(150), [0, 0, [100, 1]]); field.dispose(); assert.equal(group.children.length, 0);
});

test('须弥山：站在台上，只有整件都被台面挡住的才不画；露出一点就照画', async () => {
  const T = await import('../public/vendor/three.module.min.js'), { behind } = await import('../public/scene3d/sumeru-field.js'), { DECKS, groundGeometry, layout } = await import('../public/scene3d/sumeru-forms.js'), eye = new T.Vector3(0, 123, -488), ground = new T.Mesh(groundGeometry(), new T.MeshBasicMaterial({ side: T.DoubleSide })), ray = new T.Raycaster(), p = new T.Vector3(); ground.updateMatrixWorld();
  let hid = 0, seen = 0; for (const [i, o] of layout().entries()) { const e = o.m.elements, c = new T.Vector3(e[12], e[13] + 3, e[14]); if (!behind(DECKS, eye, c, 5)) { seen++; continue; } hid++; if (i % 9) continue; for (const d of [[0, 5, 0], [5, 0, 0], [-5, 0, 0], [0, 0, 5], [0, 0, -5]]) { p.set(...d).add(c).sub(eye); ray.set(eye, p.clone().normalize()); ray.far = p.length(); assert.ok(ray.intersectObject(ground).length, `${o.part} 其实看得到 ${c.toArray()}`); } }
  assert.ok(hid > 600 && seen > 100, `${hid} ${seen}`); assert.equal(behind(DECKS, new T.Vector3(0, 4, 30), new T.Vector3(0, 0, -60), 3), false, '在海边：台面在头顶，挡不住'); assert.equal(behind([{ half: 10, z0: 0, z1: -20, y: 10 }], new T.Vector3(0, 12, -10), new T.Vector3(0, 7, 6), 2), false, '头露在外面');
});
