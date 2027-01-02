// 静山寺 · 靠近时换上高精度的一件（#783）。做法、怎么加一件：docs/sutra/finish.md「高精度件」。
// 走近了才在背后下载、算、编译；到齐以后和原来的照同一张网点互补地交叠（near-far.js 的 HERO），看不出跳；走远换回去，再远就放掉。取不到就一直用原来的。
// 同时最多两件；整场的面数超过、或换上以后画面变慢，就自动降一档（hero → mid → 不用），降了不再升回去，不会来回跳。
//
// 一件：{
//   key, spots: [{ x, y, z, boxes: [[cx, cy, cz, hx, hy, hz], …], … }],   在哪里；boxes 圈住原来那几件的原点，圈到的跟着淡出。成组的（栏楯、行树）一段一个 spot；一段很长、很高的写 mid（正中多高）、size（半径），不然只露出一头时算成看不到；很大的一座（城门、帝释宫）写 area: [x0, z0, x1, z1]，几米从这一块的边量，不从正中量
//   near, far, preload?, free?,     几米换上、换回、开始下载、放掉（near < far < preload < free）；后两个不写就照走路的快慢算
//   tiers: { hero: { slots, faces }, mid: { slots, faces } },   同时画几段、一共多少面；手机从 mid 开始
//   alone?: true：这一件很重，它在的时候别的都换回去、放掉,
//   light?: true：很轻的一件（忉利天的栏楯），不占「同时最多两件」的名额，画面变慢也不降它（省不到 1 毫秒，先降重的）；面数照样算,
//   saves?: () => 换上以后省下原来的多少面,
//   load: async ({ tier, slots, uniforms, signal, away }) => ({ meshes, textures?, also?, place([现在要画的 spot，近的在前]), dispose() }) }   place 把没用到的收掉（count、visible），不白算顶点；also：一起在背后编译的
import * as T from '../vendor/three.module.min.js';
import { WALK_SPEED } from '../shared/rules.js';
import { createPace } from './pace.js';
import { HERO_FRAG, HERO_MAX, HERO_VERT, heroUniforms } from './near-far.js';

const MOST = 2, SPARE = 2; // SPARE：成组的多备几格，人走动时新的先换上、旧的再退
export const AHEAD = 15; // 没有写几米开始下载的，提前几秒开始（照走路的快慢；手机再加一半）
const STICK = 1.2; // 已经换上的一段要远出这么多米才让给别段

