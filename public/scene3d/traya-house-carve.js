// 静山寺 · 忉利天楼阁的几种件（#783）：宝相花、门钉、柱、斗栱、栏楯、拱窗、额枋、瓦顶、宝顶。南门（traya-gate-carve.js）和帝释宫（traya-palace-carve.js）用同一套，尺寸另给。只算数字，放在 worker 里也能跑。
// 每件都朝 +z、底边在 y = 0；q：0 粗（手机、远处）、1 中、2 近看。经文没有写楼阁的细部，样子都是设计：照这个景原来的楼（尖拱窗、莲柱、琉璃瓦、檐角起翘）。
import { Profile, TAU, circle, clamp, mix, rect } from './carve-kit.js';

const { sin, cos, PI, abs, sqrt } = Math;
// 料：金偏赤，凹处深；银冷白，凹处氧化发黑；琉璃、赤珠、砗磲、水精、青和场景同一套
export const GOLD = [.98, .58, .17], SILVER = [.74, .81, .89], LAPIS = 0x1c4f9c, DEEP = 0x123a78, RUBY = 0xb03a36, SHELL = 0xf4ebe0, ICE = 0xa8d8e4, TEAL = 0x1f8f86, ROSE = 0xe79aae, LAMP = 0xffd9a0, GEMS = [RUBY, LAPIS, ICE, TEAL, ROSE, SHELL];
export const cast = { c: GOLD, rep: .7 }, worn = { k: 'bright', c: GOLD, rep: .7 }, silver = { k: 'silver', c: SILVER, rep: .7 };
const kept = new Map(), once = (k, f) => { if (!kept.has(k)) kept.set(k, f()); return kept.get(k); }; // 同一种料只做一份
export const set = (c, map, turns) => once(`s${c}${map}${turns}`, () => ({ k: 'inlay', c, map, fit: true, turns })), chased = (map, turns) => once(`c${map}${turns}`, () => ({ c: GOLD, map, fit: true, turns })), plate = (map, rep, k = 'metal', c = k === 'metal' || k === 'bright' ? GOLD : SILVER) => once(`p${map}${rep}${k}${c}`, () => ({ k, c, map, rep })), leaf = (c) => once('l' + c, () => ({ k: 'inlay', c, map: 'petal' })), lattice = (rep) => plate('diaper', rep, 'lattice', LAMP), foil = (k) => once('f' + k, () => ({ k, c: k === 'metal' || k === 'bright' ? GOLD : SILVER, map: 'petal' })), gem = (c) => once('g' + c, () => ({ k: 'gem', c }));
const WIDE = { frieze: 2.5, scroll: 1, diaper: 1, petal: 1 }; // 一格花纹该有几个高那么宽

export const shift = (x, y, z, ry = 0, s = 1) => { const c = cos(ry) * s, d = sin(ry) * s; return { o: [x, y, z], x: [c, 0, -d], y: [0, s, 0], z: [d, 0, c] }; };
export const facing = (x, y, z, turn = 0) => ({ o: [x, y, z], x: [cos(turn), -sin(turn), 0], y: [sin(turn), cos(turn), 0], z: [0, 0, 1] }); // 贴在朝 +z 的面上，转过 turn
const OUT = { o: [0, 0, 0], x: [1, 0, 0], y: [0, 0, 1], z: [0, 1, 0] }; // 把线脚的「高」转成朝 +z
export const upright = (x, y, z) => ({ ...OUT, o: [x, y, z] });

// 不倒角的板：远处、檐底下用。ao = [下, 上]；带 fit 的花纹照这一面的高排
export function plank(m, x0, y0, z0, x1, y1, z1, ink, { skip = '', ao = [1, 1], face = null } = {}) {
  const P = (x, y, z, n, u, v, i) => m.v([x, y, z], n, u, v, i, ao[y > y0 ? 1 : 0]), side = (key, n, q, uv, i) => { if (skip.includes(key)) return; const a = q.map((p, k) => P(...p, n, ...uv(p, k), i)); m.tri(a[0], a[1], a[2]).tri(a[0], a[2], a[3]); };
  const f = face ?? ink, h = y1 - y0, span = (d) => (p) => (f.fit ? [p[d] / h / (WIDE[f.map] ?? 1), p[1] > y0 ? 1 : 0] : [p[d], p[1]]), flat = (p) => [p[0], p[2]];
  side('+z', [0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], span(0), f); side('-z', [0, 0, -1], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], span(0), f);
  side('+x', [1, 0, 0], [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], span(2), f); side('-x', [-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], span(2), f);
  side('+y', [0, 1, 0], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], flat, ink.fit ? cast : ink); side('-y', [0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], flat, ink.fit ? cast : ink); return m;
}
// 一片：朝 +z。f 给每个点的凹（默认平）
export const pane = (m, x0, y0, x1, y1, z, ink, { ao = [1, 1], wide = 1 } = {}) => m.sheet(1, 1, (u, v) => ({ p: [mix(x0, x1, u), mix(y0, y1, v), z], n: [0, 0, 1], uv: ink.fit ? [u * Math.max(1, Math.round((x1 - x0) / (y1 - y0) / (WIDE[ink.map] ?? 1) * wide)), v] : [mix(x0, x1, u), mix(y0, y1, v)], ao: ao[v] }), { ink });
// 四方的一圈线脚：半宽 w、半深 d，剖面的 r 从边上往外量
export const around = (m, w, d, y, f, opt) => m.at(shift(0, y, 0), () => m.sweep(f, rect(w, d), opt));

