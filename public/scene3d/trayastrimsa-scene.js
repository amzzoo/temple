// 静山寺 · 忉利天的画面（#692）。位置和尺寸只从 shared/trayastrimsa.js 读；经文依据、哪些是设计见 docs/sutra/places/trayastrimsa.md。
// 能走的地方没有柱子、树干、栏杆：行树种在城墙的厚度里和平台外缘；花不过膝；罗网、宝盖、宝珠都在头顶以上。
// 人物、镜头、点地面由 realm.js 做。这里只放景、天空、雾、灯光。
import * as T from '../vendor/three.module.min.js';
import { unpack } from './landscape.js';
import { GROUND_HALF as G, CITY, HALL, PALACE, GARDENS, GARDEN_HALF, STONE_OFF, STONE_R, POOL, TREE, NAGA, STAIRS, buildTrayastrimsa, elevation } from '../shared/trayastrimsa.js';
import { cumulus } from './yama-forms.js';
import { createFinish, FIN_GLSL } from './finish.js';
import { buildStairs, EDGE_Z, LAYOUT, MIST } from './jeweled-stairs.js';
import { CONTACT, contactMap, solidsOf } from './ground-shadow.js';
import { PEEK, SWAP_FRAG, SWAP_VERT, coarse, createSwaps, share } from './near-far.js';

export const RIM = G + 11;           // 平台画到这里；G 以外不能走，放行树
export const CLOUD_Y = -10.5;        // 云海：日月都在这层云下面
const PARTS = ['pavilion', 'royalCrest', 'mandapa', 'residence1', 'residence2', 'residence5', 'gemPillar', 'lily'];
const [LANE0, LANE1] = EDGE_Z;       // 平台给三道宝阶留的缺口
const SOUTH = 8;                     // 南边、北边入口的半宽，和 shared 的 toSumeru、toYama 一样

// 七宝的颜色（配对照长阿含：金树银叶、银树金叶……）
const C = { gold: 0xe8ba5c, silver: 0xd3dfea, crystal: 0xb9e2ea, lapis: 0x1f56a8, deep: 0x123a78, ruby: 0xc8453f, agate: 0xb9683f, shell: 0xf4ebe0, teal: 0x2f9f9b, rose: 0xe79aae };
const TREES = [[C.gold, C.silver], [C.silver, C.gold], [C.crystal, 0x3f7fc4], [0x3f7fc4, C.crystal], [C.ruby, 0xd98a58], [C.agate, C.ruby], [C.shell, C.rose]];

let seed = 1;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const span = (a, b) => a + (b - a) * rnd();
const tone = new T.Color();
const rgb = (hex, k = 1) => { tone.setHex(hex); return [tone.r * k, tone.g * k, tone.b * k]; };
// 四面一样的东西：先照南面（+z）写，再转到第 s 面
const spin = (s, x0, z0, x1, z1) => [[x0, z0, x1, z1], [z0, -x1, z1, -x0], [-x1, -z1, -x0, -z0], [-z1, x0, -z0, x1]][s];
const face = (s, u, r, h) => [[u, h, r], [r, h, -u], [-u, h, -r], [-r, h, u]][s];

// ---------- 拼几何：盒子、旋转体、屋顶都并进一个 mesh ----------
let fin = createFinish({ lowPower: true }); // 倒角、圆滑、压暗、宝石的纹理（finish.js）；buildScene 照这台机器换
class Mould {
  constructor(finish) { this.p = []; this.n = []; this.c = []; this.finish = finish; } // finish：polish 的设定；false = 法线已经自己写好（叶、花）
  tri(a, b, c, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n);
    if (l < 1e-9) return;
    for (const q of [a, b, c]) { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...col); }
  }
  quad(a, b, c, d, hex, k) { const col = Array.isArray(hex) ? hex : rgb(hex, k); this.tri(a, b, c, col); this.tri(a, c, d, col); }
  box(x0, y0, z0, x1, y1, z1, hex, k = 1) {
    const col = rgb(hex, k); for (const q of fin.box(x0, y0, z0, x1, y1, z1)) this.quad(...q, col);
    return this;
  }
  // 旋转体：rows = [[半径, 高, 颜色], ...]；wave 让边缘起莲瓣
  lathe(x, z, rows, n = 16, wave = 0) {
    const at = (r, y, i) => { const a = i / n * Math.PI * 2, q = r * (1 + (i % 2 ? wave : -wave)); return [x + Math.cos(a) * q, y, z + Math.sin(a) * q]; };
    for (let j = 1; j < rows.length; j++) for (let i = 0; i < n; i++) {
      const [r0, y0] = rows[j - 1], [r1, y1, hex] = rows[j];
      this.quad(at(r0, y0, i + 1), at(r0, y0, i), at(r1, y1, i), at(r1, y1, i + 1), hex);
    }
    return this;
  }
  tube(points, radii, hex, n = 6) {
    const up = new T.Vector3(0, 1, 0), side = new T.Vector3(1, 0, 0), rings = points.map((p, i) => {
      const d = new T.Vector3().subVectors(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]).normalize();
      const u = new T.Vector3().crossVectors(d, Math.abs(d.y) > .9 ? side : up).normalize(), v = new T.Vector3().crossVectors(d, u);
      return Array.from({ length: n + 1 }, (_, k) => { const a = k / n * Math.PI * 2, r = radii[i]; return [p.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r, p.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r, p.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r]; });
    });
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < n; k++) this.quad(rings[i - 1][k], rings[i - 1][k + 1], rings[i][k + 1], rings[i][k], hex);
  }
  // 四面坡屋顶：檐口外伸、坡面内凹、檐角起翘、筒瓦成垄
  roof({ ex, ez, tx, tz, y0, y1, lift = .8, pitch = .62, tile = C.lapis, trim = C.gold, steps = 5 }) {
    const at = (s, u, v, up = 0) => {
      const hx = ex + (tx - ex) * v, hz = ez + (tz - ez) * v, y = y0 + (y1 - y0) * Math.pow(v, 1.45) + lift * Math.pow(Math.abs(u), 5) * (1 - v) ** 2 + up;
      const [a, b] = [[u * hx, hz], [hx, -u * hz], [-u * hx, -hz], [-hx, u * hz]][s]; return [a, y, b];
    };
    for (let s = 0; s < 4; s++) {
      const n = Math.max(4, Math.round(2 * (s % 2 ? ez : ex) / pitch));
      for (let i = 0; i < n; i++) for (let j = 0; j < steps; j++) {
        const u0 = i / n * 2 - 1, u1 = (i + 1) / n * 2 - 1, um = (u0 + u1) / 2, v0 = j / steps, v1 = (j + 1) / steps, k = .8 + .35 * v0; // 一垄瓦是一条折起的脊
        this.quad(at(s, u0, v0), at(s, um, v0, .16), at(s, um, v1, .16), at(s, u0, v1), tile, k * 1.12); this.quad(at(s, um, v0, .16), at(s, u1, v0), at(s, u1, v1), at(s, um, v1, .16), tile, k * .8);
      }
      for (let i = 0; i < 10; i++) {
        const u0 = i / 5 - 1, u1 = (i + 1) / 5 - 1;
        this.quad(at(s, u0, 0, -.3), at(s, u1, 0, -.3), at(s, u1, 0, .12), at(s, u0, 0, .12), trim); // 檐口
        this.quad(at(s, u0, .55, -.55), at(s, u1, .55, -.55), at(s, u1, 0, -.3), at(s, u0, 0, -.3), 0x8f5230, .7); // 檐底
      }
      const ridge = Array.from({ length: 6 }, (_, i) => new T.Vector3(...at(s, 1, i / 5, .14)));
      ridge[0].addScaledVector(new T.Vector3().subVectors(ridge[0], ridge[1]).setY(.25), .16);
      this.tube(ridge, [.1, .2, .18, .17, .16, .15], trim, 5);
    }
    const [a, b, c, d] = [0, 1, 2, 3].map((s) => at(s, 1, 1, .1)); this.quad(a, b, c, d, trim);
  }
  // 墙上的拱龛：金边、宝石底、一朵莲；d 是朝外的方向
  niche(x, y, z, d, w, h, hex, flower) {
    const rim = (k, dz) => { const a = w / 2 * k, b = y + (h - w / 2) , q = [[x - a, y + (1 - k), z + dz * d], [x + a, y + (1 - k), z + dz * d]]; for (let i = 0; i <= 8; i++) { const t = i / 8 * Math.PI; q.push([x + Math.cos(t) * a, b + Math.sin(t) * a * (1 + .22 * Math.sin(t) ** 6), z + dz * d]); } return q; };
    const lay = (a, b, c) => { for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; d > 0 ? this.quad(a[i], a[j], b[j], b[i], c) : this.quad(a[j], a[i], b[i], b[j], c); } };
    const line = fin.low ? [[1.02, .02], [1, .1, C.shell], [.88, .13, C.gold], [.76, .035, C.gold]] : [[1.02, .02], [1, .1, C.shell], [.91, .11, C.shell], [.88, .16, C.gold], [.8, .16, C.gold], [.76, .035, C.gold]]; // 一道道线脚：外白内金，里面退进去
    for (let i = 1; i < line.length; i++) lay(rim(...line[i - 1]), rim(...line[i]), line[i][2]);
    const q = rim(.76, .035); for (let i = 1; i < q.length - 1; i++) d > 0 ? this.tri(q[0], q[i], q[i + 1], rgb(hex)) : this.tri(q[0], q[i + 1], q[i], rgb(hex));
    const petal = (t, a, b, e, up, c) => { // 一瓣：中间鼓起
      const P = (r, o, f) => [x + Math.cos(t + o) * r, y + h * .56 + Math.sin(t + o) * r, z + f * d], m = P((a + b) / 2, 0, up), e4 = [P(a, 0, .04), P((a + b) * .55, -e, .05), P(b, 0, .05), P((a + b) * .55, e, .05)];
      for (let i = 0; i < 4; i++) { const u = e4[i], v = e4[(i + 1) % 4]; d > 0 ? this.tri(u, v, m, rgb(c)) : this.tri(v, u, m, rgb(c)); }
    };
    for (let i = 0; i < 8; i++) { petal(i / 8 * Math.PI * 2, .12, .64, .3, .13, flower); if (!fin.low) petal((i + .5) / 8 * Math.PI * 2, .08, .36, .32, .17, C.gold); }
    this.box(x - .5, y + .42, z + Math.min(0, .16 * d), x + .5, y + .56, z + Math.max(0, .16 * d), C.gold);
  }
  bud(x, y, z, r, hex = C.crystal) { return this.lathe(x, z, [[r * .5, y, C.gold], [r, y + r * .7, hex], [r * .7, y + r * 1.6, hex], [.001, y + r * 2.5, hex]], 6); }
  done() {
    const g = new T.BufferGeometry();
    for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), 3));
    return this.finish === false ? g : fin.polish(g, { ground: 0, ...this.finish });
  }
}

