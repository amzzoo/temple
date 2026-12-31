// 静山寺 · 东大殿（唐大中十一年，857）：柱、斗拱、梁、平闇、屋顶、门窗、佛坛的位置。
// 数字来源见 docs/sutra/places/foguang.md：清华大学 2005–2006 年测绘的结论（营造尺 298 毫米、材宽 7 寸、昂的斜度 21:47、总举 11 × 21 分），
// 梁思成《记五台山佛光寺建筑》（材 30 × 20.5、栔 13、各栱的长、柱径、椽径、瓦的大小、鸱尾 3.07 米）。没有查到的写「设计」。
// 坐标：x 从殿心算（西面是正面，x 负），y 从殿里的地面算，z 从殿心算。
import * as T from '../vendor/three.module.min.js';
import { BAY, END, COLUMN, HALL, LINES, ALTAR } from '../shared/foguang.js';
import { Batch, flat, bx, stack, round, slab, sheet, sweep, ngon, rect, place, tileRow, shadeIn, reseed, rnd } from './foguang-kit.js';

const PI = Math.PI, FEN = .0205;                       // 一分：材宽 20.5 厘米的十分之一
const W = .205, CAI = .30, QI = .13, LAY = CAI + QI;    // 材宽、材高、栔、一层
const JUMP = .491;                                     // 四跳共 94 分（两个「平出 47 分」），平均分成四跳：每跳多少是设计
const LEAN = 21 / 47, RISE = 11 * 21 * .0208;           // 昂的斜度；总举 4.8 米
const Y = (n) => .25 + LAY * n;                        // 第 n 层的底，从柱头算（栌斗的平、欹 25 厘米）
export const REACH = 3.69;                             // 檐柱中心到檐口
const HX = HALL.hx, HZ = HALL.hz, XS = [-2, -1, 0, 1, 2].map((i) => i * END);
const RED = 0x7d4c3d, REDD = 0x6e4335, PALE = 0x9f7f6d, LIME = 0xcdbfa6, TILE = 0x6b6d69, STONE = 0x9c968a, BRICK = 0x8d887c;

// ---- 生起、翘起：柱往角上慢慢高，檐角再抬一点。梁思成记「生起显著」，没有数字：角柱高 18 厘米、檐角再抬 30 厘米是设计 ----
export function rise(x, z) { const c = Math.max(0, HZ - Math.abs(z), HX - Math.abs(x)); return .18 * Math.max(0, 1 - c / 10) ** 1.5; }
function lift(x, z) { const out = Math.max(Math.abs(x) - HX, Math.abs(z) - HZ), c = Math.max(0, HZ + REACH - Math.abs(z), HX + REACH - Math.abs(x)); return rise(x, z) + .30 * Math.max(0, 1 - c / 8) ** 2.2 * Math.max(0, Math.min(1, out / REACH)); }
// 屋面的高（槫的上皮，从柱头算）：d 是离脊的水平距离。脊到橑檐槫照总举；中平槫照「到柱头的高等于总举高」；其余各槫照缓和的折线定（设计）
const NODES = [[0, 2.48 + RISE], [END / 2, 5.98], [END, 4.92], [END * 1.5, 3.97], [HX, 3.13], [HX + 4 * JUMP, 2.48], [HX + REACH, 1.94]];
function line(d) { for (let i = 1; i < NODES.length; i++) if (d <= NODES[i][0] || i === NODES.length - 1) { const [a, p] = NODES[i - 1], [b, q] = NODES[i]; return p + (q - p) * (d - a) / (b - a); } return 0; }
const fall = (d) => (line(Math.max(0, d - .5)) + 2 * line(d) + line(d + .5)) / 4;
const RUN = HX + REACH, RL = 1.5 * BAY + 1, ENDRUN = HZ + REACH - RL; // 脊比第三缝再出去约一米
export const roofY = (x, z) => { const t = Math.max(Math.abs(x) / RUN, (Math.abs(z) - RL) / ENDRUN); return COLUMN + fall(t * RUN) + lift(x, z); };
const roofAt = (x, z, up = 0) => [x, roofY(x, z) + up, z];

