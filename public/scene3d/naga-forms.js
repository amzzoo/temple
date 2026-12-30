// 静山寺 · 龙宫的建筑零件（#762）：近处的细节不靠面数，靠一张在 Blender 里做的浮雕贴图（naga-trim.webp：莲瓣、嵌宝、水纹、龙、卷草、瓦、四块龛板）。
// 一片平的四角面贴上一条，就有起伏、有凹处的暗、有包金；底色照顶点颜色，所以同一条可以是绀琉璃、砗磲、珊瑚。怎么做的：art/vista/naga_trim.py。
import * as T from '../vendor/three.module.min.js';
import { Mould } from './naga-parts.js';

export const BANDS = { petal: [8, 96], gems: [112, 64], wave: [184, 112], dragon: [304, 160], scroll: [472, 96], tile: [576, 160], panels: [744, 256] }; // 从上往下 [起点, 高]，像素；和 naga_trim.py 一样
const PX = 1024, NET = 2; // uv.y 从 2 到 3 是金交露（着色器里画的网），-1 是没有花纹
export const AMBER = 0xd98836; // 窗里的灯色
export const LOTUS = 0, BRANCH = 1, FISH = 2, WINDOW = 3; // 四块龛板

export class Relief extends Mould {
  constructor(soft) { super(soft); this.t = []; this.next = []; }
  v(a, n) { super.v(a, n); const q = this.next.shift(); this.t.push(q ? q[0] : 0, q ? q[1] : -1); }
  uv4([a, b, c, d], [A, B, D, E]) { // 四角面和四个贴图座标：左下、右下、右上、左上
    const flat = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 1e-5;
    if (!flat(a, b)) { this.next = [A, B, D]; this.tri(a, b, c); } if (!flat(c, d)) { this.next = [A, D, E]; this.tri(a, c, d); } this.next = []; return this;
  }
  // 只有一层、两面都看得到的（檐底、拱底、花瓣）：做个记号，faces() 再补反面。一般的形体只画正面，背面不上色
  thin(fn) { const k = this.m.length; fn(this); for (let i = k + 1; i < this.m.length; i += 3) this.m[i] += THIN; return this; }
  strip(q, band, u0, u1, v0 = 0, v1 = 1) { const [y, h] = BANDS[band], at = (u, v) => [u, (y + h * (1 - v)) / PX]; return this.uv4(q, [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]); }
  panel(q, k) { const e = .004; return this.strip(q, 'panels', k / 4 + e, (k + 1) / 4 - e, .015, .985); }
  net(q, cells) { return this.uv4(q, [[0, NET + 1], [cells, NET + 1], [cells, NET + .001], [0, NET + .001]]); }
  // 一条带子平着绕一圈盒子：band 的花样照高度等比，整朵整朵地接
  course(x0, z0, x1, z1, y0, y1, band, sides = 'sewn', out = 0) {
    for (const s of sides) {
      const [a, b] = { s: [[x0, z1], [x1, z1]], n: [[x1, z0], [x0, z0]], e: [[x1, z1], [x1, z0]], w: [[x0, z0], [x0, z1]] }[s], [ox, oz] = { s: [0, out], n: [0, -out], e: [out, 0], w: [-out, 0] }[s];
      const lay = () => this.strip([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0] + ox, y1, b[1] + oz], [a[0] + ox, y1, a[1] + oz]], band, 0, repeats(band, Math.hypot(b[0] - a[0], b[1] - a[1]), y1 - y0)); if (out > 0) this.thin(lay); else lay(); // 往外撇的，从上面看得到里面
    }
    return this;
  }
  // 圆筒上的一条
  drum(x, z, r0, y0, r1, y1, n, band, times = 0) {
    const w = times || Math.max(1, Math.round(repeats(band, (r0 + r1) * Math.PI, y1 - y0) * 4) / 4), P = (i, r, y) => { const a = i / n * Math.PI * 2; return [x + Math.sin(a) * r, y, z + Math.cos(a) * r]; };
    for (let i = 0; i < n; i++) this.strip([P(i, r0, y0), P(i + 1, r0, y0), P(i + 1, r1, y1), P(i, r1, y1)], band, i / n * w, (i + 1) / n * w); return this;
  }
  // 屋顶：檐口外伸、坡面内凹、檐角翘起；瓦是贴图，筒瓦顺着坡直直下来，被四条脊截断
  tiled({ x = 0, z = 0, ex, ez, tx, tz, y0, y1, lift = 1.4, steps = 4, tile = 'navy', soffit = 'agate', gem = 'coral', deep = .5, across = [-1, -.93, -.8, -.5, 0, .5, .8, .93, 1], ridge = .24, eaves = .48, open = null }) {
    const at = (s, u, v, up = 0) => { const hx = ex + (tx - ex) * v, hz = ez + (tz - ez) * v, k = Math.abs(u) ** 6 * (1 - v) ** 2, y = y0 + (y1 - y0) * v ** 1.5 + lift * k + up, o = 1 + .035 * k, [a, b] = [[u * hx * o, hz * o], [hx * o, -u * hz * o], [-u * hx * o, -hz * o], [-hx * o, u * hz * o]][s]; return [x + a, y, z + b]; };
    const [ty, th] = BANDS.tile, pitch = 7.6, far = (Math.min(ex - tx, ez - tz)) * eaves, rows = Math.max(1, Math.round(far / 2.3)), wide = far / rows / .75 * 8; // 檐底分几排，卷草照等比
    for (let s = 0; s < 4; s++) for (let i = 1; i < across.length; i++) {
      const a = across[i - 1], b = across[i], L = s % 2 ? ez : ex, l = s % 2 ? tz : tx, U = (u, v) => u * (L + (l - L) * v) / pitch, V = (e) => (ty + th * (e ? .02 : .98)) / PX;
      for (let j = 0; j < steps; j++) { const v0 = j / steps, v1 = (j + 1) / steps; this.ink(tile, 1.05 + .35 * v0).uv4([at(s, a, v0), at(s, b, v0), at(s, b, v1), at(s, a, v1)], [[U(a, v0), V(0)], [U(b, v0), V(0)], [U(b, v1), V(1)], [U(a, v1), V(1)]]); }
      const w = 7.2; this.ink(gem).strip([at(s, a, 0, -deep), at(s, b, 0, -deep), at(s, b, 0, .05), at(s, a, 0, .05)], 'gems', a * L / w, b * L / w); // 檐口：嵌宝的金边
      const under = (u, k) => { const p = at(s, u, eaves * k, 0), q = at(s, u, 0, -deep); p[1] = q[1] + (y0 - deep - .25 - q[1]) * k; return p; }, X = (u, k) => u * (L + (l - L) * eaves * k) / wide; // 檐底：卷草
      this.thin(() => { for (let k = 0; k < rows; k++) { const o = k / rows, i1 = (k + 1) / rows, [y, h] = BANDS.scroll; this.ink(soffit, .9).uv4([under(b, i1), under(a, i1), under(a, o), under(b, o)], [[X(b, i1), (y + h) / PX], [X(a, i1), (y + h) / PX], [X(a, o), y / PX], [X(b, o), y / PX]]); } });
    }
    for (let s = 0; s < 4; s++) { const p = Array.from({ length: 5 }, (_, i) => new T.Vector3(...at(s, 1, (i / 4) ** 1.3, ridge * .5))), tip = p[0].clone().sub(p[1]).setY(0).normalize(); p.unshift(p[0].clone().addScaledVector(tip, ridge * 1.6).add(new T.Vector3(0, ridge * 2.6, 0))); this.ink('gold').tube(p, [ridge * .15, ridge * .75, ridge, ridge * .9, ridge * .85, ridge * .8], 5); }
    const top = [0, 1, 2, 3].map((s) => at(s, 1, 1, .1)); this.ink('gold'); if (!open) return this.thin(() => this.quad(...top)); // open：[半宽 x, 半宽 z] 上面一重的墙；里面空着，抬头看得到天井
    const wall = top.map((p) => [x + Math.sign(p[0] - x) * open[0], p[1], z + Math.sign(p[2] - z) * open[1]]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.thin(() => this.quad(top[i], top[j], wall[j], wall[i])); } return this;
  }
  // 一段圆拱：两片拱脸、拱底、金边。cx 中心，w 半宽，y1 起拱的高，外框是方的：半宽 half、顶 top；厚 z0…z1
  arch(cx, w, y1, half, top, z0, z1, n = 12, face = 'lapis') {
    const c0 = Math.atan2(top - y1, half), k = Math.max(1, Math.round(n * c0 / Math.PI)), A = [...Array.from({ length: k }, (_, i) => c0 * i / k), ...Array.from({ length: n - 2 * k }, (_, i) => c0 + (Math.PI - 2 * c0) * i / (n - 2 * k)), ...Array.from({ length: k + 1 }, (_, i) => Math.PI - c0 + c0 * i / k)]; // 角上一定有一点，框才是满的
    const P = (a, q = 1) => [cx + Math.cos(a) * w * q, y1 + Math.sin(a) * w * q], O = (a) => { const c = Math.cos(a), s = Math.sin(a), e = Math.min(half / Math.max(Math.abs(c), 1e-6), (top - y1) / Math.max(s, 1e-6)); return [cx + c * e, y1 + s * e]; }, d = .05;
    for (let i = 0; i < n; i++) {
      const [a, b, c, e, g, h] = [P(A[i]), P(A[i + 1]), O(A[i]), O(A[i + 1]), P(A[i], 1.1), P(A[i + 1], 1.1)]; this.ink(face).thin(() => this.quad([...a, z1], [...c, z1], [...e, z1], [...b, z1]).quad([...b, z0], [...e, z0], [...c, z0], [...a, z0])); // 两头没有封，斜着看得到另一片的背面
      this.ink('gold').quad([...b, z0 - d], [...a, z0 - d], [...a, z1 + d], [...b, z1 + d]).quad([...a, z1 + d], [...g, z1 + d], [...h, z1 + d], [...b, z1 + d]).quad([...b, z0 - d], [...h, z0 - d], [...g, z0 - d], [...a, z0 - d]);
    }
    for (const s of [-1, 1]) { const a = cx + s * w * .96, b = cx + s * half; this.ink('gold').box(Math.min(a, b), y1 - .34, z0 - .12, Math.max(a, b), y1 + .02, z1 + .12); } // 拱脚的托石
    return this;
  }
  // 一排龛板或透光的窗，绕着一个盒子：每块接近正方；pick(第几块, 共几块, 哪一面) → [哪一块, 颜色, 发光?]
  bays(x0, z0, x1, z1, y0, y1, pick, sides = 'sen', out = .02) {
    for (const s of sides) {
      const ew = s === 'e' || s === 'w', L = ew ? z1 - z0 : x1 - x0, n = Math.max(1, Math.round(L / (y1 - y0)));
      for (let i = 0; i < n; i++) { const a = i / n * L, b = (i + 1) / n * L, P = (t, y) => ({ s: [x0 + t, y, z1 + out], n: [x1 - t, y, z0 - out], e: [x1 + out, y, z1 - t], w: [x0 - out, y, z0 + t] })[s], [k, key, glow] = pick(i, n, s); this.ink(key, 1, glow).panel([P(a, y0), P(b, y0), P(b, y1), P(a, y1)], k); }
    }
    return this;
  }
  done() { const g = super.done(); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(this.t), 2)); return g; }
}
const THIN = 32; // 加在 mat.y（亮面）上的记号；naga-water.js 的 4、8 也加在这一格
// 有记号的三角形照原来的顶点反着再收一次：颜色、压暗不变，着色器会把法线转向镜头
export function faces(g) {
  const m = g.attributes.mat, n = g.attributes.position.count, ix = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i), back = []; for (let i = 0; i < ix.length; i += 3) if (m.getY(ix[i]) >= THIN) back.push(ix[i], ix[i + 2], ix[i + 1]);
  if (!back.length) return g; for (let i = 0; i < n; i++) if (m.getY(i) >= THIN) m.setY(i, m.getY(i) - THIN); g.setIndex(ix.concat(back)); return g;
}
export const repeats = (band, long, high) => Math.max(.125, Math.round(long / (high * PX / BANDS[band][1]) * 8) / 8);
// 没有花纹的几何也补上 uv，全场才能用同一种材质
export function plain(g) { if (!g.attributes.uv) { const n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) a[i * 2 + 1] = -1; g.setAttribute('uv', new T.BufferAttribute(a, 2)); } return g; }
export function sways(g) { const m = g.attributes.mat; for (let i = 0; i < m.count; i++) m.setX(i, -1); return plain(g); } // 会随水摇的：海草、扇珊瑚

