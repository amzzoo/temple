// 静山寺 · 竹林精舍重做画面（#787 的步骤）：这一版是白模和光线样张，还没接进网站。
// 位置只从 shared/bamboo.js 读（可走范围、池、亭柱、佛座都不动）。依据、参考图、验收单见 docs/sutra/places/bamboo.md。
import * as T from '../vendor/three.module.min.js';
import { PONDS, PAVILIONS, POST, GATE_Z, CROSS_ROAD, NORTH, CLUMPS, STATUE, MEDITATION } from '../shared/bamboo.js';
import { textures, uniforms, materials, sky, fog, shafts, SUN } from './sanchi-look.js';
import { pacer } from './warm.js';

// [眼点, 看向]：到达、第一个转弯、回头、池边、林下、佛像亭
export const views = {
  arrive: [0, 3.4, 45.5, 0, 2.2, 8], turn: [3, 3, 8, -14, 2.6, -3], back: [3, 3.6, -30, -6, 2, 12],
  pond: [-2.5, 2.4, 28, -16, 0, 6], grove: [-12, 2.2, -12, -30, 4.5, -34], shrine: [0, 2.6, -34, 0, 2, -48],
};

const { sin, cos, PI, hypot, max, min, abs } = Math, TAU = PI * 2;
const random = (seed) => () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);

// 一批三角形：位置、颜色、贴图坐标（照世界米数）
function bin() {
  const p = [], c = [], u = [], col = new T.Color();
  const tri = (a, b, d, hex, k = 1) => { col.set(hex).multiplyScalar(k); for (const v of [a, b, d]) { p.push(...v); c.push(col.r, col.g, col.b); u.push(v[0] + v[1] * .5, v[2] + v[1] * .5); } };
  const quad = (a, b, d, e, hex, k) => { tri(a, b, d, hex, k); tri(a, d, e, hex, k); };
  // 每个角自己的颜色（地面要过渡，不要一格一色）
  const smooth = (v, hex) => { for (const i of [0, 1, 2, 0, 2, 3]) { col.set(hex[i]); p.push(...v[i]); c.push(col.r, col.g, col.b); u.push(v[i][0], v[i][2]); } };
  const box = (x, y, z, w, h, d, hex, k) => {
    const [x0, x1, y0, y1, z0, z1] = [x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2];
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], hex, k); quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], hex, k); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], hex, k);
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], hex, k); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], hex, k);
  };
  // 一截圆管：两头圆心、半径、几面
  const tube = (a, b, r0, r1, n, hex, k = 1, cap = false) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), s = new T.Vector3(1, 0, 0).cross(d); if (s.lengthSq() < .01) s.set(0, 0, 1).cross(d); s.normalize(); const t = d.clone().cross(s);
    const at = (o, r, i) => [o[0] + r * (s.x * cos(i * TAU / n) + t.x * sin(i * TAU / n)), o[1] + r * (s.y * cos(i * TAU / n) + t.y * sin(i * TAU / n)), o[2] + r * (s.z * cos(i * TAU / n) + t.z * sin(i * TAU / n))];
    for (let i = 0; i < n; i++) { quad(at(a, r0, i), at(a, r0, i + 1), at(b, r1, i + 1), at(b, r1, i), hex, k); if (cap) tri(at(b, r1, i), at(b, r1, i + 1), b, hex, k); }
  };
  const build = () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); return g; };
  return { tri, quad, smooth, box, tube, build, get tris() { return p.length / 9; } };
}

