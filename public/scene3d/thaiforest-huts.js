// 静山寺 · 泰国森林道场的房舍和用具（#782）：茅篷、会堂、井、水缸、放钵的架、晾着的袈裟、伞帐、厕所。竹、木、草、陶，没有铁皮、水泥、电灯、金顶、牌。
// 一件一个函数，各有自己的座标（原点在地面正中，门朝 +z），以后有更好的模型，换掉那一个就行。架高一米、内室大小有依据，其余的尺寸、做法是设计。
import * as T from '../vendor/three.module.min.js';
import { Batch, bx, place, round, sheet, stack, rnd, span, noise } from './foguang-kit.js';
import { KIND } from './thaiforest-look.js';
import { HALL, HALL_POSTS, ALTAR, KUTI, WELL, JARS, RACK, DRYING, KUTIS, LATRINES } from '../shared/thaiforest.js';

const { sin, cos, PI, abs, min, max, hypot } = Math, V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
const C = { bamboo: 0x978a68, dark: 0x6e5f45, post: 0x6f5d4a, plank: 0x7d6a51, old: 0x655849, thatch: 0x88795a, wet: 0x67593f, weave: 0x8c7b58, clay: 0x9a5637, robe: 0x8a5a22, robe2: 0x7c4a1c, iron: 0x23211f, cloth: 0x9a7038, rope: 0x9c8860, shell: 0x4a3324, stone: 0x77716a };

// 一批构件：每个面记着自己是什么（kind），合成一个网格画
export class Kit {
  constructor(low = false) { this.low = low; this.parts = {}; this.stack = [new T.Matrix4()]; }
  at(m, f) { this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m)); f(); this.stack.pop(); return this; }
  put(kind, g, color, m = null, o = {}) { const b = this.parts[kind] ??= new Batch(), top = this.stack[this.stack.length - 1]; b.put(g, color, m ? top.clone().multiply(m) : top, o); return this; }
  box(kind, w, h, d, x, y, z, color, { ry = 0, rx = 0, rz = 0, r = .008 } = {}) { return this.put(kind, bx(w, h, d, this.low ? 0 : r), color, place(x, y, z, ry, rx, rz)); }
  // 一根杆：从 a 到 b
  pole(a, b, r, color, { kind = KIND.bamboo, seg = 7, taper = .88 } = {}) {
    const p = V(...a), q = V(...b), l = p.distanceTo(q), n = this.low ? min(5, seg) : seg, m = new T.Matrix4().compose(p.clone().add(q).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(UP, q.clone().sub(p).normalize()), V(1, 1, 1)), g = new T.CylinderGeometry(r * taper, r, l, n, 1), uv = g.attributes.uv, off = rnd() * 5;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 6.3, uv.getY(i) * l + off);
    this.put(kind, g, color, m, { keepUv: true, wobble: .12 }); g.dispose(); return this;
  }
  get tris() { return Object.values(this.parts).reduce((s, b) => s + b.tris, 0); }
  build() {
    const list = Object.entries(this.parts).map(([k, b]) => [+k, b.build()]), n = list.reduce((s, [, g]) => s + g.attributes.position.count, 0), out = new T.BufferGeometry();
    for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['kind', 1]]) { const a = new Float32Array(n * size); let i = 0; for (const [k, g] of list) { const c = g.attributes.position.count; if (size === 1) a.fill(k, i, i + c); else a.set(g.attributes[key].array, i); i += c * size; } out.setAttribute(key, new T.BufferAttribute(a, size)); }
    for (const [, g] of list) g.dispose(); this.parts = {}; out.computeBoundingSphere(); return out;
  }
}

