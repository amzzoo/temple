// 静山寺 · 四色莲花走近时换上的高精度件（#783 第 19 件），和化乐天圆殿正中的宝莲（第 20 件）。形体 lotus-carve.js（worker 里算），材质 lotus-material.js。接线照 docs/sutra/places/sumeru.md「高精度的莲花」。
//   beds(list, o) → 把场景里原来的莲花一格一格分好，补上花苞、半开、莲蓬、荷叶。list：[{ kind, x, y, z, turn, size, tone? }]，y 是水面，size 是花的半径（米）
//   load(T, { place, air, low, slots, spots, uniforms, fade, made, mirror }) → hero.js 要的 { meshes, textures, place(spots), dispose }；spots 是 beds() 的结果，几格共用一份形体
//   loadGreat(T, { grow, … }) → 宝莲；grow()：现在开了几分（0…1）
//   uniforms：场景共用的 peek、clock；made：worker 里先算好的 carve(low, set)；fade：hero.js 的交叠；mirror：化乐天的倒影（made 要另给一份手机版 less）
import { KINDS, PARTS, carve } from './lotus-carve.js';
import { lotusMaterial } from './lotus-material.js';

export const WORK = ['lotus-carve.js', 'carve'], CELL = 8;
// 三个景现在的莲花：size 1 时半径几米；它们的颜色照次序各换成哪一种、哪一副颜色（lotus-material.js 的 TONES，0 本色、1 第二副）
export const WAS = {
  sumeru: { r: 1, kinds: [['utpala', 0], ['padma', 0], ['kumuda', 0], ['pundarika', 0]] }, // LAPIS RUBY GOLD SHELL
  traya: { r: .67, kinds: [['utpala', 0], ['kumuda', 0], ['padma', 0], ['pundarika', 0], ['padma', 1]] }, // 0x6fa8ee 0xf5cf57 0xe75a5a 0xffffff 0xf0a3c8
  yama: { r: .52, kinds: [['padma', 1], ['pundarika', 0], ['kumuda', 0], ['utpala', 0], ['padma', 0]] }, // 0xf0a8a4 0xfff0dc 0xe8b850 0x7f9fd8 0xd87a80
};
// 远处原来的莲花改成这样，换的时候颜色不跳（devbox 的 Chrome 实测：同一朵、同样的光、六个方向的平均，没压色调）。次序同 WAS.kinds。
// traya、yama：instanceColor 的线性 RGB（new Color().setRGB(...)，可以大于 1）；sumeru：颜色在材质里照 pair 挑，这里是画出来的光要乘的倍数。great：宝莲原来那一朵要乘的倍数
export const FAR = {
  traya: [[.042, .125, .819], [1.167, .801, .238], [.631, .06, .135], [1.236, 1.394, 2.045], [.635, .201, .435]],
  yama: [[.96, .335, .456], [.949, .991, .971], [.968, .669, .173], [.165, .263, .768], [.785, .151, .177]],
  sumeru: [[1.41, .98, 1.93], [2.66, .63, .88], [2.24, 1.77, .95], [3.38, 2.95, 3.26]], great: [.91, .89, .8],
};
const TAU = Math.PI * 2, { cos, sin, min, max, hypot, floor } = Math;
const dice = (x, z) => { let s = (Math.imul(Math.round(x * 97) ^ 0x51ed27, 73856093) ^ Math.imul(Math.round(z * 97), 19349663)) >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }; // 同一朵花每次补一样的