// 一丛印度竹：十来根从一个竹头里挤出来，往外弯，一节一节（节上一圈），高低不一；上半截挂细长的叶
function clump(seed, { culms, segs, sides, leaves, size }) {
  const r = random(seed), range = (a, b) => a + (b - a) * r(), wood = bin(), green = bin();
  for (let i = 0; i < culms; i++) {
    const a = i * 2.399 + range(-.3, .3), root = range(.08, .85), h = range(5.2, 11.5), bend = range(.6, 3.4), w = range(.06, .11), ripe = r();
    const at = (t) => [cos(a) * (root + bend * t * t), h * (t - .09 * t * t * bend / 3), sin(a) * (root + bend * t * t)];
    const hex = ripe < .18 ? 0xb9a23f : ripe < .55 ? 0x6f8a2c : 0x55762a;
    for (let k = 0; k < segs; k++) {
      const t0 = k / segs, t1 = (k + 1) / segs, p = at(t0), q = at(t1), r0 = w * (1 - .7 * t0), r1 = w * (1 - .7 * t1);
      wood.tube(p, q, r0, r1, sides, hex, .92 + .16 * ((k + i) % 2));
      if (sides > 3 && k) wood.tube(p, [p[0] + (q[0] - p[0]) * .05, p[1] + (q[1] - p[1]) * .05, p[2] + (q[2] - p[2]) * .05], r0 * 1.45, r0 * 1.2, sides, 0xc8b878); // 竹节
    }
    for (let k = 0; k < leaves; k++) {
      const t = range(.42, 1.02), o = at(t), b = range(0, TAU), out = range(.1, 1.0) * (1.25 - t * .4), x = o[0] + cos(b) * out, y = o[1] + range(-.5, .35), z = o[2] + sin(b) * out, yaw = b + range(-1, 1), l = range(.34, .62) * size, ww = l * .13, droop = range(.25, .75);
      const d = [cos(yaw) * l, -droop * l, sin(yaw) * l], s = [-sin(yaw) * ww, 0, cos(yaw) * ww], mid = [x + d[0] * .45, y + d[1] * .2, z + d[2] * .45], tip = [x + d[0], y + d[1], z + d[2]];
      green.quad([x, y, z], [mid[0] + s[0], mid[1], mid[2] + s[2]], tip, [mid[0] - s[0], mid[1], mid[2] - s[2]], [0x6d9130, 0x84a63a, 0x55792a, 0x9ab24a][k % 4]);
    }
  }
  return { wood: wood.build(), green: green.build(), tris: wood.tris + green.tris };
}

// 随风轻摇：越高摆得越多，每一丛错开
function sway(m, tick) {
  const on = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => { on.call(m, s, r); s.uniforms.wind = tick; s.vertexShader = 'uniform float wind;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float ph=instanceMatrix[3].x*.37+instanceMatrix[3].z*.23, bend=position.y*position.y*.0016; transformed.x+=bend*sin(wind*.9+ph)+.02*sin(wind*3.1+ph+position.y*2.)*step(3.,position.y); transformed.z+=bend*.6*sin(wind*.7+ph*1.7); }'); };
  m.customProgramCacheKey = () => key.call(m) + ',sway';
  return m;
}