// ---------- 草顶：一层压一层，每层下沿参差；两坡，脊顺着 z ----------
function thatch(S, { hx, hz, eave, ridge, rows, thick = .10, cut = .22 }) {
  const n = S.low ? 12 : hz > 3 ? 36 : 22, L = hypot(hx, ridge - eave), long = { keepUv: true };
  for (const s of [-1, 1]) for (let k = 0; k < rows; k++) {
    const t0 = k / rows, t1 = min(1.02, (k + 1.75) / rows), lift = thick * .5, seed = k * 3.1 + s * 7;
    S.put(KIND.thatch, sheet((u, v) => { // 下沿折进去一道：看得见一层草的厚，不露缝
      const fold = v < .25, w = fold ? 0 : v * 2 - 1, jag = v < .75 ? (noise(u * 26 + seed, seed) - .5) * cut * (k ? .8 : 1.3) / L : 0, t = t0 + (t1 - t0) * w + jag + (fold ? .012 : 0), z = (u * 2 - 1) * (hz + .05 * sin(k * 2.3 + s) + (v < .75 ? .04 * noise(seed, u * 9) : 0)), sag = .05 * sin(u * PI) * (1 - t);
      return [s * hx * (1 - t), eave + (ridge - eave) * t - sag + (fold ? .005 : lift * (1 - w)) + .04 * noise(u * 9 + s, 3), z];
    }, n, 2, [hz * 2, L * (t1 - t0) * 1.5], [s * .5, 1, 0]), k ? C.thatch : C.wet, null, { keepUv: true, wobble: .16, shade: (x, y, z) => .80 + .34 * noise(z * 1.7 + seed, y * 2) });
  }
  for (const s of [-1, 1]) S.put(KIND.thatch, sheet((u, v) => [s * (hx - .10) * (1 - v), eave + .02 + (ridge - eave - .04) * v - .05 * sin(u * PI) * (1 - v), (u * 2 - 1) * (hz - .05)], S.low ? 3 : 6, 1, [hz * 2, L], [-s * .5, -1, 0]), C.wet, null, long); // 里面一层，看不到缝
  // 檐口的厚、两头的厚，和顶脊压着的一捆草
  for (const s of [-1, 1]) S.put(KIND.thatch, sheet((u, v) => [s * (hx - .02 - .05 * v), eave + .055 - v * (thick + .05 + .06 * noise(u * 40, s)), (u * 2 - 1) * hz], n, 1, [hz * 2, thick], [s, 0, 0]), C.wet, null, long);
  for (const e of [-1, 1]) for (const s of [-1, 1]) S.put(KIND.thatch, sheet((u, v) => [s * hx * (1 - u), eave + (ridge - eave) * u + .05 - v * (thick + .05 * noise(u * 30, e)), e * (hz - .01 - .03 * v)], S.low ? 5 : 12, 1, [L, thick], [0, 0, e]), C.wet, null, long);
  for (const s of [-1, 1]) S.put(KIND.thatch, sheet((u, v) => [s * (.02 + .34 * v), ridge + .13 - .30 * v * v - .05 * v + (v > .9 ? .05 * noise(u * 40, s) : 0), (u * 2 - 1) * (hz + .06)], n, 2, [hz * 2, .5], [s * .4, 1, 0]), C.thatch, null, long);
  for (const s of [-1, 1]) S.pole([s * .24, ridge + .02, -hz - .05], [s * .24, ridge + .02, hz + .05], .022, C.dark, { seg: 5 });
}
// 屋架：椽、檩（从檐下、屋里看得见）
function rafters(S, { hx, hz, eave, ridge, step, r = .03 }) {
  for (let z = -hz + .15; z <= hz - .1; z += step) for (const s of [-1, 1]) S.pole([s * hx * .97, eave - .07, z], [0, ridge - .10, z], r, C.dark, { seg: 5 });
  for (const s of [-1, 1]) for (const t of [.05, .5]) S.pole([s * hx * (1 - t), eave - .13 + (ridge - eave) * t, -hz + .02], [s * hx * (1 - t), eave - .13 + (ridge - eave) * t, hz - .02], r * 1.15, C.bamboo, { seg: 5 });
  S.pole([0, ridge - .16, -hz], [0, ridge - .16, hz], r * 1.5, C.bamboo, { seg: 6 });
}

