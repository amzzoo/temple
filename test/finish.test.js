// 天上各处共用的收工（#712）：倒角、圆滑法线、凹处压暗、纹理
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
const T = await import('../public/vendor/three.module.min.js');
const { chamferBox, polish, createFinish, finishTexture, fineTexture, dress, darken, FIN_UNPACK, CAST_GLSL, DETAIL_GLSL } = await import('../public/scene3d/finish.js');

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

test('压暗藏进属性：顶点不变多，颜色不动，解得回原来的数；墙脚比墙上暗（#783）', () => {
  const faces = () => [...chamferBox(-3, 0, -3, 3, .2, 3, 0), ...chamferBox(-3, .2, -3, 3, 4, -2.6, 0)];
  const make = (pack) => { const g = mesh(faces()); g.computeVertexNormals(); g.setAttribute('shine', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(.9), 1)); return polish(g, { ground: 0, ...(pack && { pack }) }); };
  const plain = make(), g = make(['shine', 0, 4]), s = g.attributes.shine, p = g.attributes.position, c = g.attributes.color; let foot = 1, top = 0;
  assert.equal(g.index.count, plain.index.count); assert.ok(p.count <= plain.attributes.position.count * 1.05);
  for (let i = 0; i < p.count; i++) {
    assert.equal(c.getX(i), .5); const k = Math.floor(s.getX(i) / 4 + .001), open = 1 - k / 127; assert.ok(Math.abs(s.getX(i) - k * 4 - .9) < 1e-3); assert.ok(open >= 0 && open <= 1);
    if (Math.abs(p.getZ(i) + 2.6) < 1e-3) { if (p.getY(i) < .21) foot = Math.min(foot, open); if (p.getY(i) > 3.9) top = Math.max(top, open); }
  }
  assert.ok(foot < top * .8, `${foot} ${top}`); assert.ok(FIN_UNPACK.includes('floor(v/s+.001)'));
});

test('近处的细纹只做一张，两层；平均是中间值，淡掉时颜色、法线都不跳（#783）', () => {
  const t = fineTexture(); assert.equal(t, fineTexture()); assert.ok(t.isDataArrayTexture); const { data, width, height, depth } = t.image; assert.equal(depth, 2);
  const n = width * height; for (let layer = 0; layer < depth; layer++) for (const [k, want, off] of [[0, [.454, .58][layer], .06], [1, [.211, .454][layer], .02], [2, .5, .02], [3, .5, .02]]) { let sum = 0; for (let i = 0; i < n; i++) sum += data[(layer * n + i) * 4 + k]; const mean = sum / n / 255; assert.ok(Math.abs(mean - want) < off, `第 ${layer} 层 ${k}：${mean}`); }
});

test('铸金：凹处、最亮处和高精度件同一条算式（#783）', async () => {
  const { readFileSync } = await import('node:fs'), hero = readFileSync(new URL('../public/scene3d/carve-material.js', import.meta.url), 'utf8');
  for (const k of ['smoothstep(.42,.8,', '(.45+.75*patina)', '.30,1.12']) { assert.ok(CAST_GLSL.replace(/\s/g, '').includes(k), k); assert.ok(hero.replace(/\s/g, '').includes(k), '高精度件改了，粗的要一起改：' + k); }
});

test('cast：认得花纹的凹处，高光照凹处减；不开的一个字不变（#783）', () => {
  const run = (o) => { const s = { uniforms: {}, vertexShader: T.ShaderLib.standard.vertexShader, fragmentShader: T.ShaderLib.standard.fragmentShader }, m = dress(new T.MeshStandardMaterial(), o); m.onBeforeCompile(s); return [s, m.customProgramCacheKey()]; };
  const [a, ka] = run({ cast: true }), [b, kb] = run({}); assert.notEqual(ka, kb); assert.ok(a.uniforms.finFine.value.isDataArrayTexture); assert.equal(b.uniforms.finFine, undefined);
  assert.ok(a.fragmentShader.includes('#define FIN_CAST')); assert.ok(a.fragmentShader.includes('indirectSpecular*=mix(1.,finOpen')); assert.ok(!b.fragmentShader.includes('indirectSpecular*=')); assert.ok(a.vertexShader.includes('finN=mat3(modelMatrix)*finN'));
});

test('柱子照写的法线从外面看：三角形绕反了也一样，朝外的一面不会整根算成凹处（#783）', () => {
  const tube = (turned) => { const f = [], n = 12, P = (k, y) => [Math.cos(k / n * Math.PI * 2) * .4, y, Math.sin(k / n * Math.PI * 2) * .4], N = []; for (let i = 0; i < n; i++) f.push(turned ? [P(i, 0), P(i + 1, 0), P(i + 1, 4), P(i, 4)] : [P(i, 0), P(i, 4), P(i + 1, 4), P(i + 1, 0)]);
    const g = mesh([...f, [[-4, 0, -4], [-4, 0, 4], [4, 0, 4], [4, 0, -4]]]), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); N.push(...(r < 1 ? [p.getX(i) / r, 0, p.getZ(i) / r] : [0, 1, 0])); } g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('shine', new T.Float32BufferAttribute(new Float32Array(p.count), 1));
    const out = polish(g, { pack: ['shine', 0], refine: 0, shade: 1 }), q = out.attributes; let sum = 0, c = 0; for (let i = 0; i < q.position.count; i++) if (q.position.getY(i) > 3) { assert.ok(q.normal.getX(i) * q.position.getX(i) + q.normal.getZ(i) * q.position.getZ(i) > 0); sum += 1 - q.shine.getX(i) / 254; c++; } return sum / c; };
  for (const turned of [false, true]) assert.ok(tube(turned) > .8, `${turned} ${tube(turned)}`);
});

test('做好的模型也能压暗：顶点、三角形一个不动，屋檐底下比屋顶上暗（#783）', () => {
  const g = mesh([...chamferBox(-3, 0, -3, 3, 3, 3, 0), ...chamferBox(-5, 3, -5, 5, 3.4, 5, 0)]); g.computeVertexNormals(); const before = [...g.attributes.position.array]; darken(g, { ground: 0 });
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color; assert.deepEqual([...p.array], before); let under = 1, top = 0;
  for (let i = 0; i < p.count; i++) { assert.ok(c.getX(i) <= .5 && c.getX(i) > .05); if (p.getY(i) > 3.3 && n.getY(i) > .9) top = Math.max(top, c.getX(i)); if (Math.abs(p.getY(i) - 3) < .01 && Math.abs(p.getX(i)) < 3.1 && Math.abs(n.getX(i)) > .9) under = Math.min(under, c.getX(i)); }
  assert.ok(top > .48 && under < top * .7, `${top} ${under}`);
});

test('细纹一个点只取一次图，远处不取：先挑好座标再取（写成三选一会三次都取，忉利天每格慢 3 毫秒，#783）', () => {
  assert.equal(DETAIL_GLSL.match(/texture(Grad|2D|Lod)?\(/g).length, 1); assert.ok(/if\(far<[^)]+\)\{[^}]*textureGrad\(/.test(DETAIL_GLSL));
});