// 一朵原来的花 → 高精度的那一朵，加上旁边补的
function around(f, low, extra) {
  const r = dice(f.x, f.z), span = (a, b) => a + (b - a) * r(), s = f.size, kind = KINDS.includes(f.kind) ? f.kind : KINDS[f.kind], k = KINDS.indexOf(kind), out = [], lily = kind === 'utpala' || kind === 'kumuda'; // 优钵罗、俱物头：叶平铺在水面；钵头摩、分陀利：叶出水
  const put = (part, dx, dz, o) => out.push({ part, x: f.x + dx * s, y: f.y, z: f.z + dz * s, turn: r() * TAU, lean: [span(-.13, .13), span(-.13, .13)], size: s, open: 1, stalk: .1, tone: f.tone ?? 0, seed: r(), ...o });
  put(kind, 0, 0, { turn: f.turn ?? 0, open: span(.86, 1), stalk: s * span(.16, .30), lean: [span(-.10, .10), span(-.10, .10)] });
  const a = r() * TAU, at = (q, d) => [cos(a + q) * d, sin(a + q) * d], leaf = (q, d, up) => { const [x, z] = at(q, d), l = hypot(x, z); put('leaf', x, z, { open: up ? span(.95, 1) : .5, size: s * (up ? span(.62, .86) : span(.60, .84)), stalk: up ? s * span(.34, .62) : .012 + .012 * r(), lean: up ? [span(-.28, .28), span(-.28, .28)] : [0, 0], glow: [-x / l, -z / l, 1 / (1 + d * d * .55), k] }); };
  leaf(.3, 1.02, false); leaf(2.5, 1.22, !lily); if (extra > .3) leaf(4.4, 1.12, false);
  if (extra > .6 && r() < .55) { const [x, z] = at(1.35, 1.5); put(kind, x, z, { open: span(.38, .6), size: s * span(.62, .8), stalk: s * span(.42, .66) }); } // 半开
  if (r() < .6 * extra) { const [x, z] = at(3.5, 1.2); put(kind, x, z, { open: span(0, .12), size: s * span(.58, .74), stalk: s * span(.62, .95), lean: [span(-.2, .2), span(-.2, .2)] }); } // 苞
  if (!lily && r() < .5 * extra) { const [x, z] = at(5.4, 1.3); put('pod', x, z, { open: r(), size: s * span(.8, 1), stalk: s * span(.55, .85), lean: [span(-.3, .3), span(-.3, .3)] }); }
  if (r() < .3 * extra) { const [x, z] = at(2, 1.5); put('leaf', x, z, { open: 0, size: s * span(.42, .6), stalk: .06, lean: [span(-.2, .2), span(-.2, .2)], glow: [0, 0, 0, k] }); } // 还卷着的叶
  return low ? out.filter((o, i) => i === 0 || o.part === 'leaf' && o.open !== 0 || o.open < .13) : out;
}
// cell：一格多大（米）；extra 0…1：补多少；keep(x, z)：补的能不能放这里（不要长到池外）
export function beds(list, { cell = CELL, low = false, extra = 1, keep = () => true } = {}) {
  const SHIFT = .137, clear = (o, f) => o.part === 'leaf' || list.every((e) => e === f || hypot(e.x - o.x, e.z - o.z) > e.size * 1.05 + o.size * .4); // 格子错开一点：池子的正中常是整数，花正好压在线上就圈不到
  const cells = new Map(); for (const f of list) { const i = floor((f.x - SHIFT) / cell), j = floor((f.z - SHIFT) / cell), key = `${i},${j},${Math.round(f.y)}`; if (!cells.has(key)) cells.set(key, { i, j, list: [] }); cells.get(key).list.push(f); }
  return [...cells.values()].map(({ i, j, list: own }) => {
    const c = [(i + .5) * cell + SHIFT, own[0].y, (j + .5) * cell + SHIFT], h = cell / 2, items = own.flatMap((f) => around(f, low, extra).filter((o, n) => n === 0 || Math.abs(o.x - c[0]) < h - .02 && Math.abs(o.z - c[2]) < h - .02 && keep(o.x, o.z) && clear(o, f))), m = own.reduce((a, f) => [a[0] + f.x / own.length, a[1] + f.z / own.length], [0, 0]);
    return { x: m[0], y: c[1], z: m[1], boxes: [[c[0], c[1] + .8, c[2], h, 2.2, h]], items };
  });
}
export const count = (spots, part) => spots.reduce((m, s) => max(m, s.items.filter((o) => o.part === part).length), 0);

