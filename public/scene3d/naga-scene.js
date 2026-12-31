// 静山寺 · 龙宫的画面（#762）：海边、三道宝阶、海底的城和大殿。位置和尺寸只从 shared/naga.js 读；经文依据、哪些是设计见 docs/sutra/places/naga.md。
// 水、光、海面、鱼在 naga-water.js；地形和阶 naga-land.js；大殿 naga-hall.js；城 naga-city.js；城外的海宫 naga-far.js；小件 naga-parts.js；这里只管摆在哪里。
// 镜头、访客、点地面由 realm.js 做；人物还没有做，座位空着。能走的地方膝盖到头顶之间不放东西。
// 着色器尽量少（进场卡顿几乎全是编译，#758）：实物全部是一种材质 mat.solid，单件也用 InstancedMesh；地是另一种。
import * as T from '../vendor/three.module.min.js';
import { unpack } from './landscape.js';
import { SEA, FLOOR, REST, STAIRS, CITY, GATE, DECKS, HALL, PILLARS, THRONE, ROWS, PLAZA, BANNERS, LAMPS, TOWERS, COLUMNS, CORAL, PEARLS, SIDES, PALACES, KIOSK, GROVES, TREE, buildNaga, elevation } from '../shared/naga.js';
import { coarse } from './near-far.js';
import { WATER, bubbles, dome, fish, halos, materials, motes, petals, pools, rays, surface, textures, waterline, KEY } from './naga-water.js';
import { sunShade } from './grounded.js';
import { contacting, solidsOf } from './ground-shadow.js';
import * as P from './naga-parts.js';
import * as C from './naga-city.js';
import { FLIGHTS, land, rail, railFar, stairs, terrain, seabed } from './naga-land.js';
import { chandelier, deck, hall, NAVE, pillar, plainPillars } from './naga-hall.js';
import { Relief, blankTrim, cleave, faces, loadTrim, plain, sways } from './naga-forms.js';
import { farPalaces, picture } from './naga-far.js';
import { createFinish } from './finish.js';
import { createCull } from './naga-cull.js';
import { createHeroes, fading, whole, worn } from './hero.js';

const PARTS = ['banner', 'silkCanopy', 'silkLayers', 'meal'];
const HY = FLOOR + HALL.high, DY = FLOOR + DECKS[0].high, FRONT = HALL.z + HALL.hd, PI = Math.PI;
const { fbm, reseed, rnd, span, smooth } = P, tone = new T.Color();

