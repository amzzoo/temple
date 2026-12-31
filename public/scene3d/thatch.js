// 静山寺 · 茅草顶和泥墙的做法：竹林精舍和灵鹫山的小草房共用。草顶是一整个圆厚的面（不是一片片方格），
// 檐口和坡面上垂着长短不齐的草梢；草色深浅不一。贴图现算，不下载。样子照参考图（docs/sutra/places/bamboo.md），尺寸是设计。
import * as T from '../vendor/three.module.min.js';

const { sin, cos, abs, sign, PI, hypot, max, min, floor } = Math;
export const random = (seed) => () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
// 平滑噪声，0…1
export function vnoise(x, y) {
  const h = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const i = floor(x), j = floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  return (h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t;
}
export function dataTexture(w, h, px, repeat = true) {
  const t = new T.DataTexture(px, w, h); t.colorSpace = T.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const clamp = (v) => max(0, min(255, v | 0));

// 一根根顺坡的草
export function strawTexture(seed = 5) {
  const N = 256, r = random(seed), px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = .7 + .5 * vnoise(x / 9, y / 40); px.set([clamp(128 * k), clamp(100 * k), clamp(52 * k), 255], (y * N + x) * 4); }
  for (let n = 0; n < 2600; n++) {
    const x0 = r() * N, y0 = r() * N, len = 22 + r() * 52, lean = (r() - .5) * .25, k = .55 + r() * .75, grey = r() < .18, c = grey ? [150, 138, 112] : [206, 170, 98], wide = r() < .3 ? 2 : 1;
    for (let s = 0; s < len; s++) for (let d = 0; d < wide; d++) { const x = ((x0 + lean * s + d | 0) % N + N) % N, y = (y0 + s | 0) % N, f = k * (s > len - 4 ? 1.2 : 1); px.set([clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f), 255], (y * N + x) * 4); }
  }
  return dataTexture(N, N, px);
}
// 檐口垂下来的草梢：上沿实、下面散成一根根（v = 0 是梢）
export function fringeTexture(seed = 6) {
  const W = 256, H = 128, r = random(seed), px = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) px.set([170, 140, 80, 0], i * 4);
  for (let n = 0; n < 520; n++) {
    const x0 = r() * W, len = (.35 + .65 * r()) * H, lean = (r() - .5) * .3, k = .6 + r() * .65, wide = 1.4 + r() * 2;
    for (let s = 0; s < len; s++) { const t = s / len, ww = max(1, wide * (1 - t * .8)); for (let d = 0; d < ww; d++) { const x = ((x0 + lean * s + d | 0) % W + W) % W, y = H - 1 - s; px.set([clamp(200 * k), clamp(166 * k), clamp(96 * k), 255], (y * W + x) * 4); } }
  }
  return dataTexture(W, H, px);
}
// 泥墙：抹的手痕、裂缝、露出来的草筋
export function mudTexture(seed = 8) {
  const N = 256, r = random(seed), px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = .78 + .3 * vnoise(x / 34, y / 34) + .14 * vnoise(x / 5, y / 5); px.set([clamp(214 * k), clamp(208 * k), clamp(198 * k), 255], (y * N + x) * 4); }
  const dot = (x, y, c) => px.set([...c, 255], ((((y | 0) % N + N) % N) * N + (((x | 0) % N) + N) % N) * 4);
  for (let n = 0; n < 700; n++) { const x = r() * N, y = r() * N, a = r() * PI, l = 3 + r() * 7; for (let s = 0; s < l; s++) dot(x + cos(a) * s, y + sin(a) * s, [236, 206, 140]); }
  for (let n = 0; n < 14; n++) { let x = r() * N, y = r() * N, a = PI / 2 + (r() - .5); for (let s = 0; s < 30 + r() * 60; s++) { a += (r() - .5) * .7; x += cos(a); y += sin(a); dot(x, y, [96, 82, 68]); if (s % 3) dot(x + 1, y, [130, 114, 96]); } }
  return dataTexture(N, N, px);
}

export function thatchMaterials() {
  const straw = strawTexture(), tips = fringeTexture();
  return {
    body: new T.MeshStandardMaterial({ name: 'thatch', map: straw, vertexColors: true, roughness: 1, side: T.DoubleSide }),
    fringe: new T.MeshStandardMaterial({ name: 'thatch-fringe', map: tips, vertexColors: true, roughness: 1, side: T.DoubleSide, alphaTest: .4, emissive: 0x2a1e08 }),
  };
}

const geometry = (a) => { const g = new T.BufferGeometry(), f = (x, n) => new T.Float32BufferAttribute(x, n); g.setAttribute('position', f(a.p, 3)); g.setAttribute('uv', f(a.u, 2)); g.setAttribute('color', f(a.c, 3)); if (a.i) g.setIndex(a.i); g.computeVertexNormals(); return g; };
export function mergeGeometries(list) {
  const out = { p: [], u: [], c: [], n: [] };
  for (const g of list) { const s = g.index ? g.toNonIndexed() : g; for (const [k, name] of [['p', 'position'], ['u', 'uv'], ['c', 'color'], ['n', 'normal']]) for (const v of s.getAttribute(name).array) out[k].push(v); if (s !== g) s.dispose(); g.dispose(); }
  const g = new T.BufferGeometry(), f = (x, n) => new T.Float32BufferAttribute(x, n); g.setAttribute('position', f(out.p, 3)); g.setAttribute('uv', f(out.u, 2)); g.setAttribute('color', f(out.c, 3)); g.setAttribute('normal', f(out.n, 3)); return g;
}