// 在 worker 里算（模组不能碰画面）；没有 worker 就在这里算
export function away(file, name, args, signal, worker = true) {
  const here = async () => (await import('./' + file))[name](...args);
  if (!worker || typeof Worker === 'undefined') return here();
  return new Promise((ok, no) => {
    let w; const end = (f, v) => { signal?.removeEventListener('abort', stop); w?.terminate(); f(v); }, stop = () => end(no, signal.reason);
    if (signal?.aborted) return no(signal.reason);
    try { w = new Worker(new URL('./hero-worker.js', import.meta.url), { type: 'module' }); } catch { return here().then(ok, no); }
    signal?.addEventListener('abort', stop); w.onerror = (e) => { e.preventDefault?.(); end(no, new Error(e.message || 'worker')); };
    w.onmessage = ({ data }) => (data.error ? end(no, new Error(data.error)) : end(ok, data.value)); w.postMessage({ file, name, args });
  });
}
// 一般的材质（three 自带的、自己写的都行）加上「照网点淡入淡出」。原来的 main 改名，外面再包一层，不用知道里面怎么写
const MAIN = /void\s+main\s*\(\s*(?:void)?\s*\)/;
export function heroic(m, uniforms, fresh = true) { // fresh：高精度的（淡入）；false：原来的（淡出）
  const was = m.onBeforeCompile, key = m.customProgramCacheKey(); if (fresh) m.defines = { ...m.defines, HERO: '' };
  m.onBeforeCompile = (s, r) => {
    was.call(m, s, r); Object.assign(s.uniforms, uniforms);
    s.vertexShader = HERO_VERT.head + s.vertexShader.replace(MAIN, 'void heroMain()') + `\nvoid main(){ heroMain();${HERO_VERT.body}}`;
    s.fragmentShader = HERO_FRAG.head + s.fragmentShader.replace(MAIN, 'void heroMain()') + `\nvoid main(){${HERO_FRAG.body}heroMain(); }`;
  };
  m.customProgramCacheKey = () => 'hero-' + key; return m;
}
// 只有一件的（树、御座）：build(T) 回传一组（原点在底部中央），放到 at，材质都加上淡入。dress：场景自己的空气、光（可以不给）。每个网格的原点要落在 spot 的 boxes 里，所以把它自己的摆放并进顶点
export function solo(build, { x, y = 0, z, turn = 0 }, uniforms, dress = (m) => m) {
  const g = build(T), meshes = [], done = new Map(), own = new Set(); g.updateMatrixWorld(true);
  g.traverse((o) => { if (!o.isMesh) return; if (o.isInstancedMesh) throw new Error('高精度件先并成一般的网格'); const m = new T.Mesh(o.geometry.clone().applyMatrix4(o.matrixWorld), [o.material].flat().map((a) => { if (!done.has(a)) done.set(a, heroic(dress(a), uniforms)); return done.get(a); })); if (!Array.isArray(o.material)) m.material = m.material[0]; o.geometry.dispose(); m.name = 'hero-' + o.name; m.position.set(x, y, z); m.rotation.y = turn; meshes.push(m); });
  for (const m of done.values()) for (const v of Object.values(m)) if (v?.isTexture) own.add(v);
  return { meshes, textures: [...own], place: (spots) => { for (const m of meshes) m.visible = spots.length > 0; }, dispose() { for (const m of meshes) m.geometry.dispose(); for (const m of done.values()) m.dispose(); for (const t of own) t.dispose(); } };
}
// 交给 buildHero(T, low, { fade }) 用的（carve-material.js）
export const fading = (uniforms) => ({ uniforms, vert: HERO_VERT, frag: HERO_FRAG });
// 贴图一叠（carve-kit.js、stairs-carve.js 算出来的）
export function layered({ size, layers, data }, anisotropy = 4) { return Object.assign(new T.DataArrayTexture(data, size, size, layers), { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy, needsUpdate: true }); }
// 换完了，原来的那几个网格连送都不送：layers 收成 0，不动 visible（场景自己在用）
const real = (list) => list.filter((o) => !o.userData.depthOnly); // 深度替身（prepass.js）不算：它和本尊共用图层、几何，本尊收起来它就跟着收，两个都记会把图层弄丢
function hiding(all) { const was = real(all), masks = new Map(); return (on) => { for (const o of was) if (on && !masks.has(o)) { masks.set(o, o.layers.mask); o.layers.mask = 0; } else if (!on && masks.has(o)) { o.layers.mask = masks.get(o); masks.delete(o); } }; }
// 一件换几件（佛塔、师子座）：group 是做好的高精度，摆在 at；was 是换掉的那几个网格。它们平常用原来的材质，一点不多花；要换的时候才换成会淡出的那一种，先在背后编译好（also）
export function trade(group, at, all, uniforms) {
  const meshes = [...group.children]; for (const o of meshes) { o.removeFromParent(); o.position.copy(at); o.visible = false; }
  const { settle, clear, also = [] } = group.userData; for (const q of also) q.position.copy(at);
  const kit = worn({ meshes, textures: group.userData.textures ?? [], clear, place(spots) { const on = spots.length > 0; for (const o of meshes) o.visible = on; }, dispose() { for (const o of meshes) o.geometry.dispose(); group.userData.dispose?.(); } }, all, uniforms, true);
  kit.also.push(...also); const hide = kit.full; kit.full = (on) => { hide?.(on); settle?.(on); }; return kit; // 换完了：原来的不送，自己的换成没有洞的材质（carve-material.js）
}
// 给一套高精度件配上「原来那几件要会淡出」：all 是原来的网格；single：换的时候是整件一起换的，换完就不用再送去画（一片林子只换两棵的不行）
export function worn(kit, all, uniforms, single = false) {
  const was = real(all), kept = new Map(was.map((o) => [o, o.material])), thin = new Map(), also = [];
  for (const [o, m] of kept) {
    if (!thin.has(m) && m.userData.fades) thin.set(m, m); // 场景自己的材质已经会淡出（traya-look.js）
    if (!thin.has(m)) { const u = m.uniforms; if (u) m.uniforms = {}; const c = m.clone(); if (u) { m.uniforms = u; c.uniforms = { ...u, ...uniforms }; } c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; thin.set(m, heroic(c, uniforms, false)); } // 时钟、贴图和原来的共用
    const q = o.isInstancedMesh ? new T.InstancedMesh(o.geometry, thin.get(m), 1) : new T.Mesh(o.geometry, thin.get(m)); if (o.instanceColor) q.setColorAt(0, new T.Color()); also.push(q);
  }
  const wear = (on) => { for (const [o, m] of kept) o.material = on ? thin.get(m) : m; }, full = single ? hiding(was) : undefined, { place, dispose } = kit;
  return Object.assign(kit, { also, wear, full, place(spots) { place(spots); wear(spots.length > 0); }, dispose() { full?.(false); wear(false); for (const q of also) if (q.isInstancedMesh) q.dispose(); for (const [m, c] of thin) if (c !== m) c.dispose(); dispose(); } });
}
// 这种一件的登记：file 是 *-hero.js（SPOT、WORK、buildHero，见佛塔 stupa-hero.js）；was()：换掉的那几个网格；own：场景共用的 peek（不写就用原来那件材质的）。形体在 worker 里算
export const whole = ({ key, file, at, reach, was, own, ...rest }) => ({
  key, saves: () => real(was()).reduce((n, o) => n + (o.visible ? faces(o) : 0), 0), spots: [{ ...at, boxes: [[at.x, at.y + reach[1] / 2, at.z, reach[0], reach[1], reach[2]]] }], ...rest,
  load: async ({ tier, uniforms, away }) => { const m = await import('./' + file), rough = tier !== 'hero', made = await away(...m.WORK, rough), olds = real(was()); return trade(m.buildHero(T, rough, { uniforms: own ?? olds[0].material.uniforms, fade: fading(uniforms), made }), m.SPOT, olds, uniforms); },
});
// 种下去的（行树、昼度树）：file 有 load、WORK，几棵共用一份形体。spots 没有写 boxes 的只圈树脚那一点；own：场景共用的 peek、clock；air：那个景的空气（材质要的才写）；was()：原来那几件，材质自己不会淡出、或只有一棵换完要收起来的才写
export const planted = ({ key, file, form, air, spots, own, was, ...rest }) => ({
  key, ...(was && spots.length === 1 && { saves: () => real(was()).reduce((n, o) => n + (o.visible ? faces(o) : 0), 0) }), spots: spots.map((s) => ({ boxes: [[s.x, s.y, s.z, .05, .05, .05]], ...s })), ...rest,
  load: async ({ tier, slots, uniforms, away }) => { const m = await import('./' + file), low = tier !== 'hero', made = await away(...m.WORK, low, ...(form ? [form] : [])), less = m.MIRROR && await away(...m.WORK, true, 'mirror'), kit = m.load(T, { ...(air && { air }), form, low, slots, uniforms: own, fade: fading(uniforms), made, ...(less && { less }) }); return was ? worn(kit, was(), uniforms, spots.length === 1) : kit; },
});
// 池里的四色莲花（lotus-hero.js）：一格 4 米一个 spot。list 是场景里每一朵 { kind, tone, x, y, z, turn, size }，keep(x, z)：补的苞、叶能不能放这里，was()：原来的花（和叶）
// 圈的是一整格，所以用自己的一份 uniforms：池边的栏杆、石头也在格子里，不能跟着淡掉。面数照最多的那几格算
// slots：平常只用中档（一朵 700 到 970 面）。细的（约 3,600 面）四格要多 0.7 毫秒，有莲池的三处一格本来就到 8 到 13 毫秒，放不下；哪一处有余量，写 { hero: 4, mid: 8 }
export async function lotusBeds({ key = '莲花', place, air, list, keep, own, low, was, uniforms = heroUniforms(), slots = { mid: 8 }, ...rest }) {
  const L = await import('./' + 'lotus-hero.js'), spots = L.beds(list, { low, keep }), most = (tier, k) => Math.ceil(spots.map((s) => s.items.reduce((a, o) => a + L.FACES[o.part][k], 0)).sort((a, b) => b - a).slice(0, slots[tier]).reduce((a, b) => a + b, 0));
  return { key, spots, uniforms, near: 12, far: 15, fade: 900, tiers: Object.fromEntries(Object.entries({ hero: 0, mid: 1 }).filter(([t]) => slots[t]).map(([t, k]) => [t, { slots: slots[t], faces: most(t, k) }])), ...rest,
    load: async ({ tier, slots: n, uniforms: mine, away }) => { const rough = tier !== 'hero', kit = L.load(T, { place, air, low: rough, slots: n, spots, uniforms: own, fade: fading(mine), made: await away(...L.WORK, rough) }); return was ? worn(kit, was(), mine) : kit; } };
}
const faces = (o) => { const g = o.geometry; return (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3 * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1); };
const drawn = () => (globalThis.requestAnimationFrame ? new Promise((r) => { const t = setTimeout(r, 200); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); }) : null); // 过了一格