// ---- 斗、栱、昂 ----
const dou = (b, x, y, z, w = .33, h = .21, c = RED) => b.put(stack([[0, w * .37], [h * .2, w * .41], [h * .42, w / 2], [h, w / 2]]), c, place(x, y, z));
// 栱：两头下面照卷杀削成四段；a、b 是两头到中心的距离
function arm(b, x, y, z, a, c, ry = 0, w = W, color = RED) {
  const cut = (l, s) => [0, 1, 2, 3, 4].map((i) => { const q = i / 4 * PI / 2; return [s * (l - .32 * (1 - Math.sin(q))), .17 * (1 - Math.cos(q))]; });
  b.put(slab([...cut(c, 1), [c, CAI], [-a, CAI], ...cut(a, -1).reverse()], w), color, place(x, y, z, ry));
}
// 下昂：批竹昂，斜面一刀削下去。过 (x0, y0) 这一点的底线，往外往下
function ang(b, x0, y0, from, to, k = LEAN) { const at = (x) => y0 - k * (x - x0), t = .325; b.put(slab([[from, at(from)], [to, at(to)], [to, at(to) + .05], [to - .62, at(to - .62) + t], [from, at(from) + t]], W), RED); }
const cross = (b, x, y, len, w = W, c = RED) => { arm(b, x, y, 0, len / 2, len / 2, PI / 2, w, c); for (const z of [-len / 2 + .16, len / 2 - .16]) dou(b, x, y + CAI, z); };
const ANG2 = Y(2) - LEAN * JUMP + .325 + QI, TOPARM = ANG2 - LEAN * JUMP + .325 + QI; // 第二层昂、最上面令栱的底

function head(b, { tail = true, lateral = true } = {}) { // 外檐柱头铺作：七铺作双抄双下昂，x 正向是往外
  if (tail) b.put(stack([[0, .24], [.06, .255], [.16, .33], [.40, .33]]), RED);
  arm(b, 0, Y(0), 0, tail ? JUMP + .12 : 0, JUMP + .12); arm(b, 0, Y(1), 0, tail ? JUMP : 0, 2 * JUMP + .12);
  dou(b, JUMP, Y(0) + CAI, 0); dou(b, 2 * JUMP, Y(1) + CAI, 0, .35); if (tail) dou(b, -JUMP, Y(0) + CAI, 0);
  if (lateral) { cross(b, 0, Y(0), 63 * FEN); cross(b, 0, Y(1), 107 * FEN, .235); cross(b, 0, Y(2), 63 * FEN, .235); cross(b, 0, Y(3), 107 * FEN, .235); }
  cross(b, 2 * JUMP, Y(2), 58 * FEN); cross(b, 2 * JUMP, Y(3), 107 * FEN);
  ang(b, 2 * JUMP, Y(2), -.25, 3 * JUMP + .46); ang(b, 3 * JUMP, ANG2, -.25, 4 * JUMP + .46);
  dou(b, 3 * JUMP, ANG2 - QI, 0); dou(b, 4 * JUMP, TOPARM - QI, 0); cross(b, 4 * JUMP, TOPARM, 63 * FEN); dou(b, 4 * JUMP, TOPARM + CAI, 0);
  b.put(slab([[2.2 * JUMP, TOPARM], [4 * JUMP + .42, TOPARM], [4 * JUMP + .46, TOPARM + .1], [4 * JUMP + .12, TOPARM + CAI], [2.2 * JUMP, TOPARM + CAI]], W), RED); // 耍头
  b.put(bx(.17, .17, 124 * FEN), RED, place(4 * JUMP, TOPARM + LAY + .085, 0));                                      // 替木
}
const plain = (yes, f) => { flat.on = yes; try { return f(); } finally { flat.on = false; } };
export const sets = (lowPower) => ({ head: plain(lowPower, headSet), mid: plain(lowPower, midSet), corner: plain(lowPower, cornerSet), inner: plain(true, innerSet) });
function headSet() { const b = new Batch(); head(b); return shadeIn(b.build(), .07, .55); }
function midSet() { // 补间铺作：没有栌斗，从第一层柱头枋出两跳
  const b = new Batch(); arm(b, 0, Y(1), 0, JUMP, JUMP + .12); dou(b, JUMP, Y(1) + CAI, 0); arm(b, JUMP, Y(2), 0, .3, .3, PI / 2, .16); arm(b, 0, Y(2), 0, JUMP, 2 * JUMP + .12); dou(b, 2 * JUMP, Y(2) + CAI, 0);
  cross(b, 2 * JUMP, Y(3), 63 * FEN); b.put(slab([[JUMP, Y(3)], [2 * JUMP + .42, Y(3)], [2 * JUMP + .44, Y(3) + .08], [2 * JUMP + .1, Y(3) + CAI], [JUMP, Y(3) + CAI]], W), RED); cross(b, 0, Y(2), 63 * FEN, .235); return shadeIn(b.build(), .07, .55);
}
function cornerSet() { // 转角铺作：两面各一组，斜角上两抄、昂三层；朝 +x、+z
  const b = new Batch(), r = Math.SQRT2; head(b); b.within(place(0, 0, 0, -PI / 2), () => head(b, { tail: false }));
  b.within(place(0, 0, 0, -PI / 4), () => {
    arm(b, 0, Y(0), 0, .6, JUMP * r + .12); arm(b, 0, Y(1), 0, .6, 2 * JUMP * r + .12); dou(b, JUMP * r, Y(0) + CAI, 0); dou(b, 2 * JUMP * r, Y(1) + CAI, 0, .37);
    const k = LEAN / r; ang(b, 2 * JUMP * r, Y(2), 0, 3 * JUMP * r + .5, k); ang(b, 3 * JUMP * r, ANG2, 0, 4 * JUMP * r + .5, k); dou(b, 3 * JUMP * r, ANG2 - QI, 0); dou(b, 4 * JUMP * r, TOPARM - QI, 0, .37);
    ang(b, 4 * JUMP * r, TOPARM, .6, 4 * JUMP * r + .95, k); b.put(stack([[0, .1], [.08, .16], [.2, .12], [.3, .15]], 8), RED, place(4 * JUMP * r + .25, TOPARM + .22, 0)); // 由昂、宝瓶
  });
  return shadeIn(b.build(), .07, .55);
}
function innerSet() { // 内槽柱头：四抄，全部偷心；x 正向是朝佛坛
  const b = new Batch(); b.put(stack([[0, .25], [.06, .265], [.16, .34], [.40, .34]]), RED);
  for (let i = 0; i < 4; i++) { arm(b, 0, Y(i), 0, i ? .1 : JUMP + .12, (i + 1) * JUMP + .12); dou(b, (i + 1) * JUMP, Y(i) + CAI, 0); } dou(b, -JUMP, Y(0) + CAI, 0);
  cross(b, 0, Y(0), 63 * FEN); cross(b, 0, Y(1), 107 * FEN, .235); cross(b, 0, Y(2), 63 * FEN, .235); cross(b, 0, Y(3), 107 * FEN, .235); cross(b, 0, Y(4), 63 * FEN, .235); return shadeIn(b.build(), .07, .55);
}

