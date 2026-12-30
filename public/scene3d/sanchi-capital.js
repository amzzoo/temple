// 静山寺 · 桑奇塔门的圆雕（#771）：柱头是象（北门、东门）、狮（南门、三号塔的门）、矮人（西门），四只背靠背；梁头下的树神女；阿育王柱顶的四狮和八只雁。
// 形体是 Codex 作的样件，搬自 experiments/733-sculpture 的 elephant、lion、ashoka、bearer、yakshi、carving，提交 1b3135cb09da0328293203f581fc88d183dd6ed1（树神女是修订版 09fc963fa48d5d55d83dd324e051afad8ffa175d）。
// 静山寺改：断面、圆球加密磨圆；整件一种石色；眼、嘴加凹下去的暗影；鬃毛的波纹直接做在面上；塔门的四只转 45 度朝着四角，让出柱子两边给树神女；
// 树神女的枝和承板往里收，正好托在梁头底下；凹处和承板压暗，远看的一份也压。
import * as T from '../vendor/three.module.min.js';
import { Batch, place, shadeIn } from './foguang-kit.js';
import { uvIn } from './sanchi-relief.js';

const PI = Math.PI, RED = 0xb8714c, PALE = 0xc58f66, blank = uvIn('plain', .5, .5);
export const FAR = 0, PHONE = 1, FINE = 2;

// 一只的工具：断面 [高度, 横半径, 前后半径, 前移, 侧移]；o 椭球，b 两点之间的圆棍，e 凹下去的眼、嘴
function carving(level) {
  const parts = [], fine = level === FINE, add = (g, shade = null) => parts.push([g, shade]);
  function rings(rows, n = 8) {
    rows = rows.map(([y, w, d = w, z = 0, x = 0]) => [y, w, d, z, x]); const N = fine ? Math.max(10, Math.round(n * 1.55)) : n;
    if (fine) { const at = (i) => rows[Math.max(0, Math.min(rows.length - 1, i))], out = [], K = 2; for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < K; k++) { const t = k / K, [a, p, q, c] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push(p.map((v, j) => { const s = .5 * (2 * v + (q[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * q[j] - c[j]) * t * t + (3 * v - a[j] - 3 * q[j] + c[j]) * t * t * t); return j === 1 || j === 2 ? Math.max(.004, s) : s; })); } out.push(rows[rows.length - 1]); rows = out; }
    const p = [], ix = []; for (const [i, [y, w, d, z, x]] of rows.entries()) for (let j = 0; j < N; j++) { const a = (j + .5) * PI * 2 / N; p.push(x + w * Math.sin(a), y, z + d * Math.cos(a)); if (i) { const q = i * N + j, r = i * N + (j + 1) % N; ix.push(q - N, r - N, q, q, r - N, r); } }
    if (fine) for (const e of [0, rows.length - 1]) { const [y, w, d, z, x] = rows[e], c = p.length / 3, up = e ? 1 : -1; p.push(x, y + up * Math.min(w, d) * .35 * Math.sign(rows[rows.length - 1][0] - rows[0][0] || 1), z); for (let j = 0; j < N; j++) { const q = e * N + j, r = e * N + (j + 1) % N; ix.push(...(e ? [q, r, c] : [r, q, c])); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); if (rows[rows.length - 1][0] < rows[0][0]) for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals(); add(g);
  }
  const o = (x, y, z, w, h, d, n = 6, v = 3) => add(new T.SphereGeometry(1, fine ? Math.max(9, Math.round(n * 1.6)) : n, fine ? Math.max(6, Math.round(v * 1.8)) : v).scale(w, h, d).translate(x, y, z));
  function b(p, q, r, t = r, n = 5) {
    const way = new T.Vector3(...q).sub(new T.Vector3(...p)), l = way.length(), N = fine ? Math.max(7, n + 2) : n, turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), way.normalize());
    const g = fine ? new T.LatheGeometry([[r * .05, -r * .5], [r * .75, -r * .32], [r, 0], [t, l], [t * .75, l + t * .32], [t * .05, l + t * .5]].map(([x, y]) => new T.Vector2(x, y)), N) : new T.CylinderGeometry(t, r, l, N, 1, true).translate(0, l / 2, 0);
    add(g.applyQuaternion(turn).translate(...p));
  }
  const mesh = (p, ix) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); add(g); }; // 任意的面，两面都要看见的自己给两次
  // 眼窝：扁的一片，边上深、中间浅，看着是凹进去的；远看的不做
  const e = (x, y, z, w, h, d, deep = .5, ry = 0) => { if (level === FAR) return; add(new T.SphereGeometry(1, fine ? 11 : 7, fine ? 7 : 5).scale(w, h, d).rotateY(ry).translate(x, y, z), (X, Y, Z) => { const q = Math.min(1, Math.hypot(((X - x) * Math.cos(ry) - (Z - z) * Math.sin(ry)) / w, (Y - y) / h)); return deep + (1 - deep) * .75 * (1 - q) ** 1.4; }); };
  return { parts, rings, o, b, e, mesh, fine };
}