// ---------- 茅篷：六根竹柱、劈竹地板、编竹的墙、草顶、三级竹梯 ----------
export function kuti(S, { open = false } = {}) {
  const K = KUTI, y = K.rise, w = K.hw, top = y + K.eave, hx = w + K.out, hz = K.front + .45, eave = top - .22, ridge = y + K.ridge, roofAt = (u) => eave + (ridge - eave) * (1 - abs(u) / hx) - .1, wallTop = roofAt(w), thin = { seg: 5 };
  for (const u of [-w, w]) for (const v of [K.back + .06, K.wall, K.front - .06]) { S.pole([u, -.12, v], [u, wallTop, v], .058, C.bamboo, { seg: 8 }); S.put(KIND.stone, stack([[-.06, .17], [.05, .13], [.07, .08]], 6), C.stone, place(u, 0, v)); }
  for (const v of [K.back + .06, -.6, K.wall, K.front - .06]) S.pole([-w - .12, y - .13, v], [w + .12, y - .13, v], .045, C.dark);
  for (const u of [-w + .12, 0, w - .12]) S.pole([u, y - .065, K.back - .06], [u, y - .065, K.front + .06], .032, C.dark, { seg: 6 });
  for (let i = 0, n = 27, d = (K.front - K.back + .06) / n; i < n; i++) S.box(KIND.bamboo, 2 * w + .10, .022, d * .93, 0, y - .014, K.back - .03 + d * (i + .5), C.bamboo, { r: .004, rx: span(-.02, .02) }); // 劈竹地板
  const wall = (u0, u1, v0, v1, a, b) => S.box(KIND.weave, max(.022, abs(u1 - u0)), b - a, max(.022, abs(v1 - v0)), (u0 + u1) / 2, (a + b) / 2, (v0 + v1) / 2, C.weave, { r: 0 }), B = K.back + .06, F = K.wall, a = y + .01, win = [a + .62, a + 1.12, -.55, .05];
  wall(-w, w, B, B, a, wallTop); wall(-w, -w, B, F, a, wallTop); wall(w, w, B, win[2], a, wallTop); wall(w, w, win[3], F, a, wallTop); wall(w, w, win[2], win[3], a, win[0]); wall(w, w, win[2], win[3], win[1], wallTop);
  S.at(place(w + .02, win[1], (win[2] + win[3]) / 2, 0, 0, .72), () => { S.box(KIND.weave, .02, .5, .6, 0, -.25, 0, C.weave, { r: 0 }); for (const s of [-1, 1]) S.pole([0, 0, s * .3], [0, -.5, s * .3], .014, C.dark, thin); });
  S.pole([w, win[0], win[3] - .08], [w + .30, win[1] - .36, win[3] - .08], .012, C.bamboo, thin); // 小窗，撑起来的一扇
  const D = K.door, head = a + 1.52; for (const s of [-1, 1]) { wall(s * D, s * w, F, F, a, wallTop); S.pole([s * D, y, F + .02], [s * D, wallTop + .2, F + .02], .024, C.dark, { seg: 6 }); }
  if (wallTop > head) wall(-w, w, F, F, head, wallTop); S.pole([-w, head, F + .03], [w, head, F + .03], .022, C.dark, { seg: 6 });
  // 两头三角形的编竹
  for (const v of [B, F]) S.put(KIND.weave, new T.ShapeGeometry(new T.Shape([new T.Vector2(-w, wallTop), new T.Vector2(w, wallTop), new T.Vector2(0, roofAt(0) - .03)])), C.weave, place(0, 0, v));
  for (const h of [a + .05, a + .85, wallTop - .05]) { for (const s of [-1, 1]) S.pole([s * (w + .025), h, B], [s * (w + .025), h, F], .018, C.dark, thin); S.pole([-w, h, B - .03], [w, h, B - .03], .018, C.dark, thin); }
  const door = () => { S.box(KIND.weave, 2 * D - .03, head - a - .03, .022, 0, (head + a) / 2, 0, C.weave, { r: 0 }); for (const s of [-1, 1]) S.pole([s * (D - .03), a, .015], [s * (D - .03), head - .02, .015], .017, C.dark, thin); for (const h of [a + .12, (a + head) / 2, head - .12]) S.pole([-D + .02, h, .02], [D - .02, h, .02], .015, C.dark, thin); };
  if (open) S.at(place(-D, 0, F + .06, -1.86), () => S.at(place(D, 0, 0), door)); else S.at(place(0, 0, F + .04), door); // 矮门：敞着的那间往外推开
  for (const s of [-1, 1]) { S.pole([s * w, y + .5, F], [s * w, y + .5, K.front], .024, C.bamboo, { seg: 6 }); S.pole([s * w, y + .25, F], [s * w, y + .25, K.front], .018, C.bamboo, thin); } // 廊边的竹栏
  for (const s of [-1, 1]) S.pole([s * (K.step - .02), -.05, K.front + K.run], [s * (K.step - .02), y + .02, K.front - .02], .042, C.bamboo);
  for (let i = 1; i <= K.n; i++) { const t = i / (K.n + 1), v = K.front + K.run * (K.n - i + .5) / K.n; for (const d of [-.117, -.039, .039, .117]) S.pole([-K.step - .06, y * t - .035, v + d], [K.step + .06, y * t - .036, v + d], .040, C.bamboo, { seg: 6 }); }
  rafters(S, { hx, hz, eave, ridge, step: .62, r: .022 }); thatch(S, { hx, hz, eave, ridge, rows: S.low ? 5 : 7 });
  if (!open) return;
  // 屋里只有一张席、一个放钵的台；门外靠着一把扫帚
  S.put(KIND.weave, sheet((u, v) => [(u - .5) * .78 - .36, y + .012 + .006 * sin(u * 9 + v * 14), (v - .5) * 1.95 - .72], 4, 6, [.39, .97]), 0xb89f66, null, { keepUv: true });
  S.at(place(.5, y, -1.5), () => { S.box(KIND.wood, .40, .03, .34, 0, .30, 0, C.plank); for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) S.pole([p * .16, 0, q * .13], [p * .16, .29, q * .13], .016, C.bamboo, thin); S.at(place(0, .315, 0), () => bowl(S)); });
  S.at(place(w + .22, 0, 1.55, .3, .16), () => broom(S));
}

