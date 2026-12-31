// 静山寺 · 佛从忉利天下来的三道宝阶（#675）。依据和取舍：docs/sutra/places/jeweled-stairs.md
//   经（摩诃摩耶经卷上）：中阎浮檀金、右琉璃、左玛瑙，栏楯雕镂。
//   史（巴尔胡特、桑奇的石栏楯）：立柱、横木、压顶、莲花圆章；横木三根待核。其余（尺寸、花瓣、莲蕾柱头、云光）都是设计。
// 坐标是忉利天地图的：x 向东，北是 -z，米；位置只从 shared/trayastrimsa.js 读。只做阶道，没有人物，不放灯光。
// 近处画细的，远处换粗的（near-far.js）。底下的云海是忉利天场景的，这里只把阶道化进它的光里。
// 构件都是实例；三种材质是同一个程序，照每个实例的 aStone 分（0 玛瑙、1 阎浮檀金、2 琉璃），所以一种构件只画一次。
import * as THREE from '../vendor/three.module.min.js';
import { HERO_FRAG, HERO_VERT, PEEK, SWAP_FRAG, SWAP_VERT, createSwaps, heroUniforms } from './near-far.js';
import { STAIRS, elevation, buildTrayastrimsa } from '../shared/trayastrimsa.js';

const { x0, x1, drop, half, lanes } = STAIRS;
export const SLOPE = drop / (x1 - x0), PER_BAY = 3;            // 一间栏杆三级
const STEPS = Math.round(drop / (1 / 6) / PER_BAY) * PER_BAY, TREAD = (x1 - x0) / STEPS, RISE = drop / STEPS, BAY = TREAD * PER_BAY;
const BAYS = STEPS / PER_BAY; // 走得到的一段；再往下还有一段没入云光（设计）
const EDGE = 0.05;                                       // 踏步伸进边石底下多少，也是栏杆离可走范围最少多少
const CURB = 0.44, RAIL_OFF = half + EDGE + CURB / 2;    // 边石宽；栏杆中线离这一道的中线多远
const KIND = { 玛瑙: 0, 阎浮檀金: 1, 琉璃: 2 };
const lineY = (x) => -SLOPE * (x - x0);                  // 坡线；走得到的一段等于 elevation(x)
export const LAYOUT = Object.freeze({ STEPS, TREAD, RISE, BAY, BAYS, RAIL_OFF, CURB });
export const EDGE_Z = Object.freeze([-1, 1].map((d) => lanes[d < 0 ? 0 : 2].z + d * (RAIL_OFF + CURB / 2 + .06))); // 整座宝阶连线脚的北缘、南缘
export const MIST = [1, .9, .68];                       // 阶道没进去的云光（线性颜色），云海照这个颜色接
// 第 i 级的面有多高：这一级中点的地面高度，所以和 elevation 最多差半级
export const stepY = (i) => (i < STEPS ? elevation(x0 + (i + .5) * TREAD) : lineY(x0 + (i + .5) * TREAD));

