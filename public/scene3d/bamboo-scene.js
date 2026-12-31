// 静山寺 · 竹林精舍（王舍城迦兰陀竹园）：大丛高竹在路上头合拢，两口清水池，茅草顶的讲堂和亭。
// 位置只从 shared/bamboo.js 读（可走范围、池、亭柱、佛座、蒲团都不动）。依据、参考图、验收单见 docs/sutra/places/bamboo.md。
import * as T from '../vendor/three.module.min.js';
import { PONDS, PAVILIONS, POST, GATE_Z, CROSS_ROAD, CLUMPS, STATUE } from '../shared/bamboo.js';
import { cushionLayout, cushionAt } from '../shared/cushions.js';
import { cushionGeometry, cushionTexture, styleForRegion } from './cushion-styles.js';
import { WORLD } from '../shared/rules.js';
import { textures, uniforms, materials, sky, fog, shafts, SUN } from './sanchi-look.js';
import { random, vnoise, thatchRoof, thatchMaterials, mergeGeometries, mudTexture } from './thatch.js';
import { leafAtlas, culmTexture, clump, bambooMaterials } from './bamboo-kit.js';
import { litterTexture, groundMaterial, water as ponds } from './bamboo-ground.js';
import { loadPlazaBuddha } from './plaza-buddha.js';
import { pacer } from './warm.js';

// [眼点, 看向]：进门、池边、讲堂、竹林里、金佛亭
export const views = {
  arrive: [0, 3.4, 45.5, 0, 3.2, 8], pond: [-2.6, 2.6, 25, -14, -.2, 9], hall: [-2.5, 3, 9.5, -13, 2.6, -2],
  grove: [-12, 2.2, -12, -30, 4.5, -34], shrine: [0, 2.6, -34, 0, 2, -48],
};

const { sin, cos, PI, hypot, max, min, abs } = Math, TAU = PI * 2;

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

const SEAT = .96, TOP = 3.08; // 佛像坐在原来那两层座上，总高和原来一样

