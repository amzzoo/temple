// 天上各处共用的收工（#712）：倒角、圆滑法线、凹处压暗、纹理
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
const T = await import('../public/vendor/three.module.min.js');
const { chamferBox, polish, createFinish, finishTexture, dress } = await import('../public/scene3d/finish.js');

const mesh = (faces, col = [.5, .5, .5]) => {
  const p = [], c = [], n = []; for (const [a, b, d, e] of faces) for (const q of [a, b, d, a, d, e]) { p.push(...q); c.push(...col); n.push(0, 1, 0); }
  const g = new T.BufferGeometry(); for (const [k, v] of [['position', p], ['color', c], ['normal', n]]) g.setAttribute(k, new T.Float32BufferAttribute(v, 3)); return g;
};
const cross = ([a, b, c]) => new T.Vector3(...b).sub(new T.Vector3(...a)).cross(new T.Vector3(...c).sub(new T.Vector3(...a)));

test('倒角的盒子：每一面朝外，外形尺寸不变，体积只少一点', () => {
  for (const [r, bottom, faces] of [[.1, true, 26], [.1, false, 17], [0, true, 6]]) {
    const list = chamferBox(-1, 0, -2, 1, 3, 2, r, bottom), all = list.flat(); assert.equal(list.length, faces);
    for (let i = 0; i < 3; i++) { assert.equal(Math.min(...all.map((q) => q[i])), [-1, 0, -2][i]); assert.equal(Math.max(...all.map((q) => q[i])), [1, 3, 2][i]); }
    for (const q of list) { const m = q.reduce((s, v) => s.add(new T.Vector3(...v)), new T.Vector3()).divideScalar(4).sub(new T.Vector3(0, 1.5, 0)); assert.ok(cross(q).dot(m) > 0); }
  }
});

test('圆滑法线：圆的地方匀过去，直角留住；大面照旧平', () => {
  const box = polish(mesh(chamferBox(0, 0, 0, 2, 2, 2, 0, true)), { shade: 0 }), N = box.attributes.normal; assert.equal(N.count, 24);
  for (let i = 0; i < N.count; i++) assert.ok(Math.abs(Math.max(Math.abs(N.getX(i)), Math.abs(N.getY(i)), Math.abs(N.getZ(i))) - 1) < 1e-5);
  const round = [], n = 16; for (let i = 0; i < n; i++) { const P = (k, y) => [Math.cos(k / n * Math.PI * 2), y, Math.sin(k / n * Math.PI * 2)]; round.push([P(i + 1, 0), P(i, 0), P(i, 1), P(i + 1, 1)]); }
  const g = polish(mesh(round), { shade: 0 }), p = g.attributes.position, m = g.attributes.normal; assert.equal(p.count, 32); for (let i = 0; i < p.count; i++) assert.ok(p.getX(i) * m.getX(i) + p.getZ(i) * m.getZ(i) > .999);
});

test('凹处压暗：墙脚比墙上暗，自己发光的颜色不动；手机不细分', () => {
  const faces = () => [...chamferBox(-3, 0, -3, 3, .2, 3, 0), ...chamferBox(-3, .2, -3, 3, 4, -2.6, 0)];
  const g = polish(mesh(faces()), { ground: 0 }), p = g.attributes.position, c = g.attributes.color; let foot = 1, top = 0;
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i) + 2.6) < 1e-3) { if (p.getY(i) < .21) foot = Math.min(foot, c.getX(i)); if (p.getY(i) > 3.9) top = Math.max(top, c.getX(i)); }
  assert.ok(foot < top * .8, `${foot} ${top}`); assert.ok(top <= .5);
  const lit = polish(mesh(faces(), [2, 1.5, 1]), { ground: 0 }).attributes.color; for (let i = 0; i < lit.count; i++) assert.equal(lit.getX(i), 2);
  assert.equal(createFinish({ lowPower: true }).polish(mesh(faces()), { ground: 0 }).index.count, faces().length * 6);
});

test('纹理只做一张；材质叠在原来的着色器改动上，手机少取一次贴图', () => {
  assert.equal(finishTexture(), finishTexture());
  const shader = () => ({ uniforms: {}, vertexShader: T.ShaderLib.standard.vertexShader, fragmentShader: T.ShaderLib.standard.fragmentShader }), m = new T.MeshStandardMaterial(); let first = 0; m.onBeforeCompile = () => { first++; };
  const a = shader(); dress(m).onBeforeCompile(a); assert.equal(first, 1); assert.ok(a.uniforms.finTex.value.isTexture);
  for (const k of ['float roughnessFactor=finRough', 'finGold,finSilver*.92', 'finBend,0.', 'finEdge']) assert.ok(a.fragmentShader.includes(k), k); assert.ok(a.vertexShader.includes('finP=(modelMatrix'));
  const b = shader(), low = dress(new T.MeshStandardMaterial(), { low: true }); low.onBeforeCompile(b); assert.ok(b.fragmentShader.startsWith('#define FIN_LOW')); assert.notEqual(low.customProgramCacheKey(), m.customProgramCacheKey());
});
