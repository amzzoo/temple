// 静山寺 · 须弥山的形体（#674、#710）：读模型档、地面（阶、平台、两旁的花园台、莲池、金沙岸）、每一件构件放在哪里、海外的七金山。
// 尺寸、位置、高度只从 shared/sumeru.js 读。
import * as T from '../vendor/three.module.min.js';
import { STAGES, PALACES, POOLS, BANNERS, GUARDS, PALACE, elevation } from '../shared/sumeru.js';

export const S = Object.fromEntries(STAGES.map((s) => [s.key, s]));
export const ROWS = 7, INNER = 3, ROW = 3, PANEL = 6; // 三级阶道七重，四天王天到山顶三重；每重三米宽；一段墙、栏六米长
export const SEA = -.35;
// 甲、乙两宝照长阿含经卷十八：金墙银门、银墙金门、水精琉璃、琉璃水精、赤珠马瑙、马瑙赤珠、车磲众宝
export const GOLD = 0, SILVER = 1, CRYSTAL = 2, LAPIS = 3, RUBY = 4, AGATE = 5, SHELL = 6, MANY = 7;
export const PAIRS = [[GOLD, SILVER], [SILVER, GOLD], [CRYSTAL, LAPIS], [LAPIS, CRYSTAL], [RUBY, AGATE], [AGATE, RUBY], [SHELL, MANY]];
// 四面的颜色：北金、东银、西水精、南琉璃；四座王宫跟着各自的方向（宫的颜色是设计）
export const FACE = { north: PAIRS[0], east: PAIRS[1], west: PAIRS[2], south: PAIRS[3] };
const GARDEN = ['lower', 'rest1', 'middle', 'rest2', 'upper'];
export const RISER = .16; // 每一级踏步多高

// 人物的位置：每级阶道下端两旁的莲座（守护神）、四座宫殿正中的莲座（天王）。y 是座面高度。
// 四天王身长半由旬（长阿含经卷二十），这一层天人 5.2 米（docs/sutra/scale.md）；立像连脚下的鬼 5.98 米。
// 守护神：「此三皆是四大天王所部天眾」（俱舍论卷十一），同一层天，经论没有另外写身量；画面矮一点 4.6 米，分得出主从，是设计
// 吉祥天：「北方薜室羅末拏天王城名有財，去城不遠，有園名曰妙華福光，中有勝殿……我常住彼」（金光明最胜王经卷八，T16n0665）。
// 站在北宫旁边的莲池里、靠路的一角，在毗沙门的左手边，是设计；自己也是 5.2 米，连莲座、冠 5.88 米，座脚没在水里
export const TALL = { guard: 4.6, king: 5.98, sri: 5.88 };
export const SRI = { x: 31, z: -283, clear: 2.3 }; // clear：这么近不种莲花
const FIGURE = { lower: 'garudapada', middle: 'maladhara', upper: 'sadamatta', east: 'dhrtarastra', south: 'virudhaka', west: 'virupaksha', north: 'vaisravana' };
export const SEAT = { guard: 1.5, king: PALACE.floor + 1.5, sri: -.05 }; // 座面比地面高多少，和模型一致（测试会查）
export const SPOTS = [
  ...Object.entries(GUARDS).flatMap(([k, g]) => [-1, 1].map((side) => ({ role: 'guard', key: k, figure: FIGURE[k], height: TALL.guard, name: S[k].guard, x: side * g.x, z: g.z, y: S[k].y0 + SEAT.guard, angle: -side * .35 }))),
  ...Object.entries(PALACES).map(([k, p]) => ({ role: 'king', key: k, figure: FIGURE[k], height: TALL.king, name: p.king, x: p.x, z: p.z, y: S.kings.y0 + SEAT.king, angle: p.face })),
  { role: 'sri', key: 'sri', figure: 'kisshoten', height: TALL.sri, name: '大吉祥天女', x: SRI.x, z: SRI.z, y: S.kings.y0 + SEAT.sri, angle: -.62 },
];

