// 静山寺 · 善财童子（maitreya-scene.js 用）：合掌立着的孩子。在程序里塑（距离场 → 网格），不下载，不用外面的模型。
// 经（T279 卷七十七）：「從地而起，一心瞻仰，目不暫捨」「合掌」；卷六十二说他「形體肢分端正具足」，没有写衣服和发式。双髻、天衣、裙、璎珞、赤脚照敦煌、宋元画和日本镰仓的善财像（docs/sutra/places/maitreya-tower.md），是设计。
import * as T from '../vendor/three.module.min.js';
import { Form } from './tushita-forms.js';
import { TAU, rgb } from './yama-forms.js';

export const SKIN = 0, GOLD = 1, HAIR = 2, CLOTH = 3, PEARL = 4, SCARF = 5;
const { sin, cos, hypot, min, max, PI, abs } = Math, V = (x, y, z) => new T.Vector3(x, y, z);
// ---- 距离场的几样 ----
const egg = (x, y, z, a, b, c) => (p, q, r) => { const u = (p - x) / a, v = (q - y) / b, w = (r - z) / c, k = hypot(u, v, w), g = hypot(u / a, v / b, w / c); return g < 1e-9 ? -min(a, b, c) : k * (k - 1) / g; };
const limb = (a, b, r0, r1) => { const d = b.map((v, i) => v - a[i]), l = d.reduce((s, v) => s + v * v, 0); return (x, y, z) => { const p = [x - a[0], y - a[1], z - a[2]], t = min(1, max(0, (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / l)); return hypot(p[0] - d[0] * t, p[1] - d[1] * t, p[2] - d[2] * t) - r0 - (r1 - r0) * t; }; };
const melt = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const both = (f) => (x, y, z) => f(abs(x), y, z);
const face = (() => { const f = [[egg(0, .89, .008, .097, .108, .103), 0], [both(egg(.040, .853, .068, .046, .044, .042)), .05], [egg(0, .818, .066, .036, .026, .034), .045], [egg(0, .868, .115, .011, .015, .012), .022], [egg(0, .893, .105, .009, .022, .012), .025], [both(egg(.009, .861, .112, .008, .007, .009)), .012], [egg(0, .8375, .1015, .0165, .0065, .0085), .012], [both(egg(.1, .872, -.002, .012, .035, .022)), .014], [both(egg(.1, .838, .002, .009, .018, .011)), .012]]; return (x, y, z) => { let d = 9; for (const [g, k] of f) d = k ? melt(d, g(x, y, z), k) : min(d, g(x, y, z)); return melt(d, limbNeck(x, y, z), .035); }; })();
function limbNeck(x, y, z) { return hypot(x, z + .002) - .041 + max(0, abs(y - .775) - .05); }
const body = (() => { const f = [[egg(0, .665, 0, .106, .1, .076), 0], [egg(0, .545, .012, .098, .1, .086), .09], [limb([0, .72, -.004], [0, .82, .004], .043, .040), .05], [both(limb([.088, .715, -.006], [.112, .69, 0], .042, .042)), .05], [both(limb([.116, .685, 0], [.168, .572, .042], .037, .031)), .03], [both(limb([.168, .572, .042], [.034, .668, .152], .031, .021)), .02], [both(limb([.030, .672, .156], [.016, .704, .168], .022, .020)), .02]]; return (x, y, z) => { let d = 9; for (const [g, k] of f) d = k ? melt(d, g(x, y, z), k) : min(d, g(x, y, z)); return d; }; })();
const chest = (() => { const a = egg(0, .665, 0, .106, .1, .076), b = egg(0, .545, .012, .098, .1, .086), c = limb([0, .72, -.004], [0, .82, .004], .043, .040); return (x, y, z) => melt(melt(a(x, y, z), b(x, y, z), .09), c(x, y, z), .05); })();
const hands = (() => { // 两掌相合，指尖朝上、略往前
  const f = [[(x, y, z) => egg(.0105, .708, .172, .0115, .034, .024)(abs(x), y, z - (y - .708) * .12), 0]]; for (let i = 0; i < 4; i++) { const z = .154 + i * .0125, h = [.752, .764, .768, .757][i]; f.push([both(limb([.009, .722, z + .004], [.0062, h, z + .012], .0074, .0056)), .006]); } f.push([both(limb([.012, .69, .152], [.007, .735, .148], .0085, .006)), .008]);
  return (x, y, z) => { let d = 9; for (const [g, k] of f) d = k ? melt(d, g(x, y, z), k) : min(d, g(x, y, z)); return d; }; })();
const feet = both((x, y, z) => { let d = limb([.056, .30, -.004], [.056, .055, -.008], .042, .029)(x, y, z); d = melt(d, limb([.056, .028, -.012], [.062, .020, .068], .028, .021)(x, y, z), .03); for (let i = 0; i < 5; i++) d = melt(d, egg(.046 + i * .0095, .0135, .098 - i * i * .0016 - i * .002, i ? .0062 : .0088, i ? .0085 : .0105, i ? .012 : .015)(x, y, z), .008); return max(d, -y + .001); });
const hair = (() => { const lump = both(egg(.070, 1.0, -.012, .034, .036, .034)), tie = both((x, y, z) => { const p = hypot(x - .064, z + .010), h = y - .977 - (x - .064) * .3; return hypot(p - .023, h) - .009; }), cap = egg(0, .899, -.003, .1055, .1135, .1085), lock = both(limb([.092, .90, .038], [.098, .835, .026], .012, .005)), tail = both(limb([.055, .83, -.085], [.082, .69, -.078], .026, .010)), tuft = egg(0, .975, .062, .026, .030, .030);
  return (x, y, z) => { const grooves = .0016 * sin(Math.atan2(x, z + .01) * 34), line = (z - .030) - (y - .885) * 1.02 + .012 * cos(x * 42); let d = melt(max(cap(x, y, z) + grooves, line * .7), tuft(x, y, z) + .001 * sin(x * 420), .012); d = melt(d, lump(x, y, z) + .0018 * sin((y - 1) * 330 + abs(x) * 160), .012); d = min(d, tie(x, y, z) + .004); return melt(melt(d, lock(x, y, z), .01), tail(x, y, z) + .0016 * sin(x * 420), .02); }; })();

// 距离场 → 网格（surface nets）：每一格里一个点，落在面上
function* sculpt(m, f, [x0, y0, z0], [x1, y1, z1], h, hex, kind, near = .03) {
  const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1, D = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), pts = [], nrm = [], at = (i, j, k) => i + nx * (j + ny * k), c = typeof hex === 'function' ? hex : () => rgb(hex);
  for (let k = 0; k < nz; k++) { yield; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const d = D[at(i, j, k)] = f(x0 + i * h, y0 + j * h, z0 + k * h); if (d > near + h) { const skip = Math.floor((d - near) / h * .6); for (let q = 0; q < skip && i + 1 < nx; q++) D[at(++i, j, k)] = d; } } }
  for (let k = 0; k + 1 < nz; k++) { if (k % 4 === 0) yield; for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0, neg = 0; const v = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => D[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]); for (const q of v) if (q < 0) neg++; if (!neg || neg === 8) continue;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) { if (a & bit) continue; const b = a | bit; if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); sx += (a & 1) + (bit === 1 ? t : 0); sy += (a >> 1 & 1) + (bit === 2 ? t : 0); sz += (a >> 2) + (bit === 4 ? t : 0); n++; }
    let p = [x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h]; const e = h * .3, G = (q) => { const g = [f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]), f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]), f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e)], l = hypot(...g) || 1; return g.map((w) => w / l); }; let g = G(p); const d = f(...p); p = p.map((w, q) => w - g[q] * max(-h * .6, min(h * .6, d))); g = G(p); id[at(i, j, k)] = pts.length; pts.push(p); nrm.push(g);
  } }
  const put = (a, b, c2, d, flip) => { if (a < 0 || b < 0 || c2 < 0 || d < 0) return; for (const q of flip ? [a, c2, b, a, d, c2] : [a, b, c2, a, c2, d]) m.vert(pts[q], nrm[q], c(...pts[q]), kind); };
  for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) { const s = D[at(i, j, k)] < 0; if (j && k && s !== (D[at(i + 1, j, k)] < 0)) put(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s); if (i && k && s !== (D[at(i, j + 1, k)] < 0)) put(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s); if (i && j && s !== (D[at(i, j, k + 1)] < 0)) put(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s); }
  return m;
}
// 一条带子沿着曲线走：宽、薄，两面都有；side(t) 是带子的宽朝哪边
function ribbon(m, points, width, side, hex, kind, n = 40, thick = .004) {
  const curve = new T.CatmullRomCurve3(points.map((p) => V(...p))), rows = []; for (let i = 0; i <= n; i++) { const t = i / n, p = curve.getPoint(t), d = curve.getTangent(t), s = V(...side(t, p)); s.addScaledVector(d, -s.dot(d)).normalize(); const u = V().crossVectors(d, s).normalize(), w = width * (.55 + .45 * sin(PI * min(1, max(0, t * .9 + .05)))), ring = []; for (let k = 0; k <= 6; k++) { const a = -1 + k / 3, bow = .22 * w * cos(a * PI / 2) + .10 * w * sin(a * 5 + t * 9); ring.push(p.clone().addScaledVector(s, a * w).addScaledVector(u, bow)); } rows.push([ring, u]); }
  const c = rgb(hex); for (const f of [1, -1]) for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) { const q = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].map(([a, b]) => rows[a][0][b].clone().addScaledVector(rows[a][1], f * thick / 2).toArray()); const o = V(...q[1]).sub(V(...q[0])).cross(V(...q[3]).sub(V(...q[0]))).dot(rows[i][1]) * f > 0; if (o) m.quad(q[0], q[1], q[2], q[3], c, c, kind); else m.quad(q[0], q[3], q[2], q[1], c, c, kind); }
  return m;
}
export function* child(fin, fine = true) {
  const m = new Form(fin), q = fine ? 1 : 1.42, skin = 0xf0c4a2;
  yield* sculpt(m, face, [-.125, .745, -.115], [.125, 1.012, .142], .0078 * q, skin, SKIN); yield* sculpt(m, body, [-.215, .43, -.1], [.215, .765, .2], .0115 * q, skin, SKIN); yield* sculpt(m, hands, [-.032, .665, .132], [.032, .782, .212], .0046 * q, skin, SKIN); yield* sculpt(m, feet, [-.11, -.004, -.055], [.11, .16, .125], .0085 * q, skin, SKIN);
  yield* sculpt(m, hair, [-.125, .665, -.13], [.125, 1.045, .112], .0076 * q, (x, y) => rgb(y > .962 && y < .986 && abs(x) > .034 && abs(x) < .098 ? 0xc8402e : 0x1c1a24), HAIR);
  // 裙：上紧下宽，前面一道一道的褶，下摆起伏
  const A = fine ? 66 : 44, B = fine ? 15 : 9, R = (a, t) => { const y = .545 - .475 * t, f = t ** .8, folds = (.012 * sin(a * 11 + 2 * t) + .008 * sin(a * 23 + 1.3) + .009 * cos(a * 5)) * f, open = .012 * t * cos(a * 2), rx = .105 + .072 * t ** 1.5 + folds + open, rz = .094 + .062 * t ** 1.6 + folds; return [sin(a) * rx, y + .010 * t * sin(a * 11 + 1) + .02 * t * cos(a), cos(a) * rz + .008 + .006 * t]; }, k0 = rgb(0xc8452f), k1 = rgb(0xe07a48);
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const P = (a, b) => R(a / A * TAU, b / B), mix = (t) => k0.map((v, q) => v + (k1[q] - v) * t); m.quad(P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j), mix((j + 1) / B), mix(j / B), CLOTH); const I = (a, b) => { const p = P(a, b); return [p[0] * .965, p[1], (p[2] - .01) * .965 + .01]; }; if (j > B * .6) m.quad(I(i + 1, j + 1), I(i, j + 1), I(i, j), I(i + 1, j), k0.map((v) => v * .6), k0.map((v) => v * .4), CLOTH); if (j === B - 1) m.quad(I(i, B), I(i + 1, B), P(i + 1, B), P(i, B), rgb(0xd99c3c), rgb(0xd99c3c), GOLD); }
  // 腰上翻下来的一层、腰带、前面垂下的结
  for (let i = 0; i < A; i++) { const W = (a, y, r) => { const q = a / A * TAU; return [sin(q) * (.105 + r), y + .012 * sin(q * 9) * (y < .53 ? 1 : 0), cos(q) * (.095 + r) + .009]; }, c = rgb(0x2f7f78), d = rgb(0x5bb09a), g = rgb(0xd99c3c); m.quad(W(i, .485, .028), W(i + 1, .485, .028), W(i + 1, .548, .006), W(i, .548, .006), c, d, CLOTH); m.quad(W(i, .543, .010), W(i + 1, .543, .010), W(i + 1, .562, .008), W(i, .562, .008), g, g, GOLD); }
  for (const s of [-1, 1]) ribbon(m, [[0, .545, .112], [s * .018, .50, .130], [s * .026, .40, .142], [s * .040, .28, .158]], .017, () => [1, 0, .1 * s], 0x3f63ac, CLOTH, fine ? 18 : 6); m.bead(0, .548, .116, .015, 0xffe9c0, PEARL, 1, 8);
  // 天衣：从背后绕过两肩、搭在肘上，垂到膝旁；背后一道飘起来
  const n = fine ? 30 : 16; for (const s of [-1, 1]) ribbon(m, [[s * .03, .73, -.125], [s * .105, .752, -.055], [s * .155, .70, .012], [s * .205, .60, .028], [s * .188, .545, .072], [s * .222, .46, .055], [s * .235, .33, .012], [s * .285, .20, -.035], [s * .265, .10, -.02]], .026, (t) => [s * (.2 + t * .3), .15, 1], 0x3d9f8c, SCARF, n);
  ribbon(m, [[-.03, .73, -.125], [-.11, .80, -.15], [-.155, .92, -.165], [-.11, 1.06, -.17], [0, 1.115, -.172], [.11, 1.06, -.17], [.155, .92, -.165], [.11, .80, -.15], [.03, .73, -.125]], .022, (t, p) => [p.x, p.y - .93, .75], 0x55b7a0, SCARF, n);
  // 璎珞、臂钏、腕钏、耳珰、髻前的花
  const bead = (x, y, z, r, hex, k) => m.bead(x, y, z, r, hex, k, 1, fine ? 6 : 4), w = fine ? 25 : 9; for (let i = 0; i <= w; i++) { const a = (i / w - .5) * 2.5, x = sin(a) * .092, y = .735 - .062 * cos(a) ** 2; let z = .13; while (chest(x, y, z) > .003 && z > -.02) z -= .003; bead(x, y, z, .0072, i % 3 === 0 ? 0xf6efe0 : 0xe2a63e, i % 3 === 0 ? PEARL : GOLD); if (abs(a) < .75 && i % 2 === 0) { const l = 2 + Math.round(2 * cos(a * 2)); for (let j = 1; j <= l; j++) { const Y = y - j * .015; let q = .13; while (chest(x, Y, q) > .003 && q > -.02) q -= .003; bead(x, Y, q, j === l ? .0082 : .0045, j === l ? [0xc6382e, 0x2f8f80, 0x3f63ac][i % 3] : 0xe2a63e, j === l ? PEARL : GOLD); } } }
  const cuff = (a, b, t, r, q) => { const p = a.map((v, i) => v + (b[i] - v) * t), d = V(...b).sub(V(...a)).normalize(), u = V().crossVectors(d, V(0, 0, 1)).normalize(), v = V().crossVectors(d, u); for (const s of [-1, 1]) { const pts = Array.from({ length: (fine ? 16 : 7) + 1 }, (_, i, { length } = { length: fine ? 16 : 7 }) => { const e = i / length * TAU, o = V(...p).addScaledVector(u, cos(e) * r).addScaledVector(v, sin(e) * r); o.x *= s; return o; }); m.tube(pts, pts.map(() => q), 0xe2a63e, fine ? 6 : 3, GOLD); } };
  cuff([.116, .685, 0], [.168, .572, .042], .42, .037, .0062); cuff([.168, .572, .042], [.034, .668, .152], .82, .0255, .0058); cuff([.168, .572, .042], [.034, .668, .152], .72, .0265, .004); cuff([.056, .30, -.004], [.056, .055, -.008], .86, .034, .005);
  for (const s of [-1, 1]) { bead(s * .101, .814, .003, .0095, 0xe2a63e, GOLD); bead(s * .101, .797, .003, .0062, 0xf6efe0, PEARL); } bead(0, .994, .090, .0115, 0xc6382e, PEARL); for (let i = 0; i < 6; i++) bead(cos(i / 6 * TAU) * .0165, .994 + sin(i / 6 * TAU) * .0165, .086, .0066, 0xe2a63e, GOLD);
  return m;
}
// 远处楼阁里的那些：两百来个面，同一身衣、同一个姿势
export function tinyChild(fin) {
  const m = new Form(fin), s = 0xf0c4a2, r = 0xc8452f; m.lathe(0, 0, .01, [[.165, .06, 0xe07a48], [.12, .3, r], [.105, .55, r]], 8, CLOTH).lathe(0, 0, 0, [[.1, .54, s], [.12, .69, s], [.045, .76, s], [.042, .8, s], [.095, .85, s], [.098, .92, s], [.05, .99, s]], 8, SKIN).lathe(0, 0, -.022, [[.1, .86, 0x1c1a24], [.106, .93, 0x1c1a24], [.05, 1, 0x1c1a24], [.001, 1.01, 0x1c1a24]], 7, HAIR);
  for (const q of [-1, 1]) { m.bead(q * .07, 1.0, -.012, .036, 0x1c1a24, HAIR, 1, 5); m.tube([V(q * .115, .69, 0), V(q * .17, .575, .045), V(q * .02, .70, .165), V(q * .006, .765, .175)], [.036, .03, .02, .008], s, 4, SKIN); m.tube([V(q * .03, .73, -.12), V(q * .16, .70, 0), V(q * .22, .46, .05), V(q * .27, .12, -.02)], [.012, .02, .02, .012], 0x3d9f8c, 3, SCARF); }
  return m;
}
// 皮肤、眉眼、衣纹在着色器里画；air 是这一边的光（maitreya-light.js）
export function childMaterial(uniforms, air, grain = '') {
  const m = new T.ShaderMaterial({ uniforms, vertexColors: true, vertexShader: `${grain}attribute float shine; varying vec3 wpos,nrm,lp,tint; varying float ao,kd; void main(){ vec4 w=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
  w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
#endif
  w=modelMatrix*w; n=mat3(modelMatrix)*n; wpos=w.xyz; nrm=normalize(n); lp=position; tint=color; float k=floor(shine/8.+.001); kd=shine-k*8.; ao=1.-k/127.; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `varying vec3 wpos,nrm,lp,tint; varying float ao,kd; uniform sampler2D grain; ${air}
float el(vec2 p,vec2 r){ float k=length(p/r); return (k-1.)*min(r.x,r.y); }
void main(){ vec3 way=wpos-cameraPosition; float dist=length(way), px=length(fwidth(lp))*.6+1e-5; vec3 V=-way/dist,N=normalize(nrm),c=tint; int k=int(kd+.5); if(k==5||k==3) if(dot(N,V)<0.) N=-N;
  float up=ao; vec2 f=vec2(abs(lp.x),lp.y);
  if(k==0&&lp.y>.79&&lp.z>.04){ // 眉、眼、唇、眉间一点；眼半垂，看着前面
    vec2 e=f-vec2(.0385,.884); e.y-=.03*(e.x)-(e.x*e.x)*7.; float lid=el(e,vec2(.0195,.0084)); float eye=1.-smoothstep(-px,px,lid); vec2 ir=e-vec2(-.0015,.0008); float iris=1.-smoothstep(.0060-px,.0060+px,length(ir)); vec3 ball=mix(vec3(.93,.90,.86),vec3(.035,.022,.018),iris); ball+=vec3(.8)*(1.-smoothstep(.0012,.0012+px,length(ir-vec2(-.002,.0024)))); c=mix(c,ball,eye);
    float lash=1.-smoothstep(.0011,.0011+px,abs(lid)); c=mix(c,vec3(.05,.03,.03),lash*(e.y>-.001?.95:.35)); 
    vec2 b=f-vec2(.040,.9115); b.y+=b.x*b.x*15.+b.x*.05; float brow=(1.-smoothstep(-px,px,el(b,vec2(.021,.0024))))*.7; c=mix(c,vec3(.10,.06,.05),brow);
    vec2 l=vec2(f.x,lp.y-.8372); l.y-=l.x*l.x*13.; float lip=1.-smoothstep(-px,px,el(l,vec2(.0165,.0062))); c=mix(c,vec3(.60,.12,.10),lip*.85); c=mix(c,vec3(.22,.03,.03),(1.-smoothstep(.0006,.0006+px,abs(l.y-.0004)))*lip);
    c=mix(c,vec3(.86,.24,.17),(1.-smoothstep(.02,.036,length(f-vec2(.055,.852))))*.24); c=mix(c,vec3(.72,.10,.07),1.-smoothstep(.0044,.0044+px,length(vec2(lp.x,lp.y-.927)))); }
  if(k==3){ float a=atan(lp.x,lp.z)*7., v=lp.y*30.; vec2 q=vec2(a,v); q.x+=.5*mod(floor(q.y),2.); vec2 e=fract(q)-.5; float r=length(e), s=px*30., d=r-.26*(.7+.3*cos(atan(e.y,e.x)*5.)); c=mix(c,vec3(.86,.58,.20),(1.-smoothstep(0.,s,d))*.75*(1.-smoothstep(.2,.7,s))); if(lp.y<.105&&tint.r>.4) c=mix(c,vec3(.80,.52,.16),.8); }
  vec3 L=sun(wpos), R=reflect(-V,N), lit=lamps(wpos,N), amb=dim(N), o; float nv=max(dot(N,V),0.), rim=pow(1.-nv,3.);
  if(k==0){ vec3 soft=lamps(wpos,normalize(N+L*.35)); o=c*(amb*1.22*mix(vec3(.80,.50,.42),vec3(1.),up)+mix(lit,soft*vec3(1.05,.92,.86),.55)*.62*mix(vec3(.75,.42,.34),vec3(1.),up)); o+=c*vec3(1.,.55,.4)*rim*.22+vec3(1.,.95,.9)*pow(max(dot(R,L),0.),22.)*.10*up; }
  else if(k==1){ vec3 e=seen(R,2.5); o=mix(pow(c,vec3(1.4))*.5,c,up)*(e*(.4+.9*up)+lit*.45*up)+vec3(1.,.93,.75)*pow(max(dot(R,L),0.),36.)*up; }
  else if(k==2){ float s=sin(atan(lp.x,lp.z+.01)*90.+lp.y*30.)*.5+.5; o=c*(amb+lit*.7)*up*(.8+.5*s)+vec3(.55,.62,.8)*pow(max(dot(normalize(N+vec3(0.,.25,0.)),normalize(L+V)),0.),26.)*.32*up*(.5+.5*s); }
  else if(k==4){ o=c*(amb+lit*.7)*up+seen(R,2.)*(.08+.4*rim)+vec3(1.)*pow(max(dot(R,L),0.),60.)*.8; }
  else { o=c*(amb*.95+lit*.68)*mix(.5,1.,up)+c*max(0.,dot(-N,L))*(k==5?.85:.15)+mix(c,vec3(1.),.5)*rim*.16; }
  gl_FragColor=vec4(veil(o,way),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }); m.name = 'child'; m.side = T.DoubleSide; return m;
}