// ---------- 会堂：木柱、地板、三面低栏、草顶；东面三级木踏步。里面一个小供台、一盏油灯，不放像 ----------
export function* sala(S) {
  const H = HALL, y = H.rise, hx = H.hw + H.out, hz = H.hd + H.out * .8, eave = H.eave - .12, at = (x) => eave + (H.ridge - eave) * (1 - abs(x) / hx) - .16, wood = { kind: KIND.wood };
  for (const [x, z] of HALL_POSTS) { S.pole([x, -.15, z], [x, at(x), z], .098, C.post, { ...wood, seg: 12, taper: .92 }); S.put(KIND.stone, stack([[-.08, .26], [.05, .22], [.08, .15]], 8), C.stone, place(x, 0, z)); } yield;
  for (const z of [-3.7, -1.25, 1.25, 3.7]) { S.box(KIND.wood, 6.3, .16, .11, 0, y - .16, z, C.old); S.box(KIND.wood, 5.9, .13, .10, 0, at(2.7) - .02, z, C.old); if (abs(z) < 2) S.pole([0, at(2.7), z], [0, H.ridge - .2, z], .06, C.post, { ...wood, seg: 8 }); }
  for (const x of [-2.7, 2.7]) S.box(KIND.wood, .11, .14, 8.4, x, at(2.7) + .10, 0, C.old); for (const x of [-2.9, 0, 2.9]) S.box(KIND.wood, .10, .12, 8.05, x, y - .09, 0, C.old);
  for (let i = 0; i < 27; i++) { const w = 6.04 / 27, x = -3.02 + w * (i + .5), cut = span(-1.6, 1.6); for (const [a, b] of [[-4.04, cut], [cut, 4.04]]) S.box(KIND.wood, w - .008, .034, b - a - .006, x, y - .017 + span(-.002, .002), (a + b) / 2, C.plank, { r: .004 }); } yield; // 地板
  const rail = (a, b) => { const n = Math.ceil(hypot(b[0] - a[0], b[1] - a[1])); for (const h of [.24, .46]) S.pole([a[0], y + h, a[1]], [b[0], y + h, b[1]], h > .4 ? .034 : .024, C.bamboo); for (let i = 1; i < n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; S.pole([x, y - .02, z], [x, y + .46, z], .024, C.bamboo, { seg: 6 }); } };
  rail([-2.86, -3.86], [-2.86, 3.86]); for (const s of [-1, 1]) { rail([-2.86, s * 3.86], [2.86, s * 3.86]); rail([2.86, s * 3.86], [2.86, s * (H.step + .16)]); S.pole([2.86, y - .1, s * (H.step + .16)], [2.86, y + .5, s * (H.step + .16)], .04, C.bamboo); }
  for (let i = 0; i < H.n; i++) { const t = H.run / H.n, x = H.hw + t * (i + .5), h = y * (1 - (i + .5) / H.n); S.box(KIND.wood, t + .05, .055, 2 * H.step + .12, x, h - .028, 0, C.plank, { r: .012 }); for (const s of [-1, 1]) S.box(KIND.wood, .09, h, .09, x, h / 2 - .05, s * (H.step - .1), C.old); } // 踏步
  for (const s of [-1, 1]) S.box(KIND.wood, 1.42, .16, .06, H.hw + .5, y * .5 - .02, s * (H.step + .02), C.old, { rz: -.71 }); yield;
  rafters(S, { hx, hz, eave, ridge: H.ridge, step: .78, r: .036 }); yield; thatch(S, { hx, hz, eave, ridge: H.ridge, rows: S.low ? 7 : 12, thick: .15, cut: .30 }); yield;
  S.at(place(ALTAR.x, y, ALTAR.z, PI / 2), () => altar(S)); S.at(place(-2.72, y, 3.52, 0, 0, .03), () => klot(S)); S.at(place(3.1, 0, -1.62, -.9, .20), () => broom(S)); S.at(place(1.9, y, -3.1), () => robeFolded(S));
  for (const z of [-1.5, 0, 1.5]) S.put(KIND.weave, sheet((u, v) => [(u - .5) * .72 + .3, y + .008 + .005 * sin(u * 8 + v * 6 + z), (v - .5) * 1.05 + z], 4, 4, [.36, .52]), 0xb39a64, null, { keepUv: true });
}
// 小供台：一张矮木桌、一盏油灯、一小碗水
export function altar(S) {
  const A = ALTAR; S.box(KIND.wood, A.hd * 2, .04, A.hw * 2, 0, A.h, 0, C.plank, { r: .01 }); S.box(KIND.wood, A.hd * 2 - .2, .07, .03, 0, A.h - .07, A.hw - .06, C.old);
  for (const p of [-1, 1]) for (const q of [-1, 1]) S.box(KIND.wood, .06, A.h, .06, p * (A.hd - .07), A.h / 2, q * (A.hw - .06), C.old);
  S.at(place(0, A.h + .02, 0), () => lamp(S)); S.put(KIND.clay, round([[0, 0], [.045, 0], [.075, .055], [.068, .055], [.04, .01], [0, .01]], S.low ? 8 : 14), C.clay, place(.3, A.h + .02, .02));
}
export function lamp(S) {
  S.put(KIND.clay, round([[0, 0], [.05, 0], [.045, .015], [.024, .05], [.03, .10], [.082, .135], [.088, .155], [.075, .152], [.02, .13], [0, .13]], S.low ? 8 : 16), C.clay);
  S.put(KIND.glow, round([[0, .15], [.010, .165], [.0115, .18], [.006, .205], [0, .225]], 7), 0xffc062, null, { wobble: 0 });
}
// 伞帐：雨季不用，收成一捆，布裹着，绳扎三道，柄露在外面
export function klot(S) {
  S.put(KIND.cloth, round([[0, .22], [.05, .23], [.085, .4], [.095, .8], [.088, 1.2], [.07, 1.55], [.035, 1.76], [0, 1.78]], S.low ? 8 : 14), C.cloth, null, { shade: (x, _y, z) => .82 + .22 * abs(sin(Math.atan2(z, x) * 5)) });
  S.pole([0, 0, 0], [0, 1.98, 0], .014, C.bamboo, { seg: 6 }); for (const h of [.45, .95, 1.42]) S.put(KIND.cloth, round([[.088, h - .012], [.104, h - .008], [.104, h + .008], [.088, h + .012]], 10), C.rope);
}
// 扫帚：长竹柄，一把细枝
export function broom(S) {
  S.pole([0, .42, 0], [0, 1.72, 0], .014, C.bamboo, { seg: 6 });
  for (let i = 0, n = S.low ? 12 : 26; i < n; i++) { const a = i * 2.39996, r = .075 * ((i + .5) / n) ** .5; S.pole([cos(a) * r * .25, .58, sin(a) * r * .2], [cos(a) * r * 1.9 + .02, span(-.02, .04), sin(a) * r * 1.2], .005, C.dark, { kind: KIND.wood, seg: 3, taper: .5 }); }
  for (const h of [.47, .55]) S.put(KIND.cloth, round([[.016, h - .012], [.026, h], [.016, h + .012]], 8), C.rope);
}
export function bowl(S) {
  const n = S.low ? 10 : 18; S.put(KIND.weave, round([[.07, 0], [.085, 0], [.075, .045], [.062, .045], [.07, 0]], n), C.weave);
  S.put(KIND.iron, round([[0, .02], [.055, .025], [.098, .07], [.112, .12], [.10, .168], [.088, .18], [.094, .186], [.078, .204], [.03, .216], [0, .218]], n), C.iron, null, { wobble: 0 });
}
export function robeFolded(S) { for (let i = 0; i < 3; i++) S.put(KIND.cloth, bx(.40 - i * .02, .045, .28 - i * .015, .016), i % 2 ? C.robe2 : C.robe, place(i * .006, .024 + i * .046, 0, .05 * i)); }

