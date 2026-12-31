// 静山寺 · 忉利天的画面（#692、#710 放大重做）。位置和尺寸只从 shared/trayastrimsa.js 读；经文依据、哪些是设计见 docs/sutra/places/trayastrimsa.md。
// 能走的地方没有柱子、树干、栏杆；花不过膝；罗网、宝盖、宝珠都在头顶以上。人物、镜头、点地面由 realm.js 做，这里只放景、天空、雾、灯光。
// 分工：traya-mould 拼形、traya-look 材质和天空、traya-palaces 城和宫、traya-land 地和池、traya-plants 树和花、traya-far 远景、traya-field 远近粗细和镜头外不画。
import * as T from '../vendor/three.module.min.js';
import { unpack } from './landscape.js';
import { CITY, COMPOUNDS, GARDENS, GATE, GROUND_HALF as G, HALL, MARKETS, NAGA, PALACE, PILLARS, PONDS, POOL, SEATS, STAIRS, STONE_OFF, TREE, VILLAGES, buildTrayastrimsa, elevation } from '../shared/trayastrimsa.js';
import { cumulus } from './yama-forms.js';
import { createFinish, single } from './finish.js';
import { createHeroes, lotusBeds, planted, whole } from './hero.js';
import { FAR as LOTUS_FAR, WAS as LOTUS } from './lotus-far.js';
import { DAY_BOXES, DAY_FAR, DIM, tinge } from './tree-far.js';
import { RAIL_K, RAIL_TINT, railFar, railRows } from './traya-rail-far.js';
import { heroUniforms } from './near-far.js';
import { contacting, solidsOf } from './ground-shadow.js';
import { LAYOUT, buildStairs } from './jeweled-stairs.js';
import { createField } from './traya-field.js';
import { picture } from './backdrop.js';
import { backdrop, pictures as farPictures, scenery } from './traya-far.js';
import { MID as GATE_MID, picture as doorPicture, southGate } from './traya-gate.js';
import { canSqueeze } from './bc3.js';
import { BLOOMS, CLOUD_Y, RIM, ground, nandaPool, planTexture, rimRail, rimRows, skirt, water } from './traya-land.js';
import { PLAN, billows, heavens, materials, netTexture, noiseTexture, softDot, veils } from './traya-look.js';
import { C, rgb, rnd, seedAt, span } from './traya-mould.js';
import { foot } from './traya-summit.js';
import { createTrayaDevas } from './traya-devas.js';
import * as F from './traya-palaces.js';
import { CROWN, PAIRS, blossom, cloudTuft, dayTree, planting, treeCrown, treeWood } from './traya-plants.js';

export { CLOUD_Y, CROWN, RIM };
const PARTS = ['lily']; // 用到的经景模型，和 app.js 的预载名单一致（test/split-models.test.js）
export const ROOFS = [C.lapis, C.teal, 0xd9a441, C.ruby, 0x5fa8d8, 0x8f5fb0, 0x3f8f6a]; // 瓦的颜色：紧邻的两座不一样
const FINE = new Set(['tree-crown', 'tree-trunk', 'wall-foot', 'day-tree-crown']); // 人走得到跟前、建得快的：手机近处也用最细的
const TURN = [0, 1, 2, 3].map((k) => k * Math.PI / 2), TERRACE = 2.4;
// 远景要看到几百米外，楼有三十到八十米高：realm.js 的镜头只画到 330 米、照平地的寺取景，画之前在这里放宽，画面往上移一点（人在画面下方，城门、天空看得全）
export const VIEW = { near: .12, far: 1500, fov: 64, view: { enabled: true, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: -.075, width: 1, height: 1 } };