// 厚草顶：一层压一层，每层下沿是长短不齐的草梢；檐口有厚度。四坡，脊长 ridge
function thatch(b, cx, cz, { w, d, eave, rise, ridge = 0, thick = .42, tiers = 5, step = .26, seed = 3 }) {
  const r = random(seed), ring = (t, lift) => { const hw = w / 2 + (ridge / 2 - w / 2) * t, hd = d / 2 * (1 - t) + .06; return { pts: [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, z]) => [cx + x, cz + z]), y: eave + rise * (t - .12 * sin(PI * t)) + lift }; };
  const straw = [0xb59552, 0xa4853f, 0xc6a862, 0x8f7338];
  for (let k = 0; k < tiers; k++) {
    const lo = ring(k / tiers, thick), hi = ring(min(1, (k + 1.35) / tiers), thick * .75);
    for (let e = 0; e < 4; e++) {
      const a = lo.pts[e], c = lo.pts[(e + 1) % 4], A = hi.pts[e], C = hi.pts[(e + 1) % 4], n = max(1, Math.round(hypot(c[0] - a[0], c[1] - a[1]) / step)), mix = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
      for (let i = 0; i < n; i++) {
        const l = mix(a, c, i / n), m = mix(a, c, (i + 1) / n), L = mix(A, C, i / n), M = mix(A, C, (i + 1) / n), dy = (r() - .5) * .08, hex = straw[(r() * 4) | 0];
        b.quad([l[0], lo.y + dy, l[1]], [m[0], lo.y + dy, m[1]], [M[0], hi.y, M[1]], [L[0], hi.y, L[1]], hex, .9 + r() * .2);
        const tip = mix(l, m, .2 + r() * .6), out = 1 + .025 * r(); // 草梢往下挂
        b.tri([l[0], lo.y + dy, l[1]], [cx + (tip[0] - cx) * out, lo.y - .13 - r() * .2, cz + (tip[1] - cz) * out], [m[0], lo.y + dy, m[1]], hex, .72);
      }
    }
  }
  const top = ring(0, thick), under = ring(0, 0);
  for (let e = 0; e < 4; e++) { const [a, c] = [top.pts[e], top.pts[(e + 1) % 4]], [p, q] = [under.pts[e], under.pts[(e + 1) % 4]]; b.quad([p[0], under.y, p[1]], [q[0], under.y, q[1]], [c[0], top.y - .05, c[1]], [a[0], top.y - .05, a[1]], 0x7d6232); }
  b.quad(...under.pts.map(([x, z]) => [x, under.y + .02, z]), 0x4c3a20);
  if (ridge) b.tube([cx - ridge / 2 - .3, eave + rise + thick * .75, cz], [cx + ridge / 2 + .3, eave + rise + thick * .75, cz], .2, .2, 6, 0x7a6134, 1, true);
}

