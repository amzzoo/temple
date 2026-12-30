// 静山寺 · 着色器先在旁边编译好，再拿来画（#758）。
// 换图时占住主线程最久的不是建几何，是第一次画的时候等显卡程序编译：一处 1–5 秒，机器忙的时候量到过 23 秒，页面整个不动。
// WebGL 有 KHR_parallel_shader_compile：送去编译以后隔一会儿问一声「好了没有」，不用停下来等。这里把一处要用的都送去，全好了才让它出现；等的时候画一片天色。
// 显卡没有这个扩展就不等，照旧第一次画的时候编译。做法和量到的数字：docs/sutra/finish.md「建场景要快」。
import * as T from '../vendor/three.module.min.js';

const LIMIT = 60000; // 最多等这么久：再不好就照旧画（会停一下），不会一直空着

// 建场景中间让出主线程：await rest()，离上次让出不到 every 毫秒就不等。离开了（signal）就停下。
// rest.run(function* 写的一大段)：里面每 yield 一次就看要不要让
export function pacer(signal, every = 12) {
  let last = performance.now();
  const rest = async () => { if (performance.now() - last > every) { await new Promise((r) => setTimeout(r)); last = performance.now(); } signal?.throwIfAborted(); };
  rest.run = async (steps) => { for (;;) { const { done, value } = steps.next(); if (done) return value; await rest(); } };
  return rest;
}
// 同一段一口气做完（测试、不用让的地方）
export const atOnce = (steps) => { for (;;) { const { done, value } = steps.next(); if (done) return value; } };

const parallel = (renderer) => !!renderer?.extensions?.has?.('KHR_parallel_shader_compile');
const asked = new WeakSet();
async function settled(list, signal) { // 送去编译的都好了
  const stop = performance.now() + LIMIT;
  while (performance.now() < stop && list.some((p) => !p.isReady())) { await new Promise((r) => setTimeout(r, 16)); signal?.throwIfAborted(); }
  // 第一次用还要问一遍变数的名字和位置，每问一次都要等显卡那边回话：一个一个问，中间让出
  const rest = pacer(signal); for (const p of list) if (!asked.has(p) && p.program && p.isReady()) { asked.add(p); p.getUniforms(); p.getAttributes(); await rest(); }
}

const programs = (renderer, list) => [...new Set(list.flatMap((o) => [o.material].flat()).flatMap((m) => [...renderer.properties.get(m).programs?.values() ?? []]))];
const batch = (list) => ({ traverse: (f) => list.forEach(f), traverseVisible() {} }); // renderer.compile 只要这两样；灯从 scene 数，不重复算
const drawn = (o) => o.isMesh || o.isPoints || o.isLine || o.isSprite;

// 影子用的程序：照 WebGLShadowMap 挑材质的规矩做同样的一份，名字对得上就不用再编译
const SIDE = { [T.FrontSide]: T.BackSide, [T.BackSide]: T.FrontSide, [T.DoubleSide]: T.DoubleSide };
function casters(renderer, scene, list) {
  if (!renderer.shadowMap.enabled) return [];
  let lit = false; scene.traverseVisible((o) => { lit ||= o.isLight && o.castShadow; }); if (!lit) return [];
  const out = [], had = new Set();
  for (const o of list) {
    if (!o.castShadow || !o.isMesh || o.customDepthMaterial) { if (o.castShadow && o.customDepthMaterial) out.push(o); continue; }
    for (const m of [o.material].flat()) {
      const cut = m.alphaToCoverage ? .5 : m.alphaTest, side = m.shadowSide ?? (renderer.shadowMap.type === T.VSMShadowMap ? m.side : SIDE[m.side]), key = [o.isInstancedMesh, !!o.instanceColor, side, cut > 0, !!m.map, !!m.alphaMap, !!o.geometry.attributes.color].join(); if (had.has(key)) continue; had.add(key);
      const depth = new T.MeshDepthMaterial(); Object.assign(depth, { side, alphaTest: cut, map: m.map ?? null, alphaMap: m.alphaMap ?? null });
      const s = o.isInstancedMesh ? new T.InstancedMesh(o.geometry, depth, 1) : new T.Mesh(o.geometry, depth); if (o.instanceColor) s.instanceColor = o.instanceColor; out.push(s);
    }
  }
  return out;
}

