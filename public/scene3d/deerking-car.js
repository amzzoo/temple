// 静山寺 · 国王的车（#794）。经只说「車」：两轮、独辕、驾两马、立乘、张一顶伞，照桑奇门上浮雕的车大略做（设计）。朝 +x，原点在轴的正下方地面。
import { Batch, bx, place, round } from './foguang-kit.js';
import * as T from '../vendor/three.module.min.js';
export const FLOOR = .78, WHEEL = .66;
const rod = (b, a, c, r, color = 0x8a5a3a, seg = 8) => { const A = new T.Vector3(...a), d = new T.Vector3(...c).sub(A), l = d.length(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()), g = new T.CylinderGeometry(r, r, l, seg, 1); b.put(g, color, new T.Matrix4().compose(A.addScaledVector(d, l / 2), q, new T.Vector3(1, 1, 1))); g.dispose(); };
export function chariot(low = false) {
  const b = new Batch(), n = low ? 20 : 36, spokes = 16;
  for (const s of [-1, 1]) { const w = place(0, WHEEL, s * .80), rim = new T.TorusGeometry(WHEEL - .045, .045, low ? 5 : 8, n); b.put(rim, 0x7a4a30, w); rim.dispose(); const hub = new T.CylinderGeometry(.095, .11, .22, 12).rotateX(Math.PI / 2); b.put(hub, 0xb08a4a, w); hub.dispose(); b.within(w, () => { for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI * 2; rod(b, [Math.cos(a) * .08, Math.sin(a) * .08, 0], [Math.cos(a) * (WHEEL - .06), Math.sin(a) * (WHEEL - .06), 0], .015, 0x9a6a44, 5); } }); }
  rod(b, [0, WHEEL, -.85], [0, WHEEL, .85], .035); b.put(bx(1.15, .07, 1.22, .015), 0x8a5a3a, place(.02, FLOOR - .035, 0)); // 轴、车板
  // 车厢：前面一道弧、两侧斜下去、后面敞开
  const pts = Array.from({ length: 17 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 16, x = .10 + .47 * Math.cos(a) ** .7, z = .60 * Math.sin(a); return [x, z, .50 + .30 * Math.cos(a) ** .8]; }), side = [[-.52, -.60, .30], ...pts, [-.52, .60, .30]];
  for (let i = 0; i < side.length - 1; i++) { const [x0, z0, h0] = side[i], [x1, z1, h1] = side[i + 1]; for (const [t0, t1, out] of [[0, 1, 1]]) { const g = new T.BufferGeometry(), q = [[x0, FLOOR, z0], [x1, FLOOR, z1], [x1, FLOOR + h1, z1], [x0, FLOOR + h0, z0]], p = []; for (const k of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) p.push(...q[k]); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); b.put(g, 0xa8482c, null, { wobble: 0 }); g.dispose(); } rod(b, [x0, FLOOR + h0, z0], [x1, FLOOR + h1, z1], .026, 0xb08a4a, 6); }
  const pole = [[.40, FLOOR - .10, 0], [1.2, .62, 0], [2.2, .86, 0], [3.05, 1.24, 0]]; for (let i = 0; i < 3; i++) rod(b, pole[i], pole[i + 1], .036); rod(b, [3.02, 1.30, -.78], [3.02, 1.30, .78], .034); for (const s of [-1, 1]) for (const t of [-.16, .16]) rod(b, [3.02, 1.32, s * .46 + t], [3.12, .98, s * .46 + t * 1.55], .018, 0x7a4a30, 5); // 辕、衡、轭
  rod(b, [-.40, FLOOR, 0], [-.40, 3.18, 0], .022, 0xb08a4a); const top = round([[0, 3.40], [.30, 3.34], [.72, 3.18], [.98, 2.98], [1.0, 2.90], [.965, 2.90], [.70, 3.12], [.28, 3.28], [0, 3.32]], low ? 16 : 32); b.put(top, 0xe9dfc8, place(-.40, 0, 0)); top.dispose(); const knob = new T.SphereGeometry(.06, 10, 8); b.put(knob, 0xb08a4a, place(-.40, 3.44, 0)); knob.dispose(); // 伞
  return b.build();
}
// 弓、矛：随从手里的。原点在握处
export const bow = () => { const b = new Batch(), p = (t) => [.16 * Math.cos(t * 1.35) - .16 + .05 * Math.cos(t * 4.2), .70 * Math.sin(t * 1.1) / Math.sin(1.1), 0]; for (let i = -6; i < 6; i++) rod(b, p(i / 6), p((i + 1) / 6), .014, 0x7a4a30, 5); rod(b, p(-1), p(1), .003, 0xe9dfc8, 3); return b.build(); };
export const spear = () => { const b = new Batch(); rod(b, [0, -1.14, 0], [0, 1.0, 0], .015, 0x7a4a30, 6); const g = round([[0, 1.28], [.035, 1.10], [.014, .98], [0, .98]], 6); b.put(g, 0x9a9a96); g.dispose(); return b.build(); };