// ---------- 几何：不共用顶点的三角形；color.r 是凹处的暗，color.g 是薄处的透 ----------
class Shape {
  constructor() { this.p = []; this.c = []; }
  tri(a, b, c, s = 1, t = 0) { this.p.push(...a, ...b, ...c); const S = Array.isArray(s) ? s : [s, s, s]; for (const v of S) this.c.push(v, t, 0); return this; }
  quad(a, b, c, d, s = 1, t = 0) { const S = Array.isArray(s) ? s : [s, s, s, s]; return this.tri(a, b, c, [S[0], S[1], S[2]], t).tri(a, c, d, [S[0], S[2], S[3]], t); }
  box(ax, bx, ay, by, az, bz, s = 1, t = 0) {
    const v = (x, y, z) => [x ? bx : ax, y ? by : ay, z ? bz : az];
    this.quad(v(0,1,0), v(0,1,1), v(1,1,1), v(1,1,0), s, t).quad(v(0,0,0), v(1,0,0), v(1,0,1), v(0,0,1), s * .6, t);
    this.quad(v(0,0,1), v(1,0,1), v(1,1,1), v(0,1,1), s, t).quad(v(1,0,0), v(0,0,0), v(0,1,0), v(1,1,0), s, t);
    return this.quad(v(1,0,1), v(1,0,0), v(1,1,0), v(1,1,1), s, t).quad(v(0,0,0), v(0,0,1), v(0,1,1), v(0,1,0), s, t);
  }
  // 截面 [z, y, 暗, 透]（从 +x 看过去逆时针）沿着坡拉长；cap：两头封起来
  sweep(pts, ax, bx, slope, cap) {
    const at = (x, q) => [x, q[1] - slope * x, q[0]], n = pts.length;
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; this.quad(at(ax, a), at(bx, a), at(bx, b), at(ax, b), [a[2] ?? 1, a[2] ?? 1, b[2] ?? 1, b[2] ?? 1], a[3] ?? 0); }
    if (cap) for (let i = 1; i < n - 1; i++) { this.tri(at(bx, pts[0]), at(bx, pts[i + 1]), at(bx, pts[i])); this.tri(at(ax, pts[0]), at(ax, pts[i]), at(ax, pts[i + 1])); }
    return this;
  }
  // 绕 y 转一圈；pts：[半径, y, 暗, 透]，由下往上
  lathe(pts, n, wave = 0) {
    const at = (q, k) => { const a = k / n * Math.PI * 2, r = q[0] * (wave && k % 2 ? 1 - wave : 1); return [Math.sin(a) * r, q[1], Math.cos(a) * r]; };
    for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < n; k++) {
      const a = pts[i], b = pts[i + 1], s = [a[2] ?? 1, a[2] ?? 1, b[2] ?? 1, b[2] ?? 1];
      if (b[0] < 1e-4) this.tri(at(a, k), at(a, k + 1), at(b, k), [s[0], s[0], s[2]], a[3]); else if (a[0] < 1e-4) this.tri(at(a, k), at(b, k + 1), at(b, k), [s[0], s[2], s[2]], a[3]); else this.quad(at(a, k), at(a, k + 1), at(b, k + 1), at(b, k), s, a[3]);
    }
    return this;
  }
  // 莲花圆章：贴在 z 面上（dir ±1），两层尖瓣、莲心、一圈边。part：1 上半、-1 下半、0 整朵
  lotus(cx, cy, z, r, dir, part = 0, petals = 12) {
    const from = part < 0 ? Math.PI : 0, span = part ? Math.PI : Math.PI * 2, n = part ? petals / 2 : petals;
    const P = (a, q, h) => [cx + dir * Math.cos(a) * q * r, cy + Math.sin(a) * q * r, z + dir * h * r];
    const T = (a, b, c, s, t) => this.tri(a, b, c, s, t);
    for (let i = 0; i < n; i++) {
      const w = span / n, a = from + w * (i + .5), l = a - w * .5, m = a + w * .5;
      T(P(a, .2, .1), P(l, .66, .04), P(a, .6, .26), [.45, .6, 1], .5); T(P(a, .2, .1), P(a, .6, .26), P(m, .66, .04), [.45, 1, .6], .5);
      T(P(l, .66, .04), P(a, .94, .06), P(a, .6, .26), [.5, .8, 1], .5); T(P(a, .94, .06), P(m, .66, .04), P(a, .6, .26), [.8, .5, 1], .5);
      this.quad(P(l, 1.1, 0), P(m, 1.1, 0), P(m, 1.02, .17), P(l, 1.02, .17), [.6, .6, 1, 1], .3); this.quad(P(l, 1.02, .17), P(m, 1.02, .17), P(m, .92, .02), P(l, .92, .02), [1, 1, .4, .4], .3);
      T(P(l, .3, .1), P(m, .3, .1), P(from + span / 2, 0, .3), [.55, .55, 1], .4);
    }
    return this;
  }
  // 远处的圆章：一片六边形，明暗取整朵莲花的平均
  disc(cx, cy, z, r, dir) {
    const at = (k) => [cx + dir * Math.cos(k * Math.PI / 3) * r, cy + Math.sin(k * Math.PI / 3) * r, z];
    for (let k = 1; k < 5; k++) this.tri(at(0), at(k), at(k + 1), .75, .4);
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    // 转折小于 40 度的面之间照顺滑的曲面打光，更陡的留着棱
    g.computeVertexNormals(); const N = g.attributes.normal, at = new Map(), n = [], out = new Float32Array(N.array.length);
    for (let i = 0; i < N.count; i++) { const k = [0, 1, 2].map((q) => Math.round(this.p[i * 3 + q] * 2000)).join(); (at.get(k) || at.set(k, []).get(k)).push(i); n.push([N.getX(i), N.getY(i), N.getZ(i)]); }
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (const same of at.values()) {
      const faces = []; for (const j of same) if (!faces.some((f) => dot(f, n[j]) > .9999)) faces.push(n[j]); // 同一个平面只算一次，一间和一间的接缝才对得上
      for (const i of same) for (const f of faces) if (dot(n[i], f) > .766) for (let q = 0; q < 3; q++) out[i * 3 + q] += f[q];
    }
    N.array.set(out); g.normalizeNormals(); return g;
  }
}