// ---------- 贴图：都在程序里算，不下载 ----------
const texture = (px, w, h, format, repeat, mips) => {
  const t = new T.DataTexture(px, w, h, format); t.magFilter = T.LinearFilter; t.minFilter = mips ? T.LinearMipmapLinearFilter : T.LinearFilter; t.generateMipmaps = !!mips;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; return t;
};
function noiseTexture(n = 256) {
  seed = 91; const v = new Float32Array(n * n), px = new Uint8Array(n * n), s = (t) => t * t * (3 - 2 * t);
  for (let cell = 64, amp = .5; cell >= 2; cell /= 2, amp *= .56) {
    const m = n / cell, grid = Float32Array.from({ length: m * m }, rnd), q = (i, j) => grid[(i % m) + (j % m) * m];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const a = Math.floor(x / cell), b = Math.floor(y / cell), fx = s(x / cell - a), fy = s(y / cell - b);
      v[x + y * n] += amp * ((q(a, b) * (1 - fx) + q(a + 1, b) * fx) * (1 - fy) + (q(a, b + 1) * (1 - fx) + q(a + 1, b + 1) * fx) * fy);
    }
  }
  for (let i = 0; i < px.length; i++) px[i] = Math.min(255, v[i] * 225);
  return texture(px, n, n, T.RedFormat, true, true);
}
function softDot(n = 64) {
  const px = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { const r = Math.hypot(i % n + .5 - n / 2, Math.floor(i / n) + .5 - n / 2) / (n / 2); px.fill(255, i * 4, i * 4 + 3); px[i * 4 + 3] = 255 * Math.max(0, 1 - r) ** 2.2; }
  return texture(px, n, n, T.RGBAFormat);
}
function netTexture(n = 64) { // 罗网：菱格，交点有珠
  const px = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, a = Math.abs(((u + v) % 1) - .5), b = Math.abs(((u - v + 1) % 1) - .5), line = Math.max(1 - a / .07, 1 - b / .07), bead = Math.max(1 - Math.hypot(a, b) / .17, 0), k = (x + y * n) * 4;
    px.set(bead > .1 ? [200, 236, 245] : [240, 196, 96], k); px[k + 3] = 255 * Math.min(1, Math.max(line * 1.6, bead * 4, 0));
  }
  const t = texture(px, n, n, T.RGBAFormat, true, true); t.colorSpace = T.SRGBColorSpace; return t;
}

// 阶道的走向：处处有阶道相通（经）；走哪条线是设计。[x0, z0, x1, z1, 半宽]，都是横平竖直的
export const ROADS = (() => {
  const c = CITY.half, h = HALL.half, r = HALL.half + 6, g = GARDENS.east.x, out = [];
  for (const s of [-1, 1]) out.push([s * 2.6, -h, s * 2.6, PALACE.z + PALACE.hd, 1.5], [h, s * 2.2, g - 4, s * 2.2, 1.4]); // 堂北到帝释宫、堂东到麤涩园各有「二階道」；其余各一条
  out.push([0, h, 0, RIM, 3], [-h, 0, GARDENS.west.x, 0, 2.4]);
  out.push([-r, -r, r, -r, 1.6], [-r, r, r, r, 1.6], [-r, -r, -r, r, 1.6], [r, -r, r, r, 1.6]); // 绕堂一圈
  out.push([-r, -r, -r, -c + 4, 1.6], [r, -r, r, -c + 4, 1.6], [-r, -c + 4, r, -c + 4, 1.6], [0, -c + 4, 0, GARDENS.north.z, 2.4]); // 绕过帝释宫出北门
  out.push([-g, -g + 4, -g, g, 2], [g, -g + 9, g, g - 10, 2], [-g + 4, -g, g - 9, -g, 2], [-g, g, g - 10, g, 2]); // 四园、池、树、龙宫连成一圈
  out.push([g, STAIRS.lanes[1].z, STAIRS.x0, STAIRS.lanes[1].z, 8]); // 到三道宝阶
  return out;
})();
const roadGap = (x, z) => { // 离最近的阶道边多远，里面是负的
  let d = 99;
  for (const [x0, z0, x1, z1, w] of ROADS) {
    const qx = Math.max(Math.min(x0, x1) - x, x - Math.max(x0, x1)), qz = Math.max(Math.min(z0, z1) - z, z - Math.max(z0, z1)), a = x0 === x1 ? qx - w : qx, b = x0 === x1 ? qz : qz - w;
    d = Math.min(d, Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)));
  }
  return d;
};
// 地面图：红 = 离阶道边的距离，绿 = 贴着墙、树、石垛的暗处
function planTexture(n, trees) {
  const px = new Uint8Array(n * n * 4), c = CITY.half, m = (c + CITY.gate) / 2, l = (c - CITY.gate) / 2, solids = [[HALL.x, HALL.z, HALL.half + .5, HALL.half + .5, 2.4, .8], [PALACE.x, PALACE.z, PALACE.hw, PALACE.hd], [TREE.x, TREE.z, TREE.r * .7, TREE.r * .7]];
  for (const s of [-1, 1]) for (const e of [-1, 1]) solids.push([e * m, s * c, l, CITY.wall], [s * c, e * m, CITY.wall, l]);
  for (const q of trees) solids.push([q.x, q.z, .1, .1, q.s * 1.5, .6]);
  solids.push([TREE.x, TREE.z, 5, 5, 6, .45]);
  for (const g of Object.values(GARDENS)) for (const s of [-1, 1]) solids.push([g.x || s * STONE_OFF, g.z || s * STONE_OFF, 1.3, 1.3]);
  const at = (i) => ((i + .5) / n * 2 - 1) * RIM, cell = (v) => Math.round((v / RIM + 1) / 2 * n - .5);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (i + j * n) * 4; px[k] = 255 * Math.min(1, Math.max(0, .5 + roadGap(at(i), at(j)) / 16)); px[k + 3] = 255; }
  for (const [x, z, hx, hz, soft = 1.5, deep = 1] of solids) {
    const far = soft * 4, lim = (v) => Math.min(n - 1, Math.max(0, v));
    for (let j = lim(cell(z - hz - far)); j <= lim(cell(z + hz + far)); j++) for (let i = lim(cell(x - hx - far)); i <= lim(cell(x + hx + far)); i++) {
      const d = Math.hypot(Math.max(Math.abs(at(i) - x) - hx, 0), Math.max(Math.abs(at(j) - z) - hz, 0)), k = (i + j * n) * 4 + 1; px[k] = Math.max(px[k], 255 * deep * Math.exp(-((d / soft) ** 1.3)));
    }
  }
  return texture(px, n, n, T.RGBAFormat);
}

// 贴着地的东西：共享地图里挡路的（宝阶的栏杆不在平台上，不算）、行树、堂里的座、墙角的托座、池边的栏楯
export const seatSpots = () => { const out = []; for (const s of [-1, 1]) for (const x of [4.6, 7]) for (const f of [-1, 1]) for (let i = 0; i < 4; i++) out.push([HALL.x + s * x, .06, HALL.z + f * (2.7 + i * 1.95), 0]); return out; };
const standing = (trees) => [
  ...solidsOf(Object.fromEntries(Object.entries(buildTrayastrimsa().blocks).filter(([k]) => !k.startsWith('rail')))),
  ...trees.map((t) => ({ x: t.x, z: t.z, r: .24 * t.s })), ...seatSpots().map(([x, , z]) => ({ x, z, r: .62 })),
];

