// 静山寺 · 他化自在天的画面（#716）。位置和尺寸只从 shared/paranirmita.js 读；经文依据、哪些是设计见 docs/sutra/places/paranirmita.md。
// 一只被宝殿围满的大碗：正中是摩尼宝藏殿，坡上一圈一圈的宝殿，外面还有一重一重往上（paranirmita-far.js）；处处天花覆地；宝妙光明殿在空中、地上、水里自己走；站定了，别处的宝物送到身边（paranirmita-gifts.js）。
// 近处全部在程序里拼，没有要下载的模型。天人还没有做，画面里也没有人形。人物、镜头、点地面由 realm.js 做。能走的地方，膝盖到头顶之间只有共享地图里挡路的东西。
import * as T from '../vendor/three.module.min.js';
import { elevation, HALL, THRONE, SEATS, SEAT_R, SHRINES, KINDS, RANKS, POSTS, POST, LAKES, LAKE_R, LANE } from '../shared/paranirmita.js';
import { createFinish, finishTexture, fineTexture, single } from './finish.js';
import { noiseTexture } from './yama-light.js';
import { TAU, rnd, seedAt, span } from './yama-forms.js';
import { footMap } from './tushita-nature.js';
import { Form, GOLD, METAL, GEM } from './tushita-forms.js';
import { materials, dome, glows, petals, CORE } from './paranirmita-light.js';
import { createWhole } from './holes.js';
import { createGifts, PLACES } from './paranirmita-gifts.js';
import * as F from './paranirmita-forms.js';

const tone = new T.Color(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), M = new T.Matrix4(), POS = new T.Vector3(), SIZE = new T.Vector3();
const SEVEN = [0xf0c060, 0xe6edf4, 0x5a78c0, 0xb9dbe2, 0xf7e6d0, 0xd05a5a, 0x7fb59a]; // 蜂的翅：七宝（经没有列是哪七样，颜色是设计）