// 一级踏步：原点在这一级的后沿、面上；往 +x 下去。前沿圆角，立面缩进去，雕一排仰莲瓣（设计）
function stepShape(width, petals) {
  const s = new Shape(), w = width / 2, T = TREAD, n = .04, face = T - .042;
  const prof = [[-.05, 0, .5], [.1, 0, .9], [T - n, 0, 1], [T - n * .3, -n * .3, 1], [T, -n, 1], [T - .006, -n * 1.7, .8], [face, -n * 1.9, .42], [face, -RISE - .03, .5]];
  for (let i = 0; i + 1 < prof.length; i++) { const [ax, ay, as] = prof[i], [bx, by, bs] = prof[i + 1]; s.quad([ax, ay, -w], [ax, ay, w], [bx, by, w], [bx, by, -w], [as, as, bs, bs], i > 1 && i < 5 ? 1 : 0); }
  const pw = width / petals, lo = -RISE + .004, hi = -n * 2.1;
  for (let i = 0; i < petals; i++) {
    const z = -w + (i + .5) * pw, q = pw * .47, at = (dx, y, dz) => [face + dx, y, z + dz * q], C = at(.034, lo + (hi - lo) * .45, 0);
    const rim = [at(0, lo, .72), at(0, lo + (hi - lo) * .36, 1), at(.004, lo + (hi - lo) * .74, .55), at(.014, hi, 0), at(.004, lo + (hi - lo) * .74, -.55), at(0, lo + (hi - lo) * .36, -1), at(0, lo, -.72)];
    for (let k = 0; k < 7; k++) s.tri(rim[k], C, rim[(k + 1) % 7], [.5, 1, .5], .6);
  }
  return s.geometry();
}
// 踏步底下的石体，一间一段；底面看得到，所以有一道肋
function slabShape(width) {
  const w = width / 2, t = -RISE / 2 - .03;
  return new Shape().sweep([[-w, t], [-w, -.72, .6], [w, -.72, .6], [w, t]], 0, BAY, SLOPE).sweep([[-w, -.72, .5], [-w, -.84, .8], [w, -.84, .8], [w, -.72, .5]], BAY * .5 - .16, BAY * .5 + .16, SLOPE, true).geometry();
}
// 边石：盖住踏步两端，上面立栏杆；外侧几道线脚。dir：+1 外侧朝 +z
function curbShape(rich) {
  const h = CURB / 2, side = !rich ? [[h, .1, .9], [h, .0, 1, .3], [h, -.7, 1, .3], [h - .05, -.95, .7]] : [[h, .1, .9], [h + .035, .06, 1, .5], [h + .035, .0, 1, .3], [h - .03, -.05, .5], [h - .03, -.55, .6], [h + .03, -.6, 1, .4], [h + .03, -.7, 1, .3], [h - .05, -.78, .7], [h - .05, -.95, .7]];
  const inner = side.map(([z, ...r]) => [z > h ? h : z, ...r]); // 里侧不凸出来，两面各看各的
  const pts = [[h - .04, .15, 1, .6], ...side, ...inner.reverse().map(([z, ...r]) => [-z, ...r]), [-h + .04, .15, 1, .6]].reverse();
  const s = new Shape().sweep(pts, 0, BAY, SLOPE);
  if (rich) for (const d of [1, -1]) s.lotus(BAY / 2, -.3 - SLOPE * BAY / 2, d * (h - .03), .17, d, 0, 8);
  return s.geometry();
}
// 立柱：四角削掉；中间一朵、上下各半朵莲花（史）
function postShape(rich) { // 远处的：圆章只留一片圆的凸面
  const s = new Shape(), a = .13, b = .1, k = .035, y0 = .05, y1 = .99;
  const ring = [[a, b - k], [a - k, b], [-a + k, b], [-a, b - k], [-a, -b + k], [-a + k, -b], [a - k, -b], [a, -b + k]];
  ring.forEach(([x, z], i) => { const [u, v] = ring[(i + 7) % 8]; s.quad([x, y0, z], [u, y0, v], [u, y1, v], [x, y1, z], [.6, .6, 1, 1], i % 2 ? .6 : .1); });
  if (!rich) for (const d of [1, -1]) s.disc(0, .57, d * (b + .012), .12, d);
  else for (const d of [1, -1]) s.lotus(0, .57, d * b, .115, d, 0, 8).lotus(0, .235, d * b, .1, d, 1, 8).lotus(0, .905, d * b, .1, d, -1, 8);
  return s.geometry();
}
// 一间里的三根横木（三根：待核）和中间的莲花；横木顺着坡。截面两头尖中间鼓（设计）
function barShape(rich) {
  const s = new Shape(), y = [.34, .57, .8];
  for (const c of y) s.sweep(!rich ? [[0, c + .08, .8, .6], [-.06, c, 1, .1], [0, c - .08, .6, .2], [.06, c, 1, .1]] : [[0, c + .08, .8, .6], [.045, c + .045, 1, .2], [.06, c, 1, .1], [.045, c - .045, .8, .1], [0, c - .08, .6, .2], [-.045, c - .045, .8, .1], [-.06, c, 1, .1], [-.045, c + .045, 1, .2]].reverse(), .06, BAY - .06, SLOPE);
  const m = BAY / 2;
  if (!rich) for (const d of [1, -1]) s.disc(m, .57 - SLOPE * m, d * .075, .185, d);
  else for (const d of [1, -1]) {
    const y0 = .57 - SLOPE * m, at = (k, z = .05) => [m + d * Math.cos(k * Math.PI / 5) * .185, y0 + Math.sin(k * Math.PI / 5) * .185, d * z];
    for (let k = 0; k < 10; k++) s.tri([m, y0, d * .05], at(k), at(k + 1), .42).quad(at(k, 0), at(k + 1, 0), at(k + 1), at(k), .8, .3); // 圆章的底板，有厚度：横木之间的空档不透出另一面的背后
    s.lotus(m, y0, d * .05, .165, d, 0, 10);
  }
  return s.geometry();
}
// 压顶：圆背；两面一排小莲瓣（设计）
function copingShape(rich) {
  const pts = [[.13, .95, .6], [.155, .985, 1, .2], [.155, 1.1, 1, .2], [.12, 1.17, 1, .5], [.05, 1.205, 1, .6]];
  const s = new Shape().sweep([...pts, ...pts.map(([z, ...r]) => [-z, ...r]).reverse()], 0, BAY, SLOPE);
  if (rich) for (const d of [1, -1]) for (let i = 0, n = 10, w = BAY / n; i < n; i++) {
    const c = (i + .5) * w, P = (x, y, h) => [c + d * x * w, y - SLOPE * (c + d * x * w), d * (.155 + h)];
    const A = P(-.42, 1.09, .001), B = P(.42, 1.09, .001), U = P(0, .985, .004), C = P(0, 1.055, .026);
    s.tri(A, U, C, [.5, .8, 1], .4).tri(U, B, C, [.8, .5, 1], .4).tri(B, A, C, [.5, .5, 1], .4);
  }
  return s.geometry();
}
// 望柱：起头、中间、收尾的大柱，柱脚往下包住边石的断口；柱头是覆莲、方台和莲蕾（设计）
function newelShape(n, rich) {
  const s = new Shape(), a = .19;
  s.box(-a, a, -1.06, .16, -.26, .26, .9, .1).box(-a, a, .16, .24, -a - .035, a + .035, 1, .4).box(-a + .025, a - .025, .22, 1.22, -a, a, 1, .15);
  if (!rich) for (const d of [1, -1]) s.disc(0, .74, d * (a + .015), .15, d);
  else for (const d of [1, -1]) s.lotus(0, .74, d * a, .145, d).lotus(0, .32, d * a, .12, d, 1, 10).lotus(0, 1.16, d * a, .12, d, -1, 10);
  s.box(-a, a, 1.22, 1.29, -a - .03, a + .03, 1, .5);
  s.lathe([[.1, 1.29, .5], [.185, 1.33, .8, .5], [.17, 1.38, 1, .6], [.1, 1.42, .6, .4]], n, .08);
  s.lathe([[.085, 1.41, .5], [.135, 1.48, .9, .6], [.14, 1.55, 1, .7], [.1, 1.65, 1, .9], [.035, 1.74, 1, 1], [0, 1.79, 1, 1]], n, .06);
  return s.geometry();
}

