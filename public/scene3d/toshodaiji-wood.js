// 静山寺 · 唐招提寺的房子（#777）。位置、开间、台基只从 shared/toshodaiji.js 读。
// 南大门、中门、回廊、筑地塀、戒坛在这里；金堂、讲堂、经藏、宝藏、东塔在 toshodaiji-hall.js（Codex 的 T1–T4）。
// 唐式：柱粗，斗拱疏朗，屋面缓；门扇是整板的，窗是直棂（连子窗）。朱是土朱，褪了一半（设计）。
import * as T from '../vendor/three.module.min.js';
import { Batch, bx, stack, round, slab, sheet, sweep, place, shadeIn } from './foguang-kit.js';
import { Site, roof, roofOn, plinth, step, edges, rafterForm, eaveTile, C as K } from './jingshansong-wood.js';
import { KONDO, CHUMON, NANDAIMON, CORRIDOR, SPANS, KAIDAN, YARD } from '../shared/toshodaiji.js';

const { PI, abs, min, max, round: near } = Math, HALF = PI / 2;
export const C = { red: 0x9a4a30, dark: 0x6b3322, wood: 0xa65c3a, pale: 0xb98a5e, lime: 0xe4dccb, stone: 0xb0a68f, slab: 0xaba28d, tile: 0x6c6d69, clay: 0xb5a07c, raw: 0x8a7358, plain: 0x9d7b55 };
export function site(low) { const S = new Site(low); S.tri = []; S.reach = []; S.pair = []; return S; }

// ---------- 斗拱：大斗、一根肘木、三个斗，不出跳（金堂以外都用它）。x 顺墙，y 从柱头算 ----------
export const TRI = .72;
export function triad(low) {
  const b = new Batch(), dou = (x, y, w, h) => b.put(stack(low ? [[0, w * .38], [h, w / 2]] : [[0, w * .35], [h * .45, w / 2], [h, w / 2]]), C.dark, place(x, y, 0)), l = .74, h = .25;
  dou(0, 0, .5, .27); b.put(low ? new T.BoxGeometry(2 * l - .1, h, .2).translate(0, h / 2, 0) : slab([[-l + .2, 0], [l - .2, 0], [l - .06, .06], [l, .16], [l, h], [-l, h], [-l, .16], [-l + .06, .06]], .2, .008), C.red, place(0, .21, 0));
  for (const x of [-.6, 0, .6]) dou(x, .46, .29, .2); return shadeIn(b.build(), .08, .45);
}

