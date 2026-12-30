// 静山寺 · 佛从忉利天下来的三道宝阶（#675）。依据和取舍：docs/sutra/places/jeweled-stairs.md
//   经（摩诃摩耶经卷上）：中阎浮檀金、右琉璃、左玛瑙，栏楯雕镂。
//   史（巴尔胡特、桑奇的石栏楯）：立柱、横木、压顶、莲花圆章；横木三根待核。其余（尺寸、花瓣、莲蕾柱头、云光）都是设计。
// 坐标是忉利天地图的：x 向东，北是 -z，米；位置只从 shared/trayastrimsa.js 读。只做阶道，没有人物，不放灯光。
// 构件都是实例；三种材质是同一个程序，照每个实例的 aStone 分（0 玛瑙、1 阎浮檀金、2 琉璃），所以一种构件只画一次。
import * as THREE from '../vendor/three.module.min.js';
import { STAIRS, elevation, buildTrayastrimsa } from '../shared/trayastrimsa.js';

const { x0, x1, drop, half, lanes } = STAIRS;
const SLOPE = drop / (x1 - x0), PER_BAY = 3;            // 一间栏杆三级
const STEPS = Math.round(drop / (1 / 6) / PER_BAY) * PER_BAY, TREAD = (x1 - x0) / STEPS, RISE = drop / STEPS, BAY = TREAD * PER_BAY;
const BAYS = STEPS / PER_BAY, FAR_BAYS = Math.ceil(36 / BAY); // 走得到的一段；再往下没入云光的一段（设计）
const EDGE = 0.05;                                       // 踏步伸进边石底下多少，也是栏杆离可走范围最少多少
const CURB = 0.44, RAIL_OFF = half + EDGE + CURB / 2;    // 边石宽；栏杆中线离这一道的中线多远
const KIND = { 玛瑙: 0, 阎浮檀金: 1, 琉璃: 2 };
const lineY = (x) => -SLOPE * (x - x0);                  // 坡线；走得到的一段等于 elevation(x)
export const LAYOUT = Object.freeze({ STEPS, TREAD, RISE, BAY, BAYS, FAR_BAYS, RAIL_OFF, CURB });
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
  const h = CURB / 2, side = [[h, .1, .9], [h + .035, .06, 1, .5], [h + .035, .0, 1, .3], [h - .03, -.05, .5], [h - .03, -.55, .6], [h + .03, -.6, 1, .4], [h + .03, -.7, 1, .3], [h - .05, -.78, .7], [h - .05, -.95, .7]];
  const inner = side.map(([z, ...r]) => [z > h ? h : z, ...r]); // 里侧不凸出来，两面各看各的
  const pts = [[h - .04, .15, 1, .6], ...side, ...inner.reverse().map(([z, ...r]) => [-z, ...r]), [-h + .04, .15, 1, .6]].reverse();
  const s = new Shape().sweep(pts, 0, BAY, SLOPE);
  if (rich) for (const d of [1, -1]) s.lotus(BAY / 2, -.3 - SLOPE * BAY / 2, d * (h - .03), .17, d, 0, 10);
  return s.geometry();
}
// 立柱：四角削掉；中间一朵、上下各半朵莲花（史）
function postShape(rich) {
  const s = new Shape(), a = .13, b = .1, k = .035, y0 = .05, y1 = .99;
  const ring = [[a, b - k], [a - k, b], [-a + k, b], [-a, b - k], [-a, -b + k], [-a + k, -b], [a - k, -b], [a, -b + k]];
  ring.forEach(([x, z], i) => { const [u, v] = ring[(i + 7) % 8]; s.quad([x, y0, z], [u, y0, v], [u, y1, v], [x, y1, z], [.6, .6, 1, 1], i % 2 ? .6 : .1); });
  if (rich) for (const d of [1, -1]) s.lotus(0, .57, d * b, .115, d, 0, 10).lotus(0, .235, d * b, .1, d, 1, 10).lotus(0, .905, d * b, .1, d, -1, 10);
  return s.geometry();
}
// 一间里的三根横木（三根：待核）和中间的莲花；横木顺着坡。截面两头尖中间鼓（设计）
function barShape(rich) {
  const s = new Shape(), y = [.34, .57, .8];
  for (const c of y) s.sweep([[0, c + .08, .8, .6], [.045, c + .045, 1, .2], [.06, c, 1, .1], [.045, c - .045, .8, .1], [0, c - .08, .6, .2], [-.045, c - .045, .8, .1], [-.06, c, 1, .1], [-.045, c + .045, 1, .2]].reverse(), .06, BAY - .06, SLOPE);
  const m = BAY / 2;
  if (rich) for (const d of [1, -1]) {
    const y0 = .57 - SLOPE * m, at = (k, z = .05) => [m + d * Math.cos(k * Math.PI / 5) * .185, y0 + Math.sin(k * Math.PI / 5) * .185, d * z];
    for (let k = 0; k < 10; k++) s.tri([m, y0, d * .05], at(k), at(k + 1), .42).quad(at(k, 0), at(k + 1, 0), at(k + 1), at(k), .8, .3); // 圆章的底板，有厚度：横木之间的空档不透出另一面的背后
    s.lotus(m, y0, d * .05, .165, d);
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
function newelShape(n) {
  const s = new Shape(), a = .19;
  s.box(-a, a, -1.06, .16, -.26, .26, .9, .1).box(-a, a, .16, .24, -a - .035, a + .035, 1, .4).box(-a + .025, a - .025, .22, 1.22, -a, a, 1, .15);
  for (const d of [1, -1]) s.lotus(0, .74, d * a, .145, d).lotus(0, .32, d * a, .12, d, 1, 10).lotus(0, 1.16, d * a, .12, d, -1, 10);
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
uniform mediump sampler3D uNoise; uniform vec3 uMist; uniform vec2 uMistY; uniform float uTime;
varying vec3 vAt; varying float vStone;
float noise(vec3 p){ vec3 f = fract(p); return texture(uNoise, (floor(p) + f * f * (3. - 2. * f) + .5) / 32.).r; }
// 假的四周：上面天青、天边亮、底下云光。不用环境贴图，也不用透射
vec3 around(vec3 r){
  vec3 c = mix(vec3(1.25,1.15,1.), vec3(.42,.52,.7), smoothstep(.05,.6,abs(r.y))); c = mix(c, vec3(.34,.26,.2), smoothstep(-.02,-.35,r.y));
  return c * (.75 + .5 * noise(r * 4. + 9.));
}`;
function stoneMaterial(uniforms, lowPower) {
  const m = new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0x222222, shininess: 50 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = 'attribute float aStone; attribute vec3 color; varying vec3 vAt; varying float vStone; varying vec2 vCut;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 at4 = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        at4 = instanceMatrix * at4;
      #endif
      vAt = (modelMatrix * at4).xyz; vStone = aStone; vCut = color.rg;`);
    sh.fragmentShader = STONE_GLSL + 'varying vec2 vCut;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `
      vec3 toEye = normalize(cameraPosition - vAt), wn = inverseTransformDirection(normalize(vNormal), viewMatrix);
      float facingUp = clamp(dot(toEye, wn), 0., 1.), fres = pow(1. - facingUp, 4.), ao = vCut.x, thin = vCut.y;
      vec3 gloss, sheen = vec3(0.); float shine;
      if (vStone < .5) { // 玛瑙：弯曲的层状纹
        float w = noise(vAt * vec3(.7, 1.4, .9)) * 1.5${lowPower ? '' : ' + noise(vAt * vec3(2.1, 3.6, 2.4) + 5.) * .4'};
        float b = (vAt.y * .8 + vAt.z * .45 + vAt.x * .3 + w) * 5.5, f = fract(b), id = floor(b);
        float tone = mix(fract(sin(id * 12.99) * 43.7), fract(sin((id + 1.) * 12.99) * 43.7), smoothstep(.7, 1., f));
        vec3 c = mix(vec3(.2,.03,.012), vec3(.66,.17,.04), smoothstep(.0,.5,tone)); c = mix(c, vec3(.9,.62,.36), smoothstep(.62,.95,tone));
        c = mix(c, vec3(.98,.86,.7), smoothstep(.09, .02, abs(f - .82)) * .75 * step(.45, fract(id * .37)));
        float blur = fwidth(b); c *= 1. - .1 * (.5 + .5 * cos(b * 18.85)) * (1. - smoothstep(.04, .14, blur)); // 层里还有细层；远了就化成一片，不闪
        c = mix(c, vec3(.55,.2,.085), smoothstep(.35, 1.3, blur));
        diffuseColor.rgb = c; gloss = vec3(.05 + .5 * fres); sheen = c * vec3(.5,.22,.1) * thin; shine = 1.;
      } else if (vStone < 1.5) { // 阎浮檀金：带红的暖金
        float h = noise(vAt * 9.); wn = normalize(wn + (vec3(h, noise(vAt * 9. + 11.), noise(vAt * 9. + 23.)) - .5) * .08);
        diffuseColor.rgb = vec3(.42,.115,.018); gloss = mix(vec3(1.25,.49,.12), vec3(1.2,.76,.4), fres); shine = 7.;
      } else { // 琉璃：深青；往里看得到深浅，薄的边上透亮
        vec3 into = vAt - refract(-toEye, wn, .66) * -.35;
        float deep = noise(into * 2.4)${lowPower ? '' : ' * .65 + noise(into * 6. + 3.) * .35'};
        diffuseColor.rgb = mix(vec3(.003,.014,.085), vec3(.008,.1,.3), smoothstep(.3,.8,deep));
        sheen = vec3(.015,.24,.5) * (thin * .5 + pow(1. - facingUp, 2.) * .4 + smoothstep(.6,.95,deep) * .25); gloss = vec3(.7,.95,1.3) * (.07 + .45 * fres); shine = 3.;
      }
      diffuseColor.rgb *= ao;`)
      .replace('#include <specularmap_fragment>', 'float specularStrength = shine * ao;')
      .replace('#include <opaque_fragment>', `
      float lit = clamp(dot(reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(.004)), vec3(.333)) * 1.7, 0., 1.6);
      outgoingLight += (around(reflect(-toEye, wn)) * gloss + sheen) * ao * lit;
      outgoingLight = mix(outgoingLight, uMist, smoothstep(uMistY.x, uMistY.y, vAt.y));
      #include <opaque_fragment>`);
  };
  return m;
}
// 云光：一张底下的云海、几团飘的云。程序纹理，边缘化开
function cloudMaterial(uniforms, flat) {
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms }, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aPuff; varying vec2 vUv; varying vec3 vAt; varying vec4 vPuff; varying float vNear;
      #include <fog_pars_vertex>
      void main(){ vUv = uv * 2. - 1.; vPuff = aPuff;
        ${flat ? 'vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; vec4 mvPosition = viewMatrix * w;'
    : 'vec4 w = modelMatrix * vec4(aPuff.xyz, 1.); vec4 mvPosition = viewMatrix * w; mvPosition.xy += (uv - .5) * vec2(aPuff.w * 2.1, aPuff.w); vAt = w.xyz;'}
        vNear = -mvPosition.z; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform mediump sampler3D uNoise; uniform vec3 uMist; uniform vec2 uMistY; uniform float uTime; varying vec2 vUv; varying vec3 vAt; varying vec4 vPuff; varying float vNear;
      #include <fog_pars_fragment>
      float n3(vec3 p){ vec3 f = fract(p); return texture(uNoise, (floor(p) + f * f * (3. - 2. * f) + .5) / 32.).r; }
      void main(){
        ${flat ? 'vec3 p = vec3(vAt.xz * .14, uTime * .05);' : 'vec3 p = vec3(vUv * vec2(2.6, 1.5) + vAt.xz * .7, uTime * .04 + vAt.x);'}
        float n = n3(p) * .5 + n3(p * 2.1 + 4.) * .3 + n3(p * 4.3 + 8.) * .2, r = length(vUv);
        float a = ${flat ? '(1. - smoothstep(.45, 1., r)) * smoothstep(.1, .5, n + .25)' : '(1. - smoothstep(.15, 1., r)) * smoothstep(.28, .7, n + .22 * (1. - r)) * .8'};
        a *= smoothstep(1.5, 9., vNear);
        float up = smoothstep(.25, .75, n${flat ? '' : ' + vUv.y * .35'}), core = ${flat ? '1. - smoothstep(.0, .42, r)' : 'smoothstep(uMistY.x - 2., uMistY.y, vAt.y)'}; // 阶道没入的地方最亮
        ${flat ? 'a = max(a, smoothstep(.0, .6, core)); ' : ''}if (a < .004) discard;
        vec3 c = mix(mix(vec3(.5,.57,.76), vec3(1.,.96,.9), up), uMist, core);
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

export async function buildStairs({ lowPower = false, signal } = {}) {
  signal?.throwIfAborted?.();
  const group = new THREE.Group(); group.name = 'jeweled-stairs';
  const xe = x0 + (BAYS + FAR_BAYS) * BAY, yEnd = lineY(xe), rich = !lowPower;
  const uniforms = { uNoise: { value: noiseVolume() }, uTime: { value: 0 }, uMist: { value: new THREE.Color(1, .9, .68) }, uMistY: { value: new THREE.Vector2(-drop - .6, yEnd + 3) } };
  const stone = stoneMaterial(uniforms, lowPower), m4 = new THREE.Matrix4();
  // list：[x, y, z, 材质, 沿 x 缩多少]
  const add = (name, geometry, list, cast) => {
    const mesh = new THREE.InstancedMesh(geometry, stone, list.length); mesh.name = 'stairs-' + name;
    list.forEach(([x, y, z, , sx = 1], i) => mesh.setMatrixAt(i, m4.makeScale(sx, 1, 1).setPosition(x, y, z)));
    geometry.setAttribute('aStone', new THREE.InstancedBufferAttribute(new Float32Array(list.map((q) => q[3])), 1));
    mesh.castShadow = cast && !lowPower; mesh.receiveShadow = name !== 'slab'; mesh.computeBoundingSphere(); group.add(mesh);
    return mesh;
  };

  // 相邻两道之间的栏杆到哪里为止、哪里走得过去：照共享地图的障碍
  const { blocks } = buildTrayastrimsa(), open0 = Math.round((Math.max(...blocks.rail0.map((p) => p[0])) - x0) / BAY);
  const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i), all = BAYS + FAR_BAYS, bx = (i) => x0 + i * BAY;
  const steps = { near: [], far: [] }, slabs = [], curbs = { near: [], far: [] }, posts = { near: [], far: [] }, bars = { near: [], far: [] }, copings = { near: [], far: [] }, newels = [];
  const TUCK = .04, pick = (o, i) => (i < BAYS + 2 ? o.near : o.far);
  lanes.forEach((lane, li) => {
    const k = KIND[lane.stone];
    for (const i of range(0, all * PER_BAY)) pick(steps, i / PER_BAY).push([x0 + i * TREAD, stepY(i), lane.z, k]);
    for (const i of range(0, all)) slabs.push([bx(i), lineY(bx(i)), lane.z, k]);
    for (const side of [-1, 1]) {
      const z = lane.z + side * RAIL_OFF, gap = side < 0 ? li > 0 : li < lanes.length - 1; // gap：靠着另一道，下面有一段走得过去
      const runs = gap ? [[0, open0], [BAYS, all]] : [[0, all]];
      for (const [a, b] of runs) {
        const big = new Map(range(a, b + 1).filter((i) => i === a || i === b || i % 7 === 0 || i === BAYS).map((i) => [i, i === a ? .19 : i === b ? -.19 : 0]));
        for (const i of range(a, b)) { const at = [bx(i) + (i === a ? TUCK : 0), lineY(bx(i)), z, k, i === a || i === b - 1 ? 1 - TUCK / BAY : 1]; // 头尾两间缩一点，断口收在望柱里面
          pick(curbs, i).push(at); pick(bars, i).push(at); pick(copings, i).push(at); }
        for (const i of range(a, b + 1)) { const x = bx(i) + (big.get(i) ?? 0), at = [x, lineY(x), z, k]; if (big.has(i)) newels.push(at); else pick(posts, i).push(at); }
      }
    }
  });
  const W = 2 * (half + EDGE);
  for (const d of ['near', 'far']) {
    const r = rich && d === 'near', cast = d === 'near';
    add('step-' + d, stepShape(W, d === 'far' ? 0 : r ? 24 : 12), steps[d], false); add('curb-' + d, curbShape(r), curbs[d], cast); add('post-' + d, postShape(r), posts[d], cast);
    add('bar-' + d, barShape(d === 'near'), bars[d], cast); add('coping-' + d, copingShape(r), copings[d], cast);
  }
  add('slab', slabShape(W), slabs, false); add('newel', newelShape(lowPower ? 8 : 12), newels, true);
  // 三道相通的一小段（共享地图最下面 3 米没有栏杆）：补上踏步，照中道用金（设计）
  const gapW = lanes[1].z - lanes[0].z - W, cross = [0, 1].map((i) => (lanes[i].z + lanes[i + 1].z) / 2), links = range(open0, BAYS);
  add('link-step', stepShape(gapW, 9), cross.flatMap((z) => range(open0 * PER_BAY, BAYS * PER_BAY).map((i) => [x0 + i * TREAD, stepY(i), z, 1])), false);
  add('link-slab', slabShape(gapW), cross.flatMap((z) => links.map((i) => [bx(i), lineY(bx(i)), z, 1])), false);
  // 顶端接进地面底下的石座，不露出断口
  add('root', new Shape().box(-1.2, .02, -1, -.06, -half - EDGE - CURB, half + EDGE + CURB).geometry(), lanes.map((l) => [x0, 0, l.z, KIND[l.stone]]), false);

  // ---------- 云光（设计） ----------
  const midZ = lanes[1].z, seaY = yEnd + 2.6;
  const sea = new THREE.Mesh(new THREE.CircleGeometry(48, 40).rotateX(-Math.PI / 2), cloudMaterial(uniforms, true));
  sea.position.set(xe - 2, seaY, midZ); sea.name = 'stairs-cloud-sea'; sea.renderOrder = 2; group.add(sea);
  const n = lowPower ? 14 : 30, puffs = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), u = (i * .618034) % 1, side = i % 2 ? 1 : -1, x = x0 + 6 + t * (xe - x0 + 4);
    puffs.set([x, Math.min(lineY(x) - 3.4 - u * 2.5, -4) + t * 2.6, midZ + side * (3 + u * 15), 6 + u * 5], i * 4);
  }
  const quad = new THREE.PlaneGeometry(1, 1), pg = new THREE.InstancedBufferGeometry(); pg.index = quad.index; pg.attributes = { ...quad.attributes };
  pg.setAttribute('aPuff', new THREE.InstancedBufferAttribute(puffs, 4)); pg.instanceCount = n;
  pg.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + xe) / 2, yEnd / 2, midZ), (xe - x0) / 2 + 24);
  const clouds = new THREE.Mesh(pg, cloudMaterial(uniforms, false)); clouds.name = 'stairs-clouds'; clouds.renderOrder = 3; group.add(clouds);

  group.updateMatrixWorld(true);
  return {
    group,
    update(tms) { uniforms.uTime.value = (tms / 1000) % 6400; },
    dispose() {
      group.removeFromParent();
      group.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material && o.material !== stone) o.material.dispose(); });
      stone.dispose(); uniforms.uNoise.value.dispose();
    },
  };
}
