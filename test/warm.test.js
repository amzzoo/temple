// 换图不卡住（#758）：建场景分段让出、着色器先编译好再出现。真的画面用 scripts/shots/stall.mjs 量
import './_browser-paths.js';
import test from 'node:test'; import assert from 'node:assert/strict';
const T = await import('../public/vendor/three.module.min.js'), { arrivals, atOnce, pacer } = await import('../public/scene3d/warm.js');

test('分段做和一口气做结果一样；中间真的让出；离开了就停', async () => {
  function* job() { let n = 0; for (let i = 0; i < 6; i++) { const end = performance.now() + 5; while (performance.now() < end); n += i; yield; } return n; }
  let turns = 0; const t = setInterval(() => turns++, 0);
  assert.equal(await pacer(null, 4).run(job()), 15); clearInterval(t); assert.ok(turns >= 2, '让出 ' + turns);
  assert.equal(atOnce(job()), 15);
  const life = new AbortController(); life.abort(); await assert.rejects(pacer(life.signal).run(job()));
});

// 假的画笔：程序送去编译以后过 60 毫秒才好
function fakeRenderer() {
  const props = new Map(), sent = [], get = (m) => { if (!props.has(m)) props.set(m, {}); return props.get(m); };
  const send = (m) => { const p = get(m); if (p.__version === m.version) return; const at = performance.now() + 60, prog = { program: {}, isReady: () => performance.now() > at, getUniforms() {}, getAttributes() {} }; p.programs = new Map([[m.version, prog]]); p.currentProgram = prog; p.__version = m.version; sent.push(m); };
  return { sent, extensions: { has: () => true }, shadowMap: { enabled: false }, properties: { get }, info: { programs: [] }, render() {}, getDrawingBufferSize: (v) => v.set(4, 4), copyFramebufferToTexture() {}, getRenderTarget: () => null, setRenderTarget() {}, compile: (g) => g.traverse((o) => [o.material].flat().forEach(send)) };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const mesh = (scene, m, z = 0) => { const o = new T.Mesh(new T.BoxGeometry(), m); o.position.z = z; scene.add(o); o.updateMatrixWorld(); return o; };
const setup = () => { const r = fakeRenderer(), scene = new T.Scene(), life = new AbortController(), camera = new T.PerspectiveCamera(); return { r, scene, life, camera, come: arrivals(r, scene, camera, { signal: life.signal }) }; };
const until = async (come, r, ok) => { for (let i = 0; i < 200 && !ok(); i++) { come.frame(() => {}); await wait(10); } assert.ok(ok()); };

test('先要的先出来；其余编译好了、场景说可以了才出现，近的先；全部到齐会说', async () => {
  const { r, scene, life, come } = setup(), ground = mesh(scene, new T.MeshStandardMaterial());
  await come.first([ground]); come.frame(() => {}); assert.equal(ground.layers.mask, 1);
  const far = Array.from({ length: 12 }, () => mesh(scene, new T.MeshBasicMaterial(), -500)), near = mesh(scene, new T.MeshLambertMaterial(), -5);
  come.frame(() => {}); assert.equal(near.layers.mask, 0); assert.ok(near.visible, '不动别人管的 visible');
  await wait(300); come.frame(() => {}); assert.equal(near.layers.mask, 0, '场景还没说可以'); assert.ok(r.sent.indexOf(near.material) < r.sent.indexOf(far.at(-1).material), '近的先编译');
  come.open(); await until(come, r, () => near.layers.mask === 1); assert.ok(far.some((o) => o.layers.mask === 0), '一批最多十件');
  let all = false; come.all.then(() => { all = true; }); await until(come, r, () => all); assert.ok(far.every((o) => o.layers.mask === 1)); life.abort();
});

test('场景没说可以以前：后来建的就算材质编译过也先藏着，一组不会先出来半座；late 的最后', async () => {
  const { r, scene, life, come } = setup(), stone = new T.MeshStandardMaterial(), road = mesh(scene, stone); await come.first([road]);
  const inner = mesh(scene, stone), body = mesh(scene, new T.MeshLambertMaterial()), tree = mesh(scene, new T.MeshBasicMaterial()); inner.userData.together = body.userData.together = 'tower'; tree.userData.late = 400;
  const rest = Array.from({ length: 12 }, () => mesh(scene, stone, -90)); come.frame(() => {}); assert.equal(road.layers.mask, 1); assert.equal(inner.layers.mask, 0); await wait(300); come.frame(() => {}); assert.equal(inner.layers.mask, 0);
  come.open(); let split = false; await until(come, r, () => { split ||= inner.layers.mask !== body.layers.mask; return body.layers.mask === 1; }); assert.ok(!split); assert.equal(tree.layers.mask, 0); await until(come, r, () => tree.layers.mask === 1); assert.ok(rest.every((o) => o.layers.mask === 1)); life.abort();
});

test('一组的要一起出现；新的灯编译好才亮', async () => {
  const { r, scene, life, come } = setup(); await come.first([mesh(scene, new T.MeshStandardMaterial())]); come.open();
  const g = new T.Group(); g.userData.together = true; scene.add(g); const a = mesh(g, new T.MeshBasicMaterial()), b = mesh(g, new T.MeshNormalMaterial()), lamp = new T.PointLight(); scene.add(lamp);
  come.frame(() => {}); assert.equal(lamp.layers.mask, 0); let split = false; await until(come, r, () => { split ||= a.layers.mask !== b.layers.mask; return a.layers.mask === 1; }); assert.ok(!split); await wait(200); assert.equal(lamp.layers.mask, 1); life.abort();
});

test('已经在画的换着色器：一直看得见，用替身编译好才换', async () => {
  const { r, scene, life, come } = setup(), wall = mesh(scene, new T.MeshStandardMaterial()); await come.first(); come.open();
  const was = wall.material.version; wall.material.needsUpdate = true; come.frame(() => {});
  assert.equal(wall.layers.mask, 1); assert.equal(wall.material.version, was, '还用旧的画'); assert.ok(r.sent.at(-1) !== wall.material);
  await wait(300); assert.ok(wall.material.version > was); life.abort();
});

test('没有这个扩展：不藏、不等，照旧', async () => {
  let drew = 0; const come = arrivals({ extensions: { has: () => false } }, new T.Scene(), null); await come.first(); come.frame(() => drew++); come.open(); await come.all; assert.equal(drew, 1);
});

test('分批来的：着色器地面用过的，不排在还在编译的后面；已经在画的换样子，盖着旧的画面化开，还没画过就直接换', async () => {
  const { r, scene, life, come } = setup(), stone = new T.MeshStandardMaterial(), road = mesh(scene, stone); let k = 0; come.change(() => k++); assert.equal(k, 1); await come.first([road]); come.open(false);
  const slow = new T.MeshLambertMaterial(), send = r.compile; r.compile = (o, ...a) => { send(o, ...a); o.traverse((x) => { if (x.material === slow) for (const p of r.properties.get(slow).programs.values()) p.isReady = () => false; }); }; // 一直编译不好的一件，离得更近
  const leaf = mesh(scene, slow, -2), hall = mesh(scene, stone, -90); come.frame(() => {}); assert.equal(hall.layers.mask, 1); assert.equal(leaf.layers.mask, 0);
  await wait(500); assert.ok(!come.crossfade.on); let drew = 0; come.change(() => { assert.equal(drew, 1, '旧的先画一次'); k++; }); assert.equal(k, 1); come.frame(() => drew++); assert.equal(k, 2); assert.equal(drew, 2); assert.ok(come.crossfade.on); life.abort();
});
