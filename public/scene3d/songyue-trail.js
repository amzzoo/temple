// 静山寺 · 菩提林北边的小路（#763）：两座茅屋中间往北，石板渐渐变成山石，尽头是太室山南麓、嵩岳寺的山路。没有牌子。
// 路放在这里、通到嵩岳寺，都是设计；位置、宽窄照 shared/land.js 的 HILLWAY 和 elevation，和服务器查的是同一条。
import * as T from '../vendor/three.module.min.js';
import { HILLWAY as W, elevation } from '../shared/land.js';

const STONES = [0xa09a86, 0x918b78, 0xada690, 0x867f6c], ROCK = [0x8a8371, 0x9b937e, 0x766f5f];
export function trailGeometry() {
  let seed = 763; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, span = (a, b) => a + (b - a) * rnd(), pos = [], col = [], c = new T.Color(), v = new T.Vector3(), up = new T.Vector3(0, 1, 0), Y = elevation(W.x, W.z0);
  const tone = (hex) => c.setHex(hex).multiplyScalar(span(.86, 1.08)), tri = (...p) => { for (const q of p) { pos.push(...q); col.push(c.r, c.g, c.b); } };
  for (let z = W.z0 + .3, k = 0; z > W.z1 - .9; k++) { // 石板：越往北越不齐，缝越宽
    const d = span(.6, .8), n = k % 2 ? 3 : 2, wild = Math.min(1, (W.z0 - z) / 8), gap = .02 + .05 * wild;
    for (let i = 0; i < n; i++) {
      const half = W.half + .05, x0 = W.x - half + i / n * half * 2 + gap * rnd(), x1 = W.x - half + (i + 1) / n * half * 2 - gap * rnd() - .02, h = Y + .035 + span(-.008, .008), tilt = span(-.012, .012) * (1 + wild), s = () => span(-.06, .06) * wild, g = .025; tone(STONES[Math.floor(rnd() * 4)]);
      const b = [[x0 + s(), Y - .2, z], [x1 + s(), Y - .2, z], [x1 + s(), Y - .2, z - d + gap], [x0 + s(), Y - .2, z - d + gap]], mid = [(x0 + x1) / 2, z - d / 2], t = b.map(([x, , q], j) => [x + (x < mid[0] ? g : -g), h + (j < 2 ? tilt : -tilt), q + (q < mid[1] ? g : -g)]);
      tri(t[0], t[1], t[2], t[0], t[2], t[3]); for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; tri(t[e], b[e], b[f], t[e], b[f], t[f]); }
    }
    z -= d;
  }
  const rock = new T.IcosahedronGeometry(1, 1), rp = rock.attributes.position; for (const [x, z, r] of [[-1.75, -10.4, .24], [1.8, -11.7, .32], [-1.9, -13.2, .42], [1.95, -14.9, .5], [-2.05, -16.4, .62], [2.2, -17.6, .74], [-2.5, -18.4, .8], [1.7, -13.1, .18]]) { const a = rnd() * 6; tone(ROCK[Math.floor(rnd() * 3)]); for (let i = 0; i < rp.count; i++) { v.fromBufferAttribute(rp, i).multiply({ x: r * 1.25, y: r * .8, z: r }).applyAxisAngle(up, a); pos.push(v.x + W.x + x, v.y + Y + r * .2, v.z + z); col.push(c.r, c.g, c.b); } } rock.dispose();
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('surface', new T.BufferAttribute(new Uint8Array(pos.length / 3), 1)); g.computeVertexNormals(); g.computeBoundingBox(); return g;
}
// 放到路的中间：landscape.js 照 position.x 决定离多远就不画
export function trailMesh(material) { const m = new T.Mesh(trailGeometry().translate(-W.x, 0, 0), material); m.position.x = W.x; m.geometry.computeBoundingBox(); return m; }
