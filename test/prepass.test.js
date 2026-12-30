// 先画深度（#762）：替身和本尊同一个形状、同样的洞，编译好了才用；用上以后本尊不写深度，画完放回来
import './_browser-paths.js';
import test from 'node:test'; import assert from 'node:assert/strict';
import { PLACES, stubs, blank } from '../scripts/build-stall.mjs'; import { setWorld } from '../shared/rules.js';
const T = await import('../public/vendor/three.module.min.js'), { prepass, depthOf, hollow, wake } = await import('../public/scene3d/prepass.js');
const holes = (s) => (s.match(/\bdiscard\b/g) ?? []).length;

test('只写深度的着色器：洞一个不少，颜色不算；自己加的 defines 还在', () => {
  const m = new T.MeshStandardMaterial(); m.defines.SOFT = 1; m.customProgramCacheKey = () => 'k';
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'if(vX>1.) discard;'); };
  const d = depthOf(m), s = { fragmentShader: T.ShaderLib.standard.fragmentShader, uniforms: {} }; d.onBeforeCompile(s);
  assert.equal(d.defines.SOFT, 1); assert.equal(d.colorWrite, false); assert.equal(d.customProgramCacheKey(), 'depth-k'); assert.equal(holes(s.fragmentShader), 1); assert.ok(!s.fragmentShader.includes('lights_fragment'), '灯光那一段截掉');
  const own = hollow('varying vec2 u; void main(){ if(u.x>1.) discard; gl_FragColor=vec4(u,1.,1.);\n#include <colorspace_fragment>\n}'); assert.equal(holes(own), 1); assert.match(own, /void shade\(\)/); assert.equal((own.match(/gl_FragColor/g) ?? []).length, 1, '只在最后写一次');
  assert.match(hollow('void main() { gl_FragColor=vec4(1.); }', true), /unseen\.a\)/, '边缘照覆盖率的，深度也照同一个 alpha');
  const late = hollow('void main() {\n#include <alphahash_fragment>\nif(a>1.) discard; }'); assert.ok(late.includes('if(a>1.) discard'), '后面还有洞就不截');
});

test('替身：没编译好以前不出来；用上以后显隐、个数跟着本尊；边缘交给反锯齿的画的时候不写深度，画完放回来', () => {
  const root = new T.Group(), m = new T.MeshLambertMaterial(), a = new T.InstancedMesh(new T.BoxGeometry(), m, 5), sky = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial({ depthWrite: false })), glass = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial({ transparent: true })); root.add(a, sky, glass);
  const p = prepass(root), twin = root.children.at(-1); assert.equal(p.count, 1, '天、透明的不做'); assert.ok(twin.userData.depthOnly && twin.isInstancedMesh && twin.geometry === a.geometry && twin.instanceMatrix === a.instanceMatrix);
  assert.equal(twin.visible, false); a.onBeforeRender(); assert.equal(m.depthWrite, true, '替身还没好：照旧'); wake(root); assert.equal(twin.visible, true);
  a.onBeforeRender(); assert.equal(m.depthWrite, true, '照旧写深度'); a.count = 2; assert.equal(twin.count, 2); a.layers.mask = 0; assert.equal(twin.layers.mask, 0, '还藏着的，替身也藏着'); a.visible = false; assert.equal(twin.visible, false);
  a.visible = true; a.computeBoundingSphere(); assert.equal(twin.boundingSphere, a.boundingSphere); a.material = new T.MeshLambertMaterial(); assert.equal(twin.visible, false, '换了材质就不用替身'); p.dispose(); assert.equal(root.children.length, 3);
  const soft = new T.MeshLambertMaterial({ alphaToCoverage: true }), b = new T.Mesh(new T.BoxGeometry(), soft); root.add(b); prepass(b); b.onBeforeRender(); assert.equal(soft.depthWrite, true, '替身还没好：照旧'); wake(root); b.onBeforeRender(); assert.equal(soft.depthWrite, false); b.onAfterRender(); assert.equal(soft.depthWrite, true);
});

for (const map of ['sumeru', 'trayastrimsa']) test(map + '：每个替身的洞一个不少，排在天和远景后面；离开时放干净', async () => {
  stubs(); setWorld({ map }); const { buildScene } = await import(`../public/scene3d/${PLACES[map]}.js`), scene = new T.Scene(), life = new AbortController(), b = await buildScene({ scene, renderer: blank(), lowPower: false, signal: life.signal }); assert.ok(b.prepass);
  const p = prepass(scene, b.prepass), twins = [], seen = new Set(); scene.traverse((o) => { if (o.userData.depthOnly) twins.push(o); }); assert.ok(twins.length > 10 && twins.length === p.count);
  const code = (m) => { if (m.isShaderMaterial) return m.fragmentShader; const s = { uniforms: {}, vertexShader: T.ShaderLib.standard.vertexShader, fragmentShader: T.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(s, blank()); return s.fragmentShader; };
  for (const t of twins) { const o = Object.getPrototypeOf(t), k = o.material; assert.ok(o.renderOrder > t.renderOrder); if (seen.has(k)) continue; seen.add(k); assert.ok(holes(code(t.material)) >= holes(code(k)), o.name + ' ' + k.name); if (k.defines) assert.deepEqual(t.material.defines, k.defines); }
  scene.traverse((o) => { if (o.material && o.renderOrder < -4) assert.ok(o.name.startsWith('backdrop') || !o.material.depthWrite, '排在替身前面的不写深度，或会自己清掉：' + o.name); });
  p.dispose(); scene.traverse((o) => assert.ok(!o.userData.depthOnly)); b.dispose(); life.abort();
});
