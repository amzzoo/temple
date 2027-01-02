// 静山寺 · 桑耶寺的地、河、山、天、光和材质。摆放见 samye-scene.js，依据见 docs/sutra/places/samye.md。
// 光：高原的上午，太阳在东南，天很蓝、影子很清楚；大殿朝东的正面受光。殿里靠大门、天窗和油灯。影子只画一次（房子和树不动）。
import { ridgeLight } from './ridge-light.js';
import { SOIL_SURFACE } from './soil-surface.js';
import * as T from '../vendor/three.module.min.js';
import { fbm, smooth } from './naga-parts.js';
import { normalMap } from './normal-map.js';
import { photoPath } from './photo-textures.js';
import { PEEK } from './near-far.js';
import { TABLE, cloud } from './samye-kit.js';
import { LAMPS, REACH } from './samye-hall.js';
import { UTSE, SKYLIGHT, WALL, GATE, FORE, LANDS, ISLES, SUNMOON, STUPAS, PILLAR, HEAPS, TREES } from '../shared/samye.js';

export const SUN = new T.Vector3(.56, .62, .55).normalize(), AIR = 0xa9c4dc, WATER = -.75;
const hill = { x: 158, z: -38, r: 62, h: 43 }; // 哈布日山：大殿朝东，出门就看见它

