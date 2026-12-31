// 静山寺 · 极乐世界的画面（#794）。位置和尺寸只从 shared/sukhavati.js 读；经文依据、哪些是设计见 docs/sutra/places/sukhavati.md。
// 从莲花里出来朝西看：一大片莲池，两边七重行树、七重栏楯，池上重阁，尽头是空着的宝莲台。佛、菩萨、往生的人都不画，只留下座位。
// 全部在程序里拼，没有要下载的模型。人物、镜头、点地面由 realm.js 做。
import * as T from '../vendor/three.module.min.js';
import { elevation, at as place, X0, POOL, HOUSE, HOUSE_POSTS, HALL, HALL_POSTS, TOWER, TOWERS, THRONE, SEATS, SEAT_R, DAIS, LOTUS as LAND, FAN, BIRDS } from '../shared/sukhavati.js';
import { createFinish, finishTexture, fineTexture } from './finish.js';
import { noiseTexture } from './yama-light.js';
import { Mould, rgb } from './yama-forms.js';
import { footMap } from './tushita-nature.js';
import { AIR_BARE, LOTUS, materials, dome, glows, aureole, rain, netSheet, glowTexture } from './sukhavati-light.js';
import { land, halls, trees, rails, lotuses, pads, patches } from './sukhavati-far.js';
import * as F from './sukhavati-forms.js';
import * as B from './sukhavati-birds.js';
import { arrivalSpot, lotusSeats, seatBody, SMALL } from './sukhavati-throne.js';
import { createCrowd, weld, carve } from './sukhavati-crowd.js';
import { createHeroes, lotusBeds } from './hero.js';

const FAR = 1500, NAMES = ['utpala', 'kumuda', 'padma', 'pundarika']; // 青、黄、赤、白各是哪一种莲（优钵罗、俱物头、钵头摩、分陀利）
const RAILS7 = [0xd3a13c, 0xdfe6ec, 0x4a82cc, 0xbfe6e6, 0xe07058, 0xd59a5c, 0xf4ead8]; // 七重栏：金、银、琉璃、颇梨、赤珠、玛瑙、车𤦲
// 天乐悬在空中的几处：[u, v, 离水面多高, 转, 哪一件]
const MUSIC = [[40, 15, 12.5, .4, 0], [52, -11, 18.5, 2.6, 1], [57, 22, 15.5, 1.2, 2], [74, -20, 13.5, 4.2, 0], [86, 25, 19, 5.2, 1], [92, -24, 16, .9, 2]];

// 在飞的白鹤：绕着池子上空慢慢转，两队。[圈心 u, v, 半径 u, 半径 v, 高, 起头的角, 转一圈几秒]；后面的跟着排成斜行
const FLOCKS = [[55, 0, 26, 24, 27, 2.6, 66], [78, 4, 38, 46, 34, .3, -110]];

