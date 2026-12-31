// 静山寺 · 唐招提寺的金堂、讲堂、经藏、宝藏、东塔（#777）：Codex 作的 T1–T4，提交 3841740fab13b50e82876302daaebd1164530aa5（experiments/733-t1/hall.js、kit.js，733-t2，733-t3、733-t4/model.js）。
// 尺寸、柱网、铺作的层数、坛、座、天井、校木的叠法都照原件。搬进来时改了：① 面分到本场景的材质里，不带自己的光；② 柱多分几瓣，拱两头卷杀、斗下收，支轮做成一根根弯的、连成一圈；
// ③ 屋面、檐头瓦、椽用和回廊同一套（jingshansong-wood.js），金堂加一层飞檐椽；④ 门上添了往里开的板门；⑤ 台基、踏道照地图做；⑥ 座的颜色改成褪了的旧木、旧金；⑦ 东塔二层以上添了低的平座栏杆。
// 殿自己的坐标：正面朝 +z，原点在台基底面中心，单位米。
import * as T from '../vendor/three.module.min.js';
import { Batch, bx, stack, round, slab, sheet, place, shadeIn } from './foguang-kit.js';
import { roof, roofShape, edges, C as K } from './jingshansong-wood.js';
import { CHI as foot, KONDO, KODO, KURA, PAGODA } from '../shared/toshodaiji.js';
import { pillar, leaves, flight, base as plinth, C } from './toshodaiji-wood.js';

const { PI, abs, sin, cos, sign, round: near } = Math, HALF = PI / 2, up = new T.Vector3(0, 0, 1);
// 三手先：大斗，两跳平伸的拱，第三跳由斜着往外往下伸的尾垂木挑出来，上面再放斗、拱、斗，托着檐桁；x 顺墙，z 朝外，y 从柱头算
// 三跳各出多少、尾垂木的斜度和伸出桁外多少，照奈文研年报 1997-I 第 21 页「唐招提寺金堂」断面图量（柱间 11 尺作比例）：0.47、0.93、1.65 米，斜 0.52，出桁外 0.27 米。
// 图里柱头到桁比我们高约半米，这里没有动屋顶，各层压矮了一点【设计】。东塔（n=2）还是两跳平伸
export const ODARUKI = { at: 1.65, y: .72, slope: .52, nose: 1.92, w: .21, h: .24 };
export function reach3(low, red = 0xa34731, wood = 0x793d28, n = 3) {
  const b = new Batch(), arm = (l, h, d) => (low ? new T.BoxGeometry(l, h, d).translate(0, h / 2, 0) : slab([[-l / 2 + .17, 0], [l / 2 - .17, 0], [l / 2 - .05, .05], [l / 2, h * .62], [l / 2, h], [-l / 2, h], [-l / 2, h * .62], [-l / 2 + .05, .05]], d, .008)), dou = (x, y, z, w, h, c) => b.put(stack(low ? [[0, w * .38], [h, w / 2]] : [[0, w * .36], [h * .48, w / 2], [h, w / 2]]), c, place(x, y, z));
  dou(0, -.02, 0, .63, .27, wood); for (let k = 0; k < 2; k++) { const h = .31 + .362 * k, step = n === 3 ? .465 : .55, d = step * (k + 1), w = 1.16 + .4 * k, l = d + .36; b.put(arm(l, .2, .2), red, place(0, h - .10, d * .46, -HALF)); b.put(arm(w, .19, .2), wood, place(0, h + .03, d)); if (k) b.put(arm(w * .8, .19, .19), wood, place(0, h + .03, d - step)); for (const f of [-1, 0, 1]) dou(f * (w / 2 - .136), h + .205, d, .262, .15, red); }
  if (n === 3) { const o = ODARUKI, z = (o.nose + .5) / 2, tilt = Math.atan(o.slope), w = 1.6; b.put(bx(o.w, o.h, (o.nose - .5) / cos(tilt), low ? 0 : .012), wood, place(0, o.y + (o.at - z) * o.slope, z, 0, tilt)); dou(0, .80, o.at, .28, .17, red); b.put(arm(w, .18, .2), wood, place(0, .95, o.at)); for (const f of [-1, 0, 1]) dou(f * (w / 2 - .136), 1.115, o.at, .262, .17, red); }
  return shadeIn(b.build(), .08, .5);
}