// ---------- 材质 ----------
const glsl = (hex) => { const [r, g, b] = rgb(hex); return `vec3(${r.toFixed(4)},${g.toFixed(4)},${b.toFixed(4)})`; };
const worldVary = (move = '') => `#include <begin_vertex>
${move}
vec4 wp0=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp0=instanceMatrix*wp0;
#endif
wpos=(modelMatrix*wp0).xyz;`;
function materials(tex, peek, clock, area) {
  const touch = { near: { value: tex.near }, nearArea: { value: area } };
  const jewel = (move) => {
    const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { peek, clock }, touch);
      s.vertexShader = SWAP_VERT.head + 'varying vec3 wpos; uniform float clock;\n' + s.vertexShader.replace('#include <begin_vertex>', worldVary(move) + SWAP_VERT.body);
      s.fragmentShader = SWAP_FRAG.head + 'varying vec3 wpos; uniform sampler2D near; uniform vec4 nearArea;\n' + CONTACT + s.fragmentShader
        .replace('#include <clipping_planes_fragment>', SWAP_FRAG.body + PEEK)
        .replace('#include <roughnessmap_fragment>', 'if(wpos.y<.7&&wpos.y>-.01&&(wpos.y<.07||abs(normalize(cross(dFdx(wpos),dFdy(wpos))).y)<.6)) diffuseColor.rgb*=grounded(near,nearArea,wpos.xz,1.-smoothstep(.06,.7,wpos.y));\n#include <roughnessmap_fragment>'); // 堂里的金地，和墙、柱、树干自己的脚
    };
    if (move) { const own = m.onBeforeCompile; m.onBeforeCompile = (s) => { own(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; }
    m.customProgramCacheKey = () => 'traya' + !!move;
    return fin.dress(m, move ? { bump: 0, glow: .22 } : {}); // 宝石、金银的纹理和反光
  };
  const ground = new T.MeshStandardMaterial();
  ground.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { peek, plan: { value: tex.plan }, grain: { value: tex.noise }, finTex: { value: fin.texture } }, touch);
    s.vertexShader = 'varying vec3 wpos;\n' + s.vertexShader.replace('#include <begin_vertex>', worldVary());
    s.fragmentShader = FIN_GLSL + CONTACT + 'varying vec3 wpos; uniform vec4 peek; uniform sampler2D plan,grain,near; uniform vec4 nearArea; float gilt=0., soft=0., n3=0., cut=0., veins=0.;\nfloat line(float d,float w){float f=fwidth(d)+.001;return 1.-smoothstep(w-f,w+f,abs(d));}\n' + s.fragmentShader
      .replace('#include <color_fragment>', `
        vec2 p=wpos.xz, a=abs(p); vec4 pl=texture2D(plan,p/${(2 * RIM).toFixed(1)}+.5); float road=(pl.r-.5)*16.;
        float n1=texture2D(grain,p*.021).r, n2=texture2D(grain,p*.13+.4).r; n3=texture2D(grain,p*.9).r;
        vec4 fa=texture2D(finTex,p*.083), fb=texture2D(finTex,p*.61+.3); veins=clamp(fa.g*.7+fb.g*.6,0.,1.); finBend=vec3(fb.b-.5,0.,fb.a-.5)*2.; // cut：刻下去多深，finCarve 用
        // 外面：青玉色的软地，随远近深浅；城内：白玉铺地；四园各有自己的地色
        vec3 c=mix(${glsl(0x5d9c88)},${glsl(0xa3cbaa)},smoothstep(.32,.7,n1*.7+n2*.35)); c*=(.62+.5*fa.r)*(.86+.3*n3); c=mix(c,c*vec3(1.5,1.4,1.25)+.03,veins*.38); soft=1.;
        // 细草花：近处看得到，远了自己淡掉
        vec2 fc=p*2.3, fi=floor(fc); float fh=fract(sin(dot(fi,vec2(41.3,289.1)))*4375.5), fd=length(fract(fc)-.5-.25*vec2(sin(fh*40.),cos(fh*70.))), fk=step(.66,fh)*(1.-smoothstep(.08,.13,fd))*(1.-smoothstep(.05,.25,fwidth(fc.x)+fwidth(fc.y)));
        c=mix(c,.7+.3*cos(vec3(0.,1.2,2.4)+fh*60.),fk);
        float city=max(a.x,a.y)-${CITY.half.toFixed(1)};
        if(city<0.){ vec2 t=abs(fract(p/4.)-.5)*4.; float seam=min(2.-t.x,2.-t.y), dia=abs(t.x+t.y-1.); vec2 id=floor(p/4.);
          c=mix(${glsl(0xc3cbbf)},${glsl(0xe2d8c0)},fract(sin(dot(id,vec2(12.9,78.2)))*43.7)); c*=(.84+.2*fa.r)*(.94+.1*n2); c=mix(c,c*vec3(.66,.78,.82),veins*.55); soft=.12; cut=-.018*(1.-smoothstep(.0,.07,seam))-.008*line(dia,.05);
          c=mix(c,${glsl(0x6fa6b4)},line(dia,.05)*.75); c=mix(c,${glsl(C.gold)},line(seam,.05)*.8); gilt=line(seam,.05)*.7; }
        float hi=max(a.x,a.y), lo=min(a.x,a.y), plot=max(abs(hi-${GARDENS.east.x.toFixed(1)}),lo)-${GARDEN_HALF.toFixed(1)};
        if(plot<.6){ vec3 k; float swirl=n1*9.+n2*2.+dot(p,vec2(.05,.08));
          if(a.x>a.y) k=p.x>0.?mix(${glsl(0xd9a277)},${glsl(0xe9cf9a)},n2):mix(${glsl(0x7fa7cf)},${glsl(0xa9d6cf)},smoothstep(.3,.6,n1));
          else k=p.y>0.?.6+.17*cos(vec3(0.,2.1,4.2)+swirl):mix(${glsl(0xf0c3c9)},${glsl(0xf7ede4)},smoothstep(.3,.65,n1));
          c=mix(c,mix(k*(.8+.34*n3),.7+.3*cos(vec3(0.,1.2,2.4)+fh*60.),fk),(1.-smoothstep(-.8,.0,plot))*.85); float e=max(line(plot+.1,.16),line(plot+1.1,.05)); c=mix(c,${glsl(C.gold)},e); gilt=max(gilt,e); }
        // 阶道：象牙白，两边金、青两道线，中间一格一朵莲
        float on=1.-smoothstep(-.04,.04,road); vec2 cell=fract(p/2.)-.5; float an=atan(cell.y,cell.x), pet=length(cell)*(1.-.22*abs(cos(an*4.)))-.21;
        vec3 r=mix(${glsl(0xf3e6c8)},${glsl(0xe0c79a)},n2*.6+fa.r*.5); r=mix(r,r*vec3(.8,.72,.6),veins*.45); r=mix(r,${glsl(0x8fc0c4)},line(pet,.018)*.8*step(road,-.9)); r=mix(r,${glsl(0x2f6aa8)},line(road+.62,.07));
        cut=mix(cut,.012*smoothstep(.0,.05,-pet)-.01*line(pet,.02),on); c=mix(c,r,on); float rim=line(road+.2,.2); c=mix(c,${glsl(C.gold)},rim); gilt=max(gilt*(1.-on),rim); soft*=1.-on; cut=mix(cut,.03*(1.-smoothstep(.12,.2,abs(road+.2))),smoothstep(-.5,-.4,road));
        vec4 me=peek.w>.5?finBody(wpos,peek.xyz):vec4(0.); c=mix(c,me.rgb,me.a*.5*(1.-soft)); // 光地上淡淡的倒影
        diffuseColor.rgb=c*(1.-.5*pl.g)*grounded(near,nearArea,p,1.)*.78;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.2,.85,soft)+.12*n3+.1*veins,.26+.1*n3,gilt);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gilt*.75;')
      .replace('#include <normal_fragment_maps>', 'normal=finCarve(normalize(normal-(viewMatrix*vec4(finBend,0.)).xyz*mix(.05,.3,soft)),-vViewPosition,cut);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*(.04+gilt*.3);');
  };
  const water = new T.MeshStandardMaterial({ color: 0x2f9ca8, roughness: .06 });
  water.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { clock, grain: { value: tex.noise } });
    s.vertexShader = 'varying vec3 wpos;\n' + s.vertexShader.replace('#include <begin_vertex>', worldVary());
    s.fragmentShader = 'varying vec3 wpos; uniform float clock; uniform sampler2D grain;\n' + s.fragmentShader
      .replace('#include <normal_fragment_maps>', `vec2 e=wpos.xz*.11; float t=clock*.012; float a=texture2D(grain,e+t).r-texture2D(grain,e+vec2(.02,0.)+t).r, b=texture2D(grain,e*1.7-t).r-texture2D(grain,e*1.7+vec2(0.,.02)-t).r;
        normal=normalize(normal+(viewMatrix*vec4(a,0.,b,0.)).xyz*.9);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(.01,.09,.1);');
  };
  const flower = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .7 });
  flower.onBeforeCompile = (s) => {
    s.uniforms.peek = peek; s.vertexShader = SWAP_VERT.head + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + SWAP_VERT.body);
    s.fragmentShader = SWAP_FRAG.head + s.fragmentShader.replace('#include <clipping_planes_fragment>', SWAP_FRAG.body);
  };
  return {
    flower, stone: jewel(), ground, water,
    leaf: jewel('float sw=clock*.7+position.x*3.+position.z*2.; transformed+=vec3(sin(sw),.4*sin(sw*1.7),cos(sw*.8))*.012*step(1.,position.y);'),
    net: new T.MeshStandardMaterial({ map: tex.net, alphaTest: .35, side: T.DoubleSide, roughness: .35, metalness: .3, emissive: 0x6b4c18, emissiveIntensity: .5 }),
  };
}