export async function buildScene({ scene, renderer, lowPower: low, signal, first, bring, after }) {
  signal?.throwIfAborted();
  const fin = createFinish({ renderer, lowPower: low, bevel: .07, signal }), peek = { value: new T.Vector4() }, clock = { value: 0 }, root = new T.Group(); root.name = 'sukhavati';
  const flowers = lotuses(), leaves = pads(flowers); await fin.rest();
  const mat = materials({ peek, clock, grain: { value: noiseTexture() }, finTex: { value: finishTexture() }, finFine: { value: fineTexture() }, glowMap: { value: glowTexture(flowers) } }, low), look = { background: scene.background, fog: scene.fog };
  await fin.rest(); scene.background = null; scene.fog = null; scene.userData.ground = { elevation, light: { dir: [.42, .80, .43], cast: .20, soft: .6 } }; scene.add(root); // ground：访客脚下的影子（#701）
  if (renderer) { renderer.shadowMap.enabled = false; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; }
  const soft = new T.DirectionalLight(0xffedd0, 1.6); soft.position.set(.42, .80, .43); root.add(new T.HemisphereLight(0xfff4e2, 0xe8c078, 2.1), soft); // 只照访客

  const add = (name, geometry, material, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geometry, material); m.name = name; m.position.set(x, y, z); root.add(m); return m; };
  const many = (name, geometry, material, list) => { const m = new T.InstancedMesh(geometry, material, list.length), M = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0); m.name = name; list.forEach(([x, y, z, turn = 0, s = 1], i) => m.setMatrixAt(i, M.compose(new T.Vector3(x, y, z), Q.setFromAxisAngle(Y, turn), new T.Vector3(s, s, s)))); m.computeBoundingSphere(); root.add(m); return m; };
  const smooth = async (mould, o = {}) => { await fin.rest(); return fin.smooth(mould.done(), { pack: ['shine', 0, 4], refine: 0, shade: .78, voxels: 2.5e5, ...o }); };
  const pairs = [], pair = (near, far, x, z, r) => { far.visible = false; pairs.push({ near, far, x, z, r }); };

  // ---------- 天、水、地 ----------
  root.add(dome(mat.make)); await fin.rest();
  const rows = trees(), feet = [...rows.near.map((t) => [t.x, t.z, .6, 1.8, .62]), ...HOUSE_POSTS.map(([u, v]) => [...place(u, v), .5, .9, .7]), ...HALL_POSTS.map(([u, v]) => [...place(u, v), .5, 1, .7]), [...place(HALL.u, 0), 9, 5, .92, { hx: HALL.hu, hz: HALL.hv }], ...[1, -1].map((s) => [...place(HOUSE.u, s * HOUSE.v), 7, 2.6, .62, { hx: HOUSE.hu, hz: HOUSE.hv }]), [...place(THRONE.u, 0), 5, 4, .30, { hx: 5, hz: 5 }], [...place(THRONE.u, 0), THRONE.r, 1.6, .75], ...SEATS.map((s) => [...place(s.u, s.v), SEAT_R, 1.1, .7]), [...place(LAND.u, 0), LAND.r, .9, .6], ...BIRDS.filter((b) => !b.h).map((b) => [...place(b.u, b.v), .16, .75, .5])];
  mat.ground.uniforms.foot.value = footMap(feet, low ? 1024 : 2048); await fin.rest();
  add('ground', weld(land(low).done()), mat.ground).renderOrder = 1; const sheet = new T.PlaneGeometry(3400, 3400, 1, 1); sheet.rotateX(-Math.PI / 2); add('water', sheet, mat.water, X0 - 300, POOL.water, 0).renderOrder = 4;
  first?.({ far: FAR, update(tms, at) { clock.value = tms / 1000 % 3600; if (at) peek.value.set(at.x, at.y, at.z, 1); } });

  // ---------- 重阁 ----------
  const walls = [], line = new T.Box3(), palace = async (name, make, skin, u, v, y, r, shut = true) => { // shut：封起来的，只画朝外的一面（后殿背面没有做，要两面）
    const [x, z] = place(u, v), m = shut ? mat.wall : mat.jewel, calm = shut ? mat.wallCalm : mat.calm, near = add(name, await smooth(make(low ? 1 : 0, skin, fin)), calm, x, y, z), hole = carve(near, m); near.geometry.computeBoundingBox(); root.add(hole.open); walls.push({ o: near, hole, box: near.geometry.boundingBox.clone().translate(new T.Vector3(x, y, z)) });
    if (!low) pair(near, add(name + '-far', await smooth(make(1, skin)), calm, x, y, z), x, z, r); return near;
  }; // line：镜头到访客这一段，碰到哪座房子，那一座旁边的几片才用会挖洞的材质
  await palace('hall', F.hall, F.SKIN.hall, HALL.u, 0, DAIS.y, 78, false); await palace('house-north', F.house, F.SKIN.north, HOUSE.u, HOUSE.v, 0, 46); await palace('house-south', F.house, F.SKIN.south, HOUSE.u, -HOUSE.v, 0, 46);
  for (const [i, t] of TOWERS.entries()) await palace('tower' + i, F.corner, F.SKIN.corner, t.u, t.v, POOL.water - 1.2, 44);
  const wing = (HALL.hv + TOWERS[0].v - TOWER.half) / 2; const wings = many('galleries', await smooth(F.gallery(low)), mat.jewel, [1, -1].map((s) => { const [x, z] = place(TOWERS[0].u + 1, s * wing); return [x, 0, z]; })); wings.computeBoundingBox(); walls.push({ o: wings, m: mat.jewel, calm: mat.calm, box: wings.boundingBox.clone() });

  // ---------- 宝座：莲台空着，四柱宝幢、宝缦，后面是无量光 ----------
  const [tx, tz] = place(THRONE.u, 0), T0 = DAIS.y;
  const seats = SEATS.map((s) => { const [x, z] = place(s.u, s.v); return [x, T0, z]; });
  if (low) { add('throne', F.throne().done(), mat.petal, tx, T0, tz); add('throne-base', await smooth(F.throneBase(low)), mat.jewel, tx, T0, tz); many('seats', F.seatPetals().done(), mat.petal, seats); }
  else { // 近处：莲瓣和池里高精度的同一套，座身金刻嵌宝；远处照旧的粗版
    const own = { peek, clock }, body = add('throne-base', await smooth(seatBody(F.t, rgb), { shade: .6 }), mat.gild, tx, T0, tz), far = add('throne-base-far', await smooth(F.throneBase(true)), mat.calm, tx, T0, tz), bloom = lotusSeats('throne', [[tx, T0, tz, 1]], { air: AIR_BARE, uniforms: own }), old = add('throne-far', weld(F.throne().done()), mat.lotusCalm, tx, T0, tz); await fin.rest(); const side = lotusSeats('seats', seats.map(([x, y, z]) => [x, y - .16, z, SMALL]), { air: AIR_BARE, uniforms: own, rough: true }); root.add(bloom, side); pair(body, far, tx, tz, 46); pair(bloom, old, tx, tz, 46); pair(side, many('seats-far', weld(F.seatPetals().done()), mat.lotusCalm, seats), tx, tz, 46);
  } const tents = []; for (const k of low ? [true] : [false, true]) tents.push(add(k ? 'canopy-far' : 'canopy', await smooth(F.canopy(k), { shade: .3 }), low ? mat.jewel : k ? mat.calm : mat.gild, tx, T0, tz)); if (!low) pair(...tents, tx, tz, 42);
  many('seat-bases', await smooth(F.seatBase()), mat.jewel, seats);
  const light = aureole(11.5, mat.make); light.position.set(tx - 4.4, T0 + 7.2, tz); root.add(light);
  { const [x, z] = place(LAND.u, 0); root.add(arrivalSpot(x, FAN.top, z, { air: AIR_BARE, uniforms: { peek, clock }, rough: low })); }

  // ---------- 远处的重阁：并成几块，看不到的一块不画 ----------
  await fin.rest(); const blocks = new Map(), kinds = {};
  halls().forEach((h, i) => { const near = h.u > 0 && h.u < 260 && Math.abs(h.v) < 120 && !low, skin = F.SKIN.far[(i * 3 + (h.kind === 'hall' ? 0 : 1)) % 5], id = `${h.kind}${near}${(i * 3 + (h.kind === 'hall' ? 0 : 1)) % 5}`, src = kinds[id] ??= F[h.kind](near ? 1 : 2, skin), [x, z] = place(h.u, h.v), key = Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI / 4)) + (Math.hypot(x, z) > 330 ? 10 : 0); let m = blocks.get(key); if (!m) blocks.set(key, m = new Mould()); for (let k = 0; k < src.p.length; k += 3) m.p.push(src.p[k] * h.s + x, src.p[k + 1] * h.s + (h.isle ? 0 : h.y), src.p[k + 2] * h.s + z); for (const k of ['n', 'c', 's']) for (const v of src[k]) m[k].push(v); });
  for (const [k, m] of blocks) { await fin.rest(); add('far-halls' + k, weld(m.done()), mat.far).renderOrder = .9; }

  // ---------- 成片的：行树、栏楯、莲花、荷叶、远处一丛一丛。近处细，远处粗，镜头外不画 ----------
  const crowd = createCrowd(root); await fin.rest();
  const tree = [0, 1, 2, 3].map((k) => (low && !k ? null : F.tree(k).done())), all = [...rows.near, ...rows.far], extra = { pair: all.map((o) => o.pair) };
  crowd.add('trees', all, low ? tree.slice(1) : tree, [...(low ? [] : [mat.tree]), mat.tree, mat.treeFar, mat.treeFar], low ? [26, 80] : [15, 72, 150], { attr: extra, limit: low ? 420 : 640, far: 70, calm: low ? [mat.treeCalm] : [mat.treeCalm, mat.treeCalm] }); await fin.rest();
  crowd.add('rails', rails(), low ? [F.rail(true).done()] : [await smooth(F.rail(false), { shade: .3 }), F.rail(true).done()], low ? [mat.rail] : [mat.rail, mat.railFar], low ? [] : [22], { snap: true, calm: low ? [mat.railCalm] : [mat.railCalm, mat.railFarCalm], hex: (o) => RAILS7[o.pair], limit: low ? 110 : 190, wide: true }); await fin.rest();
  [0, 1, 2].forEach((kind) => { const list = flowers.filter((f) => f.kind === kind).map((f) => ({ ...f, y: f.y + f.lift, s: f.size })), g = [0, 1, 2].map((k) => F.lotus(k, kind).done()); crowd.add('lotus' + kind, list, low ? g.slice(1) : g, low ? [mat.lotus, mat.lotusFar] : [mat.lotus, mat.lotusCalm, mat.lotusFar], low ? [20] : [17, 50], { hex: (f) => LOTUS[f.hue], snap: true, calm: [mat.lotusCalm] }); });
  crowd.add('pads', leaves, [F.pad(low ? 9 : 14).done(), F.pad(5).done()], [mat.pad, mat.railFarCalm], low ? [14] : [24], { snap: true, hex: () => 0xffffff, limit: low ? 60 : 120 }); await fin.rest();
  const beds = patches(); crowd.add('patches', beds.near, [F.patch(5, true).done(), F.patch(4, false).done()], [mat.lotusFar, mat.lotusFar], [low ? 40 : 110], { snap: true, hex: (o) => LOTUS[o.hue], limit: low ? 300 : Infinity });
  crowd.add('patches-far', beds.far, [F.patch(4, false).done()], [mat.lotusFar], [], { hex: (o) => LOTUS[o.hue], limit: low ? 520 : 480 });
  const start = place(LAND.u + 1.6, 0); crowd.update({ x: start[0], z: start[1] });

  // ---------- 天乐、天网、光 ----------
  for (const [i, make] of [F.pipa, F.sheng, F.drum].entries()) many('music' + i, await smooth(make(), { shade: .3 }), mat.music, MUSIC.filter((m) => m[4] === i).map(([u, v, y, turn]) => { const [x, z] = place(u, v); return [x, y, z, turn, 1.35]; })).frustumCulled = false;
  // ---------- 化鸟：岸上站着的，池上飞着的；天雨曼陀罗华 ----------
  const bird = async (make, ...o) => { const m = make(...o); return m.flex(await smooth(m, { shade: .3 })); };
  for (const [kind, make] of Object.entries({ crane: B.crane, peacock: B.peacock, fan: (l) => B.peacock(l, true), parrot: B.parrot })) {
    const list = BIRDS.filter((b) => b.kind === kind).map((b) => { const [x, z] = place(b.u, b.v); return { x, z, y: elevation(x, z) + b.h, turn: b.turn, s: kind === 'parrot' ? 1.25 : 1 }; });
    crowd.add('bird-' + kind, list, low ? [await bird(make, true)] : [await bird(make, false), await bird(make, true)], low ? [mat.bird] : [mat.bird, mat.bird], low ? [] : [20], { snap: true, limit: 140 });
  }
  const flight = FLOCKS.flatMap((f) => Array.from({ length: low ? 3 : 5 }, (_, i) => ({ f, i }))), flock = many('cranes', await bird(B.craneFly, low), mat.bird, flight.map(() => [0, 0, 0])); flock.frustumCulled = false;
  const pose = new T.Matrix4(), at3 = new T.Vector3(), quat = new T.Quaternion(), lean = new T.Euler(0, 0, 0, 'YXZ'), size = new T.Vector3(1.35, 1.35, 1.35);
  const soar = (t) => { flight.forEach(({ f: [u, v, ru, rv, h, a0, T1], i }, n) => { const way = Math.sign(T1), row = Math.ceil(i / 2), a = a0 + t / T1 * Math.PI * 2 - way * row * .085, side = (i % 2 ? 1 : -1) * row * 1.9, [cx, cz] = place(u, v), dx = -Math.sin(a) * ru * way, dz = Math.cos(a) * rv * way; at3.set(cx + Math.cos(a) * (ru + side), h + Math.sin(t * .23 + i) * .7 - row * .4, cz + Math.sin(a) * (rv + side)); quat.setFromEuler(lean.set(way * .16, Math.atan2(-dz, dx), 0)); flock.setMatrixAt(n, pose.compose(at3, quat, size)); }); flock.instanceMatrix.needsUpdate = true; };
  soar(0); root.add(rain(low ? 110 : 280, mat.make, {}));
  const web = add('net', netSheet(), mat.net); web.renderOrder = 5;
  const c = new T.Color(), shine = flowers.filter((f) => f.kind === 0).sort((a, b) => b.size - a.size).slice(0, low ? 40 : 110).map((f) => { c.setHex(LOTUS[f.hue]); return [f.x, f.y + f.lift + f.size * .45, f.z, f.size * 1.9, c.r, c.g, c.b, f.hue === 3 ? .07 : .22]; });
  root.add(glows([...shine, [tx, T0 + 5.6, tz, 6, 1, .80, .48, .13], [tx, T0 + 12.2, tz, 5, 1, .78, .45, .10], ...seats.map(([x, y, z]) => [x, y + 2.4, z, 3, 1, .84, .55, .12])], mat.make));

  // ---------- 实心的（世界座标的框）：realm.js 把镜头停在它前面 ----------
  const box = (u, v, hu, hv, y0, y1) => { const [x, z] = place(u, v); return { x0: x - hu, x1: x + hu, y0, y1, z0: z - hv, z1: z + hv }; };
  const solids = [box(HALL.u + 1, 0, HALL.hu - 1.4, HALL.hv - 1, 0, HALL.top), ...[1, -1].map((s) => box(HOUSE.u, s * HOUSE.v, HOUSE.hu + 2, HOUSE.hv + 2, 6, HOUSE.top)), ...HOUSE_POSTS.map(([u, v]) => box(u, v, .4, .4, 0, 5.6)), ...HALL_POSTS.map(([u, v]) => box(u, v, .5, .5, 0, 9)), ...TOWERS.map((t) => box(t.u, t.v, TOWER.half + 1, TOWER.half + 1, -2, TOWER.top)), box(THRONE.u, 0, THRONE.r * .8, THRONE.r * .8, 0, T0 + THRONE.high), box(THRONE.u, 0, THRONE.post, THRONE.post, T0 + THRONE.tent - 2.6, T0 + THRONE.tent + 3), ...SEATS.map((s) => box(s.u, s.v, SEAT_R * .7, SEAT_R * .7, 0, T0 + 2))];
  for (const o of root.children) if ([mat.treeFar, mat.lotusFar, mat.railFarCalm].includes(o.material)) o.renderOrder = .8; // 远的后画，被近处挡住的不用上色
  root.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); root.updateMatrixWorld(true);

  // 走近池边时换上高精度的莲花（#783）：四色各是一种，叶、苞、半开一起换
  after?.then?.(() => signal?.aborted || bring?.([...new Set([mat.jewel, mat.calm, mat.wall, mat.wallCalm])].flatMap((m) => [new T.Mesh(walls[0].o.geometry, m), new T.InstancedMesh(walls[0].o.geometry, m, 1)]))).catch(() => {}); // 走近、走远要换的墙面材质先在背后编译好，换的时候不停
  const heroes = createHeroes({ root, lowPower: low, signal, bring, after });
  heroes.soon(() => lotusBeds({ place: 'nirmana', air: AIR_BARE, low, slots: { hero: 3, mid: 6 }, own: { peek, clock }, was: () => root.children.filter((o) => /^(lotus\d|pads)/.test(o.name)),
    list: flowers.filter((f) => f.kind === 0).map((f) => ({ kind: NAMES[f.hue], tone: 0, x: f.x, y: f.y, z: f.z, turn: f.turn, size: f.size })), keep: (x, z) => elevation(x, z) === 0 && Math.abs(z) < POOL.half - 1 && Math.abs(z) > 3.8 }));

  return {
    root, solids, heroes, crowd, far: FAR,
    update(tms, at, camera) {
      clock.value = tms / 1000 % 3600; if (at) peek.value.set(at.x, at.y, at.z, 1); else peek.value.w = 0;
      const f = at ?? camera?.position; if (f) { crowd.update(f, camera); for (const o of pairs) { const n = Math.hypot(o.x - f.x, o.z - f.z) < o.r; o.near.visible = n; o.far.visible = !n; o.near.renderOrder = o.far.renderOrder = Math.hypot(o.x - f.x, o.z - f.z) * .001; } line.makeEmpty().expandByPoint(f); if (camera) line.expandByPoint(camera.position); line.expandByScalar(2.4); for (const { o, hole, m, calm, box } of walls) { const near = line.intersectsBox(box); if (hole) { hole.update(f, camera?.position ?? f, near); hole.open.renderOrder = o.renderOrder; } else o.material = near ? m : calm; } }
      soar(clock.value); heroes.update(tms, at, camera);
    },
    dispose() {
      heroes.dispose(); root.removeFromParent(); scene.background = look.background; scene.fog = look.fog; delete scene.userData.ground;
      const done = new Set(), free = (o) => { if (o?.dispose && !done.has(o)) { done.add(o); o.dispose(); } };
      root.traverse((o) => { free(o.geometry); if (o.isInstancedMesh) free(o); if (o.material) free(o.material); }); for (const m of Object.values(mat)) if (m?.isMaterial) { for (const u of Object.values(m.uniforms)) if (u?.value?.isTexture && u.value !== finishTexture()) free(u.value); free(m); }
    },
  };
}