// 花纹还没下载好时的替身：平的、亮的、没有包金
export const blankTrim = () => { const t = new T.DataTexture(Uint8Array.of(128, 128, 230, 0), 1, 1, T.RGBAFormat); t.needsUpdate = true; return t; };
// 四层灰阶图合成一张 RGBA：法线 x、法线 y、明暗、包金
export async function loadTrim(low, signal) {
  const r = await fetch(new URL(`../textures/naga-trim${low ? '-half' : ''}.webp`, import.meta.url).href, { signal }); if (!r.ok) throw new Error('Trim HTTP ' + r.status);
  const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }), n = im.width; let px = Uint8Array.of(128, 128, 230, 0), size = 1;
  if (im.height === n * 4 && globalThis.document) { const c = document.createElement('canvas'); c.width = n; c.height = n * 4; const k = c.getContext('2d', { willReadFrequently: true }); k.drawImage(im, 0, 0); const d = k.getImageData(0, 0, n, n * 4).data, m = n * n; size = n; px = new Uint8Array(m * 4); for (let i = 0; i < m; i++) for (let j = 0; j < 4; j++) px[i * 4 + j] = d[(i + j * m) * 4]; }
  im.close?.(); const t = new T.DataTexture(px, size, size, T.RGBAFormat); t.wrapS = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = low ? 2 : 6; t.needsUpdate = true; return t;
}
// 分成三件：[下面, 高过 high 的, 金线网（uv.y 从 2 到 3）]。网要挖洞；镜头跟着人走时只碰得到下面那件，天花、屋顶永远不必挖，显卡才能先比深度再上色
export function cleave(g, high) {
  const uv = g.attributes.uv, ix = g.index, n = ix ? ix.count : uv.count, p = g.attributes.position, sides = [[], [], []]; for (let i = 0; i < n; i += 3) { const v = [0, 1, 2].map((j) => (ix ? ix.getX(i + j) : i + j)); sides[uv.getY(v[0]) > 1.5 ? 2 : Math.min(...v.map((i) => p.getY(i))) > high ? 1 : 0].push(...v); }
  return sides.map((list) => { const to = new Map(), out = new T.BufferGeometry(); for (const v of list) if (!to.has(v)) to.set(v, to.size); for (const [k, a] of Object.entries(g.attributes)) { const b = new a.array.constructor(to.size * a.itemSize); for (const [v, t] of to) for (let c = 0; c < a.itemSize; c++) b[t * a.itemSize + c] = a.array[v * a.itemSize + c]; out.setAttribute(k, new T.BufferAttribute(b, a.itemSize, a.normalized)); } out.setIndex(list.map((v) => to.get(v))); return out; });
}
