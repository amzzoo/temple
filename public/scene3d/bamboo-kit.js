// 静山寺 · 竹林精舍的竹子：贴图现算（竹叶、竹节、落叶），竹丛按「一丛几根竿、竿往哪边弯、挂多少叶簇」生成。
// 样子照参考图（docs/sutra/places/bamboo.md）：大丛、高十几米、竿往外弯垂、有节、有老有嫩。高度、数目是设计。
import * as T from '../vendor/three.module.min.js';
import { random, vnoise, dataTexture } from './thatch.js';

const { sin, cos, abs, PI, hypot, max, min, floor } = Math, TAU = PI * 2;
const clamp = (v) => max(0, min(255, v | 0));

// 叶簇：四格，每格一小枝、二十来片细长的叶往下披
export function leafAtlas(seed = 41) {
  const N = 512, H = N / 2, r = random(seed), px = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) px.set([190, 196, 170, 0], i * 4);
  for (let cell = 0; cell < 4; cell++) {
    const ox = (cell & 1) * H, oy = (cell >> 1) * H;
    const dot = (x, y, k) => { x |= 0; y |= 0; if (x < 3 || y < 3 || x > H - 4 || y > H - 4) return; px.set([clamp(228 * k), clamp(238 * k), clamp(196 * k), 255], ((oy + y) * N + ox + x) * 4); };
    // 小枝：从上面中间往两边垂
    const twigs = [-1, 0, 1].map((s) => (t) => [H / 2 + s * 84 * t + 14 * sin(t * 3 + s + cell), H - 14 - 150 * t * t - 36 * t * abs(s)]);
    for (const twig of twigs) for (let t = 0; t <= 1; t += .006) { const [x, y] = twig(t); dot(x, y, .5); dot(x + 1, y, .5); }
    for (let n = 0; n < 34; n++) {
      const twig = twigs[n % 3], t = .12 + .88 * r(), [x0, y0] = twig(t), a = -PI / 2 + (r() - .5) * 2.3, len = 56 + r() * 46, wide = 5.2 + r() * 3.4, k = .62 + r() * .5, bend = (r() - .5) * .5;
      for (let s = 0; s < len; s += .6) {
        const f = s / len, w = wide * sin(PI * min(1, .08 + f * .92)) ** .7 * (1 - .35 * f), aa = a + bend * f - .35 * f * f * Math.sign(cos(a)), x = x0 + cos(aa) * s, y = y0 + sin(aa) * s;
        for (let d = -w; d <= w; d += .7) dot(x - sin(aa) * d, y + cos(aa) * d, abs(d) < .8 ? k * 1.16 : d > 0 ? k : k * .86);
      }
    }
  }
  return dataTexture(N, N, px, false);
}
// 一节竿：底下一道节（浅环、深线），竿身顺着的细纹和斑
export function culmTexture(seed = 43) {
  const W = 64, H = 128, px = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = y / H; let k = .82 + .22 * vnoise(x / 2 + seed, y / 46) + .14 * vnoise(x / 7, y / 9) - .12; if (v > .93) k *= .8;
    let c = [236 * k, 238 * k, 222 * k];
    if (v < .035) c = [88, 84, 66]; else if (v < .085) c = [252, 244, 212]; else if (v < .1) c = [128, 122, 96]; else if (v < .2) c = c.map((n, i) => n + [24, 22, 18][i] * (1 - (v - .1) * 10));
    px.set([clamp(c[0]), clamp(c[1]), clamp(c[2]), 255], (y * W + x) * 4);
  }
  return dataTexture(W, H, px);
}

function bin() {
  const p = [], n = [], u = [], c = [];
  const vert = (v, nn, uv, col) => { p.push(...v); n.push(...nn); u.push(...uv); c.push(col.r, col.g, col.b); };
  const build = () => { const g = new T.BufferGeometry(), f = (x, k) => new T.Float32BufferAttribute(x, k); g.setAttribute('position', f(p, 3)); g.setAttribute('normal', f(n, 3)); g.setAttribute('uv', f(u, 2)); g.setAttribute('color', f(c, 3)); g.computeBoundingSphere(); return g; };
  return { vert, build, get tris() { return p.length / 9; } };
}

