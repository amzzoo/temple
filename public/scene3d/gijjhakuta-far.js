// 灵鹫山的远处：五山围着的王舍城（docs/sutra/places/gijjhakuta.md「远景」）。山是有沟有脊的低模，颜色、光、树影烘在一张图里；
// 城墙、城门、屋和谷里的树都有形体，共用一张小图；树用近处的叶簇。数据和两张图都是 art/vista/gijjhakuta.py 写的。画三次。
import * as T from '../vendor/three.module.min.js';
import DATA from './gijjhakuta-far-data.js';
import { AIR, SUN } from './gijjhakuta-light.js';

const { sin, cos, hypot, min, max, PI, floor, atan2 } = Math, TAU = PI * 2;
const ints = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new Int16Array(a.buffer); };
const blank = (v) => { const t = new T.DataTexture(new Uint8Array(v), 1, 1); t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
const shell = (name, vertexShader, main) => new T.ShaderMaterial({ name, uniforms: { map: { value: blank([120, 124, 84, 255]) } }, vertexShader, fragmentShader: `varying vec3 wpos; varying vec2 u; uniform sampler2D map; ${AIR}
${main}
#include <colorspace_fragment>
}` });

function land(low) {
  const [R0, R1, na, nr] = DATA.rings, H = ints(DATA.land), s = low ? 2 : 1, A = na / s, N = nr / s, p = new Float32Array((A + 1) * (N + 1) * 3), uv = new Float32Array((A + 1) * (N + 1) * 2), ix = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= A; i++) {
    const r = R0 * (R1 / R0) ** (j / N), a = i / A * TAU, k = j * (A + 1) + i; const x = r * sin(a), z = r * cos(a); p.set([x, H[j * s * na + (i * s) % na] / 100 - (max(Math.abs(x), Math.abs(z)) < 75 ? 5 : 0), z], k * 3); /* 近处山坡底下的压低，不会戳上来 */ uv.set([i / A, j / N], k * 2);
    if (i < A && j < N) (i + j) % 2 ? ix.push(k, k + A + 1, k + 1, k + 1, k + A + 1, k + A + 2) : ix.push(k, k + A + 1, k + A + 2, k, k + A + 2, k + 1);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(ix);
  const m = shell('peak-far', 'varying vec3 wpos; varying vec2 u; void main(){ wpos=(modelMatrix*vec4(position,1.)).xyz; u=uv; gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }',
    'void main(){ gl_FragColor=vec4(soft(veil(texture2D(map,u).rgb,wpos,1.)),1.);'); m.side = T.DoubleSide;
  return Object.assign(new T.Mesh(g, m), { name: 'far-hills' });
}

const LITVERT = 'attribute vec4 color,normal4; varying vec4 tint,nor; varying vec3 wpos; varying vec2 u; void main(){ wpos=(modelMatrix*vec4(position,1.)).xyz; u=uv; tint=vec4(color.rgb*2.5,color.a*1.6); nor=normal4; gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }';

function* town(low) {
  const p = [], n = [], uv = [], c = [], ix = [], C = DATA.city, ca = cos(C.a), sa = sin(C.a), homes = ints(DATA.homes);
  let seed = 41; const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296), range = (a, b) => a + (b - a) * rand();
  const out = (u, v) => [C.x + u * ca - v * sa, C.z + u * sa + v * ca], su = SUN.x * ca + SUN.z * sa, sv = SUN.z * ca - SUN.x * sa, flat = hypot(su, sv);
  // 一米一格记屋有多高：每个角沿太阳的方向走一遍，前面的屋挡住就暗
  const W = 156, D = 96, high = new Float32Array(W * D), cell = (u, v) => { const i = Math.round(u + W / 2), j = Math.round(v + D / 2); return i < 0 || j < 0 || i >= W || j >= D ? -1 : j * W + i; }, raise = (u, v, h) => { const k = cell(u, v); if (k >= 0) high[k] = max(high[k], h); };
  const seen = (u, v, y) => { let s = 1; for (let t = 1.4; t < 13; t += .9) { const k = cell(u + su / flat * t, v + sv / flat * t); if (k >= 0) s = min(s, 1 - (high[k] - y - t * SUN.y / flat) / .9); } return max(0, min(1, s)); };
  // 一片：四个角 [u, v, y]（城里的坐标），图上的格 [列, 行, 左, 上, 右, 下]，朝外的法线自己算
  const face = (q, t, tint = [1, 1, 1], ao = 1, foot = ao, mid = null) => {
    const [a, b, e] = q, x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [e[0] - a[0], e[1] - a[1], e[2] - a[2]]; let N = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    const m = q.reduce((s, w) => [s[0] + w[0] / q.length, s[1] + w[1] / q.length, s[2] + w[2] / q.length], [0, 0, 0]); if (mid ? N[0] * (m[0] - mid[0]) + N[1] * (m[1] - mid[1]) + N[2] * (m[2] - mid[2]) < 0 : N[2] < 0) N = N.map((v) => -v);
    const l = hypot(...N) || 1, base = p.length / 3, [col, row, x0, y0, x1, y1] = t, U = [[x0, y1], [x1, y1], [x1, y0], [x0, y0]];
    q.forEach(([u, v, h], i) => { const [X, Z] = out(u, v), [s, w] = q.length === 3 && i === 2 ? [(x0 + x1) / 2, y0] : U[i], k = i < 2 ? foot : ao, lit = seen(u + N[0] / l * .5, v + N[1] / l * .5, h + .15);
      p.push(X, C.y + h, Z); uv.push((col + .02 + s * .96) / 8, (row + .01 + w * .98) / 2); n.push((N[0] * ca - N[1] * sa) / l * 127, N[2] / l * 127, (N[0] * sa + N[1] * ca) / l * 127, lit * 127); c.push(...tint.map((g) => min(255, g * k * 102)), k * 160); });
    ix.push(base, base + 1, base + 2); if (q.length === 4) ix.push(base, base + 2, base + 3);
  };
  const turn = (u, v, a) => { const x = cos(a), y = sin(a); return (i, j, h) => [u + i * x - j * y, v + i * y + j * x, h]; };
  const box = (at, w, d, y0, y1, t, tint, foot = .62, top = null) => { const mid = at(0, 0, (y0 + y1) / 2); for (const [i, j, k, l] of [[-w, d, w, d], [w, d, w, -d], [w, -d, -w, -d], [-w, -d, -w, d]]) { const len = min(1, (i === k ? d : w) / 4), s = rand() * (1 - len); face([at(i, j, y0), at(k, l, y0), at(k, l, y1), at(i, j, y1)], [t[0], t[1], s, t[2], s + len, t[3]], tint, 1, foot, mid); } if (top) face([at(-w, d, y1), at(w, d, y1), at(w, -d, y1), at(-w, -d, y1)], top, tint); };
  const hip = (at, w, d, y, rise, col, tint, eave = .34) => { const W2 = w + eave, D2 = d + eave, r = max(0, W2 - D2), q = max(0, D2 - W2), mid = at(0, 0, y - 2), e = y - .12, v = (s) => min(1, hypot(s, rise) / 5); // 四坡，檐口出来一点
    face([at(-W2, D2, e), at(W2, D2, e), at(r, q, y + rise), at(-r, q, y + rise)], [col, 1, 0, 0, min(1, W2 / 4), v(D2)], tint, 1, .9, mid); face([at(W2, -D2, e), at(-W2, -D2, e), at(-r, -q, y + rise), at(r, -q, y + rise)], [col, 1, 0, 0, min(1, W2 / 4), v(D2)], tint, 1, .9, mid);
    face([at(W2, D2, e), at(W2, -D2, e), at(r, -q, y + rise), at(r, q, y + rise)], [col, 1, 0, 0, min(1, D2 / 4), v(W2)], tint, 1, .9, mid); face([at(-W2, -D2, e), at(-W2, D2, e), at(-r, q, y + rise), at(-r, -q, y + rise)], [col, 1, 0, 0, min(1, D2 / 4), v(W2)], tint, 1, .9, mid); };
  const vault = (at, w, d, y, rise, col, tint, eave = .3) => { // 圆拱顶，两头是拱形的山面；桑奇浮雕上的楼多是这样
    const k = low ? 4 : 6, D2 = d + eave, W2 = w + eave, arc = (i) => { const a = PI * i / k; return [cos(a) * D2 * (1 + .10 * sin(2 * a) ** 2), y - .1 + rise * sin(a) ** .82]; }, mid = at(0, 0, y);
    for (let i = 0; i < k; i++) { const [a, b] = arc(i), [e, f] = arc(i + 1); face([at(-W2, a, b), at(W2, a, b), at(W2, e, f), at(-W2, e, f)], [col, 1, 0, i / k * .6, min(1, W2 / 4), (i + 1) / k * .6], tint, 1, 1, mid); }
    for (const s of [-1, 1]) for (let i = 1; i < k; i++) { const [a, b] = arc(i), [e, f] = arc(i + 1); if (i < k - 0) face([at(s * w, arc(0)[0], y - .1), at(s * w, a, b), at(s * w, e, f)], [7, 1, .1, .1, .9, .5], [.8, .8, .8], .8, .8, at(0, 0, y)); } };
  const merlons = (a, b, y, t = .5) => { const len = hypot(b[0] - a[0], b[1] - a[1]), k = floor(len / (low ? 2.6 : 1.7)), ang = atan2(b[1] - a[1], b[0] - a[0]); for (let i = 0; i < k; i++) { const s = (i + .5) / k, at = turn(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, ang); box(at, .48, t / 2, y, y + .85, [4, 1, .1, .3], [1.05, 1.02, 1], 1, [4, 1, .1, .1, .5, .3]); } };

  for (let i = 0; i < homes.length; i += 7) { const [u, v, w, d, h] = homes.subarray(i, i + 7), k = max(0, floor(w / 100)), l = max(0, floor(d / 100)); for (let a = -k; a <= k; a++) for (let b = -l; b <= l; b++) raise(u / 100 + a, v / 100 + b, h / 100); }
  const wall = DATA.wall, H = 4.3, side = (i) => [wall[i % wall.length], wall[(i + 1) % wall.length]];
  for (let i = 0; i < wall.length; i++) { const [a, b] = side(i), l = hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t <= l; t += .7) raise(a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l, H); }
  yield;
  // 屋
  for (let i = 0; i < homes.length; i += 7) {
    if (!(i % 140)) yield; const [u, v, w, d, h, a, k] = homes.subarray(i, i + 7), W1 = w / 100, D1 = d / 100, y = h / 100, at = turn(u / 100, v / 100, a / 100), skin = floor(rand() * 8), g = range(.84, 1.14), tint = [g, g * range(.94, 1.03), g * range(.88, 1.04)], roof = [range(.8, 1.2), range(.8, 1.1), range(.8, 1.05)];
    const two = y > 4, wallAt = [skin, 0, two ? 0 : .5, 1]; box(at, W1, D1, 0, y, wallAt, tint, .6);
    if (k === 0) { face([at(-W1, D1, y - .3), at(W1, D1, y - .3), at(W1, -D1, y - .3), at(-W1, -D1, y - .3)], [2, 1, 0, 0, 1, 1], tint, .95); if (rand() < .3) box(turn(u / 100 + .3, v / 100, a / 100), W1 * .4, D1 * .5, y - .3, y + 1.1, [skin, 0, .55, .9], tint, .85, [2, 1, .2, .2, .8, .8]); }
    else if (k === 1) hip(at, W1, D1, y, .5 * min(W1, D1) + .45, rand() < .5 ? 0 : rand() < .5 ? 3 : 1, roof);
    else if (k === 2) (W1 >= D1 ? vault(at, W1, D1, y, D1 * .85 + .2, rand() < .6 ? 1 : 0, roof) : vault(turn(u / 100, v / 100, a / 100 + PI / 2), D1, W1, y, W1 * .85 + .2, rand() < .6 ? 1 : 0, roof));
    else { hip(at, W1, D1, y, .55, 0, roof, .5); const q = turn(u / 100, v / 100, a / 100 + (W1 >= D1 ? 0 : PI / 2)), A = max(W1, D1) * .62, B = min(W1, D1) * .62; box(q, A, B, y + .1, y + 2, [skin, 0, .02, .46], tint, .8); vault(q, A, B, y + 2, B * .95 + .2, rand() < .5 ? 1 : 3, roof, .35); }
  }
  // 城墙、马面、城门
  const post = (u, v, a, r, h, cap) => { const at = turn(u, v, a); box(at, r, r, 0, h, [4, 1, 0, .8], [1, 1, 1], .55, [2, 1, 0, 0, 1, 1]); if (cap) { box(at, r * .8, r * .8, h, h + 1.5, [7, 1, .1, .4], [.9, .9, .9], .8); hip(at, r * .86, r * .86, h + 1.5, 1.5, 0, [1, .95, .9], .5); } else for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const m = turn(...at(i * (r - .3), j * (r - .3), 0).slice(0, 2), a); box(m, .34, .34, h, h + .9, [4, 1, .1, .3], [1, 1, 1], 1, [4, 1, .1, .1, .5, .3]); } };
  for (let i = 0; i < wall.length; i++) {
    const [a, b] = side(i), l = hypot(b[0] - a[0], b[1] - a[1]), ang = atan2(b[1] - a[1], b[0] - a[0]), k = max(1, Math.round(l / 9)), P = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; yield;
    for (let j = 0; j < k; j++) { const [u, v] = P((j + .5) / k), at = turn(u, v, ang); box(at, l / k / 2 + .1, .85, 0, H, [4, 1, 0, .62], [1, .98, .96], .5, [2, 1, .2, .2, .8, .8]); if (j) post(...P(j / k), ang, 1.3, H + .5, false); }
    const nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, sgn = nx * (a[0] + b[0]) + nz * (a[1] + b[1]) > 0 ? 1 : -1, o = .62 * sgn; merlons([a[0] + nx * o, a[1] + nz * o], [b[0] + nx * o, b[1] + nz * o], H);
    if (!DATA.gates.some(([u, v]) => hypot(u - a[0], v - a[1]) < 1)) post(a[0], a[1], ang, 1.9, H + 2, i % 2 === 0);
  }
  for (const [u, v, s] of DATA.gates) { // 门：两座方台夹着门洞，上面一层走廊、一座圆拱顶的楼
    const a = s % 2 ? 0 : PI / 2, at = turn(u, v, a); for (const e of [-1, 1]) { const [x, y] = at(e * 4.1, 0, 0); post(x, y, a, 2.1, 7.2, true); }
    box(at, 2.1, 1.5, 0, 5.6, [5, 1, 0, 1], [1, 1, 1], .75); box(at, 2.6, 1.9, 5.6, 8, [2 * (s % 3), 0, 0, .45], [1.05, 1, .95], .85); vault(at, 2.8, 2, 8, 2.1, 1, [1.1, 1, .9], .4);
  }
  const [u0, v0, u1, v1] = DATA.palace; for (const [a, b] of [[[u0, v0], [u1, v0]], [[u1, v0], [u1, v1]], [[u0, v1], [u0, v0]], [[u0, v1], [30, v1]], [[34, v1], [u1, v1]]]) { const l = hypot(b[0] - a[0], b[1] - a[1]), at = turn((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, atan2(b[1] - a[1], b[0] - a[0])); box(at, l / 2, .3, 0, 2.6, [0, 0, .55, .7], [1.05, 1, .92], .6, [0, 1, 0, 0, 1, .1]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(uv.map((v) => v * 65535)), 2, true));
  g.setAttribute('normal4', new T.BufferAttribute(new Int8Array(n), 4, true)); g.setAttribute('color', new T.BufferAttribute(new Uint8Array(c), 4, true)); g.setIndex(ix);
  const m = shell('peak-city', LITVERT,
    'varying vec4 tint,nor; void main(){ vec3 m=normalize(nor.xyz), c=texture2D(map,u).rgb*tint.rgb; c*=vec3(2.35,1.86,1.28)*max(dot(m,SUN),0.)*nor.w+mix(vec3(.24,.19,.13),vec3(.36,.47,.66),m.y*.5+.5)*tint.a; gl_FragColor=vec4(soft(veil(c,wpos,1.)),1.);'); m.side = T.DoubleSide;
  return { mesh: Object.assign(new T.Mesh(g, m), { name: 'far-city' }), seen: (x, z, y) => { const u = (x - C.x) * ca + (z - C.z) * sa, v = (z - C.z) * ca - (x - C.x) * sa; return Math.abs(u) < 66 && Math.abs(v) < 40 ? seen(u, v, y) : 1; } };
}