export async function buildScene({ scene, renderer, lowPower, signal }) {
  const pause = pacer(signal), tex = await textures(lowPower, pause), U = uniforms(tex), mat = materials(tex, U, lowPower), root = new T.Group(); root.name = 'bamboo';
  const r = random(302), range = (a, b) => a + (b - a) * r();
  const plain = (name, o) => new T.MeshStandardMaterial({ name, vertexColors: true, roughness: .95, ...o });
  const leafMap = leafAtlas(); await pause();
  const culmMap = culmTexture(), litter = litterTexture(); await pause();
  const thatched = thatchMaterials(), mudMap = mudTexture(), made = [leafMap, culmMap, litter, mudMap, thatched.body.map, thatched.fringe.map];
  const green = bambooMaterials(U.tick, { leafMap, culmMap });
  const add = (name, g, m, cast = true) => { const o = new T.Mesh(g, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; root.add(o); return o; };
  const old = { background: scene.background, fog: scene.fog }; scene.background = null; scene.fog = fog(); scene.fog.color.set(0xa9bca6); scene.fog.density = .0062; U.hazeCol.value.set(0xa9bca6);

  const hemi = new T.HemisphereLight(0xd4e6da, 0x6f6a3c, 1.75), sun = new T.DirectionalLight(0xffd898, 4.9); sun.position.copy(SUN).add(new T.Vector3(-.2, .85, .25)).normalize().multiplyScalar(150);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(lowPower ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 66, bottom: -66, near: 40, far: 290 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.intensity = .86; root.add(hemi, sun, sun.target);
  const kept = renderer?.shadowMap && { on: renderer.shadowMap.enabled, auto: renderer.shadowMap.autoUpdate, type: renderer.shadowMap.type, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure };
  if (kept) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; } // 影子只画一次
  root.add(sky(U));

  // ---- 地：近处细一点，外面粗；池子挖下去 ----
  const inPond = (x, z) => Object.values(PONDS).some((p) => abs(x - p.x) < p.w / 2 && abs(z - p.z) < p.d / 2), rise = (x, z) => max(0, (abs(x) - 33) * .11) + max(0, (abs(z) - 62) * .12);
  {
    const p = [], xs = [], zs = [];
    for (let x = -74; x < -33; x += 4.1) xs.push(x); for (let x = -33; x <= -21; x += 4) xs.push(x); xs.push(-19, -16, -13, -10, -7, -5, -2.5, 0, 2.5, 5, 7, 10, 13, 16, 19); for (let x = 21; x <= 33; x += 4) xs.push(x); for (let x = 37.1; x < 76; x += 4.1) xs.push(x);
    for (let z = -82; z < 2; z += 4) zs.push(z); zs.push(2, 6, 10, 13, 16, 20, 24); for (let z = 28; z <= 82; z += 4) zs.push(z);
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
      const [x0, x1, z0, z1] = [xs[i], xs[i + 1], zs[j], zs[j + 1]]; if (inPond((x0 + x1) / 2, (z0 + z1) / 2)) continue;
      for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z1], [x1, z0], [x0, z0]]) p.push(x, rise(x, z), z);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); add('land', g, groundMaterial(litter), false);
  }
  const wet = ponds(renderer, scene, SUN, litter, lowPower); root.add(wet.root);

  // ---- 池岸的旧石、水草、莲；地上的草、落叶和笋 ----
  const bank = bin(), bed = bin(), reed = bin(), bits = bin();
  const stone = (x, y, z, s) => {
    const g = new T.IcosahedronGeometry(s, 0), a = g.attributes.position.array, hex = [0x8d8570, 0x767058, 0x9a9178, 0x66704a][(r() * 4) | 0], sq = range(.55, .8), yaw = range(0, TAU), c = cos(yaw), sn = sin(yaw), wide = range(.9, 1.5);
    const at = (i) => { const vx = a[i] * wide, vy = a[i + 1] * sq, vz = a[i + 2]; return [x + vx * c - vz * sn, y + vy, z + vx * sn + vz * c]; };
    for (let i = 0; i < a.length; i += 9) bank.tri(at(i), at(i + 3), at(i + 6), hex, .9 + .2 * r()); g.dispose();
  };
  const blade = (x, y, z, h, lean, yaw, w, hex) => { const dx = cos(yaw), dz = sin(yaw), px = -dz * w, pz = dx * w, mid = [x + dx * lean * .35, y + h * .65, z + dz * lean * .35]; reed.tri([x - px, y, z - pz], [x + px, y, z + pz], mid, hex); reed.tri([mid[0] - px * .7, mid[1], mid[2] - pz * .7], [mid[0] + px * .7, mid[1], mid[2] + pz * .7], [x + dx * lean, y + h * (lean > h * .6 ? .7 : 1), z + dz * lean], hex, 1.15); };
  const tuft = (x, z, h, y = 0, n = 5) => { for (let k = 0; k < n; k++) blade(x + range(-.12, .12), y, z + range(-.12, .12), h * range(.6, 1.2), h * range(.15, .8), range(0, TAU), .018 + h * .022, [0x7ea238, 0x93ad44, 0x5f8a30, 0xb2a455][(r() * 4) | 0]); };
  const disc = (x, y, z, s, hex, notch = true) => { const a0 = range(0, TAU), n = 10; for (let k = 0; k < n - (notch ? 1 : 0); k++) bed.tri([x, y, z], [x + s * cos(a0 + (k + 1) * TAU / n), y, z + s * sin(a0 + (k + 1) * TAU / n)], [x + s * cos(a0 + k * TAU / n), y, z + s * sin(a0 + k * TAU / n)], hex, .9 + .2 * r()); };
  const lotus = (x, z, open) => {
    bed.tube([x, -.22, z], [x, .12, z], .018, .018, 4, 0x5c7a30);
    for (const [n, s, lift, hex] of open ? [[8, .3, .1, 0xf0b8c4], [6, .22, .2, 0xf8dce0], [4, .1, .24, 0xfbe9ea]] : [[5, .09, .26, 0xe9a0b2]]) for (let k = 0; k < n; k++) { const a = k * TAU / n + s * 9, c = cos(a), sn = sin(a); bed.quad([x, .1, z], [x + c * s * .55 - sn * s * .3, .1 + lift * .5, z + sn * s * .55 + c * s * .3], [x + c * s, .12 + lift, z + sn * s], [x + c * s * .55 + sn * s * .3, .1 + lift * .5, z + sn * s * .55 - c * s * .3], hex); }
    if (open) disc(x, .2, z, .06, 0xe6b83c, false);
  };
  for (const p of Object.values(PONDS)) {
    const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, z0 = p.z - p.d / 2, z1 = p.z + p.d / 2;
    for (const [ax, az, bx, bz, ix, iz] of [[x0, z0, x1, z0, 0, 1], [x1, z0, x1, z1, -1, 0], [x1, z1, x0, z1, 0, -1], [x0, z1, x0, z0, 1, 0]]) {
      const len = hypot(bx - ax, bz - az), n = Math.round(len / .46), on = (t, in_) => [ax + (bx - ax) * t + ix * in_, az + (bz - az) * t + iz * in_];
      bed.quad([ax, .0, az], [bx, .0, bz], [bx + ix * .7, -.34, bz + iz * .7], [ax + ix * .7, -.34, az + iz * .7], 0x4a3f28);
      for (let i = 0; i < n; i++) { const [x, z] = on((i + .5) / n, range(.02, .2)); stone(x, range(-.14, -.04), z, range(.19, .34)); }
      for (let i = 0; i < len * (lowPower ? 1.1 : 2); i++) { const t = r(), bare = vnoise(t * len * .4, ax + az * 3) < .38; if (bare) continue; const [x, z] = on(t, range(.25, .85)); tuft(x, z, range(.28, .75), -.24, 4); }
      for (let i = 0; i < len * .9; i++) { const [x, z] = on(r(), range(-.55, -.05)); tuft(x, z, range(.16, .4), 0, 4); }
    }
    for (let c = 0; c < 4; c++) {
      const cx = range(x0 + 2.5, x1 - 2.5), cz = range(z0 + 2.5, z1 - 2.5);
      for (let i = 0; i < 9; i++) disc(cx + range(-1.7, 1.7), -.2 + i * .0012, cz + range(-1.7, 1.7), range(.22, .46), [0x4f8a36, 0x659a3e, 0x3f7430, 0x8a9a44][(r() * 4) | 0]);
      if (c < 2) { lotus(cx + range(-.8, .8), cz + range(-.8, .8), true); lotus(cx + range(-1.4, 1.4), cz + range(-1.4, 1.4), false); }
    }
  }
  const offLane = (x, z) => abs(x) > 2.5 && abs(z - CROSS_ROAD.z) > 2.6 && !inPond(x, z) && !Object.values(PAVILIONS).some((p) => abs(x - p.x) < 5.6 && abs(z - p.z) < 4.2);
  for (let i = 0, n = lowPower ? 420 : 600; i < n; i++) { const edge = r() < .45, x = edge ? (r() < .5 ? -1 : 1) * range(2.4, 4.4) : range(-24, 24), z = range(-58, 58); if (offLane(x, z) && !(abs(x) < 16 && z < -22 && z > -44)) tuft(x, z, range(.14, .42), 0, 4); }
  for (let i = 0, n = lowPower ? 500 : 800; i < n; i++) { // 翘起来的落叶
    const x = i % 3 ? (r() < .5 ? -1 : 1) * range(1.9, 9) : range(-22, 22), z = range(-40, 52); if (inPond(x, z)) continue;
    const a = range(0, TAU), l = range(.1, .22), y = range(.012, .05), hex = [0xc09a45, 0xa77c34, 0x8a6a30, 0xd3b866][(r() * 4) | 0], c = cos(a) * l, s = sin(a) * l;
    bits.tri([x - c, y, z - s], [x - s * .24, .01, z + c * .24], [x + c, y * range(.3, 1.6), z + s], hex);
  }
  const shootAt = []; for (const [x, z] of CLUMPS) shootAt.push([x, z, 1.9, 6]); for (const s of [-1, 1]) { for (const z of [12, 20]) shootAt.push([s * 5.9, z, .8, 4]); for (let z = -52; z < 52; z += 9) shootAt.push([s * 23, z, 1.4, 4]); }
  for (const [x, z, rad, n] of shootAt) for (let i = 0; i < n; i++) { const a = range(0, TAU), d = range(rad * .5, rad), px = x + cos(a) * d, pz = z + sin(a) * d, h = range(.22, .75), w = h * .13; for (let k = 0; k < 3; k++) bits.tube([px, h * k / 3, pz], [px, h * (k + 1.3) / 3.3, pz], w * (1 - k * .28), w * (.5 - k * .15), 6, [0x8a6a38, 0x9a8a44, 0x7c8a3c][k], range(.85, 1.1)); }
  for (const s of [-1, 1]) for (const z of [12, 20]) { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU, at = (q, d, y) => [s * 5.9 + cos(q) * d, y, z + sin(q) * d]; bed.tri([s * 5.9, .14, z], at(b, .8, .05), at(a, .8, .05), 0x4f4426); bed.quad(at(a, .8, .05), at(b, .8, .05), at(b, 1.2, -.32), at(a, 1.2, -.32), 0x463a22); stone(s * 5.9 + cos(a) * 1.05, -.18, z + sin(a) * 1.05, range(.16, .3)); tuft(s * 5.9 + cos(a) * .8, z + sin(a) * .8, range(.25, .55), 0, 4); } } // 池里靠路的几墩土，竹子长在上头：走不到
  add('banks', bank.build(), mat.rock);
  add('bed', bed.build(), plain('bed', { side: T.DoubleSide, emissive: 0x0c0a04 }), false);
  add('grass', reed.build(), plain('grass', { side: T.DoubleSide, emissive: 0x1c2408 }), false);
  add('litter', bits.build(), plain('litter', { side: T.DoubleSide }), false);
  await pause();

  // ---- 讲堂（西）、亭（东）：泥台、带皮的细木柱、厚草顶；佛像亭照原样 ----
  const wood = bin(), mud = bin(), gold = bin(), roofs = [], [px, pz] = POST;
  const post = (x, z, y0, y1, rad, hex = 0x7a6248) => { let p = [x, y0, z]; for (let k = 1; k <= 3; k++) { const q = [x + (k < 3 ? range(-.035, .035) : 0), y0 + (y1 - y0) * k / 3, z + (k < 3 ? range(-.035, .035) : 0)]; wood.tube(p, q, rad * (1.12 - .06 * k), rad * (1.06 - .06 * k), 9, hex, .9 + .2 * r()); p = q; } };
  const posts = (p, h, rad, hex) => { for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) post(p.x + i * px, p.z + j * pz, .3, h, rad, hex); for (const j of [-1, 1]) wood.tube([p.x - px - .45, h, p.z + j * pz], [p.x + px + .45, h, p.z + j * pz], .09, .09, 6, 0x66503a, 1, true); for (const i of [-1, 1]) wood.tube([p.x + i * px, h - .09, p.z - pz - .45], [p.x + i * px, h - .09, p.z + pz + .45], .08, .08, 6, 0x66503a, 1, true); };
  for (const k of ['W', 'E']) {
    const p = PAVILIONS[k], hall = k === 'W';
    mud.box(p.x, .09, p.z, 10.6, .18, 7.6, 0x9a7650); mud.box(p.x, .26, p.z, 10, .18, 7, 0xb8926a);
    posts(p, 3.25, .135);
    roofs.push(thatchRoof({ x: p.x, z: p.z, thick: .5, ...(hall ? { w: 12.2, d: 8.8, eave: 3.0, rise: 2.9, ridge: 6, seed: 5 } : { w: 10.8, d: 8, eave: 3.0, rise: 2.5, ridge: 2.6, seed: 9 }), seg: lowPower ? 40 : 60, rows: lowPower ? 7 : 10 }));
    for (const j of [-1, 1]) for (const i of [-1, 1]) wood.tube([p.x + i * px, 2.5, p.z + j * pz], [p.x + i * (px - .8), 3.2, p.z + j * pz], .06, .05, 5, 0x66503a);
    if (hall) { mud.box(p.x, .46, p.z - 1.9, 2.4, .22, 1.2, 0x8a6844); wood.box(p.x, .6, p.z - 1.9, 2, .08, .9, 0xc9a24a); for (let row = 0; row < 3; row++) for (const x of [-2.7, -.9, .9, 2.7]) wood.box(p.x + x, .37, p.z - .4 + row * 1.25, 1.1, .04, .8, 0xa8945a); for (let x = -3.5; x <= 3.5; x += .5) wood.tube([p.x + x, 2.3, p.z - pz], [p.x + x, 3.2, p.z - pz], .032, .032, 4, 0x66503a); }
  }
  { // 维护者指定的佛像亭和金佛：位置、样子和 temple.js、bamboo-grove.js 的一样，只换了光
    const p = PAVILIONS.N, w = px * 2 + 2, d = pz * 2 + 1.8;
    mud.box(p.x, .18, p.z, 10, .36, 7, 0xd2b98e);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) wood.tube([p.x + i * px, .3, p.z + j * pz], [p.x + i * px, 3.3, p.z + j * pz], .21, .18, 8, 0x6a4a2e);
    for (const j of [-1, 1]) wood.box(p.x, 3.3, p.z + j * pz, 2 * px + .9, .22, .24, 0x55402c); for (const i of [-1, 1]) wood.box(p.x + i * px, 3.24, p.z, .22, .2, 2 * pz + .9, 0x55402c);
    roofs.push(thatchRoof({ x: p.x, z: p.z, w: w * 1.03, d: d * 1.05, eave: 3.3, rise: 1.45, ridge: 3, thick: .3, seed: 17, seg: lowPower ? 36 : 52, rows: lowPower ? 5 : 7, fringes: [0, .5] }));
    const ring = (y, h, r0, r1, hex) => gold.tube([STATUE.x, y - h / 2, STATUE.z], [STATUE.x, y + h / 2, STATUE.z], r0, r1, 18, hex, 1, true);
    ring(.25, .5, 1.35, 1.25, 0x9a7f5a); ring(.73, .46, .96, .96, 0xc98a33);
    const lamp = new T.PointLight(0xffc878, 14, 11, 1.8); lamp.position.set(STATUE.x, 2.6, STATUE.z + 3); root.add(lamp); // 只补光
  }
  for (const s of [-1, 1]) post(s * 2.7, GATE_Z, 0, 6.6, .24);
  wood.tube([-3.7, 6.6, GATE_Z], [3.7, 6.6, GATE_Z], .17, .17, 8, 0x6a4a2e, 1, true);
  roofs.push(thatchRoof({ x: 0, z: GATE_Z, w: 8.4, d: 2.8, eave: 6.6, rise: 1, ridge: 6.2, thick: .3, seed: 11, seg: lowPower ? 36 : 48, rows: 5, fringes: [0, .45] }));
  { const s = WORLD.objects?.toNalanda ?? { x: 5, z: 41 }; mud.box(s.x, .12, s.z, 1, .25, .6, 0x8a8068); mud.box(s.x, 1, s.z, .8, 1.55, .22, 0xa49a82); mud.box(s.x, 1.86, s.z, .92, .18, .3, 0x8a8068); wood.tube([s.x, 1.95, s.z], [s.x, 2.18, s.z], .06, .16, 8, 0xe0d4b8, 1, true); } // 回那烂陀寺的石碑
  wood.box(0, .5, PONDS.W.z, 10, .12, 3.2, 0x7a5a3a); for (let x = -4.8; x <= 4.8; x += .6) wood.box(x, .6, PONDS.W.z, .5, .08, 3.4, 0x8a6a46);
  add('wood', wood.build(), mat.bark); add('mud', mud.build(), plain('mud', { map: mudMap })); add('statue', gold.build(), plain('gold', { roughness: .35, metalness: .55, emissive: 0x2a1602 }));
  for (const [name, key] of [['thatch', 'body'], ['thatch-fringe', 'fringe']]) add(name, mergeGeometries(roofs.map((x) => x[key])), thatched[key]);

  // ---- 蒲团（点得到、坐得下，同大殿那一套） ----
  const cushions = [], cushionKit = [];
  for (const region of cushionLayout(WORLD)) {
    const style = styleForRegion(region), geo = cushionGeometry(style, 0), map = cushionTexture(style, {}), m = new T.MeshLambertMaterial({ map }), mesh = new T.InstancedMesh(geo, m, region.points.length), at = new T.Matrix4();
    mesh.name = 'Meditation cushions ' + region.id; mesh.userData.cushions = region.points;
    region.points.forEach((p, i) => mesh.setMatrixAt(i, at.makeRotationY(p.yaw).setPosition(p.x, 0, p.z))); mesh.computeBoundingSphere(); mesh.receiveShadow = true; root.add(mesh); cushions.push(mesh); cushionKit.push(map);
  }
  await pause();

  // ---- 竹 ----
  const few = lowPower ? .62 : 1, n = (v) => Math.max(2, Math.round(v * few));
  const KINDS = {
    arch: [101, 102].map((s) => clump(s, { culms: n(17), segs: lowPower ? 7 : 8, sides: lowPower ? 3 : 5, cards: n(25), card: [1.05, 1.7], high: [11.5, 16], reach: [6, 11], lean: 0, root: .9, from: .46, curve: 1.55 })),
    near: [111, 112, 113].map((s) => clump(s, { culms: n(13), segs: lowPower ? 5 : 6, sides: 3, cards: n(14), card: [1.35, 2.15], high: [9, 15.5], reach: [1.2, 6], lean: null, root: 1.1, from: .22 })),
    wall: [121, 122].map((s) => clump(s, { culms: n(8), segs: 3, sides: 3, cards: n(13), card: [2.5, 3.8], high: [10, 17], reach: [1, 5.5], root: 1.6, width: [.09, .15], from: .06 })),
  };
  const all = Object.values(KINDS).flat(), rows = new Map(all.map((k) => [k, []]));
  const put = (kind, x, z, s, yaw = r() * TAU) => rows.get(KINDS[kind][(r() * KINDS[kind].length) | 0]).push([x, z, s, yaw]);
  const inward = (x) => (x > 0 ? PI : 0); // 拱：本地 +x 转到朝中轴
  const free = (x, z) => !(abs(z - CROSS_ROAD.z) < 4.2) && !(abs(x) < 3.5 && (z < -50 || (z > 36 && z < 49)));
  for (const [x, z, rad] of CLUMPS) { put('arch', x, z, abs(x) > 14 ? 1.08 : .95, inward(x) + range(-.25, .25)); if (rad > 1.45) put('near', x, z, .5); }
  for (const side of [-1, 1]) {
    for (const [z, s] of [[12, .84], [20, .92]]) put('arch', side * 5.9, z, s, inward(side) + range(-.3, .3));
    for (let z = -56; z <= 56; z += 7.6) { const zz = z + range(-1.4, 1.4); if (free(side * 23.6, zz)) put('arch', side * range(23.2, 24.6), zz, range(.85, 1.12), inward(side) + range(-.5, .5)); }
    for (let z = -59; z <= 58; z += lowPower ? 8.6 : 7.4) for (const [x, off] of [[27.5, 2.4], [32.5, 0]]) { const zz = z + off + range(-1.5, 1.5); if (free(side * x, zz)) put('near', side * (x + range(-1.3, 1.3)), zz, range(.8, 1.15)); }
    for (let z = -64; z <= 66; z += lowPower ? 9.5 : 7.4) for (const x of [39, 46, 54]) { const zz = z + range(-2.4, 2.4); if (abs(zz - CROSS_ROAD.z) > 3.2 || x > 50) put('wall', side * (x + range(-2.4, 2.4)), zz, range(.9, 1.35)); }
  }
  for (let x = -20; x <= 20; x += 5) if (abs(x) > 4) { put('near', x + range(-1.2, 1.2), -57 + range(-1.5, 1), range(.8, 1.1)); put('near', x + range(-1.2, 1.2), 55.5 + range(-1, 1.5), range(.7, 1)); }
  for (let x = -38; x <= 38; x += lowPower ? 7 : 5) for (const z of [-66, -74]) if (abs(x) > 3 || z < -70) put('wall', x + range(-2, 2), z + range(-2, 2), range(.95, 1.4));
  for (let x = -38; x <= 38; x += lowPower ? 8 : 6) if (abs(x) > 6) put('wall', x + range(-2, 2), 66 + range(-2, 3), range(.9, 1.3));
  for (const x of [-4.4, 4.6]) { put('near', x, -60, range(.8, .95)); put('wall', x * 1.7, -68, 1.1); }
  const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  all.forEach((kind, i) => {
    const list = rows.get(kind);
    for (const part of [1, -1]) { // 南北两半各一批：看不到的那一半不用画
      const half = list.filter((a) => (a[1] >= -4 ? 1 : -1) === part); if (!half.length) continue;
      for (const [name, g, m] of [['culms', kind.wood, green.culm], ['leaves', kind.green, green.leaf]]) {
        const o = new T.InstancedMesh(g, m, half.length); o.name = `${name}-${i}`;
        half.forEach(([x, z, s, yaw], k) => o.setMatrixAt(k, m4.compose(new T.Vector3(x, rise(x, z), z), q.setFromAxisAngle(up, yaw), new T.Vector3(s, s, s))));
        o.castShadow = true; o.receiveShadow = false; o.computeBoundingSphere(); root.add(o);
      }
    }
  });
  await pause();

  // ---- 远处合上的一层绿（最外面，低处不透天） ----
  {
    const g = [], u = [], c = [], col = new T.Color();
    const wall = (ax, az, bx, bz) => {
      const len = hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
      for (let t = 0; t < len; t += 3.9) for (const [y, h, k] of [[-1, 9, .42], [5, 8, .62], [9.5, 7.5, .85]]) {
        const w = range(4.5, 7), x = ax + dx * t + range(-1.5, 1.5), z = az + dz * t + range(-1.5, 1.5), y0 = y + range(-1.5, 1.5) + rise(x, z) * .5, cell = (r() * 4) | 0, u0 = (cell & 1) * .5, v0 = (cell >> 1) * .5;
        col.set([0x35601f, 0x47742a, 0x274a1c][(r() * 3) | 0]).multiplyScalar(k * range(.9, 1.15));
        for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { g.push(x + dx * (i - .5) * w, y0 + j * h, z + dz * (i - .5) * w); u.push(u0 + i * .5, v0 + j * .5); c.push(col.r, col.g, col.b); }
      }
    };
    for (const s of [-1, 1]) { wall(s * 60, -84, s * 60, 80); wall(s * 66, -84, s * 66, 80); } wall(-66, -80, 66, -80); wall(-66, 76, 66, 76);
    const geo = new T.BufferGeometry(), f = (x, k) => new T.Float32BufferAttribute(x, k); geo.setAttribute('position', f(g, 3)); geo.setAttribute('uv', f(u, 2)); geo.setAttribute('color', f(c, 3)); geo.computeVertexNormals();
    add('grove-wall', geo, new T.MeshBasicMaterial({ map: leafMap, vertexColors: true, side: T.DoubleSide, alphaTest: .3 }), false);
  }

  // ---- 远山（王舍城在群山当中） ----
  const hills = bin();
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * TAU + range(-.1, .1), R = range(165, 215), h = range(16, 38), w = range(34, 60), o = [R * cos(a), -2, R * sin(a)], m = 9;
    const ring = (t, k) => [o[0] + w * (1 - t) * cos(k * TAU / m) * (1 + .2 * sin(k * 7 + i)), h * sin(t * PI / 2) - 2, o[2] + w * (1 - t) * sin(k * TAU / m) * (1 + .2 * cos(k * 5 + i))];
    for (let t = 0; t < 3; t++) for (let k = 0; k < m; k++) hills.quad(ring(t / 3, k), ring(t / 3, k + 1), ring((t + 1) / 3, k + 1), ring((t + 1) / 3, k), t ? 0x66703f : 0x55682f, .9 + .2 * ((k + t) % 2));
  }
  add('hills', hills.build(), plain('hills'), false);

  // ---- 很淡的漏光 ----
  const sheets = []; for (const [x, z, k] of [[-9, 33, .035], [8, 22, .03], [-7, -4, .03], [-18, -30, .035], [17, -36, .03]]) sheets.push([[x + 6, 12, z + 2], [0, .2, 7], 17, k]);
  root.add(shafts(U, sheets));
  scene.add(root);

  // 大殿那尊金佛坐像（同一个档、同一套贴图和反射）：下载到了再摆上
  let statue = null, gone = false;
  if (renderer) loadPlazaBuddha().then((asset) => {
    if (gone) return asset.dispose();
    asset.prepareReflection(renderer); statue = asset; const { mesh } = asset, box = (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox), k = (TOP - SEAT) / (box.max.y - box.min.y);
    mesh.scale.setScalar(k); mesh.position.set(STATUE.x, SEAT - box.min.y * k, STATUE.z); mesh.material.envMapIntensity = 1.1; root.add(mesh); renderer.shadowMap.needsUpdate = true; shot = min(shot, 1);
  }).catch((e) => console.warn('[bamboo] 佛像', e));
  let born = 0, shot = 0;
  return {
    root, sun, far: 420, first: /land|water|sky/, birds: .8,
    cushions: { meshes: cushions },
    seatYaw: (c) => cushionAt(WORLD, c.x, c.z)?.yaw,
    update(tms) {
      U.tick.value = tms * .001 % 3600; wet.tick(U.tick.value);
      born ||= tms; // 东西分批出来：齐了再补画一次影子、拍一次倒影
      if (shot < 2 && tms - born >= shot * 2500) { shot++; if (kept) renderer.shadowMap.needsUpdate = true; wet.capture(); }
    },
    dispose() {
      gone = true; if (statue) { root.remove(statue.mesh); statue.dispose(); } root.removeFromParent(); wet.dispose(); root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) m?.dispose(); }); for (const t of [...Object.values(tex), ...made, ...cushionKit]) t.dispose(); sun.shadow.dispose(); Object.assign(scene, old);
      if (kept) { renderer.shadowMap.enabled = kept.on; renderer.shadowMap.autoUpdate = kept.auto; renderer.shadowMap.type = kept.type; renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure; renderer.shadowMap.needsUpdate = true; }
    },
  };
}