// 一个草顶：w × d 是檐口，ridge 是脊长，eave 是檐口下沿的高，rise 是坡高；square 越大平面越方（2 = 圆）
// 回传 { body, fringe } 两个几何（配 thatchMaterials）。seg 一圈分几段，rows 一坡分几层；fringes 是垂草梢的几道高度
export function thatchRoof({ x = 0, y = 0, z = 0, w, d, eave, rise, ridge = 0, thick = .42, square = 3.4, seed = 3, seg = 56, rows = 9, fringes = [0, .3, .58, .82], ridgeRoll = true }) {
  const body = { p: [], u: [], c: [], i: [] }, fr = { p: [], u: [], c: [], i: [] }, col = new T.Color();
  const e = 2 / square, pw = (v) => sign(v) * abs(v) ** e;
  // 一圈：s 从 0（檐）到 1（脊）
  const at = (s, k, grow = 0) => {
    const q = k / seg * PI * 2, lump = 1 + (vnoise(k % seg * .45 + seed, s * 6) - .5) * .075, a = (w / 2) * (1 - s) + (ridge / 2 + .12) * s, b = (d / 2) * (1 - s) + .14 * s;
    return [x + pw(cos(q)) * (a + grow) * lump, y + eave + thick + rise * (s - .12 * sin(PI * s)) + (vnoise(k % seg * .7, s * 9 + seed) - .5) * .12, z + pw(sin(q)) * (b + grow) * lump];
  };
  const perimeter = PI * (w + d) / 2, slope = hypot(rise, min(w, d) / 2), tint = (s, k) => { const n = vnoise(k % seg * .23 + seed * 3, s * 3.1), m = vnoise(k % seg * .9, s * 7 + 4); return col.setScalar(.62 + .62 * n + .22 * m).lerp(new T.Color(.55, .57, .52), max(0, vnoise(k % seg * .13 + 9, s * 2 + seed) - .55) * 1.6); };
  const rings = [ // [草顶上的高、往外多少、压低多少]：下面先是檐口的圆厚边
    { s: 0, grow: -.34, dy: -thick }, { s: 0, grow: -.02, dy: -thick * .86 }, { s: 0, grow: .1, dy: -thick * .45 }, { s: 0, grow: .04, dy: -.06 },
    ...Array.from({ length: rows }, (_, i) => ({ s: (i + 1) / rows, grow: 0, dy: 0 }))];
  let v = 0, last = null;
  rings.forEach((ring, j) => {
    v += last === null ? 0 : ring.s === last.s ? .2 : (ring.s - last.s) * slope; last = ring;
    for (let k = 0; k <= seg; k++) { const p = at(ring.s, k, ring.grow); body.p.push(p[0], p[1] + ring.dy, p[2]); body.u.push(k / seg * perimeter / 1.3, -v / 1.3); const c = tint(ring.s, k); body.c.push(c.r * (j < 2 ? .62 : 1), c.g * (j < 2 ? .6 : 1), c.b * (j < 2 ? .58 : 1)); }
  });
  for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < seg; k++) { const a = j * (seg + 1) + k, b = a + seg + 1; body.i.push(a, b, a + 1, a + 1, b, b + 1); }
  // 檐下：暗的一面
  const base = body.p.length / 3; body.p.push(x, y + eave + .1, z); body.u.push(0, 0); body.c.push(.25, .22, .18);
  for (let k = 0; k <= seg; k++) { const p = at(0, k, -.34); body.p.push(p[0], p[1] - thick, p[2]); body.u.push(k / 4, 1); body.c.push(.35, .3, .24); }
  for (let k = 0; k < seg; k++) body.i.push(base, base + 1 + k, base + 2 + k);
  // 垂草梢
  const strip = (s, grow, dy, hang, out, k0) => {
    const n0 = fr.p.length / 3;
    for (let k = 0; k <= seg; k++) {
      const p = at(s, k, grow), q = at(s, k, grow + out), h = hang * (.6 + .8 * vnoise(k % seg * 1.3 + k0, s * 5)), c = tint(s, k + k0);
      fr.p.push(p[0], p[1] + dy, p[2], q[0], p[1] + dy - h, q[2]); fr.u.push(k / seg * perimeter / 1.5 + k0 * .13, .98, k / seg * perimeter / 1.5 + k0 * .13, .02); fr.c.push(c.r, c.g, c.b, c.r, c.g, c.b);
    }
    for (let k = 0; k < seg; k++) { const a = n0 + k * 2; fr.i.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  };
  for (const s of fringes) { if (s === 0) { strip(0, .1, -thick * .4, .5, .06, 1); strip(0, -.08, -thick * .8, .36, .02, 5); } else strip(s, .03, .03, .34, .16, 2 + s * 9 | 0); }
  if (ridgeRoll) { // 脊上压一道草把
    const g = new T.CylinderGeometry(.2, .2, max(.5, ridge + .5), 9, 3, false); g.rotateZ(PI / 2); g.translate(x, y + eave + thick + rise + .04, z);
    const n0 = body.p.length / 3, pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) { body.p.push(pos.getX(i), pos.getY(i), pos.getZ(i)); body.u.push(uv.getY(i) * 2, uv.getX(i)); body.c.push(.8, .74, .62); }
    for (const i of g.index.array) body.i.push(n0 + i); g.dispose();
  }
  return { body: geometry(body), fringe: geometry(fr) };
}
