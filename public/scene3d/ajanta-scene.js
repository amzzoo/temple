// 静山寺 · 阿旃陀石窟（约 475 年）的画面。位置和尺寸只从 shared/ajanta.js 读；依据、哪些是设计见 docs/sutra/places/ajanta.md。
// 崖和平台 ajanta-cliff.js、三座窟的墙顶地 ajanta-caves.js、柱塔雕饰 ajanta-stone.js、壁画 ajanta-paint.js、河谷草木 ajanta-land.js、材质和窟里的光 ajanta-look.js、天水光柱 ajanta-air.js；这里只管摆在哪里、先后、镜头的边、进窟时眼睛怎么适应。
// 不放像、不放人物：塔前的龛、佛堂的座子都空着。能走的地方膝盖到头顶之间不放东西。
import * as T from '../vendor/three.module.min.js';
import { C16, C17, C19, NAVE, STUPA, STAIR, TERRACE, TREES, ROCKS, at, inner, cellAt, pillars, porchPosts, elevation } from '../shared/ajanta.js';
import { Batch, flat, place, smooth, reseed, rnd, noise } from './foguang-kit.js';
import { contact } from './foguang-look.js';
import { Skin } from './cave-kit.js';
import { cliff, terrace, fromFoot, MOUTHS, frame } from './ajanta-cliff.js';
import { vihara, chaitya } from './ajanta-caves.js';
import { columns, dress, decals, plaques, stupa, furniture, others } from './ajanta-stone.js';
import * as N from './ajanta-land.js';
import { wallPainter } from './ajanta-paint.js';
import { createFade } from './ajanta-fade.js';
import * as L from './ajanta-look.js';
import * as A from './ajanta-air.js';
import { pacer } from './warm.js';

const LIGHT = { sun: 4.7, air: 1.7, out: .98, in: 3.0 }; // 太阳、天光；窟外、窟里适应以后的曝光