// ---------- 地形 ----------
const ridge = (x, z) => 1 - Math.abs(fbm(x, z) * 2 - 1);
export function land(x, z) {
  const r = Math.hypot(x, z), out = smooth(70, 100, Math.hypot(Math.max(0, x > 0 ? x - 24 : x), z)); if (!out && x < FORE.x1 + 6) return 0;
  const open = x > 60 && x < 104 && Math.abs(z) < 26 ? smooth(96, 104, x) : 1, dune = Math.max(-.35, (fbm(x * .03 + 3, z * .03) - .32) * 5.2) * out * open * (1 - .85 * smooth(56, 76, x) * smooth(2, 16, z)); // 东门外往江边是平滩
  const bank = z - 120 + 64 * smooth(34, 112, x) + 7 * Math.sin(x * .021 + 1), water = 1 - smooth(21, 30, Math.abs(bank)), bar = smooth(.5, .62, fbm(x * .021 + 40, z * .05)); // 江在东门外拐近，江里有沙洲
  const d = Math.hypot(x - hill.x, z - hill.z) / hill.r, hepo = d < 1 ? hill.h * (1 - smooth(0, 1, d)) * (.72 + .5 * ridge(x * .035, z * .035 + 7)) : 0;
  const away = Math.max(smooth(-92, -205, z), smooth(152, 222, z), smooth(178, 236, r) * .8), peaks = away * (13 + 47 * ridge(x * .0125 + 5, z * .0125 + 2) ** 1.5 + 9 * ridge(x * .05, z * .05));
  return (dune * (1 - water) + water * (-2.2 + bar * 2)) * (1 - away) + peaks + hepo;
}
export function terrain(low) { // 一圈一圈的格子：近处密、远处疏
  const nr = low ? 40 : 54, na = low ? 104 : 150, p = [0, 0, 0], ix = []; for (let j = 1; j <= nr; j++) { const t = j / nr, r = t < .3 ? 95 * t / .3 : 95 + 145 * ((t - .3) / .7); for (let i = 0; i < na; i++) { const a = i / na * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; p.push(x, land(x, z), z); } }
  const at = (j, i) => (j ? 1 + (j - 1) * na + i % na : 0); for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { if (j) ix.push(at(j, i), at(j + 1, i + 1), at(j + 1, i), at(j, i), at(j, i + 1), at(j + 1, i + 1)); else ix.push(0, at(1, i + 1), at(1, i)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(p.filter((_, i) => i % 3 !== 1), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

// ---------- 地面的底色图 ----------
// 沙地、踩实的土路、铺石（记在 alpha）、墙脚的暗；一个像素 16–32 厘米，细处靠照片和石缝的贴图
export const MAP = { x: 15, z: 0, size: 162 };
export async function paint(n, breathe) {
  const N = n * n, A = new Float32Array(N), S = new Float32Array(N), O = new Float32Array(N).fill(1), N1 = new Float32Array(N), N2 = new Float32Array(N), px = MAP.size / n, X0 = MAP.x - MAP.size / 2, Z0 = MAP.z - MAP.size / 2, col = new Uint8Array(N * 4), hex = (h) => [h >> 16, h >> 8 & 255, h & 255];
  for (let j = 0; j < n; j++) { if (j % 32 === 0) await breathe(); for (let i = 0; i < n; i++) { const x = X0 + (i + .5) * px, z = Z0 + (j + .5) * px, k = j * n + i; N1[k] = cloud(x * .13 + 40, z * .13 + 19); N2[k] = cloud(x * 1.1 + 3, z * 1.1 + 70); } }
  const each = (x0, x1, z0, z1, f) => { for (let j = Math.max(0, Math.floor((z0 - Z0) / px)); j < Math.min(n, (z1 - Z0) / px); j++) for (let i = Math.max(0, Math.floor((x0 - X0) / px)); i < Math.min(n, (x1 - X0) / px); i++) f(j * n + i, X0 + (i + .5) * px, Z0 + (j + .5) * px); };
  const mark = (to, k, d, w, soft) => { to[k] = Math.max(to[k], 1 - smooth(w - soft * .5, w + soft, d + (N2[k] - .5) * 1.1 + (N1[k] - .5) * .8)); };
  const road = (x0, z0, x1, z1, w, to = A, soft = .9) => { const dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz || 1, r = w + soft + 1; each(Math.min(x0, x1) - r, Math.max(x0, x1) + r, Math.min(z0, z1) - r, Math.max(z0, z1) + r, (k, x, z) => { const t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / l)); mark(to, k, Math.hypot(x - x0 - dx * t, z - z0 - dz * t), w, soft); }); };
  const pad = (p, hw, hd, to = S) => each(p.x - hw - 2, p.x + hw + 2, p.z - hd - 2, p.z + hd + 2, (k, x, z) => mark(to, k, Math.max(Math.abs(x - p.x) - hw, Math.abs(z - p.z) - hd), 0, .5));
  const dark = (p, hw, hd, amt = .5, r = 1.6) => each(p.x - hw - r, p.x + hw + r, p.z - hd - r, p.z + hd + r, (k, x, z) => { O[k] *= 1 - amt * (1 - smooth(0, r, Math.hypot(Math.max(0, Math.abs(x - p.x) - hw), Math.max(0, Math.abs(z - p.z) - hd)))); });
  await breathe(); const U = UTSE, O0 = { x: 0, z: 0 }; pad({ x: 1.5, z: 0 }, U.hw + 6.6, U.hw + 4.2); pad({ x: 48, z: 0 }, 22, 1.9); for (const s of [-1, 1]) { road(31, s * 3, 38, s * 8.4, 1.5, S); road(38, s * 8.4, 50, s * 8.4, 1.5, S); road(50, s * 8.4, 55, s * 2, 1.5, S); }
  await breathe(); road(64, 0, 92, 0, 2.6); each(-61, 61, -61, 61, (k, x, z) => { const r = Math.hypot(x, z); mark(A, k, Math.abs(r - 56.4), 1.3, 1); mark(A, k, Math.abs(r - 36.4) + (Math.abs(x) < 22 && Math.abs(z) < 22 ? 9 : 0), .9, 1); }); // 沿墙一圈、塔和洲中间一圈
  for (const p of [...LANDS, ...SUNMOON]) { const l = Math.hypot(p.x, p.z), k = (l - p.r - 1.6) / l; pad(p, p.r + 1.4, p.r + 1.4, A); road(p.x * k, p.z * k, p.x / l * 23, p.z / l * 23, 1.4); } for (const p of ISLES) { const l = Math.hypot(p.x, p.z); road(p.x, p.z, p.x * 36 / l, p.z * 36 / l, 1.1); pad(p, 4.6, 4.6, A); } for (const p of STUPAS) { pad(p, p.r + 1.8, p.r + 1.8); road(p.x, p.z, Math.sign(p.x) * 22, Math.sign(p.z) * 21, 1.3); }
  await breathe(); dark(O0, U.hw + .8, U.hw + .8, .4, 1.5); dark({ x: 20, z: 0 }, 2.4, U.porch.half, .5); for (const p of [...LANDS.filter((q) => q.key === 'north'), ...ISLES, ...STUPAS]) dark(p, p.r - .1, p.r - (p.of ? .6 : .1), .36, 1.1); for (const p of [...LANDS.filter((q) => q.key !== 'north'), ...SUNMOON]) each(p.x - p.r - 2, p.x + p.r + 2, p.z - p.r - 2, p.z + p.r + 2, (k, x, z) => { O[k] *= 1 - .3 * (1 - smooth(p.r - .3, p.r + 1.1, Math.hypot(x - p.x, z - p.z))); }); for (const p of TREES) dark(p, .3, .3, .5, 1.8); for (const p of HEAPS) dark(p, p.r * .6, p.r * .6, .45, 1); dark(PILLAR, .7, .7, .5, .8); for (const s of [-1, 1]) dark({ x: GATE.x, z: s * 3.65 }, 2.6, 1.1, .3, .9);
  await breathe(); each(-70, 70, -70, 70, (k, x, z) => { const d = Math.abs(Math.hypot(x, z) - WALL.r); if (d < 2.4 && !(x > 0 && Math.abs(z) < 5)) O[k] *= 1 - .35 * (1 - smooth(.6, 1.9, d)); });
  const sand = hex(0xc9ad84), pale = hex(0xdcc59d), earth = hex(0xad8d66), stone = hex(0xb3a48a), scrub = hex(0x9a8f63);
  for (let k = 0; k < N; k++) {
    if (k % (n * 32) === 0) await breathe(); const a = smooth(.35, .68, N1[k]), g = smooth(.6, .8, N1[k] + (N2[k] - .5) * .4) * (1 - A[k]) * .55, v = (.88 + .24 * N2[k]) * O[k];
    for (let c = 0; c < 3; c++) { let q = sand[c] + (pale[c] - sand[c]) * a; q += (scrub[c] - q) * g; q += (earth[c] - q) * A[k] * .75; q += (stone[c] - q) * S[k]; col[k * 4 + c] = Math.min(255, q * v); } col[k * 4 + 3] = 255 * S[k];
  }
  const t = new T.DataTexture(col, n, n); Object.assign(t, { colorSpace: T.SRGBColorSpace, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
  t.userData.bare = (x, z) => { const i = Math.floor((x - X0) / px), j = Math.floor((z - Z0) / px); return i < 0 || j < 0 || i >= n || j >= n ? 1 : 1 - Math.max(A[j * n + i], S[j * n + i]); }; t.userData.damp = (x, z) => N1[Math.min(n - 1, Math.max(0, Math.floor((z - Z0) / px))) * n + Math.min(n - 1, Math.max(0, Math.floor((x - X0) / px)))]; return t;
}

// ---------- 程序算的贴图 ----------
const NOISE = 'uniform sampler2D specks; float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(specks,(i+f+.5)/256.,0.).r;} float fb(vec2 p){return ns(p)*.55+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.15;}\n';
const wrapped = (t) => Object.assign(t, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
const hash = (i) => TABLE[(i * 7919 + 13) & 65535];
// 乱石墙：一层大石头、一层垫平的薄石片，长短不齐。回传高低和每块石头的深浅；四边接得上
function masonry(n, rows, chips) {
  const H = new Float32Array(n * n), K = new Float32Array(n * n), cut = []; let sum = 0; for (let i = 0; i < rows; i++) for (const c of chips ? [0, 1] : [0]) { const h = c ? .16 + .16 * hash(i + 90) : .55 + .95 * hash(i * 3 + 1); cut.push({ y0: sum, y1: sum += h, chip: c, i }); }
  for (const r of cut) { const y0 = r.y0 / sum, y1 = r.y1 / sum, m = Math.round((r.chip ? 13 : 5.4) / rows * 6 * (.85 + .3 * hash(r.i + 40))), x = Array.from({ length: m }, (_, k) => (k + .42 * (hash(r.i * 57 + k + r.chip * 500) - .5) * 2) / m + hash(r.i + 7) * .3);
    for (let j = Math.floor(y0 * n); j < Math.min(n, Math.ceil(y1 * n)); j++) for (let i = 0; i < n; i++) {
      const u = i / n, v = (j + .5) / n, W = Math.PI * 2, bend = chips ? 1 : .35, wob = bend * .005 * Math.sin(W * (3 * v + 2 * u)) + bend * .006 * Math.sin(W * (5 * v - u) + 2); for (let k = 0; k < m; k++) { const q = k, a = x[q], b = q + 1 < m ? x[q + 1] : x[0] + 1; const w = u + wob < x[0] ? u + wob + 1 : u + wob; if (w >= a && w < b) { const e = Math.min(w - a, b - w), f = Math.min(v - y0, y1 - v) - bend * (r.chip ? .002 : .005) * (1 + Math.sin(W * (7 * u + r.i * .37)) * .7 + Math.sin(W * (17 * u + r.i * .61)) * .5), g = Math.min(e * 1.2, f) * n, id = hash(r.i * 131 + k * 17 + r.chip * 777); H[j * n + i] = smooth(.2, r.chip ? 3.6 : 7, g) * (.72 + .28 * id) + (cloud(u * 60 + 9, v * 60) - .5) * .16; K[j * n + i] = g < 1.4 ? .12 : .35 + .6 * id; break; } }
    } }
  return { H, K };
}
function stones(n, rows, chips, flat) { const { H, K } = masonry(n, rows, chips), px = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const v = 255 * (1 - flat + flat * Math.min(1, Math.max(0, H[i]))); px.set([v, v, v, 255 * K[i]], i * 4); } return { map: wrapped(new T.DataTexture(px, n, n)), normal: wrapped(normalMap(H, n)) }; }
function twigs(n) { // 边玛：一根根枝条的断面
  const H = new Float32Array(n * n), px = new Uint8Array(n * n * 4), m = 22; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = (j + .5) / n * m, r = Math.floor(v), u = (i + .5) / n * m + (r % 2) * .5, c = Math.floor(u) % m, id = hash(r * 41 + c), d = Math.hypot(u - Math.floor(u) - .5, v - r - .5) / (.42 + .12 * id), h = Math.max(0, 1 - d * d), b = .75 + .5 * cloud(Math.floor(c / 4) * 3.1, Math.floor(r / 5) * 2.7); H[j * n + i] = h * (.5 + .5 * id); const s = Math.min(255, 255 * (.28 + .72 * h * (.5 + .5 * id)) * b); px.set([s, s, s, 255], (j * n + i) * 4); }
  return { map: wrapped(new T.DataTexture(px, n, n)), normal: wrapped(normalMap(H, n)) };
}
function frieze(n) { // 彩绘四排：莲瓣、叠函、卷草、宝珠
  const C = { blue: [47, 93, 138], green: [63, 133, 99], red: [170, 58, 40], gold: [217, 164, 65], white: [240, 228, 204], dark: [52, 34, 28], deep: [112, 34, 28] }, px = new Uint8Array(n * n * 4), q = n / 4; const pal = [C.blue, C.green, C.red, C.gold];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const row = Math.floor(j / q), v = (j % q + .5) / q, u = (i + .5) / q, cell = Math.floor(u), x = u - cell - .5, y = v - .5; let c = C.deep;
    if (row === 0) { const p = (dx, k) => { const w = .5 * Math.sin(Math.min(1, (v + .08) * .92) * Math.PI) ** .55, d = Math.abs(dx) / Math.max(.01, w); return d > 1 ? null : d > .86 ? C.white : d > .6 ? k : d > .5 ? C.gold : d > .22 ? C.white : k; }; c = p(x, pal[cell % 3]) || p(Math.abs(x) - .5, pal[(cell + 1) % 3]) || C.dark; if (v < .06 || v > .95) c = C.gold; }
    else if (row === 1) { const a = u * 4, b = v * 4, k = Math.floor(a) + Math.floor(b), e = Math.min(a % 1, b % 1, 1 - a % 1, 1 - b % 1); c = e < .1 ? C.dark : k % 2 ? [C.white, C.gold][(k >> 1) % 2] : [C.red, C.blue, C.green][(k >> 1) % 3]; if (e > .3 && k % 2 === 0) c = C.gold; }
    else if (row === 2) { const f = cell % 2 ? -1 : 1, r = Math.hypot(x, y * f), a = Math.atan2(y * f, x), s = (Math.log(r + .02) * 1.15 - a / (Math.PI * 2) + 9) % 1; c = C.blue; if (r < .47) c = s < .13 ? C.white : s < .5 ? [C.green, C.red][cell % 2] : s < .58 ? C.gold : C.blue; if (r < .07) c = C.gold; if (r > .47 && Math.abs(Math.abs(x) - .5) < .1 + .08 * Math.cos(y * 14)) c = C.gold; if (v < .07 || v > .94) c = v < .035 || v > .97 ? C.white : C.red; }
    else { const d = Math.abs(x) * 1.15 + Math.abs(y) * 1.3, k = Math.hypot(Math.abs(x) - .5, y); c = C.red; if (d < .52) c = d > .46 ? C.white : d > .34 ? pal[cell % 2] : d > .28 ? C.gold : Math.hypot(x, y) < .1 ? C.white : pal[(cell + 1) % 2]; else if (k < .16) c = k < .08 ? C.gold : C.white; if (v < .08 || v > .93) c = C.gold; }
    px.set([...c, 255], (j * n + i) * 4);
  }
  const t = wrapped(new T.DataTexture(px, n, n)); t.colorSpace = T.SRGBColorSpace; return t;
}
function sprig(n) { // 一枝柳：细长的叶
  const px = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) px.set([112, 138, 66, 0], i * 4); const set = (x, y, c, a) => { const i = Math.round(x), j = Math.round(y); if (i < 0 || j < 0 || i >= n || j >= n) return; px.set([...c, a], (j * n + i) * 4); };
  for (let s = 0; s < 13; s++) { const a0 = -1.2 + s * .2, len = n * (.62 + .3 * hash(s + 5)), bx = n * (.5 + (hash(s) - .5) * .3), by = n * .03, P = (t) => { const a = a0 * (.55 + .6 * t); return [bx + Math.sin(a) * len * t, by + Math.cos(a) * len * t - 14 * t * t]; };
    for (let t = 0; t < 1; t += .004) { const [x, y] = P(t); set(x, y, [110, 86, 52], 255); set(x + 1, y, [110, 86, 52], 255); }
    for (let l = 0; l < 21; l++) { const t = .1 + l / 21 * .9, [x, y] = P(t), side = l % 2 ? 1 : -1, a = a0 * (.55 + .6 * t) + side * (.55 + .35 * hash(s * 20 + l)), L = n * (.085 + .045 * hash(s * 9 + l)), w = n * .0098, tone = .78 + .4 * hash(s * 31 + l), silver = hash(s * 3 + l * 7) > .7; for (let k = 0; k < 1; k += .5 / L) { const h = w * Math.sin(Math.PI * Math.min(1, k * .92 + .08)) ** .8; for (let q = -h; q <= h; q += .5) set(x + Math.sin(a) * L * k + Math.cos(a) * q, y + Math.cos(a) * L * k - Math.sin(a) * q, (silver ? [158, 168, 132] : [110, 128, 74]).map((v) => Math.min(255, v * tone * (Math.abs(q) < .6 ? 1.2 : 1))), 255); } } }
  const t = new T.DataTexture(px, n, n); Object.assign(t, { colorSpace: T.SRGBColorSpace, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 2, needsUpdate: true }); return t;
}

// ---------- 材质 ----------
const f1 = (v) => v.toFixed(2), IN = f1(REACH.IN + .02), CORE = f1(REACH.CORE - .5), CEIL = f1(REACH.CEIL + .02);
// 殿里有多暗、油灯照到多少；廊下压暗一点
const INDOOR = `
uniform vec4 lamps[${LAMPS.length}];
float shade_=1.; vec3 glow_=vec3(0.); float roomy=max(abs(wpos.x),abs(wpos.z));
if(roomy<${f1(UTSE.hw)}&&wpos.y>.95&&wpos.y<${CEIL}&&(roomy<${IN}||wpos.x>0.&&abs(wpos.z)<1.55)){
  float inner=step(roomy,${CORE}), door=exp(-length(vec2(max(0.,15.6-wpos.x),wpos.z*.8))*.27), sky_=inner*exp(-length((wpos-vec3(${f1((SKYLIGHT.x0 + SKYLIGHT.x1) / 2)},5.,0.))*vec3(1.,.55,.7))*.24);
  shade_=.15+.62*door+.62*sky_; vec3 nn=normalize(normal);
  for(int i=0;i<${LAMPS.length};i++){ if(abs(lamps[i].w-inner)>.5) continue; vec3 dv=(viewMatrix*vec4(lamps[i].xyz,1.)).xyz+vViewPosition; float q=dot(dv,dv); glow_+=vec3(1.,.56,.22)*max(0.,.22+.78*dot(nn,dv)/sqrt(q))*(.88+.12*sin(clock*7.+float(i)*2.4)*sin(clock*3.1+float(i)))/(.55+q)*2.3; }
} else if(wpos.x>15.6&&wpos.x<22.6&&abs(wpos.z)<7.4&&wpos.y>.9&&wpos.y<6.1) shade_=.58+.3*smoothstep(17.,22.4,wpos.x);
reflectedLight.indirectDiffuse*=shade_; reflectedLight.indirectSpecular*=shade_; reflectedLight.directDiffuse+=glow_*diffuseColor.rgb;\n`;
export async function materials(ground, low, breathe) {
  const own = [ground], all = [], specks = new T.DataTexture(Uint8Array.from(TABLE, (v) => v * 255), 256, 256, T.RedFormat); Object.assign(specks, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: T.LinearFilter, needsUpdate: true });
  const U = { clock: { value: 0 }, peek: { value: new T.Vector4() }, specks: { value: specks }, lamps: { value: LAMPS.map((p) => new T.Vector4(p.x, p.y + .16, p.z, Math.max(Math.abs(p.x), Math.abs(p.z)) < REACH.CORE - .5 ? 1 : 0)) } }, size = low ? 256 : 512;
  const block = stones(size, 7, true, .1); await breathe(); const flag = stones(size, 5, false, .22); await breathe(); const bush = twigs(low ? 128 : 256), art = frieze(256); await breathe(); const leafMap = sprig(256); await breathe();
  const mudH = new Float32Array(128 * 128), mix2 = (f) => (x, y) => { const a = f(x, y), b = f(x - 1, y), c = f(x, y - 1), d = f(x - 1, y - 1); return (a * (1 - x) + b * x) * (1 - y) + (c * (1 - x) + d * x) * y; }, rough = mix2((x, y) => cloud(x * 9 + 60, y * 9 + 60) * .5 + cloud(x * 34 + 90, y * 34 + 90) * .5); for (let i = 0; i < 128 * 128; i++) mudH[i] = rough(i % 128 / 128, Math.floor(i / 128) / 128); const mud = wrapped(normalMap(mudH, 128)); own.push(specks, block.map, block.normal, flag.map, flag.normal, bush.map, bush.normal, art, leafMap, mud); await breathe();
  // 照片贴图（那烂陀寺现成的）：下载不到就用顶点颜色
  const photo = (m, kind, sx, sy, k, turn = 0) => { if (typeof document === 'undefined') return; const load = new T.TextureLoader(); for (const [slot, ch] of low ? [['map', 'color']] : [['map', 'color'], ['normalMap', 'normal']]) load.loadAsync(photoPath(kind, ch)).then((t) => { if (m.userData.gone) return t.dispose(); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(sx, sy); t.rotation = turn; t.anisotropy = low ? 2 : 4; if (slot === 'map') t.colorSpace = T.SRGBColorSpace; else m.normalScale.setScalar(k); own.push(t); m[slot] = t; m.needsUpdate = true; }, () => {}); };
  const shade = (m, key, { peek = PEEK, body = '', vert = '', inside = false, head = '', bump = '' } = {}) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 wpos; uniform float clock; uniform vec4 peek;\n' + s.vertexShader.replace('#include <project_vertex>', `${vert}\n#include <project_vertex>\nvec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nwpos=(modelMatrix*wp).xyz;`);
      const [decl, code] = inside ? [INDOOR.split('\n')[1], INDOOR.split('\n').slice(2).join('\n')] : ['', '']; s.fragmentShader = 'varying vec3 wpos; uniform vec4 peek; uniform float clock;\n' + decl + '\n' + NOISE + head + s.fragmentShader.replace('#include <map_fragment>', `${peek}\n#include <map_fragment>`).replace('#include <color_fragment>', `#include <color_fragment>\n${body}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bump}`).replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${code}`);
    }; m.customProgramCacheKey = () => 'samye' + key; all.push(m); return m;
  };
  const solid = (o) => new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0, shadowSide: T.DoubleSide, ...o }), nor = (t, k) => (low ? {} : { normalMap: t, normalScale: new T.Vector2(k, k) }), worn = 'diffuseColor.rgb*=.84+.32*fb(wpos.xz*.55+wpos.y*.4);';
  for (const t of [block.map, block.normal]) t.repeat.set(.34, .34); for (const t of [flag.map, flag.normal]) t.repeat.set(.3, .3); for (const t of [bush.map, bush.normal]) t.repeat.set(1.9, 1.9); mud.repeat.set(.6, .6);
  // 抹灰的石墙：石头的起伏透出来；雨水冲的道子、墙脚和高处的剥落。殿里：红墙裙、三道色带、一格一格褪了色的团花（没有像）
  const lime = shade(solid({ map: block.map, ...nor(block.normal, .42) }), 'l', { peek: `if(max(abs(wpos.x),abs(wpos.z))>17.9||wpos.y>7.6){ ${PEEK} }`, inside: true, body: `
float st=texture2D(map,vMapUv).a, keep=smoothstep(.02,.09,max(vColor.r,vColor.b)), run_=wpos.x+wpos.z, n1=fb(wpos.xz*.5+vec2(wpos.y*.35,-wpos.y*.2)); bool hall=max(abs(wpos.x),abs(wpos.z))<15.4&&wpos.y>.95&&wpos.y<6.05;
if(!hall){ float dr=ns(vec2(run_*2.7,wpos.y*.2))*.6+ns(vec2((wpos.x-wpos.z)*6.3,wpos.y*.12))*.4; diffuseColor.rgb*=mix(1.,.72,smoothstep(.56,.8,dr)*keep); diffuseColor.rgb*=.86+.26*n1;
 float foot=smoothstep(2.2,0.,wpos.y), bare=smoothstep(.60,.70,n1*.82+.2*foot+.1*(ns(wpos.xy*2.1+wpos.z*2.1)-.5)+.12*(st-.5))*keep; vec3 rock=mix(vec3(.17,.13,.095),vec3(.40,.325,.235),st); diffuseColor.rgb=mix(diffuseColor.rgb,rock,bare*.82); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.32,.21),foot*foot*.4*keep); }