// 宝相花：一层层瓣，瓣中有筋、边上起棱、瓣尖翻起；当中一粒宝。r 半径，h 鼓出多高
export function bloom(m, r, { q = 2, n = 8, h = r * .28, outer = foil('metal'), inner = leaf(SHELL), heart = RUBY, mid = null, fold = 2 } = {}) { // fold：q 1 的外瓣横里几格，1 就没有中间那道筋（高处用）
  const ring = (R, k, ink, turn, lift, nu, nv) => { for (let i = 0; i < k; i++) m.at({ ...facing(0, 0, lift, (i + turn) / k * TAU) }, () => m.at({ o: [0, R * .16, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => m.petal({ w: R * PI / k * 1.02, L: R * .84, belly: h * .55, cup: -.18, curl: h * .18, ink, nu, nv, ao: .3, even: nv < 3 ? .5 : .8 }))); };
  if (q > 1) { ring(r, n, outer, 0, 0, 2, 4); if (mid) ring(r * .8, n, mid, .5, h * .22, 2, 3); ring(r * .58, n, inner, mid ? 0 : .5, h * .42, 2, 3); } else if (q) { ring(r, n, outer, 0, 0, fold, 2); if (inner) ring(r * .6, 6, inner, mid ? 0 : .5, h * .35, 1, 2); if (mid) ring(r * .82, n, mid, .5, h * .16, 1, 2); } else ring(r, 6, outer, 0, 0, 1, 2);
  if (!heart) return m; m.at({ o: [0, 0, h * (q ? .5 : .2)], x: [1, 0, 0], y: [0, 0, 1], z: [0, 1, 0] }, () => (q > 1 ? m.gem({ rx: r * .17, h: h * .75, c: heart, n: 10, dome: 3, gold: worn }) : m.sweep(new Profile(r * .22, 0, gem(heart)).to(0, h * .6), circle(5)))); return m;
}
// 门钉：八瓣的莲座、一道颈、磨亮的圆头
export function nail(m, r, q = 2) {
  m.at(upright(0, 0, 0), () => { const P = new Profile(r * 1.45, 0, foil('metal')); if (q > 1) P.to(r * .98, r * .22, cast).to(r, r * .5, worn).to(r * .74, r * .88).to(r * .36, r * 1.06).to(0, r * 1.1); else if (q) P.to(r * .95, r * .3, cast).to(r * .7, r * .85, worn).to(0, r * 1.08); else P.to(0, r * .9, worn); m.sweep(P, circle([5, 8, 9][q])); });
  if (q > 1) for (let i = 0; i < 6; i++) m.at(facing(0, 0, 0, i / 6 * TAU), () => m.at({ o: [0, r * 1.1, .001], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => m.petal({ w: r * .6, L: r * .85, belly: r * .24, cup: 0, ink: foil('metal'), nu: 2, nv: 2, ao: .35 }))); return m;
}

// 拱的一圈路：直边半宽 a，圆的半径 R、心在 cy；从左脚走到右脚，朝里是剖面 r 小的一边。配 upright 用：剖面的「高」朝 +z
export function archWay(a, y0, cy, R, n, back = false) {
  const t0 = -Math.acos(clamp(a / R, -1, 1)), out = [], put = (x, y, d, s) => out.push({ b: [x, 0, y], d: [d[0], 0, d[1]], n: [d[0], 0, d[1]], s }); let s = 0, last = null; const go = (x, y, d) => { if (last) s += Math.hypot(x - last[0], y - last[1]); last = [x, y]; put(x, y, d, s); };
  go(-a, y0, [-1, 0]); go(-a, cy + R * sin(t0), [-1, 0]); for (let i = 1; i < n; i++) { const t = PI - t0 - (PI - 2 * t0) * i / n; go(cos(t) * R, cy + sin(t) * R, [cos(t), sin(t)]); } go(a, cy + R * sin(t0), [1, 0]); go(a, y0, [1, 0]); return back ? [out.reverse()] : [out];
}
export const along = (way, t) => { const w = way[0], L = w.at(-1).s * t; let i = 1; while (i < w.length - 1 && w[i].s < L) i++; const p = w[i - 1], q = w[i], k = (L - p.s) / (q.s - p.s || 1); return { x: mix(p.b[0], q.b[0], k), y: mix(p.b[2], q.b[2], k), dx: mix(p.d[0], q.d[0], k), dy: mix(p.d[2], q.d[2], k) }; };
// 拱里面那一片：半宽 a，从 y0 到拱
export const archFill = (m, a, y0, cy, R, z, ink, { n = 8, ao = .8, rep = 1 } = {}) => m.sheet(n, 1, (u, v) => { const x = (u * 2 - 1) * a, top = cy + sqrt(Math.max(0, R * R - x * x)), y = mix(y0, top, v); return { p: [x, y, z], n: [0, 0, 1], uv: [x * rep, y * rep], ao: ao * (abs(u * 2 - 1) > .99 || v > .99 ? .55 : 1) }; }, { ink });
// 拱窗、拱龛：宽 w、高 h，一圈线脚（out：凸出多少），里面一片 fill
export function window(m, w, h, { q = 2, fill, out = .12, sill = true, rim = null, rep = 1.2 } = {}) {
  const a = w / 2, R = a * 1.03, cy = h - R, n = [6, 8, 14][q], b = w * .11, P = new Profile(.001, .01, cast); if (q) P.to(.001, out * .7).to(b * .35, out * .95, worn).to(b * .5, out * .55, rim ?? cast).to(b * 1.05, out * .6).to(b * 1.2, out, worn).to(b * 1.6, out * .7, cast).to(b * 1.7, 0); else P.to(b * 1.5, out, worn);
  m.at(upright(0, 0, 0), () => m.sweep(P, archWay(a, 0, cy, R, n))); archFill(m, a, 0, cy, R, .015, fill, { n: q ? 8 : 4, rep }); if (sill && q) plank(m, -a - b * 2, -b * 1.1, 0, a + b * 2, 0, out * 1.5, cast, { skip: '-z' }); return m;
}

// 柱：覆莲柱础、束腰、柱身缠枝、仰莲柱头。r 柱身半径，h 高
// foot：下面三成另用一种（宝蓝柱上半是整片的蓝，只有下段錾花）；cap：柱头柱础的瓣用什么
export function pillar(m, h, r, { q = 2, body = plate('scroll', .8, 'inlay', LAPIS), foot = body, cap = null, n = [4, 6, 10][q] } = {}) {
  const lotus = cap ?? set(SHELL, 'frieze', 2);
  const P = new Profile(q ? r * 1.75 : r * 1.3, 0, cast); if (q > 1) P.to(r * 1.75, r * .3).to(r * 1.6, r * .42, worn).to(r * 1.5, r * .5, lotus).bow(-r * .42, r * .62, r * .1, 2, lotus).to(r * 1.14, r * 1.24, worn).to(r, r * 1.4, cast); else P.to(r, q ? r * 1.2 : r * .5, q ? foil('metal') : cast);
  if (q > 1) P.to(r * .97, h * .3, foot).to(r * 1.12, h * .3 + r * .12, worn).to(r * 1.12, h * .3 + r * .4).to(r * .96, h * .3 + r * .52); P.to(r * .88, h - r * 2.4, body); if (q) P.to(r * 1.06, h - r * 2.3, worn).to(r * 1.0, h - r * 2.05); if (q > 1) P.bow(r * .5, r * 1.2, -r * .1, 2, lotus); P.to(r * 1.55, h - r * .7, q && !cap ? leaf(SHELL) : foil('metal')); if (q) P.to(r * 1.55, h, worn);
  return m.sweep(P, circle(n));
}

// 斗栱：栌斗、两层横栱、一层出跳，斗是宝色的。w 一朵多宽，h 多高，d 出跳多远。越往上越暗（檐底）
export function bracket(m, w, h, d, { q = 2, dou = TEAL } = {}) {
  const u = h / 5, k = w / 2, D = gem(dou), B = (x, y, z, s, ao) => plank(m, x - s, y, z - s, x + s, y + u * .9, z + s, D, { skip: '-z+y', ao: [ao, ao * .8] });
  if (!q) return plank(m, -k * .5, 0, -d * .2, k * .5, h, d * .4, cast, { skip: '-z+y', ao: [.6, .3] });
  B(0, 0, 0, k * .24, .8); plank(m, -k * .62, u, -k * .12, k * .62, u * 1.9, k * .12, cast, { skip: '-z', ao: [.8, .6] }); plank(m, -k * .13, u, 0, k * .13, u * 1.9, d * .55, worn, { ao: [.9, .7] }); // 栌斗、横栱、华栱
  for (const x of [-1, 1]) B(x * k * .5, u * 1.9, 0, k * .15, .65); B(0, u * 1.9, d * .45, k * .17, .75);
  plank(m, -k * .95, u * 2.8, -k * .1, k * .95, u * 3.6, k * .1, cast, { skip: '-z', ao: [.6, .42] }); plank(m, -k * .7, u * 2.8, d * .36, k * .7, u * 3.6, d * .54, worn, { ao: [.75, .5] }); plank(m, -k * .12, u * 2.8, 0, k * .12, u * 3.6, d, worn, { ao: [.8, .5] });
  if (q > 1) for (const x of [-1, 0, 1]) { B(x * k * .56, u * 3.6, d * .45, k * .14, .5); } return B(0, u * 3.6, d * .9, k * .15, .55);
}
// 一段栏楯：金栏银桄，从 x0 到 x1；望柱顶一粒宝
// pierced：镂空的金栏，栏板深底錾花、圆的轮花一朵朵立出来（帝释宫照原来那座），不然是金银相间
export function rail(m, x0, x1, h, step, { q = 2, last = true, bud = ICE, pierced = false } = {}) {
  if (pierced) return grille(m, x0, x1, h, step, { q, last, bud });
  const L = x1 - x0, n = Math.max(1, Math.round(L / step)), t = h * .055, bar = (y0, y1, ink, w = t) => plank(m, x0, y0, -w, x1, y1, w, ink, { skip: '-x+x' });
  bar(h * .84, h * .94, worn, t * 1.3); if (q) bar(h * .56, h * .62, silver); bar(h * .05, h * .13, cast);
  if (!q) plank(m, x0, h * .13, -t * .35, x1, h * .84, t * .35, plate('scroll', 1 / (h * .71), 'parcel'), { skip: '-x+x-y+y' });
  for (let i = 0; i <= n - (last ? 0 : 1); i++) { const x = mix(x0, x1, i / n); m.at(shift(x, 0, 0), () => { plank(m, -t * 1.6, 0, -t * 1.6, t * 1.6, h * 1.04, t * 1.6, cast, { skip: '-y' }); if (q) m.sweep(new Profile(t * 1.2, h * 1.04, worn).to(t * 2, h * 1.12, gem(bud)).to(0, h * 1.3), circle(q ? 6 : 4)); }); if (i === n || !q) continue;
    const w = L / n, k = q > 1 ? 4 : 2; plank(m, x + t * 1.6, h * .13, -t * .35, x + w - t * 1.6, h * .5, t * .35, plate('scroll', 1 / (h * .4), 'parcel'), { skip: '-x+x-y+y' }); for (let j = 1; j < k; j++) plank(m, x + w * j / k - t * .5, h * .5, -t * .5, x + w * j / k + t * .5, h * .84, t * .5, silver, { skip: '-y+y' }); }
  return m;
}

const NET = { c: [.42, .22, .06], rep: .7 }; // 旧金的窗棂；镂空的地方看进去是暗的
function grille(m, x0, x1, h, step, { q, last, bud }) {
  const L = x1 - x0, n = Math.max(1, Math.round(L / step)), t = h * .055, bar = (y0, y1, ink, w = t) => plank(m, x0, y0, -w, x1, y1, w, ink, { skip: '-x+x' }); bar(h * .84, h * .95, worn, t * 1.4); bar(h * .05, h * .16, cast, t * 1.2);
  plank(m, x0, h * .16, -t * .3, x1, h * .84, t * .3, plate('scroll', 1 / (h * .68), 'inlay', 0x4a3018), { skip: '-x+x-y+y', ao: [.75, .75] });
  for (let i = 0; i <= n - (last ? 0 : 1); i++) { const x = mix(x0, x1, i / n); m.at(shift(x, 0, 0), () => { plank(m, -t * 1.45, 0, -t * 1.45, t * 1.45, h * 1.06, t * 1.45, cast, { skip: '-y' }); if (q) m.sweep(new Profile(t * 1.3, h * 1.06, worn).to(t * 2, h * 1.12, gem(bud)).to(0, h * 1.3), circle(6)); }); if (i === n || !q) continue;
    const w = L / n, R = h * .315, k = Math.max(1, Math.round((w - t * 3.4) / (R * 2.3))), g = (w - t * 3.4) / k; // 轮花：一圈环、当中一朵小花，两个之间夹一粒珠
    for (let j = 0; j < k; j++) m.at(upright(x + t * 1.7 + (j + .5) * g, h * .5, t * .3), () => { m.sweep(new Profile(R, 0, worn).to(R * .88, t * .8).to(R * .72, 0), circle(q > 1 ? 8 : 6)); m.sweep(new Profile(R * .5, 0, foil('bright')).to(R * .2, t * .9, worn).to(0, t * 1.4), circle(q > 1 ? 5 : 4)); }); }
  return m;
}
// 嵌在额枋上、台口上的宝：一道金圈一颗宝，一粒大一粒小
export function studs(m, x0, x1, y, z, r, step, { n = 8, inks = [RUBY, SHELL], flat = 1 } = {}) { // flat：压扁几成（贴在不能再往外的边上）
  const k = Math.max(1, Math.round((x1 - x0) / step)); for (let i = 0; i < k; i++) { const big = !(i & 1), s = r * (big ? 1 : .62); m.at({ o: [mix(x0, x1, (i + .5) / k), y, z], x: [1, 0, 0], y: [0, 0, flat], z: [0, 1, 0] }, () => { const G = gem(inks[(big ? i >> 1 : i) % inks.length]), P = new Profile(s * 1.34, 0, n > 5 ? cast : worn); if (n > 8) P.to(s * 1.2, s * .28, worn).to(s * 1.0, s * .28).to(s * .94, s * .14, G).to(s * .6, s * .42); else if (n > 6) P.to(s * 1.05, s * .28, worn).to(s * .94, s * .14, G); else P.to(s * 1.02, s * .24, worn).to(s * 1.0, s * .22, G); m.sweep(P.to(0, s * .52), circle(big ? n : Math.max(6, n - 2))); }); } return m;
}
// 窗棂：金条一横一竖立在透光的窗前。a 半宽，h 高
export function mullions(m, w, h, { cols = 3, rows = 5, z = .04, t = w * .016 } = {}) {
  const a = w / 2, R = a * 1.03, cy = h - R; for (let i = 1; i <= cols; i++) { const x = -a + i / (cols + 1) * w; plank(m, x - t, 0, 0, x + t, cy + sqrt(Math.max(0, R * R - x * x)), z + t, NET, { skip: '-z-y+y' }); }
  for (let j = 1; j <= rows; j++) { const y = j / (rows + 1) * h, e = y > cy ? sqrt(Math.max(0, R * R - (y - cy) ** 2)) : a; plank(m, -e, y - t, 0, e, y + t, z, NET, { skip: '-z-x+x' }); } return m;
}

// 瓦顶的面：side 0 正面 1 右 2 背 3 左；u −1…1 沿着檐，w 0 檐口…1 顶
export const slope = ({ ex, ez, tx, tz, y0, y1, lift, bow = 1.45, flare = 0 }) => (side, u, w, up = 0, push = 0) => {
  const c = u ** 4 * (1 - w) ** 2, g = 1 + flare * c, hx = mix(ex, tx, w) * g + push, hz = mix(ez, tz, w) * g + push, y = y0 + (y1 - y0) * w ** bow + lift * c + up; return side === 0 ? [u * hx, y, hz] : side === 1 ? [hx, y, -u * hz] : side === 2 ? [-u * hx, y, -hz] : [-hx, y, u * hz];
};
// 瓦顶：筒瓦、瓦当、滴水，檐底一根根飞椽，角脊起翘，角上挂铃。thick 檐口多厚，roll 一垄多宽；sides：哪几面用细的，别的用 rest
export function roof(m, o, { q = 2, tile, under = RUBY, thick = .4, roll = .45, inner = .3, bell = true, sides = [0, 1, 2, 3], horn = ICE, tiles = roll, tip = 1, chime = Math.max(.35, thick * .8), rest = Math.min(q, 1), band = set(RUBY, 'frieze'), drip = worn, soffit = plate('diaper', .5, 'inlay', under) } = {}) { // band 檐口一圈，drip 滴水，soffit 檐底
  const at = slope(o), run = Math.hypot(o.ex - o.tx, o.y1 - o.y0), sun = m.sun, rep = 1 / (tiles * 4); // tiles：瓦的花纹一垄多宽；chime：铃多大
  for (let s = 0; s < 4; s++) {
    const f = sides.includes(s) ? q : rest, w = s % 2 ? o.ez : o.ex, t = s % 2 ? o.tz : o.tx, nu = [w < 8 ? 4 : 6, 8, 12][f], nv = [w < 8 ? 2 : 3, 4, 6][f], half = (v) => mix(w, t, v);
    m.sheet(nu, nv, (a, v) => { const u = a * 2 - 1; return { p: at(s, u, v), uv: [u * half(v) * rep, v * run * rep * .8], ao: mix(1, .8, v), tint: mix(1.02, .9, v) }; }, { ink: tile, flip: true });
    const eave = (y0, y1, ink, push = 0, ao = [1, 1]) => { const k = Math.max(1, Math.round(w * 2 / thick / 2.5)); m.sheet(nu, 1, (a, v) => { const u = a * 2 - 1; return { p: at(s, u, 0, v ? y1 : y0, push), uv: ink.fit ? [a * k, v] : [u * w, v * thick], ao: ao[v] }; }, { ink, flip: true }); }; eave(-thick, 0, band); 
    if (f) { // 瓦当一粒粒、滴水一片片
      const n = Math.round(w * 2 / roll); m.sheet(n * 2, 1, (a, v) => { const u = a * 2 - 1, k = Math.round(a * n * 2) & 1; return { p: at(s, u, 0, v ? .05 : k ? -.02 : -Math.min(roll * .5, .3, thick), .035), uv: [a * n * 2, v], ao: v ? 1 : .8 }; }, { ink: drip, flip: true }); }
    m.sun = sun * .15; const y = o.y0 - thick, ix = o.tx0 ?? o.tx, iz = o.tz0 ?? o.tz, deep = s % 2 ? ix : iz, wide = s % 2 ? iz : ix, edge = s % 2 ? o.ex : o.ez, IN = (u) => { const p = [u * wide, y + inner, deep]; return s === 0 ? p : s === 1 ? [p[2], p[1], -p[0]] : s === 2 ? [-p[0], p[1], -p[2]] : [-p[2], p[1], p[0]]; };
    m.sheet(nu, 1, (a, v) => { const u = a * 2 - 1; return { p: v ? IN(u) : at(s, u, 0, -thick), uv: [u * w * .5, v * (edge - deep) * .5], ao: v ? .22 : .8 }; }, { ink: soffit });
    if (f) { const n = Math.round(w * 2 / roll / (f > 1 ? 1.6 : 3.2)), e = Math.min(roll, .5, thick * .9) * .2; for (let i = 0; i < n; i++) { const u = (i + .5) / n * 2 - 1, A = at(s, u, 0, -thick - .01, -.06), B = IN(u), dir = [[1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, 0, 1]][s], id = []; for (const [p, k] of [[A, .85], [B, .2]]) for (const [a, h] of [[-e, 0], [-e, -e * 2], [e, -e * 2], [e, 0]]) id.push([p[0] + dir[0] * a, p[1] + h, p[2] + dir[2] * a, k]); // 飞椽：露出来的是两侧和底
      for (const [a, b, nrm] of [[0, 1, dir.map((v) => -v)], [1, 2, [0, -1, 0]], [2, 3, dir]]) { const q4 = [id[a], id[b], id[b + 4], id[a + 4]].map(([x, h, z, k], j) => m.v([x, h, z], nrm, j > 1 ? 1 : 0, j % 3 ? 1 : 0, i & 1 ? cast : gem(TEAL), k)); m.tri(q4[0], q4[1], q4[2]).tri(q4[0], q4[2], q4[3]); }
      const c = id.slice(0, 4).map(([x, h, z]) => m.v([x, h, z], [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][s], 0, 0, worn, .95)); m.tri(c[0], c[1], c[2]).tri(c[0], c[2], c[3]); } }
    m.sun = sun;
    // 角脊：从顶走到檐角，头上翘起一粒宝；角下一口铃
    const k = [3, 4, 7][f], r = thick * .42, pts = Array.from({ length: k + 1 }, (_, i) => at(s, 1, 1 - i / k, r * .4)), end = pts.at(-1), d = Math.hypot(end[0], end[2]); m.tube(pts, pts.map((_, i) => r * (i === k ? .8 : 1)), cast, [3, 4, 7][f]);
    m.at({ o: [end[0], end[1], end[2]], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, () => { m.at(shift(0, 0, 0, 0, tip), () => !f ? m.sweep(new Profile(r * 1.3, 0, worn).to(0, r * 3.6), circle(4)) : m.sweep(new Profile(r * 1.2, -r, cast).to(r * 1.3, r * .4, worn).to(r * .6, r * .9).to(r * 1.15, r * 1.9, gem(horn)).to(r * .9, r * 2.6).to(0, r * 4), circle(f ? 6 : 4))); if (bell && f) { m.sun = sun * .3; m.at(shift(-end[0] / d * chime * .7, -thick - .1, -end[2] / d * chime * .7), () => m.sweep(new Profile(chime * .5, -chime * 1.5, cast).to(chime * .36, -chime * 1.05, silver).to(chime * .28, -chime * .5).to(0, -chime * .3), circle(f > 1 ? 8 : 5)).sweep(new Profile(chime * .1, -chime * 1.75, worn).to(chime * .1, 0), circle(3))); m.sun = sun; } });
  }
  return m;
}
// 宝珠：莲座上一颗尖头的宝，外面一圈焰（设计）
export function jewel(m, h, c = ICE, q = 2) { const r = h * .3, n = [5, 6, 12][q], P = new Profile(r * .8, 0, cast); if (q) P.to(r * .85, h * .05, worn).to(r * .5, h * .12, cast).to(r * .95, h * .26, foil('bright')).to(r * .62, h * .24, cast); return m.sweep(P.to(r * .95, h * .42, gem(c)).to(r, h * .52).to(r * .72, h * .7).to(r * .3, h * .86).to(0, h), circle(n)); }
// 刹：覆莲、宝瓶、相轮、火珠。照 traya-mould.js 的 finial 那条轮廓
export function finial(m, s, c = ICE, q = 2) {
  const P = new Profile(.86 * s, 0, cast).to(.95 * s, .28 * s, foil('metal')); if (q) P.to(.62 * s, .42 * s, foil('metal')).to(.4 * s, .55 * s, worn).to(.6 * s, .8 * s, set(SHELL, 'frieze', 3)).to(.72 * s, 1.1 * s).to(.3 * s, 1.4 * s, cast); else P.to(.4 * s, .55 * s).to(.72 * s, 1.05 * s, gem(SHELL)).to(.3 * s, 1.4 * s, cast);
  if (q > 1) P.to(.42 * s, 1.52 * s, worn).to(.2 * s, 1.68 * s, cast).to(.34 * s, 1.8 * s, worn).to(.16 * s, 1.95 * s, cast).to(.26 * s, 2.05 * s, worn); return m.sweep(P.to(.12 * s, 2.2 * s, cast).to(.3 * s, 2.5 * s, gem(c)).to(.2 * s, 2.8 * s).to(0, 3.4 * s, worn), circle([6, 6, 14][q]));
}

// 一层楼（wins：粗的那几面只开几扇大窗；lip：台比柱往外多少；hat：斗栱多高，从楣到檐底；glaze：近看的窗多细；wall：墙的料；light：窗里透出来的光；heads：挑出来的一排红绿斗头；sets、arms：近看的一间几朵斗栱、多细，sets 0 就粗的那几面不摆；edge：栏楯在柱外多少）：台、栏楯、柱、门窗、额枋、斗栱。hw、hd 半宽半深；core 内殿收进多少；bays 正面、侧面几间；posts 粗的那几面立几根柱；face(side)：那一面用多细；door：当心间开门
// rich：照原来那座的浓淡（帝释宫，只从正面换上，所以背面 hid 只留墙）：窗有立体的金棂、门是深色嵌金钉、额枋是整片的蓝嵌宝、柱身的蓝和红留得多、栏楯是镂空的金
export function storey(m, { hw, hd = hw, h, bays = [5, 3], posts = bays, core = .8, q = 2, faces = [q, q, q, q], body = SHELL, post = LAPIS, slab = .5, railing = 1.1, door = false, beam = LAPIS, r = Math.min(.42, h * .045), out = .9, hat = h * .1375, step = 2.4, lip = r * 1.6, wins = 0, glaze = 1, wall = plate('grain', .5, 'stone', body), light = LAMP, sets = 2, arms = 2, heads = false, rich = false, edge = lip - r * .1 }) {
  const cap = h * .13, top = h - cap, high = top - slab, br = h * .11, open = rich ? .7 : .56, tall = rich ? .9 : .84; around(m, hw + lip, hd + lip, 0, new Profile(0, 0, set(SHELL, 'frieze')).to(0, slab * .72).to(Math.min(.1, lip * .3), slab * .74, worn).to(Math.min(.1, lip * .3), slab, cast).to(-r * 3, slab, cast));
  for (let s = 0; s < 4; s++) { const f = faces[s], hid = rich && s === 2, W = s % 2 ? hd : hw, D = s % 2 ? hw : hd, n = bays[s % 2], w = W * 2 / n, z = D - r * 1.6, back = D * core; m.at(shift(0, 0, 0, s * PI / 2), () => {
    const sun = m.sun; m.sun = sun * .55;
    const wide = !f && wins ? W * 2 / wins : w; for (let i = 0; i < Math.round(W * 2 / wide); i++) { const x = -W + (i + .5) * wide, mid = door && s === 0 && i === (n - 1) / 2; pane(m, x - wide / 2, slab, x + wide / 2, top, back, wall, { ao: [.8, .35] });
      if (!hid) m.at(shift(x, slab, back), () => { if (mid) { pane(m, -w * .42, 0, w * .42, high * .86, .04, rich ? plate('grain', .5, 'stone', 0x16322f) : plate('scroll', 1 / (w * .42), 'parcel')); if (rich) { const H = high * .86, d = w * .42 / 2; for (const e of [-1, 1]) for (let a = 0; a < 2; a++) for (let b = 0, c = Math.round(H / d / .85); b < c; b++) if (Math.abs((b + .5) / c - .5) * H > w * .3) m.at(facing(e * (a + .5) * d, (b + .5) / c * H, .05), () => m.at(upright(0, 0, 0), () => m.sweep(new Profile(d * .19, 0, worn).to(d * .14, d * .07, cast).to(0, d * .18, worn), circle(7)))); m.at(facing(0, H / 2, .06), () => bloom(m, w * .27, { q: 2, h: .14, inner: leaf(SHELL), heart: RUBY })); } for (const e of [-1, 0, 1]) plank(m, e * w * .42 - .06, 0, 0, e * w * .42 + .06, high * .86, .12, worn, { skip: '-z-y' }); plank(m, -w * .46, high * .86, 0, w * .46, high * .92, .16, cast, { skip: '-z' }); } else window(m, Math.min(wide * open, high * .8), high * tall, { q: f > 1 ? glaze : 0, fill: light === LAMP ? rich ? plate('net', (f ? 4 : 3) / Math.min(wide * open, high * .8), 'lattice', LAMP) : lattice(1.3 / Math.min(wide * open, high * .8)) : plate('scroll', 1 / Math.min(wide * open, high * .8), 'inlay', light), out: .1, rep: 1 }); if (rich && !mid) { const W2 = Math.min(wide * open, high * .8), H2 = high * tall; if (f > 1 && post === LAPIS) mullions(m, W2, H2, { rows: Math.round(H2 / W2 * 2.6) }); } }); }
    m.sun = sun; for (let i = 0, k = hid ? 0 : f ? n : posts[s % 2]; i < k; i++) if (!(rich && (s === 1 && !i || s === 3 && i === k - 1))) /* 转角那根正面已经立了 */ m.at(shift(-W + r * 1.6 + (W - r * 1.6) * 2 * i / k, slab, z), () => pillar(m, high, r, rich ? { q: f, n: [4, 6, post === LAPIS ? 10 : 9][f], body: post === LAPIS ? plate('grain', .5, 'gem', post) : plate(f ? 'lozenge' : 'grain', 1 / (r * 6.283), f ? 'inlay' : 'gem', post), foot: plate('lozenge', 1 / (r * 6.283), 'inlay', post), cap: foil('metal') } : { q: f, body: plate(f ? 'scroll' : 'grain', 1 / (r * 6.283 * .9), f ? 'inlay' : 'gem', post) }));
    m.sun = sun * .5; plank(m, -W, top, z - r, W, top + cap * .8, z + r, worn, { skip: '-z', ao: [.95, rich ? .85 : .6], face: rich ? plate('grain', .5, 'gem', beam) : set(beam, 'scroll') }); if (rich && !hid && (f || light === LAMP && sets)) { const b = cap * .8; plank(m, -W - .02, top, z + r, W + .02, top + b * .14, z + r * 1.25, worn, { skip: '-z-x+x' }); studs(m, -W, W, top + b * .5, z + r, b * .25, b * (f > 1 ? 1.25 : 2.5), { n: f > 1 ? 8 : 6, inks: [RUBY, SHELL, LAPIS, SHELL] }); } if (f) plank(m, -W - .05, top + cap * .72, z - r, W + .05, top + cap * .8, z + r * 1.4, worn, { skip: '-z', ao: [.8, .5] });
    pane(m, -W + r, top + cap * .8, W - r, top + cap * .8 + hat, z - r * .8, set(body, 'scroll'), { ao: [.55, .25] }); // 栱眼壁
    if ((f || sets && !(rich && door)) && !hid) { const k = f > 1 ? n * sets : f ? n : Math.min(n, 3); for (let i = 0; i < k; i++) m.at(shift(-W + (i + .5) / k * W * 2, top + cap * .8, z), () => bracket(m, Math.min(W * 2 / k * .92, br * 3), hat, out, { q: Math.min(f, arms), dou: i & 1 ? TEAL : RUBY })); }
    if (f && heads) { const k = n * 2, a = Math.min(h * .055, W * .8 / k), y = top + cap * .8 + hat * .12; for (let i = 0; i < k; i++) { const x = -W + (i + .5) / k * W * 2; plank(m, x - a * .5, y, z, x + a * .5, y + a * .8, D + out * .3, worn, { skip: '-z+y', ao: [.9, .7] }); plank(m, x - a, y - a * .1, D + out * .3, x + a, y + a * .9, D + out * .3 + a * 1.7, gem(i & 1 ? TEAL : RUBY), { skip: '-z', ao: [1, .85] }); } } // 斗头：红绿相间，远远就看得见
    m.sun = sun; if (railing) m.at(shift(0, slab, D + edge), () => rail(m, -W - edge, W + edge, railing, rich ? 11.7 : step, { q: rich ? 0 : f, last: false, bud: post === LAPIS ? ICE : ROSE, pierced: rich }));
  }); } return m;
}
