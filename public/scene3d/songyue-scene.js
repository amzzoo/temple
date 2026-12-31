// 静山寺 · 嵩岳寺（#763）的画面：北魏所建，照唐碑记的样子。位置和尺寸只从 shared/songyue.js 读；哪些有依据、哪些是设计见 docs/sutra/places/songyue.md。
// 塔和殿是 Codex 的样件：塔 songyue-tower.js、远景 songyue-tower-far.js；七佛殿和同一套构件 songyue-hall.js、无量寿殿 songyue-amita.js、定光佛堂 songyue-dipa.js、铁钟 songyue-bell.js。塔里塔外、石阶、小塔、泉 songyue-yard.js，逍遥楼和竹管、玉池 songyue-lou.js，山坡、水、石、草木 songyue-hill.js，光和材质 songyue-look.js。
// 镜头、访客、点地面由 realm.js 做。佛座都空着；两位僧人（绕塔、扫地）在 songyue-monks.js，看不到大家时不画。
import * as T from '../vendor/three.module.min.js';
import { elevation, land, axis, pathX, FLIGHTS, HALLS, TOWER, YUETAI, CAUSEWAY, SEVEN, AMITA, SUI, LOU, BELL, XIAOYAO, STONES, toWorld, edges } from '../shared/songyue.js';
import { contact } from './foguang-look.js';
import { createBhikkhus } from './bhikkhu.js';
import { MONKS, THINGS, FLAT, play } from './songyue-monks.js';
import { Batch, flat, place, rnd, reseed } from './foguang-kit.js';
import { Site } from './jingshansong-wood.js';
import { build as nearTower, courses } from './songyue-tower.js';
import { build as farTower, pair } from './songyue-tower-far.js';
import { SUN, textures, uniforms, materials, sky, fog, mist, water, shafts } from './songyue-look.js';
import { pacer } from './warm.js';
import { lou } from './songyue-lou.js';
import { bell } from './songyue-bell.js';
import * as Y from './songyue-yard.js';
import * as N from './songyue-hill.js';

const wing = function* (S) { const it = lou(S); for (let end = false; !end;) { S.at(place(XIAOYAO.x, XIAOYAO.y, XIAOYAO.z), () => { end = it.next().done; }); yield; } };
const turned = (h, u, v) => (h.face === 's' ? [u, v] : [v, u]);
const steps = function* (f, S) { const r = f(S); if (r?.next) yield* r; };
// 几个网格合成一个（同一种材质、没有索引）
const joined = (list) => { const g = new T.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const parts = list.map((m) => m.geometry.attributes[k].array), a = new Float32Array(parts.reduce((s, v) => s + v.length, 0)); let i = 0; for (const v of parts) { a.set(v, i); i += v.length; } g.setAttribute(k, new T.BufferAttribute(a, n)); } return g; };