else { vec3 gn=normalize(cross(dFdx(wpos),dFdy(wpos))); float t=abs(gn.x)>abs(gn.z)?wpos.z:wpos.x, h=wpos.y-1.; vec3 tone=diffuseColor.rgb; if(abs(gn.y)<.5){ float base=.55+.45*vColor.r/.78;
  vec3 c=vec3(.23,.075,.05); if(h>1.05) c=vec3(.56,.36,.12); if(h>1.12) c=vec3(.10,.19,.30); if(h>1.19) c=vec3(.72,.62,.46);
  if(h>1.27){ float w=t/3.1, id=floor(w); vec2 p=vec2((fract(w)-.5)*3.1,h-2.85); float r=length(p), an=atan(p.y,p.x), k=h21(vec2(id,abs(gn.x)>.5?3.:8.)); vec3 a=k<.3?vec3(.18,.30,.24):k<.55?vec3(.13,.22,.34):k<.8?vec3(.52,.34,.15):vec3(.36,.12,.08), b=vec3(.66,.52,.33);
   c=mix(a,a*1.5,fb(p*1.3+id)); float pet=abs(sin(an*4.)), ring=smoothstep(.03,.0,abs(r-(.95+.1*pet)))+smoothstep(.02,.0,abs(r-.55))+smoothstep(.02,.0,abs(r-(.3+.12*pet))); c=mix(c,b,.75*clamp(ring,0.,1.)); if(r<.9) c=mix(c,vec3(.45,.20,.12),.45*smoothstep(.4,.6,pet)*step(.56,r)); if(r<.2) c=b; vec2 q=vec2(1.55,1.45)-abs(p); float e=min(q.x,q.y); if(e<.16) c=vec3(.33,.10,.065); if(e<.07||e>.13&&e<.16) c=b; }
  float fl=smoothstep(.55,.72,fb(wpos.xz*.9+wpos.y*.8)+.1*(st-.5)); c=mix(c,vec3(.44,.33,.21),fl*.8); diffuseColor.rgb=c*base*(.8+.4*n1); } }` });
  const stone = shade(solid({ map: flag.map, ...nor(flag.normal, .7), roughness: .86 }), 's', { peek: `if(wpos.y>2.&&max(abs(wpos.x),abs(wpos.z))>17.9){ ${PEEK} }`, inside: true, body: `float st=texture2D(map,vMapUv).a; diffuseColor.rgb*=(.62+.52*st)*mix(vec3(1.),vec3(1.06,.98,.88),st); ${worn} diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.33,.22),smoothstep(.5,.8,fb(wpos.xz*.8))*smoothstep(.6,0.,wpos.y)*.6);` });
  const wood = shade(solid({ roughness: .78 }), 'w', { inside: true, body: `${worn} diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33)))*vec3(1.12,1.,.86),.3*smoothstep(.45,.75,fb(vec2(wpos.x+wpos.z,wpos.y*2.)*1.3)));` });
  const pigment = shade(solid({ map: art, roughness: .8 }), 'p', { inside: true, body: `float wr=smoothstep(.52,.74,fb(vec2(wpos.x+wpos.z,wpos.y)*2.7)); diffuseColor.rgb=mix(diffuseColor.rgb*.82,vec3(.20,.10,.06),wr*.62); ${worn}` });
  const bema = shade(solid({ map: bush.map, ...nor(bush.normal, 1), roughness: 1 }), 'b', { body: 'diffuseColor.rgb*=1.5*(.8+.4*fb(vec2(wpos.x+wpos.z,wpos.y*.6)*.8));' });
  const earth = shade(solid({ ...nor(mud, .6), roughness: 1 }), 'e', { body: worn + 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.36,.24),.35*smoothstep(.5,.75,fb(wpos.xz*.9)));' });
  const metal = shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .35, emissive: 0x2a1608, emissiveIntensity: .6 }), 'm', { inside: true, body: 'diffuseColor.rgb=mix(diffuseColor.rgb*1.15,vec3(.17,.27,.22),.45*(1.-.85*smoothstep(.4,.6,vColor.r))*smoothstep(.52,.78,fb(wpos.xz*2.3+wpos.y*1.7)));' /* 鎏金的不长铜绿 */ });
  const bark = shade(solid({ ...nor(mud, 1), roughness: 1 }), 'k', { body: worn + 'diffuseColor.rgb*=.7+.6*ns(vec2(atan(wpos.z,wpos.x)*60.,wpos.y*5.));' });
  // 柳叶：法线从树心往外，整棵圆圆地受光；背光的叶透一点黄绿
  const leaf = shade(new T.MeshStandardMaterial({ map: leafMap, vertexColors: true, alphaTest: .4, side: T.DoubleSide, roughness: .8 }), 'f', { vert: 'vec3 at_=(instanceMatrix*vec4(transformed,1.)).xyz; float sway=max(0.,position.y-2.)*.012; transformed.x+=sin(clock*1.1+at_.x*.7+at_.z*.5)*sway; transformed.z+=cos(clock*.9+at_.z*.8)*sway;',
    body: 'diffuseColor.a*=1.+.45*max(0.,log2(max(1.,length(fwidth(vMapUv))*256.)));', bump: 'normal=normalize(vNormal);' });
  const lit = leaf.onBeforeCompile; leaf.onBeforeCompile = (s) => { lit(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.1,1.,.5)*(.03+.38*pow(max(0.,dot(normalize(wpos-cameraPosition),vec3(${SUN.toArray().map((v) => v.toFixed(3))}))),3.));`); };
  const tuft = shade(solid({ side: T.DoubleSide }), 'g', { vert: 'if(peek.w>.5) transformed*=1.-smoothstep(30.,42.,distance(instanceMatrix[3].xz,peek.xz));' });
  // 地：底色图 × 照片的细节；铺石的缝；沙的细浪；远处的山照坡度、高低分岩石、沙、雪
  const soil = shade(new T.MeshStandardMaterial({ roughness: .98 }), 'o', { peek: '', head: SOIL_SURFACE + 'uniform sampler2D ground, flagMap, flagBump; float pave_=0.;\n', body: `
vec2 g2=(wpos.xz-vec2(${f1(MAP.x)},${f1(MAP.z)}))/${f1(MAP.size)}+.5; float edge=smoothstep(.46,.5,max(abs(g2.x-.5),abs(g2.y-.5))), seen=distance(cameraPosition,wpos); vec4 tint=texture2D(ground,g2); vec3 fine=vec3(1.);
#ifdef USE_MAP
 fine=diffuseColor.rgb*texture2D(map,vMapUv*.27+.31).rgb; float lum=dot(fine,vec3(.33)); fine=mix(vec3(1.),mix(vec3(lum),fine,.3)*6.2,.42);
#endif
 vec3 c=tint.rgb; if(edge>0.){ vec3 gn=normalize(cross(dFdx(wpos),dFdy(wpos))); float up=abs(gn.y), lay=ns(vec2(wpos.y*.55+fb(wpos.xz*.04)*5.,3.)), n=fb(wpos.xz*.035); vec3 far_=mix(vec3(.56,.44,.29),vec3(.68,.55,.38),n); vec3 rock=mix(vec3(.30,.22,.165),vec3(.42,.32,.24),.35*lay+.65*fb(wpos.xz*.11+wpos.y*.07))*(.72+.5*fb(wpos.xz*.31+wpos.y*.23)); far_=mix(far_,rock,smoothstep(.93,.78,up)*smoothstep(1.5,7.,wpos.y)); far_=mix(far_,vec3(.33,.33,.19),smoothstep(.55,.75,fb(wpos.xz*.09))*.45*smoothstep(9.,1.,wpos.y)); far_=mix(far_,vec3(.86,.89,.95),smoothstep(37.,47.,wpos.y+8.*(n-.5)+6.*(lay-.5))*smoothstep(.45,.75,up)); far_*=1.+.28*smoothstep(3.,14.,wpos.y); if(wpos.y<-.2) far_*=.62; c=mix(c,far_,edge); }
 pave_=tint.a*(1.-edge); if(pave_>.02){ vec4 fl=texture2D(flagMap,wpos.xz*.27); float show=pave_*smoothstep(.28,.5,pave_+.35*(fb(wpos.xz*.9)-.4)); c=mix(c,c*(.6+.62*fl.a)*mix(.62,1.12,fl.r),show); pave_=show; }
 float gr=ns(wpos.xz*31.)*.6+ns(wpos.xz*13.)*.4, near2=1.-smoothstep(8.,34.,seen); float coarse=fb(wpos.xz*.9); diffuseColor.rgb=c*fine*(.82+.36*coarse)*(1.+(gr-.5)*.34*near2); diffuseColor.rgb*=1.-.3*near2*(1.-pave_)*smoothstep(.76,.84,ns(wpos.xz*12.)*.7+.3*ns(wpos.xz*27.));
 diffuseColor.rgb=soilSurface(diffuseColor.rgb,wpos.xz,(1.-pave_)*(1.-edge),coarse,ns(wpos.xz*vec2(5.7,8.2)+coarse),gr);`, bump: `
#ifdef USE_NORMALMAP_TANGENTSPACE
 vec3 fb_=texture2D(flagBump,wpos.xz*.27).xyz*2.-1.; float near_=1.-smoothstep(10.,60.,distance(cameraPosition,wpos)); vec2 w2=wpos.xz+vec2(fb(wpos.xz*.4),fb(wpos.zx*.35))*2.2; float rip=cos(w2.x*8.5+w2.y*3.1)*(1.-pave_)*smoothstep(.3,.6,fb(wpos.xz*.12))*.16*near_; vec3 add=vec3(fb_.x*pave_*.8+rip,0.,-fb_.y*pave_*.8+rip*.36); normal=normalize(normal+(viewMatrix*vec4(add,0.)).xyz);
#endif\n` });
  const base = soil.onBeforeCompile; soil.onBeforeCompile = (s) => { base(s); ridgeLight(s, 'wpos', SUN, true); Object.assign(s.uniforms, { ground: { value: ground }, flagMap: { value: flag.map }, flagBump: { value: flag.normal } }); }; photo(soil, 'ground', .85, .85, .5); photo(wood, 'wood', .7, .7, .4, Math.PI / 2);
  return { U, lime, stone, wood, paint: pigment, bema, earth, metal, bark, leaf, tuft, soil, dispose() { for (const m of all) { m.userData.gone = true; m.dispose(); } for (const t of own) t.dispose(); } };
}