// bring(meshes, textures)：在背后编译好、传好贴图（warm.js 的 arrivals.bring）；after：场景全部到齐以后才开始，不和进门抢
export function createHeroes({ root, lowPower = false, signal, bring = async () => {}, after = Promise.resolve(), uniforms = heroUniforms(), most = lowPower ? 200000 : 380000 } = {}) {
  const list = [], order = ['hero', 'mid'], at = new T.Vector3(1e9, 0, 0), eye = new T.Vector3(), view = new T.Frustum(), m4 = new T.Matrix4(), ball = new T.Sphere(new T.Vector3(), .9); let lens = null, open = false, dead = false, last = 0, looked = -1e9, scene = 0; after.then(() => { open = true; }, () => {});
  let pace = createPace(), shared = false; const slow = () => pace.slow(); // 每格隔多久；realm.js 用 share 换成全场共用的那一个
  const away3 = ({ x, y, z, area: a }) => (a ? Math.hypot(Math.max(a[0] - at.x, 0, at.x - a[2]), y - at.y, Math.max(a[1] - at.z, 0, at.z - a[3])) : Math.hypot(x - at.x, y - at.y, z - at.z));

  // 没有写几米开始下载的：照走路的快慢，留 AHEAD 秒给下载、计算、编译
  function add({ ...piece }) { piece.preload ??= piece.near + WALK_SPEED * (lowPower ? AHEAD * 1.5 : AHEAD); piece.free ??= piece.preload + 25; const p = { piece, state: 'idle', tier: 0, floor: lowPower ? 1 : 0, over: 0, kit: null, slots: [], d: Infinity, on: false, tries: 0, before: 0, since: 0, stop: null }; list.push(p); return p; }
  // 要先读一个小模组才写得出登记的（莲花的分格）：场景到齐以后在背后做，取不到就不换
  const soon = (make) => after.then(async () => { if (dead || signal?.aborted) return; const piece = await make(); if (!dead) add(piece); }).catch((e) => { if (!dead) console.warn('[3d] 高精度件登记不了，照用原来的：', e?.message ?? e); });
  function free(p) {
    p.stop?.abort(); p.stop = null; if (p.kit) { for (const m of p.kit.meshes) m.removeFromParent(); p.kit.dispose(); } p.kit = null; p.slots = []; p.on = p.full = false; p.state = 'idle'; p.since = 0;
  }
  // 现在这一眼多少面：替身（prepass.js）和高精度件不算
  function count() { const mine = new Set(list.flatMap((p) => p.kit?.meshes ?? [])); let n = 0; root.traverseVisible((o) => { if (o.isMesh && o.layers.mask && !o.userData.depthOnly && o.material.colorWrite !== false && !mine.has(o)) n += faces(o); }); return n; }
  // 只算正在画的：旁边那件取好了还没换上的不占
  const heavy = (p, tier) => { const t = p.piece.tiers[order[tier]]; let n = scene + (t?.faces ?? 0) - (p.full ? 0 : p.piece.saves?.() ?? 0); for (const q of list) if (q !== p && q.on) n += q.piece.tiers[order[q.tier]].faces; return n > most; };
  const fit = (p) => { for (p.tier = p.floor; p.tier < order.length; p.tier++) if (p.piece.tiers[order[p.tier]] && !heavy(p, p.tier)) return true; return false; };

  async function load(p) {
    const { piece } = p, name = order[p.tier], { slots } = piece.tiers[name], many = Math.min(piece.spots.length, slots + (piece.spots.length > 1 ? SPARE : 0)), stop = p.stop = new AbortController(); p.state = 'loading'; let kit = null;
    try {
      kit = await piece.load({ tier: name, slots: many, uniforms: piece.uniforms ?? uniforms, signal: stop.signal, away: (file, fn, ...args) => away(file, fn, args, stop.signal) }); if (stop.signal.aborted) throw stop.signal.reason;
      for (const m of kit.meshes) { if (m.isInstancedMesh && !m.boundingSphere) m.frustumCulled = false; m.updateMatrixWorld(true); } await bring([...kit.meshes, ...(kit.also ?? [])], kit.textures ?? []); if (stop.signal.aborted) throw stop.signal.reason;
      p.slots = Array.from({ length: many }, () => ({ spot: null, w: 0, want: 0 })); for (const m of kit.meshes) { m.userData.hero = piece.key; m.renderOrder ||= -1; /* 就在眼前，先画：被它挡住的不用再上色 */ m.visible = false; root.add(m); m.updateMatrixWorld(true); }
      kit.wear?.(true); const sent = new Set(); for (const m of kit.meshes) { if (sent.has(m.geometry)) continue; sent.add(m.geometry); const cull = m.frustumCulled; m.frustumCulled = false; m.visible = true; if (m.isInstancedMesh && !m.count) m.count = 1; await drawn(); m.visible = false; m.frustumCulled = cull; if (stop.signal.aborted) throw stop.signal.reason; } // 一件一格先画一次（还没换，一个点都不出来）：几何这时传上去，换的那一格不停
      kit.place([]); p.shown = []; p.full = false; p.kit = kit; p.state = 'ready';
    } catch (e) { for (const m of kit?.meshes ?? []) m.removeFromParent(); kit?.dispose?.(); if (stop.signal.aborted || dead) return; console.warn(`[3d] 高精度的「${piece.key}」没有取到，照用原来的：`, e?.message ?? e); p.state = 'failed'; p.tries++; }
  }

  // 离镜头多近；镜头里看不到的排在后面
  const rank = (s) => (lens ? ball.set(ball.center.set(s.x, s.y + (s.mid ?? .5), s.z), s.size ?? .9).center.distanceTo(eye) + (view.intersectsSphere(ball) ? 0 : 50) : away3(s));
  // 每一格换到哪一段：看得到的、最近的几段；已经在画的黏一点，不会来回换
  function deal(p) {
    const { piece, slots } = p, held = new Map(slots.filter((s) => s.spot).map((s) => [s.spot, s])), n = piece.tiers[order[p.tier]].slots;
    const want = p.on ? piece.spots.filter((s) => away3(s) < piece.far).map((s) => [rank(s) - (held.get(s)?.want ? STICK : 0), s]).sort((a, b) => a[0] - b[0]).slice(0, n).map((r) => r[1]) : [], set = new Set(want);
    for (const s of slots) s.want = s.spot && set.has(s.spot) ? 1 : 0;
    for (const spot of want) { if (held.has(spot)) continue; const s = slots.find((q) => !q.spot); if (!s) break; s.spot = spot; s.want = 1; }
    const now = slots.filter((s) => s.spot).map((s) => [rank(s.spot), s.spot]).sort((a, b) => a[0] - b[0]).map((r) => r[1]); if (now.length !== p.shown?.length || now.some((s, i) => s !== p.shown[i])) { p.shown = now; p.kit.place(now); }
  }
  function write() { // 圈住的那几件淡出多少，两边的着色器读同一份
    const sets = new Map([[uniforms, 0]]); // 自己带 uniforms 的（莲花）写自己那一份
    for (const p of list) { const u = p.piece.uniforms ?? uniforms, { uHeroAt: A, uHeroBox: B } = u; let n = sets.get(u) ?? 0; for (const s of p.slots) if (s.spot && s.w > 0) for (const [x, y, z, hx, hy, hz] of s.spot.boxes) if (n < HERO_MAX) { A.value[n].set(x, y, z, s.w); B.value[n++].set(hx, hy, hz); } sets.set(u, n); }
    for (const [u, n] of sets) u.uHeroN.value = n;
  }

  // camera：镜头（没有就照人的位置排）
  function update(tms, focus, camera) {
    if (dead || signal?.aborted) return; const dt = tms - last; last = tms; if (!shared) pace.see(dt);
    if (focus) at.set(focus.x, focus.y, focus.z); let moved = false;
    for (const p of list) if (p.kit) { // 每格只做这一点：淡入淡出
      // 低帧率也按经过的时间淡入，免得大件的新旧纹样叠上好几秒。长卡顿最多走 1/6，短过渡保留原上限。
      const fade = p.piece.fade ?? 700, step = Math.max(0, Math.min(dt, Math.max(60, fade / 6))) / fade; let all = true;
      for (const s of p.slots) { if (!s.spot) continue; if (s.w !== s.want) { s.w = s.want > s.w ? Math.min(1, s.w + step) : Math.max(0, s.w - step); moved = true; } if (!s.w && !s.want) { s.spot = null; continue; } all &&= s.w === s.want; }
      const full = all && p.slots.some((s) => s.spot) && p.slots.every((s) => !s.spot || s.w === 1); if (full !== p.full) { p.full = full; p.kit.full?.(full); } if (full && camera && focus) p.kit.clear?.(camera.position, focus); // 整件都换完了：原来的那几个网格连送都不送；挡在镜头和人之间的才挖洞
      if (p.on && all && !p.since) { p.since = tms; pace.clear(); }
    }
    if (moved) write();
    if (!focus || !open || tms - looked < 160) return; looked = tms;
    lens = camera; if (camera) { eye.setFromMatrixPosition(camera.matrixWorld); view.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
    for (const p of list) p.d = p.piece.spots.reduce((d, s) => Math.min(d, away3(s)), Infinity);
    if (list.some((p) => p.d < p.piece.free)) scene = count();
    const lone = list.find((p) => p.piece.alone && p.d < p.piece.preload && p.tries < 3), near = lone ? [lone] : [...list].sort((a, b) => a.d - b.d).filter((p) => !p.piece.light).filter((p, i) => i < MOST);
    // 两个名额都占着，更近的一件进不来：没在用、已经不是最近两件的那一件先放掉（飞过树林到宝花前，树还没远到要放）
    const next = near.find((p) => p.state === 'idle' && p.d < p.piece.preload && p.tries < 3), kept = list.filter((p) => !p.piece.light && (p.state === 'loading' || p.kit));
    if (next && !lone && kept.length >= MOST) { const spare = kept.filter((p) => p.kit && !p.on && !near.includes(p) && p.d > next.d + 10 && p.slots.every((s) => !s.spot)).sort((a, b) => b.d - a.d)[0]; if (spare) { free(spare); write(); } }
    for (const p of list) {
      const { piece } = p;
      if (p.d > piece.free) { if (p.state === 'loading' || p.kit) { free(p); write(); } p.state = 'idle'; p.down = false; p.over = 0; p.floor = lowPower ? 1 : 0; continue; }
      if (p.state === 'idle') { if (p.d < piece.preload && p.tries < 3 && (piece.light || near.includes(p) && list.filter((q) => !q.piece.light && (q.state === 'loading' || q.kit)).length < MOST) && fit(p)) load(p); continue; }
      if (lone && p !== lone && !piece.light) { /* light 的不让：不然在昼度树旁边，栏楯取了又丢、丢了又取，停不下来 */ if (p.state === 'loading' || p.kit && p.slots.every((s) => !s.spot)) { free(p); p.down = false; p.over = 0; continue; } p.on = false; if (p.state === 'ready') deal(p); continue; }
      if (p.state !== 'ready') continue;
      if (!p.on && p.d < piece.near && !p.down) { if (heavy(p, p.tier)) { p.floor = p.tier + 1; free(p); continue; } /* 取的时候放得下，现在旁边换上了别的，放不下了：不换上去再换回来，直接取低一档 */ p.on = true; p.before = slow() || pace.usual; p.since = 0; } else if (p.on && p.d > piece.far) p.on = false;
      // 守不住就降：面数超了，或换上以后每一格明显变慢（而且真的慢）
      if (p.on && !p.down) { const now = p.since && !piece.light && tms - p.since > 1500 ? slow() : 0; p.over = heavy(p, p.tier) ? p.over + 1 : 0; if (p.over > 6 || now > 24 && now > p.before * 1.3) { p.down = true; p.on = false; } }
      deal(p); if (p.down && p.slots.every((s) => !s.spot)) { free(p); p.down = false; p.over = 0; p.floor = p.tier + 1; }
    }
    write();
  }
  // 全场慢了，先让最近的一件从细的换成中的；没有得换了回传 false（pace.js 接着降分辨率）
  const ease = () => { if (list.some((p) => p.down || p.state === 'loading')) return true; /* 正在换：等换完再说，不和分辨率一起降 */ const p = list.filter((p) => p.state === 'ready' && p.on && !p.down && !p.piece.light && order.slice(p.tier + 1).some((n) => p.piece.tiers[n])).sort((a, b) => a.d - b.d)[0]; if (p) { p.down = true; p.on = false; } return !!p; };
  return { uniforms, ease, share(p) { pace = p; shared = true; }, sets: () => [...new Set([uniforms, ...list.map((p) => p.piece.uniforms ?? uniforms)])], add, soon, update, pieces: () => list.map((p) => p.piece), state: () => list.map((p) => ({ key: p.piece.key, state: p.state, tier: order[p.tier] ?? 'none', on: p.on, d: p.d, scene, reach: p.piece.spots.filter((s) => away3(s) < p.piece.near).length, shown: p.slots.filter((s) => s.w > 0).length, w: p.slots.map((s) => +s.w.toFixed(2)), faces: p.kit ? p.kit.meshes.reduce((n, m) => n + faces(m), 0) : 0 })), dispose() { dead = true; for (const p of list) free(p); write(); } };
}
