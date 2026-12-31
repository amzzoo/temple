// 先看得到地面、能走，其余淡入（#758）：场景叫 first 的那一刻，灯、影子、色调、雾、环境都已经定好。
// 以后再变，先出来的那几样就要全部重新编译，画面停一两秒
import './_browser-paths.js';
import test from 'node:test'; import assert from 'node:assert/strict';
import { PLACES, stubs, blank } from '../scripts/build-stall.mjs'; import { setWorld } from '../shared/rules.js';
const T = await import('../public/vendor/three.module.min.js');

for (const map of ['sumeru', 'trayastrimsa', 'paranirmita', 'yama', 'tushita', 'nirmanarati', 'sukhavati', 'foguang', 'songyue', 'sanchi', 'ajanta', 'toshodaiji', 'borobudur', 'thaiforest', 'naga', 'vaidurya']) test(map + '：先出来的有天有地，灯和画面的设定以后不变', async () => {
  stubs(); setWorld({ map }); const { buildScene } = await import(`../public/scene3d/${PLACES[map]}.js`), scene = new T.Scene(), renderer = blank(), life = new AbortController();
  const state = () => { let lights = ''; const seen = []; scene.traverseVisible((o) => { if (o.isLight) lights += o.type + o.castShadow + ' '; else if (o.material) seen.push(o); }); return { seen, set: { lights, fog: scene.fog?.type, env: !!scene.environment, tone: renderer.toneMapping, shadow: !!renderer.shadowMap.enabled, type: renderer.shadowMap.type } }; };
  let at = null; const b = await buildScene({ scene, renderer, lowPower: true, signal: life.signal, first(part) { assert.equal(at, null, '只叫一次'); at = state(); part?.update?.(1000, new T.Vector3(0, 2, 0)); } });
  assert.ok(at, '叫过 first'); assert.ok(at.set.lights, '灯已经在'); assert.ok(at.seen.length >= 2 && at.seen.length < state().seen.length, `先 ${at.seen.length} 件，后 ${state().seen.length} 件`);
  assert.deepEqual(state().set, at.set); b.dispose(); life.abort();
});

// 真的 three、假的显卡，有 KHR_parallel_shader_compile：先编译再画的那一路整条走一遍（上面的 blank 走的是没有扩展的一路）
import { count } from '../scripts/shader-count.mjs';
for (const map of ['sumeru', 'trayastrimsa', 'paranirmita']) test(map + '：先送去编译的那一路建得起来，着色器不多', async () => { // 他化多一个：没有 discard 的那一种（holes.js）
  const n = { sumeru: 20, trayastrimsa: 18, paranirmita: 14 }[map]; assert.ok((await count(map, false)).users.size <= n, '着色器多了：先看能不能和已有的共用'); });

// 看到地面以后，眼前的先出来：图还在路上（永远不到）也叫得出 more，不等远城的图。先前忉利天在这里空了七八秒
for (const [map, near] of [['trayastrimsa', /^(wall|gate|corner|hall|palace)/], ['paranirmita', /^(hall|crown|posts|shrine)/], ['naga', /^(hall|city-wall|gate-tower|palace)/]]) test(map + '：眼前的殿好了就先淡入，不等图下载', async () => {
  stubs(); setWorld({ map }); const real = globalThis.fetch, { buildScene } = await import(`../public/scene3d/${PLACES[map]}.js`), scene = new T.Scene(), life = new AbortController();
  globalThis.fetch = (u, o) => (/webp/.test(u) ? new Promise((_, no) => o.signal.aborted ? no(o.signal.reason) : o.signal.addEventListener('abort', () => no(o.signal.reason), { once: true })) : real(u, o));
  try {
    let whole; await new Promise((more, no) => { whole = buildScene({ scene, renderer: blank(), lowPower: true, signal: life.signal, first() {}, more }); whole.catch(no); });
    const names = []; scene.traverse((o) => { if (near.test(o.name)) names.push(o.name); }); assert.ok(names.length >= 3, names.join()); life.abort(); await whole.catch(() => {});
  } finally { globalThis.fetch = real; }
});