export async function buildScene({ scene, renderer, lowPower: low, signal, far: vista = true, first, more }) { // more()：殿、柱、坡上的都好了，先淡入，不等远景的图（#758）
  signal?.throwIfAborted(); seedAt(23);
  const fin = createFinish({ renderer, lowPower: low, bevel: .09, signal }), rough = createFinish({ renderer, lowPower: true }), peek = { value: new T.Vector4() }, clock = { value: 0 }, root = new T.Group(); root.name = 'paranirmita';
  const mat = materials({ peek, clock, grain: { value: noiseTexture() }, finTex: { value: finishTexture() }, finFine: { value: fineTexture() } }, low), look = { background: scene.background, fog: scene.fog };
  scene.background = null; scene.fog = null; scene.userData.ground = { elevation, light: { dir: [-.44, .62, .65], cast: .2, soft: .65 } }; scene.add(root); // ground：访客脚下的影子（#701）
  if (renderer) { renderer.shadowMap.enabled = false; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; }
  const sun = new T.DirectionalLight(0xffecd0, 1.7); sun.position.set(-.44, .62, .65); root.add(new T.HemisphereLight(0xeef0ff, 0xf0cba4, 2.0), sun); // 只照访客

  const add = (name, geometry, material, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geometry, material); m.name = name; m.position.set(x, y, z); root.add(m); return m; };
  const smooth = (m, ground = null, o = {}) => fin.polish(m.done(), { pack: ['shine', 0, 4], ground, refine: 0, shade: .5, voxels: 2.5e5, ...o });
  const place = (m, i, x, y, z, turn = 0, size = 1, hex) => { const s = Array.isArray(size) ? size : [size, size, size]; m.setMatrixAt(i, M.compose(POS.set(x, y, z), Q.setFromAxisAngle(UP, turn), SIZE.set(...s))); if (hex !== undefined) m.setColorAt(i, tone.setHex(hex)); };
  const many = (name, geometry, material, list) => { const m = new T.InstancedMesh(geometry, material, list.length); m.name = name; list.forEach((r, i) => place(m, i, ...r)); m.computeBoundingSphere(); root.add(m); return m; };
  const rest = async () => { await breathe(); signal?.throwIfAborted(); };

  // 远近两种：near(x, z, 第几个, 访客) 成立的画细的，其余画粗的。没有访客的位置时全部画粗的。细的在身边，先画，后面被挡住的就不用上色
  const pairs = [], pair = (fine, plain, near) => { fine.renderOrder = -1; fine.count = 0; fine.visible = false; pairs.push({ fine, plain, near, all: fine.instanceMatrix.array.slice() }); }, within = (r) => (x, z, i, at) => Math.hypot(x - at.x, z - at.z) < r;
  let was = null;
  const sort = (at) => {
    if (was && Math.hypot(at.x - was.x, at.z - was.z) < 3) return; was = { x: at.x, z: at.z };
    for (const { fine, plain, near, all } of pairs) {
      let a = 0, b = 0; for (let i = 0; i < all.length / 16; i++) { const o = i * 16, hit = near(all[o + 12], all[o + 14], i, at), to = hit ? fine : plain, k = (hit ? a++ : b++) * 16; for (let j = 0; j < 16; j++) to.instanceMatrix.array[k + j] = all[o + j]; }
      fine.count = a; plain.count = b; fine.visible = a > 0; plain.visible = b > 0; fine.instanceMatrix.needsUpdate = plain.instanceMatrix.needsUpdate = true;
    }
  };
  const both = (name, make, list, ground, r, o) => { // make(fin, 细不细)
    const plain = many(low ? name : name + '-far', low ? smooth(make(fin, false), ground, o) : make(rough, false).done(), low ? mat.gem : mat.plain, list); if (!low) pair(many(name, smooth(make(fin, true), ground, o), mat.gem, list), plain, typeof r === 'function' ? r : within(r));
  };

  // ---------- 天、地 ----------
  root.add(dome(mat.make));
  mat.ground.uniforms.foot.value = footMap([...POSTS.map(([x, z]) => [x, z, POST.r * 1.5, 3, 1]), ...SHRINES.map(({ x, z, a, kind, size }) => { const { w, d } = KINDS[kind], hx = (w + 1.2) * size, hz = (d + 2) * size; return kind === 'round' ? [x, z, (w + 2) * size, 3, .95] : [x, z, Math.hypot(hx, hz), 3, .95, { hx, hz, a }]; }), ...SEATS.map(([x, z]) => [x, z, SEAT_R, 1.2, .9]), [HALL.x, HALL.z, THRONE.r, 1.8, .9], ...[[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([a, b]) => [[26.7, 26.7, 9.7, 9.7], [14.6, 35.3, 8.2, 10.3], [35.3, 14.6, 10.3, 8.2]].map(([x, z, hx, hz]) => [HALL.x + a * x, HALL.z + b * z, Math.hypot(hx, hz), 3.5, .95, { hx, hz }]))], low ? 1024 : 2048,
    [...POSTS.map(([x, z]) => [x, z, 1.4, 14, .7, .5]), ...SHRINES.map(({ x, z, size }) => [x, z, 9 * size, 17, .6, 2]), [HALL.x, HALL.z, 41, 26, .5, 4, true]], [.5606, -.8281]); // 背光一面淡淡的影（#787）
  add('ground', land(low), mat.ground).renderOrder = 2; let whole = null; first?.({ far: 760, update(tms, at) { if (whole) return whole(tms, at); clock.value = tms / 1000 % 3600; if (at) peek.value.set(at.x, at.y, at.z, 1); } });
  await rest();

  // ---------- 摩尼宝藏殿：四面一样，朝着访客的画细的 ----------
  const quarter = [0, 1, 2, 3].map((k) => [HALL.x, HALL.y, HALL.z, k * Math.PI / 2]);
  both('hall', (f, fine) => F.hallFace(f, !fine), quarter, 0, (x, z, i, at) => { if (Math.hypot(at.x - HALL.x, at.z - HALL.z) < 26) return true; const a = Math.atan2(at.x - HALL.x, at.z - HALL.z) - i * Math.PI / 2; return Math.cos(a) > (Math.hypot(at.x - HALL.x, at.z - HALL.z) > 120 ? .75 : .5); }); await rest();
  const crown = [[HALL.x, HALL.y, HALL.z]]; both('crown', (f, fine) => F.hallCrown(f, !fine), crown, null, 260); await rest();
  both('room', (f, fine) => F.hallRoom(f, !fine), crown, null, 78, { shade: .42 }); await rest();
  { const m = single(smooth(F.throne(fin, low), 0), mat.gem, .94, .12, HALL.x, HALL.y, HALL.z); m.name = 'throne'; root.add(m); }
  both('seats', (f, fine) => F.seat(f, SEAT_R, 2.3, 12, !fine), SEATS.map(([x, z]) => [x, HALL.y, z]), 0, 60); await rest();
  const tops = root.children.filter((o) => /^crown/.test(o.name));

  // ---------- 坡上的宝殿 ----------
  // 四种，走近才换细的；最外面一重走不到，一直是粗的
  for (const kind of Object.keys(KINDS)) { const make = F.SHRINE_FORMS[kind], rows = (list) => list.filter((o) => o.kind === kind).map(({ x, z, a, size }) => [x, elevation(x, z) - .5, z, a + Math.PI, size]), rim = rows(SHRINES.filter((o, i) => o.ring === 3 && (!low || i % 2))); both('shrine-' + kind, make, rows(SHRINES.filter((o) => o.ring < 3)), null, 44); await rest();
    if (rim.length) { many('shrine-' + kind + '-rim', low ? smooth(make(fin, false, true), null) : make(rough, false, true).done(), low ? mat.gem : mat.plain, rim); await rest(); } }

  // ---------- 鬘柱、垂鬘、七宝翅蜂 ----------
  both('posts', (f, fine) => F.post(f, !fine), POSTS.map(([x, z]) => [x, elevation(x, z) - .15, z]), 0, 56);
  const spans = RANKS.flatMap((r) => r.slice(1).map((b, i) => [r[i], b])), TOP = POST.high - 3.2, W = 20;
  { const list = spans.map(([a, b]) => { const y0 = elevation(...a), y1 = elevation(...b), d = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: (a[0] + b[0]) / 2, y: (y0 + y1) / 2 + TOP, z: (a[1] + b[1]) / 2, turn: Math.atan2(-(b[1] - a[1]), b[0] - a[0]), d, tilt: (y1 - y0) / W }; });
    const lay = (m) => { list.forEach((s, i) => { M.compose(POS.set(s.x, s.y, s.z), Q.setFromAxisAngle(UP, s.turn), SIZE.set(s.d / W, 1, 1)); M.elements[1] += s.tilt; m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); return m; }, zero = list.map(() => [0, 0, 0]); // tilt：两头高低不同，跟着斜
    const plain = lay(many(low ? 'swags' : 'swags-far', F.swag(rough, W, true).done(), mat.sway, zero)); if (!low) pair(lay(many('swags', F.swag(fin, W, false).done(), mat.sway, zero)), plain, within(52)); }
  const bees = many('bees', F.bee(rough).done(), mat.bee, Array.from({ length: low ? 10 : 24 }, (_, i) => [0, 0, 0, 0, 1, SEVEN[i % 7]])); bees.frustumCulled = false;
  const flights = Array.from({ length: bees.count }, (_, i) => { const s = spans[i % 4 === 3 ? 5 + i % 5 : i % 5]; return { s, a: rnd() * TAU, v: span(.5, .9), r: span(1.2, 3.2), h: span(-1.5, 1.2), size: span(1.5, 2.3) }; });
  await rest();

  // ---------- 两片湖 ----------
  const curb = new Form(fin), R = LAKE_R; curb.lathe(0, 0, 0, [[R + 1.1, -.4, F.INDIGO], [R + 1.1, .5, F.INDIGO], [R + 1.2, .5, GOLD], [R + 1.2, .75, GOLD], [R + .1, .8, F.IVORY], [R, .8, GOLD], [R, -.2, F.INDIGO, .7]], low ? 36 : 72, GEM); for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; curb.bead(Math.cos(a) * (R + .62), 1.0, Math.sin(a) * (R + .62), .26, i % 3 ? 0xffeccc : GOLD, i % 3 ? GEM : METAL, i % 3 ? 1.1 : 1, 5); }
  many('curbs', curb.done(), mat.gem, LAKES.map(([x, z]) => [x, elevation(x, z), z])); many('lakes', new T.CircleGeometry(R + .05, 40).rotateX(-Math.PI / 2), mat.water, LAKES.map(([x, z]) => [x, elevation(x, z) + .3, z]));

  // ---------- 宝妙光明殿：空中、地上、水里自己走 ----------
  const rides = [...LAKES.map(([x, z], i) => ({ x, z, r: 5.5, y: .1, v: i ? .035 : -.03, a: i * 2 + .8 })), ...[.3, 2.4, 4.4].map((a) => ({ x: 0, z: 0, r: LANE, y: elevation(0, LANE) + .4, v: .0085, a })), ...[[232, 74, -2.05], [246, 96, -1.12], [150, 92, -1.86], [262, 66, 3.5], [236, 84, .2], [282, 112, -1.62], [168, 104, 1.2]].slice(0, low ? 4 : 7).map(([r, y, a], i) => ({ x: 0, z: 0, r, y, v: i % 2 ? .0065 : -.0055, a, air: true }))];
  const zero = rides.map(() => [0, 0, 0]), near = low ? null : many('rides', smooth(F.gliding(fin, true)), mat.gem, zero), plain = many('rides-far', low ? smooth(F.gliding(fin, false)) : F.gliding(rough, false).done(), low ? mat.gem : mat.plain, zero); if (near) near.frustumCulled = false; plain.frustumCulled = false;
  const ride = (now, at) => { let a = 0, b = 0; for (const o of rides) { const t = o.a + now * o.v, x = o.x + Math.cos(t) * o.r, z = o.z + Math.sin(t) * o.r, y = o.y + (o.air ? 1.2 * Math.sin(now * .1 + o.a * 3) : 0), fine = near && at && Math.hypot(x - at.x, z - at.z, y - at.y) < 64; place(fine ? near : plain, fine ? a++ : b++, x, y, z, -t); } if (near) { near.count = a; near.visible = a > 0; near.instanceMatrix.needsUpdate = true; } plain.count = b; plain.visible = b > 0; plain.instanceMatrix.needsUpdate = true; };

  // ---------- 天花：身边的一朵一朵、慢慢落的 ----------
  const N = low ? 28 : 31, bed = F.carpetFlower(rough, low).done(), g = new T.InstancedBufferGeometry(); g.index = bed.index; for (const [k, a] of Object.entries(bed.attributes)) g.setAttribute(k, a);
  g.setAttribute('cell', new T.InstancedBufferAttribute(Float32Array.from({ length: N * N * 2 }, (_, i) => (i % 2 ? (i >> 1) / N | 0 : (i >> 1) % N)), 2)); g.instanceCount = N * N; const blossoms = add('flowers', g, mat.carpet(N, low ? .74 : .75)); blossoms.frustumCulled = false; blossoms.renderOrder = 1;
  root.add(petals(low ? 120 : 300, mat.make));

  // ---------- 他化：成品从宝殿的光里送过来 ----------
  const sources = [CORE, ...SHRINES.filter((o) => o.ring < 3).map(({ x, z, a, kind, size }) => { const d = KINDS[kind].d * size + 1.5; return [x - Math.sin(a) * d, elevation(x, z) + 9, z - Math.cos(a) * d]; })], gifts = createGifts(sources, elevation), sent = {};
  for (const [kind, form] of [['lamp', F.lampLotus], ['parasol', F.parasol], ['wreath', F.wreath]]) { const n = PLACES.filter((p) => p.kind === kind).length, m = many('gift-' + kind, form(low ? rough : fin, low).done(), mat.gift, Array.from({ length: n }, () => [0, -50, 0])); m.frustumCulled = false; m.visible = false; sent[kind] = m; }
  const TRAIL = low ? 2 : 4, extra = PLACES.length * TRAIL, light = glows([[0, 13, 40, 13], [40, 13, 0, 13], [0, 13, -40, 13], [-40, 13, 0, 13], [0, 16.6, 0, 6], [0, 80.5, 0, 7]].map(([x, y, z, s]) => [HALL.x + x, HALL.y + y, HALL.z + z, s]).concat(POSTS.map(([x, z]) => [x, elevation(x, z) + POST.high + .3, z, 2.6])), extra, mat.make); root.add(light);
  const spark = light.geometry.attributes.at, base = light.userData.fixed, past = PLACES.map(() => []);
  const deliver = (dt, at, now) => {
    const live = gifts.step(dt, at, globalThis.innerWidth < globalThis.innerHeight), n = { lamp: 0, parasol: 0, wreath: 0 };
    gifts.items.forEach((o, i) => {
      const bob = .06 * Math.sin(now * .9 + i * 1.7), P = past[i]; if (o.size > 0) { place(sent[o.kind], n[o.kind]++, o.x, o.y + bob, o.z, o.kind === 'wreath' ? -o.turn : now * .12 + i, o.size); if (o.on && o.t < 1) { P.unshift([o.x, o.y, o.z]); P.length = Math.min(P.length, TRAIL * 5); } else if (P.length) P.pop(); } else P.length = 0;
      for (let j = 0; j < TRAIL; j++) { const p = j ? P[j * 5 - 1] : o.size > 0 ? [o.x, o.y + (o.kind === 'lamp' ? .45 : 0), o.z] : null; spark.setXYZW(base + i * TRAIL + j, ...(p || [0, -50, 0]), p ? (j ? 1.5 - j * .25 : o.kind === 'lamp' ? .8 + 2.4 * (o.going || 0) : 2.6 * (o.going || 0)) : 0); }
    });
    for (const [k, m] of Object.entries(sent)) { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; } spark.needsUpdate = true; return live;
  };
  await rest();

  // 每一格：先出来的这些也要照人在哪里排远近，所以从这里起就用整份的
  let beyond = null, last = null;
  const update = (tms, at) => {
    const now = tms / 1000, dt = last === null ? 0 : Math.min(.1, Math.max(0, now - last)); last = now; clock.value = now % 3600; beyond?.update(tms); ride(now, at);
    flights.forEach((o, i) => { const [a, b] = o.s, k = .5 + .42 * Math.sin(now * .11 * o.v + o.a), t = now * o.v + o.a, x = a[0] + (b[0] - a[0]) * k + Math.cos(t) * o.r, z = a[1] + (b[1] - a[1]) * k + Math.sin(t) * o.r; place(bees, i, x, elevation(x, z) + POST.high - 6 + o.h + .7 * Math.sin(t * 1.7), z, -t, o.size); }); bees.instanceMatrix.needsUpdate = true;
    if (!at) return; peek.value.set(at.x, at.y, at.z, 1); sort(at); const inside = Math.hypot(at.x - HALL.x, at.z - HALL.z) < HALL.room && at.y < HALL.y + 12; for (const n of tops) n.visible = !inside && n.count > 0; blossoms.visible = Math.hypot(at.x - HALL.x, at.z - HALL.z) > 48; // 在殿里看不到殿顶、看不到花
    deliver(dt, at, now);
  };
  // 没有挡在镜头和人之间的，用没有 discard 的那一种（holes.js）
  const holes = createWhole(peek.value), before = scene.onBeforeRender; for (const o of root.children.slice()) if (o.isInstancedMesh && o.material === mat.gem) holes.add(o, mat.whole);
  scene.onBeforeRender = (r, s, camera) => { if (camera.isPerspectiveCamera) holes.run(camera); };
  whole = update; more?.();

  // ---------- 外面还有：一重一重往上的宝殿 ----------
  if (vista) { beyond = await (await import('./paranirmita-far.js')).createFar({ low, renderer, signal }); beyond.group.traverse((o) => { if (o.name === 'backdrop') o.userData.together = true; }); root.add(beyond.group); }

  // 镜头不穿进殿里、柱里（世界座标的框）
  const wall = (x0, y0, z0, x1, y1, z1) => ({ x0: HALL.x + x0, x1: HALL.x + x1, y0: HALL.y + y0, y1: HALL.y + y1, z0: HALL.z + z0, z1: HALL.z + z1 }), post = (x, z, r, h) => ({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0: elevation(x, z), y1: elevation(x, z) + h });
  // 坡上的宝殿是斜放的：沿台脚里侧排一圈小框（连坡下埋着的一段），框不伸出台脚，人贴着站也不会站进框里；高的地方在中间另放一叠
  const shrineBoxes = ({ x, z, a, kind, size }) => {
    const { w, d, top } = KINDS[kind], round = kind === 'round', q = 1, c = Math.cos(a), s = Math.sin(a), y = elevation(x, z) - .5, out = [], W = (round ? w + .6 : w + .7) * size, D = (round ? w + .6 : d + 1.4) * size;
    const put = (u, v, h, high) => { const X = x + c * u + s * v, Z = z - s * u + c * v; out.push({ x0: X - h, x1: X + h, z0: Z - h, z1: Z + h, y0: y - 5 * size, y1: y + high * size }); }, k = q * (Math.abs(c) + Math.abs(s)), P = W - k, Q = D - k;
    if (round) { const R = W - q * 1.3, n = Math.ceil(R * Math.PI / q / .8); for (let i = 0; i < n; i++) put(R * Math.sin(i / n * Math.PI * 2), R * Math.cos(i / n * Math.PI * 2), q, 13); }
    else { const n = Math.ceil(P / q / .8), m = Math.ceil(Q / q / .8); for (let i = 0; i <= n; i++) for (const e of [-1, 1]) put(-P + 2 * P * i / n, e * Q, q, 13); for (let i = 1; i < m; i++) for (const e of [-1, 1]) put(e * P, -Q + 2 * Q * i / m, q, 13); }
    for (const u of [-.3, .3]) for (const v of [-.3, .3]) put(u * W, v * W, W * .3, top - 4); return out;
  };
  const solids = [...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [[21, 21, 34, 34, 22], [8, 24, 21, 44, 20], [24, 8, 44, 21, 20]].map(([p, q, r, s, h]) => wall(Math.min(a * p, a * r), 0, Math.min(b * q, b * s), Math.max(a * p, a * r), h, Math.max(b * q, b * s))))), wall(-34, 22.6, -34, 34, 40, 34), wall(-3.4, 0, -3.4, 3.4, 3, 3.4), ...POSTS.map(([x, z]) => post(x, z, 1, POST.high)), ...SHRINES.filter((o) => o.ring < 3).flatMap(shrineBoxes)];

  return {
    root, far: 760, solids, gifts, beyond,
    update,
    dispose() {
      root.removeFromParent(); scene.background = look.background; scene.fog = look.fog; scene.onBeforeRender = before; delete scene.userData.ground; beyond?.dispose();
      const done = new Set(), free = (o) => { if (o?.dispose && !done.has(o)) { done.add(o); o.dispose(); } };
      root.traverse((o) => { free(o.geometry); if (o.isInstancedMesh) free(o); if (o.material) free(o.material); }); for (const m of Object.values(mat)) if (m.isMaterial) { for (const u of Object.values(m.uniforms)) if (u?.value?.isTexture && u.value !== finishTexture()) free(u.value); free(m); }
    },
  };
}
// 做一大段停一下，不让页面卡住太久
const breathe = () => new Promise((r) => setTimeout(r, 0));

