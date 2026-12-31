// 静山寺 · 落日台（#794）：湖岸西头的一座石台，伸到水上，三面石栏，西边留着口；朝着落日往西走，走到台边就到极乐世界。没有牌子。
// 台放在这里、通到极乐世界，都是设计；位置、大小、高低照 shared/land.js 的 SUNSET 和 elevation，和服务器查的是同一条。
import * as T from '../vendor/three.module.min.js';
import { SUNSET as D, elevation } from '../shared/land.js';
import { chamferBox } from './finish.js';

const STONE = [0xb3a88f, 0xa89c84, 0xbdb39b, 0x9f947d], RAIL = 0xc2b8a0, OPEN = 1.9;
export function deckGeometry() {
  let seed = 794; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, span = (a, b) => a + (b - a) * rnd(), pos = [], col = [], c = new T.Color(), Y = elevation(75, 21.5);
  const tone = (hex, a = .88, b = 1.08) => c.setHex(hex).multiplyScalar(span(a, b)), box = (x0, y0, z0, x1, y1, z1, r = .025) => { for (const q of chamferBox(x0, y0, z0, x1, y1, z1, r, true)) for (const v of q[3] !== q[2] ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[1], q[2]]) { pos.push(...v); col.push(c.r, c.g, c.b); } };
  const pave = (x0, x1, z0, z1, cols) => { for (let z = z0, k = 0; z < z1 - .05; k++) { const d = z1 - z < 1.3 ? z1 - z : .92, n = cols + k % 2; for (let i = 0; i < n; i++) { const w = (x1 - x0) / n, x = x0 + i * w; tone(STONE[Math.floor(rnd() * 4)]); box(x + .012, Y - .22, z + .012, x + w - .012, Y + .03 + span(-.006, .006), z + d - .012); } z += d; } };
  const B = D.bridge; pave(D.x0 - .15, D.x1 + .15, D.z0 - .15, D.z1 + .15, 7); pave(B.x0 - .15, B.x1 + .15, B.z0 - 1.6, D.z0 - .15, 3); // 台面、桥面
  tone(0x8f8570); box(D.x0 - .32, Y - .62, D.z0 - .32, D.x1 + .32, Y - .20, D.z1 + .32, .06); box(B.x0 - .28, Y - .56, B.z0 - .2, B.x1 + .28, Y - .20, D.z0 - .2, .05); tone(0x857b67); box(D.x0 + .1, Y - 3.4, D.z0 + .1, D.x1 - .1, Y - .6, D.z1 - .1, .05); for (const z of [22.6, 24.8]) box(B.x0, Y - 3.4, z - .35, B.x1, Y - .5, z + .35, .05); // 台身、桥墩
  const post = (x, z) => { tone(RAIL, .95, 1.04); box(x - .13, Y, z - .13, x + .13, Y + 1.02, z + .13); box(x - .17, Y + 1.02, z - .17, x + .17, Y + 1.10, z + .17); const n = 8, R = [[.09, 1.10], [.16, 1.18], [.15, 1.28], [.07, 1.38], [0, 1.44]]; for (let j = 1; j < R.length; j++) for (let k = 0; k < n; k++) { const P = ([r, h], q) => [x + Math.cos(q / n * 6.2832) * r, Y + h, z + Math.sin(q / n * 6.2832) * r]; for (const v of [P(R[j - 1], k), P(R[j], k + 1), P(R[j - 1], k + 1), P(R[j - 1], k), P(R[j], k), P(R[j], k + 1)]) { pos.push(...v); col.push(c.r, c.g, c.b); } } }; // 柱头一朵合着的莲
  const run = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 1.7)); for (let i = 0; i <= n; i++) post(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n); const h = x1 === x0 ? [.07, 0] : [0, .07], bar = (y0, y1, k) => { tone(RAIL, .92, 1.02); box(Math.min(x0, x1) - h[0] * k, Y + y0, Math.min(z0, z1) - h[1] * k, Math.max(x0, x1) + h[0] * k, Y + y1, Math.max(z0, z1) + h[1] * k, .015); }; bar(.80, .94, 1); bar(.10, .60, .6); };
  run(D.x0, D.z1, D.x1, D.z1); run(D.x1, D.z0, D.x1, D.z1); run(D.x0, D.z0, D.x0, D.z - OPEN); run(D.x0, D.z + OPEN, D.x0, D.z1); run(D.x0, D.z0, B.x0, D.z0); run(B.x1, D.z0, D.x1, D.z0); run(B.x0, B.z0 + .4, B.x0, D.z0 - 1.6); run(B.x1, B.z0 + .4, B.x1, D.z0 - 1.6);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('surface', new T.BufferAttribute(new Uint8Array(pos.length / 3), 1)); g.computeVertexNormals(); g.computeBoundingBox(); return g;
}
// 放到台的中间：landscape.js 照 position.x 决定离多远就不画
export function deckMesh(material) { const x = (D.x0 + D.x1) / 2, m = new T.Mesh(deckGeometry().translate(-x, 0, 0), material); m.position.x = x; m.geometry.computeBoundingBox(); return m; }
