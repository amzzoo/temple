// 静山寺 · 径山寺的僧堂（海会堂）：外堂、明楼、天井、内堂、一排排长单、函柜、窗、《千字文》编号、圣僧的位置（空着）、圆围炉。
// 尺寸照《大宋名蓝图》径山寺僧堂图（日本建筑学会论文第 221 页转录），位置从 shared/jingshansong.js 读；哪些是推、是设计见 docs/sutra/places/jingshan-song.md。
import * as T from '../vendor/three.module.min.js';
import { CHI, SEAT, DAN, BOX, SENG, OUTER, LINK, SAINT, HEARTH, DANS, CORRIDOR } from '../shared/jingshansong.js';
import { bx, stack, round, slab, sheet, place, rnd, span, reseed } from './foguang-kit.js';
import { C, SET, storey, roofOn, roof, column, panel, faces, edges } from './jingshansong-wood.js';

const PI = Math.PI, Q = PI / 2, { y: Y, z: Z, half: HALF, bay: BAY, deep: DEEP } = SENG, CX = (SENG.rows[0] + SENG.rows[3]) / 2, SILL = 4.78 * CHI, COL = 4.4;
// 《千字文》从头起，每人一个字
export const NAMES = '天地玄黃宇宙洪荒日月盈昃辰宿列張寒來暑往秋收冬藏閏餘成歲律呂調陽雲騰致雨露結爲霜金生麗水玉出崑岡劍號巨闕珠稱夜光果珍李柰菜重芥薑海鹹河淡鱗潛羽翔龍師火帝鳥官人皇始制文字乃服衣裳推位讓國有虞陶唐弔民伐罪周發殷湯坐朝問道垂拱平章愛育黎首臣伏戎羌遐邇壹體率賓歸王鳴鳳在竹白駒食場化被草木賴及萬方蓋此身髮四大五常恭惟鞠養豈敢毀傷女慕貞潔男效才良知過必改得能莫忘罔談彼短';
export const SHEET = 14; // 字的图：14 × 14 格