function geometry(T, p, lot, side) {
  const g = new T.BufferGeometry(), f = (a, n, unit = false) => new T.BufferAttribute(a, n, unit); g.setAttribute('position', f(p.position, 3)); g.setAttribute('normal', f(p.normal, 3, true)); g.setAttribute('uv', f(p.uv, 2)); g.setAttribute('aKind', f(p.kind, 4)); g.setIndex(f(p.index, 1));
  if (p.half) { g.setAttribute('aHalf', f(p.half, 3)); g.setAttribute('aBud', f(p.bud, 3)); g.setAttribute('aHalfN', f(p.half_n, 3, true)); g.setAttribute('aBudN', f(p.bud_n, 3, true)); }
  g.setAttribute('aLot', lot); g.setAttribute('aSide', side); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
function crowd(T, made, less, part, n, o) { // 一种的一批；倒影另一批，位置共用
  const lot = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), side = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), mesh = new T.InstancedMesh(geometry(T, made.parts[part], lot, side), lotusMaterial(T, { ...o, part }), n), all = [mesh]; mesh.name = `lotus-hero-${part}`;
  if (o.mirror) { const u = new T.InstancedMesh(geometry(T, less.parts[part], lot, side), lotusMaterial(T, { ...o, part, flip: true }), 1); u.instanceMatrix = mesh.instanceMatrix; u.name = mesh.name + '-under'; u.renderOrder = 2; all.push(u); }
  for (const m of all) { m.count = 0; m.visible = false; m.boundingSphere = new T.Sphere(); } return { all, lot, side, n };
}
export function load(T, { place = 'traya', air, low = false, slots = 3, spots = null, uniforms = {}, fade = null, mirror = false, made = carve(low), less = mirror ? carve(true) : null } = {}) {
  const kit = Object.fromEntries(PARTS.map((k) => [k, crowd(T, made, less, k, max(1, slots * (spots ? count(spots, k) : 16)), { place, air, uniforms, fade, mirror })])), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(), meshes = Object.values(kit).flatMap((c) => c.all);
  return {
    meshes, textures: [],
    place(now) {
      for (const [part, { all, lot, side, n }] of Object.entries(kit)) {
        const items = now.flatMap((o) => o.items.filter((i) => i.part === part)).slice(0, n), box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
        items.forEach((o, i) => { const y = o.y + o.stalk; m.compose(p.set(o.x, y, o.z), q.setFromEuler(e.set(o.lean[0], o.turn, o.lean[1], 'XZY')), s.setScalar(o.size)); all[0].setMatrixAt(i, m); lot.setXYZW(i, o.open, o.stalk + .25, o.tone, o.seed); side.setXYZW(i, 0, 0, 0, 0); if (o.glow) { const c = cos(o.turn), d = sin(o.turn), [x, z, g, k] = o.glow; side.setXYZW(i, x * c - z * d, x * d + z * c, g, k); } [o.x, y, o.z].forEach((v, k) => { box[k] = min(box[k], v); box[k + 3] = max(box[k + 3], v); }); });
        const [mesh] = all; for (const a of [mesh.instanceMatrix, lot, side]) a.needsUpdate = true;
        all.forEach((o, k) => { o.count = items.length; o.visible = items.length > 0; if (!items.length) return; o.boundingSphere.center.set((box[0] + box[3]) / 2, (box[1] + box[4]) / 2 * (k ? -1 : 1), (box[2] + box[5]) / 2); o.boundingSphere.radius = hypot(box[3] - box[0], box[4] - box[1], box[5] - box[2]) / 2 + 3; });
      }
    },
    dispose() { for (const o of meshes) { o.geometry.dispose(); o.material.dispose(); o.dispose(); } },
  };
}
// 宝莲：替圆殿正中的 great-lotus。spot = { x, y, z, boxes: GREAT_BOX }
export const GREAT_BOX = [[0, 0, 0, .3, .3, .3]], REPLACES = ['great-lotus', 'great-lotus-under'];
export function loadGreat(T, { place = 'nirmana', air, low = false, uniforms = {}, fade = null, mirror = true, grow = () => 1, made = carve(low, 'great'), less = low ? made : carve(true, 'great') } = {}) {
  const heart = { value: new T.Vector3() }, { all, lot, side } = crowd(T, made, less, 'great', 1, { place, air, uniforms, fade, mirror, heart }), m = new T.Matrix4(), tell = () => { const v = grow(); if (lot.array[0] !== v) { lot.array[0] = v; lot.needsUpdate = true; } };
  all[0].onBeforeRender = tell; side.needsUpdate = true;
  return { meshes: all, textures: [], place(spots) { const s = spots[0]; if (s) { heart.value.set(s.x, s.y ?? 0, s.z); all[0].setMatrixAt(0, m.makeTranslation(s.x, s.y ?? 0, s.z)); all[0].instanceMatrix.needsUpdate = true; lot.setXYZW(0, grow(), 0, 0, .5); lot.needsUpdate = true; } all.forEach((o, k) => { o.count = s ? 1 : 0; o.visible = !!s; if (s) { o.boundingSphere.center.set(s.x, (s.y ?? 0) + (k ? -4.5 : 4.5), s.z); o.boundingSphere.radius = 9.5; } }); }, dispose() { for (const o of all) { o.geometry.dispose(); o.material.dispose(); o.dispose(); } } };
}