// ---------- 天空、云海 ----------
// 日月绕须弥山的半腰，所以天上没有太阳盘，日月的光从云下面透上来
const SKY = `vec3 heaven(vec3 d){ float h=d.y; vec3 c=mix(${glsl(0xd9e4ea)},${glsl(0xf6e9d2)},smoothstep(-.03,.07,h)); c=mix(c,${glsl(0xb4d3e6)},smoothstep(.06,.24,h)); c=mix(c,${glsl(0x5f9ad0)},smoothstep(.12,.62,h)); return mix(c,${glsl(0x3f6fb4)},smoothstep(.5,1.,h)); }`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
function heavens(tex, clock) {
  const sun = { value: new T.Vector3(1, 0, 0) }, grain = { value: tex.noise };
  const dome = new T.Mesh(new T.SphereGeometry(300, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { grain, clock },
    vertexShader: 'varying vec3 ray; void main(){ ray=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }',
    fragmentShader: `varying vec3 ray; uniform sampler2D grain; uniform float clock; ${SKY}
      void main(){ vec3 d=normalize(ray), c=heaven(d);
        if(d.y>.0){ vec2 q=d.xz/(d.y+.22); float f=texture2D(grain,q*vec2(.09,.21)+clock*.0006).r*.65+texture2D(grain,q*vec2(.23,.5)-clock*.0009).r*.35; c=mix(c,vec3(1.,.97,.92),smoothstep(.5,.78,f)*.5*smoothstep(.02,.2,d.y)); }
        gl_FragColor=vec4(c,1.);${OUT}`,
  }));
  dome.name = 'sky'; dome.renderOrder = -10; dome.frustumCulled = false;
  const sea = new T.Mesh(new T.CircleGeometry(300, 48).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: { grain, clock, sun },
    vertexShader: 'varying vec3 p; void main(){ vec4 w=modelMatrix*vec4(position,1.); p=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 p; uniform sampler2D grain; uniform float clock; uniform vec3 sun; ${SKY}
      float puff(vec2 q){ return texture2D(grain,q*.0052+clock*.0005).r*.62+texture2D(grain,q*.017-clock*.0008).r*.28+texture2D(grain,q*.06).r*.1; }
      void main(){ float h=puff(p.xz), k=puff(p.xz+vec2(3.,2.)); float lit=clamp(.5+(h-k)*7.,0.,1.), deep=1.-smoothstep(.3,.62,h);
        vec3 c=mix(${glsl(0x9db9d6)},${glsl(0xfff6e8)},lit*.7+.3*smoothstep(.35,.7,h));
        float s=exp(-distance(p.xz,sun.xz*150.)/62.), m=exp(-distance(p.xz,-sun.xz*150.)/46.);
        c+=(${glsl(0xffb347)}*(.35+1.5*deep)*s)+(${glsl(0x9fb8ff)}*(.1+.8*deep)*m);
        vec3 v=normalize(p-cameraPosition); float far=1.-exp(-pow(length(p-cameraPosition)*.0046,2.)); c=mix(c,heaven(vec3(v.x,0.,v.z)),far);
        vec2 g=(p.xz-vec2(${(STAIRS.x1 + 8).toFixed(1)},${STAIRS.lanes[1].z.toFixed(1)}))/vec2(9.,13.); c=mix(c,vec3(${MIST.join()}),exp(-dot(g,g)*dot(g,g))); // 宝阶没进去的地方：和阶道化成同一种光
        gl_FragColor=vec4(c,1.);${OUT}`,
  }));
  sea.name = 'cloud-sea'; sea.position.y = CLOUD_Y; sea.renderOrder = -9;
  return { dome, sea, sun };
}
// 云团：永远面向镜头的软片，遮住平台、远处宫殿的脚
function billows(list, tex) {
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); g.instanceCount = list.length;
  const m = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { grain: { value: tex.noise } },
    vertexShader: 'attribute vec4 at; varying vec2 u; varying vec3 w; varying float id, up; void main(){ u=position.xy; id=at.x*.13+at.z*.07; vec4 v=viewMatrix*vec4(at.xyz,1.); v.xy+=position.xy*at.w*vec2(1.,.46); w=at.xyz; up=(cameraPosition+(vec4(v.xyz,0.)*viewMatrix).xyz).y; gl_Position=projectionMatrix*v; }',
    fragmentShader: `uniform sampler2D grain; varying vec2 u; varying vec3 w; varying float id, up; ${SKY}
      void main(){ float n=texture2D(grain,u*.17+id).r*.7+texture2D(grain,u*.45-id).r*.3; float a=1.-smoothstep(.3,1.,length(u)+(.5-n)*.9); if(a<.01) discard;
        vec3 c=mix(${glsl(0xa9c2dc)},${glsl(0xfff8ec)},smoothstep(-.7,.5,u.y+n*.8-.4)), v=normalize(w-cameraPosition); float d=distance(w,cameraPosition); c=mix(c,heaven(vec3(v.x,.02,v.z)),1.-exp(-pow(d*.0044,2.)));
        gl_FragColor=vec4(c,a*.88*smoothstep(4.,16.,d)*smoothstep(${(CLOUD_Y + .1).toFixed(1)},${(CLOUD_Y + 2.6).toFixed(1)},up));${OUT}`,
  }));
  m.name = 'billows'; m.frustumCulled = false; m.renderOrder = 5; return m;
}

// ---------- 各处的形体 ----------
const V = (x, y, z) => new T.Vector3(x, y, z);

// 城的一面（朝 +z 是城外）：金城银门。墙、行树、栏杆都在墙的厚度 CITY.wall 以内
function cityside() {
  const m = new Mould({ refine: .2, shortest: 1.2 }), { half: c, gate: g, wall: w } = CITY, top = 5.4;
  for (const s of [-1, 1]) {
    const bar = (a, b, y0, z0, y1, z1, hex, k) => m.box(s > 0 ? a : -b, y0, z0, s > 0 ? b : -a, y1, z1, hex, k);
    bar(g, c, 0, -w, .55, .2, C.deep); bar(g, c, .55, -w + .08, .75, .14, C.gold); bar(g + .1, c, .75, -.62, top, .02, 0xd9a24a, .92);
    bar(g, c, top, -.78, top + .24, .2, C.gold); bar(g, c, top + .24, -.95, top + .5, .36, C.teal); bar(g, c, top + .5, -.7, top + .66, .1, C.gold);
    for (let x = g + 3.1, i = 0; x + 3.4 < c; x += 4, i++) { // 墙面嵌宝：一格一色
      for (const [z, d] of [[.03, 1], [-.63, -1]]) m.niche(s * (x + 1.65), 1.15, z, d, 2.7, 3.7, [C.lapis, C.teal][i % 2], [C.crystal, C.rose][i % 2]);
      bar(x - .5, x - .2, .75, -.76, top, .16, C.gold);
    }
    for (let x = g + 3.5; x < c - 1; x += 1.6) m.bud(s * x, top + .66, -.3, .26, C.gold); // 墙头的宝珠
    bar(g + 2.6, c, .78, .7, .86, .78, C.gold); bar(g + 2.6, c, .3, .71, .36, .77, C.silver); for (let x = g + 2.6; x < c; x += 1.6) bar(x, x + .1, 0, .69, 1, .79, C.gold); // 栏楯
    bar(g, g + 2.4, 0, -w, .8, w, C.deep); bar(g + .08, g + 2.3, .8, -.72, 6.2, .72, C.silver); for (const y of [.8, 5.6]) bar(g + .02, g + 2.36, y, -.78, y + .22, .78, C.gold); // 门墩：银
    for (const [z, d] of [[.64, 1], [-.64, -1]]) m.niche(s * (g + 1.2), 1.15, z, d, 1.7, 4.2, C.lapis, C.crystal);
  }
  m.box(-g - 2.6, 6.2, -.95, g + 2.6, 6.75, .95, C.lapis); m.box(-g - 2.8, 6.75, -1.15, g + 2.8, 6.95, 1.15, C.gold); m.box(-g, 5.2, -.3, g, 5.5, .3, C.gold); m.box(-g, 5.5, -.18, g, 6.2, .18, C.silver);
  for (let x = -g - 2.4; x <= g + 2.41; x += .8) m.box(x - .14, 6.95, -1.7, x + .14, 7.3, 1.7, C.gold, .9);
  m.roof({ ex: g + 4, ez: 2.9, tx: g + .9, tz: .16, y0: 7.35, y1: 9.7, lift: .7, tile: C.teal, pitch: .55, steps: 3 });
  for (const x of [-1, 1]) m.bud(x * (g + .8), 9.75, 0, .4, C.gold);
  m.bud(0, 9.75, 0, .55);
  return m.done();
}
// 墙上的楼阁托座：「七重城上皆有樓閣臺觀」
const corbel = () => new Mould().lathe(0, 0, [[.52, 0, C.deep], [.52, .5, C.deep], [.46, .5, C.gold], [.46, 5.4, C.silver], [1, 5.8, C.gold], [1.5, 6.4, C.teal], [2.3, 6.9, C.gold], [2.75, 7, C.gold], [2.75, 7.25, C.gold], [0, 7.25, C.shell]], 8).done();

// 善法堂：真金堂基、琉璃屋顶、四门；立在地上的只有四角的柱子和中柱
function dharmaHall() {
  const m = new Mould({ refine: .2, shortest: 1.2 }), h = HALL.half, e = 6.1;
  m.box(-h - 2.2, 0, -h - 2.2, h + 2.2, .03, h + 2.2, C.lapis); m.box(-h - 1.7, 0, -h - 1.7, h + 1.7, .06, h + 1.7, C.gold);
  for (let i = -5; i <= 5; i++) { m.box(i * 2.1 - .03, .06, -h, i * 2.1 + .03, .066, h, 0x9a5a1c); m.box(-h, .06, i * 2.1 - .03, h, .066, i * 2.1 + .03, 0x9a5a1c); }
  for (let k = 0; k < 2; k++) for (let i = 0; i < 16; i++) { // 地上的莲花
    const a = (i + k / 2) / 16 * Math.PI * 2, r = k ? 2.5 : 3.4, P = (q, d) => [Math.cos(a + d) * q, .07 + k * .006, Math.sin(a + d) * q]; m.quad(P(r * .72, -.17), P(r, 0), P(r * .72, .17), P(1.2, 0), k ? C.shell : C.lapis);
  }
  for (const x of [-h, h]) for (const z of [-h, h]) {
    m.box(x - .6, 0, z - .6, x + .6, .5, z + .6, C.deep); m.box(x - .54, .5, z - .54, x + .54, .7, z + .54, C.gold);
    m.lathe(x, z, [[.5, .7, C.gold], [.56, .95, C.gold], [.4, 1.2, C.lapis], [.4, 2.8, C.lapis], [.46, 2.85, C.gold], [.46, 3.05, C.gold], [.38, 3.1, C.teal], [.36, 5, C.teal], [.5, 5.1, C.gold], [.8, 5.6, C.gold], [.8, e, C.gold]], 12);
  }
  for (let s = 0; s < 4; s++) { // 四面：额枋、斗栱、垂花门
    const put = (x0, y0, z0, x1, y1, z1, hex, k) => { const [a, b, c, d] = spin(s, x0, z0, x1, z1); m.box(a, y0, b, c, y1, d, hex, k); };
    put(-h, e - .5, h - .28, h, e, h + .28, C.gold); put(-h, e, h - .36, h, e + .55, h + .36, C.lapis); put(-h, e + .2, h - .4, h, e + .32, h + .4, C.gold);
    for (let i = -6; i <= 6; i++) { put(i * 1.75 - .16, e + .55, h - .8, i * 1.75 + .16, e + .85, h + .9, C.gold); put(i * 1.75 - .34, e + .75, h - .4, i * 1.75 + .34, e + 1, h + 1.3, i % 2 ? C.teal : C.ruby); }
    for (const x of [-3.2, 3.2]) { put(x - .22, 3.5, h - .22, x + .22, e - .5, h + .22, C.gold); put(x - .32, 3.2, h - .32, x + .32, 3.55, h + .32, C.crystal); put(x - .14, 2.95, h - .14, x + .14, 3.2, h + .14, C.gold); }
    put(-3, 4.7, h - .1, 3, 5.6, h + .1, C.lapis); for (const x of [-2, 2]) put(x - .55, 4.95, h - .13, x + .55, 5.35, h + .13, C.silver); put(-3, 4.55, h - .16, 3, 4.75, h + .16, C.gold); put(-2.98, 4.2, h - .08, -1.9, 4.55, h + .08, C.gold); put(1.9, 4.2, h - .08, 2.98, 4.55, h + .08, C.gold); put(-.95, 4.9, h - .15, .95, 5.45, h + .15, C.gold); put(-.8, 5, h - .18, .8, 5.35, h + .18, C.rose);
    for (let i = -4; i <= 4; i++) { // 上层：窗格透光，外面一圈栏楯
      put(i * 1.38 - .5, 11.2, 6.25, i * 1.38 + .5, 12.6, 6.4, i % 2 ? C.ruby : 0xffc766, i % 2 ? 1 : 2.1); put(i * 1.62 - .07, 10.9, 7, i * 1.62 + .07, 11.75, 7.14, C.gold);
    }
    put(-6.7, 11.65, 6.98, 6.7, 11.8, 7.16, C.gold); put(-6.7, 11.2, 6.98, 6.7, 11.28, 7.16, C.silver);
  }
  const y = e + 1; m.box(-h - .4, y, -h - .4, h + .4, y + .1, h + .4, C.lapis); // 天花：青琉璃，金格子
  for (let i = -5; i <= 5; i++) { m.box(i * 2.2 - .1, y - .22, -h, i * 2.2 + .1, y, h, C.gold); m.box(-h, y - .22, i * 2.2 - .1, h, y, i * 2.2 + .1, C.gold); }
  m.lathe(0, 0, [[3.4, y - .02, C.gold], [3.3, y - .3, C.gold], [2.9, y - .34, C.gold], [2.8, y - .26, C.deep], [0, y - .26, C.deep]], 24);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 12; i++) { const a = (i + k / 2) / 12 * Math.PI * 2, r = k ? 1.9 : 2.7, P = (q, d) => [Math.cos(a + d) * q, y - .3 - k * .06, Math.sin(a + d) * q]; m.quad(P(.6, 0), P(r * .72, .24), P(r, 0), P(r * .72, -.24), k ? C.shell : C.rose); }
  m.roof({ ex: h + 3, ez: h + 3, tx: 7, tz: 7, y0: y + .35, y1: 10.9, lift: 1.1 });
  m.box(-6.9, 10.4, -6.9, 6.9, 10.95, 6.9, C.gold); m.box(-6.3, 10.9, -6.3, 6.3, 13, 6.3, C.shell); m.box(-6.8, 13, -6.8, 6.8, 13.35, 6.8, C.lapis);
  m.roof({ ex: 8.8, ez: 8.8, tx: .8, tz: .8, y0: 13.5, y1: 19.6, lift: 1, steps: 6 });
  m.lathe(0, 0, [[1.1, 19.4, C.gold], [1.3, 19.8, C.gold], [.6, 20.2, C.gold], [1.05, 20.6, C.shell], [.5, 21, C.gold], [.75, 21.6, C.crystal], [.55, 22.3, C.crystal], [.12, 22.7, C.gold], [.001, 24, C.gold]], 12);
  return m.done();
}
// 帝释座，靠着中柱；整个在 HALL.pillar 的圆里
const throne = () => new Mould().lathe(0, .42, [[.72, 0, C.deep], [.74, .12, C.gold], [.55, .3, C.lapis], [.55, .42, C.ruby], [.76, .62, C.gold], [.72, .7, C.crystal], [.6, .82, C.rose], [.001, .86, C.rose]], 16, .03)
  .box(-.62, .8, -.12, .62, 1.9, .02, C.gold).box(-.5, .92, .02, .5, 1.8, .04, C.deep).box(-.2, 1.15, .04, .2, 1.6, .07, C.gold).lathe(0, -.05, [[.62, 1.9, C.gold], [.4, 2.15, C.gold], [.001, 2.45, C.gold]], 4).done();

const cushion = () => new Mould().lathe(0, 0, [[.62, 0, C.gold], [.7, .06, C.gold], [.52, .1, C.gold], [.66, .15, C.ruby], [.6, .25, C.ruby], [.3, .28, 0xe9a27c], [.001, .28, 0xe9a27c]], 12).done();
function palaceBody() { // 帝释宫的台基和内殿；廊柱、屋顶用现成的 pavilion
  const m = new Mould(), { hw, hd } = PALACE;
  m.box(-hw, 0, -hd, hw, .35, hd - 1, C.deep); m.box(-hw + .1, .35, -hd + .1, hw - .1, .8, hd - 1.1, C.shell); m.box(-hw, .8, -hd, hw, 1, hd - 1, C.gold);
  for (let i = 0; i < 5; i++) m.box(-4.5, 0, hd - 1 + i * .2, 4.5, 1 - (i + 1) * .167, hd - .8 + i * .2, i % 2 ? C.gold : C.shell);
  m.box(-6.2, 1, -3.8, 6.2, 6.4, 3, 0xd9a24a); m.box(-6.35, 6.4, -3.95, 6.35, 6.9, 3.15, C.lapis);
  for (let i = -2; i <= 2; i++) {
    const x = i * 2.4; m.box(x - .95, 1.05, 3, x + .95, i ? 5.2 : 5.6, 3.1, i ? C.lapis : C.silver);
    if (!i) m.box(-.05, 1.05, 3.1, .05, 5.6, 3.18, C.gold); else for (let k = 0; k < 3; k++) m.box(x - .75 + k * .52, 1.9, 3.1, x - .25 + k * .52, 4.9, 3.16, 0xffbe58, 1.45);
    if (i) for (let k = 0; k < 6; k++) m.box(x - .8, 1.95 + k * .56, 3.12, x + .8, 2.03 + k * .56, 3.2, C.gold);
    for (const q of [x - 1.05, x + 1.05]) m.box(q - .07, 1, 2.98, q + .07, 6, 3.2, C.ruby);
  }
  return m.done();
}

// 石垛：「其垛柔軟，軟若天衣」，所以做成叠起来的圆垫，不做成有棱角的石头
const STONES = { east: [C.gold, 0xf0d9a0, C.gold, 0xe8c070], south: [C.ruby, C.gold, C.teal, C.lapis, C.shell, C.agate, C.crystal], west: [C.gold, C.lapis, 0xf0d9a0, C.ruby, C.gold, C.crystal], north: [C.shell, 0xffffff, C.shell, 0xf6dfe2] };
function stoneStack(key) {
  const list = STONES[key], n = key === 'south' ? 7 : 5, h = 1.7 / n, rows = [[STONE_R - .15, 0, C.gold]];
  for (let i = 0; i < n; i++) { const y = i * h, r = STONE_R - .1 - i * (.85 / n), hex = list[i % list.length]; rows.push([r, y + h * .12, C.gold], [r + .06, y + h * .35, hex], [r + .06, y + h * .7, hex], [r - .06, y + h, hex]); }
  rows.push([rows.at(-1)[0] - .35, 1.78, list[1]], [.001, 1.84, list[1]]); return new Mould().lathe(0, 0, rows, 20).done();
}
function parasol() { // 宝盖，悬在石垛上空：两层素绢、金缘、垂珠
  const silk = 0xf3e4cf, m = new Mould({ ground: null }).lathe(0, 0, [[1.5, 0, C.gold], [1.56, .1, C.gold], [1.5, .2, C.lapis], [1.46, .26, C.gold], [1.2, .5, silk], [.72, .68, silk], [.7, .74, C.gold], [.74, .92, C.gold], [.6, 1.08, silk], [.2, 1.26, silk], [.16, 1.34, C.gold], [.24, 1.5, C.crystal], [.05, 1.7, C.gold], [.001, 2.1, C.gold]], 20);
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, x = Math.cos(a) * 1.5, z = Math.sin(a) * 1.5, l = i % 5 ? .34 : .7; m.box(x - .012, -l, z - .012, x + .012, 0, z + .012, C.gold); m.lathe(x, z, [[.001, -l - .1, C.shell], [.05, -l - .02, i % 5 ? C.shell : C.gold], [.001, -l + .08, C.shell]], 4); }
  return m.done();
}

// 池、龙宫的水坑：「七重寶塹周匝砌廁」，一层一层往下收，一层一色
function basin(half, depth, floor) {
  const m = new Mould({ ground: null }), hue = [C.gold, C.silver, C.lapis, C.crystal, C.ruby, C.agate, C.shell], n = 4;
  for (let i = 0; i < n; i++) {
    const a = half - i * .42, b = a - .42, y = -i * depth / n, q = y - depth / n;
    for (let s = 0; s < 4; s++) { m.quad(face(s, a, a, q), face(s, -a, a, q), face(s, -a, a, y), face(s, a, a, y), hue[(i * 2) % 7]); m.quad(face(s, -a, a, q), face(s, a, a, q), face(s, b, b, q), face(s, -b, b, q), hue[(i * 2 + 1) % 7]); }
  }
  const r = half - n * .42; m.quad([-r, -depth, r], [r, -depth, r], [r, -depth, -r], [-r, -depth, -r], floor); return m;
}
function railing(m, x0, z0, x1, z1) { // 池边、龙宫边的栏楯
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.5)), X = Math.min(x0, x1), Z = Math.min(z0, z1), dx = Math.abs(x1 - x0), dz = Math.abs(z1 - z0);
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; m.box(x - .08, 0, z - .08, x + .08, .95, z + .08, C.gold); m.bud(x, .95, z, .1); }
  for (const [w, lo, hi, hex] of [[.05, .74, .84, C.gold], [.03, .3, .36, C.silver], [.03, .5, .56, C.silver]]) m.box(X - w, lo, Z - w, X + dx + w, hi, Z + dz + w, hex);
}
function nandaPool() {
  const h = POOL.half, m = basin(h - .5, 1.7, 0xd9b568), a = h - .25;
  for (const s of [-1, 1]) for (const e of [-1, 1]) { railing(m, s * 2.2, e * a, s * a, e * a); railing(m, e * a, s * 2.2, e * a, s * a); }
  for (let s = 0; s < 4; s++) for (let i = 0; i < 8; i++) { const z = h - .5 - i * .32, [p, q, r, t] = spin(s, -1.9, z - .32, 1.9, z); m.box(p, -1.8, q, r, -i * .21 - .12, t, i % 2 ? C.gold : C.shell); } // 四面梯陛
  return m.done();
}
function nagaCourt() {
  const h = NAGA.half, m = basin(h - .5, 1.5, C.deep), a = h - .25;
  for (const s of [-1, 1]) { railing(m, -a, s * a, a, s * a); railing(m, s * a, -a, s * a, a); }
  m.box(-5, -1.5, -4, 5, -.1, 4, C.crystal); m.box(-5.15, -.1, -4.15, 5.15, .15, 4.15, C.silver); m.box(-4.6, .15, -3.6, 4.6, .5, 3.6, C.teal);
  return m.done();
}

// 平台外缘：须弥四面各一宝（长阿含十八：北金、东银、西水精、南琉璃），一层层没进云里
function skirt() {
  const m = new Mould({ ground: null, refine: 0 }), side = [0x3f78b8, C.silver, C.gold, 0xb5dfe8], N = 24, step = RIM * 2 / N;
  const rows = [[RIM, 0], [RIM + .5, -.3], [RIM + .5, -1], [RIM - .2, -1.4], [RIM - .2, -3], [RIM + 2, -3.6], [RIM + 2, -4.2], [RIM + 1.4, -4.6], [RIM + 1.4, -7.5], [RIM + 5, -8.4], [RIM + 5, -16]];
  for (let s = 0; s < 4; s++) for (let i = 0; i < N; i++) {
    const u0 = i / N * 2 - 1, u1 = (i + 1) / N * 2 - 1; if (s === 1 && -u0 * RIM > LANE0 && -u1 * RIM < LANE1) continue; // 宝阶的缺口
    for (let j = 1; j < rows.length; j++) { const [a, y] = rows[j - 1], [b, q] = rows[j]; m.quad(face(s, u0 * b, b, q), face(s, u1 * b, b, q), face(s, u1 * a, a, y), face(s, u0 * a, a, y), j % 4 === 1 ? C.gold : side[s], i % 2 ? 1 : .9); }
  }
  const gem = [C.shell, C.lapis, C.lapis, C.teal];
  for (let s = 0; s < 4; s++) for (let i = 0; i < N; i++) { // 每一格嵌一块宝
    const u = ((i + .5) / N * 2 - 1) * RIM; if (s === 1 && -u > LANE0 - step && -u < LANE1 + step) continue;
    for (const [q, y0, y1, w] of [[RIM - .14, -2.8, -1.6, 2.9], [RIM + 1.46, -7, -5, 3.1]]) { const mid = (y0 + y1) / 2, d = (y1 - y0) / 2, P = (a, b, o) => face(s, u + a * w, q + o, mid + b * d); m.quad(P(-1, -1, 0), P(1, -1, 0), P(1, 1, 0), P(-1, 1, 0), C.gold); m.quad(P(-.93, -.8, .03), P(.93, -.8, .03), P(.93, .8, .03), P(-.93, .8, .03), gem[s]); m.quad(P(-.3, 0, .06), P(0, -.62, .06), P(.3, 0, .06), P(0, .62, .06), C.rose); }
  }
  for (const [z0, z1, edge, d] of [[LANE0 - step, LANE0, LANE0, .02], [LANE1, LANE1 + step, LANE1, -.02]]) {
    m.box(G, -16, z0, RIM + .5, -.02, z1, side[1]);
    for (const [y0, y1, hex] of [[-1, -.3, C.gold], [-2.8, -1.4, C.lapis], [-4.2, -3.6, C.gold], [-7, -4.8, C.lapis], [-8.4, -7.6, C.gold]]) { m.quad([G, y0, edge + d], [RIM + .5, y0, edge + d], [RIM + .5, y1, edge + d], [G, y1, edge + d], hex); m.box(RIM + .4, y0, z0, RIM + .6, y1, z1, hex); }
  }
  m.quad([G, -16, LANE1], [G, -16, LANE0], [G, 0, LANE0], [G, 0, LANE1], side[1]); // 宝阶顶端底下的石座：封住地面收边的地方
  for (const [y0, y1, hex] of [[-1.6, -1, C.gold], [-2.8, -1.9, C.lapis], [-4.2, -3.6, C.gold], [-7, -4.8, C.lapis], [-8.4, -7.6, C.gold]]) m.quad([G + .02, y0, LANE1], [G + .02, y0, LANE0], [G + .02, y1, LANE0], [G + .02, y1, LANE1], hex);
  for (let i = 0; i < 14; i++) m.box(-SOUTH, -16, RIM + i * .5, SOUTH, -(i + 1) * .17, RIM + (i + 1) * .5, i % 2 ? C.shell : 0xe6d3ad); // 南边来的阶道，下到须弥山
  return m.done();
}
function fence(plain) { // 平台边的栏楯，一段 4 米：金栏银桄
  const m = new Mould({ refine: 0 }); if (plain) { for (const [y0, y1, hex] of [[0, .14, C.shell], [.95, 1.07, C.gold], [.62, .68, C.silver]]) m.quad([-2, y0, 0], [2, y0, 0], [2, y1, 0], [-2, y1, 0], hex); m.lathe(-2, 0, [[.16, 0, C.gold], [.14, 1.2, C.gold], [.001, 1.64, C.crystal]], 4); return m.done(); }
  m.box(-2, 0, -.14, 2, .14, .14, C.shell); m.box(-2, .95, -.07, 2, 1.07, .07, C.gold); m.box(-2, .62, -.04, 2, .68, .04, C.silver);
  m.box(-2.13, 0, -.13, -1.87, 1.2, .13, C.gold); m.lathe(-2, 0, [[.09, 1.2, C.gold], [.18, 1.34, C.crystal], [.001, 1.64, C.crystal]], 5); for (let x = -1.33; x < 2; x += .667) m.box(x - .03, .14, -.03, x + .03, .95, .03, C.silver); return m.done();
}

// ---------- 树：干和叶分两个 mesh，照经的配对上色 ----------
function treeTrunk() {
  const m = new Mould({ refine: 0 }); m.tube([V(0, 0, 0), V(.05, .8, .02), V(-.04, 1.9, .05), V(.05, 3, 0), V(0, 4.4, 0)], [.24, .17, .14, .1, .03], 0xffffff, 5);
  for (let i = 0; i < 5; i++) { const a = i * 2.4, y = 1.9 + i * .38; m.tube([V(0, y, 0), V(Math.cos(a) * 1.05, y + .75, Math.sin(a) * 1.05)], [.08, .02], 0xffffff, 3); } return m.done();
}
function tuft(m, c, r, flat, count, base, grow = 1) { // 一簇叶：朝外的菱形叶片，里深外亮
  for (let i = 0; i < count; i++) {
    const y = 1 - (i + .5) / count * 2, q = Math.sqrt(1 - y * y), a = i * 2.39996 + rnd() * .5, d = V(Math.cos(a) * q, y * flat, Math.sin(a) * q), p = d.clone().multiplyScalar(r * span(.72, 1.05)).add(c), s = r * span(.36, .52) * grow;
    const u = V(-Math.sin(a), span(-.3, .3), Math.cos(a)).normalize(), v = V(Math.cos(a) * .8, span(-.75, .1), Math.sin(a) * .8).normalize(), k = base * (.62 + .45 * (y * .5 + .5) + span(-.1, .12)), w = d.multiplyScalar(s * .22), t = (o) => [o.x, o.y, o.z];
    const from = m.n.length; m.quad(t(p.clone().addScaledVector(v, -s)), t(p.clone().addScaledVector(u, s * .55).add(w)), t(p.clone().addScaledVector(v, s)), t(p.clone().addScaledVector(u, -s * .55).add(w)), [k, k, k]);
    const out = p.clone().sub(c).normalize(); for (let j = from; j < m.n.length; j += 3) { m.n[j] = out.x; m.n[j + 1] = out.y; m.n[j + 2] = out.z; } // 法线从簇心朝外：一团一团地受光，不像碎片
  }
}
function treeCrown(leaves = 23, grow = 1) { seed = 11; const m = new Mould(false); for (const [x, y, z, r] of [[0, 4.7, 0, .95], [.95, 3.7, .2, .9], [-.75, 3.95, .7, .85], [-.35, 3.4, -.95, .9], [.55, 4.1, -.75, .75], [-1.05, 3.15, -.1, .7], [.2, 3.2, 1.05, .75]]) tuft(m, V(x, y, z), r, .62, leaves, 1, grow); return m.done(); }

// 昼度树：「圍七由旬，高百由旬，枝葉四布五十由旬」，高 : 向四面伸出 = 2 : 1；「花葉繁茂如大寶雲」，树冠做成一层层的云
export const CROWN = { height: 36, reach: 18 };
function dayTree() {
  seed = 23; const m = new Mould(), clouds = [], bark = 0xa9713d, top = CROWN.height;
  m.tube([V(0, 0, 0), V(.1, 1.2, 0), V(-.2, 4, .2), V(.4, 9, -.2), V(-.2, 15, .3), V(.2, 22, 0), V(0, 29, 0)], [TREE.r - .12, 1.35, 1.1, .95, .75, .45, .12], bark, 12);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; m.tube([V(Math.cos(a) * .7, 2.4, Math.sin(a) * .7), V(Math.cos(a) * 1.25, .9, Math.sin(a) * 1.25), V(Math.cos(a + .15) * 1.62, .06, Math.sin(a + .15) * 1.62)], [.4, .42, .2], bark, 6); }
  [[8, .92, 7], [13.5, .8, 7], [19, .64, 6], [24.5, .44, 5], [29.5, .22, 3]].forEach(([y, wide, n], t) => { for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + t * .8 + span(-.2, .2), R = CROWN.reach * wide * span(.78, 1), h = y + span(-1, 1.2), dir = V(Math.cos(a), 0, Math.sin(a)), bend = V(-dir.z, 0, dir.x).multiplyScalar(span(-1.4, 1.4)), out = (k) => dir.clone().multiplyScalar(R * k);
    m.tube([V(0, y - 2.4, 0), out(.3).add(bend).setY(y - .6), out(.62).addScaledVector(bend, .6).setY(h - .2), out(.9).setY(h + .7)], [.5 - t * .07, .34 - t * .045, .2 - t * .025, .05], bark, 6);
    for (const [k, s, dy] of [[.94, 2.5, 1.2], [.66, 3, 1.5], [.4, 2.5, 1.7]]) { const p = out(k).addScaledVector(bend, .5); clouds.push([p.x + span(-.6, .6), h + dy, p.z + span(-.6, .6), s * span(.85, 1.15)]); }
    const b = a + span(.24, .34); clouds.push([Math.cos(b) * R * .78, h + .9, Math.sin(b) * R * .78, 2.1 * span(.85, 1.2)]);
  } });
  clouds.push([0, top - 3.5, 0, 3], [1.6, top - 5.2, 1, 2.4], [-1.7, top - 5, -.8, 2.4]);
  return { wood: m.done(), clouds };
}
function cloudTuft(leaves = 72, grow = 1) { seed = 31; const m = new Mould(false); tuft(m, V(0, 0, 0), 1, .5, leaves, 1, grow); tuft(m, V(0, 0, 0), .72, .45, Math.round(leaves * .3), .6, grow); return m.done(); }
function blossom() { // 贴地的花：不过膝
  const m = new Mould(false);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, P = (r, y, d) => [Math.cos(a + d) * r, y, Math.sin(a + d) * r]; m.quad(P(.02, .17, 0), P(.16, .215, .6), P(.26, .19, 0), P(.16, .215, -.6), [1, 1, 1]); }
  for (let i = 0; i < 3; i++) { const P = (k) => [Math.cos(k * 2.094) * .07, .2, Math.sin(k * 2.094) * .07]; m.tri(P(i + 1), P(i), [0, .27, 0], [1.1, .75, .25]); } // 花心
  return m.done();
}

// 每棵树、每朵花站在哪
function planting(low) {
  const trees = [], flowers = [], c = CITY.half, k = low ? .5 : 1, add = (x, z, s, pair) => trees.push({ x, z, s, r: rnd() * 6.3, pair });
  seed = 77;
  for (let s = 0; s < 4; s++) for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const [x, , z] = face(s, e * (CITY.gate + 5 + i * 5.4), c + .45, 0); add(x, z, 1.02 + (i % 2) * .16, TREES[(i + (e > 0 ? 1 : 0)) % 2]); } // 城墙外的行树，树干在墙的厚度里；一棵金、一棵银
  const grove = { east: [0, 4, 0, 5], south: [0, 1, 2, 3, 4, 5, 6], west: [2, 3, 6, 1], north: [6, 6, 1, 6] };
  for (const [key, g] of Object.entries(GARDENS)) for (let i = 0; i < 16; i++) { // 园后的树林：前低后高
    const back = i % 2, u = -GARDEN_HALF - 3 + i * 2.35 + span(-.5, .5), v = G + (back ? span(6, 8.5) : span(2.2, 3.6)), s = back ? span(1.9, 2.4) : span(1.25, 1.6);
    if ((key === 'south' || key === 'north') && Math.abs(u) < SOUTH + 2.4 || key === 'east' && u > LANE0 - 3.5) continue;
    add(g.x ? Math.sign(g.x) * v : u, g.x ? u : Math.sign(g.z) * v, s, TREES[grove[key][i % grove[key].length]]);
  }
  for (const [sx, sz, n] of [[1, 1, 7], [1, -1, 7], [-1, 1, 7], [-1, -1, 5]]) for (let i = 0; i < n; i++) { // 四角几棵；中间留白，看得到云和远处的宫殿
    const o = Math.abs(i - (n - 1) / 2) * 8, v = G + span(3, 7), w = G - o + 2; add(sx * (i % 2 ? v : w), sz * (i % 2 ? w : v), span(1.4, 2), TREES[(i * 3 + sx + 1) % 7]);
  }
  const plant = (x, z, hex, s) => { if (roadGap(x, z) > .35) flowers.push([x, z, s, hex]); };
  const beds = { east: [0xf2b45c, 0xe8794a, 0xfff0d0], south: [0xe85d75, 0xf6c34a, 0x6fb7e8, 0xffffff, 0xa98be0, 0x66c7a4], west: [0x7ea8f0, 0xbfe4f5, 0xf3d27a], north: [0xffd2dc, 0xffffff, 0xf59bb4] };
  for (const [key, g] of Object.entries(GARDENS)) {
    const bed = beds[key], n = 42 * k;
    for (const s of [-1, 1]) for (let ring = 0; ring < 5; ring++) for (let i = 0; i < n; i++) { // 每座石垛外面几圈花
      const a = (i + rnd() * .6) / n * Math.PI * 2, R = 2.7 + ring * .46; if (Math.sin(a * 2 + ring * .5) < -.55) continue;
      plant((g.x || s * STONE_OFF) + Math.cos(a) * R, (g.z || s * STONE_OFF) + Math.sin(a) * R, bed[(ring + (i % 7 === 0 ? 1 : 0)) % bed.length], span(.9, 1.35));
    }
    for (let i = 0; i < 90 * k; i++) { const u = i / (90 * k) * 4, r = GARDEN_HALF - 1.9 + span(-.5, .5), [x, , z] = face(Math.floor(u) % 4, (u % 1 * 2 - 1) * r, r, 0); plant(g.x + x, g.z + z, bed[i % bed.length], span(.8, 1.3)); }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let ring = 0; ring < 3; ring++) { const n = (18 + ring * 14) * k; for (let i = 0; i < n; i++) { // 城里四角的花坛：同心的三圈，中间留空
    const a = i / n * Math.PI * 2, R = (2 + ring * 1.9) * (1 + .1 * Math.cos(a * 8)); plant(sx * 28.5 + Math.cos(a) * R, sz * 28.5 + Math.sin(a) * R, [0xfff6e0, 0x79b4ea, 0xf2a9b8][ring], 1.15); } }
  const reach = (x, z) => Math.max(Math.abs(x), Math.abs(z)), clear = (x, z) => reach(x, z) > c + 2.5 && reach(x, z) < G - 1 && [POOL, NAGA].every((p) => reach(x - p.x, z - p.z) > p.half + .3);
  for (const [p, bed] of [[POOL, beds.south], [NAGA, beds.west]]) for (let i = 0; i < 200 * k; i++) { // 池边、龙宫外一圈：「其池四面復有園林」
    const u = i / (200 * k) * 4, r = p.half + 1.3 + span(-.7, .7), [x, , z] = face(Math.floor(u) % 4, (u % 1 * 2 - 1) * r, r, 0); if (Math.sin(u * 14) > -.35 && Math.abs(u % 1 - .5) > .13) plant(p.x + x, p.z + z, bed[Math.floor(u * 5) % bed.length], span(.9, 1.4)); }
  for (let i = 0; i < 110 * k; i++) { const x0 = span(-80, 80), z0 = span(-80, 80), hex = [0xffffff, 0xf7d98a, 0xf3b6c4, 0x9cc7f2][i % 4]; // 城外软地上的花丛：成片，不均匀铺
    for (let j = 0; j < 14; j++) { const x = x0 + span(-1.6, 1.6), z = z0 + span(-1, 1); if (clear(x, z)) plant(x, z, hex, span(.9, 1.4)); } }
  return { trees, flowers };
}

export async function buildScene({ scene, renderer, lowPower, signal }) {
  const kit = new Map();
  await Promise.all(PARTS.map(async (n) => { const r = await fetch(`/models/sutra-${n}.bin`, { signal }); if (!r.ok) throw new Error('Scene HTTP ' + r.status); for (const [k, v] of unpack(await r.arrayBuffer())) kit.set(k, v.geometry); }));
  const fine = createFinish({ renderer, lowPower, signal }), rough = createFinish({ lowPower: true }); fin = fine;
  const thin = (make, cell) => { fin = rough; const g = coarse(make(), cell); fin = fine; return fine.polish(g, { shade: 0 }); }; // 远处的粗版本：从没有倒角的来并点
  for (const [k, g] of kit) { kit.set(k, fine.polish(g, { refine: 0 })); await fine.rest(); }
  signal?.throwIfAborted();
  const peek = { value: new T.Vector4() }, clock = { value: 0 }, swaps = createSwaps(), stairs = await buildStairs({ lowPower, signal, sea: CLOUD_Y, peek });
  const { trees, flowers } = planting(lowPower), tex = { noise: noiseTexture(), net: netTexture(), dot: softDot(), plan: planTexture(lowPower ? 256 : 512, trees) }, near = contactMap({ x0: -RIM, x1: RIM, z0: -RIM, z1: RIM }, standing(trees), lowPower ? 384 : 768); tex.near = near.map;
  const mat = materials(tex, peek, clock, near.area), root = new T.Group(); root.name = 'trayastrimsa'; scene.add(root);

  await fin.rest();
  // 天光：四面八方来的柔光，从下往上也有一点暖（日月在下面），没有太阳的影子
  const sky = heavens(tex, clock), soft = new T.DirectionalLight(0xfff3dc, 2.1); soft.position.set(-.35, 1, .55);
  root.add(sky.dome, sky.sea, new T.HemisphereLight(0xf3f8ff, 0xf0cfa0, 1.05), soft);
  const look = { background: scene.background, fog: scene.fog, environment: scene.environment, environmentIntensity: scene.environmentIntensity }; let env = null;
  scene.background = null; scene.fog = new T.FogExp2(0xd9e4ea, .0038);
  if (renderer) {
    renderer.shadowMap.enabled = false; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1;
    env = fine.reflections({ zenith: 0x3f6fb4, sky: 0xb4d3e6, horizon: 0xf6e9d2, ground: 0xc79a55, light: [-.35, .75, .55] }); scene.environment = env.texture; scene.environmentIntensity = .8;
  }

  // ---- 放东西 ----
  const add = (name, geometry, material, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) => { const m = new T.Mesh(geometry, material); m.name = name; m.position.set(x, y, z); m.scale.set(sx, sy, sz); root.add(m); return m; };
  const pose = new T.Object3D();
  const many = (name, geometry, material, rows, tint) => { // rows: [x, y, z, 转角, sx, sy, sz]
    const m = new T.InstancedMesh(geometry, material, rows.length); m.name = name;
    rows.forEach(([x, y, z, ry = 0, sx = 1, sy = sx, sz = sx], i) => { pose.position.set(x, y, z); pose.rotation.set(0, ry, 0); pose.scale.set(sx, sy, sz); pose.updateMatrix(); m.setMatrixAt(i, pose.matrix); if (tint) m.setColorAt(i, tone.setHex(tint[i])); });
    m.computeBoundingSphere(); root.add(m); return m;
  };

  // 近处画细的 fine，离访客 r 米以外换粗的 plain；没有 plain 的远了就不画。手机的圈小一点
  const swap = (name, fine, plain, material, rows, r, tint) => {
    const near = r * (lowPower ? .55 : 1); swaps.near(many(name, fine, material, rows, tint), near); if (plain) swaps.far(many(name + '-far', plain, material, rows, tint), near);
  };

  // 地：池、龙宫是挖下去的，宝阶那一段空出来
  const V2 = ([x, y]) => new T.Vector2(x, y), land = new T.Shape([[-RIM, -RIM], [RIM, -RIM], [RIM, -LANE1], [G, -LANE1], [G, -LANE0], [RIM, -LANE0], [RIM, RIM], [-RIM, RIM]].map(V2));
  for (const p of [POOL, NAGA]) { const h = p.half - .5; land.holes.push(new T.Path([[-h, -h], [-h, h], [h, h], [h, -h]].map(([a, b]) => V2([p.x + a, -p.z + b])))); }
  add('ground', new T.ShapeGeometry(land).rotateX(-Math.PI / 2), mat.ground); add('skirt', skirt(), mat.stone);
  const rails = [], e = G + .45, side = Math.PI / 2; // 平台边的栏楯
  for (let u = -G + 2; u < G; u += 4) { if (Math.abs(u) > SOUTH + 1) rails.push([u, 0, e], [u, 0, -e]); rails.push([-e, 0, u, side]); if (u + 2 < LANE0 || u - 2 > LANE1) rails.push([e, 0, u, side]); }
  for (const s of [-1, 1]) for (const z of [G + 2.8, G + 6.8]) rails.push([s * (SOUTH + .4), 0, z, side]);
  rails.push([e, 0, (LANE0 + 16) / 2, side, (LANE0 - 16) / 4.3, 1, 1]); // 接到宝阶的望柱
  swap('rim-rail', fence(), fence(true), mat.stone, rails, 34);

  await fin.rest();
  // 善见城
  const c = CITY.half, turn = [0, 1, 2, 3].map((k) => k * side), towers = [];
  swap('city-wall', cityside(), thin(cityside, .4), mat.stone, turn.map((a) => [Math.sin(a) * c, 0, Math.cos(a) * c, a]), 62);
  for (const s of [-1, 1]) for (const f of [-1, 1]) towers.push([s * (c - .4), f * (c - .4), 1.12], [s * c, f * 22.4, .8], [f * 22.4, s * c, .8]);
  many('wall-corbel', corbel(), mat.stone, towers.map(([x, z, k]) => [x, 0, z])); const kiosk = kit.get('mandapa'), kioskFar = thin(() => kiosk, .34); swap('wall-tower', share(kiosk), kioskFar, mat.stone, towers.map(([x, z, k]) => [x, 7.25, z, 0, k]), 34);

  await fin.rest();
  // 善法堂：中柱、帝释座，左右各十六座（四门之间的走道空着）
  swap('hall', dharmaHall(), thin(dharmaHall, .7), mat.stone, [[HALL.x, 0, HALL.z]], 58); add('hall-pillar', kit.get('gemPillar'), mat.stone, HALL.x, .05, HALL.z - .36, .95, .74); add('throne', throne(), mat.stone, HALL.x, .06, HALL.z);
  await fin.rest();
  const seats = seatSpots();
  swap('seats', cushion(), thin(cushion, .3), mat.stone, seats, 30);
  await fin.rest();
  // 帝释宫
  add('palace', palaceBody(), mat.stone, PALACE.x, 0, PALACE.z); swap('palace-roof', kit.get('pavilion'), thin(() => kit.get('pavilion'), .16), mat.stone, [[PALACE.x, 1, PALACE.z - .3, 0, 1.95, 1.5, 2.15]], 46); add('palace-crest', kit.get('royalCrest'), mat.stone, PALACE.x, 13.2, PALACE.z - .3, 1.25);

  await fin.rest();
  // 罗网：堂的四面、城的四门；只在头顶以上
  const web = { position: [], normal: [], uv: [], index: [] };
  const sheet = (len, h, x, y, z, ry) => {
    const g = new T.PlaneGeometry(len, h).rotateY(ry).translate(x, y, z), uv = g.attributes.uv, o = web.position.length / 3;
    for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * len / .7, uv.getY(i) * h / .7);
    for (const k of ['position', 'normal', 'uv']) web[k].push(...g.attributes[k].array); web.index.push(...[...g.index.array].map((i) => i + o));
  };
  for (const a of turn) { const S = Math.sin(a), K = Math.cos(a); for (const s of [-1, 1]) { const u = s * 6.9; sheet(7.2, 1.3, S * HALL.half + K * u, 4.95, K * HALL.half - S * u, a); } sheet(8, .9, S * c, 4.75, K * c, a); }
  const nets = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) nets.setAttribute(k, new T.BufferAttribute(new Float32Array(web[k]), k === 'uv' ? 2 : 3)); nets.setIndex(web.index); add('nets', nets, mat.net);

  await fin.rest();
  // 四园：石垛和悬着的宝盖
  const shades = []; for (const [k, g] of Object.entries(GARDENS)) { const at = [-1, 1].map((s) => (g.x ? [g.x, 0, s * STONE_OFF] : [s * STONE_OFF, 0, g.z])); many('stones-' + k, stoneStack(k), mat.stone, at); for (const p of at) shades.push([p[0], 4.3, p[2], 0, 1.1]); }
  const shade = many('parasols', parasol(), mat.stone, shades); swaps.near(shade, 60); swaps.far(many('parasols-far', thin(parasol, .3), mat.stone, shades), 60);
  await fin.rest();
  // 难陀池：五色的花
  const flat = (name, h, y, p) => add(name, new T.PlaneGeometry(h * 2, h * 2).rotateX(-side), mat.water, p.x, y, p.z);
  add('pool', nandaPool(), mat.stone, POOL.x, 0, POOL.z); flat('pool-water', POOL.half - 1.3, -.75, POOL); flat('naga-water', NAGA.half - 1, -.55, NAGA);
  seed = 41; const pads = [], hues = [0x6fa8ee, 0xf5cf57, 0xe75a5a, 0xffffff, 0xf0a3c8]; // 青黄赤白、红缥杂色
  for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 1.1 + Math.sqrt(i / 46) * 5.6, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.min(Math.abs(x), Math.abs(z)) < 1.4 && Math.max(Math.abs(x), Math.abs(z)) > 4.6) continue; pads.push([POOL.x + x, -.75, POOL.z + z, a, span(.75, 1.5)]); }
  swap('lotus', kit.get('lily'), thin(() => kit.get('lily'), .32), mat.stone, pads, 36, pads.map((_, i) => hues[i % 5]));
  await fin.rest();
  // 伊罗钵龙宫：水中的宫，四角有亭
  add('naga', nagaCourt(), mat.stone, NAGA.x, 0, NAGA.z); add('naga-palace', kit.get('residence2'), mat.stone, NAGA.x, .5, NAGA.z, 1.6, 1.75, 1.7);
  swap('naga-kiosk', share(kiosk), share(kioskFar), mat.stone, [-1, 1].flatMap((s) => [-1, 1].map((f) => [NAGA.x + s * 5.9, -.7, NAGA.z + f * 5.9, 0, .52, .72, .52])), 26);

  await fin.rest();
  // 树、昼度树、花
  const at = trees.map((t) => [t.x, 0, t.z, t.r, t.s]), day = dayTree();
  many('tree-trunk', treeTrunk(), mat.stone, at, trees.map((t) => t.pair[0])); swap('tree-crown', treeCrown(), treeCrown(9, 1.55), mat.leaf, at, 40, trees.map((t) => t.pair[1]));
  await fin.rest();
  add('day-tree', day.wood, mat.stone, TREE.x, 0, TREE.z); const leafy = cloudTuft(), plain = cloudTuft(30, 1.5); seed = 51;
  swap('day-tree-crown', leafy, plain, mat.leaf, day.clouds.map(([x, y, z, s]) => [TREE.x + x, y, TREE.z + z, rnd() * 6.3, s, s * .95]), 40, day.clouds.map(() => [0xe8604c, 0xf08a5a, 0xf5b46a, 0xe2506a, 0xf7c9a0][Math.floor(rnd() * 5)]));
  swap('flowers', blossom(), null, mat.flower, flowers.map(([x, z, s]) => [x, 0, z, rnd() * 6.3, s]), 58, flowers.map((f) => f[3]));

  root.add(stairs.group); // 三道宝阶
  // 访客的影子贴在哪里（ground-shadow.js）：宝阶的踏步；堂里的金地比外面高 6 厘米，外圈的青边 3 厘米
  const floor = (r, y) => ({ x0: HALL.x - HALL.half - r, x1: HALL.x + HALL.half + r, z0: HALL.z - HALL.half - r, z1: HALL.z + HALL.half + r, y });
  scene.userData.ground = { elevation, flights: [{ axis: 'x', from: STAIRS.x0, to: STAIRS.x1, y0: 0, y1: -STAIRS.drop, n: LAYOUT.STEPS }], pads: [floor(1.7, .06), floor(2.2, .03)] };
  await fin.rest();
  // 远处云上的诸天宫（经：其餘忉利天宮殿、諸小天宮；放在哪里是设计）
  const far = [[-20, -168, 3.6], [52, -158, 2.6], [-104, -146, 3], [-162, -40, 3.4], [-140, 104, 3.2], [-40, 162, 2.6], [150, -96, 3.4], [140, 116, 2.9]];
  ['residence1', 'residence5'].forEach((name, j) => many('far-' + name, thin(() => kit.get(name), .16), mat.stone, far.filter((_, i) => i % 2 === j).map(([x, z, s]) => [x, CLOUD_Y - .8, z, Math.atan2(-x, -z), s])));
  seed = 63; const puffs = []; for (const [x, z] of far) for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; puffs.push([x + Math.cos(a) * span(10, 15), CLOUD_Y + span(-.5, 1.6), z + Math.sin(a) * span(10, 15), span(8, 13)]); }
  for (let i = 0; i < (lowPower ? 36 : 72); i++) { const [x, , z] = face(i % 4, span(-112, 112), RIM + span(6, 26), 0), y = CLOUD_Y + span(-1, 2.2), s = span(7, 14); if (x > G && z > LANE0 - 12 && z < LANE1 + 12 && x < STAIRS.x1 + 12) continue; puffs.push([x, y, z, s]); }
  for (let i = 0; i < 16; i++) puffs.push([STAIRS.x1 + span(8, 26), CLOUD_Y + span(-.8, .8), span(LANE0 - 14, LANE1 + 14), span(5, 9)]);
  // 北边升上夜摩天的云路（设计）：一团团云接成宽阔的坡，越远越高、越窄
  seed = 17; const road = [], roadTint = []; for (let i = 0; i < 26; i++) { // 走远了向西弯，缓缓升高
    const t = i / 25, w = 5 - 2.6 * t, x = -34 * t * t, y = -3 + 2 * t + 15 * t * t, z = -90 - 88 * t;
    for (const s of [-1, 1]) { road.push([x + s * w * span(.8, 1.15), y + span(-.5, .4), z + span(-1.2, 1.2), rnd() * 6.3, span(5, 7.6) * (1 - .3 * t), span(3.6, 5) * (1 - .25 * t), span(4.6, 6.4) * (1 - .3 * t)]); roadTint.push([0xfff4e4, 0xf1f3fb, 0xffe9e2][(i + (s > 0 ? 1 : 0)) % 3]); }
  }
  many('north-road', cumulus(2), new T.MeshLambertMaterial({ color: 0xc4cad6, emissive: 0x5d6b8c, emissiveIntensity: .3 }), road, roadTint);
  root.add(billows(puffs, tex));

  await fin.rest();
  // 空中的宝珠和微光：头顶以上，慢慢浮动
  const dots = [], tints = [], bead = (x, y, z, hex) => { dots.push(x, y, z); tints.push(...rgb(hex)); }; seed = 88;
  for (const s of [-1, 1]) for (const v of [16, 24, 32]) { bead(s * 4.6, 4.2, v, 0xffe2a0); bead(v, 4.2, s * 4.6, 0xffe2a0); bead(-v, 4.2, s * 4.6, 0xffe2a0); }
  for (let i = 0; i < (lowPower ? 120 : 260); i++) bead(span(-82, 82), span(3, 17), span(-82, 82), [0xfff0c4, 0xffd0dc, 0xd4ecff][i % 3]);
  const motes = new T.BufferGeometry(); motes.setAttribute('position', new T.BufferAttribute(new Float32Array(dots), 3)); motes.setAttribute('color', new T.BufferAttribute(new Float32Array(tints), 3));
  const glow = new T.Points(motes, new T.PointsMaterial({ map: tex.dot, size: .55, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .8 })); glow.name = 'motes'; root.add(glow);

  const crowns = [HALL.x, 21.8, HALL.z, PALACE.x, 21, PALACE.z, NAGA.x, 12, NAGA.z, ...towers.flatMap(([x, z, k]) => [x, 7.6 + 5 * k, z])], halo = new T.BufferGeometry(); halo.setAttribute('position', new T.BufferAttribute(new Float32Array(crowns), 3)); // 宝顶的光
  const shine = new T.Points(halo, new T.PointsMaterial({ map: tex.dot, color: 0xffd890, size: 9, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .32 })); shine.name = 'halos'; root.add(shine);

  root.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; });
  root.updateMatrixWorld(true);
  const drift = (o, y) => { o.position.y = y; o.updateMatrix(); o.updateMatrixWorld(true); };

  return {
    root,
    update(tms, focus) {
      clock.value = tms * .001;
      if (focus) { peek.value.set(focus.x, focus.y, focus.z, 1); swaps.update(focus); stairs.update(focus); } else peek.value.w = 0;
      const a = ((Date.now() / 3600000 + 8) % 24 - 6) / 24 * Math.PI * 2; sky.sun.value.set(Math.cos(a), 0, Math.sin(a)); // 日绕须弥一圈是一天：早上在东，中午在南
      drift(glow, .35 * Math.sin(tms * .0004)); drift(shade, .08 * Math.sin(tms * .0009));
    },
    dispose() {
      stairs.dispose(); delete scene.userData.ground; root.removeFromParent(); root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); o.material?.dispose(); });
      for (const x of [...kit.values(), ...Object.values(tex), ...Object.values(mat)]) x.dispose();
      env?.dispose(); Object.assign(scene, look);
    },
  };
}