// ---------- 井：木圈、两根叉柱、一根横竿，绳和桶；四周是湿的木板 ----------
export function well(S) {
  const W = WELL, n = S.low ? 12 : 20, R = W.r, hi = W.high, wood = { kind: KIND.wood, seg: 6 };
  S.put(KIND.stone, round([[R - .10, -.6], [R - .10, hi - .03], [R - .07, hi], [R + .07, hi], [R + .11, hi - .05], [R + .13, -.1]], n), C.stone, null, { shade: (x, y, z) => .8 + .3 * noise(Math.atan2(z, x) * 4 + 9, y * 6) }); S.put(KIND.iron, new T.CircleGeometry(R - .09, n).rotateX(-PI / 2), 0x0d1311, place(0, .04, 0)); // 井里的水：暗的
  for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; S.box(KIND.wood, .20, hi - .04, .045, cos(a) * (R + .11), (hi - .04) / 2, sin(a) * (R + .11), C.old, { ry: -a + PI / 2, r: .006 }); }
  for (const s of [-1, 1]) { S.pole([s * .92, -.15, 0], [s * .92, 1.62, 0], .05, C.post, wood); S.pole([s * .92, 1.4, 0], [s * 1.06, 1.76, 0], .028, C.post, wood); } S.pole([-1.12, 1.62, 0], [1.12, 1.62, 0], .042, C.bamboo, { seg: 8 });
  // 备用的桶和一盘绳放在井边木板上：挂在竿上的那一只是打水的比丘的（thaiforest-monks.js），挂两只会看成绳动桶不动
  S.put(KIND.wood, round([[0, 0], [.10, 0], [.128, .25], [.118, .25], [.095, .02], [0, .02]], S.low ? 9 : 14), C.old, place(.50, .037, R + .40)); for (const x of [-.12, .12]) S.pole([.50 + x, .27, R + .40], [.50, .40, R + .40], .007, C.dark, { seg: 4 });
  for (const h of [0, .02, .04]) S.put(KIND.cloth, new T.TorusGeometry(.11 - h * .3, .011, 5, 12).rotateX(PI / 2), C.rope, place(.12, .05 + h, R + .42));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) S.box(KIND.wood, 2.1, .05, .17, span(-.04, .04), .012, s * (R + .26 + i * .18), C.old, { ry: span(-.02, .02) });
}
// 水缸：素烧的陶，木盖，椰壳勺；下面垫两根木头
export function jar(S, { r = .36, ladle = false } = {}) {
  const k = r / .36, n = S.low ? 12 : 26; for (const s of [-1, 1]) S.box(KIND.wood, .80 * k, .08, .11, 0, .03, s * .15, C.old);
  S.at(place(0, .07, 0), () => {
    S.put(KIND.clay, round([[0, 0], [.17, 0], [.21, .03], [.31, .20], [.36, .40], [.335, .56], [.265, .645], [.25, .67], [.285, .70], [.29, .715], [.262, .715], [.23, .68], [0, .60]].map(([a, b]) => [a * k, b]), n), C.clay, null, { shade: (_x, y, z) => .82 + .26 * noise(y * 9, z * 3) });
    S.put(KIND.wood, round([[0, .72], [.285 * k, .72], [.29 * k, .735], [.285 * k, .75], [0, .752]], n), C.plank); S.box(KIND.wood, .30 * k, .035, .05, 0, .765, 0, C.old); if (ladle) S.at(place(.10, .765, .10, .5), () => dipper(S));
  });
}
export function dipper(S) { S.put(KIND.wood, new T.SphereGeometry(.062, S.low ? 8 : 14, S.low ? 5 : 8, 0, 2 * PI, 0, PI * .56), C.shell); S.pole([.05, .03, 0], [.36, .055, 0], .009, C.bamboo, { seg: 5 }); }
// 放钵的架：竹的，两层
export function rack(S) {
  const { hw: w, hd: d, h: top } = RACK; for (const p of [-1, 1]) for (const q of [-1, 1]) S.pole([p * w, -.1, q * d * .8], [p * w, top + .10, q * d * .8], .028, C.bamboo);
  for (const h of [.34, top]) { for (const p of [-1, 1]) S.pole([p * w, h - .035, -d], [p * w, h - .035, d], .020, C.dark, { seg: 5 }); for (let i = 0; i < 8; i++) S.pole([-w - .08, h, -d + 2 * d * (i + .5) / 8], [w + .08, h, -d + 2 * d * (i + .5) / 8], .020, C.bamboo, { seg: 6 }); }
  for (const x of [-.6, -.05, .52]) S.at(place(x, top + .018, .02, x * 5), () => bowl(S));
}
// 晾着的袈裟：对折搭在竹竿上，一格一格的田相用两道深浅
export function line(S, half, robes) {
  for (const s of [-1, 1]) { S.pole([s * half, -.15, 0], [s * half, 1.78, 0], .034, C.bamboo); S.pole([s * half, 1.55, 0], [s * (half + .09), 1.86, 0], .020, C.bamboo, { seg: 5 }); } S.pole([-half - .2, 1.74, 0], [half + .2, 1.74, 0], .024, C.bamboo);
  for (const [x, w, h, color] of robes) for (const q of [-1, 1]) S.put(KIND.cloth, sheet((u, v) => {
    const wave = sin(u * 17 + x * 5) * .5 + sin(u * 31 + 2 + q) * .3, l = h * (q > 0 ? 1 : .86); return [x + (u - .5) * w * (1 - .05 * v), 1.768 - v * l + .03 * (1 - v) * sin(u * 6) * v, q * (.018 + .03 * v ** .5) + wave * .035 * v];
  }, S.low ? 14 : 30, S.low ? 5 : 9, [w, h], [0, 0, q]), color, null, { keepUv: true, wobble: .02, shade: (a, b) => { const u = ((a - x) / w + .5) * 5, v = (1.768 - b) / h * 4; return (abs(u - Math.round(u)) < .035 || abs(v - Math.round(v)) < .05 ? .74 : 1) * (.88 + .16 * noise(a * 3, b * 2)); } });
}
// 厕所：竹席围着，离屋和井都远
export function latrine(S) {
  const r = 1.0, h = 1.75; for (const p of [-1, 1]) for (const q of [-1, 1]) S.pole([p * r, -.15, q * r], [p * r, 2.15 + (q < 0 ? 0 : .25), q * r], .045, C.bamboo);
  for (const [w, d, x, z] of [[2 * r, .02, 0, -r], [.02, 2 * r, -r, 0], [.02, 2 * r, r, 0], [r * 1.1, .02, -r * .45, r]]) S.box(KIND.weave, w, h, d, x, h / 2 + .08, z, C.weave, { r: 0 });
  for (const y of [.25, 1.6]) { S.pole([-r, y, -r - .03], [r, y, -r - .03], .018, C.dark, { seg: 5 }); for (const s of [-1, 1]) S.pole([s * (r + .03), y, -r], [s * (r + .03), y, r], .018, C.dark, { seg: 5 }); }
  for (let k = 0; k < 4; k++) S.put(KIND.thatch, sheet((u, v) => { const t = k / 4 + v * .42; return [(u * 2 - 1) * (r + .32), 2.12 + .42 * t + .05 * (1 - v) + (v < .5 ? .05 * noise(u * 24, k) : 0), -r - .4 + 2.34 * t + (v < .5 ? .12 * noise(u * 20, k + 5) : 0)]; }, S.low ? 10 : 22, 1, [2.6, 1.1]), k ? C.thatch : C.wet, null, { keepUv: true });
}