// 先建天、地、水、主路和光，叫 first 就能走；然后塔、殿，最后树和远山（realm.js、warm.js）
export async function buildScene({ scene, renderer, lowPower, signal, first, more }) {
  signal?.throwIfAborted(); let tex = null, mat = null; const pause = pacer(signal), root = new T.Group(); root.name = 'songyue';
  const old = { background: scene.background, fog: scene.fog }, free = () => { root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.name === 'contact') o.material.map.dispose(); o.material?.dispose(); }); for (const x of [...Object.values(tex || {}), ...Object.values(mat || {})]) x.dispose(); };
  try {
  tex = await textures(pause); const U = uniforms(tex), far = farTower(T), distant = far.children[0]; tex.atlas = distant.material.map; mat = materials(tex, U, lowPower, tex.atlas); await pause();
  // 先画房舍，再草木、地、天：挡住的不用算；摆好就不动了
  const still = (top) => { top.traverse((o) => { if (o.isMesh && !o.renderOrder) o.renderOrder = o.name === 'land' ? 2 : /leaf|forest|grass|litter/.test(o.name) ? 1 : 0; o.updateMatrix(); o.matrixAutoUpdate = false; }); return top; };
  const add = (name, g, m, cast = true) => { const o = new T.Mesh(g, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; root.add(o); return still(o); };
  const many = (name, g, m, list, { cast = true, hue = null } = {}) => { if (!list.length) return g.dispose(); const o = new T.InstancedMesh(g, m, list.length), c = new T.Color(); o.name = name; list.forEach((q, i) => { o.setMatrixAt(i, q); if (hue) o.setColorAt(i, c.setRGB(...hue(rnd(), q.elements[12], q.elements[14]))); }); o.castShadow = cast; o.receiveShadow = true; o.computeBoundingSphere(); if (/leaf|forest|grass|litter|trunk/.test(name)) o.userData.late = name === 'forest' ? 900 : 400; root.add(o); still(o); }; // late：排在塔和殿后面出来（warm.js）

  // ---- 光：秋天下午，西偏南，低 ----
  const hemi = new T.HemisphereLight(0xc3ccd2, 0xa58a5e, 2.05), sun = new T.DirectionalLight(0xffdfb4, 4.8); sun.position.copy(SUN).multiplyScalar(140); sun.castShadow = true; sun.shadow.mapSize.setScalar(lowPower ? 2048 : 4096); sun.shadow.bias = -.0005; sun.shadow.normalBias = .045;
  Object.assign(sun.shadow.camera, { left: -72, right: 72, top: 50, bottom: -34, near: 10, far: 290 }); root.add(hemi, sun, sun.target);
  const kept = renderer && { on: renderer.shadowMap.enabled, auto: renderer.shadowMap.autoUpdate, type: renderer.shadowMap.type, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure };
  if (renderer) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.14; Object.assign(renderer.shadowMap, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true }); }
  scene.background = null; scene.fog = fog(); scene.add(root);

  // ---- 地、水、主路 ----
  add('land', await N.terrain(lowPower, pause), mat.earth, false); await pause(); root.add(water(U, N.waters()), sky(U), mist(U, N.MISTS)); await pause();
  const grey = (q) => { const k = .84 + .30 * q; return [k, k, k]; };
  const raise = async (key, parts, seed, into = root) => {
    const S = new Site(lowPower), out = []; reseed(seed); for (const f of parts) for (const it = steps(f, S); ;) { flat.on = lowPower; let end; try { end = it.next().done; } finally { flat.on = false; } await pause(); if (end) break; }
    for (const k of Object.keys(mat)) if (S[k]?.tris) { const m = add(`${key}-${k}`, S[k].build(), mat[k]); into.add(m); out.push(m); await pause(); } return out;
  };
  await raise('road', [Y.platform, Y.road], 35);

  // 看得见的踏步：正中的几段照级数；山路偏在一边的两段，每一级是一小块平地
  const W = CAUSEWAY, pads = FLIGHTS.filter((f) => f.z0 > 0).flatMap((f) => Array.from({ length: f.n }, (_, i) => { const t = (f.z1 - f.z0) / f.n, z = f.z0 + t * i, x = pathX(z + t / 2), y = axis(f.z0) - (axis(f.z0) - axis(f.z1)) * (i + .5) / f.n; return { x0: x - 1.55, x1: x + 1.55, z0: z, z1: z + t, y }; }));
  const foot = land(W.half + W.run, W.cross), tread = W.run / W.steps; for (const s of [-1, 1]) for (let i = 0; i < W.steps; i++) { const a = s * (W.half + tread * i), b = s * (W.half + tread * (i + 1)); pads.push({ x0: Math.min(a, b), x1: Math.max(a, b), z0: W.cross - W.crossHalf, z1: W.cross + W.crossHalf, y: W.y - (W.y - foot) * (i + .5) / W.steps }); }
  const stairs = (h) => { const v = h.hd + h.out, a = toWorld(h, 0, v), b = toWorld(h, 0, v + h.run), k = h.face === 's' ? 1 : 0; return { axis: k ? 'z' : 'x', from: a[k], to: b[k], y0: h.y + h.base * (1 + .5 / h.n), y1: h.y + h.base * .5 / h.n, n: h.n, half: h.step }; }, last = FLIGHTS[2];
  scene.userData.ground = { elevation, pads, light: { dir: SUN.toArray(), cast: .5, soft: .12 }, flights: [
    { axis: 'z', from: YUETAI.z1, to: YUETAI.z1 + YUETAI.run, y0: YUETAI.y, y1: 0, n: YUETAI.n, half: YUETAI.step }, { axis: 'z', from: W.foot, to: W.z0, y0: TOWER.base, y1: W.y, n: W.n, half: W.half }, { axis: 'z', from: last.z0, to: last.z1, y0: axis(last.z0), y1: axis(last.z1), n: last.n, half: 2.3 }, ...HALLS.filter((h) => h.open).map(stairs)] };
  // 镜头不钻进墙里：塔、几座殿的墙、隋塔、遥楼
  const box = (x0, x1, z0, z1, y0, y1) => ({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0, y1 }), R = TOWER.room, d = TOWER.door, o = TOWER.r - .1;
  const solids = [box(SUI.x - 1.8, SUI.x + 1.8, SUI.z - 1.8, SUI.z + 1.8, -4, 8), box(LOU.x - 3.4, LOU.x + 3.4, LOU.z - 2.3, LOU.z + 2.3, 2, 11), box(23, 46, -28, XIAOYAO.cliff + .4, -1, 2.6), box(R, o, -2.9, 2.9, .5, 9), box(-o, -R, -2.9, 2.9, .5, 9), box(1.4 - o, o - 1.4, 1.4 - o, o - 1.4, 9, 30)];
  for (const q of [-1, 1]) { solids.push(box(-d, d, q * R, q * TOWER.deep, 3.75, 9)); for (const s of [-1, 1]) solids.push(box(s * d, s * 2.9, q * R, q * o, .5, 9), box(s * 2.9, s * 3.9, q * 1.9, q * 3.9, .5, 9), ...[[1.05, 2.4], [1.5, 2.14], [1.9, 1.9], [2.14, 1.5], [2.4, 1.05]].map(([a, c]) => box(s * a, s * 2.9, q * c, q * 2.9, .5, 9))); }
  for (const h of HALLS) {
    const part = (u0, u1, v0, v1, y1 = 6) => { const [a, b] = toWorld(h, u0, v0), [m, n] = toWorld(h, u1, v1); solids.push(box(a, m, b, n, h.y, h.y + h.base + y1)); }, E = edges(h.bays), c = (h.bays.length + h.gate) / 2; if (!h.open) { part(-h.hw, h.hw, -h.hd, h.hd, 7); continue; }
    part(-h.hw - .2, h.hw + .2, -h.hd - .2, .15 - h.hd); for (const s of [-1, 1]) { part(s * (h.hw - .15), s * (h.hw + .2), -h.hd, h.hd); part(s * E[c], s * h.hw, h.hd - .12, h.hd + .12); }
  }

  const open = HALLS.filter((h) => h.open), lods = [], amb = hemi.intensity, eye = new T.Vector3(0, 0, 66), reach = lowPower ? 1.5 : 1; let dim = 1, shown = null, stupa = null, before = null; root.getObjectByName('sky').onBeforeRender = (_r, _s, camera) => { eye.setFromMatrixPosition(camera.matrixWorld); };
  // 殿和食堂：离镜头最近、又够近的那一座用近看的；影子只画一次，那一帧都用近看的
  const unfold = (all) => { if (!lods.length) return; const best = lods.map((l) => ({ l, q: Math.hypot(eye.x - l.h.x, eye.z - l.h.z) / l.reach * (l === shown ? .93 : 1) })).sort((a, b) => a.q - b.q)[0]; shown = best.q < 1 ? best.l : null; for (const l of lods) { l.near.visible = all || l === shown; l.far.visible = !l.near.visible; } };
  const monks = createBhikkhus({ monks: MONKS, things: THINGS, play, lowPower, flat: FLAT, bounce: [.26, .20, .13] }); root.add(monks.group);
  const place3d = {
    root, npcs: monks.group, sun, solids, pitch: -.13, // 刚到时往上看一点，塔顶在画面里
    update(tms, focus) {
      monks.update(tms, focus);
      const shade = !!renderer?.shadowMap.needsUpdate; U.tick.value = tms * .001 % 3600; unfold(shade); stupa?.userData.setDistance(shade ? null : Math.hypot(eye.x, eye.z) * reach, before === null ? 9 : (tms - before) * .001); before = tms; // 画影子的那一格都照近景
      if (!focus) return; const room = 1 - Math.min(1, Math.max(0, (Math.hypot(focus.x, focus.z) - 3) / 2.4)), inside = open.some((h) => { const [u, v] = turned(h, focus.x - h.x, focus.z - h.z); return Math.abs(u) < h.hw && Math.abs(v) < h.hd; });
      dim += (1 - Math.max(.66 * room, inside ? .30 : 0) - dim) * .12; hemi.intensity = amb * dim; U.ambK.value = 1 / dim; // 访客照所在的天光暗下来；房子自己的明暗在材质里算，乘回去
    },
    dispose() {
      monks.dispose(); root.removeFromParent(); free(); sun.shadow.dispose(); Object.assign(scene, old); delete scene.userData.ground;
      if (kept) { Object.assign(renderer.shadowMap, { enabled: kept.on, autoUpdate: kept.auto, type: kept.type }); renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure; }
    },
  };
  first?.(place3d); await pause(); // 灯、雾、影子、踏步都定好了，以后不再动

  const together = (o, name) => o.traverse((m) => { if (m.isMesh) m.userData.together = name; }); // 一座房子要一起出来
  // ---- 塔：近景合成一个网格，远景同一套着色；中间一段用网点互补地换 ----
  const near = nearTower(T, { open: true }), body = new T.Mesh(joined(near.children), mat.tower); for (const m of near.children) { m.geometry.dispose(); m.material.dispose(); } near.clear(); body.name = 'tower'; body.castShadow = body.receiveShadow = true; near.add(body);
  distant.material.dispose(); distant.material = mat.far; distant.name = 'tower-far'; stupa = pair(T, near, far); root.add(still(stupa)); together(stupa, 'tower'); await pause();

  // ---- 房舍、石作：塔和南边、北边两片；殿和食堂各有近看、远看两份，只展开离镜头最近的一座 ----
  await raise('chamber', [Y.tower], 35).then((l) => l.forEach((o) => together(o, 'tower'))); const cast = new Batch(); await raise('south', [Y.pagodas], 35); await raise('north', [(S) => wing(S), Y.zen, Y.spring, (S) => { const m = place(BELL.x, BELL.y, BELL.z); S.at(m, () => cast.within(m, () => bell(S, cast))); }], 45); add('bell', cast.build(), mat.iron);
  for (const [i, h] of HALLS.entries()) { const [near, far] = [new T.Group(), new T.Group()]; near.name = h.key; far.name = `${h.key}-far`; near.userData.together = far.userData.together = true; near.visible = far.visible = false; root.add(near, far); await raise(h.key, [Y.halls(i, false)], 60 + i, near); await raise(`${h.key}-far`, [Y.halls(i, true)], 60 + i, far); still(near); still(far); near.visible = true; lods.push({ h, near, far, reach: (h.hw + (h.open ? 28 : 20)) * (lowPower ? .75 : 1) }); }
  add('rocks', await pause.run(N.rocks(lowPower)), mat.rock); await pause(); more?.(); // 塔和殿都齐了，先淡入，不等草木

  // ---- 草木、贴地的暗影、光 ----
  const p = await pause.run(N.plants(lowPower)); await pause(); const c = N.cypress(lowPower), e = N.elm(lowPower), warm = (q) => { const k = .78 + .46 * q; return [k * (1 + .14 * q), k, k * .92]; }; await pause(); reseed(77);
  const stand = (l, lean = .03) => l.map(([x, y, z, s, w = 1], i) => place(x, y, z, i * 2.4, Math.sin(i * 3.7) * lean, Math.cos(i * 5.1) * lean, [s * w, s, s * w]));
  many('cypress-trunk', c.trunk, mat.wood, stand(p.cypress), { hue: grey }); many('cypress-leaf', c.leaf, mat.leaf, stand(p.cypress), { hue: warm }); many('elm-trunk', e.trunk, mat.wood, stand(p.elm), { hue: grey }); many('elm-leaf', e.leaf, mat.leaf, stand(p.elm), { hue: warm }); await pause();
  many('forest', N.farTree(), mat.leaf, stand(p.far, .05), { cast: false, hue: N.tone }); many('grass', N.tuft(), mat.leaf, stand(p.tufts), { cast: false, hue: warm }); many('litter', N.litter(), mat.leaf, stand(p.fallen, .06), { cast: false, hue: (q) => [.75 + .5 * q, .62 + .5 * q, .6 + .3 * q] }); await pause();
  // 贴地的暗影：树根、石、塔、小塔、楼、殿的四周、殿里的柱脚和佛坛前
  const spot = (o, k) => [o.x, land(o.x, o.z) + .05, o.z, k, k], posts = open.flatMap((h) => [...edges(h.bays).map((u) => [u, h.hd]), ...h.inner].map(([u, v]) => { const [x, z] = toWorld(h, u, v); return [x, h.y + h.base, z, 3.4 * h.foot, 3.4 * h.foot]; }));
  root.add(contact([...p.cypress.map(([x, y, z, s]) => [x, y + .1, z, 2.7 * s, 2.7 * s]), ...p.elm.map(([x, y, z, s]) => [x, y + .1, z, 2.5 * s, 2.5 * s]), ...STONES.map((s) => spot(s, 3.4 * s.r)), [0, .06, 0, 16.4, 16.4], spot(SUI, 7.4), [BELL.x, BELL.y + .04, BELL.z, 4.4, 3.4], [LOU.x, XIAOYAO.terrace + .05, LOU.z, 10.6, 8.4], ...posts, [0, TOWER.base, 0, 6.4, 6.4],
    ...HALLS.map((h) => [h.x, h.y + .06, h.z, ...turned(h, 2 * (h.hw + h.out) + 3, 2 * (h.hd + h.out) + 3)]), ...open.map((h) => { const [x, z] = toWorld(h, 0, h.dais - h.hd + .25); return [x, h.y + h.base, z, ...turned(h, 2 * h.hw, 1.8)]; })]));
  // 一片片的光：太阳从塔西边过来，擦着塔身两旁、从一重重檐的空当里漏到东边；塔心室里一束，从西面的券门进来
  const side = new T.Vector3(SUN.z, 0, -SUN.x).normalize(), rays = [], every = lowPower ? 2 : 1;
  for (const s of [-1, 1]) for (let i = 1; i < 15; i += every) { const q = courses[i], y = (courses[i - 1].lip + q.lip) / 2, r = q.edge + .15; rays.push([[side.x * s * r, y, side.z * s * r], [0, .9, 0], (15 + 1.1 * (15 - i)) * (.7 + .6 * rnd()), .009 * (.5 + rnd())], [[side.x * s * (r + .35), y - .4, side.z * s * (r + .35)], [side.x * s * 1.1, .5, side.z * s * 1.1], 19, .006 * (.4 + 1.2 * rnd())]); }
  for (let i = 0; i < 6; i += every) rays.push([[-TOWER.deep, TOWER.base + 1.4, -.38 + i * .11], [0, 2.6, 0], 6.6, .052 * every]); for (let i = 0; i < 3; i++) rays.push([[-TOWER.deep, TOWER.base + .8 + i * .75, -.1], [0, 0, .66], 5.4, .05]);
  root.add(shafts(U, rays));
  unfold(false); return place3d;
  } catch (e) { root.removeFromParent(); free(); throw e; }
}