// 谷里、城里的树：和近处同一种叶簇，几片攒成一团；路边的羯尼迦开金花
function* woods(low, leaf, seen) {
  const D = ints(DATA.trees), Q = low ? 4 : 7, N = D.length / 5 * Q, p = new Float32Array(N * 12), uv = new Uint8Array(N * 8), c = new Uint8Array(N * 16), n = new Int8Array(N * 16), ix = new Uint32Array(N * 6); let seed = 97, q = 0;
  const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296), range = (a, b) => a + (b - a) * rand();
  for (let i = 0; i < D.length; i += 5) {
    if (!(i % 500)) yield; const x = D[i] / 50, y = D[i + 1] / 50, z = D[i + 2] / 50, S = D[i + 3] / 50 * 1.12, g = range(.8, 1.2), tint = D[i + 4] ? [200 * g, 128 * g, 22] : [range(34, 58) * g, range(48, 62) * g, range(11, 20) * g], lit = seen(x, z, S * 1.2), spin = rand() * TAU;
    for (let k = 0; k < Q; k++, q++) {
      const top = k === Q - 1, a = spin + k * 2.4, r = top ? 0 : S * range(.3, .62), h = S * (top ? 1.3 : range(.28, 1)), o = [x + cos(a) * r, y + h, z + sin(a) * r], w = S * (top ? .72 : range(.62, .8)), b = top ? .5 : range(.7, 1.3), e = cos(b), f = sin(b);
      for (let j = 0; j < 4; j++) { const u = j === 1 || j === 2 ? 1 : -1, v = j > 1 ? 1 : -1, P = [o[0] + w * (u * cos(a + 1.57) - e * v * cos(a)), o[1] + w * f * v * .95, o[2] + w * (u * sin(a + 1.57) - e * v * sin(a))], m = [P[0] - x, (P[1] - y - S * .5) * 1.1, P[2] - z], l = hypot(...m) || 1, up = m[1] / l;
        p.set(P, (q * 4 + j) * 3); uv.set([u > 0 ? 255 : 0, v > 0 ? 255 : 0], (q * 4 + j) * 2); n.set([m[0] / l * 127, up * 127, m[2] / l * 127, lit * 127], (q * 4 + j) * 4); c.set([...tint.map((t) => min(255, t)), max(40, 118 + 62 * up)], (q * 4 + j) * 4); }
      ix.set([0, 1, 2, 0, 2, 3].map((t) => t + q * 4), q * 6);
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2, true)); g.setAttribute('normal4', new T.BufferAttribute(n, 4, true)); g.setAttribute('color', new T.BufferAttribute(c, 4, true)); g.setIndex(new T.BufferAttribute(ix, 1));
  const m = shell('peak-woods', LITVERT, 'varying vec4 tint,nor; void main(){ vec4 t=texture2D(map,u); float a=clamp((t.a-.36)/max(fwidth(t.a),.0001)+.5,0.,1.); if(a<.02) discard; vec3 m=normalize(nor.xyz), c=tint.rgb*.26*mix(.45,1.2,t.r); c*=vec3(2.35,1.86,1.28)*max(dot(m,SUN)*.85+.15,0.)*nor.w+mix(vec3(.24,.19,.13),vec3(.36,.47,.66),m.y*.5+.5)*tint.a; gl_FragColor=vec4(soft(veil(c,wpos,1.)),a);');
  m.uniforms.map.value.dispose(); m.uniforms.map.value = leaf; m.side = T.DoubleSide; m.alphaToCoverage = true; return Object.assign(new T.Mesh(g, m), { name: 'far-woods' });
}

export function* farView(root, low, leaf) { const hills = land(low); root.add(hills); yield; const { mesh: city, seen } = yield* town(low); root.add(city); root.add(yield* woods(low, leaf, seen)); hills.renderOrder = 4; city.renderOrder = 3; root.children.at(-1).renderOrder = 3; return { hills, city }; }
