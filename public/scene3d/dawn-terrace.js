// 静山寺 · 日出台（#794）：藏寺前院东边伸到湖上的石台，走到尽头就是东方净琉璃世界的城外。没有牌子。
// 台放在这里、通到净琉璃世界，都是设计；位置、宽窄、高低照 shared/land.js 的 DAWN 和 elevation，和服务器查的是同一条。
import * as T from '../vendor/three.module.min.js';
import { DAWN, elevation } from '../shared/land.js';

const PAVE = [0xb8a688, 0xa89a7c, 0xc2b28e, 0xb0a283], WALL = [0x8f8570, 0x9c9180, 0x827863, 0xa39677], TRIM = 0xcabd9c, FOOT = -3.4;
export function dawnGeometry() {
  let seed = 794; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, span = (a, b) => a + (b - a) * rnd(), pos = [], col = [], c = new T.Color();
  const tone = (hex) => c.setHex(hex).multiplyScalar(span(.88, 1.07)), quad = (a, b, d, e) => { for (const q of [a, b, d, a, d, e]) { pos.push(...q); col.push(c.r, c.g, c.b); } };
  // 一块石：上面四边收一点，侧面四片，没有底
  const block = (x0, x1, y0, y1, z0, z1, g = .02) => { const p = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], s = [[1, 1], [1, -1], [-1, -1], [-1, 1]], a = p.map(([x, z], i) => [x + s[i][0] * g, y1, z + s[i][1] * g]), m = p.map(([x, z]) => [x, y1 - g, z]), b = p.map(([x, z]) => [x, y0, z]); quad(...a); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(a[i], m[i], m[j], a[j]); quad(m[i], b[i], b[j], m[j]); } };
  const { x0, x1, z, half } = DAWN, y = elevation(x0, z), edge = half + .42, end = x1 + .42;
  // 台面：错缝的方石；中间一条颜色浅的，对着日出
  for (let i = 0, x = x0 - .04; x < x1 - .01; i++) { const w = Math.min(.95, x1 - x), n = i % 2 ? 5 : 6; for (let j = 0; j < n; j++) { const p = z - half + j / n * half * 2, q = p + half * 2 / n; tone(Math.abs((p + q) / 2 - z) < .3 ? TRIM : PAVE[Math.floor(rnd() * 4)]); block(x + .008, x + w - .008, y - .2, y + .02 + span(-.006, .006), p + .008, q - .008); } x += w; }
  tone(WALL[2]); block(x0 - .1, end - .1, y - .3, y - .03, z - edge + .1, z + edge - .1); // 石缝底下的垫层
  tone(WALL[2]); block(154.46, x0 - .045, y - .3, y - .035, 0, 7, .005);
  for (let p = 0; p < 7; p++) { tone(PAVE[(p * 3) % 4]); block(154.46, x0 - .045, y - .3, y - .012, p + .008, p + .992); } // 前院的石板错着缝铺，隔一行短半块，露出底下的草地：补上，比前院低一点点，不会闪
  // 台身：一层一层的石，往下略放宽；东面、南面、北面
  const rows = 10, h = (y - .16 - FOOT) / rows;
  for (let r = 0; r < rows; r++) { const lo = FOOT + r * h, hi = lo + h, o = edge + (rows - r) * .035, e = end + (rows - r) * .035, jog = r % 2 ? .75 : 0;
    for (const s of [-1, 1]) for (let x = x0 - .1; x < e - .01;) { const w = Math.min(x < x0 ? 1.5 - jog : 1.5, e - x); tone(WALL[Math.floor(rnd() * 4)]); block(x, x + w, lo, hi - .012, z + (s > 0 ? o - .5 : -o), z + (s > 0 ? o : -o + .5), .03); x += w; }
    for (let p = z - o + .5; p < z + o - .51;) { const w = Math.min(p < z - o + .6 ? 1.5 - jog : 1.5, z + o - .5 - p); tone(WALL[Math.floor(rnd() * 4)]); block(e - .5, e, lo, hi - .012, p, p + w, .03); p += w; } }
  // 台沿：两边一道矮石，东头开着；四角一个方墩
  for (const s of [-1, 1]) { const a = z + s * (half + .04), b = z + s * edge; for (let x = x0 + .3; x < x1 - .4;) { const w = Math.min(1.5, x1 - .4 - x); tone(TRIM); block(x + .01, x + w - .01, y - .3, y + .26, Math.min(a, b), Math.max(a, b), .04); x += w; }
    for (const x of [x0 + .05, x1 - .1]) { tone(TRIM); block(x - .28, x + .28, y - .3, y + .52, z + s * (half + .32) - .28, z + s * (half + .32) + .28, .05); tone(PAVE[2]); block(x - .19, x + .19, y + .5, y + .72, z + s * (half + .32) - .19, z + s * (half + .32) + .19, .09); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('surface', new T.BufferAttribute(new Uint8Array(pos.length / 3), 1)); g.computeVertexNormals(); g.computeBoundingBox(); return g;
}
export function dawnMesh(material) { const x = (DAWN.x0 + DAWN.x1) / 2, m = new T.Mesh(dawnGeometry().translate(-x, 0, 0), material); m.position.x = x; m.geometry.computeBoundingBox(); return m; }
// 原来长在那片坡上的草、石头，凡是会从台面里冒出来的整丛、整块拿掉（现有模型里的 scrub；part 是 { geometry, x, y, z }）
export function clearDeck({ geometry: g, x, y, z }) {
  const p = g.attributes.position, n = g.index ? g.index.count : p.count, at = (i) => (g.index ? g.index.getX(i) : i), up = [], ids = new Map(), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, own = new Int32Array(n), hit = new Set(), e = DAWN.half + .6, top = elevation(DAWN.x0, DAWN.z) - .05;
  for (let i = 0; i < n; i++) { const v = at(i), k = [p.getX(v), p.getY(v), p.getZ(v)].map((q) => Math.round(q * 200)).join(); if (!ids.has(k)) { ids.set(k, up.length); up.push(up.length); } own[i] = ids.get(k); if (i % 3) { const a = root(own[i]), b = root(own[i - 1]); if (a !== b) up[a] = b; } }
  for (let i = 0; i < n; i++) { const v = at(i), X = p.getX(v) + x, Z = p.getZ(v) + z; if (X > DAWN.x0 - .4 && X < DAWN.x1 + .6 && Math.abs(Z - DAWN.z) < e && p.getY(v) + y > top) hit.add(root(own[i])); }
  if (!hit.size) return 0; const keep = []; for (let i = 0; i < n; i += 3) if (!hit.has(root(own[i]))) keep.push(at(i), at(i + 1), at(i + 2)); g.setIndex(keep); return n / 3 - keep.length / 3;
}
