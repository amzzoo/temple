// 静山寺 · 极乐世界的宝莲台，近看的那一份（#794）：莲瓣和池里高精度的莲花同一套（lotus-carve.js 的瓣、lotus-material.js 的宝莲材质：有脉、薄处透光、金线嵌边），座身金刻、嵌七宝。
// 「作蓮花想，令其蓮花一一葉作百寶色」「有八萬四千脈」（佛说观无量寿佛经，第七观）；几圈瓣、怎么嵌是设计。台上空着，不放佛像。单位米，原点在座底正中。
import * as T from '../vendor/three.module.min.js';
import { THRONE, SEAT_R } from '../shared/sukhavati.js';
import { reseed } from './tree-carve.js';
import { Net, petal, T as MARK } from './lotus-carve.js';
import { lotusMaterial } from './lotus-material.js';
import { Mould, TAU } from './yama-forms.js';

const { cos, sin, PI, atan2, hypot } = Math, RAD = PI / 180;
// 百宝色：赤珠、金的一圈，颇梨、白玉的一圈，轮着往里收。[喉, 根, 中, 尖]
const TONES = [[0xf6c25a, 0xf3a07c, 0xe0506a, 0xf9c2c4], [0xf2d684, 0xbfe0dc, 0xe4f4f2, 0xffffff]];
// 四圈往上的瓣：[几片, 尖离心多远, 尖多高, 半宽, 根离心多远, 弯多少]
const RINGS = [[16, 5.3, 2.75, 1.02, 2.62, 20], [16, 4.95, 3.75, .98, 2.52, 24], [14, 4.25, 4.5, .94, 2.42, 24], [12, 3.35, 4.95, .84, 2.32, 16]];
export function lotusSeat(rough = false) {
  reseed(79); const m = new Net(1), [nu, nv] = rough ? [4, 5] : [6, 9], put = (a, L, w, r0, y0, e, cup, o) => petal(m, { a, L, w, r0, y0, E: [e, e, e], tip: [.50, 1.9, 1.08], foot: .42, cup, nu, nv, wave: rough ? 0 : .006, ...o });
  RINGS.forEach(([n, R, Y, w, r0, bow], r) => { const y0 = 2.18 + r * .07, way = atan2(Y - y0, R - r0) / RAD, L = hypot(R - r0, Y - y0) * 1.06; for (let i = 0; i < n; i++) put((i + (r % 2 ? .5 : 0)) / n * TAU, L, w, r0, y0, [way - bow, way + bow], .55, { ring: r / 3, ao: 1 - r * .05 }); });
  for (let i = 0; i < 24; i++) put((i + .5) / 24 * TAU, 1.30, .46, 2.72, 2.16, [-4, -84], -.16, { ring: i % 2 / 3, ao: .9, nu: rough ? 2 : 4, nv: rough ? 3 : 6 }); // 覆莲：往下盖住束腰的上半
  if (!rough) for (let i = 0; i < 84; i++) { const a = i * TAU / 84, d = [cos(a), sin(a)], h = .30 + .10 * (i % 3), at = (v, x) => [d[0] * (2.60 + v * .16) - d[1] * x, 4.30 + v * h, d[1] * (2.60 + v * .16) + d[0] * x]; m.grid(1, 1, (u, v) => at(v * .8, (u - .5) * .035), (u, v) => [u, v], (u, v) => [MARK.thread, .5, .6 + .4 * v, i / 84]); m.grid(1, 1, (u, v) => at(.72 + .28 * v, (u - .5) * .11 * (1 - v * .6)), (u, v) => [u, v], () => [MARK.anther, .5, 1, i / 84]); } // 台边一圈金蕊
  return m.done();
}
// spots = [[x, y, z, 大小]]。heart：花心在世界哪里（里面的光从那里照出来）
export function lotusSeats(name, spots, { air, uniforms, rough = false }) {
  const p = lotusSeat(rough), g = new T.BufferGeometry(), n = spots.length, f = (a, k, unit = false) => new T.BufferAttribute(a, k, unit), own = (v) => new T.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => v[i % 4]), 4);
  g.setAttribute('position', f(p.position, 3)); g.setAttribute('normal', f(p.normal, 3, true)); g.setAttribute('uv', f(p.uv, 2)); g.setAttribute('aKind', f(p.kind, 4)); g.setIndex(f(p.index, 1)); g.setAttribute('aLot', own([1, 0, 0, .5])); g.setAttribute('aSide', own([0, 0, 0, 0]));
  const [x, y, z] = spots[0], m = new T.InstancedMesh(g, lotusMaterial(T, { part: 'great', place: 'nirmana', air, uniforms, tones: TONES, heart: { value: new T.Vector3(x, y + .6, z) } }), n), M = new T.Matrix4(); m.name = name;
  spots.forEach(([a, b, c, s], i) => m.setMatrixAt(i, M.makeScale(s, s, s).setPosition(a, b, c))); m.computeBoundingSphere(); return m;
}
// 座身：两层金刻的圆座夹一道琉璃，嵌着七宝；束腰一格一格，金柱夹着宝；上面托着莲。卷草的细刻在着色器里（材质 gild）
export function seatBody(t, rgb) {
  const m = new Mould(), R = THRONE.r, n = 48, GEM = .5, jewels = [t.ruby, t.lapis, t.crystal, 0x2f8f6c, t.coral, 0xf4ead8, 0xc77b45];
  m.lathe(0, 0, 0, [[R, 0, t.gold], [R, .24, t.gold], [R * .985, .30, t.gold], [R * .93, .36, t.gold], [R * .92, .40, t.lapis], [R * .92, .74, t.lapis], [R * .95, .80, t.gold], [R * .95, .90, t.gold], [R * .82, 1.0, t.gold], [R * .68, 1.08, t.gold], [R * .58, 1.16, t.gold], [R * .57, 1.20, t.lapis], [R * .57, 1.92, t.lapis], [R * .62, 1.98, t.gold], [R * .62, 2.16, t.gold], [R * .55, 2.30, t.gold], [R * .52, 2.4, t.gold]], n, 1);
  // 一颗宝：金的托，磨圆的面
  const stone = (a, r, y, w, h, hex) => { const d = [cos(a), sin(a)], P = (q, k, o) => { const x = cos(q) * w * k, v = sin(q) * h * k; return [d[0] * (r + o) - d[1] * x, y + v, d[1] * (r + o) + d[0] * x]; }, c = rgb(hex), hi = rgb(hex, 1.12), g = rgb(t.gold), N = 8; for (let i = 0; i < N; i++) { const q = i / N * TAU, e = (i + 1) / N * TAU; m.quad(P(e, 1.34, 0), P(q, 1.34, 0), P(q, 1.12, .06), P(e, 1.12, .06), g, g, 1); m.quad(P(e, 1.08, .03), P(q, 1.08, .03), P(q, .62, .11), P(e, .62, .11), c, c, GEM); m.tri(P(e, .62, .11), P(q, .62, .11), [d[0] * (r + .14), y, d[1] * (r + .14)], c, c, hi, GEM); } };
  for (let i = 0; i < 28; i++) stone((i + .5) / 28 * TAU, R * .92, .57, i % 2 ? .10 : .19, i % 2 ? .10 : .12, jewels[i % 7]);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; m.lathe(cos(a) * R * .585, 1.18, sin(a) * R * .585, [[.13, 0, t.gold], [.08, .08, t.gold], [.075, .62, t.gold], [.13, .74, t.gold]], 6, 1); stone(a + TAU / 32, R * .57, 1.42, .24, .17, jewels[i % 7]); }
  m.lathe(0, 2.4, 0, [[R * .5, 0, t.gold], [R * .565, 1.80, t.gold], [R * .575, 1.98, t.gold], [R * .54, 2.10, t.pale], [.001, 2.10, t.pale]], n, 1);
  for (let i = 0; i < 19; i++) { const r = i ? (i < 7 ? R * .2 : R * .40) : 0, a = i < 7 ? i / 6 * TAU : i / 12 * TAU; m.lathe(cos(a) * r, 4.49, sin(a) * r, [[.17, 0, t.gold], [.13, .06, 0xfff0c0], [.001, .08, 0xfff0c0]], 7, 1); } return m;
}
export const SMALL = SEAT_R / THRONE.r; // 左右两个小莲座照样缩小
