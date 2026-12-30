// 静山寺 · 藏寺前院东边下到湖边的石板路（#737）：走到尽头就是桑耶寺的东门外。没有牌子。
// 路放在这里、通到桑耶寺，都是设计；位置、宽窄、高低照 shared/land.js 的 SPUR 和 elevation，和服务器查的是同一条。
import * as T from '../vendor/three.module.min.js';
import { SPUR, elevation } from '../shared/land.js';

const STONES = [0xb8a688, 0xa39677, 0x9c9180, 0xc2b28e], ROCK = [0x82775f, 0x90856c, 0x6f6856];
const SIDE = SPUR.half + .2; // 只有这么宽的地面照坡往下；路外面的 elevation 还是平的

export function trailGeometry() {
  let seed = 737; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, span = (a, b) => a + (b - a) * rnd(), pos = [], col = [], c = new T.Color(), v = new T.Vector3();
  const tone = (hex) => c.setHex(hex).multiplyScalar(span(.86, 1.08)), tri = (...p) => { for (const q of p) { pos.push(...q); col.push(c.r, c.g, c.b); } };
  const slab = (x0, x1, z0, z1, lift) => { // 前后平、左右照坡略斜，四边略收，厚 34 厘米
    tone(STONES[Math.floor(rnd() * 4)]); const g = .018, top = (z) => Math.max(elevation(x0 + .02, z), elevation(x0 + .3, z)) + lift, p = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], a = p.map(([x, z], i) => [x + (i < 2 ? g : -g), top(z), z + (i === 0 || i === 3 ? g : -g)]), b = p.map(([x, z]) => [x, top(z) - .34, z]);
    tri(a[0], a[1], a[2], a[0], a[2], a[3]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri(a[i], b[i], b[j], a[i], b[j], a[j]); }
  };
  const rock = new T.IcosahedronGeometry(1, 1), rp = rock.attributes.position;
  for (let x = SPUR.x0 - .06, k = 0; x < SPUR.x1 + .1; k++) {
    const steep = (elevation(x, SPUR.z) - elevation(x + .5, SPUR.z)) / .5, deep = steep > .12 ? Math.min(.6, Math.max(.26, .16 / steep)) : .7, n = k % 2 ? 3 : 2; // 平的地方大块铺，陡了一级一级
    for (let i = 0; i < n; i++) slab(x, x + deep, SPUR.z - SPUR.half + i / n * SPUR.half * 2, SPUR.z - SPUR.half + (i + 1) / n * SPUR.half * 2, .02 + span(-.008, .008));
    if (steep > .08) for (const s of [-1, 1]) if (rnd() < .6) { const r = span(.16, .38), px = x + span(0, deep), pz = SPUR.z + s * (SPUR.half + r * 1.3 + span(.05, .5)), a = rnd() * 6; tone(ROCK[Math.floor(rnd() * 3)]); for (let i = 0; i < rp.count; i++) { v.fromBufferAttribute(rp, i).multiply({ x: r * 1.3, y: r * .8, z: r }).applyAxisAngle(new T.Vector3(0, 1, 0), a); pos.push(v.x + px, v.y + elevation(px, SPUR.z + s * SIDE * .99) + r * .1, v.z + pz); col.push(c.r, c.g, c.b); } }
    x += deep;
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('surface', new T.BufferAttribute(new Uint8Array(pos.length / 3), 1)); g.computeVertexNormals(); g.computeBoundingBox(); rock.dispose(); return g;
}
// 放到路的中间：landscape.js 照 position.x 决定离多远就不画
export function trailMesh(material) { const x = (SPUR.x0 + SPUR.x1) / 2, m = new T.Mesh(trailGeometry().translate(-x, 0, 0), material); m.position.x = x; m.geometry.computeBoundingBox(); return m; }
