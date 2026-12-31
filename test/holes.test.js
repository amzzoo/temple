// 只有挡在镜头和人之间的才用会打网点的材质（public/scene3d/holes.js，#783）：挑漏了，人就会被挡住；挑多了只是慢。
import test from 'node:test'; import assert from 'node:assert/strict'; import './_browser-paths.js';
const T = await import('../public/vendor/three.module.min.js'), { blocker, cleave, createWhole, work } = await import('../public/scene3d/holes.js');
let s = 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, span = (a, b) => a + (b - a) * rnd();

test('碰得到那条线的一件不漏：和一点点查的比；离得远的大件也挑得出没碰到', () => {
  const g = new T.TorusGeometry(9, .5, 8, 40).rotateX(Math.PI / 2), p = g.attributes.position; g.computeBoundingSphere(); const peek = new T.Vector4(0, 0, 0, 1), b = blocker(peek, { hole: 2.15 }), v = new T.Vector3(), c = new T.Vector3(), M = new T.Matrix4(); let near = 0, free = 0;
  assert.equal(b.hits(g, M.toArray(), 0, 0, 0, 0, 9.5), (b.aim(new T.Vector3(0, 2.6, 6.5)), true), '还没登记好以前都算碰到'); while (work(50)); 
  for (let k = 0; k < 400; k++) {
    const eye = new T.Vector3(0, span(1, 4), 6.5).applyAxisAngle(new T.Vector3(0, 1, 0), rnd() * 6.28), size = span(.6, 2); M.compose(c.set(span(-20, 20), span(-3, 5), span(-20, 20)), new T.Quaternion().setFromEuler(new T.Euler(span(-.4, .4), rnd() * 6, 0)), new T.Vector3(size, size, size)); b.aim(eye);
    const way = eye.clone().negate(), l2 = way.lengthSq(); let real = false; for (let i = 0; i < p.count && !real; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M).sub(eye); const t = v.dot(way) / l2; real = t > 0 && t < .9 && v.addScaledVector(way, -t).length() < 2.15; }
    const got = b.hits(g, M.elements, 0, c.x, c.y, c.z, g.boundingSphere.radius * size); if (real) { near++; assert.ok(got, `第 ${k} 次挑漏了`); } else if (!got) free++;
  }
  assert.ok(near > 40 && free > 150, `${near} ${free}`); peek.w = 0; assert.equal(b.hits(g, M.elements, 0, 0, 0, 0, 9), false, '没有访客就不用挖');
});

test('镂空的三角形分出来：一个不多一个不少，顶点共用', () => {
  const g = new T.PlaneGeometry(1, 1, 4, 4), mark = Float32Array.from({ length: 25 }, (_, i) => (i < 5 ? 8 : 1)); g.setAttribute('mark', new T.BufferAttribute(mark, 1));
  const [whole, open] = cleave(g, (i) => mark[i] === 8); assert.equal(whole.index.count + open.index.count, g.index.count); assert.equal(open.index.count, 24); assert.ok(whole.index.array.every((i) => mark[i] !== 8)); assert.equal(whole.attributes.position, g.attributes.position);
  assert.deepEqual(cleave(g, () => false), [g, null]);
});

test('整批换材质：编译好以前照旧；挡住人时换回会挖洞的', () => {
  const peek = new T.Vector4(0, 0, 0, 1), root = new T.Group(), cut = new T.MeshBasicMaterial(), whole = new T.MeshBasicMaterial(), m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), cut, 1); root.add(m); m.setMatrixAt(0, new T.Matrix4().setPosition(0, 1, 40));
  const w = createWhole(peek), cam = new T.PerspectiveCamera(); w.add(m, whole); cam.position.set(0, 2.6, 6.5); cam.updateMatrixWorld(); w.run(cam); assert.equal(m.material, cut); root.children[1].userData.ready = true; w.run(cam); w.run(cam); assert.equal(m.material, whole); assert.equal(root.children[1].visible, false);
  m.setMatrixAt(0, new T.Matrix4().setPosition(0, 1, 3)); w.run(cam); assert.equal(m.material, cut);
});

test('没有 discard 的那几种真的一句都没有（忉利天的 solid、地面，他化自在天的 WHOLE）', async () => {
  const { materials } = await import('../public/scene3d/traya-look.js'), { createFinish } = await import('../public/scene3d/finish.js'), v = { value: new T.Vector4() }, mats = materials({ fin: createFinish({ renderer: null, lowPower: false }), tex: {}, peek: v, clock: v, area: v });
  const code = (m) => { const o = { uniforms: {}, vertexShader: T.ShaderLib.standard.vertexShader, fragmentShader: T.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(o, null); return o.fragmentShader; }; for (const k of ['solid', 'ground']) assert.ok(!code(mats[k]).includes('discard'), k); assert.ok(code(mats.stone).match(/discard/g).length >= 4);
  const p = (await import('../public/scene3d/paranirmita-light.js')).materials({ peek: v, clock: v }, false); for (const k of ['whole', 'plain']) assert.ok(/#define WHOLE\n/.test(p[k].fragmentShader) && p[k].fragmentShader.replace(/#ifndef WHOLE[\s\S]*?#endif/, '').indexOf('discard') < 0, k);
});