export function* hall(S, lecture) {
  const low = S.low, k = lecture ? KODO : KONDO, X = edges(k.bays), Z = edges(k.deep), x = X.at(-1), z = Z.at(-1), y = k.y, H = k.column, base = y + H, red = lecture ? 0x804330 : 0xa34731, wood = lecture ? 0x69402d : 0x793d28, pale = lecture ? 0x5a4030 : 0x684a35, door = lecture ? z : Z[3];
  const box = (a, h, b, w, l, d, c, q = null, key = c === C.lime ? 'wall' : c === C.stone ? 'stone' : 'wood', r = .014) => { const m = q ? new T.Matrix4().compose(new T.Vector3(a, h, b), q, new T.Vector3(1, 1, 1)) : place(a, h, b); S[key].put(bx(w, l, d, low || Math.min(w, l, d) < .1 ? 0 : r), c, m); };
  const line = (p, q, w, h, c) => { const v = new T.Vector3(...q).sub(new T.Vector3(...p)), l = v.length(); box(...p.map((a, i) => (a + q[i]) / 2), w, h, l, c, new T.Quaternion().setFromUnitVectors(up, v.normalize()), 'wood', 0); };
  // ---- 台基、踏道 ----
  if (lecture) { const L = k.hw + k.side, D = k.hd + k.out; plinth(S, -L, L, -D, D, y); flight(S, k.step, D, k.n, k.tread, y); S.at(place(0, 0, 0, PI), () => flight(S, k.backStep, D, k.n, k.tread, y)); }
  else { const L = k.px, D = k.pz, e = k.ledge; plinth(S, -L - e, L + e, -D - e, D + e, k.low); plinth(S, -L, L, -D, D, y, y - k.low + .02); flight(S, k.step, D, k.n, k.tread, y); S.at(place(0, 0, 0, PI), () => flight(S, k.backStep, D, k.n, k.tread, y)); } yield;
  // ---- 柱、铺作 ----
  const list = lecture ? 'tri' : 'reach'; for (const a of X) for (const b of Z) {
    const front = b === z, back = b === Z[0], outer = a === X[0] || a === x; if (!(front || back || outer || b === door || (abs(abs(a) - (lecture ? X.at(-3) : X.at(-2))) < .01 && b !== 0))) continue;
    pillar(S, a, b, y, H, foot, red, { seg: front && !lecture ? 28 : 18 }); const at = (r, s = 1) => S.mark(list, place(a, base, b, r, 0, 0, s)); if (front || back) at(front ? 0 : PI); if (outer) at(sign(a) * HALF); if (outer && (front || back) && !lecture) at(Math.atan2(sign(a), sign(b)), [.8, 1, 1.38]); if (!front && !back && !outer) box(a, base + .2, b, .8, .4, .7, wood);
  } yield;
  // ---- 墙、窗、门 ----
  const panel = (a, b, w, ry, window = false) => S.at(place(a, 0, b, ry), () => {
    const u = w - 1.7 * foot, d = .18; for (const f of [-1, 1]) if (!low) box(f * (u / 2 - .08), y + H / 2, 0, .17, H - .4, .25, red); box(0, y + .09, 0, u, .18, .27, red);
    if (!window) { box(0, y + H / 2, 0, u, H - .02, d, C.lime); box(0, y + H * .52, 0, u, .19, .26, red); return; } box(0, y + .72, 0, u, 1.18, d, C.lime); box(0, base - .476, 0, u, .952, d, C.lime); for (const h of [1.29, H - .95]) box(0, y + h, 0, u, .16, .29, red);
    const n = near(u / (low ? .27 : .19)); for (let j = 1; j < n; j++) S.wood.put(new T.BoxGeometry(low ? .1 : .078, H - 2.3, low ? .1 : .078), wood, place(-u / 2 + j * u / n, y + (H + .34) / 2, 0, PI / 4));
  });
  for (const f of [-1, 1]) for (let i = 1; i < Z.length; i++) if (Z[i] <= door + .01) panel(x * f, (Z[i - 1] + Z[i]) / 2, Z[i] - Z[i - 1], f * HALF, !lecture); yield; // 金堂：门以外的柱间都是连子窗（docs 第三节「门窗」）
  for (const b of [door, -z]) for (let i = 1; i < X.length; i++) {
    const a = (X[i - 1] + X[i]) / 2, w = X[i] - X[i - 1], front = b === door; if (front ? abs(a) > (lecture ? 9 : 10) : abs(a) > .01) { panel(a, b, w, front ? 0 : PI, front || !lecture); continue; }
    box(a, base - .445, b, w, .86, .2, C.lime); for (const f of [-1, 1]) box(a + f * (w / 2 - .421), y + 1.91, b, .296, 3.82, .295, red); box(a, base - .88, b, w - .56, .2, .36, red); box(a, y + .055, b, w - .8, .11, .32, red); S.at(place(a, y + .1, b, front ? 0 : PI), () => leaves(S, w - .72, H - 1.14, front ? 1.62 : 1.5, wood)); if (i % 3 === 0) yield;
  } yield;
  // ---- 头贯、桁、铺作之间 ----
  const over = lecture ? .55 : 1.65, B = base + (lecture ? .69 : 1.42); for (const f of [-1, 1]) {
    box(0, base - .144, f * z, 2 * x + .55, .32, .3, red); box(x * f, base - .144, 0, .3, .32, 2 * z + .5, red); box(0, B, f * (z + over), 2 * x + 3.5, .29, .31, wood); box(f * (x + over), B, 0, .31, .29, 2 * z + 3.5, wood);
    if (!lecture) for (const d of [0, .53]) { box(0, base + .23 + d, f * z, 2 * x, .15, .34, wood); box(f * x, base + .23 + d, 0, .34, .15, 2 * z, wood); }
    const offset = lecture ? 1.92 : 2.43; box(0, B + .22, f * (z + offset), 2 * (x + offset), .22, .26, red); box(f * (x + offset), B + .22, 0, .26, .22, 2 * (z + offset), red); box(f * x, base + .44, 0, .16, .96, 2 * z, C.lime);
  } box(0, base + .44, -z, 2 * x, .96, .16, C.lime); box(0, base + .44, door, 2 * x, .96, .16, C.lime); box(0, base - .18, door, 2 * x, .37, .4, red); if (lecture) for (const f of [-1, 1]) { box(0, base + 1.42, f * (z - .1), 2 * x, 1.2, .1, C.lime); box(f * (x - .1), base + 1.42, 0, .1, 1.2, 2 * z, C.lime); } // 桁以上到屋面的小壁
  for (const a of X) box(a, base + .11, 0, .296, .426, 2 * z + .5, wood); for (const [m, l] of [[place(0, 0, z), k.bays], [place(0, 0, -z, PI), k.bays], [place(x, 0, 0, HALF), k.deep], [place(-x, 0, 0, -HALF), k.deep]]) S.at(m, () => { const E = edges(l); l.forEach((w, i) => { const a = (E[i] + E[i + 1]) / 2; box(a, base + .30, .02, .2, .56, .2, red); S.wood.put(stack([[0, .11], [.2, .17]]), wood, place(a, base + .56, .02)); }); }); yield;
  // 檐下：墙到第二跳是平的格子天井，第二跳上一根通长的拱连着各朵，再由弯的支轮往上接到檐桁（同一张断面图）；后面是白板
  if (!lecture) for (const [m, l, open] of [[place(0, 0, z), x, true], [place(0, 0, -z, PI), x], [place(x, 0, 0, HALF), z], [place(-x, 0, 0, -HALF), z]]) { S.at(m, () => {
    const c = base + 1.19, p = [[.04, c], [.95, c], ...(low ? [] : [[1.16, c + .04], [1.35, c + .13]]), [1.5, c + .27]], last = p.length - 1, g = sheet((u, v) => { const [d, h] = p[near(v * last)]; return [(2 * u - 1) * (l + d), h + .05, d]; }, 1, last, [2 * l, 1.5], [0, -1, 1]); S.wall.put(g, C.lime, null, { wobble: 0 }); g.dispose();
    box(0, (open ? base + .3 + c + .06 : base + .9 + c + .06) / 2, 0, 2 * l, c + .06 - base - (open ? .3 : .9), .14, C.lime); box(0, base + 1.10, .93, 2 * (l + .93), .17, .18, wood); for (const d of low ? [.48] : [.34, .63]) box(0, c + .02, d, 2 * (l + d), .06, .06, wood);
    const n = near(2 * l / (low ? .8 : .36)), form = slab([...p.map(([d, h]) => [d, h - .04]), ...[...p].reverse().map(([d, h]) => [d, h + .05])], .075, 0); for (let i = 0; i <= n; i++) S.wood.put(form, wood, place(-l + 2 * l * i / n, 0, 0, -HALF)); form.dispose(); }); yield; }
  // ---- 折上天井：里圈升起，四边斜着过渡；讲堂是平的 ----
  const ceiling = base + .86, drop = lecture ? 0 : .72; box(0, ceiling + .1, 0, 2 * x, .18, 2 * z, pale, null, 'wood', 0);
  if (!lecture) for (const f of [-1, 1]) { box(0, ceiling - .34, f * (z - .6), 2 * x, .071, 1.38, pale, new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), f * .54)); box(f * (x - .6), ceiling - .34, 0, 1.38, .071, 2 * z - 2.4, pale, new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), -f * .54)); }
  const nx = low ? 15 : 24, nz = low ? 7 : 12; for (let i = -nx; i <= nx; i++) { const a = i * (x - 1.2) / nx; box(a, ceiling, 0, .067, .089, 2 * z - 2.4, wood); if (!lecture) for (const f of [-1, 1]) line([a, ceiling, f * (z - 1.2)], [a, ceiling - drop, f * z], .08, .086, wood); } yield;
  for (let j = -nz; j <= nz; j++) { const b = j * (z - 1.2) / nz; box(0, ceiling, b, 2 * x - 2.4, .09, .07, wood); if (!lecture) for (const f of [-1, 1]) line([f * (x - 1.2), ceiling, b], [f * x, ceiling - drop, b], .08, .081, wood); } yield;
  // ---- 屋面 ----
  const out = lecture ? 2.53 : 3.18, L = x + out, D = z + out, eave = B + .22, R = roofShape({ L, B: D, y: eave + .1, rise: (lecture ? 11.94 : 12.59) - eave, hip: lecture ? D * .32 : D - .01, lift: .44, corner: 5.5 });
  roof(S, R, { wall: out, inside: true, side: lecture, ends: false, ridge: 1.15 }); if (!lecture && !low) { // 地椽：在飞椽下面一层，短一截
    const e = .95, pose = (a, b) => { const d = b.clone().sub(a), l = d.length(); d.normalize(); const s = d.clone().cross(new T.Vector3(0, 1, 0)).normalize(); return new T.Matrix4().makeBasis(d.multiplyScalar(l), s.clone().cross(d).normalize(), s).setPosition(a); }, P = (a, b, v) => new T.Vector3(a, R.at(a, b) + v, b), w = out - .1;
    for (const f of [-1, 1]) { for (let i = -Math.floor((L - w) / .34); i <= (L - w) / .34; i++) S.mark('rafters', pose(P(i * .34, f * (D - w), -.27), P(i * .34, f * (D - e), -.25))); for (let i = -Math.floor((D - w) / .34); i <= (D - w) / .34; i++) S.mark('rafters', pose(P(f * (L - w), i * .34, -.27), P(f * (L - e), i * .34, -.25))); box(0, R.front(0, D - e) - .19, f * (D - e), 2 * (L - e), .1, .16, red); box(f * (L - e), R.side(L - e, 0) - .19, 0, .16, .1, 2 * (D - e), red); }
  } yield;
  const G = lecture ? L - D * .32 : L - D + .01, top = R.y + R.rise; for (const f of [-1, 1]) S.roof.put(slab([[-.5, 0], [.44, 0], [.5, .34], [.36, .5], [.52, .74], [.3, 1.02], [.24, 1.2], [.42, 1.42], [.16, 1.56], [-.16, 1.42], [-.4, 1.1], [-.5, .6]], .34, .03), K.ridge, place(f * (G - .32), top + .1, 0, f > 0 ? PI : 0, 0, 0, lecture ? .66 : .77)); // 鸱尾：1.2 米
  // ---- 坛、三个空着的座：褪了的旧木、旧金 ----
  const cz = lecture ? -2 : -2.48; box(0, y + .51, cz, 15, 1.02, 4.34, red); box(0, y + 1.076, cz, 15.6, .142, 4.6, wood, null, 'wood', .03); for (const h of [.09, .89]) box(0, y + h, cz, 15.37, .16, 4.52, 0x8f6440, null, 'wood', .02);
  for (const f of [-1, 1]) for (let i = -7; i <= 7; i++) { if (low && i % 2) continue; for (const s of [-1, 1]) box(i + s * .42, y + .5, cz + f * 2.19, .07, .66, .08, wood); S.wood.put(slab([[-.32, 0], [.32, 0], [.32, .16], [.24, .26], [.12, .27], [0, .36], [-.12, .27], [-.24, .26], [-.32, .16]], .03, 0), 0x5b3324, place(i, y + .28, cz + f * 2.18)); } yield; // 壸门
  for (const i of [-1, 0, 1]) {
    const a = i * 4.99, q = i ? 1.62 : 2.07, h = y + 1.147; S.wood.put(round([[1, 0], [1, .11], [.96, .14], [.70, .25], [.62, .33], [.64, .42], [.80, .54], [.87, .66], [.84, .73], [.79, .754], [0, .754]].map(([r, v]) => [r * q, v * q]), low ? 14 : 36), 0x86663f, place(a, h, cz), { wobble: .03 });
    const petal = new T.SphereGeometry(1, low ? 5 : 8, low ? 4 : 6), p = petal.attributes.position; for (let j = 0; j < p.count; j++) { const v = p.getZ(j); p.setX(j, p.getX(j) * (1 - .35 * Math.max(0, v) ** 2)); p.setY(j, p.getY(j) * .8 + .5 * Math.max(0, v) ** 2); } petal.computeVertexNormals(); // 瓣尖往上翘
    for (let j = 0; j < (low ? 12 : 18); j++) for (const f of [-1, 1]) { const t = (j + .23 * f) * PI / (low ? 6 : 9); S.wood.put(petal, f > 0 ? 0xa18152 : 0x7f6038, place(a + .736 * q * sin(t), h + (.428 + .105 * f) * q, cz + .736 * q * cos(t), t, -f * .52, 0, [.14 * q, .087 * q, .271 * q]), { shade: (_x, _y, v) => .72 + .3 * Math.max(0, v), wobble: .1 }); } petal.dispose(); yield;
  }
}