// ---------- 读模型：scripts/sumeru.py 的 write 写出来的 ----------
const linear = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= .04045 ? i / 255 / 12.92 : ((i / 255 + .055) / 1.055) ** 2.4));
export function unpackTight(buffer) {
  const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), b = new Uint8Array(buffer), out = new Map();
  let at = 4 + n;
  for (const [name, unit, nv, ni] of head) {
    const P = new Float32Array(nv * 3), N = new Int8Array(nv * 3), C = new Float32Array(nv * 3), tag = new Uint8Array(nv);
    for (let k = 0; k < 3; k++, at += nv * 3) for (let i = 0, v = 0; i < nv; i++) { const z = b[at + i] | b[at + nv + i] << 8 | b[at + 2 * nv + i] << 16; v += z & 1 ? -(z + 1) / 2 : z / 2; P[i * 3 + k] = v * unit; }
    const raw = []; for (let k = 0; k < 5; k++, at += nv) { const a = new Uint8Array(nv); for (let i = 0, v = 0; i < nv; i++) a[i] = v = v + b[at + i] & 255; raw.push(a); }
    tag.set(b.subarray(at, at + nv)); at += nv;
    for (let i = 0; i < nv; i++) {
      let x = (raw[0][i] << 24 >> 24) / 127, z = (raw[1][i] << 24 >> 24) / 127; const y = 1 - Math.abs(x) - Math.abs(z);
      if (y < 0) [x, z] = [(1 - Math.abs(z)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (z < 0 ? -1 : 1)];
      const l = 127 / Math.hypot(x, y, z); N[i * 3] = x * l; N[i * 3 + 1] = y * l; N[i * 3 + 2] = z * l;
      const plain = tag[i] === 42; // 扇叶：后两格是叶上的位置，不是颜色
      C[i * 3] = linear[raw[2][i]]; for (const k of [1, 2]) C[i * 3 + k] = plain ? raw[2 + k][i] / 255 : linear[raw[2 + k][i]];
    }
    const g = new T.BufferGeometry(), index = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni);
    for (let i = 0, top = 0; i < ni; i++) { const v = top - (b[at + i] | b[at + ni + i] << 8 | b[at + 2 * ni + i] << 16); index[i] = v; if (v === top) top++; }
    at += ni * 3;
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3, true)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('surface', new T.BufferAttribute(tag, 1));
    if (ni) g.setIndex(new T.BufferAttribute(index, 1));
    g.computeBoundingBox(); g.computeBoundingSphere(); out.set(name, g);
  }
  if (at !== buffer.byteLength) throw new Error('Invalid mesh length');
  return out;
}

// ---------- 两旁七重花园：一重比一重高，像看台，站在阶道上七重都看得到（设计）。两头收低，接得上海岸和广场 ----------
const ease = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
export function lift(k, z) {
  if (z > S.crest.z0) return .12 + k * (.45 + .95 * ease(0, -16, z) - 1.15 * ease(-176, -206, z));
  return .12 + k * (.25 + .5 * ease(-306, -318, z));
}
const rowsOf = (key) => (GARDEN.includes(key) ? ROWS : key === 'crest' || key === 'gate' ? INNER : 0);
// 一段阶道、平台分成几格，每格六米左右；栏墙和地面的台用同一套分法
const cells = (s) => { const n = Math.max(1, Math.round((s.z0 - s.z1) / PANEL)); return Array.from({ length: n + 1 }, (_, i) => s.z0 + (s.z1 - s.z0) * i / n); };
const ramp = (s, z) => s.y0 + (s.y1 - s.y0) * (s.z0 - z) / (s.z0 - s.z1);

export const shoreSand = (x, z) => {
  const out = Math.hypot(Math.max(0, Math.abs(x) - S.shore.half - 4), Math.max(0, z - S.shore.z0 - 1));
  return Math.max(-6, -.0032 * out ** 2 + (out ? .12 * Math.sin(x * .31 + z * .2) * Math.min(1, out / 8) : 0));
};

// 三片又大又平、不透的台面：站在上面往下看，被台面挡住的那些不用画（sumeru-field.js）。和 groundGeometry 里画的一样大，往里收半米
export const DECKS = [[66, S.kings.z0, S.kings.z1, S.kings.y0], [S.clouds.half + 2.4, S.clouds.z0, S.clouds.z1, S.clouds.y0], [S.summit.half + 5, S.summit.z0, S.summit.z1 - 16, S.summit.y0]].map(([half, z0, z1, y]) => ({ half: half - .5, z0: z0 - .5, z1: z1 + .5, y }));