export async function buildScene({ scene, renderer, lowPower, signal, first, later: soon, ground: stood, more, bring, after }) { // later：自己的人到了；ground：看得到地面了；more()：身边的门廊、正面的殿好了，先淡入，不等两侧和远城（#758）
  const kit = new Map(), fin = createFinish({ renderer, lowPower, signal }), near = lowPower ? .55 : 1;
  await Promise.all(PARTS.map(async (n) => { const r = await fetch(new URL(`../models/sutra-${n}.bin`, import.meta.url).href, { signal }); if (!r.ok) throw new Error('Scene HTTP ' + r.status); for (const [k, v] of unpack(await r.arrayBuffer())) kit.set(k, v.geometry); }));
  signal?.throwIfAborted();
  const world = buildTrayastrimsa(), peek = { value: new T.Vector4(0, 0, 0, 0) }, clock = { value: 0 }, fine = heroUniforms(), stairs = await buildStairs({ lowPower, signal, sea: CLOUD_Y, peek, heroes: fine });
  // 贴图先叫下载，不抢地面和自己的人：南门的先，远城的接着
  const small = lowPower || !!renderer && !canSqueeze(renderer), breath = { value: 1 }, door = Promise.resolve(soon).then(() => picture(doorPicture(small), signal)), views = new Map(farPictures(small).map((u) => [u, door.then(() => picture(u, signal))])); for (const p of [door, ...views.values()]) p.catch(() => {}); // 失败在等的地方报
  await fin.rest(); const { trees, planters, flowers } = planting(lowPower), size = lowPower ? 512 : 1024;
  await fin.rest(); const touch = await fin.rest.run(contacting({ x0: -PLAN, x1: PLAN, z0: -PLAN, z1: PLAN }, solidsOf(Object.fromEntries(Object.entries(world.blocks).filter(([k]) => !/^(corner|hall|rail|pool)/.test(k)))), size));
  await fin.rest(); const plan = await fin.rest.run(planTexture(size, trees)); await fin.rest(); const tex = { noise: noiseTexture(), net: netTexture(), dot: softDot(), plan, near: touch.map }; await fin.rest();
  const mat = materials({ fin, tex, peek, clock, area: touch.area, heroes: fine }), root = new T.Group(), field = createField(root, G, { x0: -GATE.half, x1: GATE.half, z0: GATE.z0 + .5, z1: GATE.z1 - .5, high: GATE.high }); root.name = 'trayastrimsa'; scene.add(root);
  const add = (name, geometry, material, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geometry, material); m.name = name; m.position.set(x, y, z); root.add(m); return m; };
  // 一种东西：make(2 近 | 1 中 | 0 远)，r0、r1 是换的距离，没有 r1 就只有近、中两种；手机多半只有中、远两种，圈也小；end 以外看不到了，不画
  // 有画面时：大件最细的一种先用中的顶着，场景先出来，细的一件件后补（later）
  const later = [], put = async (name, make, rows, r0, r1, tint, material = mat.stone, end = Infinity) => {
    await fin.rest(); const slow = renderer && !lowPower && r1, mid = make(1); await fin.rest(); const mesh = field.add(name, material, (r1 < 0 ? [[lowPower ? mid : make(2), r0], [make(0), end]] : lowPower ? (r1 && FINE.has(name) ? [[make(2), r0 * .45], [mid, r1 * .7], [make(0), end]] : [[mid, Math.max(r0 * .8, r1 * .6)], [make(0), end]]) : r1 ? [[slow ? mid : make(2), r0], [mid, r1], [make(0), end]] : [[make(2), r0], [mid, end]]), rows, tint);
    if (slow) later.push(() => field.refine(mesh, make(2))); return mesh;
  };
  const tinted = (rows, from = 0) => rows.map((_, i) => ROOFS[(from + i * 3) % ROOFS.length]);

  // 天光：一个主方向的柔光（西南高处）分出明暗两面，加上四面八方的天色和从下往上的一点暖（日月在下面，不高过须弥山半腰）；没有太阳的影子
  const sky = heavens(tex, clock, CLOUD_Y), soft = new T.DirectionalLight(0xffeccb, 3.1); soft.position.set(-.62, .62, .5);
  root.add(sky.dome, sky.sea, sky.dip, new T.HemisphereLight(0xe6f0ff, 0xdcb482, .62), soft);
  const look = { background: scene.background, fog: scene.fog, environment: scene.environment, environmentIntensity: scene.environmentIntensity, onBeforeRender: scene.onBeforeRender }; let env = null;
  scene.background = null; scene.fog = null; // 雾在各材质里照天色算（traya-look.js）
  if (renderer) {
    renderer.shadowMap.enabled = false; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1;
    env = await fin.reflections({ zenith: 0x3563ab, sky: 0xa9c9e2, horizon: 0xfbe6c0, ground: 0xc79a55, light: [-.5, .5, .6] }); scene.environment = env.texture; scene.environmentIntensity = .55;
  }

  // ---- 地、池、外缘 ----
  await fin.rest(); add('ground', ground(), mat.ground); await fin.rest(); { const m = single(skirt(), mat.stone, .86, .22); m.name = 'skirt'; m.setColorAt(0, new T.Color(1, 1, 1)); root.add(m); } await fin.rest(); add('water', water(), mat.water);
  scene.onBeforeRender = (r, s, camera) => { if (camera.isPerspectiveCamera && camera.far !== VIEW.far) { Object.assign(camera, VIEW); camera.updateProjectionMatrix(); } };
  first?.({ update(tms, focus) { clock.value = tms * .001; if (focus) peek.value.set(focus.x, focus.y, focus.z, 1); } });
  // ---- 走进来眼前的：身边的南门、正面的城和殿 ----
  let arch = null; const archBox = new T.Box3(new T.Vector3(-GATE.wide, 0, GATE.z0 - 5), new T.Vector3(GATE.wide, 60, GATE.z1 + 5)), lens = new T.Frustum(), eye = new T.Matrix4(), steps = new T.Box3(new T.Vector3(STAIRS.x0 - 2, CLOUD_Y - 2, STAIRS.lanes[0].z - 6), new T.Vector3(STAIRS.x1 + 16, 3, STAIRS.lanes[2].z + 6));
  const porch = southGate({ small, renderer, breath, signal, load: async () => { const [map] = await Promise.all([door, stood]); return map; } }).then((o) => { if (signal?.aborted) return o.geometry.dispose(); arch = o; root.add(arch); }); porch.catch(() => {}); // 图到了就放，不等别的；压贴图的那一下排在地面后面，不和地面抢着编译；显卡不能压贴图的用小的一份
  // 画之前：镜头看得远一点，照现在的镜头排远近、去掉镜头外的
  scene.onBeforeRender = (r, s, camera) => {
    if (!camera.isPerspectiveCamera) return;
    if (camera.far !== VIEW.far) { Object.assign(camera, VIEW); camera.updateProjectionMatrix(); }
    field.update(camera); sky.dip.visible = stairs.group.visible = (camera.position.x > 120 || camera.position.y > 24) && field.sees(steps); if (arch) arch.visible = lens.setFromProjectionMatrix(eye.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsBox(archBox);
  };
  // ---- 善见城 ----
  const face = CITY.half - F.OUT, spin = (u, r, a) => [Math.sin(a) * r + Math.cos(a) * u, 0, Math.cos(a) * r - Math.sin(a) * u, a], bays = [], gates = [], corners = [];
  for (const a of TURN) { for (const u of CITY.gates) gates.push(spin(u, face, a)); for (let i = 0; i < 4; i++) for (const e of [-1, 1]) bays.push(spin(CITY.gates[i] + 24 + e * F.BAY / 2, face, a)); }
  for (const s of [-1, 1]) for (const e of [-1, 1]) { const q = CITY.half - CITY.corner; corners.push([s * q, 0, e * q]); }
  await put('wall', F.wallBay, bays, 34, 130); await put('wall-foot', F.wallFoot, bays, 38, -1, null, mat.stone, 260); await put('gate', F.gate, gates, 28, 95, gates.map((_, i) => ROOFS[[4, 1, 0, 1, 4][i % 5]])); await put('corner', F.corner, corners, 34, 150, corners.map(() => ROOFS[0]));
  await fin.rest(); await put('palace', F.sakraPalace, [[PALACE.x, 0, PALACE.z]], 70, 260, [0xd9a441]); // 帝释宫
  // 善法堂：中柱、帝释座，左右各十六座（四门之间的走道空着）
  const seats = []; for (const s of [-1, 1]) for (const x of SEATS.x) for (const f of [-1, 1]) for (let i = 0; i < 4; i++) seats.push([HALL.x + s * x, .06, HALL.z + f * (SEATS.z - 3.6 + i * 2.4), 0]);
  await put('hall', F.dharmaHall, [[HALL.x, 0, HALL.z]], 60, 210, [C.lapis]); await put('throne', (l) => tinge(T, F.throne(l), [1.5, 1.17, .74]), [[HALL.x, .06, HALL.z]], 40, 0, null, mat.stone, 160); await put('seats', F.seat, seats, 26, 0, null, mat.stone, 90);
  more?.();
  await fin.rest();
  await put('pool', nandaPool, [[POOL.x, 0, POOL.z]], 40);
  await put('rim-rail', rimRail, rimRows(), 34, -1); await put('pond', F.pond, PONDS.map((c) => [c.x, 0, c.z, c.hx > c.hz ? 0 : Math.PI / 2]), 40);
  await fin.rest();
  // 城里的里坊、市，城外的天村。房舍的样子照立世二：「或有住處四相應舍、或有住處重層尖屋、或有住處多層高樓、或有住處臺館雲聳、或有住處四周却敵」
  const homes = { court: [], tiled: [], tall: [], domed: [], big: [] }, kinds = ['tiled', 'court', 'tall', 'domed', 'tiled', 'tall', 'court'], flags = []; seedAt(29);
  const home = (x, y, z, s, i) => { const k = kinds[i % kinds.length]; homes[k].push([x, y, z, Math.floor(rnd() * 4) * Math.PI / 2, s * span(.94, 1.04), s * span(.88, k === 'tall' ? 1.3 : 1.12), s * span(.94, 1.04)]); };
  COMPOUNDS.forEach((c, n) => {
    if (c.big) homes.big.push([c.x, TERRACE, c.z, 0]); else for (let i = 0; i < 9; i++) if (i !== 4) home(c.x + (i % 3 - 1) * 12.2, TERRACE, c.z + (Math.floor(i / 3) - 1) * 12.2, .74, i + n * 3); else homes.tall.push([c.x, TERRACE, c.z, 0, .95, 1.35, .95]); // 坊的正中一座最高
    for (const s of [-1, 1]) for (const e of [-1, 1]) flags.push([c.x + s * (c.hx - .9), TERRACE, c.z + e * (c.hz - .9), 0]);
  });
  VILLAGES.forEach((c, n) => { const long = c.hx > c.hz; for (let i = 0; i < c.n; i++) { const u = (i - (c.n - 1) / 2) * 14.4; home(c.x + (long ? u : 0), 0, c.z + (long ? 0 : u), .93, i * 2 + n); } });
  homes.big.push([NAGA.x + 14, -.4, NAGA.z - 14, 0, 1.6]); homes.court.push([NAGA.x - 26, -.4, NAGA.z + 26, 0, 1.4]); homes.domed.push([NAGA.x + 32, -.4, NAGA.z + 30, 0, 1.3], [NAGA.x - 32, -.4, NAGA.z - 30, 0, 1.3]); // 伊罗钵龙宫：水上的几座
  await put('terrace', F.terrace, COMPOUNDS.map((c) => [c.x, 0, c.z, 0, c.hx / 19, 1, 1]), 46, -1);
  await put('palace-big', F.palaceBig, homes.big, 32, 95, tinted(homes.big)); await fin.rest();
  [['tiled', F.palaceTiled], ['court', F.courtHouse], ['tall', F.towerHouse], ['domed', F.palaceDomed]].forEach(([k, make], i) => put('home-' + k, make, homes[k], 20, 56, tinted(homes[k], i + 1)));
  const silk = [0xe7bd55, 0x3f7fc4, 0xf3ead8, 0x7fb98a, 0xe79aae, 0xc8453f, 0x9a7cc8, 0x2f9f9b], at4 = MARKETS.map((c) => [c.x, 0, c.z, c.hx > c.hz ? 0 : Math.PI / 2]); await put('market', F.market, at4, 32, -1, silk); // 七市和市官
  at4.forEach((q, i) => field.add('goods-' + i, mat.stone, [[F.goods(MARKETS[i].kind), 34 * near]], [q]));
  for (const [x, , z, a] of at4) for (const e of [-1, 1]) flags.push([x + (a ? 4.6 : e * 17.6), 0, z + (a ? e * 17.6 : 4.6), a]);
  await fin.rest(); field.add('banner', mat.stone, [[F.banner(), 240]], flags, flags.map((_, i) => silk[(i * 3) % 8])); await put('dhvaja', F.dhvaja, PILLARS.map((c) => [c.x, 0, c.z]), 45);
  await fin.rest(); 

  // ---- 四园：石垛和悬着的宝盖 ----
  const shades = [], heaps = { plain: [[], []], jewel: [[], []] }, dye = { east: 0xf3cf7c, north: 0xf6e3e2, south: 0xfff0dc, west: 0xf4d690 };
  for (const [k, g] of Object.entries(GARDENS)) for (const s of [-1, 1]) { const q = [g.x || s * STONE_OFF, 0, g.z || s * STONE_OFF, 0, .96, 1, .96], h = heaps[k === 'south' || k === 'west' ? 'jewel' : 'plain']; shades.push([q[0], 17, q[2], 0, 1.2]); h[0].push(q); h[1].push(dye[k]); }
  for (const [k, [rows, tint]] of Object.entries(heaps)) await put('stones-' + k, (l) => F.stoneStack(k, l), rows, 55, -1, tint);
  await put('parasols', F.parasol, shades, 50);
  // 莲：难陀池五色「青黃赤白、紅縹雜色」；门里的池
  seedAt(41); const pads = []; // 颜色：青黄赤白粉，照走近时那一种远看的平均（lotus-far.js）
  for (const [x, z, r, turn, open] of BLOOMS) { const s = r / LOTUS.traya.r, shut = open < .6; pads.push([POOL.x + x, -.8, POOL.z + z, turn, shut ? s * .56 : s, s * (shut ? 1.25 : 1.6 - .7 * open), shut ? s * .56 : s]); } // 难陀池：远看的，半开的收窄、拉高
  for (let i = 0; i < 52; i++) rnd(); // 以前这里有 52 朵，用掉的随机数照样用掉，后面的小池、树才不会挪位
  for (const c of PONDS) for (let i = 0; i < 16; i++) pads.push([c.x + span(-1, 1) * (c.hx - 1.8), .34, c.z + span(-1, 1) * (c.hz - 1.8), rnd() * 6, span(.8, 1.4)]);
  const petals = kit.get('lily'), dyed = new Float32Array(petals.attributes.position.count * 3); for (let i = 0; i < dyed.length; i += 3) dyed[i] = 50; petals.setAttribute('mark', new T.BufferAttribute(dyed, 3)); // 50：照每一朵的颜色染
  await fin.rest(); const lily = heroUniforms(); field.add('lotus', mat.stoneOf(lily), [[kit.get('lily'), 75 * near]], pads, pads.map((_, i) => LOTUS_FAR.traya[i % 5]));
  // ---- 树、昼度树、花 ----
  for (const [x, , z, a] of bays) for (const [r, k] of [[.75, 0], [F.OUT + .75 - F.DEEP, 2]]) for (const u of [-3.6, 3.6]) trees.push({ x: x + Math.sin(a) * r + Math.cos(a) * u, z: z + Math.cos(a) * r - Math.sin(a) * u, y: .2, s: span(.62, .85), r: rnd() * 6, pair: PAIRS[(u > 0 ? 1 : 0) + k] }); // 墙脚栏楯里一排小树
  const at = trees.map((t) => [t.x, t.y ?? .5, t.z, t.r, t.s]), day = [0, 1, 2].map(dayTree);
  field.add('planter', mat.stone, [[F.planter(), 260]], planters); const rails = railRows(), railed = heroUniforms(); await fin.rest(); field.add('planter-rail', mat.stoneOf(railed), [[tinge(T, railFar(), RAIL_K[lowPower ? 1 : 0]), lowPower ? 26 : 44]], rails.map((b) => [b.x, b.y, b.z, b.turn, b.len / 4, 1, 1]), rails.map((b) => RAIL_TINT[b.pair])); // 行树外圈、善法堂前大路两边的七宝栏楯、罗网
  const dyes = (part) => trees.map((t) => { const k = PAIRS.indexOf(t.pair); return rgb(t.pair[part]).map((v, j) => v * DIM.row[k][part][j]); });
  await put('tree-trunk', treeWood, at, 34, -1, dyes(0), mat.stone, 260); await put('tree-crown', treeCrown, at, 24, 80, dyes(1), mat.leaf);
  await put('day-tree', (l) => day[l].wood, [[TREE.x, 0, TREE.z]], 60, 160); seedAt(51); const puffs = day[2].clouds.map(([x, y, z, s]) => [TREE.x + x, y, TREE.z + z, rnd() * 6.3, s, s * .95]);
  await put('day-tree-crown', cloudTuft, puffs, 46, 130, puffs.map(() => DAY_FAR[Math.floor(rnd() * 5)]), mat.bloom);
  await fin.rest(); field.add('flowers', mat.flower, [[blossom(), 62 * near]], flowers.map(([x, z, s]) => [x, 0, z, rnd() * 6.3, s]), flowers.map((f) => f[3]));

  // ---- 罗网：堂的四面、墙檐下；只在头顶以上 ----
  const web = { position: [], normal: [], uv: [], index: [] }, sheet = (len, h, x, y, z, a) => {
    const g = new T.PlaneGeometry(len, h).rotateY(a).translate(x, y, z), uv = g.attributes.uv, o = web.position.length / 3; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * len / .8, uv.getY(i) * h / .8);
    for (const k of ['position', 'normal', 'uv']) web[k].push(...g.attributes[k].array); web.index.push(...[...g.index.array].map((i) => i + o));
  };
  for (const a of TURN) { const S = Math.sin(a), K = Math.cos(a); sheet(HALL.half * 2 + 6, 3, S * (HALL.half + 3.2), 26, K * (HALL.half + 3.2), a); for (let i = 0; i < 4; i++) for (const r of [face + 1.7, CITY.inner - .3]) { const u = CITY.gates[i] + 24; sheet(26, 2, S * r + K * u, 28, K * r - S * u, a); } }
  const nets = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) nets.setAttribute(k, new T.BufferAttribute(new Float32Array(web[k]), k === 'uv' ? 2 : 3)); nets.setIndex(web.index); await fin.rest(); add('nets', nets, mat.net);

  // ---- 龙宫边上流下去的水、门里透出来的光 ----
  const falls = [], X = NAGA.x + NAGA.half + .9, Z = NAGA.z - NAGA.half - .9;
  for (const v of [-34, 2, 36]) falls.push([[[X, -.4, NAGA.z + v + 8], [X, -.4, NAGA.z + v - 8], [X + 6, CLOUD_Y, NAGA.z + v - 10], [X + 6, CLOUD_Y, NAGA.z + v + 10]], 0], [[[NAGA.x + v + 8, -.4, Z], [NAGA.x + v - 8, -.4, Z], [NAGA.x + v - 10, CLOUD_Y, Z - 6], [NAGA.x + v + 10, CLOUD_Y, Z - 6]], 0]);
  for (const a of TURN) { const p = (u, y, r) => { const q = spin(u, r, a); return [q[0], y, q[2]]; }; for (const e of [-3, 0, 3]) falls.push([[p(e - 1.6, 22, CITY.inner - 1), p(e + 1.6, 22, CITY.inner - 1), p(e * 1.3 + 2.4, .1, CITY.inner - 13), p(e * 1.3 - 2.4, .1, CITY.inner - 13)], 1]); }
  root.add(veils(falls, tex, clock));

  root.add(stairs.group); // 三道宝阶
  const heroes = createHeroes({ root, lowPower, signal, bring, after, uniforms: fine }); heroes.add(stairs.hero); // 走近时换上高精度的（#783）：宝阶的栏楯、行树、行树外圈的栏楯、昼度树
  heroes.add(planted({ key: '行树', file: 'tree-hero.js', form: 'row', own: { peek, clock }, near: 12, far: 16, fade: 1100, tiers: { hero: { slots: 1, faces: 30000 }, mid: { slots: 1, faces: 7800 } }, spots: trees.map((t) => ({ x: t.x, y: t.y ?? .5, z: t.z, turn: t.r, scale: [t.s, t.s, t.s], pair: PAIRS.indexOf(t.pair) })) }));
  heroes.add(planted({ key: '七宝栏楯', file: 'traya-rail-hero.js', own: { peek, clock }, uniforms: railed, light: true, near: 9, far: 13, preload: 32, free: 44, fade: 900, tiers: { hero: { slots: 6, faces: 18000 }, mid: { slots: 6, faces: 4200 } }, spots: rails.map((b) => ({ ...b, mid: 1.8, size: 2.9, boxes: [[b.x, b.y, b.z, .05, .05, .05]] })) })); // 只有身边 6 格是细的
  heroes.add(whole({ key: '帝释御座', file: 'traya-seat-hero.js', at: { x: HALL.x, y: .06, z: HALL.z }, reach: [.05, .1, .05], near: 20, far: 24, fade: 900, own: { peek, clock }, tiers: { hero: { slots: 1, faces: 39000 }, mid: { slots: 1, faces: 11000 } }, was: () => root.children.filter((o) => /^throne(-|$)/.test(o.name)) }));
  // 南门（#783）：几米从门面量，只在跟前换，远处照旧；30 米以上的楼阁一直用原来的
  const even = (high, low) => ({ peek, clock, uGain: { value: new T.Vector3(...(lowPower ? low : high)) } }); // 换上时和原来那份一样亮（scripts/shots/hero-tone.mjs 量的）
  heroes.add(whole({ key: '南门', file: 'traya-gate-hero.js', at: { x: 0, y: 0, z: GATE_MID, area: [-GATE.wide, GATE.z0 - GATE.reach, GATE.wide, GATE.z1] }, reach: [.05, .1, .05], near: 15, far: 19, fade: 1100, own: even([.86, .875, .85], [.86, .875, .85]), tiers: { hero: { slots: 1, faces: 40000 }, mid: { slots: 1, faces: 15700 } }, was: () => root.children.filter((o) => o.name === 'south-gate') }));
  // 帝释宫：几米从台前量，只认朝南的正面，走到两侧、背后不换；手机不换
  if (!lowPower) { const z = PALACE.z + PALACE.half, x = PALACE.half; heroes.add(whole({ key: '帝释宫', file: 'traya-palace-hero.js', at: { x: PALACE.x, y: 0, z: PALACE.z, area: [PALACE.x - x, z - 1, PALACE.x + x, z + PALACE.front] }, reach: [.05, .1, .05], near: 12, far: 16, fade: 1100, own: even([1.045, 1.065, 1.3]), tiers: { hero: { slots: 1, faces: 60000 }, mid: { slots: 1, faces: 21300 } }, was: () => root.children.filter((o) => /^palace(-mid|-far)?$/.test(o.name)) })); }
  heroes.add(planted({ key: '昼度树', file: 'day-hero.js', own: { peek, clock }, alone: true, near: 36, far: 42, fade: 1600, tiers: { hero: { slots: 1, faces: 79300 }, mid: { slots: 1, faces: 17500 } }, was: () => root.children.filter((o) => /^day-tree/.test(o.name)), spots: [{ x: TREE.x, y: 0, z: TREE.z, boxes: DAY_BOXES.map(([x, y, z, ...r]) => [TREE.x + x, y, TREE.z + z, ...r]) }] }));
  heroes.soon(() => lotusBeds({ place: 'traya', low: lowPower, uniforms: lily, own: { peek, clock }, list: pads.map(([x, y, z, turn, s], i) => { const [kind, tone] = LOTUS.traya.kinds[i % 5], big = BLOOMS[i]; return { kind, tone, x, y, z, turn, size: big?.[2] ?? s * LOTUS.traya.r, ...(big && { alone: true, open: big[4], stalk: .24, lean: [Math.sin(i * 2) * .05, Math.cos(i * 3) * .05] }) }; }), // 难陀池和门里的池
    keep: (x, z) => { const u = Math.abs(x - POOL.x), v = Math.abs(z - POOL.z), m = Math.max(u, v); return m < 11.9 && !(Math.min(u, v) < 3 && m > 9) || PONDS.some((c) => Math.abs(x - c.x) < c.hx - 1 && Math.abs(z - c.z) < c.hz - 1); } }));
  const clouds = scenery(field, mat.stone); seedAt(64);
  for (let i = 0; i < (lowPower ? 60 : 130); i++) { const [x, , z] = spin(span(-250, 250), RIM + span(16, 60), TURN[i % 4]); if (x > G && Math.abs(z - STAIRS.lanes[1].z) < 34 && x < STAIRS.x1 + 24 || x > 120 && z < -120 && x < 275 && z > -275 || z > G && Math.abs(x) < 34) continue; clouds.push([x, CLOUD_Y + span(-1.5, 4), z, span(13, 28)]); }
  for (let i = 0; i < 16; i++) clouds.push([STAIRS.x1 + span(12, 34), CLOUD_Y + span(-.8, .8), STAIRS.lanes[1].z + span(-26, 26), span(6, 11)]);
  clouds.push(...foot(CLOUD_Y)); root.add(billows(clouds, tex, CLOUD_Y));
  // 北边升上夜摩天的云路（设计）：一团团云接成宽阔的坡，越远越高、越窄
  seedAt(17); const road = [], roadTint = [];
  for (let i = 0; i < 34; i++) { const t = i / 33, w = 9 - 4.5 * t, x = -70 * t * t, y = -5.2 + 4 * t + 52 * t * t, z = -G - 9 - 190 * t; for (const s of [-1, 1]) { road.push([x + s * w * span(.8, 1.15), y + span(-.8, .5), z + span(-2, 2), rnd() * 6.3, span(10, 14) * (1 - .3 * t), span(6, 8) * (1 - .25 * t), span(9, 12) * (1 - .3 * t)]); roadTint.push([0xfff4e4, 0xf1f3fb, 0xffe9e2][(i + (s > 0 ? 1 : 0)) % 3]); } }
  await fin.rest(); field.add('north-road', new T.MeshLambertMaterial({ color: 0xc4cad6, emissive: 0x5d6b8c, emissiveIntensity: .3 }), lowPower ? [[cumulus(2), Infinity]] : [[cumulus(3), 60], [cumulus(2), Infinity]], road, roadTint);

  // 空中的宝珠和微光：头顶以上，慢慢浮动
  const points = (name, xyz, tint, px, opacity) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3)); g.setAttribute('color', new T.Float32BufferAttribute(tint, 3)); const p = new T.Points(g, new T.PointsMaterial({ map: tex.dot, size: px, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity })); p.name = name; root.add(p); return p; };
  const dots = [], tints = []; seedAt(88); for (let i = 0; i < (lowPower ? 260 : 620); i++) { dots.push(span(-205, 205), span(3, 26), span(-205, 205)); tints.push(...rgb([0xfff0c4, 0xffd0dc, 0xd4ecff][i % 3])); }
  const motes = points('motes', dots, tints, .7, .8), crowns = [HALL.x, 58, HALL.z, PALACE.x, 84, PALACE.z - 2], warm = rgb(0xffd890); // 宝顶的光
  for (const [x, y, z, , s = 1] of homes.big) crowns.push(x, y + 36 * s, z); for (const [x, , z] of gates) crowns.push(x, 57, z); for (const [x, , z] of corners) crowns.push(x, 64, z);
  points('halos', crowns, Array.from({ length: crowns.length / 3 }, () => warm).flat(), 22, .34);

  await porch; const far = await backdrop({ lowPower, small, renderer, breath, signal, load: (u) => views.get(u) }); far.group.userData.together = true; root.add(far.group); // 远城：最后，在活动范围外

  root.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); root.updateMatrixWorld(true);
  scene.userData.ground = { elevation: (x) => elevation(x), flights: [{ axis: 'x', from: STAIRS.x0, to: STAIRS.x1, y0: 0, y1: -STAIRS.drop, n: LAYOUT.STEPS }], pads: [[0, .07], [2.8, .05], [3.4, .03]].map(([r, y]) => ({ x0: HALL.x - HALL.half - r, x1: HALL.x + HALL.half + r, z0: HALL.z - HALL.half - r, z1: HALL.z + HALL.half + r, y })), light: { dir: [-.62, .62, .5], cast: .24, soft: .35 } }; // ground-shadow.js 读
  const finer = () => { const job = later.shift(); if (!job || !root.parent) return; job(); setTimeout(finer, 60); }; if (later.length) setTimeout(finer, 400);
  const drift = (o, y) => { o.position.y = y; o.updateMatrix(); o.updateMatrixWorld(true); };

  const devas = createTrayaDevas({ lowPower, renderer, scene, peek }); scene.add(devas.group); // 七位常住的天人（#785）：进场后才下载

  return {
    root, field, heroes, npcs: devas.group, devas, prepass: { skip: (o) => /-far$|^stairs-(step|slab|link|root)|^(nets|water|far-peak)$/.test(o.name) }, // 先画深度（prepass.js）；最粗的一档和踏步挡不住什么，不做替身：各处省 0.2 到 1 毫秒，画面一点不变（#783）。网、水面、远峰只为少画三次，快慢一样；花、花台、伞、幡、台脚要留替身：不做的话每格反而慢 0.2 到 0.5 毫秒
    update(tms, focus, camera) {
      clock.value = tms * .001; far.update(tms);
      if (focus) { peek.value.set(focus.x, focus.y, focus.z, 1); stairs.update(focus, camera); } else peek.value.w = 0; heroes.update(tms, focus, camera); devas.update(tms, focus, camera);
      const a = ((Date.now() / 3600000 + 8) % 24 - 6) / 24 * Math.PI * 2; sky.sun.value.set(Math.cos(a), 0, Math.sin(a)); // 日绕须弥一圈是一天：早上在东，中午在南
      drift(motes, .5 * Math.sin(tms * .0004));
    },
    dispose() {
      devas.dispose(); far.dispose(); arch.userData.map.dispose(); heroes.dispose(); stairs.dispose(); root.removeFromParent(); root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); o.material?.dispose(); });
      for (const x of [...kit.values(), ...Object.values(tex), ...Object.values(mat)]) x.dispose?.();
      env?.dispose(); delete scene.userData.ground; Object.assign(scene, look);
    },
  };
}