// 经藏、宝藏：三间见方，三角的横木平面朝内、尖角朝外，短边错半层，露出井字的搭接；高床，前面有木阶。库里空着
export function* stores(S) {
  const low = S.low; for (const o of KURA) { S.at(place(o.x, 0, o.z, -HALF), () => {
    const large = o.key === 'hozo', k = large ? 1.13 : 1, x = 3.52 * k, z = 3.04 * k, y = 1.86 * k, h = 3.46 * k, wood = large ? 0x8b6a4c : 0x7a5d45, c = large ? 0xa07b57 : 0x8c6b4e, box = (a, v, b, w, l, d, q, r = .014) => S.wood.put(bx(w, l, d, low || Math.min(w, l, d) < .1 ? 0 : r), q, place(a, v, b), { wobble: .1 });
    S.stone.put(bx(2 * x + 2, .2, 2 * z + 2, .03), C.stone, place(0, 0, 0)); for (let i = 0; i <= 3; i++) for (let j = 0; j <= 3; j++) pillar(S, (2 * i / 3 - 1) * x, (2 * j / 3 - 1) * z, .1, y - .4, .195 * k, wood, { seg: 12 });
    box(0, y - .158, 0, 2 * x + .91, .316, 2 * z + .91, wood, .02); for (let i = 0; i < 4; i++) { const u = 2 * i / 3 - 1; box(u * x, y - .39, 0, .25, .32, 2 * z + .87, wood); box(0, y - .35, u * z, 2 * x + .92, .26, .25, c); }
    const t = h / 14, tri = (l) => slab([[0, -t / 2], [.27, 0], [0, t / 2]], l, 0), forms = [tri(2 * z + .92), tri(x - .36), tri(2 * x + .92)], log = (g, a, b, j, ang) => S.wood.put(forms[g], j % 3 ? c : wood, place(a, y + (j + .5) * t, b, ang - HALF), { wobble: .13 }); // 尖角朝 ang 那边
    for (let i = 0; i < 14; i++) { for (const f of [-1, 1]) { log(0, f * x, 0, i + .5, f * HALF); if (i < 10) log(1, f * (x + 1.26) / 2, z, i, 0); } if (i >= 10) log(2, 0, z, i, 0); log(2, 0, -z, i, PI); } for (const g of forms) g.dispose();
    for (const f of [-1, 1]) { box(f * .904, y + h * .357, z, .204, h * .714, .53, wood); box(f * x, y + .066, 0, .41, .132, 2 * z + .6, wood); box(f * .83, y + 1.19, z - .5, .09, 2.38, .80, c); for (const u of [.23, 2.07]) box(f * .77, y + u, z - .48, .06, .13, .76, wood); S.wood.put(slab([[z + 2.62, .02], [z + 2.40, .02], [z + .30, y - .20], [z + .30, y], [z + .44, y]], .1, .01), wood, place(f * .80, 0, 0, -HALF)); }
    for (let j = 0; j < 9; j++) box(0, y * (j + 1) / 9 - .053, z + 2.49 - j * .245, 1.52, .08, .27, c); for (let j = -3; j <= 3; j++) { box(j * x / 3, y + h + .08, 0, .164, .202, 2 * z + 1.1, wood); box(0, y + h + .28, j * z / 3, 2 * x + 1.13, .22, .19, c); } box(0, y + .01, 0, 2 * x, .03, 2 * z, c);
    for (const f of [-1, 1]) { box(0, y + h + .204, z * f, 2 * x + .42, .43, .22, wood); box(x * f, y + h + .204, 0, .22, .43, 2 * z + .42, wood); } for (const f of [-1, 1]) { box(0, y + h + .84, f * z, 2 * x, .62, .1, c); box(f * x, y + h + .84, 0, .1, .62, 2 * z, c); } box(0, y + h + .443, 0, 2 * x + 1.27, .23, 2 * z + 1.25, wood);
    const L = x + 1.29, D = z + 1.24; roof(S, roofShape({ L, B: D, y: y + h + .72, rise: 2.24 * k, hip: D - .01, lift: .28, corner: 3 }), { wall: 1.3, side: false, ends: false, ridge: .85 });
  }); yield; }
}