export async function buildScene({ scene, renderer, lowPower, signal, first, more, bring, after, change = (f) => f() }) { // change(做什么)：已经在画的换样子，换的那一刻化开
  const kit = new Map(), low = lowPower, get = (f) => new URL('../' + f, import.meta.url).href; // 先叫下载，要用时才等：地、海、宝阶都用不到
  const trimmed = loadTrim(low, signal), seen = trimmed.then(() => picture(get(`textures/naga-vista${low ? '-half' : ''}.webp`), signal)), kits = Promise.all(PARTS.map(async (n) => { const r = await fetch(get(`models/sutra-${n}.bin`), { signal }); if (!r.ok) throw new Error('Scene HTTP ' + r.status); for (const [k, v] of unpack(await r.arrayBuffer())) kit.set(k, P.dress(v.geometry)); }));
  for (const p of [trimmed, seen, kits]) p.catch(() => {}); // 失败在等的地方报
  signal?.throwIfAborted();
  const fin = createFinish({ renderer, lowPower, signal }), fine = (g, o) => fin.smooth(g, { ground: 0, refine: 0, glow: ['mat', 2], turned: true, ...o }); P.useFinish(fin);
  // 光：[x, z, 半径, r, g, b]。灯和窗画进一张图（naga-water.js 的 pools）；中间大殿的光另外算
  const pool = (list, r, c) => list.map((p) => [p.x, p.z, r, ...c]), lights = [
    ...pool(LAMPS, 5.5, [2.6, 2.0, 1.2]), ...pool(COLUMNS, 6, [.7, .58, .36]), ...pool(SIDES, 19, [2.2, 1.2, .5]), ...pool(PALACES, 13, [1.6, .84, .32]), ...pool(TOWERS, 11, [1.4, .76, .3]), ...pool([{ x: GATE.x, z: GATE.z }, { x: -GATE.x, z: GATE.z }], 19, [1.3, .74, .3]),
    [CORAL.x, CORAL.z, 34, .95, .30, .22], [CORAL.x, CORAL.z, 13, .8, .45, .3], [PEARLS.x, PEARLS.z, 36, .40, .46, .42], [PEARLS.x, PEARLS.z, 13, .55, .50, .36], [KIOSK.x, KIOSK.z, 24, 1.2, .72, .32], [0, -240, 16, .5, .36, .2], ...GROVES.map((p) => [p.x, p.z, 12, .12, .42, .26])];
  await fin.rest(); const made = await fin.rest.run(textures()); await fin.rest(); const tex = { ...made, trim: null, pool: pools(lights, buildNaga().blocks) }; await fin.rest(); tex.trim = blankTrim();
  // 落地（#787，grounded.js）：从上方来的一道日光，东西在地上、阶上、墙上都有影子；墙脚、柱脚一条接触暗
  tex.feet = await fin.rest.run(contacting({ x0: -112, x1: 112, z0: -318, z1: -78 }, solidsOf(buildNaga().blocks), low ? 640 : 1536)); const shade = tex.shade = sunShade({ renderer, dir: KEY, box: { x0: -112, x1: 112, y0: FLOOR - 1, y1: 2, z0: -312, z1: 66 }, size: low ? 2048 : 4096 }); await fin.rest();
  const mat = materials(tex, lowPower), { U } = mat, root = new T.Group(), lots = lowPower ? .42 : .9; root.name = 'naga'; scene.add(root);
  const look = { background: scene.background, fog: scene.fog }; scene.background = null; scene.fog = new T.Fog(0x0b4a63, 6, 140); scene.userData.ground = { elevation, flights: [], pads: [], light: { dir: KEY.toArray(), cast: .62, soft: .18 } };
  if (renderer) { renderer.shadowMap.enabled = false; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; }
  // 场景的灯只照访客：景自己在着色器里算
  const hemi = new T.HemisphereLight(0xffffff, 0x556677, 2), sun = new T.DirectionalLight(0xffffff, 1.5); sun.position.set(.3, .84, .3); root.add(hemi, sun);

  const pose = new T.Object3D(), add = (name, geometry, material) => { const m = new T.Mesh(geometry, material); m.name = name; root.add(m); return m; };
  const cull = createCull(U.peek.value), before = scene.onBeforeRender; // 每一样：镜头外的、被水面盖住的不送去画，近的先画（naga-cull.js）
  // rows: [x, y, z, 转角, sx, sy, sz]；far：远的那一种形体，beyond 米以外用；first：先画一遍深度（只给量过省得到的：大殿、近处的栏楯）；whole：永远不挖洞；open：一直用会挖洞的材质（金线网）；thin：整件都是薄片（海草、贝、幡、坐垫……），两面都画
  const many = (name, geometry, rows, tint, { far = null, beyond = 60, first = false, whole = false, open = false, thin = false } = {}) => {
    const g = faces(plain(geometry)), n = rows.length, m = new T.InstancedMesh(g, open ? mat.cut : thin ? mat.thin : mat.solid, n); m.name = name;
    rows.forEach(([x, y, z, ry = 0, sx = 1, sy = sx, sz = sx], i) => { pose.position.set(x, y, z); pose.rotation.set(0, ry, 0); pose.scale.set(sx, sy, sz); pose.updateMatrix(); m.setMatrixAt(i, pose.matrix); const c = tint ? tint[i] : 0xffffff; m.setColorAt(i, c.isColor ? c : tone.setHex(c)); });
    m.computeBoundingSphere(); root.add(m);
    const twin = (tail, shape, material) => { const t = new T.InstancedMesh(shape, material, n); t.name = name + tail; t.boundingSphere = m.boundingSphere; root.add(t); if (material === mat.depth) t.instanceMatrix = m.instanceMatrix; else { t.instanceMatrix.copy(m.instanceMatrix); t.instanceColor = m.instanceColor.clone(); } return t; };
    const o = { beyond, first: first ? twin('-depth', g, mat.depth) : null, far: far ? twin('-far', faces(plain(far)), mat.solid) : null, cut: whole || open ? null : twin('-cut', g, mat.cut) }; if (first) { o.first.renderOrder = -5; m.userData.together = o.first.userData.together = name; } cull.add(m, o); return m; // 深度和颜色要一起出来
  };
  const one = (name, geometry, x = 0, y = 0, z = 0, ry = 0, s = 1, more) => many(name, geometry, [[x, y, z, ry, s]], null, more);
  const glow = [], shine = (x, y, z, size, k = 1, c = [1, .86, .6]) => glow.push([x, y, z, size, c[0] * k, c[1] * k, c[2] * k]), amber = [1, .62, .28], white = [1, .93, .78];

  await fin.rest();
  // ---- 地 ----
  root.add(dome(U)); await fin.rest(); add('land', terrain(lowPower), mat.ground);
  const floor = new Relief().ink('shell'), flat = (x0, x1, z0, z1, y) => floor.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]); // 铺地：一张
  flat(-CITY.half - 1, CITY.half + 1, CITY.z1 - 1, CITY.z0 + .02, FLOOR); flat(-13.4, 13.4, STAIRS.z0, 66.2, 0); for (const d of DECKS) flat(d.x - d.hw, d.x + d.hw, d.z - d.hd, d.z + d.hd, FLOOR + d.high); const paved = add('floor', floor.done(), mat.ground); { const t = new T.InstancedMesh(paved.geometry, mat.depth, 1); t.setMatrixAt(0, new T.Matrix4()); t.name = 'floor-depth'; t.renderOrder = -5; root.add(t); paved.userData.together = t.userData.together = 'floor'; } // 铺地盖住下面的沙

  await fin.rest();
  // ---- 宝阶、栏楯 ----
  await fin.rest(); one('stairs', await fine(stairs(low), { ground: null, shade: .66 }), 0, 0, 0, 0, 1, { whole: true });
  const steep = [], level = [], PANEL = 3.2, run = (x0, z0, x1, z1, y) => { // 平的一道栏楯：从 0 端到 1 端，头尾各一根望柱
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / PANEL)), ry = Math.atan2(x0 - x1, z0 - z1); for (let i = 0; i < n; i++) level.push([x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * i / n, ry, 1, 1, L / n / PANEL]); };
  for (const [a, b] of FLIGHTS) { const n = 20, w = (a - b) / n; for (let i = 0; i < n; i++) { const z = a - i * w, y = elevation(0, z) + .02; for (const s of [-1, 1]) { steep.push([s * 7.75, y, z, 0, 1, 1, w / PANEL]); if ((a !== STAIRS.z0 || i) && (b !== STAIRS.z1 || i < n - 1)) steep.push([s * 2.95, y, z, 0, 1, 1, w / PANEL]); } } }
  await fin.rest(); many('stair-rail', await fine(rail(PANEL, PANEL * -REST.y / (STAIRS.z0 - REST.z0), 'scroll', 'lapis', low), { ground: null, shade: .66 }), steep, null, { first: !low, far: railFar(PANEL, PANEL * -REST.y / (STAIRS.z0 - REST.z0), 'scroll', 'lapis') }); // 两段的斜度差一点（22/64、26/64）：第二段照比例拉高
  for (const s of [-1, 1]) {
    const h = REST.half + .4; run(s * h, REST.z0, s * h, REST.z1, REST.y); for (const z of [REST.z0 + .3, REST.z1 - .3]) run(s * 7.9, z, s * h, z, REST.y);
    run(s * 13.4, 65, s * 13.4, 50.3, 0); run(s * 8.2, STAIRS.z0 + .2, s * 13.4, STAIRS.z0 + .2, 0); run(s * 7.75, CITY.z0 + .15, s * 11, CITY.z0 + .15, FLOOR);
  }
  for (const d of DECKS) for (const side of 'snew') { // 台边的七宝栏楯：有阶的地方断开
    const st = d.steps.find((q) => q[0] === side), y = FLOOR + d.high, ew = side === 'e' || side === 'w', len = ew ? d.hd : d.hw, at = { s: (t) => [d.x + t, d.z + d.hd], n: (t) => [d.x + t, d.z - d.hd], e: (t) => [d.x + d.hw, d.z + t], w: (t) => [d.x - d.hw, d.z + t] }[side];
    if (!st) { run(...at(-len), ...at(len), y); continue; } for (const s of [-1, 1]) run(...at(s * (st[1] + .3)), ...at(s * len), y);
  }
  await fin.rest(); many('rail', await fine(rail(PANEL, 0, 'wave', 'lapis', low), { shade: .66 }), level, null, { far: railFar(PANEL, 0, 'wave', 'lapis') }); steep.concat(level).forEach((r, i) => { if (!(i % (low ? 2 : 1))) shine(r[0], r[1] + 1.31, r[2], 1, .26); });
  const posts = [-7.75, -2.95, 2.95, 7.75].flatMap((x) => [[x, 0, STAIRS.z0 - .35]]).concat((low ? [] : [-1, 1]).flatMap((s) => [REST.z0 + .1, REST.z1 - .1].map((z) => [s * 7.75, REST.y, z]))); await fin.rest(); many('stair-post', await fine(P.stairPost()), posts, null, { thin: true }); for (const p of posts) shine(p[0], p[1] + 4.42, p[2], 2.6, .5);

  // ---- 水面、镜头、光：到这里天、海、平台、宝阶都有了，先画出来能走（realm.js、warm.js）；大殿、城、珊瑚随后由近到远淡入，城外的海宫最后 ----
  await fin.rest(); const sea = surface(U, land, lowPower), line = waterline(U); root.add(sea, line);
  let now = 0, last = null, side = 0, burst = -1e9; const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  sea.onBeforeRender = (_r, _s, camera) => { // 镜头过了水面：从那一刻起水花散掉；离水面远、水花散完就不画这一片
    const h = camera.matrixWorld.elements[13] - SEA, to = h > 0 ? 1 : -1; if (side && to !== side) { burst = now; U.wash.value.y = to < 0 ? -1 : 1; } side = to;
    U.wash.value.x = reduced?.matches ? 0 : Math.max(0, 1 - (now - burst) / 1300); line.visible = Math.abs(h) < .45 || U.wash.value.x > 0;
  };
  // 人在半路的平台以下，镜头就不出水面：飞过大殿时头顶在 −4.9，跟着的镜头会高过海面，画面忽然变成一片灰白的海（2026-12-31 真的飞一次才看到）
  const eye = new T.Vector3(), below = (camera) => { const p = U.peek.value; if (p.w < .5 || p.z > REST.z1 || camera.position.y <= SEA - .7) return; camera.position.y = SEA - .7; camera.lookAt(eye.set(p.x, p.y, p.z)); camera.updateMatrixWorld(); };
  scene.onBeforeRender = (_r, _s, camera) => { if (!camera.isPerspectiveCamera) return; below(camera); cull.run(camera); };
  const pal = Object.fromEntries(Object.entries({ air: 0xf3d9bd, top: 0x3aa3ad, low: 0x0a3c5e, day: 0xfff4e2, wet: 0x9fe0ee, lamp: 0xffd9a0, g0: 0x6f6a62, g1: 0x1f4a5e, g2: 0x7a5230 }).map(([k, v]) => [k, new T.Color(v)]));
  const heroKits = new Set(), eyeAt = new T.Vector3(); let heroes = null, siyi = null, lit_ = false; const update = (tms, focus, camera) => {
    heroes?.update(tms, focus, camera); if (camera) siyi?.tend?.(tms, siyi.eye.setFromMatrixPosition(camera.matrixWorld)); if (camera && heroKits.size) { const p = U.peek.value; for (const k of heroKits) k.tend(eyeAt.setFromMatrixPosition(camera.matrixWorld), p.w > .5 ? p : null); }
    const step = last === null ? 0 : Math.min(.25, Math.max(0, tms - last) * .001); now = last = tms; if (lit_ && shade.uniforms.sunReady.value < 1) shade.uniforms.sunReady.value = Math.min(1, shade.uniforms.sunReady.value + step * 1.2); U.clock.value = (U.clock.value + step * (reduced?.matches ? .15 : 1)) % 3600; // 减少动态：放慢到几乎不动
    if (!focus) { U.peek.value.w = 0; return; } U.peek.value.set(focus.x, focus.y, focus.z, 1);
    // 访客身上的光跟着走到哪里变：海面上是早晨的日光，水里越深越蓝，殿里是暖的
    const d = SEA - focus.y, wet = smooth(-.3, 1.2, d), deep = smooth(3, 38, d), home = (1 - smooth(18, 26, Math.abs(focus.z - HALL.z))) * (1 - smooth(26, 34, Math.abs(focus.x))) * (1 - smooth(FLOOR + 18, FLOOR + 24, focus.y));
    scene.fog.color.copy(pal.air).lerp(tone.copy(pal.top).lerp(pal.low, deep), wet); scene.fog.near = 30 - 24 * wet; scene.fog.far = 330 - 60 * wet;
    hemi.color.copy(pal.day).lerp(pal.wet, wet).lerp(pal.lamp, home); hemi.intensity = 2.3 - .7 * wet * deep + .5 * home; hemi.groundColor.copy(pal.g0).lerp(pal.g1, wet).lerp(pal.g2, home);
    sun.color.copy(pal.day).lerp(pal.wet, wet * .8); sun.intensity = (2.1 - 1.3 * wet * (.4 + .6 * deep)) * (1 - home * .7);
  };
  first?.({ far: 720, update });

  trimmed.then((t) => change(() => { if (signal?.aborted) return t.dispose(); tex.trim.dispose(); tex.trim = U.trim.value = t; })).catch(() => {}); // 雕花的浮雕到了才换上（化开）：宝阶、大殿、城在这以前是素的，不等它；失败在最后等 seen 的地方报
  await fin.rest();
  // ---- 大殿 ----
  const dais = new Relief(); deck(dais, DECKS[0], 0, 0); await fin.rest(); one('dais', await fine(dais.done(), { shade: .7 }), 0, FLOOR, DECKS[0].z);
  await fin.rest(); const [walls, tops, nets] = cleave(await fine(hall(low), { shade: .74, refine: low ? 0 : .3, shortest: 2.6, ground: HALL.low }), HALL.high + 5); one('hall', walls, 0, FLOOR, HALL.z, 0, 1, { first: true }); one('hall-top', tops, 0, FLOOR, HALL.z, 0, 1, { first: true }); one('hall-net', nets, 0, FLOOR, HALL.z, 0, 1, { open: true }); await fin.rest();
  const coils = PILLARS.filter((p) => p.dragon), at = (p) => [p.x, HY, p.z];
  await fin.rest(); many('pillar', await fine(pillar({ low })), plainPillars(false).map(at)); await fin.rest(); many('pillar-tall', await fine(pillar({ H: NAVE.y - HALL.high, r: .92, low })), plainPillars(true).map(at));
  await fin.rest(); many('dragon-pillar', await fine(pillar({ H: 9 / 1.7, r: .54, coil: true, low })), coils.map((p) => [p.x, HY, p.z, p.x > 0 ? PI / 2 : PI / 2, 1.7])); await fin.rest();
  await kits; signal?.throwIfAborted(); await fin.rest(); const even = 0xededed; many('throne', await fine(P.throne()), [[THRONE.x, HY, THRONE.z, 0, 1.7]], [even], { thin: true }); // even：整座压暗一成半，和高精度的那一件远看一样亮；只调明暗，不改颜色（#783）
  // 师子座、天缯、宝盖：照原来的依据放大 1.7 倍
  await fin.rest(); many('silks', kit.get('silkLayers'), [0, 1, 2].map((i) => [0, HY + (1.98 + i * .19) * 1.7, THRONE.z + .25, 0, (1.2 - i * .1) * 1.7, 1.7, (1.75 - i * .14) * 1.7]), Array(3).fill(even), { thin: true });
  await fin.rest(); one('throne-canopy', P.dress(coarse(kit.get('silkCanopy'), low ? .12 : .075)), 0, HY + 9, THRONE.z + .3, 0, 1.5, { thin: true }); await fin.rest();
  for (const high of [false, true]) many(high ? 'seats-high' : 'seats-low', await fine(P.seatRow(high, low)), ROWS.filter((r) => r.high === high).map((r) => [r.x, HY, r.z, r.x > 0 ? PI : 0]), null, { thin: true });
  await fin.rest(); many('meal', P.dress(coarse(kit.get('meal'), low ? .16 : .1)), ROWS.flatMap((r) => [-2, -1, 0, 1, 2].map((i) => [r.x - Math.sign(r.x) * .98, HY + (r.high ? .62 : .26), r.z + i * 2.3, PI / 2, .95])), null, { thin: true });
  const hung = [[-6.4, 8], [6.4, 8], [-6.4, -2], [6.4, -2]].map(([x, z]) => [x, FLOOR + NAVE.y, HALL.z + z]); await fin.rest(); many('chandelier', await fine(chandelier(), { ground: null }), hung, null, { thin: true }); for (const p of hung) shine(p[0], p[1] - 6.65, p[2], 8, .5, white);
  shine(0, FLOOR + 36.3, HALL.z, 13, .6); shine(0, FLOOR + 9, HALL.z - 14, 60, .5, amber); shine(0, FLOOR + 7, FRONT - 3, 62, .30, amber); shine(0, HY + 7, THRONE.z - 2.4, 13, .4);

  await fin.rest();
  // ---- 城 ----
  const segs = [], q = CITY.half + 1.1; for (const s of [-1, 1]) { for (let i = 0; i < 22; i++) segs.push([s * q, FLOOR, CITY.z0 - 5 - i * 10, -s * PI / 2]); for (let i = 0; i < 8; i++) segs.push([s * (26.4 + i * 9.98), FLOOR, CITY.z0 + 1.1, PI]); } for (let i = 0; i < 20; i++) segs.push([(i - 9.5) * 10.05, FLOOR, CITY.z1 - 1.1, 0, 1.005, 1, 1]);
  await fin.rest(); many('city-wall', await fine(C.wall(low), { shade: .66 }), segs); await fin.rest();
  await fin.rest(); many('wall-tower', await fine(C.wallTower(low), { shade: .66 }), TOWERS.map((p) => [p.x, FLOOR, p.z])); for (const p of TOWERS) { shine(p.x, FLOOR + 16.7, p.z, 5, .5); shine(p.x, FLOOR + 8.6, p.z, 13, .25, amber); }
  await fin.rest(); many('gate-tower', await fine(C.gateTower(low), { shade: .7 }), [-1, 1].map((s) => [s * GATE.x, FLOOR, GATE.z]), null, { thin: true }); for (const s of [-1, 1]) { shine(s * GATE.x, FLOOR + 23.9, GATE.z, 8, .55); shine(s * GATE.x, FLOOR + 7, GATE.z, 24, .22, amber); shine(s * GATE.x, FLOOR + 13.6, GATE.z, 16, .22, amber); }
  await fin.rest(); one('pearl-chain', C.pearlChain(), 0, FLOOR, GATE.z); await fin.rest();
  await fin.rest(); many('palace', await fine(C.palace(low), { shade: .7 }), PALACES.map((p) => [p.x, FLOOR, p.z, p.ry]), PALACES.map((_, i) => [0xffffff, 0xf4e4ff, 0xdffcf4, 0xfff0d8][(i >> 1) % 4])); for (const p of PALACES) { shine(p.x, FLOOR + 4, p.z, 24, .2, amber); shine(p.x, FLOOR + 15.8, p.z, 5, .4); }
  await fin.rest(); await fin.rest(); many('side-hall', await fine(C.sideHall(low), { shade: .7 }), SIDES.map((p) => [p.x, FLOOR, p.z, p.side > 0 ? 0 : PI])); await fin.rest(); many('treasure', await fine(C.treasure(low)), SIDES.map((p) => [p.x, FLOOR + DECKS[2].high, p.z]), [0xffffff, 0x9fe4ea], { thin: true }); for (const p of SIDES) { shine(p.x, FLOOR + 4.9, p.z, 15, .5, p.side > 0 ? white : [.6, .95, 1]); shine(p.x, FLOOR + 4, p.z, 34, .2, amber); }
  const COL = 15 / 1.75; await fin.rest(); many('dragon-column', await fine(pillar({ H: COL, r: .56, coil: true, pearl: true, low })), COLUMNS.map((p) => [p.x, FLOOR, p.z, p.x > 0 ? PI : 0, 1.75])); for (const p of COLUMNS) shine(p.x, FLOOR + 13.9, p.z, 9, .6, white);
  await fin.rest(); many('banner', kit.get('banner'), BANNERS.map((p) => [p.x, FLOOR, p.z, 0, 1.6]), null, { thin: true }); await fin.rest(); many('pearl-lamp', await fine(P.lamp(low ? 7 : 12)), LAMPS.map((p) => [p.x, FLOOR + (Math.abs(p.x) > 47 && Math.abs(p.x) < 53 ? 0 : 0), p.z, 0, 1.3])); for (const p of LAMPS) shine(p.x, FLOOR + 4, p.z, 6, .5, white);
  await fin.rest(); one('kiosk', await fine(C.kiosk(low), { shade: .7 }), KIOSK.x, FLOOR, KIOSK.z, 0, 1, { thin: true }); shine(KIOSK.x, FLOOR + 16.5, KIOSK.z, 7, .5); shine(KIOSK.x, FLOOR + 4, KIOSK.z, 24, .25, amber); await fin.rest();
  // 明珠庭的柱廊
  const bay = 2 * PEARLS.out * Math.sin(PI / PEARLS.n), ringAt = (i) => (i + .5) / PEARLS.n * PI * 2, arc = []; for (let i = 0; i < PEARLS.n; i++) { const a = ringAt(i), b = ringAt(i + 1), x = PEARLS.x + Math.cos(a) * PEARLS.out, z = PEARLS.z + Math.sin(a) * PEARLS.out; arc.push([x, FLOOR, z, -Math.atan2(PEARLS.z + Math.sin(b) * PEARLS.out - z, PEARLS.x + Math.cos(b) * PEARLS.out - x), 1]); shine(x, FLOOR + 9.15, z, 4, .45, white); }
  if (Math.abs(bay - 2 * PEARLS.out * Math.sin(PI / PEARLS.n)) > 1e-6) throw new Error('arcade'); await fin.rest(); many('arcade', await fine(C.arcade(low), { shade: .7 }), arc); await fin.rest();

  for (const o of root.children) if (/^(dais|hall|pillar|dragon-pillar|throne|silks|seats|meal|chandelier)/.test(o.name)) o.userData.together = 'hall'; // 一座大殿一起出来
  more?.(); // 殿和城都好了，先淡入，不等珊瑚
  // ---- 珊瑚、宝珠、礁石、海草 ----
  reseed(29); const corals = [...P.corals(), P.coralGreat()], sets = corals.map(() => [[], []]), HUE = [0xd8322c, 0xe8564a, 0xf2a08c, 0xf4e6d8, 0xc23a5a, 0xe89a3c, 0x7a5cb8, 0x3f9fa8];
  const plant = (k, x, y, z, s, hue = HUE[Math.floor(rnd() * HUE.length)], tall = span(.9, 1.15)) => { sets[k][0].push([x, y, z, rnd() * 6.3, s, s * tall, s]); sets[k][1].push(hue); };
  await fin.rest(); one('coral-bed', C.bed(CORAL.r, 'aqua'), CORAL.x, FLOOR, CORAL.z); one('pearl-bed', C.bed(PEARLS.r, 'coral'), PEARLS.x, FLOOR, PEARLS.z);
  const beds = [0, 1, 2, 3].map((i) => (i + .5) * PI / 2).map((a) => [CORAL.x + Math.cos(a) * CORAL.out, CORAL.z + Math.sin(a) * CORAL.out]); many('small-bed', C.bed(CORAL.small, 'coral'), [...beds.map(([x, z]) => [x, FLOOR, z]), ...GROVES.map((p) => [p.x, FLOOR, p.z, 0, p.r / CORAL.small, 1, p.r / CORAL.small])]);
  plant(4, CORAL.x, FLOOR + .5, CORAL.z, 6.2, 0xe03a2c); for (let i = 0; i < (low ? 8 : 13); i++) { const a = i / (low ? 8 : 13) * PI * 2 + .3, r = i % 2 ? 4.9 : 3.6; plant([0, 1, 2, 0, 3][i % 5], CORAL.x + Math.cos(a) * r, FLOOR + .5, CORAL.z + Math.sin(a) * r, span(1.7, 2.9), [0xf4e6d8, 0xe8564a, 0xe89a3c, 0xf2a08c, 0x3f9fa8, 0xc23a5a][i % 6]); }
  beds.forEach(([x, z], b) => { plant(b % 2 ? 1 : 3, x, FLOOR + .5, z, b % 2 ? 4.2 : 3.4, [0xe89a3c, 0xf4e6d8, 0x7a5cb8, 0xe8564a][b]); for (let i = 0; i < (low ? 3 : 6); i++) { const a = i / (low ? 3 : 6) * PI * 2 + b; plant(i % 3, x + Math.cos(a) * 2.1, FLOOR + .5, z + Math.sin(a) * 2.1, span(1, 1.8)); } });
  const shells = [[PEARLS.x, FLOOR + .7, PEARLS.z - .5, -PI / 2, 4.6]]; for (let i = 0; i < (low ? 4 : 6); i++) { const a = i / (low ? 4 : 6) * PI * 2 + .39; shells.push([PEARLS.x + Math.cos(a) * 5.4, FLOOR + .45, PEARLS.z + Math.sin(a) * 5.4, Math.atan2(Math.cos(a), Math.sin(a)), 1.05]); }
  const town = (x, z) => z < -83 && z > CITY.z1 - 5 && Math.abs(x) < q + 4, free = (x, z) => !town(x, z) && Math.abs(x) > (z < REST.z0 + 6 && z > REST.z1 - 6 ? 14.6 : 10) && land(x, z) < -3.2; // 礁坡和城外
  await fin.rest();
  const bed = seabed(low), rocks = [], weeds = [], green = [], count = () => sets.reduce((n, s) => n + s[0].length, 0), most = low ? 56 : 112;
  for (let i = 0; i < 900 && rocks.length < 16 + 72 * lots; i++) { const x = span(-90, 90), z = span(-84, 46), s = span(.9, 4); if (free(x, z) && Math.abs(x) > 16) rocks.push([x, bed(x, z) - s * .15, z, rnd() * 6.3, s * span(.8, 1.5), s * span(.6, 1.5), s]); }
  for (let i = 0; i < 100 + 1500 * lots; i++) { // 沿阶两旁一路都有：近处密，远处疏
    const near = i % 3, z = span(-82, 44), x = (rnd() < .5 ? -1 : 1) * (near ? span(10.4, 24) : span(18, 80)); if (!free(x, z)) continue;
    const y = land(x, z); if (fbm(x * .11 + 3, z * .11) < .53) { if (count() < most) { const s = span(.9, near ? 2.7 : 4.2); plant(Math.floor(rnd() * 3), x, bed(x, z) - .05, z, Math.min(s, (SEA - y) / 1.9)); } }
    else if (y < -7 && weeds.length < 130 * lots) { weeds.push([x, bed(x, z) - .25, z, rnd() * 6.3, span(.8, 1.5), span(.7, 1.9)]); green.push([0x3f8a5a, 0x2f7a6a, 0x6a8a3a, 0x7a5a3a][Math.floor(rnd() * 4)]); }
  }
  for (const g of GROVES) for (let i = 0; i < (low ? 5 : 11); i++) { const a = rnd() * 6.3, r = Math.sqrt(rnd()) * (g.r - .9); weeds.push([g.x + Math.cos(a) * r, FLOOR + .4, g.z + Math.sin(a) * r, rnd() * 6.3, 1.5, span(1.5, 2.6)]); green.push([0x3f9a5a, 0x2f8a72, 0x7a9a3a][i % 3]); } // 殿后的海草园
  for (const s of [-1, 1]) for (let i = 0; i < 34 * lots; i++) { const x = s * span(104, 118), z = span(-300, -92); weeds.push([x, bed(x, z) - .1, z, rnd() * 6.3, 1.6, span(1.4, 2.8)]); green.push(0x2f7a6a); } // 城墙外
  for (let i = 0; i < (low ? 6 : 10); i++) { const s = i % 2 ? 1 : -1, z = [22, -34, -58, 4, -46][i >> 1], x = s * 12.4; shells.push([x, bed(x, z) + .1, z, -s * 1.2, span(1, 1.7)]); }
  corals.forEach((g, k) => many(['coral-bush', 'coral-fan', 'coral-tube', 'coral-tall', 'coral-great'][k], k === 1 ? sways(g) : g, ...sets[k], { thin: k === 1 })); many('clam', P.clam(), shells, null, { thin: true }); for (const s of shells) shine(s[0], s[1] + .42 * s[4], s[2], 2.6 * s[4], .45, white);
  await fin.rest(); many('rock', P.rock(), rocks, rocks.map((_, i) => [0x2e4048, 0x3c3a44, 0x2a4a48, 0x46383c][i % 4])); many('kelp', sways(P.kelp()), weeds, green, { thin: true });
  // 沙地上一片片矮海草：阶的两边看得最近
  reseed(47); const lawn = [], hue = []; for (let i = 0; i < 3400 && lawn.length < (lowPower ? 70 : 190); i++) { const x = (i % 2 ? 1 : -1) * span(9.6, 22), z = span(-82, 40); if (!free(x, z) || fbm(x * .22 + 5, z * .22 + 9) < .52) continue; lawn.push([x, land(x, z) - .04, z, rnd() * 6.3, span(1.1, 1.9), span(1, 2)]); hue.push([0x6fae6a, 0x4f9a78, 0x8fae58, 0x5aa39a][i % 4]); }
  await fin.rest(); many('sea-grass', sways(P.seagrass()), lawn, hue, { thin: true });

  await fin.rest();
  // ---- 海边 ----
  reseed(3); const t = P.tree(); many('tree', t.wood, [[TREE.x, 0, TREE.z]], [new T.Color(1.76, 2.53, 3)]); // 干、花的颜色照走近时换上的那一棵调（siyi-hero.js，Chrome 量的平均色），换的时候不变亮变暗
  const blooms = t.tips.filter((_, i) => i % (low ? 3 : 2) === 0);
  await fin.rest(); many('blossom', P.tuft(), blooms.map((p) => [TREE.x + p.x, p.y + .1, TREE.z + p.z, rnd() * 6.3, span(.85, 1.35)]), blooms.map(() => new T.Color([0xf7c6c4, 0xfbe6da, 0xf2a6ac, 0xffe2b8][Math.floor(rnd() * 4)]).multiply(tone.setRGB(1.46, 1.51, 1.3))), { thin: true });
  const strand = []; for (let i = 0; i < (low ? 14 : 24); i++) { const x = (i % 2 ? 1 : -1) * span(16, 46), z = span(52, 78), k = span(.4, 1.5); strand.push([x, land(x, z) - k * .2, z, rnd() * 6.3, k * 1.3, k * .8, k]); }
  await fin.rest(); many('shore-rock', P.rock(), strand, strand.map((_, i) => [0x6a6258, 0x7a7064, 0x5a5a58][i % 3]));

  await fin.rest();
  // ---- 城外的诸海宫 ----
  const vista = await seen, away = await farPalaces(U, vista, renderer, low, signal); away.userData.late = 1000; root.add(away);
  // ---- 水 ----
  reseed(71); const beams = []; for (let i = 0; i < (lowPower ? 16 : 34); i++) { const down = i % 3 === 0; beams.push([(i % 2 ? 1 : -1) * span(3, down ? 34 : 78) + 9, down ? span(-60, 40) : span(-250, -70), down ? span(1.6, 4.6) : span(3, 9), down ? span(18, 30) : span(38, 58)]); } root.add(rays(U, beams));
  // 鱼群：阶旁、平台前、大道上空、殿顶四周；小的一群群远远地绕
  const shoal = []; [[-22, -9, -2, 13, 1], [24, -8, 6, 11, -1], [0, -27, -52, 26, 1], [-26, -36, -76, 12, -1], [0, -34, -126, 21, 1], [30, -31, -150, 15, -1], [14, -5.5, 24, 8, 1], [-34, -30, -170, 16, 1], [60, -36, -126, 13, 1],
    [-40, -12, 8, 16, 1], [52, -20, -44, 18, -1], [0, -17, -200, 40, -1], [-70, -28, -230, 26, 1]].forEach(([x, y, z, r, way], k) => { const far = k > 8; for (let i = 0; i < (lowPower ? (far ? 12 : 8) : far ? 32 : 22); i++) shoal.push([x, y + span(-1.4, 1.4) * (far ? 1.8 : 1), z, r + span(-2, 2), k + rnd() * .9 + rnd() * .5, way * span(.8, 1.1), far ? span(.5, .9) : span(.7, 1.3), k % 3 === 2 ? 1 : 0]); }); root.add(fish(U, shoal));
  const fall = []; for (let i = 0; i < (lowPower ? 100 : 260); i++) { const inside = i % 3 === 0, x = inside ? span(-24, 24) : span(-15, 15), z = inside ? span(-216, -183) : span(-176, -92), h = inside ? 8.6 : span(9, 15); fall.push([x, (inside ? HY : FLOOR) + h, z, h, rnd(), span(.15, .25), Math.floor(rnd() * 5), span(.012, .022) * 8 / h]); } root.add(petals(U, fall));
  const lit = halos(U, tex, glow), dust = motes(U, tex, lowPower ? 180 : 520);
  const vents = []; for (const c of shells) vents.push([c[0], c[1] + .4 * c[4], c[2], c[4] > .5 ? 1.15 : .8]); // 贝
  for (const x of [-1, 1]) { for (const [z, a] of [[39, 10.6], [31, 11.4], [24, 13.2], [17, 14.6], [10, 12], [2, 10.4], [-7, 11.6], [-30, 11], [-41, 12.6], [-54, 11], [-70, 13]]) vents.push([x * a, land(x * a, z), z + x, 1]); vents.push([x * 22.4, FLOOR, GATE.z - 4, 1.2], [x * 40, FLOOR, -156, 1.2], [x * 41, FLOOR, -212, 1], [x * 27, FLOOR, -112, 1]); } // 沙地、楼脚、台脚
  for (const p of LAMPS) vents.push([p.x + Math.sign(p.x) * .8, FLOOR + (Math.abs(p.x) < 38 && p.z > -230 && p.z < -158 ? 1.5 : 0), p.z, .8]); vents.push([CORAL.x + 2, FLOOR + .7, CORAL.z + 4.6, 1.2], [CORAL.x - 3, FLOOR + .7, CORAL.z + 4, 1]); // 灯柱脚、珊瑚
  const air = bubbles(U, vents.filter((_, i) => !lowPower || i % 2 === 0), lowPower ? 16 : 30); root.add(lit, dust, air);
  const view = new T.Vector2(); lit.onBeforeRender = dust.onBeforeRender = air.onBeforeRender = (r, _s, _c, _g, m) => { m.uniforms.tall.value = r.getDrawingBufferSize(view).y; m.uniformsNeedUpdate = true; };

  root.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); root.updateMatrixWorld(true);
  await shade.draw(cull.whole().filter((o) => !/kelp|sea-grass|net|silks|chain|blossom/.test(o.name)).map(({ geometry, far, all }) => ({ geometry: (low && far) || geometry, all })), fin.rest); lit_ = true;
  const holes = cull.ready(fin.rest).catch(() => {}); // 哪几件挡在镜头和人之间：要用的格子在背后先算好，走近时不会停
  heroes = createHeroes({ root, lowPower, signal, bring, after }); // 走近时师子座换上高精度的（#783）；宝盖不换
  heroes.add(whole({ key: 'throne', file: 'throne-hero.js', at: { x: THRONE.x, y: HY, z: THRONE.z }, reach: [7, 16, 7], near: 17, far: 21, fade: 900, tiers: { hero: { slots: 1, faces: 40000 }, mid: { slots: 1, faces: 13000 } }, was: () => root.children.filter((o) => ['throne', 'silks'].includes(o.name.replace(/-cut$/, ''))) }));
  const shoreTree = () => root.children.filter((o) => /^(tree|blossom)(-cut)?$/.test(o.name));
  heroes.add({ key: '思夷华树', near: 16, far: 20, fade: 1100, tiers: { hero: { slots: 1, faces: 40000 }, mid: { slots: 1, faces: 8200 } }, spots: [{ x: TREE.x, y: 0, z: TREE.z, boxes: [[TREE.x, 5, TREE.z, 7.5, 6.5, 7.5]] }],
    load: async ({ tier, uniforms, away }) => { const m = await import('./siyi-hero.js'), rough = tier !== 'hero', less = await away(...m.WORK, true), kit = m.load(T, { air: WATER, low: rough, uniforms: { peek: U.peek, clock: U.clock }, fade: fading(uniforms), made: rough ? less : await away(...m.WORK, false), less: rough ? null : less }), { dispose } = kit; kit.eye = new T.Vector3(); siyi = kit; kit.dispose = () => { if (siyi === kit) siyi = null; dispose(); }; return worn(kit, shoreTree(), uniforms, true); } });
  heroes.soon(async () => { // 入海宝阶（#783）：身边几段的级边、级面、栏楯
    const S = await import('./seastair-hero.js'), was = () => root.children.filter((o) => /^stair-rail(-depth|-far|-cut)?$/.test(o.name));
    return { key: '入海宝阶', near: 12, far: 15, fade: 900, tiers: { hero: { slots: 2, faces: 2 * 11700 }, mid: { slots: 2, faces: 2 * 3500 } }, spots: S.spots(), load: async ({ tier, slots, uniforms, away }) => S.load({ made: await away('seastair-carve.js', 'carve', tier !== 'hero'), material: mat.solid, cut: mat.cut, was: was(), slots, uniforms }) };
  });
  if (!lowPower) for (const i of [0, 1]) heroes.soon(async () => (await import('./naga-way-hero.js')).pieces({ mat, kits: heroKits, was: (re) => root.children.filter((o) => re.test(o.name)) })[i]); // 路边的幢幡、大殿的座（#783）
  return {
    root, get heroes() { return heroes; }, far: 720, // 最远的海宫离大殿 420 米；realm.js 的镜头平常只画到 330
    update, holes,
    dispose() {
      shade.dispose(); tex.feet.map.dispose(); delete scene.userData.ground; heroes.dispose(); root.removeFromParent(); root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); o.material?.dispose(); });
      for (const x of [...kit.values(), ...['noise', 'caustic', 'dot', 'wave', 'trim', 'pool'].map((k) => tex[k]), vista, away.userData.map, mat.solid, mat.thin, mat.ground, mat.cut, mat.depth]) x.dispose(); vista.image?.close?.(); scene.onBeforeRender = before; Object.assign(scene, look);
    },
  };
}