// ---------- 柱、枋、墙、门、窗 ----------
// 圆柱：下面三分之二一样粗，上面三分之一收进去；石础是圆的，微微鼓起
export function pillar(S, x, z, y, h, r, c = C.red, { base = true, seg = 14 } = {}) {
  if (base) S.stone.put(round([[r * 1.72, 0], [r * 1.66, .05], [r * 1.24, .10], [0, .10]], S.low ? 10 : 20), C.stone, place(x, y, z));
  S.wood.put(round([[r, base ? .09 : 0], [r, h * .667], [r * .965, h * .80], [r * .90, h * .92], [r * .82, h]], S.low ? 8 : seg), c, place(x, y, z), { wobble: .05 });
}
const bar = (S, k, x0, x1, y0, y1, z0, z1, c, r = .012) => S[k].put(bx(x1 - x0, y1 - y0, z1 - z0, S.low ? 0 : r), c, place((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
// 下面几样都在一面墙的坐标里：x 顺墙（中间是 0），z 朝外，y 从地面算；w 是两柱中间的净宽，h 是到枋底的高
const wallIn = (S, w, h) => { bar(S, 'wall', -w / 2, w / 2, .1, h, -.08, .08, C.lime, 0); for (const y of [.02, h * .52]) bar(S, 'wood', -w / 2, w / 2, y, y + .2, -.13, .13, C.red); };
function windowIn(S, w, h) { // 连子窗：直立的方木条，斜着放
  const y0 = h * .34, y1 = h * .86, n = max(3, near((w - .3) / (S.low ? .24 : .17))); bar(S, 'wall', -w / 2, w / 2, .1, y0, -.08, .08, C.lime, 0); bar(S, 'wall', -w / 2, w / 2, y1, h, -.08, .08, C.lime, 0); bar(S, 'wood', -w / 2, w / 2, .02, .2, -.13, .13, C.red);
  for (const y of [y0, y1]) bar(S, 'wood', -w / 2, w / 2, y - .09, y + .09, -.14, .14, C.red); for (const s of [-1, 1]) bar(S, 'wood', s * (w / 2 - .08) - .08, s * (w / 2 - .08) + .08, y0, y1, -.13, .13, C.red);
  for (let i = 0; i < n; i++) S.wood.put(new T.BoxGeometry(S.low ? .1 : .075, y1 - y0, S.low ? .1 : .075), C.wood, place(-w / 2 + .16 + (w - .32) * (i + .5) / n, (y0 + y1) / 2, 0, PI / 4));
}
// 两扇板门，挂在宽 w 的门洞里，高 H，一扇 l 宽：几块竖板，背后几道穿带。往里开着（贴着柱子），shut 就关着
export function leaves(S, w, H, l, c = C.wood, shut = false, hang = null) {
  for (const s of [-1, 1]) S.at(shut ? place(s * (w / 2 - .16), .13, 0, s > 0 ? PI : 0) : place(s * (w / 2 - .14), .02, -.14, HALF), () => {
    const n = 4, h = H - .13; if (hang) return hang(S, l, h); for (let i = 0; i < n; i++) bar(S, 'wood', l * i / n, l * (i + 1) / n + .002, 0, h, i % 2 ? -.045 : -.040, i % 2 ? .045 : .040, c, .006); if (!S.low) for (const y of [.1, .36, .64, .88]) for (const q of [-1, 1]) bar(S, 'wood', .04, l - .04, h * y, h * y + .13, q > 0 ? .045 : -.085, q > 0 ? .085 : -.045, C.dark, 0);
  });
}
// 板门：框、地栿，两扇往里开着（贴着柱子）；shut 就关着
function doorIn(S, w, h, { shut = false, c = C.wood, leaf = 9, hang = null } = {}) {
  const top = h * .86, a = w / 2, l = min(leaf, a - .16); bar(S, 'wall', -a, a, top, h, -.07, .07, C.lime, 0); bar(S, 'wood', -a, a, top - .22, top, -.15, .15, C.red); bar(S, 'wood', -a, a, .0, .13, -.15, .15, C.red); for (const s of [-1, 1]) bar(S, 'wood', s * (a - .08) - .08, s * (a - .08) + .08, .1, top, -.14, .14, C.red);
  leaves(S, w, top - .24, l, c, shut, hang);
}
const PANEL = { wall: wallIn, window: windowIn, door: doorIn, shut: (S, w, h) => doorIn(S, w, h, { shut: true }) };
const faces = (bays, deep, hw, hd) => [[place(0, 0, hd), bays, 'f'], [place(0, 0, -hd, PI), bays, 'b'], [place(hw, 0, 0, HALF), deep, 'r'], [place(-hw, 0, 0, -HALF), deep, 'l']];
// 一层房身：四面的柱、头贯、三斗、桁、墙。fill(面, 第几间) → 哪一种；回来的是桁的上皮，屋面从这里算
function body(S, { bays, deep, h, r, y, fill, c = C.red, base = true, posts = true, between = 1 }) {
  const X = edges(bays), Z = edges(deep), hw = X.at(-1), hd = Z.at(-1), top = y + h;
  if (posts) { for (const s of [-1, 1]) { for (const x of X) pillar(S, x, s * hd, y, h, r, c, { base, seg: 12 }); for (const z of Z.slice(1, -1)) pillar(S, s * hw, z, y, h, r, c, { base, seg: 12 }); } }
  for (const [m, l, f] of faces(bays, deep, hw, hd)) S.at(m, () => {
    const E = edges(l), a = E.at(-1), b = r * .85; bar(S, 'wood', -a - .28, a + .28, top - .34, top - .06, -b * .6, b * .6, c); bar(S, 'wall', -a, a, top, top + TRI, -.07, .05, C.lime, 0); bar(S, 'wood', -a - .62, a + .62, top + TRI - .06, top + TRI + .2, -.13, .13, c);
    E.forEach((x, i) => { S.mark('tri', place(x, top - .02, 0)); if (i && between) { const q = (E[i - 1] + x) / 2; bar(S, 'wood', q - .1, q + .1, top - .06, top + TRI - .06, -.1, .1, c, 0); S.wood.put(stack([[0, .11], [.18, .16]]), C.dark, place(q, top + TRI - .26, 0)); } });
    l.forEach((w, i) => { const k = fill?.(f, i, l.length); if (PANEL[k]) S.at(place((E[i] + E[i + 1]) / 2, y, 0), () => PANEL[k](S, w - 1.7 * r, h - .34)); });
  });
  return { hw, hd, out: 0, y: top + TRI + .2 };
}
// 踏道：从 z0 往 +z 走下去 n 级；两边有石的垂带
export function flight(S, half, z0, n, t, y1) {
  const r = y1 / n, cut = max(2, near(half / .95)); for (let i = 0; i < n; i++) for (let k = 0; k < cut; k++) step(S, 2 * half / cut - .012, r + .06, t + .05, place(-half + 2 * half / cut * (k + .5), y1 - r * i - (r + .06) / 2 - r * .5, z0 + t * (i + .5)));
  for (const s of [-1, 1]) S.stone.put(slab([[0, -.1], [0, y1 + .03], [-.24, y1 + .03], [-n * t - .1, .10], [-n * t - .1, -.1]], .34, .015), C.stone, place(s * (half + .18), 0, z0, HALF));
}
export const base = (S, x0, x1, z0, z1, y, h = y + .25, cut) => plinth(S, x0, x1, z0, z1, h, { y, floor: C.slab, c: C.stone, cut });

// ---------- 南大门：五间两进的八脚门，中间三间开着，切妻顶 ----------
export function* gate(S, k) {
  const X = edges(k.bays), y = k.y, o = k.out; let b; S.at(place(0, 0, k.z), () => { b = body(S, { bays: k.bays, deep: k.deep, h: k.column, r: k.r, y, fill: (f) => (f === 'l' || f === 'r' ? 'wall' : null) }); }); yield;
  S.at(place(0, 0, k.z), () => {
    base(S, -k.hw - k.side, k.hw + k.side, -k.hd - o, k.hd + o, y); for (const r of [0, PI]) S.at(place(0, 0, 0, r), () => flight(S, k.step, k.hd + o, k.n, k.tread, y));
    X.slice(1, -1).forEach((x) => pillar(S, x, 0, y, k.column + .3, k.r)); k.bays.forEach((w, i) => S.at(place((X[i] + X[i + 1]) / 2, y, 0), () => PANEL[i % 4 ? 'door' : 'wall'](S, w - 1.7 * k.r, k.column - .34, { leaf: 1.75 }))); bar(S, 'wood', -k.hw, k.hw, y + k.column - .34, y + k.column - .04, -.16, .16, C.red); bar(S, 'wall', -k.hw, k.hw, y + k.column - .04, y + k.column + 1.5, -.06, .06, C.lime, 0);
    for (const x of X) { bar(S, 'wood', x - .14, x + .14, y + k.column + .02, y + k.column + .40, -k.hd, k.hd, C.red); for (const s of [-1, 1]) S.wood.put(slab([[-.42, 0], [.42, 0], [.20, .5], [-.20, .5]], .2, .01), C.red, place(x, y + k.column + .4, s * k.hd * .5, HALF)); }
  }); yield;
  S.at(place(0, 0, k.z), () => roof(S, roofOn(b, { reach: 1.75, pitch: .47, lift: .35 }), { wall: 1.75, inside: true, ridge: 1 }));
}

// ---------- 中门：两版样件合一（#733）。斗拱、檐椽、整面瓦垄、柱础、门板的拼缝照 Codex 的 B 版；鸱尾、垂带石、山面的瓦边照原来的（A 版）----------
// 斗拱：大斗、顺墙和往外两根肘木，出一跳，外头一根短肘木托着檐桁（设计）。z 朝外，y 从柱头算；手机上只少小斗，轮廓一样
const OUT = .74, WALL = 1.34; // 檐桁离墙多远；墙上的桁比柱头高多少
function stepOut(S, x, z, f) {
  const b = S.wood, dou = (u, y, v, w, h, c) => b.put(stack(S.low || w < .5 ? [[0, w * .40], [h, w / 2]] : [[0, w * .36], [h * .45, w / 2], [h, w / 2]]), c, place(u, y, v));
  const arm = (l, y, h, w, v, turn) => b.put(S.low ? new T.BoxGeometry(2 * l - .08, h, w).translate(0, h / 2, 0) : slab([[-l + .18, 0], [l - .18, 0], [l - .05, h * .28], [l, h * .7], [l, h], [-l, h], [-l, h * .7], [-l + .05, h * .28]], w, 0), C.red, place(0, y, v, turn));
  S.at(place(x, 0, z, f > 0 ? 0 : PI), () => { dou(0, -.02, 0, .54, .25, C.dark); arm(.60, .20, .19, .24, 0, 0); arm(.64, .20, .22, .24, .26, HALF); arm(.50, .42, .18, .23, OUT - .02, 0); if (S.low) return; for (const u of [-.46, 0, .46]) dou(u, .385, 0, .27, .18, C.wood); dou(0, .40, OUT - .02, .25, .05, C.dark); for (const u of [-.375, .375]) dou(u, .595, OUT - .02, .24, .125, C.dark); });
}
// 一扇门板：五块竖板，中间一层暗的，缝看得见；横的穿带，两头钉着
function planks(S, l, h) {
  const n = 5, w = l / n; bar(S, 'wood', .01, l - .01, .01, h - .01, -.022, .022, 0x3a2018, 0); for (let i = 0; i < n; i++) { const d = i % 2 ? .052 : .046; bar(S, 'wood', w * i + (i && .006), w * (i + 1) - .006, 0, h, -d, d, i % 2 ? 0x965034 : C.wood, 0); }
  for (const y of [.1, .36, .64, .88]) for (const q of [-1, 1]) { const f = q > 0 ? .05 : -.09; bar(S, 'wood', .04, l - .04, h * y, h * y + .115, f, f + .04, C.dark, 0); if (!S.low) for (const x of [.13, l - .13]) S.wood.put(new T.ConeGeometry(.034, .03, 4, 1, true), 0x43261c, place(x, h * y + .058, q * .103, 0, q * HALF), { wobble: 0 }); }
}
export function* chumon(S) {
  const k = CHUMON, X = edges(k.bays), { y, hw, hd, r } = k, top = y + k.column, a = hw, m = place(0, 0, k.z), wood = (x0, x1, y0, y1, z0, z1, c, r = 0) => bar(S, 'wood', x0, x1, y0, y1, z0, z1, c, r), lime = (...v) => bar(S, 'wall', ...v, C.lime, 0), roofIt = { hw, hd, out: 0, y: top + WALL };
  const post = (x, z, h = k.column) => { S.stone.put(round([[r * 1.5, 0], [r * 1.5, .11], [r * 1.31, .174], [r * .98, .192]], S.low ? 8 : 12), C.stone, place(x, y, z)); pillar(S, x, z, y, h, r, C.red, { base: false, seg: 10 }); };
  S.at(m, () => {
    base(S, -hw - k.side, hw + k.side, -hd - k.out, hd + k.out, y); for (const q of [0, PI]) S.at(place(0, 0, 0, q), () => flight(S, k.step, hd + k.out, k.n, k.tread, y)); for (const x of X) for (const z of [-hd, 0, hd]) post(x, z, z ? k.column : k.column + .6);
    // 前后两面：头贯、斗拱、间柱、两层枋；檐桁和墙上的桁伸到山面的瓦边下
    for (const f of [-1, 1]) S.at(place(0, 0, f * hd, f > 0 ? 0 : PI), () => {
      wood(-a - .28, a + .28, top - .34, top - .06, -.13, .13, C.red, .012); lime(-a, a, top - .06, top + 1.02, -.07, .05); wood(-a - .5, a + .5, top + .555, top + .755, -.12, .12, C.red); wood(-a - 1.5, a + 1.5, top + .98, top + 1.22, -.13, .13, C.red); wood(-a - 1.5, a + 1.5, top + .71, top + .94, OUT - .12, OUT + .12, C.red, .012);
      k.bays.forEach((_, i) => { const q = (X[i] + X[i + 1]) / 2; wood(q - .1, q + .1, top - .06, top + .42, -.10, .10, C.wood, 0); S.wood.put(stack([[0, .15], [.14, .22]]), C.dark, place(q, top + .415, 0)); });
    });
    for (const x of X) for (const f of [-1, 1]) S.at(place(0, top, 0), () => stepOut(S, x, f * hd, f));
  }); yield;
  S.at(m, () => {
    for (const s of [-1, 1]) S.at(place(s * hw, 0, 0, s * HALF), () => { wood(-hd - .28, hd + .28, top - .34, top - .06, -.13, .13, C.red); lime(-hd, hd, top - .06, top + 1.06, -.07, .05); wood(-hd, hd, top + .555, top + .755, -.12, .12, C.red); S.wood.put(stack([[0, .18], [.12, .25], [.27, .25]]), C.dark, place(0, top - .04, 0)); wood(-.6, .6, top + .22, top + .42, -.1, .1, C.red); for (const q of [-.45, 0, .45]) S.wood.put(stack([[0, .1], [.16, .14]]), C.wood, place(q, top + .41, 0)); for (const f of [-1, 1]) S.at(place(f * hd / 2, y, 0), () => PANEL.wall(S, k.deep[0] - 1.7 * r, k.column - .34)); });
    k.bays.forEach((w, i) => S.at(place((X[i] + X[i + 1]) / 2, y, 0), () => { const v = w - 1.7 * r, h = k.column - .34; if (i % 4 === 0) return PANEL.wall(S, v, h); doorIn(S, v, h, { leaf: 1.75, hang: planks }); }));
    // 梁架：过梁、驼峰、金桁、脊桁
    wood(-a, a, top - .34, top - .04, -.16, .16, C.red); lime(-a, a, top - .04, top + 1.66, -.06, .06); wood(-a, a, top + 1.64, top + 1.84, -.12, .12, C.dark); wood(-a - 1.5, a + 1.5, top + 2.62, top + 2.88, -.12, .12, C.red);
    for (const x of X) { wood(x - .108, x + .108, top + .59, top + .81, -hd - .98, hd + .98, C.dark); wood(x - .1, x + .1, top + 1.82, top + 2.64, -.1, .1, C.red, 0); for (const f of [-1, 1]) { S.wood.put(slab([[-.34, 0], [.34, 0], [.19, .84], [-.19, .84]], .22, 0), C.red, place(x, top + .80, f * hd * .5, HALF)); S.wood.put(stack([[0, .14], [.14, .21]]), C.wood, place(x, top + 1.64, f * hd * .5)); } }
    for (const f of [-1, 1]) wood(-a - 1.5, a + 1.5, top + 1.78, top + 2.0, f * hd * .5 - .11, f * hd * .5 + .11, C.dark);
  }); yield;
  S.at(m, () => { // 屋面还是原来的（鸱尾、山面的瓦边），檐头瓦和椽换成整面的：瓦垄从檐口到脊三截，椽压在桁上，折在望板折的地方
    const nt = S.tiles.length, nr = S.rafters.length, R = roof(S, roofOn(roofIt, { reach: 1.75, pitch: .47, lift: .35 }), { wall: 1.75, inside: true, ridge: 1 }); S.tiles.length = nt; S.rafters.length = nr;
    const P = (x, z, d) => new T.Vector3(x, R.front(x, z) + d, z), up = new T.Vector3(0, 1, 0), run = (p, q) => { const d = q.clone().sub(p), across = d.clone().cross(up).normalize(); return new T.Matrix4().makeBasis(d, across.clone().cross(d).normalize(), across).setPosition(p); }, B = R.B, nv = S.low ? 2 : 3, gap = .4, n = Math.floor((R.L - .1) / gap), fit = S.low ? .84 : .64, roll = eaveTile(S.low), side = (S.low ? 2 : 3) * 6, e = rafterForm(), c = new T.Color(C.wood), v = e.attributes.color; for (let i = 0; i < v.count; i++) v.setXYZ(i, c.r, c.g, c.b);
    for (const s of [-1, 1]) S.wood.put(sheet((u, t) => { const x = (u * 2 - 1) * R.L, z = s * (B - .002 - t * .07); return [x, R.front(x, z) - .128, z]; }, 12, 1, [2, .1], [0, -1, 0]), C.pale, null, { wobble: 0 }); // 檐口底下的一条，不漏光
    for (const k of Object.keys(roll.attributes)) { const q = roll.attributes[k]; roll.setAttribute(k, new T.BufferAttribute(q.array.slice(0, side * q.itemSize), q.itemSize, q.normalized)); } // 上面几截不用瓦当
    for (const s of [-1, 1]) for (let i = -n; i <= n; i++) { const x = i * gap; for (let j = 0; j < nv; j++) if (!j || abs(x) < R.L - .4) { const q = run(P(x, s * B * (1 - j / nv), .01), P(x, s * B * (1 - (j + 1) / nv), .01)); if (j) S.roof.put(roll, 0x747877, q, { keepUv: true, wobble: 0 }); else S.mark('tiles', q); } } for (const s of [-1, 1]) for (let i = -Math.floor((R.L - .15) / fit), x; i * fit < R.L - .1; i++) { x = i * fit; for (const [t0, t1] of [[.1, (B + .04) / 2], [(B + .04) / 2, B - .12]]) S.wood.put(e, C.wood, run(P(x, s * (B - t1), -.13), P(x, s * (B - t0), -.13)), { wobble: .03 }); }
  });
}

// ---------- 沿一条折线走的两坡瓦顶：转角对接；回廊、筑地塀共用 ----------
// pts：[[x, z], …]；half 出檐到哪里；rise 起多高；eave 檐口的高；fine：檐头瓦、椽
function longRoof(S, pts, half, eave, rise, { fine = true, wood = true, ridge = .34, thick = .13 } = {}) {
  const n = pts.length, dir = pts.slice(1).map(([x, z], i) => { const a = x - pts[i][0], b = z - pts[i][1], l = Math.hypot(a, b); return [a / l, b / l]; }), side = pts.map((_, i) => { const a = dir[max(0, i - 1)], b = dir[min(n - 2, i)], x = -(a[1] + b[1]), z = a[0] + b[0], l = 2 / (x * x + z * z); return [x * l, z * l]; });
  const at = (i, d, v) => [pts[i][0] + side[i][0] * d, v, pts[i][1] + side[i][1] * d], curve = (q) => rise * (.76 * q + .24 * q * q);
  for (let i = 0; i < n - 1; i++) for (const s of [-1, 1]) {
    const [ux, uz] = dir[i], sx = -uz * s, sz = ux * s, skin = (k, d, c, up, m) => { const g = sheet((u, v) => { const w = half * (1 - v), a = at(i, s * w, 0), b = at(i + 1, s * w, 0); return [a[0] + (b[0] - a[0]) * u, eave + curve(v) - d, a[2] + (b[2] - a[2]) * u]; }, 1, m, [1, 1], [0, up, 0]), p = g.attributes.position; for (let j = 0; j < p.count; j++) g.attributes.uv.setXY(j, p.getX(j) * ux + p.getZ(j) * uz, half - abs((p.getX(j) - pts[i][0]) * sx + (p.getZ(j) - pts[i][1]) * sz)); S[k].put(g, c, null, { keepUv: true, wobble: 0 }); g.dispose(); };
    skin('roof', 0, K.tile, 1, S.low ? 2 : 4); if (wood) skin('wood', thick, C.pale, -1, S.low ? 1 : 2);
    const a = at(i, s * half, eave), b = at(i + 1, s * half, eave); S.roof.put(sheet((u, v) => [a[0] + (b[0] - a[0]) * u, eave + .015 - v * thick * 1.15, a[2] + (b[2] - a[2]) * u], 1, 1, [2, .1], [sx, 0, sz]), 0x5f625f, null, { wobble: 0 });
    if (!fine) continue; const A = a[0] * ux + a[2] * uz, L = b[0] * ux + b[2] * uz - A, slope = curve(1 / half), back = new T.Vector3(-sx, slope, -sz), len = back.length(), up = new T.Vector3(), sd = new T.Vector3(); back.normalize(); sd.crossVectors(back, up.set(0, 1, 0)).normalize(); up.crossVectors(sd, back);
    const t0 = Math.ceil(A / .4), t1 = Math.floor((A + L) / .4); for (let t = t0; t <= t1; t++) { const q = t * .4 - A; S.tiles.push(new T.Matrix4().makeBasis(back, up, sd).setPosition(a[0] + ux * q, eave + .01, a[2] + uz * q)); }
    const gap = S.low ? .8 : .5, reach = 1.25, m = Math.floor(L / gap); for (let t = 0; t <= m; t++) { const q = L / 2 + (t - m / 2) * gap; S.rafters.push(new T.Matrix4().makeBasis(back.clone().multiplyScalar(-reach * len), up, sd.clone().negate()).setPosition(a[0] + ux * q - sx * reach, eave - .13 + slope * reach, a[2] + uz * q - sz * reach)); }
  }
  S.roof.put(sweep(pts.map(([x, z]) => [x, eave + rise, z]), [[-.15, -.12], [-.15, ridge * .8], [-.07, ridge], [.07, ridge], [.15, ridge * .8], [.15, -.12]]), K.ridge);
}

// ---------- 回廊：中间一道墙，两边各一条走道 ----------
export function* corridor(S) {
  const c = CORRIDOR, { y, h, r, aisle: a } = c, w = a + c.out, x0 = c.from, top = y + h, mid = top + 1.12, outX = c.x + a;
  for (const s of [-1, 1]) {
    const at = (f) => S.at(place(0, 0, 0, 0, 0, 0, [s, 1, 1]), f), pad = (xa, xb, za, zb) => { S.stone.put(bx(xb - xa, .5, zb - za, .03), C.stone, place((xa + xb) / 2, y - .25, (za + zb) / 2)); S.quad('floor', [[xa + .32, y + .004, zb - .32], [xb - .32, y + .004, zb - .32], [xb - .32, y + .004, za + .32], [xa + .32, y + .004, za + .32]], [[xa, -zb], [xb, -zb], [xb, -za], [xa, -za]], C.slab); };
    at(() => { pad(x0 + 1.2, c.x + w, c.z0 - w, c.z0 + w); pad(c.x - w, c.x + w, c.z0 + w - .64, c.z1 - w + .64); pad(c.to, c.x + w, c.z1 - w, c.z1 + w); const n = c.steps, t = c.climb / n, H = KONDO.y - y; for (let i = 0; i < n; i++) S.stone.put(bx(t + .03, H * (n - i) / (n + 1) + .1, 2 * w, .02), C.stone, place(KONDO.px + t * (i + .5), y + H * (n - i) / (n + 1) / 2 - .05, c.z0)); });
    const post = (x, z, long) => at(() => { pillar(S, x, z, y, h, r, C.red, { seg: 10 }); S.wood.put(stack([[0, .15], [.1, .21], [.24, .21]]), C.dark, place(x, top - .02, z)); if (long) S.wood.put(bx(long === 'z' ? .17 : 1.1, .19, long === 'z' ? 1.1 : .17, .01), C.red, place(x, top + .3, z)); });
    // 墙的一段段：从 a 到 b；每隔一间有连子窗
    const wall = (ax, az, bx_, bz, i) => at(() => S.at(place((ax + bx_) / 2, y, (az + bz) / 2, Math.atan2(-(bz - az), bx_ - ax)), () => { const l = Math.hypot(bx_ - ax, bz - az); (i % 2 ? windowIn : wallIn)(S, l - 2 * r, h - .05); bar(S, 'wood', -l / 2, l / 2, h - .05, h + .19, -.11, .11, C.red); bar(S, 'wall', -l / 2, l / 2, h + .19, 1.02 + h, -.06, .06, C.lime, 0); }));
    const row = (pts, inner) => { for (const p of pts) post(...p, inner); }, beam = (xa, za, xb, zb) => at(() => { const l = Math.hypot(xb - xa, zb - za); S.at(place((xa + xb) / 2, 0, (za + zb) / 2, Math.atan2(-(zb - za), xb - xa)), () => { bar(S, 'wood', -l / 2 - .2, l / 2 + .2, top - .30, top - .06, -.09, .09, C.red); bar(S, 'wood', -l / 2 - .5, l / 2 + .5, top + .37, top + .57, -.1, .1, C.red); }); });
    const cross = (x, z, dx, dz) => at(() => S.at(place(x, 0, z, dz ? HALF : 0), () => { bar(S, 'wood', -a, a, top + .18, top + .42, -.1, .1, C.red); })); // 过梁
    const I = SPANS, zi0 = c.z0 + a, zi1 = c.z1 - a, zo0 = c.z0 - a, zo1 = c.z1 + a, xi = c.x - a;
    row(I.arm.map((x) => [x, zi0]), 'x'); row(I.side.slice(1).map((z) => [xi, z]), 'z'); row(I.south.slice(0, -1).map((x) => [x, zi1]), 'x'); row([...I.arm.map((x) => [x, zo0]), [c.x, zo0], [outX, zo0]], 'x'); row([[outX, c.z0], ...I.side.map((z) => [outX, z]), [outX, c.z1]], 'z'); row([...I.south.map((x) => [x, zo1]), [c.x, zo1], [outX, zo1]], 'x'); yield;
    beam(x0, zi0, xi, zi0); beam(xi, zi0, xi, zi1); beam(c.to, zi1, xi, zi1); beam(x0, zo0, outX, zo0); beam(outX, zo0, outX, zo1); beam(c.to, zo1, outX, zo1);
    for (const x of I.arm) cross(x, c.z0, 0, 1); for (const z of I.side) cross(c.x, z, 1, 0); for (const x of I.south) cross(x, c.z1, 0, 1); yield;
    const W = [[x0, c.z0], ...I.arm.map((x) => [x, c.z0]), [c.x, c.z0], ...I.side.map((z) => [c.x, z]), [c.x, c.z1], ...I.south.slice().reverse().map((x) => [x, c.z1]), [c.to, c.z1]]; W.forEach((p, i) => { if (i) { at(() => pillar(S, ...p, y, h + .05, r, C.red, { seg: 8, base: false })); wall(...W[i - 1], ...p, i); } }); yield;
    longRoof(S, [[s * (x0 - .5), c.z0], [s * c.x, c.z0], [s * c.x, c.z1], [s * (c.to + .02), c.z1]], a + 1.15, top + .26, 1.95); yield;
  }
}
// ---------- 筑地塀：一层层夯起来的土墙，瓦顶；从南大门两边绕寺一周（设计） ----------
export function* precinct(S) {
  const Y = YARD, w = Y.wall, z = NANDAIMON.z, g = NANDAIMON.hw + NANDAIMON.side * .55, H = 2.75; for (const s of [-1, 1]) {
    const x = s < 0 ? Y.x0 - w : Y.x1 + w, pts = [[s * g, z], [x, z], [x, Y.z0 - w], [s < 0 ? 0 : -.01, Y.z0 - w]]; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dip = i === 2 ? .012 : s > 0 && i === 3 ? .024 : 0; /* 墙段在转角、中缝叠着：错开一两厘米才不闪 */ S.at(place((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), 0, 0, [1, 1, s > 0 && i === 3 ? .975 : 1]), () => { S.stone.put(new T.BoxGeometry(l + 1.476, .5, 1.5), C.stone, place(0, -dip, 0)); S.wall.put(stack([[.2, l / 2 + .588, .6], [H, l / 2 + .488, .5]]), C.clay, place(0, -dip, 0), { shade: (_x, v) => .86 + .1 * (v > 1) }); if (!S.low && i < 2) for (const v of [.85, 1.5, 2.15]) S.wall.put(new T.BoxGeometry(l + 1, .03, 1.18 - v * .04), 0x9d8259, place(0, v - dip, 0)); }); }
    longRoof(S, pts, .98, H + .04, .5, { fine: false, wood: false, ridge: .26, thick: .1 }); yield;
  }
}

// ---------- 戒坛：三层方的石台，低，四面有短的踏步；上面什么也没有 ----------
export function platform(S) {
  const k = KAIDAN; S.at(place(k.x, 0, k.z), () => { for (let i = 0; i < 3; i++) { const q = k.half - k.inset * i, y = k.rise * (i + 1); base(S, -q, q, -q, q, y, k.rise + .02); for (let f = 0; f < 4; f++) for (let j = 0; j < 2; j++) S.at(place(0, y - k.rise, 0, f * HALF), () => S.stone.put(bx(1.8, .167 * (2 - j), .3, .02), C.stone, place(0, .083 * (2 - j), q + .15 + .3 * j))); } });
}
