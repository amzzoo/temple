// 静山寺 · 着色器先在旁边编译好，再拿来画（#758）。
// 换图时占住主线程最久的不是建几何，是第一次画的时候等显卡程序编译：一处 1–5 秒，机器忙的时候量到过 23 秒，页面整个不动。
// WebGL 有 KHR_parallel_shader_compile：送去编译以后隔一会儿问一声「好了没有」，不用停下来等。这里把一处要用的都送去，天、地、自己的人好了就画，其余由近到远淡入。
// 显卡没有这个扩展就不等，照旧第一次画的时候编译。做法和量到的数字：docs/sutra/finish.md「建场景要快」。
import * as T from '../vendor/three.module.min.js';
import { wake } from './prepass.js';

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
// 等显卡那边把前面送去的都收下：没收完就问「好了没有」，这一问要排在后面等，机器忙的时候等过一秒。看栅栏不用等
async function received(renderer, signal) {
  const gl = renderer.getContext?.(); if (!gl?.fenceSync) return; const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), stop = performance.now() + LIMIT; if (!mark) return; gl.flush();
  try { while (!gl.isContextLost() && performance.now() < stop && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED) { await new Promise((r) => setTimeout(r, 8)); signal?.throwIfAborted(); } } finally { gl.deleteSync(mark); }
}
const good = (p) => !p.program || p.isReady(); // 放掉了的（建到一半失败）不用再等
async function settled(renderer, list, signal) { // 送去编译的都好了
  await received(renderer, signal); const stop = performance.now() + LIMIT;
  while (performance.now() < stop && list.some((p) => !good(p))) { await new Promise((r) => setTimeout(r, 16)); signal?.throwIfAborted(); }
  // 第一次用还要问一遍变数的名字和位置，每问一次都要等显卡那边回话：一个一个问，中间让出
  const rest = pacer(signal); for (const p of list) if (!asked.has(p) && p.program && p.isReady()) { asked.add(p); p.getUniforms(); p.getAttributes(); await rest(); }
}

const programs = (renderer, list) => [...new Set(list.flatMap((o) => [o.material].flat()).flatMap((m) => [...renderer.properties.get(m).programs?.values() ?? []]))];
const batch = (list) => ({ traverse: (f) => list.forEach(f), traverseVisible() {} }); // renderer.compile 只要这两样；灯从 scene 数，不重复算
const drawn = (o) => o.isMesh || o.isPoints || o.isLine || o.isSprite;