// ---- 柱：檐柱径 54、内柱径 57 厘米，上径只小 2 厘米，柱头卷杀；覆盆刻宝装莲花 ----
export function column(d, lowPower) {
  const b = new Batch(), r = d / 2, seg = lowPower ? 14 : 24; b.put(round([[r, .1], [r, 1.6], [r - .006, 3.4], [r - .012, COLUMN - .22], [r - .035, COLUMN - .1], [r - .09, COLUMN]], seg), RED, null, { shade: (x, y) => .74 + .26 * Math.min(1, y / 1.1) }); return b.build();
}
export function base(lowPower) { // 础石和覆盆：一圈十六瓣，瓣中起脊
  const b = new Batch(), n = lowPower ? 24 : 32; b.put(bx(1.06, .1, 1.06, .02), STONE, place(0, -.035, 0));
  b.put(sheet((u, v) => { const a = u * PI * 2, k = Math.abs(Math.cos(a * 8)), r = .5 - .19 * v ** 1.8 + .022 * k * Math.sin(v * PI); return [Math.cos(a) * r, .015 + .1 * Math.sin(v * PI / 2) + .008 * k, -Math.sin(a) * r]; }, n, 3), STONE); return b.build();
}

// 一圈的柱缝：front 从南到北……四面各一段段（每间一段），给枋、额、墙用
const FRONT = LINES.slice(0, 7).map((z, i) => [z, LINES[i + 1]]), SIDE = XS.slice(0, 4).map((x, i) => [x, XS[i + 1]]);
const around = (f) => { for (const s of [-1, 1]) { for (const [a, c] of FRONT) f(s * HX, (a + c) / 2, c - a, 0, s); for (const [a, c] of SIDE) f((a + c) / 2, s * HZ, c - a, PI / 2, s); } };
const bend = (x, y, z) => rise(x, z);