// 坐狮：bottom、top 是脚底和头顶的高（塔门的上下有方承板，石柱的脚下是圆承盘、头上空着）
function lion(level, bottom, top) {
  const { parts, rings, o, b, e, mesh, fine } = carving(level), k = (top - bottom) / 1.048, h = (y) => bottom + k * (y - .182), body = (x, y, z, w, v, d, n, m) => o(x, h(y), z, w, v * k, d, n, m), shape = (rows, n) => rings(rows.map(([y, ...p]) => [h(y), ...p]), n);
  if (level === FAR) { shape([[.182, .21, .209, .226], [.43, .16, .208, .254], [.846, .245, .28, .326], [1.16, .224, .235, .401], [1.23, .10, .09, .357]], 6); for (const f of [-1, 1]) b([f * .128, h(.182), .462], [f * .105, h(.72), .386], .059, .074, 4); b([0, h(1), .471], [0, h(.937), .662], .115, .066, 4); return parts; }
  shape([[.182, .203, .209, .223], [.382, .193, .221, .21], [.63, .171, .195, .25], [.91, .199, .18, .307]], 8);
  { // 鬃毛：贴着颈的一张面，一道道波纹顺着往下、往旁边偏
    const p = [], ix = [], waves = fine ? 14 : 10, N = waves * (fine ? 5 : 2), rows = fine ? 11 : 5, deep = .0125;
    for (let j = 0; j <= rows; j++) { const t = j / rows, r = .147 + .136 * Math.sin(t * PI * .94), fade = Math.min(1, t * 5 + .25) * Math.min(1, (1 - t) * 6 + .15); for (let i = 0; i < N; i++) { const a = i * 2 * PI / N, w = Math.cos(waves * (a + .16 * Math.sin(5.2 * t + .4))), d = r + .004 + deep * fade * (fine ? 1 - 2 * Math.abs(w) ** 1.6 : i % 2 ? -1 : 1); p.push(d * Math.sin(a), h(.558 + .651 * t), .31 + .043 * t + d * .88 * Math.cos(a)); if (j) { const q = j * N + i, c = j * N + (i + 1) % N; ix.push(q - N, c - N, q, q, c - N, c); } } }
    const c = p.length / 3; p.push(0, h(1.222), .353); for (let i = 0; i < N; i++) ix.push(c, rows * N + i, rows * N + (i + 1) % N); mesh(p, ix);
  }
  shape([[.835, .122, .132, .449], [.961, .204, .194, .45], [1.08, .21, .201, .45], [1.181, .15, .135, .436], [1.225, .02, .02, .42]], 9);
  for (const f of [-1, 1]) {
    body(.148 * f, .343, .216, .109, .151, .19, 7, 4); shape([[.21, .065, .065, .46, .136 * f], [.47, .056, .059, .416, .134 * f], [.754, .079, .09, .367, .13 * f]], 7); body(.136 * f, .235, .493, .093, .053, .109, 7, 3); if (fine) for (const q of [-1, 0, 1]) body(.136 * f + q * .052, .226, .568, .030, .036, .036, 4); // 腿、爪
    body(.171 * f, 1.138, .42, .062, .059, .046, 6, 3); e(.171 * f, h(1.138), .457, .034, .034, .012, .55, f * .3); body(.054 * f, .937, .606, .081, .056, .077, 7, 4);
    e(f * .083, h(1.034), .630, .047, .022, .012, .42, f * .46); const q = [], ix = []; // 眼窝；上眼睑两端收尖，压着眼
    for (let i = 0; i <= 6; i++) { const t = i / 6, x = f * (.024 + .118 * t), z = .640 - Math.max(0, Math.abs(x) - .078) * .94, a = Math.sin(t * PI), n = i * 3; q.push(x, h(1.044 + .024 * a), z - .012, x, h(1.040 + .006 * a), z + .017 * a, x, h(1.034), z - .012); if (i) for (const m of [0, 1]) ix.push(...(f > 0 ? [n - 3 + m, n - 2 + m, n + m, n + m, n - 2 + m, n + 1 + m] : [n - 3 + m, n + m, n - 2 + m, n + m, n + 1 + m, n - 2 + m])); } mesh(q, ix);
  }
  b([0, h(1.055), .632], [0, h(1.0), .652], .034, .04); body(0, .983, .634, .064, .038, .052, 6); e(0, h(.908), .672, .078, .012, .022, .42); body(0, .879, .603, .112, .044, .073, 7); return parts; // 鼻梁、鼻、嘴、下巴
}
const BEAST = {
  elephant(level) {
    const { parts, rings, o, b, e } = carving(level);
    if (level === FAR) { rings([[.18, .19, .19, .3], [.55, .29, .32, .29], [.82, .255, .34, .34], [.98, .13, .15, .25], [1.24, .084, .096, .25]], 6); b([0, .76, .617], [0, .34, .72], .085, .042, 4); for (const f of [-1, 1]) b([.15 * f, .18, .46], [.15 * f, .56, .46], .073, .085, 4); return parts; }
    o(0, .641, .21, .254, .278, .36, 8, 4); o(0, .753, .482, .224, .224, .216, 9, 4);
    for (const f of [-1, 1]) {
      for (const z of [.156, .45]) { const x = f * (z > .3 ? .141 : .098); rings([[.189, .083, .085, z, x], [.24, .081, .081, z, x], [.4, .063, .067, z - .013, x], [.576, .092, .101, z, x]], 6); }
      rings([[.551, .014, .02, .494, .197 * f], [.665, .089, .046, .482, .229 * f], [.841, .108, .062, .443, .212 * f], [.91, .026, .03, .462, .185 * f]], 7); // 耳
      e(f * .131, .772, .668, .036, .024, .010, .5, f * .62); // 眼
      b([f * .105, .658, .622], [f * .118, .577, .758], .039, .021, 6); b([f * .118, .577, .758], [f * .127, .591, .84], .022, .003, 6); // 牙
      b([f * .086, .825, .219], [f * .178, .826, .293], .055, .046); b([f * .178, .826, .293], [f * .217, .68, .244], .046, .031); b([f * .068, 1.037, .24], [f * .134, .947, .371], .026, .024); b([f * .134, .947, .371], [f * .07, .949, .483], .024, .019); b([f * .177, .828, .591], [f * .038, .876, .688], .024, .017); // 骑者的腿、手，额带
    }
    rings([[.379, .018, .02, .806], [.329, .05, .044, .77], [.349, .056, .059, .697], [.469, .052, .051, .663], [.655, .081, .076, .644], [.801, .071, .055, .638]], 8); o(0, .876, .684, .045, .053, .025); // 鼻、额饰
    rings([[.823, .116, .105, .21], [.983, .081, .082, .229], [1.063, .103, .072, .247], [1.095, .042, .04, .25]], 7); o(0, 1.151, .261, .078, .092, .084, 7, 4); o(0, 1.206, .25, .091, .043, .091); for (const f of [-1, 1]) e(.032 * f, 1.156, .336, .019, .012, .008, .5, f * .4); return parts;
  },
  lion: (level) => lion(level, .182, 1.23), ashoka: (level) => lion(level, .27, 1.37),
  dwarf(level) {
    const { parts, rings, o, b, e } = carving(level);
    if (level === FAR) { rings([[.18, .215, .161, .291], [.634, .284, .241, .347], [.86, .168, .175, .321], [1.158, .14, .15, .334]], 6); for (const f of [-1, 1]) { b([f * .117, .78, .31], [f * .26, .951, .321], .094, .064, 4); b([f * .26, .951, .321], [f * .213, 1.235, .347], .067, .09, 4); } return parts; }
    rings([[.38, .17, .145, .296], [.49, .226, .194, .354], [.614, .253, .237, .366], [.73, .208, .191, .342], [.85, .199, .152, .321], [.925, .095, .095, .325]], 10); e(0, .61, .600, .021, .019, .012); // 肚、脐
    rings([[.38, .21, .147, .334], [.434, .236, .197, .344], [.494, .21, .19, .336]], 9); o(0, .471, .532, .046, .04, .025); // 腰带
    o(0, 1.006, .352, .146, .163, .146, 9, 5); o(0, 1.105, .338, .161, .082, .162, 9); o(0, 1.166, .317, .112, .066, .116, 7); o(0, .996, .494, .036, .04, .03, 5);
    for (const f of [-1, 1]) {
      b([f * .061, .444, .329], [f * .207, .388, .432], .108, .095, 6); b([f * .207, .388, .432], [f * .164, .224, .368], .091, .062, 6); o(f * .174, .231, .43, .088, .045, .113); // 蹲着的腿、脚
      const elbow = [f * .293, .925, .429]; o(...elbow, .080, .084, .080, 6); o(f * .207, .388, .425, .100, .098, .104, 6); b([f * .13, .804, .31], elbow, .103, .077, 7); b(elbow, [f * .226, 1.175, .35], .083, .047, 7); o(f * .223, 1.191, .353, .085, .046, .111); o(f * .236, 1.122, .364, .065, .025, .069); // 举着的手
      o(f * .139, .992, .358, .037, .064, .039); e(f * .059, 1.031, .483, .034, .016, .016, .38); b([f * .015, 1.056, .494], [f * .098, 1.070, .444], .013, .012, 4); b([f * .128, .85, .436], [0, .744, .543], .014, .018, 4); // 耳、眼、眉、项圈
    }
    e(0, .945, .482, .052, .011, .02, .4); return parts;
  },
};
const put = (b, [g, shade], m, color) => { const n = g.attributes.position.count, u = new Float32Array(n * 2); for (let i = 0; i < n; i++) u.set(blank, i * 2); g.setAttribute('uv', new T.BufferAttribute(u, 2)); b.put(g, color, m, { keepUv: true, wobble: 0, shade }); };
function beasts(b, kind, level, m, color = RED) { const parts = BEAST[kind](level); b.within(m, () => { for (let i = 0; i < 4; i++) for (const q of parts) put(b, q, place(0, 0, 0, i * PI / 2), color); }); for (const [g] of parts) g.dispose(); }