// 一丛。lean：null 是四面散开；给了就是都往本地 +x 那边弯（搭在路上头的拱）。reach：梢头离根多远；high：竿多高
export function clump(seed, { culms, segs, sides, cards, card, high, reach, lean = null, root = 1, width = [.07, .13], from = .34, curve = 2.1 }) {
  const r = random(seed), range = (a, b) => a + (b - a) * r(), wood = bin(), green = bin(), col = new T.Color(), norm = new T.Vector3();
  for (let i = 0; i < culms; i++) {
    const a = i * 2.399 + range(-.3, .3), base = range(.1, root), way = lean === null ? a + range(-.4, .4) : lean + range(-.62, .62), H = range(...high), R = range(...reach), w = range(...width), ripe = r(), over = lean === null ? range(1.55, 2.0) : range(1.9, 2.3);
    const x0 = cos(a) * base, z0 = sin(a) * base, top = max(sin(min(over, PI / 2)), .01);
    const at = (t) => [x0 + cos(way) * R * t ** curve, H * sin(over * t) / top, z0 + sin(way) * R * t ** curve];
    col.set(ripe < .14 ? 0xd2b45a : ripe < .24 ? 0x9a8f62 : ripe < .62 ? 0x86a23c : 0x5f8a30); // 老黄、枯灰、青、嫩绿
    const stem = col.clone(); let run = 0, prev = null;
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, p = at(t), q = at(t + .01), d = new T.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), s = new T.Vector3(0, 0, 1).cross(d); if (s.lengthSq() < .01) s.set(1, 0, 0); s.normalize(); const s2 = d.clone().cross(s);
      const rad = w * (1 - .72 * t); if (prev) run += hypot(p[0] - prev.p[0], p[1] - prev.p[1], p[2] - prev.p[2]);
      const ring = Array.from({ length: sides + 1 }, (_, j) => { const q2 = j / sides * TAU, nx = s.x * cos(q2) + s2.x * sin(q2), ny = s.y * cos(q2) + s2.y * sin(q2), nz = s.z * cos(q2) + s2.z * sin(q2); return { v: [p[0] + nx * rad, p[1] + ny * rad, p[2] + nz * rad], n: [nx, ny, nz], u: [j / sides, run / .5] }; });
      if (prev) for (let j = 0; j < sides; j++) for (const e of [prev.ring[j], prev.ring[j + 1], ring[j + 1], prev.ring[j], ring[j + 1], ring[j]]) wood.vert(e.v, e.n, e.u, stem);
      prev = { p, ring };
    }
    for (let k = 0; k < cards; k++) {
      const t = from + (1.02 - from) * ((k + r()) / cards), o = at(min(1, t)), turn = range(0, TAU), out = range(0, 1.15) * (1.2 - t * .5);
      const x = o[0] + cos(turn) * out, y = o[1] + range(-.5, .55), z = o[2] + sin(turn) * out, yaw = range(0, TAU), tip = range(-.15, .95), size = range(...card) * (1.1 - .25 * t);
      // 卡片：axis 往下垂，side 横着
      const ax = [cos(yaw) * sin(tip) * size, -cos(tip) * size, sin(yaw) * sin(tip) * size], sd = [-sin(yaw) * size * .55, range(-.18, .18) * size, cos(yaw) * size * .55];
      norm.set(x, 0, z).normalize().multiplyScalar(.75); norm.y = 1; norm.x += range(-.4, .4); norm.z += range(-.4, .4); norm.normalize();
      const tone = r(), deep = .66 + .34 * min(1, max(0, (t - from) * 1.6)); col.set(tone < .06 ? 0xd8c25e : tone < .3 ? 0x5c8a2e : tone < .72 ? 0x86b23c : 0xb2cc52).multiplyScalar(deep * range(.88, 1.12));
      const cell = (r() * 4) | 0, u0 = (cell & 1) * .5, v0 = (cell >> 1) * .5, n = [norm.x, norm.y, norm.z];
      const P = (i2, j) => [x + sd[0] * i2 - ax[0] * .06 + ax[0] * j, y + sd[1] * i2 - ax[1] * .06 + ax[1] * j, z + sd[2] * i2 - ax[2] * .06 + ax[2] * j];
      const c4 = [[P(-1, 0), [u0, v0 + .5]], [P(1, 0), [u0 + .5, v0 + .5]], [P(1, 1.1), [u0 + .5, v0]], [P(-1, 1.1), [u0, v0]]];
      for (const e of [0, 1, 2, 0, 2, 3]) green.vert(c4[e][0], n, c4[e][1], col);
    }
  }
  return { wood: wood.build(), green: green.build(), tris: wood.tris + green.tris };
}

// 竹叶、竹竿的材质：越高摆得越多；叶子两面同一个法线（不然背面发黑），透一点光
export function bambooMaterials(wind, { leafMap, culmMap }) {
  const sway = 'float ph=instanceMatrix[3].x*.37+instanceMatrix[3].z*.23, bend=position.y*position.y*.0006; transformed.x+=bend*sin(wind*.9+ph)+.025*sin(wind*3.1+ph+position.y*2.)*step(3.,position.y); transformed.z+=bend*.6*sin(wind*.7+ph*1.7);';
  const patch = (m, leaf) => {
    m.onBeforeCompile = (s) => {
      s.uniforms.wind = wind; s.vertexShader = 'uniform float wind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n{ ${sway} }`);
      if (leaf) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal); nonPerturbedNormal=normal;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.26,.30,.14);');
    };
    m.customProgramCacheKey = () => (leaf ? 'bamboo-leaf' : 'bamboo-culm');
    return m;
  };
  return {
    leaf: patch(new T.MeshLambertMaterial({ name: 'bamboo-leaf', map: leafMap, vertexColors: true, side: T.DoubleSide, alphaTest: .36 }), true),
    culm: patch(new T.MeshStandardMaterial({ name: 'bamboo-culm', map: culmMap, vertexColors: true, roughness: .5, emissive: 0x161c08 }), false),
  };
}