// 一张单：坐标是 x 顺着单、z 朝前（人上单的一边），原点在后边正中，y 从地面起
function dan(S, len, seats, first, { deep = DAN.deep, boxes = true } = {}) {
  const h = DAN.h, a = len / 2, front = deep, w = len / seats, low = S.low; let wood = 0x75573c;
  S.box('wood', len, .06, deep - DAN.rim, 0x6d5138, 0, h - .03, (deep - DAN.rim) / 2); S.wood.put(bx(len, .085, DAN.rim, low ? 0 : .012), 0x523a29, place(0, h - .03, front - DAN.rim / 2)); // 铺席的一段、前缘「净」的一尺
  // 板足：每两三个位置一足，足间挖成壸门的弧（图 5：八个位置四足）
  const n = Math.max(1, Math.round(seats / 2.67)), u = len / n, foot = .085, top = h - .075, out = [[-a, top], [-a, 0]]; for (let i = 0; i < n; i++) { const p = -a + u * i, k = (t, y) => out.push([p + t, y]); k(foot, 0); k(foot + .02, top - .2); k(foot + .1, top - .12); k(u / 2 - .16, top - .1); k(u / 2, top - .06); k(u / 2 + .16, top - .1); k(u - foot - .1, top - .12); k(u - foot - .02, top - .2); k(u - foot, 0); } out.push([a, 0], [a, top]);
  S.wood.put(slab(out, .05, 0), wood, place(0, 0, front - .06)); S.quad('wood', [[-a, 0, front - .5], [a, 0, front - .5], [a, top, front - .5], [-a, top, front - .5]], [[0, 0], [len, 0], [len, top], [0, top]], 0x1d1611);
  for (const s of [-1, 1]) S.box('wood', .05, h - .06, deep - .06, wood, s * (a - .025), (h - .06) / 2, deep / 2 - .02);
  const back = boxes ? BOX.d : .06; if (boxes) { // 函柜：每人一个，放袈裟、钵、寝具
    S.box('wood', len, .04, BOX.d, 0x7d6042, 0, h + BOX.h - .02, BOX.d / 2); S.box('wood', len, BOX.h - .03, .03, 0x604731, 0, h + BOX.h / 2, .02); S.box('wood', len, .05, .03, 0x523a29, 0, h + .045, BOX.d - .02);
    for (let i = 0; i <= seats; i++) S.box('wood', i % seats ? .045 : .05, BOX.h, i % seats ? .05 : BOX.d, 0x5d4430, -a + w * i + (i ? i === seats ? -.025 : 0 : .025), h + BOX.h / 2, i % seats ? BOX.d - .02 : BOX.d / 2);
  }
  for (let i = 0; i < seats; i++) {
    const x = -a + w * (i + .5), k = .9 + .16 * rnd(), x0 = x - w / 2 + .012, x1 = x + w / 2 - .012, z0 = back + .02, z1 = front - DAN.rim - .015, y = h + .022;
    S.quad('mats', [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [[0, 0], [x1 - x0, 0], [x1 - x0, z1 - z0], [0, z1 - z0]], new T.Color(.62 * k, .55 * k, .34 * k).getHex()); S.quad('mats', [[x0, h, z1 + .004], [x1, h, z1 + .004], [x1, y, z1], [x0, y, z1]], [[0, 0], [w, 0], [w, .03], [0, .03]], 0x4e4a35);
    if (boxes) { const X = .5 * w - .035, t = [new T.Color(0x86684a), new T.Color(0x7a5d40), new T.Color(0x8f7252)][Math.floor(rnd() * 3)].getHex(); S.quad('wood', [[x - X, h + .07, BOX.d - .028], [x + X, h + .07, BOX.d - .028], [x + X, h + BOX.h - .04, BOX.d - .028], [x - X, h + BOX.h - .04, BOX.d - .028]], [[0, x], [.6, x], [.6, x + .55], [0, x + .55]].map(([p, q]) => [q, p]), t); S.box('wood', .11, .022, .03, 0x35291f, x, h + BOX.h - .16, BOX.d - .02); }
    if (first >= 0) { const c = (first + i) % (SHEET * SHEET), u0 = (c % SHEET) / SHEET, v1 = 1 - Math.floor(c / SHEET) / SHEET, d = 1 / SHEET, r = .1, z = front - DAN.rim / 2, y2 = h + .0135; S.quad('signs', [[x - r, y2, z + r], [x + r, y2, z + r], [x + r, y2, z - r], [x - r, y2, z - r]], [[u0, v1 - d], [u0 + d, v1 - d], [u0 + d, v1], [u0, v1]], 0xffffff); }
  }
}
const at = (d) => (d.face === 'e' ? place(d.x0, 0, (d.z0 + d.z1) / 2, Q) : d.face === 'w' ? place(d.x1, 0, (d.z0 + d.z1) / 2, -Q) : d.face === 's' ? place((d.x0 + d.x1) / 2, 0, d.z0) : place((d.x0 + d.x1) / 2, 0, d.z1, PI));

// 内堂的一间外墙：下面白墙，上面一人一扇格子窗，窗上到阑额再一段白壁
function windows(S, w, n, h) {
  const len = n * SEAT, top = SILL + SENG.window, box = (...a) => S.box('wood', ...a); S.box('wall', w, SILL, .2, C.lime, 0, SILL / 2, 0); box(w, .1, .26, C.dark, 0, SILL, 0); box(w, .12, .24, C.dark, 0, top + .03, 0); S.box('wall', w, h - top - .3, .14, C.lime, 0, (h + top) / 2 - .06, 0);
  for (let i = 0; i <= n; i++) box(i % (n / 2) ? .06 : .1, SENG.window, .13, C.wood, -len / 2 + SEAT * i, (SILL + top) / 2, 0); const e = (w - len) / 2; if (e > .08) for (const s of [-1, 1]) box(e, SENG.window, .12, C.dark, s * (w / 2 - e / 2), (SILL + top) / 2, 0);
  const u = [[0, 0], [n * 6, 0], [n * 6, 10], [0, 10]], a = len / 2; S.quad('lattice', [[-a, SILL, .03], [a, SILL, .03], [a, top, .03], [-a, top, .03]], u, 0xffffff); S.quad('glow', [[a, SILL, -.03], [-a, SILL, -.03], [-a, top, -.03], [a, top, -.03]], u, 0xffffff);
}

export function sengtang(S, pause) {
  reseed(1201); const bays = Array(5).fill(BAY), deep = Array(3).fill(DEEP), P = { low: S.low };
  // ---- 地面、台基 ----
  const floor = (x0, x1, z0, z1, y = Y) => S.quad('floor', [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [[x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]], 0x8d8a80);
  floor(SENG.rows[0], SENG.rows[3], Z - HALF, Z + HALF); floor(OUTER.x0 - .5, OUTER.x1 + .35, Z - HALF, Z + HALF); floor(SENG.rows[3], OUTER.x0 - .5, Z - LINK.half - .2, Z + LINK.half + .2);
  for (const s of [-1, 1]) { S.box('stone', OUTER.x1 - SENG.rows[0] + 1.6, .9, .7, C.stone, (OUTER.x1 + SENG.rows[0]) / 2, Y - .47, Z + s * (HALF + .45)); } S.box('stone', .7, .9, 2 * HALF + 1.6, C.stone, SENG.rows[0] - .45, Y - .47, Z); for (const s of [-1, 1]) S.box('stone', .7, .6, HALF - 1.6, C.stone, OUTER.x1 + .4, Y - .32, Z + s * (HALF + 2.2) / 2);
  // ---- 内堂 ----
  S.at(place(CX, Y, Z, Q), () => {
    const b = storey(S, { bays, deep, h: COL, r: SENG.col, s: 1, full: 'all', between: (f, w) => (w > 7 ? 2 : 1) }), R = roofOn(b, { reach: 1.35, pitch: .5, hip: 4.4, lift: .85, corner: 5.5 }); roof(S, R, { wall: 2.2, inside: true, ridge: 1.05 }); P.eave = b.y; P.R = R;
    for (const [m, l, f] of faces(bays, deep)) S.at(m, () => { const E = edges(l); l.forEach((w, i) => S.at(place((E[i] + E[i + 1]) / 2, 0, 0), () => { const c = w - 2 * SENG.col + .06; if (f === 'f' && i === 2) { for (const s of [-1, 1]) S.box('wood', .3, COL - .3, .24, C.dark, s * (c / 2 - .15), COL / 2 - .1, 0); S.box('wood', c, .5, .2, C.wood, 0, COL - .5, 0); } else if (f === 'b' && i === 2) { panel(S, 'door', c, COL - .3, { inner: true }); } else windows(S, c, w > 7 ? 9 : 8, COL); })); });
    // 梁架：前后乳栿、四椽栿、平梁、蜀柱、叉手；一道道槫；彻上明造，椽子都看得见
    const X = edges(bays), under = (z) => R.front(0, z) - .24, zi = DEEP / 2, zo = 1.5 * DEEP, ch = under(zi) - .42, beam = (a, c, y, x, h = .42, w = .26) => S.wood.put(bx(w, h, Math.abs(c - a), S.low ? 0 : .03), C.wood, place(x, y, (a + c) / 2));
    for (const x of X.slice(1, 5)) {
      for (const s of [-1, 1]) { column(S, x, s * zi, ch, SENG.col, C.wood); beam(s * zi, s * (zo + .3), COL + .5, x, .46, .28); const zm = s * (zi + zo) / 2, ym = under(zm) - .3; S.wood.put(stack([[0, .5, .1], [.22, .2, .1], [.3, .13]]), C.wood, place(x, COL + .73, zm, Q)); S.box('wood', .22, ym - COL - 1.03, .22, C.wood, x, (ym + COL + 1.03) / 2, zm); beam(s * zi, zm, ym - .2, x, .3, .18); S.wood.put(stack([[0, .16], [.1, .22], [.24, .22]]), C.wood, place(x, ch, s * zi)); }
      beam(-zi, zi, ch - .55, x, .56, .32); for (const s of [-1, 1]) { const zm = s * zi / 2; S.wood.put(stack([[0, .16, .3], [.3, .13, .16], [under(zm) - ch + .27 - .42, .13]]), C.wood, place(x, ch - .27, zm)); } beam(-zi / 2 - .3, zi / 2 + .3, under(zi / 2) - .27, x, .34, .24); const yr = under(0), y0 = under(zi / 2) - .1; S.box('wood', .24, yr - y0, .24, C.wood, x, (yr + y0) / 2, 0); for (const s of [-1, 1]) S.wood.put(slab([[0, yr - .1], [0, yr - .34], [1.75, y0], [1.92, y0]], .13, 0), C.wood, place(x, 0, 0, -s * Q));
    }
    for (const z of [0, zi / 2, zi, (zi + zo) / 2, zo]) for (const s of z ? [-1, 1] : [1]) { const t = R.B - z, l = t < R.hip ? R.L - t : R.L - R.hip - .4; S.wood.put(new T.CylinderGeometry(.13, .13, 2 * l, S.low ? 6 : 8, 1, true).rotateZ(Q), C.wood, place(0, under(z) + .0, s * z)); if (z && z < zo && z >= zi) S.box('wood', 2 * Math.min(l, HALF), .22, .12, C.wood, 0, under(z) - .52, s * z); } // 槫、襻间
    const ts = [2.3, R.B - (zi + zo) / 2, R.B - zi, R.B - zi / 2, R.B], step = S.low ? .8 : .5, v = new T.Vector3(), sd = new T.Vector3(); // 堂里的椽，一段搭一段
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const l = ts[k + 1] <= R.hip + .5 ? R.L - ts[k + 1] : R.L - R.hip - .75; for (let x = -Math.floor(l / step) * step; x <= l; x += step) { const a = new T.Vector3(x, R.front(0, R.B - ts[k]) - .13, s * (R.B - ts[k])), c = new T.Vector3(x, R.front(0, R.B - ts[k + 1]) - .13, s * (R.B - ts[k + 1])), len = v.copy(c).sub(a).length(), d = v.clone().normalize(); sd.crossVectors(d, new T.Vector3(0, 1, 0)).normalize(); S.mark('rafters', new T.Matrix4().makeBasis(d.clone().multiplyScalar(len), new T.Vector3().crossVectors(sd, d), sd.clone()).setPosition(a)); } }
  });
  // ---- 长单 ----
  let k = 0; for (const d of DANS) { S.at(new T.Matrix4().makeTranslation(0, Y, 0).multiply(at(d)), () => dan(S, d.face === 'e' || d.face === 'w' ? d.z1 - d.z0 : d.x1 - d.x0, d.seats, k)); k += d.seats; }
  // ---- 圣僧的位置：须弥座样的木座、帐柱、平的帐顶；座空着。前面一张香案 ----
  S.at(place(SAINT.x, Y, SAINT.z), () => {
    const r = SAINT.half, box = (...a) => S.box('wood', ...a); S.wood.put(stack([[0, r], [.12, r], [.17, r - .1], [.24, r - .14], [.46, r - .14], [.53, r - .08], [.6, r], [.7, r]]), 0x5f4633); for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) { box(.5, .15, .02, 0x8a6a48, i * .62, .35, s * (r - .13)); box(.02, .15, .5, 0x8a6a48, s * (r - .13), .35, i * .62); }
    S.wood.put(stack([[.7, .52, .56], [.76, .56, .6], [1.02, .5, .54], [1.12, .56, .6], [1.16, .5, .54]]), 0x6e4a34, place(-.18, 0, 0)); S.mats.put(round([[.001, 1.27], [.34, 1.26], [.42, 1.21], [.4, 1.16], [.001, 1.15]].reverse(), 18), 0x7b3b2c, place(-.18, 0, 0)); box(.07, .95, 1.1, 0x5a4030, -.78, 1.55, 0); box(.05, .8, .92, 0x927252, -.755, 1.55, 0); // 空的座、坐垫、背屏
    for (const a of [-1, 1]) for (const b of [-1, 1]) S.wood.put(round([[.055, .7], [.055, 3.05]], 8), 0x5a4030, place(a * (r - .1), 0, b * (r - .1))); for (const [h, o] of [[3.1, .1], [3.22, .22], [3.34, .12]]) box(2 * (r + o), .11, 2 * (r + o), h === 3.22 ? 0x6b4a34 : 0x523a29, 0, h, 0);
    for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const p = (i - 5) * .2, l = .2 + .05 * (i % 2); S.box('mats', .17, l, .015, i % 2 ? 0x6f7c66 : 0x9b8a5a, p, 3.05 - l / 2, s * (r + .02)); S.box('mats', .015, l, .17, i % 2 ? 0x6f7c66 : 0x9b8a5a, s * (r + .02), 3.05 - l / 2, p); }
  });
  S.at(place(SAINT.x + 1.0, Y, SAINT.z), () => { S.box('wood', .3, .05, 1.3, 0x553d2b, -.05, .86, 0); for (const s of [-1, 1]) S.box('wood', .22, .16, .05, 0x553d2b, -.05, .77, s * .5); S.stone.put(round([[.06, .885], [.09, .9], [.1, .97], [.075, 1.02], [.085, 1.04]], 12), 0x596a60, place(-.05, 0, 0)); });
  // ---- 圆围炉 ----
  S.at(place(HEARTH.x, Y, HEARTH.z), () => { const r = HEARTH.r; S.stone.put(round([[r, 0], [r, .34], [r + .06, .38], [r + .06, .46], [r - .2, .46], [r - .24, .3], [.001, .27]], 28), 0x7f7a70); for (let i = 0; i < 26; i++) { const a = i * 2.4, q = .42 * Math.sqrt(rnd()); S.stone.put(bx(.09 + .05 * rnd(), .05, .06, 0), 0x2a2623, place(Math.cos(a) * q, .31 + .03 * rnd(), Math.sin(a) * q, a)); } S.quad('glow', [[-.2, .312, .18], [.22, .312, .15], [.18, .312, -.2], [-.16, .312, -.17]], Array(4).fill([.5, .5]), 0xd8562a);
    for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2; S.box('stone', .035, .3, .035, 0x2d2a28, Math.cos(a) * .3, .42, Math.sin(a) * .3); } S.stone.put(round([[.001, .55], [.2, .57], [.27, .68], [.24, .8], [.13, .86], [.15, .9], [.05, .93], [.001, .95]], 14), 0x35312e); });
  pause?.();
  // ---- 外堂：七间，悬山；临天井的一面开着，只有坐栏 ----
  const ox = (OUTER.x0 + OUTER.x1) / 2, od = OUTER.x1 - OUTER.x0, H = 3.75;
  S.at(place(ox, Y, Z, Q), () => {
    const b = storey(S, { bays: Array(7).fill(OUTER.bay), deep: [od / 2, od / 2], h: H, r: .19, s: .72, full: true, between: () => 1, inner: true, fill: (f, i) => (f === 'f' ? (i === 3 ? null : i === 2 || i === 4 ? 'door' : 'win') : f === 'b' ? null : 'wall') }), R = roofOn(b, { reach: 1, pitch: .56, lift: .6 }); roof(S, R, { wall: 1.5, inside: true, ridge: .85 });
    for (const x of edges(Array(7).fill(OUTER.bay))) { const y = R.front(0, 0) - .3; S.box('wood', .24, .4, od, C.wood, x, H + .55, 0); S.box('wood', .2, y - H - .7, .2, C.wood, x, (y + H + .7) / 2, 0); S.box('wood', .16, .26, od * .55, C.wood, x, (y + H + .9) / 2, 0); } S.box('wood', 2 * HALF, .22, .22, C.wood, 0, R.front(0, 0) - .26, 0);
    for (const i of [0, 1, 2, 4, 5, 6]) { const x = (i - 3) * OUTER.bay; S.box('wood', OUTER.bay - .4, .08, .3, C.dark, x, .46, -od / 2); S.box('wood', OUTER.bay - .4, .36, .06, C.wood, x, .22, -od / 2); } // 坐栏
    for (const s of [-1, 1]) S.at(place(s * (OUTER.bay / 2 + .3 + 6.4), 0, od / 2 - .2, PI), () => dan(S, 12.4, 16, -1, { deep: OUTER.dan, boxes: false }));
  });
  // ---- 明楼：高起来的一间，上面四面有窗，光从上面下来 ----
  S.at(place((SENG.rows[3] + OUTER.x0) / 2, Y, Z, Q), () => {
    const w = 2 * LINK.half, d = OUTER.x0 - SENG.rows[3] - .5, h = 6.2; const b = storey(S, { bays: [w], deep: [d], h, r: .17, s: .6, between: () => 2 }), R = roofOn(b, { reach: .9, pitch: .66, hip: 1.5, lift: .55, corner: 2.6 }); roof(S, R, { wall: 1.3, ridge: .7, inside: true });
    for (const [m, l] of faces([w], [d])) S.at(m, () => { S.box('wood', l[0], .26, .16, C.wood, 0, 4.35, 0); S.box('wall', l[0] - .3, .3, .1, C.lime, 0, 4.63, 0); const a = l[0] / 2 - .2, u = [[0, 0], [Math.round(a * 14), 0], [Math.round(a * 14), 8], [0, 8]]; S.quad('lattice', [[-a, 4.8, .02], [a, 4.8, .02], [a, 5.9, .02], [-a, 5.9, .02]], u, 0xffffff); S.quad('glow', [[a, 4.8, -.02], [-a, 4.8, -.02], [-a, 5.9, -.02], [a, 5.9, -.02]], u, 0xffffff); });
    for (const s of [-1, 1]) { S.box('wood', .3, .08, d - .3, C.dark, s * w / 2, .46, 0); S.box('wood', .06, .36, d - .3, C.wood, s * w / 2, .22, 0); }
  });
  // ---- 天井：低一阶，铺卵石；每边两个石水盆（图上画在这里），青苔、几块石头 ----
  for (const s of [-1, 1]) { const x0 = SENG.rows[3] + .3, x1 = OUTER.x0 - .5, z0 = Z + s * (LINK.half + .2), z1 = Z + s * HALF, y = Y - .3, xm = (x0 + x1) / 2; S.quad('floor', [[x0, y, Math.max(z0, z1)], [x1, y, Math.max(z0, z1)], [x1, y, Math.min(z0, z1)], [x0, y, Math.min(z0, z1)]], [[0, 0], [5, 0], [5, 16], [0, 16]], 0x6f7660);
    S.box('stone', .3, .34, HALF - LINK.half, C.stone, x1 + .1, Y - .16, (z0 + z1) / 2); S.box('stone', .3, .34, HALF - LINK.half, C.stone, x0 - .1, Y - .16, (z0 + z1) / 2); S.box('wall', x1 - x0 + .8, 2.9, .3, C.lime, xm, Y + 1.15, z1); S.box('roof', x1 - x0 + .8, .16, .7, C.ridge, xm, Y + 2.68, z1);
    for (const q of [.36, .68]) S.at(place(xm, y, z0 + (z1 - z0) * q), () => { S.stone.put(stack([[0, .34], [.1, .38], [.16, .3], [.42, .32], [.5, .5], [.86, .56], [.9, .52], [.88, .44], [.6, .4]], 8), 0x8d8a80); S.quad('stone', [[-.42, .8, .42], [.42, .8, .42], [.42, .8, -.42], [-.42, .8, -.42]], [[0, 0], [1, 0], [1, 1], [0, 1]], 0x33443f); });
    for (let i = 0; i < 6; i++) { const g = new T.IcosahedronGeometry(1, 1); S.stone.put(g, 0x6b6e61, place(xm + span(-1.4, 1.4), y + .06, z0 + (z1 - z0) * (.86 + .1 * rnd()), rnd() * 6, 0, 0, [span(.2, .5), span(.15, .42), span(.2, .45)])); g.dispose(); } }
  // ---- 长廊到外堂的过廊 ----
  S.at(place((-CORRIDOR.wall + OUTER.x1) / 2, Y - .12, Z), () => { const w = OUTER.x1 + CORRIDOR.wall, a = -w / 2 + .5; const R = roofOn({ hw: w / 2 - .55, hd: 1.9, out: 0, y: 3.15 }, { reach: .75, pitch: .55, lift: 0 }); roof(S, R, { wall: .9, inside: true, ridge: .5, ends: false, side: false }); for (const s of [-1, 1]) { column(S, 0, s * 1.95, 3.1, .13); S.box('wood', w, .22, .14, C.wood, 0, 3.05, s * 1.95); S.box('wood', w - .3, .08, .28, C.dark, 0, .5, s * 1.95); S.box('wood', w - .3, .36, .05, C.wood, 0, .26, s * 1.95); }
    S.quad('floor', [[a - .5, .02, 1.95], [w / 2 + .1, .11, 1.95], [w / 2 + .1, .11, -1.95], [a - .5, .02, -1.95]], [[0, 0], [w, 0], [w, 4], [0, 4]], 0x8d8a80); });
  return P;
}