// 把 scene 里的都送去编译，看得见的那些好了就回来；看不见的（远近两种里没用到的一种）在背后接着编译。回传 done()：离开时放掉影子那几份
export async function warm(renderer, scene, camera, { signal, rest = pacer(signal), list = null } = {}) {
  if (!parallel(renderer)) return () => {};
  const seen = [], hidden = []; const walk = (o, on) => { on &&= o.visible; if (drawn(o) && o.material) (on && o.count !== 0 ? seen : hidden).push(o); for (const c of o.children) walk(c, on); }; if (list) seen.push(...list); else walk(scene, true);
  const send = async (list) => { for (let i = 0; i < list.length; i += 8) { renderer.compile(batch(list.slice(i, i + 8)), camera, scene); await rest(); } };
  await send(seen);
  const shade = casters(renderer, scene, [...seen, ...hidden]);
  if (shade.length) { // 画影子时不管雾、画到贴图里：条件要一样，编出来的才是同一个
    const target = new T.WebGLRenderTarget(4, 4), kept = scene.fog, was = renderer.getRenderTarget(); scene.fog = null; renderer.setRenderTarget(target);
    try { renderer.compile(batch(shade), camera, scene); } finally { renderer.setRenderTarget(was); scene.fog = kept; target.dispose(); }
  }
  await settled(programs(renderer, [...seen, ...shade]), signal);
  send(hidden).then(() => settled(programs(renderer, hidden), signal)).catch(() => {}); // 离开了就不编
  return () => { for (const o of shade) if (o.material.isMeshDepthMaterial) o.material.dispose(); };
}

// 画面出来以后的两种新着色器，每格画之前叫一次：
//   才到、才露出来的东西（人物、晚下载的构件）：没编译好就先藏着（layers，不动别人管的 visible），好了再放出来
//   已经在画、贴图到了要换着色器的材质（那烂陀寺的照片贴图）：先照旧的画，用一份替身把新的编译好，再换过去
export function lateGuard(renderer, scene, camera, signal) {
  if (!parallel(renderer)) return () => {};
  const known = new WeakSet(), busy = new WeakSet(), of = (m) => renderer.properties.get(m), ready = (m) => { const p = of(m).currentProgram; return !!p && asked.has(p); };
  const swap = (m, users) => {
    const next = m.version, data = m.userData; m.userData = {}; const copy = m.clone(); m.userData = data; copy.onBeforeCompile = m.onBeforeCompile; copy.customProgramCacheKey = m.customProgramCacheKey; m.version = of(m).__version; busy.add(m);
    const list = users.map((o) => Object.create(o, { material: { value: copy } }));
    const done = () => { m.version = Math.max(next, m.version + 1); busy.delete(m); setTimeout(() => copy.dispose(), 1000); }; // 晚一点放：等原来的材质接手同一个程序
    warm(renderer, scene, camera, { signal, list }).then((drop) => { done(); drop(); }, done);
  };
  return () => {
    const list = [], stale = new Map();
    scene.traverseVisible((o) => {
      if (!o.material || !o.layers.mask || !drawn(o)) return; let wait = false;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (busy.has(m)) continue;
        if (!known.has(m)) { if (ready(m)) known.add(m); else wait = true; } else if (of(m).__version !== undefined && of(m).__version !== m.version) { if (!stale.has(m)) stale.set(m, []); stale.get(m).push(o); }
      }
      if (wait) list.push(o);
    });
    for (const [m, users] of stale) swap(m, users);
    if (!list.length) return;
    const masks = list.map((o) => o.layers.mask), back = () => list.forEach((o, i) => { o.layers.mask = masks[i]; for (const m of [o.material].flat()) known.add(m); }); for (const o of list) o.layers.mask = 0;
    warm(renderer, scene, camera, { signal, list }).then((drop) => { back(); signal.addEventListener('abort', drop, { once: true }); }, back);
  };
}

// 要马上画进贴图的一段（反光的环境、压贴图）：先照着走一遍，只把用到的着色器送去编译、什么都不画；好了再真的画。work 会被叫两次，第一次拿到的 renderer 是假的
export async function rehearsed(renderer, work, signal) {
  if (parallel(renderer)) {
    const fake = new Proxy(renderer, { get: (r, k) => (k === 'render' ? (o, c) => { r.compile(o, c); } : k === 'clear' || k === 'readRenderTargetPixels' ? () => {} : typeof r[k] === 'function' ? r[k].bind(r) : r[k]), set: (r, k, v) => { r[k] = v; return true; } });
    const had = new Set(renderer.info.programs), drop = work(fake, true); await settled(renderer.info.programs.filter((p) => !had.has(p)), signal); const made = work(renderer, false); drop?.(); return made;
  }
  return work(renderer, false);
}

// 还没好时画的：从淡青到天边的米白，和天上各处的天空接近；不用灯光，不会是黑的
export function dawn() {
  const n = 64, px = new Uint8Array(n * 4), stops = [[0, [226, 231, 230]], [.42, [240, 235, 222]], [.6, [205, 222, 231]], [1, [134, 176, 214]]]; // 由下往上
  for (let i = 0; i < n; i++) {
    const v = i / (n - 1), k = Math.max(1, stops.findIndex((s) => s[0] >= v)), [a, p] = stops[k - 1], [b, q] = stops[k], t = (v - a) / (b - a);
    px.set([...p.map((c, j) => c + (q[j] - c) * t), 255], i * 4);
  }
  const tex = new T.DataTexture(px, 1, n); tex.colorSpace = T.SRGBColorSpace; tex.minFilter = tex.magFilter = T.LinearFilter; tex.needsUpdate = true;
  return tex;
}