// 一整个柱头：底面中心是原点，底 0.69 米见方，高 1.37 米；柱头自己带着上下两块承板，塔门那边不再另做
export function capital(kind, level) {
  const b = new Batch(), n = level === FAR ? 1 : level === PHONE ? 5 : 12, slab = (y0, y1, w0, w1 = w0) => { // 上下两面分成小格，影子才压得上去
    const g = new T.BoxGeometry(2, y1 - y0, 2, n, 1, n), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const w = (p.getY(i) < 0 ? w0 : w1) / 2; p.setXYZ(i, p.getX(i) * w, p.getY(i) + (y0 + y1) / 2, p.getZ(i) * w); } if (w0 !== w1) g.computeVertexNormals(); put(b, [g], null, PALE); g.dispose();
  };
  slab(0, .092, .69); if (level === FAR) { slab(.092, .19, 1.14); slab(1.23, 1.37, 1.19); } else { slab(.088, .115, .94, .96); slab(.115, .172, 1.12); slab(.172, .199, 1.17); slab(1.212, 1.244, 1.1); slab(1.244, 1.325, 1.17); slab(1.325, 1.37, 1.21); }
  beasts(b, kind, level, place(0, 0, 0, PI / 4)); return shadeIn(b.build(), .05, .72);
}
// 阿育王柱的柱头：圆承盘，边上八只雁朝同一个方向走，上面四狮；底面中心是原点，高 1.37 米
export function ashoka(level, color) {
  const b = new Batch(), { parts, rings, o, b: bar, mesh, fine } = carving(level), all = (ps, m) => { for (const q of ps) put(b, q, m, color); }, line = [[0, .345], [.035, .45], [.061, .615], [.079, .635], [.093, .61], [.235, .61], [.246, .637], [.27, .637], [.27, .33], [.27, .01]], seg = fine ? 48 : 24; // 盘的边是硬的，一段段分开做
  for (let i = 1; i < line.length; i++) { const [y, r] = line[i - 1], [Y, R] = line[i], p = [], ix = []; for (let k = 0; k <= seg; k++) { const a = k / seg * PI * 2, c = Math.sin(a), d = Math.cos(a); p.push(r * c, y, r * d, R * c, Y, R * d); if (k) { const q = k * 2; ix.push(q - 2, q, q - 1, q, q + 1, q - 1); } } mesh(p, ix); }
  all(parts.splice(0), null);
  if (level !== FAR) { o(-.022, .157, .609, .106, .039, .023, 7, 4); bar([.045, .159, .609], [.079, .211, .608], .017, .013, 5); o(.091, .21, .604, .03, .017, .017, 5); bar([.105, .209, .606], [.143, .201, .595], .012, .002, 4); for (const s of [0, 1]) o(-.07 - s * .045, .160 + s * .012, .612 - s * .008, .055, .020 - s * .004, .018, 5); const goose = parts.splice(0); for (let i = 0; i < 8; i++) all(goose, place(0, 0, 0, i * PI / 4)); }
  beasts(b, 'ashoka', level, new T.Matrix4(), color); return shadeIn(b.build(), .05, .72);
}

