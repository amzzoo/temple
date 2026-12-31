// 静山寺 · 忉利天的南门（#718）：访客从这里进来。门洞是暗的，走出去就是园和善见城。形体是真的，颜色和灯光在 Blender 里烘好（art/vista/porch.py）。
// 照长阿含二十「城高百由旬，上廣六十由旬。城門高六十由旬，廣三十由旬」的比例：高 30、厚 18、门 9×18，城高和善见城的墙一样。
// 设计：它是三十三天大城的南门，两边的大城城墙在活动范围外（traya-far.js）；楼的样式、灯龛、藻井、宝石地。
import * as T from '../vendor/three.module.min.js';
import { GATE } from '../shared/trayastrimsa.js';
import { Builder, createBaked } from './backdrop.js';
import { share } from './near-far.js';
import { KIT, SIZE } from './traya-gate-data.js';

const S = GATE.high / 20, stone = KIT.south, Z1 = 12, half = 3, wall = 3.4, spring = 8.4; // 下面照高 20、厚 12、门 6×12 摆，最后整座放大 S 倍
const PARTS = { ...KIT, south: { ...stone, parts: stone.parts.map((p) => (p[0] === 'gate' ? [...p, half, spring] : p)) }, soffit: KIT.vault, lawn: { at: [stone.at[0] + stone.at[2] * .86, stone.at[1] + stone.at[3] * (1 - .6 / 41), 2, 2], hw: 20, z0: 0, z1: 40 } }; // 平顶用基座的白玉，檐底用藻井