export function timber() { // 额、枋、梁、槫、角梁、门窗
  const b = new Batch(), T0 = COLUMN, IZ = 2.5 * BAY; reseed(857);
  const rail = (x, y, z, len, ry, w, h, c = RED) => b.put(bx(w, h, len), c, place(x, y, z, ry));
  around((x, z, len, ry) => {
    rail(x, T0 - .21, z, len, ry, .19, .4, REDD);                                                    // 阑额
    for (let k = 1; k <= 4; k++) rail(x, T0 + Y(k) + CAI / 2, z, len, ry, W * .9, CAI); rail(x, T0 + Y(5) + .13, z, len, ry, .26, .28); // 柱头枋四层、压槽枋
    rail(x, T0 + 1.22, z, len, ry, .1, 2.5, PALE);                                                    // 栱眼壁
  });
  for (const s of [-1, 1]) { // 罗汉枋、橑檐槫：绕一圈，角上相交
    const o = 2 * JUMP, e = 4 * JUMP, X = HX + o, Z = HZ + o; b.put(sweep(LINES.map((z) => [s * X, T0 + Y(4) + .15, z * Z / HZ]), rect(W, CAI)), RED); b.put(sweep(XS.map((x) => [x * X / HX, T0 + Y(4) + .15, s * Z]), rect(W, CAI)), RED);
    b.put(sweep(LINES.map((z) => [s * (HX + e), T0 + 2.33, z * (HZ + e + .5) / HZ]), ngon(.15)), RED); b.put(sweep(XS.map((x) => [x * (HX + e + .5) / HX, T0 + 2.33, s * (HZ + e)]), ngon(.15)), RED);
    // 遮椽板：枋和枋之间斜着封起来
    for (const [p, y0, q, y1] of [[.08, Y(4) + .35, o - .08, Y(4) + .24], [o + .08, Y(4) + .2, e - .1, 2.36]]) {
      b.put(sheet((u, v) => { const g = p + (q - p) * v; return [s * (HX + g), T0 + y0 + (y1 - y0) * v, (u - .5) * 2 * (HZ + g)]; }, 7, 1, [1, 1], [0, -1, 0]), PALE, null, { wobble: 0 }); b.put(sheet((u, v) => { const g = p + (q - p) * v; return [(u - .5) * 2 * (HX + g), T0 + y0 + (y1 - y0) * v, s * (HZ + g)]; }, 4, 1, [1, 1], [0, -1, 0]), PALE, null, { wobble: 0 });
    }
  }
  const beam = (l, h, w, sag) => { const top = [], low = []; for (let i = 0; i <= 10; i++) { const u = i / 10, x = (u - .5) * l, k = Math.sin(u * PI) ** .6; top.push([x, h * .82 + sag * .7 * k]); low.push([x, sag * k]); } return slab([...low, ...top.reverse()], w, .015); }; // 月梁：两肩卷杀，底下微微起䫜
  for (const z of LINES.slice(1, 7)) for (const s of [-1, 1]) b.put(beam(END - .3, LAY, W * 1.1, .05), RED, place(s * (HX + END) / 2, T0 + Y(1), z));    // 前后乳栿
  for (const s of [-1, 1]) for (const x of XS.slice(1, 4)) b.put(beam(END - .3, LAY, W * 1.1, .05), RED, place(x, T0 + Y(1), s * (HZ + IZ) / 2, PI / 2)); // 两山的乳栿
  for (const z of LINES.slice(2, 6)) { b.put(beam(2 * END - .3, .6, .43, .12), RED, place(0, T0 + Y(4), z)); for (const x of [-2.2, 0, 2.2]) { b.put(stack([[0, .5, .12], [.3, .2, .12], [.36, .16, .16], [.5, .2, .2]]), RED, place(x, T0 + Y(4) + .66, z)); arm(b, x, T0 + Y(4) + 1.12, z, .6, .6, PI / 2); } } // 四椽明栿、驼峰、斗、栱
  const ring = [...[-1, 1].flatMap((s) => LINES.slice(1, 6).map((z, i) => [s * END, (z + LINES[i + 2]) / 2, BAY, 0])), ...[-1, 1].flatMap((s) => [-.5, .5].map((q) => [q * END, s * IZ, END, PI / 2]))]; // 内槽一圈
  for (const [x, z, len, ry] of ring) { rail(x, T0 - .21, z, len, ry, .2, .42, REDD); for (let k = 1; k <= 5; k++) rail(x, T0 + Y(k) + CAI / 2, z, len, ry, W * .9, CAI); rail(x, T0 + 1.85, z, len, ry, .1, 3.5, LIME); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) { // 角梁两层：大角梁、短而小的子角梁
    const p = (o) => [s * (HX + o), roofY(s * (HX + o), q * (HZ + o)) - rise(s * (HX + o), q * (HZ + o)) - .36, q * (HZ + o)]; b.put(sweep([p(-1.2), p(.6), p(2), p(REACH - .22)], rect(.24, .32)), REDD); const u = p(REACH - .9), v = p(REACH - .02); b.put(sweep([[u[0], u[1] + .23, u[2]], [v[0], v[1] + .27, v[2]]], rect(.19, .2)), REDD);
  }
  // 正面中五间：版门，开着；门额、门颊、门槛用版合成。尽间：砖槛墙上十五根直棂
  const f = -HX, lintel = T0 - .41 - .42;
  LINES.slice(1, 6).forEach((z0, i) => {
    const z1 = LINES[i + 2], mid = (z0 + z1) / 2, open = BAY - .54;
    rail(f, lintel + .21, mid, open, 0, .3, .42, REDD); for (const [z, s] of [[z0, 1], [z1, -1]]) {
      b.put(bx(.3, lintel, .3), REDD, place(f, lintel / 2, z + s * .42)); const leaf = open / 2 - .32, z_ = z + s * .64; // 门扇往里开，靠在门颊后面
      b.put(bx(leaf, lintel - .12, .09), RED, place(f + .2 + leaf / 2, lintel / 2 + .02, z_)); for (let k = 0; k < 5; k++) b.put(bx(leaf - .1, .13, .07, 0), REDD, place(f + .2 + leaf / 2, .45 + k * .78, z_ - s * .08)); // 门扇、背后五道楅
    }
    b.put(bx(.34, .1, open - .6, .02), REDD, place(f, .05, mid));
  });
  for (const s of [-1, 1]) { // 尽间的直棂窗；两山最后一间高处的窗
    const mid = s * (HZ + IZ) / 2, open = END - .54; rail(f, lintel + .21, mid, open, 0, .3, .42, REDD); rail(f, 1.42, mid, open, 0, .34, .2, REDD); for (const q of [-1, 1]) b.put(bx(.26, lintel - 1.5, .2), REDD, place(f, (lintel + 1.5) / 2, mid + q * (open / 2 - .1)));
    for (let i = 0; i < 15; i++) b.put(bx(.1, lintel - 1.5, .1, 0), RED, place(f, (lintel + 1.5) / 2, mid + (i - 7) * (open - .5) / 15, PI / 4)); rail(f + .02, 2.85, mid, open - .3, 0, .07, .13, REDD); rail(f + .3, 2.85, mid, open, 0, .02, 2.7, 0x2a211b);
    for (let i = 0; i < 11; i++) b.put(bx(.09, 1.5, .09, 0), RED, place(1.5 * END + (i - 5) * .24, 3.7, s * (HZ + .4), PI / 4)); rail(1.5 * END, 4.5, s * (HZ + .4), 3, PI / 2, .3, .16, REDD); rail(1.5 * END, 2.9, s * (HZ + .4), 3, PI / 2, .3, .16, REDD);
  }
  return b.build((x, y, z) => (y > T0 - .5 && Math.max(Math.abs(x) / HX, Math.abs(z) / HZ) > .8 ? bend(x, y, z) : 0));
}
// 椽：径 15 厘米，只有一层，头上削方；角上散开。一根一个矩阵（长 1，沿 +x）
export function rafters() {
  const out = [], up = new T.Vector3(0, 1, 0), at = (x, z) => new T.Vector3(...roofAt(x, z, -.17)), put = (a, c) => { const d = c.clone().sub(a), l = d.length(); d.normalize(); const side = new T.Vector3().crossVectors(d, up).normalize(); out.push(new T.Matrix4().makeBasis(d.clone().multiplyScalar(l), new T.Vector3().crossVectors(side, d), side).setPosition(a)); };
  const e = REACH - .1, gap = .31;
  for (const s of [-1, 1]) {
    const nz = Math.floor(HZ * 2 / gap), nx = Math.floor(HX * 2 / gap); for (let i = 0; i <= nz; i++) { const z = (i - nz / 2) * gap; put(at(s * (HX - .2), z), at(s * (HX + e), z)); } for (let i = 0; i <= nx; i++) { const x = (i - nx / 2) * gap; put(at(x, s * (HZ - .2)), at(x, s * (HZ + e))); }
    for (const q of [-1, 1]) for (let k = 1; k < 12; k++) { const o = k * e / 12; put(at(s * (HX - .2), q * (HZ - .2 + o * .22)), at(s * (HX + e), q * (HZ + o))); put(at(s * (HX - .2 + o * .22), q * (HZ - .2)), at(s * (HX + o), q * (HZ + e))); }
  }
  return out;
}
export const rafter = (lowPower) => { const b = new Batch(); b.put(new T.CylinderGeometry(.075, .075, 1, lowPower ? 5 : 7, 1, false).rotateZ(-PI / 2).translate(.5, 0, 0), RED); return b.build(); };
export function boards() { // 望板：从檐下往上看见的底面；外露的一圈
  const b = new Batch(); for (const s of [-1, 1]) {
    b.put(sheet((u, v) => { const d = HX - .4 + (REACH + .35) * v; return roofAt(s * d, (u - .5) * 2 * (RL + (d / RUN) * ENDRUN), -.09); }, 44, 6, [38, 4], [0, -1, 0]), PALE, null, { keepUv: true, wobble: 0 });
    b.put(sheet((u, v) => { const d = (HX - .4 + (REACH + .35) * v) / RUN; return roofAt((u - .5) * 2 * d * RUN, s * (RL + d * ENDRUN), -.09); }, 26, 6, [22, 4], [0, -1, 0]), PALE, null, { keepUv: true, wobble: 0 });
  } return b.build();
}