// ---------- 天、江 ----------
const sunGlsl = `#define SUN vec3(${SUN.toArray().map((v) => v.toFixed(4)).join(',')})\n`;
const SKY = 'vec3 skyTone(vec3 d){ float h=clamp(d.y,0.,1.); vec3 c=mix(vec3(.50,.66,.80),vec3(.20,.42,.72),smoothstep(0.,.2,h)); c=mix(c,vec3(.035,.13,.40),smoothstep(.12,.75,h)); float s=max(0.,dot(d,SUN)); return c+vec3(1.,.92,.75)*(.22*pow(s,10.)+.9*pow(s,220.)); }\n';
export function sky(U) { // 高原的天：头顶深蓝；一朵一朵平底的白云
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { clock: U.clock, specks: U.specks }, vertexShader: 'varying vec3 dir; void main(){ dir=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: sunGlsl + 'varying vec3 dir; uniform float clock;\n' + NOISE + SKY + `float puff(vec2 q){ return ns(q*.8+9.)*.5+fb(q*1.9)*.62; }
void main(){ vec3 d=normalize(dir), c=skyTone(d); if(d.y>.015){ vec2 q=d.xz/(d.y+.09)*.62+vec2(clock*.0035,3.); float k=puff(q), m=smoothstep(.68,.80,k)*smoothstep(.015,.11,d.y); if(m>0.){ float lit=smoothstep(-.09,.13,k-puff(q+SUN.xz*.16)); vec3 body=mix(vec3(.55,.63,.74),vec3(1.,.985,.96),.25+.75*lit); body=mix(body,vec3(.72,.80,.89),smoothstep(.2,.02,d.y)*.6); c=mix(c,body,m*.94); } } gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const o = new T.Mesh(new T.SphereGeometry(1, 24, 16), m); o.name = 'sky'; o.frustumCulled = false; return o;
}
export function river(U) { // 雅鲁藏布江：青绿的水，映着天
  const m = new T.ShaderMaterial({ fog: true, uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { clock: { value: 0 } }]), vertexShader: 'varying vec3 wpos;\n#include <fog_pars_vertex>\nvoid main(){ vec4 w=modelMatrix*vec4(position,1.); wpos=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: sunGlsl + 'varying vec3 wpos; uniform float clock;\n#include <fog_pars_fragment>\n' + NOISE + SKY + `void main(){ vec2 p=wpos.xz*vec2(.5,1.1); float t=clock*.3; vec2 e=vec2(.08,0.); float a=fb(p+t), b=fb(p+e+t), c=fb(p+e.yx+t); vec3 n=normalize(vec3((a-b)*.5,1.,(a-c)*.5)), v=normalize(cameraPosition-wpos), r=reflect(-v,n); r.y=abs(r.y); float f=.08+.92*pow(1.-max(0.,dot(n,v)),4.); vec3 q=mix(vec3(.06,.17,.17),skyTone(normalize(r)),clamp(f+.12,0.,1.)); q+=vec3(1.,.9,.7)*pow(max(0.,dot(normalize(r),SUN)),160.); gl_FragColor=vec4(q,1.);
#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}` });
  m.uniforms.clock = U.clock; m.uniforms.specks = U.specks; const o = new T.Mesh(new T.PlaneGeometry(470, 150).rotateX(-Math.PI / 2), m); o.name = 'river'; o.position.set(0, WATER, 100); return o;
}
// ---------- 天窗下来的光、灯火 ----------
export function beams(U) {
  const k = SKYLIGHT, rows = Array.from({ length: 6 }, (_, i) => [(k.x0 + k.x1) / 2, -k.half + .6 + i * 1.16]), y0 = REACH.FLOOR, len = (REACH.ROOF + .6 - y0) / SUN.y, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(rows.flatMap(([x, z]) => [x - SUN.x * len, z - SUN.z * len])), 2)); g.instanceCount = rows.length;
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { clock: U.clock }, vertexShader: sunGlsl + `attribute vec2 at; varying vec2 q; varying float k; uniform float clock; void main(){ vec3 p=vec3(at.x,${f1(y0)},at.y)+SUN*(position.y*${f1(len)}), s=normalize(cross(SUN,cameraPosition-p)); p+=s*position.x*.75; q=position.xy; k=.085*(.85+.15*sin(clock*.4+at.y))*smoothstep(1.,4.,distance(cameraPosition,p)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: 'varying vec2 q; varying float k; void main(){ float e=1.-abs(q.x); gl_FragColor=vec4(vec3(1.,.93,.78)*e*e*smoothstep(0.,.25,q.y)*k,1.);\n#include <colorspace_fragment>\n}' });
  const o = new T.Mesh(g, m); o.name = 'beams'; o.frustumCulled = false; return o;
}
export function flames(U) {
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(LAMPS.flatMap((p) => [p.x, p.y + .04, p.z])), 3)); g.instanceCount = LAMPS.length;
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { clock: U.clock }, vertexShader: 'attribute vec3 at; varying vec2 q; uniform float clock; void main(){ vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); float w=sin(clock*5.+at.x*3.+at.z); q=position.xy; vec3 p=at+r*(position.x*.16+w*.012*position.y)+vec3(0.,(position.y*.42-.12),0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: 'varying vec2 q; void main(){ float y=(q.y-.29)/.42, w=.26*sqrt(max(0.,y))*(1.-y)*2.2, f=y>0.&&y<1.?smoothstep(w,w*.3,abs(q.x)):0.; float halo=exp(-dot(vec2(q.x,(q.y-.42)*2.),vec2(q.x,(q.y-.42)*2.))*7.)*.22; gl_FragColor=vec4(vec3(1.,.72,.3)*f*1.3+vec3(1.,.5,.16)*halo,1.);\n#include <colorspace_fragment>\n}' });
  const o = new T.Mesh(g, m); o.name = 'flames'; o.frustumCulled = false; return o;
}