// 梁头下的树神女：原点在柱子外侧的面上、柱顶那么高，+x 朝外，朝 +z 站；另一头左右镜像
const reach = (x) => (x < .32 ? x : .32 + (x - .32) * .6); // 枝和承板往里收：梁头的卷轴占着外面
export function yakshi(level) {
  const { parts, rings, o, b: bar, mesh, fine } = carving(level), far = level === FAR, n = far ? 4 : 7, box = (x, y, z, w, h, d) => parts.push([new T.BoxGeometry(w, h, d).translate(x, y, z), null]), T1 = ([x, y, z]) => [reach(x), y * .925, z], limb = (p, q, r, t) => bar(T1(p), T1(q), r, t, n), her = -.085, H = (x, y, z) => [x + her, y, z];
  const sweep = (points, radii, steps, sides) => { // 顺着曲线搬移断面，关节没有折口
    const c = new T.CatmullRomCurve3(points.map((q) => new T.Vector3(...q))), g = new T.TubeGeometry(c, steps, 1, sides, false), N = g.attributes.normal, p = [], ix = [];
    for (let i = 0; i <= steps; i++) { const t = i / steps, at = c.getPointAt(t), u = c.getUtoTmapping(t) * (radii.length - 1), k = Math.min(Math.floor(u), radii.length - 2), r = T.MathUtils.lerp(radii[k], radii[k + 1], u - k); for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j; p.push(at.x + N.getX(a) * r, at.y + N.getY(a) * r, at.z + N.getZ(a) * r); } }
    for (const v of g.index.array) ix.push(Math.floor(v / (sides + 1)) * sides + v % (sides + 1) % sides); mesh(p, ix); g.dispose(); };
  box(0, .041, 0, .26, .082, .34); box(reach(1.11), 1.235, 0, .42, .07, .34);
  const trunk = [[0, .101, 0], [.205, .249, -.038], [.291, .56, -.09], [.317, .903, -.104], [.556, 1.177, -.071], [.994, 1.293, -.036]]; if (far) for (let i = 0; i < 5; i++) limb(trunk[i], trunk[i + 1], .112 - .012 * i, .101 - .012 * i); else sweep(trunk.map(T1), [.114, .104, .093, .08, .068, .057], fine ? 26 : 13, fine ? 14 : 8), o(...trunk[0], .112, .112, .112, fine ? 10 : 6, 4); limb([.23, .354, -.056], [.46, .318, .047], .10, .06);
  limb([.347, .93, -.103], [.12, 1.203, -.03], .05, .026); limb([.51, 1.14, -.077], [.84, 1.092, -.08], .055, .027); limb([.769, 1.231, -.05], [1.139, 1.241, -.063], .042, .028); limb([.81, 1.253, -.04], [.978, 1.23, .054], .036, .029);
  const dress = [[.323, .02, .02, .054, .411], [.327, .138, .112, .054, .411], [.478, .088, .076, .062, .501], [.687, .118, .088, .05, .62], [.782, .076, .066, .04, .608], [.941, .137, .079, .048, .557], [.986, .05, .046, .052, .56]].map(([y, w, d, z, x]) => [y, w, d, z, x + her]); rings(dress, far ? 6 : 12);
  const high = [H(.645, .912, .041), H(.79, 1.02, .063), [reach(.95), 1.17, .03]], low = [H(.449, .919, .04), H(.376, .769, .083), H(.535, .693, .15)]; for (const [p, q, c] of [high, low]) if (far) { bar(p, q, .046, .036, n); bar(q, c, .036, .024, n); } else sweep([p, q, c], [.051, .038, .024], fine ? 12 : 6, fine ? 10 : 7);
  o(...H(.566, 1.051, .081), .076, .093, .077, far ? 5 : 11, far ? 3 : 6); bar(H(.562, .96, .055), H(.566, 1.02, .07), .036, .034, n); if (far) { for (const [x, y] of [[.195, 1.10], [.5, 1.12], [.8, 1.07]]) o(reach(x), y, -.052, .17, .09, .109, 5); return parts; }
  for (const [p, q, c] of [high, low]) { o(...p, .054, .055, .056); o(...c, .034, .043, .034); for (const t of [.72, .81]) o(...q.map((v, i) => v + (c[i] - v) * t), .031, .031, .031, 5); } // 肩、手、镯
  for (let j = -2; j <= 2; j++) sweep(dress.slice(1, 5).map(([y, w, d, z, x]) => [x + j * w * .31, y, z + (d + .001) * Math.sqrt(1 - (j * .31) ** 2)]), [.009, .008, .007, .005], fine ? 14 : 6, fine ? 6 : 4); // 长衣的褶
  for (const y of [.345, .369, .765]) { const up = y > .7, x = (up ? .61 : .416 + (y - .345) * .7) + her; rings([[y, up ? .09 : .143, up ? .078 : .118, .052, x], [y + .008, up ? .094 : .147, up ? .082 : .122, .052, x], [y + .016, up ? .089 : .140, up ? .077 : .116, .052, x + .003]], 12); }
  for (let j = 0; j < 3; j++) bar(H(.444 + j * .015, .932, .111), H(.685, .772 + j * .015, .124), .014, .014, 6); // 披帛
  o(...H(.53, 1.101, .057), .086, .067, .084, 9, 4); o(...H(.477, 1.112, .028), .063, .057, .063, 7); o(...H(.574, 1.117, .085), .079, .025, .078, 8); o(...H(.567, 1.053, .156), .011, .019, .012, 5); const e = carving(level); // 发、额带、鼻
  for (const f of [-1, 1]) { e.e(.566 + her + f * .030, 1.070, .150, .019, .009, .007, .45, f * .4); o(...H(.566 + f * .078, 1.022, .089), .013, .031, .013, 5); bar(H(.566 + f * .057, .962, .108), H(.565, .891, .14), .009, .009, 4); } e.e(.567 + her, 1.018, .152, .019, .006, .007, .5); parts.push(...e.parts); // 眼、耳饰、项圈、嘴
  for (const [i, x0] of [.133, .394, .679, 1.02].entries()) { const x = reach(x0), y = [1.115, 1.125, 1.135, 1.14][i]; if (i >= 2) bar([x, y, -.066], [x + .06, 1.165, -.061], .02, .034, 5); // 芒果叶和果
    for (let j = 0; j < 7; j++) { const a = (j - 3) * .5, dir = [Math.sin(a), -Math.cos(a), .22 * Math.sin(i * 2 + j * 2.3)], at = [x + dir[0] * .075, y + dir[1] * .075, -.066 + dir[2] * .075], g = new T.SphereGeometry(1, fine ? 8 : 5, fine ? 5 : 3).scale(.024, .082, .011).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...dir).normalize())).translate(...at); parts.push([g, null]); }
    o(x + .043, y - .105, .001, .034, .055, .036, 7, 4); }
  for (const f of [-1, 1]) o(.4 + her + .065 * f, .321, .119, .041, .028, .075); return parts; // 脚
}
export function bracket(level) { const b = new Batch(); for (const q of yakshi(level)) put(b, q, null, RED); return shadeIn(b.build(), .04, .72); }
// 做好的一件照样接进一批里（法线跟着转）
export function stamp(b, g, m) { b.within(m, () => { const M = b.stack[b.stack.length - 1], flip = M.determinant() < 0, N = new T.Matrix3().getNormalMatrix(M), v = new T.Vector3(), { position: p, normal: n, uv, color: c } = g.attributes; for (let k = 0; k < p.count; k++) { const i = flip ? k - k % 3 + [0, 2, 1][k % 3] : k; v.fromBufferAttribute(p, i).applyMatrix4(M); b.p.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); b.n.push(v.x, v.y, v.z); b.u.push(uv.getX(i), uv.getY(i)); b.c.push(c.getX(i), c.getY(i), c.getZ(i)); } }); }