// ---------- 材质 ----------
function noiseVolume(n = 32) {
  let seed = 675; const rnd = () => ((seed = Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 | 0) >>> 0) / 4294967296;
  const d = new Uint8Array(n ** 3).map(() => rnd() * 256), t = new THREE.Data3DTexture(d, n, n, n);
  t.format = THREE.RedFormat; t.unpackAlignment = 1; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true;
  return t;
}
const STONE_GLSL = /* glsl */`
uniform mediump sampler3D uNoise; uniform vec3 uMist; uniform vec2 uMistY;
varying vec3 wpos; varying float vStone;
float noise(vec3 p){ vec3 f = fract(p); return texture(uNoise, (floor(p) + f * f * (3. - 2. * f) + .5) / 32.).r; }
// 假的四周：上面天青、天边亮、底下云光。不用环境贴图，也不用透射
vec3 around(vec3 r){
  vec3 c = mix(vec3(1.25,1.15,1.), vec3(.42,.52,.7), smoothstep(.05,.6,abs(r.y))); c = mix(c, vec3(.34,.26,.2), smoothstep(-.02,-.35,r.y));
  return c * (.75 + .5 * noise(r * 4. + 9.));
}`;
// 高精度的栏楯（stairs-hero.js）用同一种石头，多一张雕刻的贴图：法线、凹处的暗、磨亮的边。花纹的方向从画面上相邻的点算出来，不用另外存切线
const CARVED = { head: 'uniform mediump sampler2DArray uCarve; varying vec3 vCarve;\n', body: `
      vec4 cut4 = texture(uCarve, vec3(vCarve.xy, floor(vCarve.z + .5))); vec3 carved = normalize(vNormal);
      { vec3 e1 = dFdx(-vViewPosition), e2 = dFdy(-vViewPosition), q1 = cross(e2, carved), q2 = cross(carved, e1); vec2 u1 = dFdx(vCarve.xy), u2 = dFdy(vCarve.xy), rise = (cut4.rg * 2. - 1.) * 2.;
        vec3 du = q1 * u1.x + q2 * u2.x, dv = q1 * u1.y + q2 * u2.y; carved = normalize(carved - rise.x * du / max(length(du), 1e-9) - rise.y * dv / max(length(dv), 1e-9)); }` };