export async function buildScene({ scene, renderer, lowPower, signal, first, more }) {
  signal?.throwIfAborted(); const pause = pacer(signal), root = new T.Group(); root.name = 'ajanta'; let mat = null;
  const old = { background: scene.background, fog: scene.fog, onBeforeRender: scene.onBeforeRender }, free = () => { root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.name === 'contact') o.material.map.dispose(); o.material?.dispose(); }); mat?.dispose(); };
  const kept = renderer && { on: renderer.shadowMap.enabled, type: renderer.shadowMap.type, auto: renderer.shadowMap.autoUpdate, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure };
  try {
  mat = L.materials(lowPower); const { U } = mat, ORDER = { sky: 4, river: 6, falls: 6, mist: 7, shafts: 8, motes: 8, flames: 8, contact: 5, land: 3, rock: 2 }; await pause();
  const still = (o, late = 0) => { o.traverse((m) => { if (m.isMesh || m.isPoints) m.renderOrder = ORDER[m.name] ?? (/leaf|grass|fern|vines|hill/.test(m.name) ? 1 : 0); m.updateMatrix(); m.matrixAutoUpdate = false; }); if (late) o.userData.late = late; root.add(o); return o; };
  const put = (name, geometry, material, cast = true) => { const m = new T.Mesh(geometry, material); m.name = name; m.castShadow = cast; m.receiveShadow = true; return still(m); };
  const tint = new T.Color(), many = (name, geometry, material, list, { cast = false, hue = null, late = 0 } = {}) => { const o = new T.InstancedMesh(geometry, material, list.length); o.name = name; o.castShadow = cast; o.receiveShadow = true; list.forEach((m, i) => { o.setMatrixAt(i, m); if (hue) o.setColorAt(i, tint.setRGB(...hue(rnd(), i))); }); o.computeBoundingSphere(); return still(o, late); };
  const fade = createFade(U.peek.value), stand = (m, r, h) => ({ x: m.elements[12], z: m.elements[14], r, y0: m.elements[13], y1: m.elements[13] + h }); // 会挡在镜头和人之间的柱、树干：平常不挖洞，挡住了整根淡（ajanta-fade.js）
  const batch = async (name, parts) => { const b = new Batch(); for (const f of parts) { flat.on = true; try { const it = f(b); if (it?.next) for (;;) { flat.on = true; if (it.next().done) break; flat.on = false; await pause(); } } finally { flat.on = false; } await pause(); } return b; };

  // ---- 光：定好以后不再动 ----
  const sun = new T.DirectionalLight(0xffdcaa, LIGHT.sun), air = new T.HemisphereLight(0xb4cbd8, 0x77804e, LIGHT.air); sun.target.position.set(-18, 12, -6); sun.position.copy(L.SUN).multiplyScalar(150).add(sun.target.position); sun.castShadow = true; sun.shadow.mapSize.set(lowPower ? 2048 : 4096, lowPower ? 1024 : 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .045; sun.shadow.radius = 1.3;
  Object.assign(sun.shadow.camera, { left: -54, right: 54, top: 42, bottom: -38, near: 10, far: 300 }); sun.shadow.camera.updateProjectionMatrix(); root.add(sun, sun.target, air);
  if (renderer) { Object.assign(renderer.shadowMap, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = LIGHT.out; }
  const shade = new T.Color(L.AIR); scene.background = null; scene.fog = new T.Fog(L.AIR, 55, 470);
  scene.userData.ground = { elevation, pads: [], flights: STAIR.flights.map((f) => ({ axis: 'x', from: f.from, to: f.to, n: f.n, half: STAIR.half, y0: f.y0 + (f.y1 - f.y0) * .5 / f.n, y1: f.y1 + (f.y1 - f.y0) * .5 / f.n })), light: { dir: L.SUN.toArray(), cast: .5, soft: .1 } }; const cast = scene.userData.ground.light; scene.add(root);

  // ---- 天、地、河、崖（连窟里的墙：不然洞口是一片天）、石阶 ----
  still(A.sky(U)); const { rock, wall, loops } = await pause.run(cliff(lowPower)), ledge = terrace(lowPower, rock); await pause(); put('rock', rock.done(), mat.rock); await pause(); put('terrace', ledge.done(), mat.ledge, false); put('mouths', wall.done(), mat.mural); await pause();
  for (const c of [C17, C16]) { const s = new Skin(); await pause.run(vihara(s, c, loops[c.key], lowPower)); if (c === C17) decals(s); put('cave' + c.key, s.done(), mat.mural); await pause(); } { const s = new Skin(); await pause.run(chaitya(s, loops['19'], lowPower)); put('cave19', s.done(), mat.mural); await pause(); }
  put('land', await pause.run(N.terrain(lowPower)), mat.soil, false); await pause(); still(A.river(U, N.stream())); put('stones', (await batch('stones', [(b) => N.stones(b, lowPower)])).build(), mat.stone); await pause();

  // 镜头不钻进去的实心处：崖、三座窟的四壁和顶
  const solids = [], box = (x0, x1, z0, z1, y0, y1) => solids.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), y0, y1, z0: Math.min(z0, z1), z1: Math.max(z0, z1) }), inn = (c, u0, u1, d0, d1, y0 = -1, y1 = 14) => { const [a, b] = at(c, u0, d0), [m, n] = at(c, u1, d1); box(a, m, b, n, TERRACE + y0, TERRACE + y1); };
  for (const c of [C17, C16]) {
    const w = c.half, t = .06, i = inner(c), e = i + c.deep, q = c.cell, out = w + 6, P = c.porch, cut = [...c.doors].sort((a, b) => a[0] - b[0]); let u = -w; for (const [x, h, top] of [...cut, [w, 0, 0]]) { inn(c, u, x - h + t, P - t, i + t); if (h) inn(c, x - h, x + h, P - t, i + t, top - .05); u = x + h - t; }
    inn(c, -w, w, -.1, i, c.ph - .1); inn(c, -w, w, i, e, c.h - .1); for (const s of [-1, 1]) { if (c.end) { const m = c.end; inn(c, s * (w - t), s * (w + q.wall + t), .1, m - q.half + t); inn(c, s * (w - t), s * (w + q.wall + t), m + q.half - t, P + t); inn(c, s * (w - t), s * (w + q.wall + t), m - q.half, m + q.half, q.h - .05); inn(c, s * (w + q.wall), s * out, .1, m - q.room + .02); inn(c, s * (w + q.wall), s * out, m + q.room - .02, P + t); inn(c, s * (w + q.wall + q.deep - t), s * out, .1, P); inn(c, s * (w + q.wall), s * out, .1, P, q.top - .05); inn(c, s * c.pier, s * out, 0, 1); } else inn(c, s * (w - t), s * out, .1, P + t); let d = i; for (const m of [...cellAt(c), e + q.half]) { inn(c, s * (w - t), s * (w + q.wall + t), d, m - q.half + t); inn(c, s * (w + q.wall), s * out, Math.max(i, d - q.half + q.room - .02), m - q.room + .02); if (m < e) inn(c, s * (w - t), s * (w + q.wall + t), m - q.half, m + q.half, q.h - .05); d = m + q.half - t; } inn(c, s * (w + q.wall + q.deep - t), s * out, i, e); inn(c, s * (w + q.wall), s * out, i, e, q.top - .05); }
    const g = c.ante ? c.ante.half : 1.25; for (const s of [-1, 1]) if (!c.backU) inn(c, s * (g - t), s * out, e - t, e + 9); else { // 后壁也有小室：一段墙、一间房
      const f = e + q.wall, z = e + c.ante.deep + c.shrine.deep; let u = g; inn(c, s * w, s * out, e - t, z); for (const m of c.backU.filter((v) => v > 0)) { inn(c, s * (u - t), s * (m - q.half + t), e - t, f + t); inn(c, s * (m - q.half), s * (m + q.half), e - t, f + t, q.h - .05); inn(c, s * (Math.max(g, u - q.half + q.room) - t), s * (m - q.room + .02), f, z); u = m + q.half; } inn(c, s * (u - t), s * out, e - t, f + t); inn(c, s * (u - q.half + q.room - t), s * out, f, z); inn(c, s * (g - t), s * out, f + q.deep - t, z); inn(c, s * (g - t), s * out, f, z, q.top - .05); inn(c, s * (c.ante.post - .38), s * (c.ante.post + .38), e + .1, e + .9);
    } inn(c, -g, g, e - t, e + 9, c.ante ? 3.25 : 3); inn(c, -g, g, e + (c.ante ? c.ante.deep - t : -t), e + 9);
  }
  { const c = C19, w = c.half - .06, H = c.court.half - .1; for (const s of [-1, 1]) { inn(c, s * H, s * 9, -c.court.deep, 0); inn(c, s * (c.door.half - .05), s * 9, -.1, c.wall + .06); inn(c, s * w, s * 9, 0, 16); inn(c, s * 1.86, s * 9, .5, 16, 3.25); inn(c, s * 1.6, s * 2, .5, 16, 5.9); inn(c, s * 1, s * 2, .5, 16, 6.8); for (let i = 0; i < 22; i++) { const a = i * .07, r = c.half - .13; inn(c, s * Math.cos(a + .06) * r, s * 9, c.apse + Math.sin(a) * r, i < 21 ? c.apse + Math.sin(a + .07) * r : 16); } } inn(c, -9, 9, -.1, c.wall + .06, c.door.h - .06); inn(c, -9, 9, c.apse + w, 17); inn(c, -3, 3, .5, 16, 7.25); inn(c, -.8, .8, STUPA.d - .8, STUPA.d + .8, 0, 4); inn(c, -c.porch.half, c.porch.half, -c.porch.out - .3, 0, 3.32, 3.8); inn(c, -H, H, -c.court.deep, 0, 12.4, 30); }
  const z0 = -30.1, gap = (a, b, y0 = -2, y1 = 45) => box(a, b, z0 - 30, z0, y0, y1); { const r = C17.cell.wall + C17.cell.deep; gap(-36, C17.x - C17.half - r); gap(C17.x + C17.half + r, C16.x - C16.half - r); gap(C16.x + C16.half + r, 27); } box(-36, -8, z0 - 2, z0, TERRACE + C17.ph, 45); box(-8, 27, z0 - 2, z0, TERRACE + C16.ph, 45); for (let i = 0; i < 6; i++) { const x = 27 + i * 8; box(x, x + 8, -75, -31.6 - i * 2.05, 7, 45); }
  for (let i = 0; i <= 6; i++) { const t = i / 6; box(-90, -36.6 - 14.4 * t, -90, -30.1 + 15.4 * t, -2, 45); } box(-90, -51.1, -16, C19.z - C19.court.half - .1, -2, 45); box(-90, -51.1, C19.z + C19.court.half + .1, 31, -2, 45); box(-90, -52.4, 31, 42, -2, 45); box(-59, -51.1, 0, 12, TERRACE + 13.6, 45);

  // 进窟：眼睛慢慢适应。窟里的光是着色器自己算的，不跟着太阳变；曝光加大、太阳和天光收小，门外还是一片亮，人不会在暗处发光
  let eye = 0, last = null, painter = wallPainter(lowPower ? .5 : 1), walls = null; const glow = []; const deepIn = (p) => { if (p.y < TERRACE - .5) return 0; let k = 0; for (const c of [C17, C16]) if (Math.abs(p.x - c.x) < c.half + 3.4) k = Math.max(k, .42 * smooth(-.2, c.porch * .8, c.z - p.z) + .58 * smooth(c.porch + .3, inner(c) + 2, c.z - p.z)); if (Math.abs(p.z - C19.z) < 4) k = Math.max(k, .86 * smooth(-.3, 2.4, C19.x - p.x)); return k; };
  const adapt = (k) => { eye = k; const dim = 1 - .6 * k; sun.intensity = LIGHT.sun * (1 - .42 * k); air.intensity = LIGHT.air * dim; U.day.value = dim; scene.fog.color.copy(shade).multiplyScalar(dim); if (renderer) renderer.toneMappingExposure = LIGHT.out + (LIGHT.in - LIGHT.out) * k; };
  const place3d = {
    root, sun, solids, pitch: .02, far: 430, // 刚到时平着看出去，整道崖在画面里
    update(tms, focus) {
      const dt = last === null ? 9 : Math.min(9, Math.max(0, (tms - last) * .001)); last = tms; U.clock.value = tms * .001 % 3600;
      if (painter?.step(lowPower ? 3 : 4)) { walls = L.wallTexture(painter, lowPower); mat.own.push(walls); U.walls.value = walls; painter = null; } else if (walls && U.done.value < 1) U.done.value = Math.min(1, U.done.value + dt * 1.5); // 壁画：进来以后每一格画一点，画好了才淡入
      if (focus) { U.peek.value.set(focus.x, focus.y, focus.z, 1); const to = deepIn(focus); cast.cast = to < .45 || focus.x < C19.x && focus.x > C19.x - 9.5 && Math.abs(focus.z - C19.z) < 1 ? .5 : 0; /* 窟里没有太阳就没有长影子，第 19 窟门口射进来的那一条除外 */ adapt(to + (eye - to) * Math.exp(-dt / (to > eye ? 1.4 : .6))); const near = focus.y > TERRACE - 1 && focus.x < 24; for (const o of glow) o.visible = near; } else U.peek.value.w = 0;
    },
    get painted() { return U.done.value === 1; },
    dispose() {
      root.removeFromParent(); free(); sun.shadow.dispose(); painter = null; Object.assign(scene, old); delete scene.userData.ground;
      if (kept) { Object.assign(renderer.shadowMap, { enabled: kept.on, type: kept.type, autoUpdate: kept.auto }); renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure; }
    },
  };
  scene.onBeforeRender = (_r, _s, camera) => { if (camera.isPerspectiveCamera) fade.run(camera); };
  first?.(place3d); await pause(); // 灯、雾、影子、踏步都定好了，以后不再动

  // ---- 柱、塔、立面、别的窟口 ----
  for (const [name, g, list, r] of columns(lowPower)) { still(fade.add(many(name, g, mat.carve, list, { cast: true }), mat.carveCut, list.map((m) => stand(m, r, 4.6)))); await pause(); }
  put('front19', (await batch('front', [(b) => dress(b, lowPower)])).build(), mat.carve); await pause(); put('stupa', (await batch('stupa', [(b) => stupa(b, lowPower), (b) => { const s = new Skin(); furniture(b, s, lowPower); plaques(b); }])).build(), mat.carve); await pause(); put('fronts', (await batch('fronts', [(b) => others(b, lowPower)])).build(), mat.carve); await pause();
  for (const o of [A.shafts(U, lowPower), A.motes(U, lowPower), A.flames(U)]) glow.push(still(o)); still(A.falls(U)); more?.();

  // ---- 草木、水汽、贴地的暗影 ----
  const plan = N.planting(lowPower); await pause(); reseed(4); const warm = (q) => [.86 + .34 * q, .9 + .22 * q, .8 + .2 * q], ground = (t) => place(t.x, N.land(t.x, t.z) - .06, t.z, noise(t.x * 3, t.z * 3) * 14, 0, 0, [t.s, t.s * (.95 + .1 * noise(t.z, t.x)), t.s]);
  for (const kind of [0, 1]) { const g = N.broad(lowPower, kind), l = TREES.filter((t) => t.kind === kind).map(ground); await pause(); still(fade.add(many('tree-bark' + kind, g.bark, mat.bark, l, { cast: true, late: 120 }), mat.barkCut, l.map((m) => { const s = m.elements[5]; return stand(m, (kind ? .62 : .44) * s, 2.8 * s); })), 120); many('tree-leaf' + kind, g.leaf, mat.leaf, l, { cast: true, hue: warm, late: 120 }); await pause(); }
  { const g = N.bamboo(lowPower), l = plan.bamboo.map(([x, y, z, s], i) => place(x, y, z, i * 2, 0, 0, s)); still(fade.add(many('bamboo-bark', g.bark, mat.bark, l, { cast: true, late: 200 }), mat.barkCut, l.map((m) => stand(m, .75, 6))), 200); many('bamboo-leaf', g.leaf, mat.leaf, l, { cast: true, hue: warm, late: 200 }); await pause(); }
  many('grass', N.tuft(0), mat.wild, plan.grass.map(([x, y, z, s]) => place(x, y, z, rnd() * 6.3, 0, 0, [s, s * (.7 + .6 * rnd()), s])), { hue: (q, i) => { const d = plan.grass[i][4], k = .8 + .36 * q; return [k * (1 + .34 * d), k * (1 + .06 * d), k]; }, late: 160 }); many('fern', N.tuft(1), mat.wild, plan.fern.map(([x, y, z, s]) => place(x, y, z, rnd() * 6.3, 0, 0, s)), { hue: warm, late: 260 }); await pause();
  many('vines', N.curtain(), mat.wild, plan.ledge.map(([x, y, z, s, a]) => place(x, y, z, a, 0, 0, [s, s * (.7 + rnd()), s])), { hue: warm, late: 300 }); many('hill', N.canopy(lowPower), mat.wild, plan.hill.map(([x, y, z, s]) => place(x, y, z, rnd() * 6.3, 0, 0, [s, s * (.8 + .5 * rnd()), s])), { hue: (q) => [.62 + .5 * q, .72 + .34 * q, .6 + .3 * q], late: 500 }); await pause();
  // 崖脚的碎石：风化掉下来的，靠着崖，窟口前面扫开了
  { reseed(63); const list = [], open = [[C17.x, C17.half + .4, 0], [C16.x, C16.half + .4, 0], [C19.z, C19.court.half + .3, 1], ...MOUTHS.filter((m) => m.y < TERRACE + .3).map((m) => { const f = frame(m); return [Math.abs(f.n[0]) > .7 ? f.z : f.x, m.w / 2 + .2, Math.abs(f.n[0]) > .7 ? 1 : 0]; })], n = lowPower ? 110 : 250;
    for (let i = 0; i < 9000 && list.length < n; i++) { const west = rnd() < .5, a = west ? -14 + 53 * rnd() : -36 + 62 * rnd(), d = .02 + 1.15 * rnd() ** 2.4, x = west ? -51 + d : a, z = west ? a : -30 + d, off = fromFoot(x, z), s = (.045 + .13 * rnd() ** 2) * (d < .3 ? 1.5 : 1); if (off < -.1 || off > 1.4 || open.some(([q, w, e]) => e === +west && Math.abs(a - q) < w)) continue; list.push(place(x, TERRACE + s * .2, z, rnd() * 6.3, rnd() * .5, 0, [s * 1.3, s * .8, s])); }
    many('rubble', N.pebble(), mat.stone, list, { hue: (q) => [.8 + .5 * q, .78 + .46 * q, .74 + .4 * q], late: 60 }); }
  still(A.mist(U, lowPower), 600); const spot = (c, u, d, w) => { const [x, z] = at(c, u, d); return [x, TERRACE + .004, z, w, w]; };
  still(contact([...TREES.map((t) => [t.x, N.land(t.x, t.z) + .05, t.z, 3 * t.s, 3 * t.s]), ...ROCKS.map((r) => [r.x, elevation(r.x, r.z) + .03, r.z, 3.1 * r.r, 2.9 * r.r]), ...[C17, C16].flatMap((c) => [...pillars(c).map(([u, d]) => spot(c, u, d, 1.7)), ...porchPosts(c).map(([u, d]) => spot(c, u, d, 1.4))]), ...NAVE.map(([u, d]) => spot(C19, u, d, 1.4)), spot(C19, 0, STUPA.d, 4.3), ...[-1, 1].map((s) => spot(C19, s * C19.porch.post, .3 - C19.porch.out, 1.4))]), 40); return place3d;
  } catch (e) { root.removeFromParent(); free(); if (kept) { Object.assign(renderer.shadowMap, { enabled: kept.on, type: kept.type, autoUpdate: kept.auto }); renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure; } Object.assign(scene, old); throw e; }
}