// 地面：以大殿为心的一圈一圈，坡上密、平处疏，外沿接到第一重远景的墙脚
const RIM = 262; // 第一重远景的墙脚（paranirmita-far.js 的 RIM）
export function land(low) {
  const n = low ? 80 : 120, rs = [0, 20, 44, 56, 58, 60.5, 63, 65.5, 68, 70.5, 73, 75.5, 78, 100, 112, ...Array.from({ length: low ? 14 : 16 }, (_, i) => 112 + 78 * (i + 1) / (low ? 14 : 16)), 205, 224, 300], P = [], N = [], ix = [], h = .05;
  for (const s of rs) for (let i = 0; i < n; i++) { const a = i / n * TAU, c = Math.cos(a), q = Math.sin(a), r = s < 300 ? s : -(HALL.x * c + HALL.z * q) + Math.sqrt((HALL.x * c + HALL.z * q) ** 2 - HALL.x ** 2 - HALL.z ** 2 + RIM ** 2), x = HALL.x + Math.cos(a) * r, z = HALL.z + Math.sin(a) * r, y = elevation(x, z), nx = -(elevation(x + h, z) - elevation(x - h, z)) / (2 * h), nz = -(elevation(x, z + h) - elevation(x, z - h)) / (2 * h), l = Math.hypot(nx, 1, nz); P.push(x, y, z); N.push(nx / l, 1 / l, nz / l); }
  for (let j = 0; j + 1 < rs.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, d = b + n; if (j) ix.push(a, b, d); ix.push(a, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(ix); return g;
}