export function build() {
  const b = new Builder(PARTS, SIZE), k = KIT, n = 7, z0 = 0, z1 = Z1, reset = (t = 1) => { b.at = [0, 0, 0, 1, 1, 0, 1]; b.tint = [t, t, t]; };
  const arc = (r, h, t) => { const R = (h * h + r * r) / (2 * h), t0 = -Math.acos(r / R), a = t0 + (Math.PI / 2 - t0) * t; return [Math.cos(a) * R, spring + h - R + Math.sin(a) * R]; }; reset(); // 佛教的圆拱（支提窗）：大半个圆，正顶是圆的；和烘在立面图里的门洞（art/vista/kit.py 的 chaitya）同一个弯法。r 起拱处的半宽，h 拱高
  for (let i = 0; i < 3; i++) {
    const a = z0 + i * 4, c = a + 4, light = [.74, .5, .56][i];
    for (const s of [-1, 1]) {
      const m = (z, y) => b.map(k.side, s * (z - a - 2), y), v = (z, l) => b.map(k.vault, s * (z - a - 2), l * 5.2), x = s * wall, near = s < 0 ? c : a, far = s < 0 ? a : c;
      b.quad([[x, 0, near], [x, 0, far], [x, spring, far], [x, spring, near]], [m(near, 0), m(far, 0), m(far, spring), m(near, spring)], light);
      for (let j = 0; j < n; j++) { const [x0, y0] = arc(wall, 4, j / n), [x1, y1] = arc(wall, 4, (j + 1) / n); b.quad([[s * x0, y0, near], [s * x0, y0, far], [s * x1, y1, far], [s * x1, y1, near]], [v(near, j / n), v(far, j / n), v(far, (j + 1) / n), v(near, (j + 1) / n)], light); }
    }
    const f = (x, z) => b.map(k.floor, x, 4 - (z - a)); b.quad([[-wall, .03, c], [wall, .03, c], [wall, .03, a], [-wall, .03, a]], [f(-wall, c), f(wall, c), f(wall, a), f(-wall, a)], light);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = k.lamp.hw, g = (q, y) => b.map(k.lamp, q, y), y = 8.2, z = a + 2; b.quad([[-w * dx, y, z + w * dz], [w * dx, y, z - w * dz], [w * dx, y + 3.4, z - w * dz], [-w * dx, y + 3.4, z + w * dz]], [g(-w, 0), g(w, 0), g(w, 3.4), g(-w, 3.4)]); }
  }
  for (const z of [z0 + .3, z0 + 4, z0 + 8, z1 - .3]) for (const s of [-1, 1]) { // 一道道券：里外一圈圈套着
    const path = [[half, 0], [half, 4.2], ...Array.from({ length: n + 1 }, (_, j) => arc(half, 3.6, j / n))]; let l = 0;
    for (let j = 1; j < path.length; j++) {
      const [x0, y0] = path[j - 1], [x1, y1] = path[j], d = Math.hypot(x1 - x0, y1 - y0), l0 = l % 4, l1 = Math.min(4, l0 + d), out = ([x, y]) => (y <= spring + .01 ? [x + wall - half, y] : [x * wall / half, spring + (y - spring) * 4 / 3.6]), [u0, w0] = out(path[j - 1]), [u1, w1] = out(path[j]), g = (q, y) => b.map(k.rib, q, y), flip = (q) => (s > 0 ? q : [q[1], q[0], q[3], q[2]]); l += d;
      b.quad(flip([[s * x0, y0, z - .3], [s * x0, y0, z + .3], [s * x1, y1, z + .3], [s * x1, y1, z - .3]]), flip([g(-.3, l0), g(.3, l0), g(.3, l1), g(-.3, l1)]));
      for (const e of [-1, 1]) { const q = [[s * x0, y0, z + e * .3], [s * u0, w0, z + e * .3], [s * u1, w1, z + e * .3], [s * x1, y1, z + e * .3]], t = [g(-.3, l0), g(.1, l0), g(.1, l1), g(-.3, l1)], ok = s * e > 0; b.quad(ok ? q : [q[1], q[0], q[3], q[2]], ok ? t : [t[1], t[0], t[3], t[2]], e > 0 ? .66 : .6); }
    }
  }
  for (const [z, ry, sh] of [[z0, Math.PI, .9], [z1, 0, 1]]) b.put('south', 0, 0, z, { ry, tint: [sh * .86, sh * .9, sh * .8] }); // 金色收一点橙，和善见城的金接得上
  // 里外两面，上面合成一座楼
  b.at = [0, 0, 0, 1, 1, 0, 1]; b.tint = [.76, .8, .71]; const [w, h, t] = k.south.parts[0].slice(1); for (const s of [-1, 1]) { const x = s * (w + .6), near = s > 0 ? z1 + 2 : z0 - 2, far = s > 0 ? z0 - 2 : z1 + 2, u = (q, y) => b.map(k.south, q, y); for (let i = 0; i < 4; i++) { const p = (j) => near + (far - near) * j / 4; for (const [y0, y1] of [[0, 5], [5, h * 1.07]]) b.quad([[x, y0, p(i)], [x, y0, p(i + 1)], [x, y1, p(i + 1)], [x, y1, p(i)]], [u(w - t, y0), u(w, y0), u(w, y1), u(w - t, y1)]); } }
  for (let i = 0; i < b.p.length; i += 3) { b.p[i] *= S; b.p[i + 1] *= S; b.p[i + 2] = GATE.z0 + b.p[i + 2] * S; }
  return b;
}
export const picture = (small) => `/textures/traya-gate${small ? '-half' : ''}.webp`;
// 原点移到门洞正中（形体在哪里不变）：走近时整座换成高精度的（#783），照原点认是哪一件；放在 0 会和地面、罗网混在一起
export const MID = (GATE.z0 + GATE.z1) / 2;
// 平常一整座画一次。走近换高精度的时候（south-gate 换成会淡出的材质、再收起来），只补画 30 米以上的楼阁：south-gate-top，挂在它下面，材质是同一份
export const southGate = async ({ small, renderer, breath, signal, load }) => {
  const geometry = build().geometry().translate(0, 0, -MID), p = geometry.attributes.position, ix = geometry.index.array, high = []; for (let i = 0; i < ix.length; i += 3) if (Math.min(p.getY(ix[i]), p.getY(ix[i + 1]), p.getY(ix[i + 2])) > GATE.high - .01) high.push(ix[i], ix[i + 1], ix[i + 2]);
  const o = await createBaked({ name: 'south-gate', geometry, atlas: picture(small), breath, renderer, signal, load }), plain = o.material, crown = share(geometry); crown.setIndex(high); crown.boundingSphere = null; crown.computeBoundingSphere();
  const top = new T.Mesh(crown, plain); top.name = 'south-gate-top'; Object.defineProperty(top, 'visible', { get: () => !o.layers.mask || o.material !== plain, set() {} }); o.position.z = MID; o.add(top); return o;
};