export function stoneMaterial(uniforms, lowPower, hero = false) {
  const m = new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0x222222, shininess: 50 }); if (hero) m.defines = { HERO: '' };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = SWAP_VERT.head + HERO_VERT.head + (hero ? 'varying vec3 vCarve;\n' : '') + 'attribute float aStone; attribute vec3 color; varying vec3 wpos; varying float vStone; varying vec2 vCut;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>${SWAP_VERT.body}${HERO_VERT.body}${hero ? 'vCarve = vec3(uv, color.b);' : ''}
      vec4 at4 = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        at4 = instanceMatrix * at4;
      #endif
      wpos = (modelMatrix * at4).xyz; vStone = aStone; vCut = color.rg;`);
    sh.fragmentShader = SWAP_FRAG.head + HERO_FRAG.head + (hero ? CARVED.head : '') + STONE_GLSL + 'varying vec2 vCut;\n' + sh.fragmentShader
      .replace('#include <clipping_planes_fragment>', SWAP_FRAG.body + HERO_FRAG.body + `if(wpos.y > ${(SLOPE * x0 + .25).toFixed(3)} - ${SLOPE.toFixed(5)} * wpos.x){ ${PEEK} }`) // 脚下的踏步不打网点
      .replace('#include <color_fragment>', `${hero ? CARVED.body : ''}
      vec3 toEye = normalize(cameraPosition - wpos), wn = inverseTransformDirection(${hero ? 'carved' : 'normalize(vNormal)'}, viewMatrix);
      float facingUp = clamp(dot(toEye, wn), 0., 1.), fres = pow(1. - facingUp, 4.), ao = vCut.x${hero ? ' * cut4.b * (.35 + .65 * cut4.b)' : ''}, thin = ${hero ? 'max(vCut.y * .6, cut4.a), rim = max(cut4.a, smoothstep(.6, 1., vCut.y) * .8)' : 'vCut.y'};
      vec3 gloss, sheen = vec3(0.); float shine;
      if (vStone < .5) { // 玛瑙：弯曲的层状纹
        float w = noise(wpos * vec3(.7, 1.4, .9)) * 1.5${lowPower ? '' : ' + noise(wpos * vec3(2.1, 3.6, 2.4) + 5.) * .4'};
        float b = (wpos.y * .8 + wpos.z * .45 + wpos.x * .3 + w) * 5.5, f = fract(b), id = floor(b);
        float tone = mix(fract(sin(id * 12.99) * 43.7), fract(sin((id + 1.) * 12.99) * 43.7), smoothstep(.7, 1., f));
        vec3 c = mix(vec3(.2,.03,.012), vec3(.66,.17,.04), smoothstep(.0,.5,tone)); c = mix(c, vec3(.9,.62,.36), smoothstep(.62,.95,tone));
        c = mix(c, vec3(.98,.86,.7), smoothstep(.09, .02, abs(f - .82)) * .75 * step(.45, fract(id * .37)));
        float blur = fwidth(b); c *= 1. - .1 * (.5 + .5 * cos(b * 18.85)) * (1. - smoothstep(.04, .14, blur)); // 层里还有细层；远了就化成一片，不闪
        c = mix(c, vec3(.55,.2,.085), smoothstep(.35, 1.3, blur));
        c *= .8; diffuseColor.rgb = c; gloss = vec3(.05 + .5 * fres); sheen = c * vec3(.5,.22,.1) * thin; shine = 1.;
      } else if (vStone < 1.5) { // 阎浮檀金：带红的暖金
        float h = noise(wpos * 9.); wn = normalize(wn + (vec3(h, noise(wpos * 9. + 11.), noise(wpos * 9. + 23.)) - .5) * .08);
        diffuseColor.rgb = vec3(.3,.115,.012); gloss = mix(vec3(.84,.43,.075), vec3(.95,.7,.4), fres) * (.62 + .76 * noise(wpos * vec3(2.2, 2.2, .45))); shine = 5.; // 反光一深一浅，看得出是金属
      } else { // 琉璃：深青；往里看得到深浅，薄的边上透亮
        vec3 into = wpos - refract(-toEye, wn, .66) * -.35;
        float deep = noise(into * 2.4)${lowPower ? '' : ' * .65 + noise(into * 6. + 3.) * .35'};
        diffuseColor.rgb = mix(vec3(.003,.014,.085), vec3(.008,.1,.3), smoothstep(.3,.8,deep));
        sheen = vec3(.015,.24,.5) * (thin * .5 + pow(1. - facingUp, 2.) * .4 + smoothstep(.6,.95,deep) * .25); gloss = vec3(.7,.95,1.3) * (.07 + .45 * fres); shine = 3.;
      }${hero ? '\n      gloss *= 1. + .9 * rim; if (vStone < .5) sheen += diffuseColor.rgb * .7 * rim; if (vStone > 1.5) sheen += vec3(.03,.21,.42) * rim; // 凸起的边磨得亮；琉璃薄的边透光，深青里才看得出雕的是什么' : ''}
      diffuseColor.rgb *= ao;`)
      .replace('#include <normal_fragment_maps>', hero ? 'normal = carved;' : '#include <normal_fragment_maps>')
      .replace('#include <specularmap_fragment>', 'float specularStrength = shine * ao;')
      .replace('#include <opaque_fragment>', `
      float lit = clamp(dot(reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(.004)), vec3(.333)) * 1.35, 0., 1.4);
      outgoingLight += (around(reflect(-toEye, wn)) * gloss + sheen) * ao * lit;
      outgoingLight = mix(outgoingLight, uMist, smoothstep(uMistY.x, uMistY.y, wpos.y));${hero ? ' outgoingLight*=1.14;' : ''} // 细的雕得深，暗一点：提回来，换的时候不变暗
      #include <opaque_fragment>`);
  };
  return m;
}
// sea：云海的高度；peek：访客的位置（uniform，和场景共用）
export async function buildStairs({ lowPower = false, signal, sea = -drop - 2.5, peek = { value: new THREE.Vector4() }, heroes = heroUniforms() } = {}) {
  signal?.throwIfAborted?.();
  const group = new THREE.Group(); group.name = 'jeweled-stairs';
  const FAR_BAYS = Math.ceil((lineY(x1) - sea + 2) / SLOPE / BAY); // 栏杆最高的地方也没进云海为止
  const uniforms = { peek, ...heroes, uNoise: { value: noiseVolume() }, uMist: { value: new THREE.Color(...MIST) }, uMistY: { value: new THREE.Vector2(-drop - .3, sea + .3) } };
  const stone = stoneMaterial(uniforms, lowPower), m4 = new THREE.Matrix4(), swaps = createSwaps();
  // list：[x, y, z, 材质, 沿 x 缩多少]
  const add = (name, geometry, list) => {
    const mesh = new THREE.InstancedMesh(geometry, stone, list.length); mesh.name = 'stairs-' + name;
    list.forEach(([x, y, z, , sx = 1], i) => mesh.setMatrixAt(i, m4.makeScale(sx, 1, 1).setPosition(x, y, z)));
    geometry.setAttribute('aStone', new THREE.InstancedBufferAttribute(new Float32Array(list.map((q) => q[3])), 1));
    mesh.computeBoundingSphere(); group.add(mesh); return mesh;
  };

  // 相邻两道之间的栏杆到哪里为止、哪里走得过去：照共享地图的障碍
  const { blocks } = buildTrayastrimsa(), open0 = Math.round((Math.max(...blocks.rail0.map((p) => p[0])) - x0) / BAY);
  const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i), all = BAYS + FAR_BAYS, bx = (i) => x0 + i * BAY;
  const steps = [], slabs = [], curbs = [], posts = [], bars = [], newels = [], spots = [], TUCK = .04;
  lanes.forEach((lane, li) => {
    const k = KIND[lane.stone];
    for (const i of range(0, all * PER_BAY)) steps.push([x0 + i * TREAD, stepY(i), lane.z, k]);
    for (const i of range(0, all)) slabs.push([bx(i), lineY(bx(i)), lane.z, k]);
    for (const side of [-1, 1]) {
      const z = lane.z + side * RAIL_OFF, gap = side < 0 ? li > 0 : li < lanes.length - 1; // gap：靠着另一道，下面有一段走得过去
      const runs = gap ? [[0, open0], [BAYS, all]] : [[0, all]];
      for (const [a, b] of runs) {
        const big = new Map(range(a, b + 1).filter((i) => i === a || i === b || i % 7 === 0 || i === BAYS).map((i) => [i, i === a ? .19 : i === b ? -.19 : 0]));
        for (const i of range(a, b)) { const at = [bx(i) + (i === a ? TUCK : 0), lineY(bx(i)), z, k, i === a || i === b - 1 ? 1 - TUCK / BAY : 1]; curbs.push(at); bars.push(at); } // 头尾两间缩一点，断口收在望柱里面
        for (const i of range(a, b + 1)) { const x = bx(i) + (big.get(i) ?? 0), at = [x, lineY(x), z, k]; if (big.has(i)) newels.push(at); else posts.push(at); }
        for (const i of range(a, b)) { // 一间栏楯一个 spot（hero.js）：这一间原来的横木、压顶、边石、开头的柱子，原点都在圈里
          const x = bx(i) + BAY / 2, ends = [i, i + 1].filter((j) => big.has(j) && (j === i || j === b)).map((j) => bx(j) + big.get(j));
          if (lineY(x) + 1.2 > sea) spots.push({ x, y: lineY(x), z, stone: k, bay: [bx(i) + (i === a ? TUCK : 0), lineY(bx(i)), i === a || i === b - 1 ? 1 - TUCK / BAY : 1], post: big.has(i) ? null : bx(i), newels: ends, boxes: [[x - .01, lineY(x), z, BAY / 2 - .001, 2, .1]] });
        }
      }
    }
  });
  // 近处细、远处粗；细的那一圈多大照看得出差别的距离定
  const W = 2 * (half + EDGE), R = lowPower ? 1 : 2;
  const pair = (name, list, fine, plain, r = R) => { swaps.near(add(name, fine, list), r); swaps.far(add(name + '-far', plain, list), r); };
  pair('step', steps, stepShape(W, lowPower ? 12 : 18), stepShape(W, 0));
  pair('curb', curbs, curbShape(true), curbShape(false)); pair('post', posts, postShape(true), postShape(false));
  pair('bar', bars, barShape(true), barShape(false)); pair('coping', bars, copingShape(true), copingShape(false));
  pair('newel', newels, newelShape(12, true), newelShape(6, false), R + 4);
  add('slab', slabShape(W), slabs);
  // 三道相通的一小段（共享地图最下面 3 米没有栏杆）：补上踏步，照中道用金（设计）
  const gapW = lanes[1].z - lanes[0].z - W, cross = [0, 1].map((i) => (lanes[i].z + lanes[i + 1].z) / 2), links = range(open0, BAYS);
  add('link-step', stepShape(gapW, 9), cross.flatMap((z) => range(open0 * PER_BAY, BAYS * PER_BAY).map((i) => [x0 + i * TREAD, stepY(i), z, 1])));
  add('link-slab', slabShape(gapW), cross.flatMap((z) => links.map((i) => [bx(i), lineY(bx(i)), z, 1])));
  // 顶端接进地面底下的石座，不露出断口
  add('root', new Shape().box(-1.2, .02, -1, -.06, -half - EDGE - CURB, half + EDGE + CURB).geometry(), lanes.map((l) => [x0, 0, l.z, KIND[l.stone]]));

  group.updateMatrixWorld(true);
  return {
    group, update: swaps.update,
    // 走近时最近的几间换成高精度的（stairs-hero.js）。面数：最近 3 间各约 8,500（原来 860），其余 5 间和手机的 4 间各约 2,900
    hero: { key: '宝阶的栏楯', spots, preload: 34, near: 8, far: 11, free: 60, fade: 450, tiers: { hero: { slots: 6, faces: 42000 }, mid: { slots: 4, faces: 17500 } }, load: async (o) => (await import('./stairs-hero.js')).build({ ...o, uniforms, lowPower }) },
    dispose() {
      group.removeFromParent(); for (const o of group.children) { o.geometry.dispose(); o.dispose(); }
      stone.dispose(); uniforms.uNoise.value.dispose();
    },
  };
}
