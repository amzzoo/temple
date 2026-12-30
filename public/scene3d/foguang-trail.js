// 静山寺 · 云顶塔院西边上山的石板路（#714）：弯进松林里，走到尽头就是佛光寺的山门。没有牌子。
// 路放在这里、通到佛光寺，都是设计；路线、宽窄、高低照 shared/land.js 的 TRAIL 和 elevation，和服务器查的是同一条。
import * as T from '../vendor/three.module.min.js';
import { TRAIL, elevation, trailZ } from '../shared/land.js';

const STONES = [0xbbad8c, 0xa79c80, 0x9a9481, 0xc0b08a], ROCK = [0x7e785e, 0x8b8269, 0x6f6a58];
// 路尽头的松：[x, z, 转多少, 多大]。形体用寺里原有的一棵，不另外下载
export const PINES = [[-104.2, 12.6, .6, .9], [-107.4, 3.9, 2.3, 1.05], [-109.6, 9.6, 4.1, 1.15], [-101.4, 1.2, 5.2, .72]];

export function trailGeometry() {
  let seed = 714; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, span = (a, b) => a + (b - a) * rnd();
  const pos = [], col = [], c = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3();
  const put = (g, hex, x, y, z, ry, sx, sy, sz) => {
    if (g.index) g = g.toNonIndexed();
    m.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(0, ry, 0)), new T.Vector3(sx, sy, sz)); c.setHex(hex).multiplyScalar(span(.86, 1.08));
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
  };
  const rock = new T.IcosahedronGeometry(1, 1);
  // 一块石板：四个角在前后两条横线上（转弯时外边宽、里边窄，不露缝），上面平、四边略收
  const slab = (corners, y, hex) => {
    c.setHex(hex).multiplyScalar(span(.86, 1.08)); const cx = corners.reduce((n, p) => n + p[0], 0) / 4, cz = corners.reduce((n, p) => n + p[1], 0) / 4;
    const at = (k, r, h) => [cx + (corners[k % 4][0] - cx) * r, h, cz + (corners[k % 4][1] - cz) * r], quad = (...v) => { for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...v[k]); col.push(c.r, c.g, c.b); } };
    quad(at(0, .95, y), at(1, .95, y), at(2, .95, y), at(3, .95, y)); for (let k = 0; k < 4; k++) quad(at(k, .95, y), at(k, .99, y - .34), at(k + 1, .99, y - .34), at(k + 1, .95, y));
  };
  const line = (x) => { const t = Math.atan2(trailZ(x + .05) - trailZ(x - .05), .1), z = trailZ(x); return { x, z, t, at: (off) => [x - off * Math.sin(t), z + off * Math.cos(t)] }; };
  for (let a = line(TRAIL.x0 - .04), k = 0; a.x > TRAIL.x1 - 4.2; k++) {
    const ahead = a.x - .5 * Math.cos(a.t), steep = Math.abs(elevation(ahead, trailZ(ahead)) - elevation(a.x, a.z)) / .5;
    const deep = steep > .12 ? Math.min(.62, Math.max(.26, .17 / steep)) : .72, b = line(a.x - deep * Math.cos(a.t)), n = k % 2 ? 3 : 2; // 平的地方大块铺，陡了一级一级，每级约 17 厘米
    for (let i = 0; i < n; i++) {
      const u = (i / n * 2 - 1) * TRAIL.half, v = ((i + 1) / n * 2 - 1) * TRAIL.half, q = [a.at(u), b.at(u), b.at(v), a.at(v)], x = (q[0][0] + q[2][0]) / 2, z = (q[0][1] + q[2][1]) / 2;
      slab(q, elevation(x, z) + .02 + span(-.008, .008), STONES[Math.floor(rnd() * 4)]); // 石面比坡高 2 厘米
    }
    if (steep > .1 && k % 3 === 0) for (const s of [-1, 1]) { const r = span(.16, .42), [x, z] = a.at(s * (TRAIL.half + r * 1.3 + span(0, .5))); put(rock, ROCK[Math.floor(rnd() * 3)], x, elevation(x, z) + r * .1, z, rnd() * 6, r * 1.3, r * .75, r); }
    a = b;
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('surface', new T.BufferAttribute(new Uint8Array(pos.length / 3), 1)); g.computeVertexNormals(); g.computeBoundingBox(); rock.dispose(); return g;
}