// ---- 屋顶：四注，瓦垄中到中 52.5 厘米；正脊十九层、垂脊九层瓦叠起来 ----
export function roof(lowPower) {
  const b = new Batch(), gap = .525, seg = lowPower ? 2 : 4, step = lowPower ? 7 : 12, X = RUN, Z = HZ + REACH; reseed(31);
  for (const s of [-1, 1]) {
    b.put(sheet((u, v) => { const k = 1 - v; return roofAt(s * X * k, (u - .5) * 2 * (RL + k * ENDRUN), .03); }, 40, 14, [40, 14]), 0x4d4f4c, null, { keepUv: true, wobble: 0 }); b.put(sheet((u, v) => { const k = 1 - v; return roofAt((u - .5) * 2 * k * X, s * (RL + k * ENDRUN), .03); }, 26, 14, [26, 14]), 0x4d4f4c, null, { keepUv: true, wobble: 0 });
    const row = (to, f, side) => { const n = Math.max(1, Math.round(step * to)); tileRow(b, Array.from({ length: n + 1 }, (_, i) => f(to * i / n)), side, .16, TILE, seg); };
    const nz = Math.floor(Z / gap - .3), nx = Math.floor(X / gap - .3);
    for (let i = -nz; i <= nz; i++) { const z = i * gap; row(Math.min(1, 1 - (Math.abs(z) - RL) / ENDRUN) - .004, (t) => roofAt(s * X * (1 - t), z, .06), [0, 0, 1]); }
    for (let i = -nx; i <= nx; i++) { const x = i * gap; row(1 - Math.abs(x) / X - .004, (t) => roofAt(x, s * (RL + ENDRUN * (1 - t)), .06), [1, 0, 0]); }
    // 檐头：重唇板瓦垂下来的一道弯边，和压在椽头上的连檐
    const lip = (n, f, way) => b.put(sheet((u, v) => { const q = u * n % 1; const p = f(u); return [p[0], p[1] + .03 - v * (.075 + .055 * Math.sin((u * n + .0) * PI) ** 2), p[2]]; }, n * (lowPower ? 2 : 4), 1, [n, .1], way), 0x7b7d77, null, { keepUv: true, wobble: 0 });
    lip(Math.round(2 * Z / gap), (u) => roofAt(s * (X + .02), (u - .5) * 2 * Z), [s, 0, 0]); lip(Math.round(2 * X / gap), (u) => roofAt((u - .5) * 2 * X, s * (Z + .02)), [0, 0, s]);
  }
  const stackOf = (w, h, n) => { const l = [], r = []; for (let i = 0; i < n; i++) { const y = i / n * h - .05, q = (i % 2 ? .82 : 1) * w / 2; l.push([-q, y], [-q, y + h / n]); r.push([q, y], [q, y + h / n]); } return [...l, [-w * .3, h + .03], [-w * .12, h + .09], [w * .12, h + .09], [w * .3, h + .03], ...r.reverse()]; };
  const top = COLUMN + fall(0); b.put(sweep([-RL - .3, -RL / 2, 0, RL / 2, RL + .3].map((z) => [0, top - .02, z]), stackOf(.36, .92, lowPower ? 5 : 9)), 0x646660);
  for (const s of [-1, 1]) for (const q of [-1, 1]) b.put(sweep(Array.from({ length: 13 }, (_, i) => { const t = i / 12 * .985; return roofAt(s * X * t, q * (RL + ENDRUN * t), .05); }), stackOf(.3, .42, lowPower ? 3 : 5)), 0x646660);
  return b.build();
}
// 鸱尾：高 3.07 米；轮廓照梁思成的描述（背侧垂直上升，然后向内弯；内侧从鼻额陡起）。现存的一对琉璃似为明代物，形状是设计
export function chiwei() {
  const b = new Batch(), G = 0x4a5a45, out = [[-.72, 0], [.88, 0], [1.02, .3], [.86, .5], [1.05, .72], [.82, .98], [.55, 1.12], [.36, 1.5], [.3, 1.95], [.42, 2.35], [.72, 2.62], [.98, 2.7], [.82, 2.95], [.45, 3.07], [.02, 2.98], [-.38, 2.66], [-.62, 2.2], [-.72, 1.6]].map(([x, y]) => [x, y]);
  b.put(slab(out, .5, .07), G); const inner = (k, dx, dy) => out.map(([x, y]) => [(x - .05) * k + .05 + dx, (y - 1.4) * k + 1.4 + dy]); b.put(slab(inner(.84, 0, 0), .6, .05), G); b.put(slab(inner(.66, -.02, -.08), .68, .05), G);
  for (let i = 0; i < 9; i++) { const a = i / 8; b.put(bx(.34, .05, .64, .015), 0x5b6a50, place(-.5 + .55 * a ** 2.4, .55 + a * 2.1, 0, 0, 0, .25 - a * .9)); } b.put(round([[.001, -.08], [.08, 0], [.001, .08]], 8), 0xb59a55, place(.62, .78, .32)); b.put(round([[.001, -.08], [.08, 0], [.001, .08]], 8), 0xb59a55, place(.62, .78, -.32));
  return shadeIn(b.build(), .09, .5);
}

