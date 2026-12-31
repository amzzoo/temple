// 静山寺 · 大庄严园（maitreya-scene.js 用）：门外的花树、海边的树、落花、宝池、花坛、芭蕉。都在程序里做，不下载。
// 经（T293 卷三十四）写楼阁里有「寶池」「寶芭蕉樹」，这里挪到门外的园子里；T279 卷七十七只说园名「大莊嚴」。摆法、尺寸、花树是设计，见 docs/sutra/places/maitreya-tower.md。
import * as T from '../vendor/three.module.min.js';
import { YARD, POOL, BEDS } from '../shared/maitreya.js';
import { Form } from './tushita-forms.js';
import { OUT } from './maitreya-forms.js';
import { OUTER } from './maitreya-light.js';
import { TAU, rgb, seedAt, rnd, span } from './yama-forms.js';

const { PI, sin, cos, min, max, hypot, sqrt, floor, abs } = Math, V = (x, y, z) => new T.Vector3(x, y, z), GOLD = 1, CARVE = 5, GEM = 0;
// ---------- 一张小图，三格：花枝、叶枝、花坛里的一丛。R 明暗、G 是不是花瓣、B 花心，A 有没有 ----------
export function sprigs(S = 256) {
  const W = S * 3, d = new Uint8Array(W * S * 4), q = S / 256; seedAt(41);
  for (let i = 0; i < W * S; i++) { const t = floor(i % W / S); d[i * 4] = 190; d[i * 4 + 1] = t === 1 ? 0 : 235; }
  const put = (t, x, y, r, g, b) => { x = floor(x); y = floor(y); if (x < 0 || x >= S || y < 0 || y >= S) return; const o = (y * W + t * S + x) * 4; d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255; };
  const blade = (t, x, y, a, l, w, r, g) => { for (let u = 0; u <= l; u += .5) { const h = w * sin(PI * min(1, .1 + .9 * (u / l) ** .8)); for (let v = -h; v <= h; v += .5) put(t, x + cos(a) * u - sin(a) * v, y + sin(a) * u + cos(a) * v, r * (abs(v) < .7 ? .72 : .86 + .14 * u / l) * (v > 0 ? 1 : .9), g, 0); } }; // 叶、瓣
  const flower = (t, x, y, r) => { const a0 = rnd() * TAU, k = span(.72, 1), sq = span(.6, 1); for (let i = 0; i < 5; i++) { const a = a0 + i / 5 * TAU; for (let u = r * .12; u < r; u += .5) { const h = r * .40 * sin(PI * min(.93, (u / r) ** .7)); for (let v = -h; v <= h; v += .5) { const X = cos(a) * u - sin(a) * v, Y = (sin(a) * u + cos(a) * v) * sq; put(t, x + X, y + Y, 255 * k * (.80 + .20 * u / r) * (abs(v) > h - 1 ? .9 : 1), 255, u < r * .34 ? 150 * (1 - u / r * 2) : 0); } } } for (let i = 0; i < 9; i++) put(t, x + span(-1, 1) * r * .16, y + span(-1, 1) * r * .16, 255, 255, 255); };
  const line = (t, x0, y0, x1, y1, w) => { for (let i = 0; i <= 200; i++) { const u = i / 200; for (let v = -w; v <= w; v += .5) put(t, x0 + (x1 - x0) * u + v, y0 + (y1 - y0) * u, 70, 60, 0); } };
  const c = S / 2; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + rnd(), l = c * span(.5, .8); for (const t of [0, 1]) line(t, c, c, c + cos(a) * l, c + sin(a) * l, 1 * q); }
  for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = c * .82 * sqrt(rnd()); blade(0, c + cos(a) * r, c + sin(a) * r, a + span(-.8, .8), 17 * q, 5 * q, 200, 0); }
  for (let i = 0; i < 150; i++) { const a = i * 2.4, r = c * .90 * sqrt((i + .5) / 150) * span(.86, 1.05); flower(0, c + cos(a) * r, c + sin(a) * r, span(6.4, 9.6) * q); }
  for (let i = 0; i < 90; i++) { const a = i * 2.4, r = c * .80 * sqrt((i + .5) / 90); blade(1, c + cos(a) * r, c + sin(a) * r, a + span(-.7, .7), span(24, 34) * q, span(5.5, 8) * q, span(170, 250), 0); }
  for (let i = 0; i < 46; i++) { const x = c + span(-1, 1) * c * .72, a = PI / 2 + (x - c) / c * .75 + span(-.25, .25); blade(2, x, 1, a, span(70, 165) * q, span(4, 8) * q, span(130, 235), 0); }
  for (let i = 0; i < 27; i++) { const x = c + span(-1, 1) * c * .84, y = S * (.40 + .48 * rnd() * (1 - .3 * ((x - c) / c) ** 2)); flower(2, x, y, span(13, 20) * q); }
  const t = new T.DataTexture(d, W, S, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// 点、法线、颜色（明暗在里面）、小图的位置。uv.x < 0：不用小图，照顶点的颜色（干、枝、芭蕉）
class Leaves {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  vert(p, n, c, u) { this.p.push(...p); this.n.push(...n); this.c.push(...c); this.u.push(...u); }
  quad(q, n, c, u) { for (const i of [0, 1, 2, 0, 2, 3]) this.vert(q[i], n[i], c[i], u[i]); }
  tube(pts, r, hex, k) { const ring = pts.map((p, i) => { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], d = b.clone().sub(a).normalize(), s = V().crossVectors(d, abs(d.y) > .9 ? V(1, 0, 0) : V(0, 1, 0)).normalize(), w = V().crossVectors(s, d); return Array.from({ length: k + 1 }, (_, j) => { const e = j / k * TAU, o = s.clone().multiplyScalar(cos(e)).addScaledVector(w, sin(e)); return [p.clone().addScaledVector(o, r[i]).toArray(), o.toArray()]; }); }), c = rgb(hex); for (let i = 0; i + 1 < ring.length; i++) for (let j = 0; j < k; j++) { const q = [ring[i][j], ring[i][j + 1], ring[i + 1][j + 1], ring[i + 1][j]]; this.quad(q.map((v) => v[0]), q.map((v) => v[1]), [c, c, c, c], [[-1, 0], [-1, 0], [-1, 0], [-1, 0]]); } }
  done() { const g = new T.BufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('uv', f(this.u, 2)); return g; }
}
const spray = (m, o, right, up, w, h, n, k, tile) => { const at = (a, b) => o.clone().addScaledVector(right, a * w).addScaledVector(up, b * h).toArray(), c = [k, k, k], U = (a, b) => [(tile + (a * .49 + .5)) / 3, b * .49 + .5]; m.quad([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], [n, n, n, n], [c, c, c, c], [U(-1, -1), U(1, -1), U(1, 1), U(-1, 1)]); };
// ---------- 一棵树：干分几枝，枝一层一层平着伸出去，枝头托着扁扁的一团花。团和团中间露出枝和天（昼度树、忉利天行树的做法，traya-plants.js） ----------
export function tree(near, seed, { tile = 0, high = 1, wide = 1 } = {}) {
  seedAt(seed); const m = new Leaves(), bark = 0x6b4a3a, k = near ? 7 : 4, heads = [], lean = span(-.25, .25), H = 5.7 * high;
  const spine = [V(0, -.1, 0), V(.06, .5, .02), V(lean * .5, 1.6, .1), V(lean, 2.7, -.05), V(lean * .7, 3.9 * high, .06), V(lean * .4, H - .3, 0)]; m.tube(near ? spine : [spine[0], spine[2], spine[4], spine[5]], near ? [.42, .27, .21, .16, .09, .03] : [.34, .21, .09, .03], bark, k);
  if (near) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .4; m.tube([V(cos(a) * .12, .5, sin(a) * .12), V(cos(a) * .32, .12, sin(a) * .32), V(cos(a + .2) * .62, -.06, sin(a + .2) * .62)], [.1, .09, .02], bark, 4); }
  const tiers = [[2.5, 2.35, 5, .92], [3.5, 2.05, 5, .92], [4.5, 1.45, 4, .86], [5.4, .7, 2, .8]];
  tiers.forEach(([y0, reach, n, size], t) => { for (let i = 0; i < n; i++) {
    const a = (i + t * .38) / n * TAU + span(-.25, .25), R = reach * wide * span(.82, 1.12), y = y0 * high + span(-.22, .22), from = spine[2].clone().lerp(spine[5], max(0, (y - 2.2) / (H - 1.4))), dir = V(cos(a), 0, sin(a)), side = V(-dir.z, 0, dir.x), end = from.clone().addScaledVector(dir, R).setY(y + .1), mid = from.clone().addScaledVector(dir, R * .5).addScaledVector(side, span(-.2, .2)).setY(y - .28);
    from.y = min(from.y, y - .75); m.tube([from, mid, end], [.105 - t * .015, .06, .018], bark, near ? 5 : 3); heads.push([end.x, end.y + .12, end.z, size * span(.85, 1.12)]);
    if (R > 1.2) { const s = i % 2 ? 1 : -1, e = mid.clone().addScaledVector(side, s * .75).addScaledVector(dir, .25).setY(y + .16); if (near) m.tube([mid, e], [.045, .012], bark, 3); heads.push([e.x, e.y + .05, e.z, size * span(.66, .86)]); }
  } }); heads.push([spine[5].x, H + .05, spine[5].z, .72]);
  for (const [x, y, z, r] of heads) { const n = near ? 24 : 6, big = near ? .44 : .86; for (let i = 0; i < n; i++) {
    const u = 1 - (i + .5) / n * 1.75, far = near ? span(.72, 1.18) : 1, w = sqrt(max(0, 1 - u * u)), a = i * 2.39996 + rnd() * .7, d = V(cos(a) * w, u, sin(a) * w), o = V(x + d.x * r * .78 * far, y + d.y * r * .36, z + d.z * r * .78 * far), face = d.clone().add(V(span(-.5, .5), span(.0, .6), span(-.5, .5))).normalize(), right = V().crossVectors(V(0, 1, 0), face); if (right.lengthSq() < .01) right.set(1, 0, 0); right.normalize(); const up = V().crossVectors(face, right), t = rnd() * TAU, R = right.clone().multiplyScalar(cos(t)).addScaledVector(up, sin(t)), U = up.multiplyScalar(cos(t)).addScaledVector(right, -sin(t)), s = r * big * span(.85, 1.15), nn = d.clone().multiply(V(1, 1.5, 1)).add(V(0, .25, 0)).normalize().toArray();
    spray(m, o, R, U, s, s, nn, .52 + .48 * min(1, max(0, u * .62 + .55)) * span(.88, 1.08), tile);
  } }
  return m.done();
}
export const tuft = () => { seedAt(5); const m = new Leaves(); for (let i = 0; i < 2; i++) { const a = i * PI / 2 + .4; spray(m, V(0, .30, 0), V(cos(a), 0, sin(a)), V(0, 1, 0), .40, .34, [0, .95, .3], 1, 2); } return m.done(); };
// 芭蕉：叶从心里一张张抽出来，往外弯下去，中脉浅、边上深
export function plantain(near) {
  seedAt(19); const m = new Leaves(), n = near ? 9 : 6, L = near ? 6 : 3; m.tube([V(0, 0, 0), V(.03, .8, 0), V(0, 1.5, 0)], [.17, .13, .06], 0x8a9a56, near ? 7 : 4);
  for (let i = 0; i < n; i++) { const a = i * 2.39996, long = span(1.7, 2.5), rise = span(.75, 1.35) * (1 - i / n * .3), W = span(.26, .36), dir = [cos(a), sin(a)], P = (t, e) => { const r = .08 + long * .62 * t, y = 1.35 + rise * 1.5 * t - rise * 1.65 * t * t * t, w = W * sin(PI * min(1, .1 + .9 * t)) ** .6 * (t > .99 ? .1 : 1), fold = abs(e) * w * .35; return [dir[0] * r - dir[1] * e * w, y + fold, dir[1] * r + dir[0] * e * w]; };
    for (let j = 0; j < L; j++) for (const e of [-1, 1]) { const t0 = j / L, t1 = (j + 1) / L, q = [P(t0, 0), P(t0, e), P(t1, e), P(t1, 0)], hi = rgb(0xb9cf72), lo = rgb(0x4f8a45), nn = V(dir[0] * .35 - dir[1] * e * .3, .85, dir[1] * .35 + dir[0] * e * .3).normalize().toArray(); m.quad(q, [nn, nn, nn, nn], [hi, lo, lo, hi], [[-1, 0], [-1, 0], [-1, 0], [-1, 0]]); } }
  return m.done();
}
// ---------- 宝池：石沿、池壁；浮着的荷叶和四色莲花 ----------
export function pool(fin) {
  const m = new Form(fin), X = POOL.hx, Z = POOL.hz, h = POOL.curb, t = .5; for (const s of [-1, 1]) { m.box(-X, 0, s * Z - (s > 0 ? t : 0), X, h, s * Z + (s > 0 ? 0 : t), 0xe6d8bd, GEM); m.box(s * X - (s > 0 ? t : 0), 0, -Z + t, s * X + (s > 0 ? 0 : t), h, Z - t, 0xe6d8bd, GEM); m.box(-X - .12, 0, s * (Z + .06) - .06, X + .12, h * .42, s * (Z + .06) + .06, OUT.gold, GOLD); }
  seedAt(63); const spots = []; for (let i = 0; i < 400 && spots.length < 34; i++) { const x = span(-1, 1) * (X - 1.1), z = span(-1, 1) * (Z - 1.1), r = span(.26, .52); if (sin(x * .9 + 1) + cos(z * 1.3 + x * .4) < -.15) continue; if (spots.some((q) => hypot(q[0] - x, q[1] - z) < q[2] + r)) continue; spots.push([x, z, r]); }
  spots.forEach(([x, z, r], i) => { const y = POOL.water + .03, a0 = rnd() * TAU, c0 = rgb(0x7fae5a), c1 = rgb(0x3f7a4c), n = 11, P = (j) => { const a = a0 + .18 + j / n * (TAU - .36); return [x + cos(a) * r, y + .02 + .03 * sin(j * 2.1), z + sin(a) * r]; }; for (let j = 0; j < n; j++) m.tri([x, y, z], P(j + 1), P(j), c0, c1, c1, GEM);
    if (i % 3 === 0) { const hue = [[0xf7b9c4, 0xfff1ee], [0xfaf2da, 0xffffff], [0xe9ab4a, 0xfff0b8], [0x7d9fd8, 0xe4edff]][(i / 3) % 4], o = { x: x + r * .7, y: y + .10, z: z + r * .5, r0: .05, w: .085, cup: .5, out: .05, lo: hue[0], hi: hue[1], s: GEM, nu: 2, nv: 3 }; m.bloom(8, { ...o, r1: .27, y0: 0, y1: .14 }).bloom(7, { ...o, r1: .17, y0: .02, y1: .23 }, .5).bead(o.x, o.y + .06, o.z, .05, 0xe8c45a, GEM, 1, 6); } });
  return m;
}
export function bed(fin) { // 花坛：一米见方的样子，照长宽拉
  const m = new Form(fin); m.box(-.5, 0, -.5, .5, .26, .5, 0xd9c6a2, CARVE); m.quad([-.46, .275, .42], [.46, .275, .42], [.46, .275, -.42], [-.46, .275, -.42], rgb(0x6d5238), rgb(0x6d5238), GEM); return m;
}
const HUES = [0xf6a7b4, 0xfff0e4, 0xf2c65a, 0xd9596a, 0xb79be0];
// 每一样站在哪里
export function planting(low) {
  const beds = [], tufts = []; seedAt(27); for (const [x, z, hx, hz] of BEDS) { beds.push([x, z, hx * 2, hz * 2]); const n = Math.round(hx * hz * 4 / (low ? .62 : .27)), h = floor(rnd() * 5); for (let i = 0; i < n; i++) { const u = (i + .5) / n, long = hx > hz, a = (u * 2 - 1) * ((long ? hx : hz) - .3), b = span(-1, 1) * ((long ? hz : hx) - .25); tufts.push([x + (long ? a : b), YARD.y + .24, z + (long ? b : a), rnd() * TAU, span(.85, 1.25), rgb(HUES[(h + floor(u * 3)) % 5])]); } }
  const rows = []; for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) rows.push([-37.2 - i * 5.9, s * (9.3 + (i % 2) * 1.2)]); for (const [x, z] of [[-17.5, 24.5], [-26, 25.5], [-35, 23], [-42, 18], [-51, 20], [-61, 17], [-20, 36], [-32, 34], [-46, 29], [-71, 20]]) rows.push([x, s * z]); }
  const pinks = [[1, .70, .72], [1, .86, .82], [1, .60, .64], [1, .93, .88]], trees = rows.map(([x, z], i) => ({ x: x + span(-.5, .5), z: z + span(-.5, .5), turn: rnd() * TAU, s: span(1, 1.42), hue: pinks[i % 4] }));
  const shore = []; for (let i = 0; i < (low ? 40 : 74); i++) { const a = i * 2.39996 + rnd() * .3, r = span(.80, .955), x = -24 + cos(a) * 78 * r, z = sin(a) * 54 * r; if (x > -8 || abs(z) < 26 && x > -60 || abs(z) < 12) continue; shore.push({ x, z, turn: rnd() * TAU, s: span(1.05, 1.75), hue: rgb([0xa9c46a, 0x86b27a, 0xc4c768, 0x74a585][i % 4]) }); }
  const palms = []; for (const s of [-1, 1]) for (const [x, z, k] of [[-35.5, 11.6, 1.05], [-36, 18, 1.3], [-15.6, 22.6, 1.2], [-12.2, 32, 1.4], [-37.6, 14, 1.25], [-31.4, 22.4, 1.1]]) palms.push({ x, z: s * z, turn: rnd() * TAU, s: k, hue: [1, 1, 1] });
  return { beds, tufts, trees, shore, palms };
}
export const petalRows = (n) => { seedAt(47); return Array.from({ length: n }, () => [-90 + rnd() * 78, rnd() * 8.5, (rnd() - .5) * 34, .035 + rnd() * .022]); };

const OUTPUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n', AWAY = 'if(modelMatrix[3].y<-999.){ gl_Position=vec4(2.,2.,2.,1.); return; }';
export function gardenMaterials(uniforms, low) {
  const U = { ...uniforms, sprig: { value: sprigs(low ? 192 : 384) } }, make = (name, vertexShader, fragmentShader, rest = {}) => { const m = new T.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, ...rest }); m.name = name; return m; };
  return {
    sprig: make('sprig', `attribute vec3 dye; uniform float clock; varying vec3 wpos,nrm,vc,hue; varying vec2 vu; void main(){ ${AWAY} vec4 w=instanceMatrix*vec4(position,1.); vec3 o=instanceMatrix[3].xyz; float high=max(0.,w.y-o.y-.5); float a=clock*.9+o.x*.7+o.z*.5; w.x+=(sin(a)+.5*sin(a*2.3+w.z*2.))*.006*high; w.z+=cos(a*.8+w.x*2.)*.006*high; w=modelMatrix*w; wpos=w.xyz; nrm=normalize(mat3(instanceMatrix)*normal); vc=color; vu=uv; hue=dye; gl_Position=projectionMatrix*viewMatrix*w; }`,
      `varying vec3 wpos,nrm,vc,hue; varying vec2 vu; uniform sampler2D sprig,grain; uniform float clock; ${OUTER} void main(){ vec3 way=wpos-cameraPosition, V=-normalize(way), N=normalize(nrm), c; float thin=0., k=1.;
  if(vu.x<0.){ float g=texture2D(grain,vec2(wpos.x+wpos.z,wpos.y*.35)*.55).r; c=vc*(.62+.66*g); if(dot(N,V)<0.) N=-N; thin=step(vc.r,vc.g)*.5; }
  else { vec4 t=texture2D(sprig,vu); vec2 px=fwidth(vu)*vec2(${low ? '576.,192.' : '1152.,384.'}); float far=max(0.,log2(max(px.x,px.y)+1e-4)); if(t.a*(1.+far*.30)<.5) discard; k=vc.r; vec3 petal=mix(hue*hue*.96,vec3(1.,.985,.97),smoothstep(.55,1.05,t.r)*.62)*t.r, leaf=mix(${`vec3(${rgb(0x5f8f3e).map((v) => v.toFixed(3))})`},hue,step(.99,1.-step(hue.g,hue.r)))*t.r; c=mix(leaf,petal,t.g); c=mix(c,vec3(.93,.62,.16),t.b*.75); thin=.6; }
  vec3 L=LAMP; float d=dot(N,L); vec3 sky=dim(N); if(vu.x>=0.) sky=mix(sky,vec3(dot(sky,vec3(.3,.5,.2)))*vec3(1.1,1.,.96),.6)*1.22; vec3 o=c*(sky*.95+lamps(wpos,N)*.60)*k; o+=c*c*max(0.,-d*.6+.25)*thin*.9*k; o+=c*pow(1.-max(dot(N,V),0.),3.)*.10*thin; gl_FragColor=vec4(veil(o,way),1.);${OUTPUT} }`, { vertexColors: true, side: T.DoubleSide }),
    water: make('pool-water', `varying vec3 wpos; void main(){ ${AWAY} vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); wpos=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, `varying vec3 wpos; uniform sampler2D grain; uniform float clock; ${OUTER} float n1(vec2 p){ return texture2D(grain,p).r; }
void main(){ vec3 way=wpos-cameraPosition; float dist=length(way); vec3 V=-way/dist; vec2 p=wpos.xz, a=p*.11+clock*vec2(.006,.004), b=p*.05-clock*vec2(.004,.0); float e=.55/(1.+dist*.03); vec3 N=normalize(vec3((n1(a+vec2(.012,0.))-n1(a-vec2(.012,0.))+n1(b+vec2(.012,0.))-n1(b-vec2(.012,0.)))*e,1.,(n1(a+vec2(0.,.012))-n1(a-vec2(0.,.012))+n1(b+vec2(0.,.012))-n1(b-vec2(0.,.012)))*e)); vec3 R=reflect(-V,N); R.y=abs(R.y); float nv=max(dot(N,V),0.), fr=.05+.85*pow(1.-nv,4.); vec2 q=p-V.xz/max(V.y,.12)*.5; vec2 u=q/.62; vec2 g=abs(fract(u)-.5); float id=fract(sin(dot(floor(u),vec2(127.1,31.7)))*43758.5), s=length(fwidth(u)); vec3 deep=mix(vec3(.10,.40,.40),vec3(.20,.56,.50),id*.7+.3*n1(q*.2)); deep=mix(deep,vec3(.62,.50,.24),(1.-smoothstep(.02,.02+s,.5-max(g.x,g.y)))*.5*(1.-smoothstep(.2,.6,s))); // 池底铺金沙、宝砖
  vec3 up=heaven(R); float wall=smoothstep(.55,.42,R.y)*smoothstep(-.1,.4,R.x); up=mix(up,vec3(.42,.34,.24),wall*.5); vec3 c=mix(deep*.80,up,fr)+vec3(1.,.9,.7)*pow(max(dot(R,LAMP),0.),220.)*2.5; gl_FragColor=vec4(veil(c,way),1.);${OUTPUT} }`),
    petals: make('petals', `attribute vec4 spot; uniform vec2 view; uniform float clock; varying vec2 q; varying vec3 wpos; varying float fade,tone; void main(){ ${AWAY} float id=fract(spot.x*3.7+spot.z*1.9+spot.y); tone=id; q=position.xy; vec3 c=spot.xyz; c.y=${YARD.y.toFixed(2)}+mod(c.y-clock*(.42+.3*id),8.5); float t=clock*(.7+id)+id*40.; c.x+=sin(t)*.55+clock*.0; c.z+=cos(t*.8)*.5; vec4 v=viewMatrix*vec4(c,1.); float r=max(spot.w,-v.z/view.y*1.04*.7); fade=min(1.,spot.w*spot.w/(r*r)); fade*=smoothstep(8.5,7.6,c.y-(${YARD.y.toFixed(2)})); wpos=c; float a=t*1.7, s=.35+.65*abs(sin(t*2.3)); vec2 o=vec2(q.x,q.y*s*.72); v.xy+=vec2(o.x*cos(a)-o.y*sin(a),o.x*sin(a)+o.y*cos(a))*r; gl_Position=projectionMatrix*v; }`, `varying vec2 q; varying vec3 wpos; varying float fade,tone; ${OUTER} void main(){ float r=length(q); if(r>1.||q.x>.72+.2*abs(q.y)*3.) discard; vec3 c=mix(vec3(.96,.56,.58),vec3(1.,.90,.86),tone)*(1.05-.25*r); c*=dim(vec3(0.,1.,0.))+lamps(wpos,LAMP)*.42; gl_FragColor=vec4(veil(c,wpos-cameraPosition),1.);${OUTPUT} gl_FragColor=vec4(gl_FragColor.rgb*fade,fade); }`, { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }),
  };
}