export async function buildScene({ scene, renderer, lowPower, signal }) {
  const pause = pacer(signal), tex = await textures(lowPower, pause), U = uniforms(tex), mat = materials(tex, U, lowPower), root = new T.Group(); root.name = 'bamboo';
  const r = random(302), range = (a, b) => a + (b - a) * r();
  const plain = (name, o) => new T.MeshStandardMaterial({ name, vertexColors: true, roughness: .95, ...o });
  const straw = plain('thatch', { side: T.DoubleSide }), leaf = sway(plain('bamboo-leaf', { side: T.DoubleSide, roughness: .8, emissive: 0x1c2a08 }), U.tick), culm = sway(plain('culm', { roughness: .55 }), U.tick);
  const add = (name, g, m, cast = true) => { const o = new T.Mesh(g, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; root.add(o); return o; };
  const old = { background: scene.background, fog: scene.fog }; scene.background = null; scene.fog = fog(); scene.fog.density = .0062;

  const hemi = new T.HemisphereLight(0xbcd0ea, 0x8d7444, 1.7), sun = new T.DirectionalLight(0xffd9a0, 4.8); sun.position.copy(SUN).add(new T.Vector3(0, .28, 0)).normalize().multiplyScalar(150);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(lowPower ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 330 }); sun.shadow.bias = -.0004; root.add(hemi, sun, sun.target);
  const kept = renderer && { on: renderer.shadowMap.enabled, type: renderer.shadowMap.type, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure };
  if (renderer) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.needsUpdate = true; }
  root.add(sky(U));

  // ---- 地：泥地、落叶、踩出来的路；池子挖下去 ----
  const inPond = (x, z, m = 0) => Object.values(PONDS).some((p) => abs(x - p.x) < p.w / 2 + m && abs(z - p.z) < p.d / 2 + m);
  const path = (x, z) => (abs(x) < 2.7 && z > -26 && z < 50) || (abs(z - CROSS_ROAD.z) < 2.3) || (abs(x) < 1.5 && z < -50 && z > -62);
  const land = bin(), STEP = 2, HW = 70, HD = 76, rise = (x, z) => max(0, (abs(x) - 33) * .11) + max(0, (abs(z) - 62) * .12);
  const tone = (x, z) => { const n = sin(x * .31 + sin(z * .19) * 2) * sin(z * .27 + x * .11); return path(x, z) ? [0xc2a474, 1 + n * .06] : abs(x) > 22 || z < -52 ? [n > 0 ? 0x86713c : 0x6f6a32, 1] : [n > .25 ? 0x7d8a3a : n > -.2 ? 0x9a8148 : 0xa98a5a, 1]; };
  const shade = (x, z) => { const [hex, k] = tone(x, z); return new T.Color(hex).multiplyScalar(k); };
  for (let x = -HW; x < HW; x += STEP) for (let z = -HD; z < HD; z += STEP) {
    const at = (u, v) => [u, rise(u, v), v]; if (inPond(x + 1, z + 1)) continue;
    const v = [at(x, z + STEP), at(x + STEP, z + STEP), at(x + STEP, z), at(x, z)]; land.smooth(v, v.map(([u, , w]) => shade(u, w)));
  }
  const water = bin(), bank = bin();
  for (const p of Object.values(PONDS)) {
    const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, z0 = p.z - p.d / 2, z1 = p.z + p.d / 2;
    water.quad([x0 - 1, -.22, z1 + 1], [x1 + 1, -.22, z1 + 1], [x1 + 1, -.22, z0 - 1], [x0 - 1, -.22, z0 - 1], 0x2f6a62);
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) { // 岸：一块块石头
      const n = Math.round(hypot(bx - ax, bz - az) / .9);
      for (let i = 0; i < n; i++) { const t = (i + .5) / n, h = range(.34, .52); bank.box(ax + (bx - ax) * t + range(-.08, .08), h / 2 - .32, az + (bz - az) * t + range(-.08, .08), range(.7, 1.0), h, range(.7, 1.0), [0x9a8a72, 0x877862, 0xaa9a7e][(r() * 3) | 0]); }
    }
    for (let i = 0; i < 26; i++) { const x = range(x0 + 1, x1 - 1), z = range(z0 + 1, z1 - 1), s = range(.22, .5); for (let k = 0; k < 7; k++) water.tri([x, -.2, z], [x + s * cos(k * .85), -.2, z + s * sin(k * .85)], [x + s * cos((k + 1) * .85), -.2, z + s * sin((k + 1) * .85)], 0x4f8a3a); }
  }
  add('land', land.build(), mat.earth, false);
  add('water', water.build(), plain('water', { roughness: .08, metalness: .25 }), false);
  add('banks', bank.build(), mat.rock);
  await pause();

  // ---- 讲堂（西）、亭（东）：泥台、旧木柱、厚草顶；佛像亭照原样 ----
  const wood = bin(), roof = bin(), mud = bin(), gold = bin(), [px, pz] = POST;
  const posts = (p, h, hex = 0x6a5138) => { for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) wood.tube([p.x + i * px, .3, p.z + j * pz], [p.x + i * px, h, p.z + j * pz], .21, .18, 8, hex); for (const j of [-1, 1]) wood.box(p.x, h, p.z + j * pz, 2 * px + .9, .22, .24, 0x55402c); for (const i of [-1, 1]) wood.box(p.x + i * px, h - .06, p.z, .22, .2, 2 * pz + .9, 0x55402c); };
  for (const k of ['W', 'E']) {
    const p = PAVILIONS[k], hall = k === 'W';
    mud.box(p.x, .09, p.z, 10.6, .18, 7.6, 0x9a7650); mud.box(p.x, .26, p.z, 10, .18, 7, 0xb8926a);
    posts(p, 3.2);
    thatch(roof, p.x, p.z, hall ? { w: 12, d: 8.6, eave: 3.05, rise: 2.7, ridge: 6, seed: 5 } : { w: 10.6, d: 7.8, eave: 3.05, rise: 2.3, ridge: 2.4, tiers: 4, seed: 9 });
    if (hall) { mud.box(p.x, .46, p.z - 1.9, 2.4, .22, 1.2, 0x8a6844); wood.box(p.x, .6, p.z - 1.9, 2, .08, .9, 0xc9a24a); for (let row = 0; row < 3; row++) for (const x of [-2.7, -.9, .9, 2.7]) wood.box(p.x + x, .37, p.z - .4 + row * 1.25, 1.1, .04, .8, 0xa8945a); for (let x = -3.5; x <= 3.5; x += .5) wood.box(p.x + x, 2.75, p.z - pz, .07, .9, .07, 0x55402c); }
  }
  { // 维护者指定的佛像亭和金佛：位置、样子和 temple.js、bamboo-grove.js 的一样，只换了光
    const p = PAVILIONS.N, w = px * 2 + 2, d = pz * 2 + 1.8;
    mud.box(p.x, .18, p.z, 10, .36, 7, 0xd2b98e); posts(p, 3.3, 0x6a4a2e); wood.box(p.x, 3.2, p.z, w - .6, .22, d - .6, 0x6a4a2e);
    const c = [[-.707, -.707], [.707, -.707], [.707, .707], [-.707, .707]].map(([x, z]) => [p.x + x * w * .72, 3.3, p.z + z * d * .72]); for (let e = 0; e < 4; e++) wood.tri(c[e], [p.x, 5, p.z], c[(e + 1) % 4], 0x5b3a2a);
    const disc = (y, h, r0, r1, hex) => gold.tube([STATUE.x, y - h / 2, STATUE.z], [STATUE.x, y + h / 2, STATUE.z], r0, r1, 18, hex, 1, true);
    disc(.25, .5, 1.35, 1.25, 0x9a7f5a); disc(.73, .46, .96, .96, 0xc98a33); disc(1.2, .5, .85, .72, 0xa65c21); disc(1.97, 1.05, .55, .38, 0xc98a33); { const g = new T.SphereGeometry(.3, 14, 10).toNonIndexed(), a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) gold.tri(...[0, 3, 6].map((o) => [STATUE.x + a[i + o], 2.78 + a[i + o + 1], STATUE.z + a[i + o + 2]]), 0xc98a33); g.dispose(); }
  }
  for (const s of [-1, 1]) wood.tube([s * 2.7, 0, GATE_Z], [s * 2.7, 6.6, GATE_Z], .34, .28, 10, 0x7a5a3a);
  wood.box(0, 6.7, GATE_Z, 7, .42, .8, 0x6a4a2e); thatch(roof, 0, GATE_Z, { w: 8.4, d: 2.6, eave: 6.9, rise: .9, ridge: 6.4, thick: .28, tiers: 3, seed: 11 });
  wood.box(0, .5, PONDS.W.z, 10, .12, 3.2, 0x7a5a3a); for (let x = -4.8; x <= 4.8; x += .6) wood.box(x, .6, PONDS.W.z, .5, .08, 3.4, 0x8a6a46);
  for (let row = 0; row < MEDITATION.rows; row++) for (const s of [-1, 1]) for (let k = 0; k < MEDITATION.perSide; k++) wood.box(s * (MEDITATION.aisle + k * MEDITATION.colGap), .06, MEDITATION.z + row * MEDITATION.rowGap, .72, .09, .72, 0xc2a058);
  add('wood', wood.build(), mat.bark); add('thatch', roof.build(), straw); add('mud', mud.build(), mat.earth); add('statue', gold.build(), plain('gold', { roughness: .35, metalness: .55 }));
  await pause();

  // ---- 竹：近处细的三种，远处简的两种；高低、疏密、朝向不一 ----
  const fine = lowPower ? { culms: 10, segs: 5, sides: 4, leaves: 26, size: 1.7 } : { culms: 13, segs: 6, sides: 5, leaves: 30, size: 1.6 };
  const rough = { culms: lowPower ? 5 : 7, segs: 3, sides: 3, leaves: lowPower ? 12 : 18, size: 3.6 };
  const kinds = [clump(11, fine), clump(12, fine), clump(13, fine), clump(21, rough), clump(22, rough)], rows = kinds.map(() => []);
  const free = (x, z) => !(abs(z - CROSS_ROAD.z) < 3.8) && !(abs(x) < 6 && (z < -51 || z > 46));
  const put = (near, x, z, s) => rows[near ? (r() * 3) | 0 : 3 + ((r() * 2) | 0)].push([x, z, s, r() * TAU]);
  for (const side of [-1, 1]) {
    for (let z = -55; z <= 54; z += 5.6) for (const [x, stagger] of [[25, 0], [30.5, 2.8]]) { const zz = z + stagger + range(-1.6, 1.6); if (free(x, zz) && r() > .08) put(true, side * (x + range(-1.6, 1.6)), zz, range(.72, 1.22)); }
    for (let z = -62; z <= 62; z += 6.2) for (const x of [36.5, 43, 50]) { const zz = z + range(-2.4, 2.4); if (free(x, zz)) put(false, side * (x + range(-2, 2)), zz, range(.85, 1.45)); }
  }
  for (let x = -20; x <= 20; x += 5) if (abs(x) > 4) { put(true, x + range(-1, 1), -56.5 + range(-1, 1), range(.8, 1.15)); put(true, x + range(-1, 1), 55 + range(-1, 1), range(.7, 1)); }
  for (let x = -34; x <= 34; x += 5.5) { put(false, x, -65 + range(-2, 2), range(1, 1.5)); if (abs(x) > 6) put(false, x, 63 + range(-2, 2), range(.9, 1.3)); }
  for (const [x, z, rad] of CLUMPS) put(true, x, z, rad * .42); // 可走范围里那十丛：碰撞不变
  for (const [x, z] of [[-4.2, -57.5], [4.4, -57], [-3.6, -61], [3.8, -61.5]]) put(true, x, z, range(.8, 1));
  const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  kinds.forEach((kind, i) => {
    for (const [name, g, m] of [['culms', kind.wood, culm], ['leaves', kind.green, leaf]]) {
      const o = new T.InstancedMesh(g, m, rows[i].length); o.name = `${name}-${i}`;
      rows[i].forEach(([x, z, s, yaw], n) => o.setMatrixAt(n, m4.compose(new T.Vector3(x, rise(x, z), z), q.setFromAxisAngle(up, yaw), new T.Vector3(s, s, s))));
      o.castShadow = i < 3 || name === 'culms'; o.receiveShadow = false; o.computeBoundingSphere(); root.add(o);
    }
  });

  // ---- 远山（王舍城在群山当中） ----
  const hills = bin();
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * TAU + range(-.1, .1), R = range(165, 215), h = range(16, 38), w = range(34, 60), o = [R * cos(a), -2, R * sin(a)], n = 9;
    const ring = (t, k) => [o[0] + w * (1 - t) * cos(k * TAU / n) * (1 + .2 * sin(k * 7 + i)), h * sin(t * PI / 2) - 2, o[2] + w * (1 - t) * sin(k * TAU / n) * (1 + .2 * cos(k * 5 + i))];
    for (let t = 0; t < 3; t++) for (let k = 0; k < n; k++) hills.quad(ring(t / 3, k), ring(t / 3, k + 1), ring((t + 1) / 3, k + 1), ring((t + 1) / 3, k), t ? 0x66703f : 0x55682f, .9 + .2 * ((k + t) % 2));
  }
  add('hills', hills.build(), plain('hills'), false);

  // ---- 林间光柱 ----
  const sheets = []; for (const [x, z, k] of [[-20, 34, .2], [21, 22, .16], [-22, -22, .2], [19, -38, .18], [-16, -46, .15], [8, -50, .12], [23, 44, .14]]) sheets.push([[x + 5, 8.5, z + 2], [0, .2, 2.4], 15, k]);
  root.add(shafts(U, sheets));
  scene.add(root);

  return {
    root, sun, far: 420, first: /land|water|sky/,
    update(tms) { U.tick.value = tms * .001 % 3600; },
    dispose() {
      root.removeFromParent(); root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) m?.dispose(); }); for (const t of Object.values(tex)) t.dispose(); sun.shadow.dispose(); Object.assign(scene, old);
      if (kept) { renderer.shadowMap.enabled = kept.on; renderer.shadowMap.type = kept.type; renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure; }
    },
  };
}