// ---------- 一件件摆好：[名字, 做法]，每一项一个网格 ----------
const turn = { s: 0, e: PI / 2, w: -PI / 2 };
export const SITES = [
  ['sala', sala],
  ['water', function* (S) {
    S.at(place(WELL.x, 0, WELL.z, .22), () => well(S)); JARS.forEach((j, i) => S.at(place(j.x, 0, j.z, i * 1.3 + .4), () => jar(S, { r: j.r, ladle: i !== 1 }))); yield;
    S.at(place(RACK.x, 0, RACK.z), () => rack(S)); S.at(place(DRYING[1].x, 0, DRYING[1].z), () => line(S, DRYING[1].half, [[-.62, 1.5, 1.15, C.robe], [.95, .95, .82, C.robe2]])); yield;
  }],
  ...KUTIS.map((k, i) => [`kuti${i + 1}`, function* (S) { S.at(place(k.x, 0, k.z, turn[k.face]), () => kuti(S, k)); if (!i) S.at(place(DRYING[0].x, 0, DRYING[0].z), () => line(S, DRYING[0].half, [[-.2, 1.7, 1.2, C.robe]])); yield; }]),
  ['latrines', function* (S) { LATRINES.forEach((p, i) => S.at(place(p.x, 0, p.z, i ? PI / 2 : -PI / 2), () => latrine(S))); yield; }],
];