// 影子用的程序：照 WebGLShadowMap 挑材质的规矩做同样的一份，名字对得上就不用再编译
const SIDE = { [T.FrontSide]: T.BackSide, [T.BackSide]: T.FrontSide, [T.DoubleSide]: T.DoubleSide };
export function casters(renderer, scene, list, had = new Set()) {
  if (!renderer.shadowMap.enabled) return [];
  let lit = false; scene.traverseVisible((o) => { lit ||= o.isLight && o.castShadow; }); if (!lit) return [];
  const out = [];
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

// 影子用的那几份送去编译：画影子时不管雾、画到贴图里，条件要一样，编出来的才是同一个
function compileShade(renderer, scene, camera, shade) {
  if (!shade.length) return; const target = new T.WebGLRenderTarget(4, 4), kept = scene.fog, was = renderer.getRenderTarget(); scene.fog = null; renderer.setRenderTarget(target);
  try { renderer.compile(batch(shade), camera, scene); } finally { renderer.setRenderTarget(was); scene.fog = kept; target.dispose(); }
}

// 离镜头多近：东西的边算起，天、地、海这种包着人的是 0
const ball = new T.Sphere(), spot = new T.Matrix4(), eye = new T.Vector3();
function away(o, camera) {
  eye.setFromMatrixPosition(camera.matrixWorld); if (o.material.isShaderMaterial && !o.frustumCulled) return 0; const g = o.geometry; if (!g) return 0; if (!g.boundingSphere) { if (!g.attributes.position?.count) return 0; g.computeBoundingSphere(); }
  if (!o.isInstancedMesh) return Math.max(0, ball.copy(g.boundingSphere).applyMatrix4(o.matrixWorld).distanceToPoint(eye));
  let d = Infinity; const n = o.count, step = Math.max(1, Math.floor(n / 200)); for (let i = 0; i < n; i += step) { o.getMatrixAt(i, spot); d = Math.min(d, ball.copy(g.boundingSphere).applyMatrix4(spot).applyMatrix4(o.matrixWorld).distanceToPoint(eye)); } return Math.max(0, d);
}

// 出来的先后：近的先；场景写了 userData.late 的（树、远山）当作再远那么多米
const turn = (o, camera) => away(o, camera) + (o.userData.late || 0);

// 现在看得见、离镜头 r 米以内的
export function nearby(scene, camera, r) { const out = []; scene.updateMatrixWorld(); camera.updateMatrixWorld(); scene.traverseVisible((o) => { if (o.material && drawn(o) && away(o, camera) <= r) out.push(o); }); return out; }

// 淡入：把上一格的画面盖在新的一格上，慢慢化开。东西自己的材质不用改，也就不用多编译
const FADE = 420;
function fader(renderer) {
  const u = { was: { value: null }, k: { value: 0 } }, m = new T.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 at; uniform sampler2D was; uniform float k; void main(){ gl_FragColor=vec4(texture2D(was,at).rgb,k); }' });
  m.name = 'fade'; const quad = new T.Mesh(new T.PlaneGeometry(2, 2), m), stage = new T.Scene(), lens = new T.Camera(), size = new T.Vector2(); quad.frustumCulled = false; stage.add(quad); let from = -1e9;
  return {
    stage, lens, get on() { return performance.now() - from < FADE; },
    snap() { renderer.getDrawingBufferSize(size); let t = u.was.value; if (!t || t.image.width !== size.x || t.image.height !== size.y) { t?.dispose(); t = u.was.value = new T.FramebufferTexture(size.x, size.y); } renderer.copyFramebufferToTexture(t); from = performance.now(); },
    draw() { const k = 1 - (performance.now() - from) / FADE; if (k <= 0) return; u.k.value = k * k * (3 - 2 * k); const was = renderer.autoClear, info = renderer.info.autoReset; renderer.autoClear = renderer.info.autoReset = false; renderer.render(stage, lens); renderer.autoClear = was; renderer.info.autoReset = info; },
    dispose() { u.was.value?.dispose(); quad.geometry.dispose(); m.dispose(); },
  };
}

// 先看得到、走得动，其余由近到远一批批淡入（#758）。一处画面一个：
//   const come = arrivals(renderer, scene, camera, { signal, onShow });
//   await come.first(list)      先要的那几样（天、地、自己的人）编译好；list 不写就是现在看得见的全部
//   come.open()                 其余的可以出现了（场景全部建好以后叫；没叫以前只编译、不露出来）
//   每格 come.frame(() => renderer.render(scene, camera))
//   await come.all              全部到齐
// 没编译好的用 layers 藏着（不动别人管的 visible）。group.userData.together = true：这一组要一起出现（例如远景，最后一件会清深度）；散着的几件写同一个 userData.together = '名字' 也一样（一座房子的砖、木、瓦分成几件）。
// 已经在画、贴图到了要换着色器的材质（那烂陀寺的照片贴图）：先照旧的画，用一份替身把新的编译好，再换过去。
// 没有 KHR_parallel_shader_compile：不藏、不等，照旧第一次画的时候编译。
const EVERY = 160, MANY = 10; // 隔多久放一批（毫秒）、一批最多几件：一次放太多，传贴图、传顶点会停一下
export function arrivals(renderer, scene, camera, { signal, onShow = () => {}, rest = pacer(signal) } = {}) {
  let done; const all = new Promise((r) => { done = r; });
  if (!parallel(renderer)) return { early() {}, first: async () => {}, change: (f) => f(), bring: async () => {}, open: (whole = true) => { if (whole) { wake(scene); done(); } }, frame: (draw) => draw(), all, state: () => ({ held: 0, waiting: 0 }), dispose() {} };
  const known = new WeakMap(), lit = new WeakSet(), early = new WeakSet(), busy = new WeakSet(), held = new Map(), queue = new Set(), ready = new Set(), shades = [], had = new Set(), fade = fader(renderer), of = (m) => renderer.properties.get(m);
  const changes = []; let drawing = false; // change：等下一格一起换
  let opened = false, ended = false, running = false, last = 0, swaps = 0, spare = false;
  const mats = (o) => [o.material].flat().filter(Boolean), sort = (o) => [o.type, !!o.isInstancedMesh, !!o.instanceColor, !!o.morphTexture, !!o.geometry?.attributes.color, !!o.geometry?.attributes.uv, !!o.geometry?.attributes.normal].join(); // 同一个材质，这几样不同就是不同的着色器
  const met = (o) => mats(o).every((m) => known.get(m)?.has(sort(o))), meet = (o) => { for (const m of mats(o)) { if (!known.has(m)) known.set(m, new Set()); known.get(m).add(sort(o)); } };
  // 送去编译，回传这件要用的程序
  const send = (list) => {
    const got = new Map(); renderer.compile(batch(list), camera, scene); for (const o of list) got.set(o, programs(renderer, [o]));
    const shade = casters(renderer, scene, list, had); shades.push(...shade); compileShade(renderer, scene, camera, shade); const extra = programs(renderer, shade); if (extra.length) for (const o of list) if (o.castShadow) got.get(o).push(...extra); return got;
  };
  const compile = async (list) => { const got = []; for (let i = 0; i < list.length; i += 6) { for (const p of send(list.slice(i, i + 6)).values()) got.push(...p); await rest(); } await settled(renderer, [...new Set(got)], signal); };
  const unit = (o) => { for (let p = o.parent; p; p = p.parent) if (p.userData.together) return p; return o.userData.together ?? o; };

  async function work() {
    if (running) return; running = true; const waiting = new Map(), stop = performance.now() + LIMIT;
    try {
      while (queue.size || waiting.size) {
        if (queue.size) { // 近的先送
          const next = [...queue].map((o) => [turn(o, camera), o]).sort((a, b) => a[0] - b[0]).slice(0, 2).map((r) => r[1]); for (const o of next) queue.delete(o); for (const r of send(next)) waiting.set(...r); await received(renderer, signal);
        }
        const done = [...waiting].filter(([, list]) => list.every(good) || performance.now() > stop);
        for (const [o, list] of done) { await settled(renderer, list, signal); waiting.delete(o); ready.add(o); }
        if (done.length || queue.size) await rest(); else await new Promise((r) => setTimeout(r, 30)); signal?.throwIfAborted();
      }
    } catch (e) { if (!signal?.aborted) { console.warn('[3d] 着色器没有先编译：', e); for (const o of held.keys()) ready.add(o); queue.clear(); } } finally { running = false; }
  }
  const swap = (m, users) => {
    const next = m.version, data = m.userData; m.userData = {}; const copy = m.clone(); m.userData = data; copy.onBeforeCompile = m.onBeforeCompile; copy.customProgramCacheKey = m.customProgramCacheKey; m.version = of(m).__version; busy.add(m); swaps++;
    const over = () => { m.version = Math.max(next, m.version + 1); busy.delete(m); swaps--; setTimeout(() => copy.dispose(), 1000); }; // 晚一点放：等原来的材质接手同一个程序
    compile(users.map((o) => Object.create(o, { material: { value: copy } }))).then(over, over);
  };
  // 多了一盏灯，受光的材质都要重编：先不亮，照多了它的样子编译好再亮
  const kindle = async (lamps) => {
    const masks = lamps.map((o) => o.layers.mask), set = (on) => lamps.forEach((o, i) => { o.layers.mask = on ? masks[i] : 0; }), list = [], got = []; set(false);
    scene.traverseVisible((o) => { if (o.material && drawn(o) && mats(o).some((m) => m.lights || m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) list.push(o); });
    try { for (let i = 0; i < list.length; i += 6) { set(true); try { for (const p of send(list.slice(i, i + 6)).values()) got.push(...p); } finally { set(false); } await rest(); } await settled(renderer, [...new Set(got)], signal); } finally { set(true); onShow(); }
  };
  function look() {
    const stale = new Map(), lamps = [];
    scene.traverseVisible((o) => {
      if (o.isLight) { if (!lit.has(o)) { lit.add(o); lamps.push(o); } return; }
      if (!o.material || held.has(o) || !drawn(o)) return;
      if (!met(o) || !ended && !early.has(o)) { held.set(o, o.layers.mask); o.layers.mask = 0; (met(o) && !o.castShadow && mats(o).every((m) => of(m).__version === m.version) ? ready : queue).add(o); return; } // 着色器地面已经用过的，不用再排队等别人编译
      for (const m of mats(o)) if (!busy.has(m) && of(m).__version !== undefined && of(m).__version !== m.version) { if (!stale.has(m)) stale.set(m, []); stale.get(m).push(o); }
    });
    for (const [m, users] of stale) swap(m, users);
    if (lamps.length) kindle(lamps).catch(() => {});
    if (queue.size) work();
  }
  function release() { // 这一格可以放出来的：近的先，成组的要整组都好
    if (!opened || !ready.size || performance.now() - last < EVERY) return [];
    for (const o of ready) if (!held.has(o)) ready.delete(o);
    const out = []; for (const [, o] of [...ready].map((o) => [turn(o, camera), o]).sort((a, b) => a[0] - b[0])) {
      if (out.length >= MANY || out.includes(o)) continue; const g = unit(o); if (g === o) { out.push(o); continue; }
      const mine = [...held.keys()].filter((x) => unit(x) === g); if (mine.every((x) => ready.has(x))) out.push(...mine);
    }
    return out;
  }
  // 远近两种里现在没用到的一种：都到齐以后在背后编译，走近了换上去时不缺一块
  async function prepare() { const list = []; scene.traverse((o) => { if (o.material && drawn(o) && !held.has(o) && !met(o)) list.push(o); }); await compile(list); list.forEach(meet); wake(scene); } // 先画深度的替身（prepass.js）也在这里编译好，一起用上
  return {
    all,
    early(list) { try { for (const o of list) o.updateMatrixWorld(); send(list); renderer.getContext().flush?.(); } catch (e) { console.warn('[3d] 着色器没有先编译：', e); } }, // 几何还没做好就先送去编译，不等
    async first(list = null) {
      scene.traverseVisible((o) => { if (o.isLight) lit.add(o); });
      if (!list) { list = []; scene.traverseVisible((o) => { if (o.material && drawn(o)) list.push(o); }); }
      renderer.compile(batch([fade.stage.children[0]]), fade.lens, fade.stage); await compile(list); await settled(renderer, programs(renderer, fade.stage.children), signal); for (const o of list) { meet(o); early.add(o); } // 场景没建完以前只有这些露出来：后来建的就算材质已经编译过也先藏着，等 open（或场景自己叫的 more，就是 open(false)）再淡入，一座房子不会先出来半座
    },
    change(f) { if (drawing) changes.push(f); else f(); }, // 已经在画的东西换样子（素的换成有雕花的）：下一格换，盖着旧的画面化开，不会一跳
    async bring(list, textures = []) { for (const t of textures) for (let i = 0; i < (t.isDataArrayTexture ? t.image.depth : 1); i++) { if (t.isDataArrayTexture) { t.addLayerUpdate(i); t.needsUpdate = true; } renderer.initTexture(t); await new Promise((r) => setTimeout(r, 30)); signal?.throwIfAborted(); } for (const o of list) { await compile([o]); meet(o); } }, // 一件一件编译：夜摩天的莲花六件一起送，画面停过 87 毫秒。 后来才要加进场景的（hero.js）：贴图一张张传（一叠的一层层传，二十 MB 一次传要停 35 毫秒），着色器在背后编译好，加进来那一格不停，也不用再藏一次
    open(whole = true) { opened = true; ended ||= whole; }, // open(false)：先到的可以出现了，场景还没建完
    frame(draw) {
      drawing = true; look(); const out = release();
      if (out.length || changes.length) { draw(); fade.draw(); fade.snap(); if (out.length) last = performance.now(); for (const f of changes.splice(0)) f(); for (const o of out) { o.layers.mask = held.get(o); held.delete(o); ready.delete(o); meet(o); early.add(o); } onShow(); }
      draw(); fade.draw();
      if (ended && !held.size && !queue.size && !running && !spare) { spare = true; done(); prepare().catch(() => {}); }
    },
    crossfade: fade, state: () => ({ held: held.size, waiting: queue.size, swaps, opened }),
    dispose() { fade.dispose(); for (const o of shades) if (o.material.isMeshDepthMaterial) o.material.dispose(); done(); },
  };
}

// 要马上画进贴图的一段（反光的环境、压贴图）：先照着走一遍，只把用到的着色器送去编译、什么都不画；好了再真的画。work 会被叫两次，第一次拿到的 renderer 是假的
export async function rehearsed(renderer, work, signal) {
  if (parallel(renderer)) {
    const fake = new Proxy(renderer, { get: (r, k) => (k === 'render' ? (o, c) => { r.compile(o, c); } : k === 'clear' || k === 'readRenderTargetPixels' ? () => {} : typeof r[k] === 'function' ? r[k].bind(r) : r[k]), set: (r, k, v) => { r[k] = v; return true; } });
    const had = new Set(renderer.info.programs), drop = work(fake, true); await settled(renderer, renderer.info.programs.filter((p) => !had.has(p)), signal); const made = work(renderer, false); drop?.(); return made;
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
