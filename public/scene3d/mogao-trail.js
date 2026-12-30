// 静山寺 · 松风院南边的小路（#738）：石板走着走着埋进沙里，尽头是敦煌宕泉河的东岸。没有牌子。
// 路放在这里、通到莫高窟，都是设计；位置、宽窄照 shared/land.js 的 SANDWAY 和 elevation，和服务器查的是同一条。
import * as T from '../vendor/three.module.min.js';
import { SANDWAY as W, elevation } from '../shared/land.js';

const STONES = [0xb09a78, 0xa08c6c, 0xbca684, 0x95836a], SAND = [0xd2b07a, 0xc7a46e], ROCK = [0x9d8260, 0xab8f6a, 0x87705a];
export function trailGeometry() {
  let seed = 738; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, span = (a, b) => a + (b - a) * rnd(), pos = [], col = [], c = new T.Color(), a_ = new T.Color(), v = new T.Vector3(), Y = elevation(W.x, W.z0);
  const tone = (hex) => c.setHex(hex).multiplyScalar(span(.88, 1.08)), tri = (...p) => { for (const q of p) { pos.push(...q); col.push(c.r, c.g, c.b); } };
  const cover = (z) => Math.min(1, Math.max(0, (z - 18.4) / 4)), wave = (x, z) => .5 + .25 * Math.sin(x * 2.1 + z * .9) + .25 * Math.sin(z * 2.7 - x * 1.3);
  // 沙：越往南越厚、越宽，边上薄薄地散进草里
  const nx = 14, nz = 22, top = (x, z) => { const u = Math.abs(x - W.x) / (W.half + .35 + 1.5 * cover(z)); return Y - .05 + (.02 + .085 * cover(z)) * (1 - u ** 3) * (.6 + .55 * wave(x, z)) + (u > .98 ? -.03 : 0); }, P = (i, j) => { const z = W.z0 + .3 + (W.z1 + 1.9 - W.z0) * j / nz, x = W.x + (i / nx * 2 - 1) * (W.half + .35 + 1.5 * cover(z)); return [x, top(x, z), z]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const [p, q, r, s] = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; c.setHex(SAND[0]).lerp(a_.setHex(SAND[1]), wave(p[0] * 1.7, p[2] * 1.4)); tri(p, q, r, p, r, s); }
  // 石板：前面一块接一块，后面只露出一角
  for (let z = W.z0 - .2, k = 0; z < W.z1 - .2; k++) {
    const d = span(.62, .78), n = k % 2 ? 3 : 2, sunk = .052 * cover(z) ** 1.2; for (let i = 0; i < n; i++) {
      const x0 = W.x - W.half + i / n * W.half * 2 + .02, x1 = W.x - W.half + (i + 1) / n * W.half * 2 - .02, g = .02, tilt = span(-.012, .012) * (1 + 2 * cover(z)), h = Y + .035 - sunk + span(-.006, .006); tone(STONES[Math.floor(rnd() * 4)]);
      const t = [[x0 + g, h + tilt, z + g], [x0 + g, h - tilt, z + d - g], [x1 - g, h - tilt, z + d - g], [x1 - g, h + tilt, z + g]], b = [[x0, Y - .2, z], [x0, Y - .2, z + d - .03], [x1, Y - .2, z + d - .03], [x1, Y - .2, z]]; tri(t[0], t[1], t[2], t[0], t[2], t[3]); for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; tri(t[e], b[e], b[f], t[e], b[f], t[f]); }
    }
    z += d;
  }
  const rock = new T.IcosahedronGeometry(1, 1), rp = rock.attributes.position; for (const [x, z, r] of [[-38.1, 19.4, .3], [-37.7, 21.7, .5], [-42.1, 20.6, .34], [-41.9, 18.3, .2], [-37.8, 22.6, .24]]) { const a = rnd() * 6; tone(ROCK[Math.floor(rnd() * 3)]); for (let i = 0; i < rp.count; i++) { v.fromBufferAttribute(rp, i).multiply({ x: r * 1.3, y: r * .75, z: r }).applyAxisAngle(new T.Vector3(0, 1, 0), a); pos.push(v.x + x, v.y + Y + r * .15, v.z + z); col.push(c.r, c.g, c.b); } } rock.dispose();
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('surface', new T.BufferAttribute(new Uint8Array(pos.length / 3), 1)); g.computeVertexNormals(); g.computeBoundingBox(); return g;
}
// 放到路的中间：landscape.js 照 position.x 决定离多远就不画
export function trailMesh(material) { const m = new T.Mesh(trailGeometry().translate(-W.x, 0, 0), material); m.position.x = W.x; m.geometry.computeBoundingBox(); return m; }
