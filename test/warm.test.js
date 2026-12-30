// 换图不卡住（#758）：建场景分段让出、着色器先编译好再出现。真的画面用 scripts/shots/stall.mjs 量
import './_browser-paths.js';
import test from 'node:test'; import assert from 'node:assert/strict';
const T = await import('../public/vendor/three.module.min.js'), { atOnce, lateGuard, pacer, warm } = await import('../public/scene3d/warm.js');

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
  return { sent, extensions: { has: () => true }, shadowMap: { enabled: false }, properties: { get }, info: { programs: [] }, compile: (g) => g.traverse((o) => [o.material].flat().forEach(send)) };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('晚到的东西先藏着，编译好了才出来；已经在画的换着色器时一直看得见，好了才换', async () => {
  const r = fakeRenderer(), scene = new T.Scene(), life = new AbortController(), box = (m) => { const o = new T.Mesh(new T.BoxGeometry(), m); scene.add(o); return o; };
  const wall = box(new T.MeshStandardMaterial()), doing = warm(r, scene, null, { signal: life.signal }); await wait(30); const during = box(new T.MeshLambertMaterial()); await doing; const guard = lateGuard(r, scene, null, life.signal);
  guard(); assert.equal(wall.layers.mask, 1, '编译过的不藏'); assert.equal(during.layers.mask, 0, '等的时候才冒出来的，还没编译'); await wait(200); assert.equal(during.layers.mask, 1);
  const late = box(new T.MeshBasicMaterial()); guard(); assert.equal(late.layers.mask, 0); assert.ok(late.visible); await wait(200); assert.equal(late.layers.mask, 1);
  const was = wall.material.version; wall.material.needsUpdate = true; guard();
  assert.equal(wall.layers.mask, 1); assert.equal(wall.material.version, was, '还用旧的画'); assert.ok(r.sent.at(-1) !== wall.material, '送去编译的是替身');
  await wait(200); assert.ok(wall.material.version > was, '好了才换'); life.abort();
});

test('没有这个扩展：什么都不做，照旧', async () => {
  const r = { extensions: { has: () => false } }; assert.equal(typeof await warm(r, new T.Scene(), null), 'function'); lateGuard(r, new T.Scene(), null)();
});
