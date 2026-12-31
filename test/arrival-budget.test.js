// 刚进门的那一眼（#783）：每一处的面数、绘制次数有上限，连先画深度的替身（prepass.js）、人物、出口的光一起算，和网站上 __js.scene.debug.stats() 数的一样。
// 过了：先跑 node scripts/arrive-count.mjs <地图> --list 看花在哪里；真的值得才改这里的上限，并在提交里写为什么。
import './_browser-paths.js';
import test from 'node:test'; import assert from 'node:assert/strict';
import { PLACES } from '../scripts/build-stall.mjs'; import { SELF, arrive } from '../scripts/arrive-count.mjs';

const MOST = { high: [340000, 71], low: [200000, 71] }; // 一般、手机：[面, 绘制次数]
const OWN = { 'foguang/': { low: [204000, 71] } }; // 只准往下改。佛光寺手机：定上限那天（2026-12-31）就是 203,230 面，先照现状守住

for (const map of Object.keys(PLACES)) test(map + '：刚进门的那一眼不超过上限', async () => {
  for (const tier of ['high', 'low']) {
    const all = await arrive(map, tier === 'low'); assert.ok(all.length);
    for (const r of all) {
      const at = `${map}${r.from && ' 从 ' + r.from + ' 来'} ${tier}`, n = r.triangles + SELF.triangles, k = r.calls + SELF.calls, [faces, calls] = OWN[map + '/' + r.from]?.[tier] ?? MOST[tier];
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