// ---- 墙、台基、地、佛坛 ----
export function masonry() {
  const b = new Batch(), plat = HALL.out, L = HX + plat, Zs = HZ + plat, wall = COLUMN - .42; reseed(12);
  for (const s of [-1, 1]) { b.put(bx(2 * HX + .976, wall, 1, .04) /* 端面缩 1 厘米、后墙矮 1 厘米：转角上不叠在一个面 */, 0x8c5e4d, place(0, wall / 2, s * HZ)); b.put(bx(2 * HX - .1, wall - .1, .04, 0), LIME, place(0, wall / 2, s * (HZ - .51))); } // 两山厚墙：外面土朱，里面白垩
  b.put(bx(1, wall - .012, 2 * HZ + .9, .04), 0x8c5e4d, place(HX, wall / 2 - .006, 0)); b.put(bx(.04, wall - .1, 2 * HZ - 1, 0), LIME, place(HX - .52, wall / 2, 0));
  for (const s of [-1, 1]) b.put(bx(.5, 1.32, END - .5, .03), BRICK, place(-HX, .66, s * (HZ + 2.5 * BAY) / 2));
  // 扇面墙：佛坛后面一道、两边折过来
  const x1 = END + .1, IZ = 2.5 * BAY; b.put(bx(.42, wall, 2 * IZ + .5, .03), LIME, place(x1 + .03, wall / 2, 0)); for (const s of [-1, 1]) b.put(bx(1.5 * END, wall * .62, .36, .03), LIME, place(END / 4, wall * .31, s * (IZ + .16)));
  return b.build();
}
export function plinth() { // 低平的台基、踏道；佛坛
  const b = new Batch(), L = HX + HALL.out, Zs = HZ + HALL.out, h = HALL.base, n = 14; reseed(5);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = HALL.stepHalf, w = (Zs - a) / n; b.put(bx(.42, .16, w - .012, .025), STONE, place(-L + .2, -.085, s * (a + w * (i + .5)))); b.put(bx(.5, h - .15, w - .02, .03), 0x8f897c, place(-L + .3, -.17 - (h - .15) / 2, s * (a + w * (i + .5)))); }
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { const w = (2 * HX + 2) / 12; b.put(bx(w - .012, .16, .42, .025), STONE, place(-L + w * (i + .5), -.085, s * (Zs - .2))); b.put(bx(w - .02, h - .15, .5, .03), 0x8f897c, place(-L + w * (i + .5), -.17 - (h - .15) / 2, s * (Zs - .3))); }
  for (let i = 0; i < HALL.steps; i++) for (let k = 0; k < 4; k++) b.put(bx(.5, h / HALL.steps, (HALL.stepHalf - .34) / 2 - .01, .02), STONE, place(-L - .35 * (i + .5) + .06, -h / HALL.steps * (i + 1) + .0, (k - 1.5) * (HALL.stepHalf - .34) / 2));
  for (const s of [-1, 1]) b.put(slab([[0, -h], [0, .02], [-.25, .02], [-HALL.steps * .35 - .1, -h + .1], [-HALL.steps * .35 - .1, -h]], .34, .02), STONE, place(-L + .05, 0, s * (HALL.stepHalf - .17)));
  const ax = (ALTAR.x0 + ALTAR.x1) / 2 - HALL.x, aw = ALTAR.x1 - ALTAR.x0, az = ALTAR.hz; // 佛坛：高 74 厘米，束腰
  for (const [y, hh, o] of [[.08, .16, 0], [.37, .42, .1], [.66, .16, 0]]) b.put(bx(aw - 2 * o, hh, 2 * (az - o), .02), BRICK, place(ax, y, 0)); for (let i = 0; i < 26; i++) b.put(bx(.05, .3, .62, .01), 0x7d776b, place(ALTAR.x0 - HALL.x + .1, .37, (i - 12.5) * .98));
  // 五尊主像的座（只留座）：当心间长方，右次间六角，其余八角；两旁胁侍的莲座
  LINES.slice(1, 6).forEach((z, i) => {
    const m = z + BAY / 2, n = [8, 4, 4, 6, 8][i], r = [.95, 1.05, 1.15, 1.05, .95][i]; b.put(stack([[0, r], [.16, r], [.24, r * .82], [.62, r * .8], [.72, r * .96], [.92, r]], n), 0xa99b83, place(ax + .7, .74, m));
    for (const [dx, dz] of [[-1.1, -1.55], [-1.1, 1.55], [.5, -1.85], [.5, 1.85], [-2.2, -.8], [-2.2, .8]]) b.put(round([[.001, .22], [.2, .24], [.36, .2], [.3, .1], [.2, .06], [.34, 0]].reverse(), 14), 0xa99b83, place(ax + dx, .74, m + dz));
  });
  return b.build();
}
export function floors() { const b = new Batch(), x1 = HX + .5; b.put(new T.PlaneGeometry(HX + HALL.out + x1, 2 * (HZ + HALL.out)).rotateX(-PI / 2).translate((x1 - HX - HALL.out) / 2, 0, 0), 0x8f8a80, null, { wobble: 0 }); return b.build(); }
export function ceiling() { // 平闇：外槽一圈较低，内槽较高，四边斜下来接到枋上
  const b = new Batch(), T0 = COLUMN, lo = T0 + Y(4) + .2, hi = T0 + Y(5) + 1.05, IZ = 2.5 * BAY, q = (x0, x1, z0, z1, y) => b.put(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), RED, null, { wobble: 0 });
  for (const s of [-1, 1]) { q(s < 0 ? -HX : END, s < 0 ? -END : HX, -HZ, HZ, lo); q(-END, END, s < 0 ? -HZ : IZ, s < 0 ? -IZ : HZ, lo); } q(-END + 1, END - 1, -IZ + 1, IZ - 1, hi);
  for (const s of [-1, 1]) { b.put(sheet((u, v) => [s * (END - v), T0 + Y(5) + .3 + v * (hi - T0 - Y(5) - .3), (u - .5) * 2 * (IZ - v)], 1, 1, [1, 1], [0, -1, 0]), RED, null, { wobble: 0 }); b.put(sheet((u, v) => [(u - .5) * 2 * (END - v), T0 + Y(5) + .3 + v * (hi - T0 - Y(5) - .3), s * (IZ - v)], 1, 1, [1, 1], [0, -1, 0]), RED, null, { wobble: 0 }); }
  return b.build();
}
// 门钉、铺首：每扇五路、每路十一枚；在门扇朝外的一面
export function nails() { const out = [], leaf = (BAY - .54) / 2 - .32, top = COLUMN - .83; LINES.slice(1, 6).forEach((z0, i) => { for (const [z, s] of [[z0, 1], [LINES[i + 2], -1]]) for (let r = 0; r < 5; r++) for (let k = 0; k < 11; k++) out.push([-HX + .28 + k * (leaf - .16) / 10, .45 + r * (top - .75) / 4.1, z + s * .69]); }); return out; }