export const LANDINGS = [{ x0: -12, x1: 12, z0: 0, z1: 8, y: .03 }, { x0: -4, x1: 4, z0: 8, z1: 28, y: .03 }]; // 海边的阶道口：沙上铺一片莲花宝地，一条宝道迎出来（设计）
export function groundGeometry() {
  const pos = [], nor = [], col = [], tag = [], pair = [], idx = [];
  const quad = (pts, surface, a = 0, b = 0, shade = [1, 1, 1, 1]) => {
    const i = pos.length / 3, [p, q, , r] = pts, u = q.map((v, k) => v - p[k]), w = r.map((v, k) => v - p[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
    const s = n[1] < -1e-6 ? -1 : 1; // 平的一律朝上
    pts.forEach((v, k) => { pos.push(...v); nor.push(n[0] / l * s, n[1] / l * s, n[2] / l * s); const c = Math.max(0, shade[k]); col.push(c, c, c); tag.push(surface); pair.push(a, b); });
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  const flat = (x0, x1, z0, z1, y0, y1, surface, a, b, shade) => quad([[x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]], surface, a, b, shade);
  const plinth = (pts, gem, [f0, f1]) => { const n = pair.length; quad(pts, 35, gem, 0, [.72, .72, 1, 1]); pair[n + 1] = f0; pair[n + 3] = f1; }; // 台基的立面：第二个数是离顶多远
  // 盒子：六面少底面，给池边、台座用
  const block = (x0, x1, y0, y1, z0, z1, gem, dark = .42) => {
    flat(x0, x1, z1, z0, y1, y1, 20 + gem);
    for (const [a, b] of [[[x0, z1], [x1, z1]], [[x1, z0], [x0, z0]], [[x1, z1], [x1, z0]], [[x0, z0], [x0, z1]]]) quad([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], 20 + gem, 0, 0, [dark, dark, 1, 1]);
  };
  for (const s of STAGES) {
    const rows = rowsOf(s.key);
    if (s.stair) {
      const n = Math.round((s.y1 - s.y0) / RISER), d = (s.z0 - s.z1) / n, r = (s.y1 - s.y0) / n;
      for (let i = 0; i < n; i++) { // 踏面的中点正好在 elevation 的斜线上，人不悬空也不陷进去
        const z = s.z0 - d * i, y = s.y0 + r * (i + .5), low = i ? y - r : s.y0;
        quad([[-s.half, low, z], [s.half, low, z], [s.half, y - .03, z], [-s.half, y - .03, z]], 31, s.half, 1, [.6, .6, 1, 1]);
        quad([[-s.half, y - .024, z + .015], [s.half, y - .024, z + .015], [s.half, y, z + .015], [-s.half, y, z + .015]], 20 + GOLD);
        quad([[-s.half, y, z + .015], [s.half, y, z + .015], [s.half, y, z - d], [-s.half, y, z - d]], 31, s.half, 0, [1, 1, .72, .72]);
      }
      quad([[-s.half, s.y1 - r / 2, s.z1], [s.half, s.y1 - r / 2, s.z1], [s.half, s.y1, s.z1], [-s.half, s.y1, s.z1]], 31, s.half, 1);
    } else if (s.key === 'kings') {
      flat(-66, 66, s.z0, s.z1, s.y0, s.y1, 32, 0, 0);
      const e = S.crest.half + INNER * ROW; for (const k of [-1, 1]) flat(k < 0 ? -66 : e, k < 0 ? -e : 66, s.z1, s.z1 - 7, s.y0, s.y0, 33, 3, 0); // 北边山壁前面
    }
    else if (s.key === 'summit') flat(-s.half - 5, s.half + 5, s.z0, s.z1 - 16, s.y0, s.y1, 32, 1, 0);
    else if (s.key === 'clouds') flat(-s.half - 2.4, s.half + 2.4, s.z0, s.z1, s.y0, s.y1, 32, 1, 0);
    else if (s.key !== 'shore') flat(-s.half, s.half, s.z0, s.z1, s.y0, s.y1, 32, 2, 0);
    else for (const { x0, x1, z0, z1, y } of LANDINGS) {
      const side = (a, b) => quad([[a[0], -.3, a[1]], [b[0], -.3, b[1]], [b[0], y, b[1]], [a[0], y, a[1]]], 20 + GOLD);
      flat(x0, x1, z1, z0, y, y, 32, 2, 0); side([x0, z1], [x1, z1]); side([x0, z0], [x0, z1]); side([x1, z1], [x1, z0]);
    }
    const zs = cells(s);
    for (const side of [-1, 1]) for (let k = 0; k < rows; k++) {
      const a = side * (s.half + k * ROW), b = side * (s.half + (k + 1) * ROW), w = PAIRS[k][0], h = zs.map((z) => ramp(s, z) + lift(k, z));
      for (let i = 1; i < zs.length; i++) {
        const z0 = zs[i - 1], z1 = zs[i], y0 = h[i - 1], y1 = h[i], f0 = k ? lift(k, z0) - lift(k - 1, z0) : .5, f1 = k ? lift(k, z1) - lift(k - 1, z1) : .5;
        flat(a, b, z0, z1, y0, y1, 33, k, 0, [.8, 1, 1, .8]);
        plinth([[a, y0 - f0, z0], [a, y1 - f1, z1], [a, y1, z1], [a, y0, z0]], w, [f0, f1]);
        if (k === rows - 1) quad([[b, y0 - 9, z0], [b, y1 - 9, z1], [b, y1, z1], [b, y0, z0]], 20 + LAPIS, 0, 0, [.3, .3, 1, 1]);
      }
      for (const [z, y] of [[s.z0, h[0]], [s.z1, h.at(-1)]]) plinth([[a, y - 12, z], [b, y - 12, z], [b, y, z], [a, y, z]], w, [12, 12]);
    }
  }
  const K = S.kings;
  { // 四天王天的边：往下接山体；南边、两边往下看得到，做成三层
    for (const [d, y0, y1, gem] of [[66, K.y0 - 1.6, K.y0, SHELL], [65.4, K.y0 - 2.1, K.y0 - 1.6, GOLD], [66.6, K.y0 - 12, K.y0 - 2.1, LAPIS]]) {
      for (const side of [-1, 1]) quad([[side * d, y0, K.z0 + d - 66], [side * d, y0, K.z1], [side * d, y1, K.z1], [side * d, y1, K.z0 + d - 66]], 20 + gem, 0, 0, gem === LAPIS ? [.25, .25, .9, .9] : [1, 1, 1, 1]);
      quad([[-d, y0, K.z0 + d - 66], [d, y0, K.z0 + d - 66], [d, y1, K.z0 + d - 66], [-d, y1, K.z0 + d - 66]], 20 + gem, 0, 0, gem === LAPIS ? [.25, .25, .9, .9] : [1, 1, 1, 1]);
    }
  }
  for (const p of POOLS) { // 莲池：池边两层，水面稍低
    const y = K.y0;
    for (const [x0, x1, z0, z1] of [[-p.hx, p.hx, -p.hz, -p.hz + .8], [-p.hx, p.hx, p.hz - .8, p.hz], [-p.hx, -p.hx + .8, -p.hz + .8, p.hz - .8], [p.hx - .8, p.hx, -p.hz + .8, p.hz - .8]]) {
      block(p.x + x0, p.x + x1, y, y + .34, p.z + z0, p.z + z1, GOLD);
      const m = .1, wx = x1 - x0 > 2 ? 0 : m, wz = z1 - z0 > 2 ? 0 : m; block(p.x + x0 + wx, p.x + x1 - wx, y + .34, y + .52, p.z + z0 + wz, p.z + z1 - wz, SHELL, .8);
    }
    flat(p.x - p.hx + .8, p.x + p.hx - .8, p.z + p.hz - .8, p.z - p.hz + .8, y + .2, y + .2, 36, p.x, p.z);
  }
  // 金沙岸：「其山下基純有金沙」。走得到的地方是平的，外面缓缓入海
  const nx = 72, nz = 38, x0 = -108, z1 = -30, base = pos.length / 3, dx = 3, dz = 3;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * dx, z = z1 + j * dz, y = shoreSand(x, z), e = .5, n = new T.Vector3(shoreSand(x - e, z) - shoreSand(x + e, z), 2 * e, shoreSand(x, z - e) - shoreSand(x, z + e)).normalize();
    pos.push(x, y, z); nor.push(n.x, n.y, n.z); col.push(1, 1, 1); tag.push(34); pair.push(0, 0);
    if (i < nx && j < nz && !(Math.abs(x + dx / 2) < 12 && z < -4)) { const a = base + j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  }
  const g = new T.BufferGeometry(), set = (k, a, n) => g.setAttribute(k, new T.Float32BufferAttribute(a, n));
  set('position', pos, 3); set('normal', nor, 3); set('color', col, 3); set('surface', tag, 1); set('pair', pair, 2);
  g.setIndex(idx); return g;
}

// ---------- 墙、栏、网、树、宫殿、宝幢排在哪里 ----------
export function layout() {
  const out = [];
  // 一段六米：从 (x,z) 往 (dx,dz) 走；slope 是每米升多少；long 是这一段实际多长；tall 是高低的倍数
  const add = (part, x, y, z, dx, dz, slope, pair, { long = PANEL, tall = 1, wide = 1, turn = null, ...rest } = {}) => {
    const k = long / PANEL, m = new T.Matrix4();
    if (turn === null) m.makeBasis(new T.Vector3(dz * wide, 0, -dx * wide), new T.Vector3(0, tall, 0), new T.Vector3(dx * k, slope * k, dz * k));
    else m.makeRotationY(turn).scale(new T.Vector3(wide, tall, wide));
    out.push({ part, pair, m: m.setPosition(x, y, z), ...rest });
  };
  const run = (s, k, side, i, z0, z1, pair, inner) => { // 一重里的一段：栏、网、树、墙
    const long = z0 - z1, y0 = ramp(s, z0) + lift(k, z0), y1 = ramp(s, z1) + lift(k, z1), slope = (y1 - y0) / long, x = (o) => side * (s.half + k * ROW + o), opt = { long, row: k };
    const gated = s.stair && !inner && i === (cells(s).length - 1 >> 1);
    add('rail', x(.4), y0, z0, 0, -1, slope, pair, opt); add('net', x(.4), y0, z0, 0, -1, slope, pair, opt);
    add('strip', x(.4), y0, z0, 0, -1, slope, pair, { ...opt, wide: -side }); // 远处合成一片；墙在外侧 1.8 米
    const h = Math.sin(i * 12.9 + k * 78.2 + side * 3) * 43758.5; const f = h - Math.floor(h);
    if ((i + k) % 2 === 0) add('tala', x(1.35), y0 + slope * long * .5 - .15, (z0 + z1) / 2, 0, -1, 0, pair, { turn: f * 6.28, tall: 1.08 + .3 * f, wide: 1 + .22 * f, row: k });
    if (gated) add('gate', x(2.2), Math.min(y0, y1) + slope * long * .5 * .0 + (y1 - y0) * .5, z0, 0, -1, 0, pair, opt);
    else add('wall', x(2.2), y0, z0, 0, -1, slope, pair, opt);
  };
  for (const key of [...GARDEN, 'crest', 'gate']) {
    const s = S[key], zs = cells(s);
    for (const side of [-1, 1]) for (let k = 0; k < rowsOf(key); k++) for (let i = 1; i < zs.length; i++) run(s, k, side, i - 1, zs[i - 1], zs[i], PAIRS[k], key === 'crest' || key === 'gate');
  }
  // 四天王天的四边：一重栏、网、树、墙；南边敞着，只有栏楯，看得到海
  const K = S.kings, y = K.y0, line = (x, z, dx, dz, n, long, pair, full) => {
    for (let i = 0; i < n; i++) {
      const px = x + dx * i * long, pz = z + dz * i * long, ox = dz, oz = -dx, o = { long, row: 0 }; // 往外的方向
      add('rail', px, y, pz, dx, dz, 0, pair, o); add('net', px, y, pz, dx, dz, 0, pair, o);
      if (!full) { add('strip', px, y - 0, pz, dx, dz, 0, pair, { ...o, open: true }); continue; }
      add('strip', px, y, pz, dx, dz, 0, pair, { ...o, wide: dx * 0 + 1 });
      if (i % 2 === 0) add('tala', px + dx * long / 2 + ox * 1.6, y, pz + dz * long / 2 + oz * 1.6, 0, -1, 0, pair, { turn: i * 2.4, tall: 1.25, wide: 1.15, row: 0 });
      add('wall', px + ox * 3, y, pz + oz * 3, dx, dz, 0, pair, o);
    }
  };
  line(K.half + .5, K.z1 + 1, 0, 1, 16, 6.1, FACE.east, true); line(-K.half - .5, K.z0 - .8, 0, -1, 16, 6.1, FACE.west, true);
  const edge = S.upper.half + ROWS * ROW + .6, span = (K.half + .5 - edge) / 6;
  line(edge, K.z0 + .4, 1, 0, 6, span, FACE.south, false); line(-K.half - .5, K.z0 + .4, 1, 0, 6, span, FACE.south, false);
  // 北边：山壁前面一排
  line(-K.half - .5, K.z1 - .4, 1, 0, 7, 6.6, FACE.north, false); line(14.5, K.z1 - .4, 1, 0, 7, 6.6, FACE.north, false);
  // 云海平台、山顶的边
  for (const side of [-1, 1]) {
    const c = S.clouds, t = S.summit; let l = (c.z0 - c.z1) / 3;
    const rail = (x, h, z, long, p) => { add('rail', x, h, z, 0, -1, 0, p, { long, row: 0 }); add('net', x, h, z, 0, -1, 0, p, { long, row: 0 }); add('strip', x, h, z, 0, -1, 0, p, { long, row: 0, open: true }); };
    for (let i = 0; i < 3; i++) rail(side * (c.half + .5), c.y0, c.z0 - i * l, l, PAIRS[0]);
    l = (t.z0 - t.z1) / 4; for (let i = 0; i < 4; i++) rail(side * (t.half + .5), t.y0, t.z0 - i * l, l, PAIRS[0]);
  }
  for (const [key, p] of Object.entries(PALACES)) add('palace', p.x, y, p.z, 0, -1, 0, FACE[key], { turn: 0 });
  for (const s of SPOTS) if (s.role === 'guard') add('podium', s.x, s.y - SEAT.guard, s.z, 0, -1, 0, [SHELL, { lower: GOLD, middle: CRYSTAL, upper: RUBY }[s.key]], { turn: 0 });
  BANNERS.forEach(([x, z], i) => add('banner', x, elevation(x, z), z, 0, -1, 0, [[GOLD, LAPIS], [SILVER, RUBY], [CRYSTAL, GOLD]][(i >> 1) % 3], { turn: i, tall: z > 0 || z < -400 ? 1.1 : 1 }));
  return out;
}

// ---------- 海外的七金山：「持雙等七唯金所成」「餘八出水半半漸卑。謂初持雙出水四萬」（俱舍论卷十一） ----------
// 第一重和四天王天一样高（山高的一半），往外一重低一半；距离、宽窄是设计。只做前四重，再外面低得看不见
export function ringsGeometry(lowPower = false) {
  const pos = [], col = [], idx = [], cz = -270, n0 = lowPower ? 150 : 400;
  const spike = (t) => 1 - 2 * Math.abs(t - Math.floor(t) - .5) * 2; // 尖的峰
  const wave = (a, k) => { const t = a / (Math.PI * 2); return .42 * spike(t * 17 + k * .37) + .34 * spike(t * 41 + k * .71 + .3 * Math.sin(a * 5)) + .22 * spike(t * 97 + k * 1.3) + .15 * Math.sin(a * 23 + k); };
  [[820, 60, 120], [1120, 30, 80], [1330, 15, 60], [1490, 7.5, 50]].forEach(([r, h, wide], k) => {
    const n = Math.round(n0 * (1 - k * .15)), prof = [[-1, 0], [-.62, .3], [-.34, .62], [-.12, .9], [.05, 1], [.3, .55], [1, 0]], base = pos.length / 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j < prof.length; j++) {
      const a = i / n * Math.PI * 2, [u, v] = prof[j], w = wave(i === n ? 0 : a, k + j * .13), peak = v * h * (.70 + .42 * w) + (v > .2 && v < 1 ? h * .07 * Math.sin(a * 200 + j * 2) : 0), rr = r + wide * (u * (1 + .25 * w) + .3 * wave(a * .5, k + 7));
      pos.push(Math.sin(a) * rr, v ? peak : -4, cz + Math.cos(a) * rr); col.push(.55 + .45 * v, 0, k / 4);
      if (i < n && j < prof.length - 1) { const p = base + i * prof.length + j; idx.push(p, p + prof.length, p + 1, p + 1, p + prof.length, p + prof.length + 1); }
    }
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