// 东塔：五层方塔，逐层收分，刚立好，木色最新；相轮九圈，总高 25.54 米。不能进去
export function* pagoda(S) {
  const low = S.low, red = 0xb15031, wood = 0x82432a, bronze = 0x7a6740, E = [5.01, 8.42, 11.64, 14.7, 17.54], F = [.796, 5.41, 8.82, 12.04, 15.1], m = place(PAGODA.x, 0, PAGODA.z), box = (a, h, b, w, l, d, c, r = .014) => S[c === C.lime ? 'wall' : 'wood'].put(bx(w, l, d, low || Math.min(w, l, d) < .1 ? 0 : r), c, place(a, h, b));
  S.at(m, () => { plinth(S, -PAGODA.half, PAGODA.half, -PAGODA.half, PAGODA.half, PAGODA.y); flight(S, PAGODA.stairs, PAGODA.half, PAGODA.n, PAGODA.tread, PAGODA.y); }); yield;
  for (let i = 0; i < 5; i++) {
    const w = 3.15 - .328 * i, over = 1.93 - .119 * i, p = w + over, e = E[i], bottom = F[i], top = e - .99, H = top - bottom - .22, r = .167 - .013 * i, list = i < 2 ? 'pair' : 'lite';
    S.at(m, () => {
      box(0, (bottom + e) / 2, 0, 2 * w, e - bottom, 2 * w, C.lime); box(0, top, 0, 2 * w + .59, .31, 2 * w + .59, wood); box(0, e - .268, 0, 2 * w + 1.03, .26, 2 * w + 1.03, wood);
      for (let k = 0; k < 4; k++) S.at(place(0, 0, 0, k * HALF), () => {
        for (const j of [-1, -1 / 3, 1 / 3, 1]) { if (j !== 1) pillar(S, w * j, w, bottom, H + .3, r, red, { base: !i, seg: 12 }); S.mark(list, place(w * j, top + .13, w, 0, 0, 0, [.92 - .03 * i, 1, over / 1.65])); }
        S.mark(list, place(w, top + .13, w, PI / 4, 0, 0, [.8, 1, 1.2 * over / 1.65])); box(0, e - .13, w + over * .69, 2 * w + over * 1.38, .194, .19, wood); box(0, bottom + .19, w + .02, 2 * w, .27, .18, red);
        const d = 2 * w / 3 - 2 * r, a = w * .667, u = 2 * w / 3 - 2.2 * r, v = bottom + .46 * H + .33, t = .43 * H; box(0, bottom + .17 + H / 2, w + .03, d, H, .12, wood); for (const f of [-1, 1]) { box(f * d * .25, bottom + .2 + H / 2, w + .10, d * .48, H - .12, .05, 0x9b5233); if (!low) for (const q of [.2, .5, .8]) box(f * d * .25, bottom + .17 + H * q, w + .14, d * .46, .09, .05, wood); } // 关着的板门
        for (const f of [-1, 1]) { box(f * a, v, w + .03, u, t, .10, 0x4a2a20); for (const q of [-1, 1]) box(f * a, v + q * t / 2, w + .07, u + .1, .12, .16, red); const n = low ? 5 : 8; for (let j = 0; j < n; j++) S.wood.put(new T.BoxGeometry(.055, t, .055), red, place(f * a - u / 2 + u * (j + .5) / n, v, w + .11, PI / 4)); }
        if (i) { const q = w + .46, b = bottom + .42; box(0, b, w + .25, 2 * q, .10, .5, wood); for (const h of [.26, .54]) box(0, b + h, q - .06, 2 * q + .24, .07, .07, red, 0); for (let j = -3; j < 3; j++) box(j * q / 3, b + .30, q - .06, .08, .56, .08, red, 0); } // 平座的栏杆
      });
      roof(S, roofShape({ L: p, B: p, y: e + .06, rise: i === 4 ? 2.54 : 2.18 - .081 * i, lift: .34, corner: 3, ...(i === 4 ? { hip: p - .01 } : { depth: p - (w - .328) + .05 }) }), { wall: over, side: false, ends: false, ridge: .7 });
    }); yield;
  }
  const at = [[.63, 19.86], [.63, 20.19], [.34, 20.39], [.28, 20.84], [.14, 21]]; for (let j = 0; j < 9; j++) { const r = .527 - .028 * j, y = 21.09 + j * .33; at.push([.119, y], [r, y + .055], [r, y + .127], [.119, y + .171]); } at.push([.092, 24.0], [.092, 24.86], [.211, 25.12], [.19, 25.31], [0, 25.54]);
  S.iron.within(m, () => { S.iron.put(stack([[19.5, .72], [19.95, .72]]), bronze); S.iron.put(round(at, low ? 8 : 20), bronze); for (let k = 0; k < 4; k++) S.iron.put(slab([[.05, 24.06], [.30, 24.12], [.24, 24.3], [.36, 24.48], [.20, 24.66], [.05, 24.84]], .03, 0), bronze, place(0, 0, 0, k * HALF)); });
}
