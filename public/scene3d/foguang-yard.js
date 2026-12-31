// 静山寺 · 佛光寺：东大殿以外的东西——山门、文殊殿（金）、窑室、陡阶、高台、两座石经幢、祖师塔、墙、松林、山。
// 尺寸和依据见 docs/sutra/places/foguang.md；没有查到数字的都是「设计」。坐标是世界坐标。
import * as T from '../vendor/three.module.min.js';
import { LOWER, STEP1, MID, KILN, STAIR, TOP, TERRACE, HALL, FLOOR, GATE, PILLAR857, PILLAR877, PAGODA, BASES, WENSHU, PINES } from '../shared/foguang.js';
import { Batch, flat, bx, stack, round, slab, sheet, sweep, rect, ngon, place, tileRow, shadeIn, fbm, noise, smooth, reseed, rnd, span } from './foguang-kit.js';

const PI = Math.PI, STONE = 0x93908a, DARK = 0x7d7a73, BRICK = 0x85827b, RED = 0x86513c, WOOD = 0x6f5a48, TILE = 0x696c68, CLAY = 0x8f7f66, LIME = 0xb7a88e;

// ---- 山：东、南、北三面高，西面开阔；寺在山腰上 ----
export function land(x, z) {
  const a = Math.abs(z), n = fbm(x * .035 + 40, z * .035 + 17), m = noise(x * .16, z * .16);
  const slope = x < 14 ? 0 : x < 19.4 ? 5.2 * smooth(14, 19.4, x) : 6.5 + (x - 19.4) * .19; // 庭院两旁的坡
  const east = x > 64.5 ? 21.5 + (x - 64.5) * (.42 + .3 * n) : 0, side = Math.max(0, a - 38) * (.34 + .42 * n) * smooth(-120, 10, x), west = -Math.max(0, -58 - x) * .16;
  const behind = smooth(30, 64, x) * smooth(30, 46, a) * 11;
  return Math.max(east, slope + behind) + Math.min(side, 62) + west + (a > 36 || x > 63 || x < -62 ? (n - .5) * 7 * smooth(34, 60, Math.max(a, -x - 20, x - 20)) + m * .5 : 0);
}
const flatTo = (x, z) => { // 庭院、高台的下面：地形让开
  const a = Math.abs(z); if (x > TERRACE.x0 + .3 && x < 64.5 && z > TERRACE.z0 + .3 && z < TERRACE.z1 - .3) return TOP - 3;
  if (x > 14 && x < 19.45 && a < KILN.half - .1) return 0; if (x >= 19.4 && x <= 30.3 && a < 2.05) return KILN.y - 1.2; if (x < 14 && x > -58 && a < 35.5) return x > -11 ? .9 : -.4; return null;
};
export function terrain(lowPower) {
  const axis = (from, to, step, keys) => { const out = new Set(keys); for (let v = from; v <= to; v += step * (.55 + Math.max(0, Math.min(9, Math.max(-62 - v, v - 64) / 22, 9)))) out.add(+v.toFixed(2)); return [...out].sort((a, b) => a - b); };
  const k = lowPower ? 6.2 : 3.6, xs = axis(-300, 215, k, [-58, -57.8, -11, 13.9, 14, 19.4, 19.46, 30.3, 30.4, 64.4, 64.6]), zs = axis(-215, 215, k, [-35.6, -35.4, 35.4, 35.6, -2.1, 2.1, -2, 2, -13.8, 13.8, -14, 14, TERRACE.z0 + .2, TERRACE.z0 + .4, TERRACE.z1 - .4, TERRACE.z1 - .2]);
  const g = sheet((u, v) => { const x = xs[Math.round(u * (xs.length - 1))], z = zs[Math.round(v * (zs.length - 1))]; return [x, flatTo(x, z) ?? land(x, z), z]; }, xs.length - 1, zs.length - 1);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, c = new Float32Array(p.count * 3), col = new T.Color(), b = new T.Color(); // 秋天：黄草、裸土、林下的深绿，陡的地方露岩
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = fbm(x * .06 + 9, z * .06); uv.setXY(i, x, z); col.setHex(0x75684a).lerp(b.setHex(0x4c5636), smooth(.38, .62, q)).lerp(b.setHex(0x746b58), smooth(.80, .5, n.getY(i)) * .9); if (flatTo(x, z) !== null) col.setHex(CLAY); c.set([col.r, col.g, col.b], i * 3); }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
}
export function cliff() { // 殿后凿出来的山岩，高与檐齐
  const b = new Batch(), x0 = 60.9; b.put(sheet((u, v) => { const z = -52 + u * 108, k = v * 11.5, far = Math.max(0, Math.abs(z - 2) - 30) * 8, r = fbm(z * .21 + 3, k * .33) * 2.6 + noise(z * .9, k * .8) * .5; return [x0 + r * (.25 + v * .75) + v * v * 2.2 + far * .02, TOP - .3 - Math.min(5, far * .05) + k * (.86 + .28 * noise(z * .13, 4)), z]; }, 110, 11, [108, 11.5], [-1, .2, 0]), 0x6d685f, null, { shade: null, wobble: 0 }); return b.build();
}

// ---- 地面 ----
export function grounds() {
  const b = new Batch(), q = (x0, x1, z0, z1, y, c) => b.put(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), c, null, { wobble: 0 });
  q(-58, STEP1.x0 + 1.2, -35.5, 35.5, 0, CLAY); q(STEP1.x1 - .02, 14, -35.5, 35.5, MID.y, CLAY); q(TERRACE.x0, 65, TERRACE.z0, TERRACE.z1, TOP, 0x928876); return b.build();
}
export function paths() { // 中轴的石板路、门洞的地
  const b = new Batch(), row = (x0, x1, half, y) => { for (let x = x0; x < x1 - .1;) { const w = Math.min(x1 - x, span(.7, 1.15)); for (let z = -half; z < half - .1;) { const d = Math.min(half - z, span(.7, 1.3)); b.put(bx(w - .025, .1, d - .025, 0), STONE, place(x + w / 2, y - .03 + span(-.006, .006), z + d / 2), { wobble: .13 }); z += d; } x += w; } };
  reseed(77); row(GATE.x - 3, STEP1.x0, 1.7, 0); row(STEP1.x1, KILN.stepX - .02, 1.6, MID.y); row(KILN.x0 - .06, KILN.x1, 1.58, KILN.y); row(TERRACE.x0 - .3, HALL.x - HALL.hx - HALL.out - 1.45, 1.9, TOP); return b.build();
}

// ---- 陡阶、台、墙 ----
export function steps() {
  const b = new Batch(); reseed(37); const flight = (x0, y0, n, r, t, half, cut) => { for (let i = 0; i < n; i++) for (let k = 0; k < cut; k++) { const w = 2 * half / cut; b.put(bx(t + .08, r + .03, w - .012, .022), STONE, place(x0 + t * (i + .5) + span(-.008, .008), y0 + r * i - .015 + span(-.006, .006), -half + w * (k + .5), 0, 0, span(-.006, .006)), { wobble: .12 }); } };
  flight(STEP1.x0, 0, STEP1.n, MID.y / STEP1.n, (STEP1.x1 - STEP1.x0) / STEP1.n, STEP1.half, 5); flight(KILN.stepX, MID.y, KILN.steps, KILN.step, (KILN.x0 - KILN.stepX) / KILN.steps, STAIR.half, 3); flight(STAIR.x0, KILN.y, STAIR.n, STAIR.rise, STAIR.tread, STAIR.half, 3);
  // 陡阶两旁的石墙：下半挡着山坡，上半是矮墙；压一道石
  const top = [[19, 7.0], [22.6, 7.0], [30, TOP + .82]], z = STAIR.half + .28; for (const s of [-1, 1]) { b.put(slab([[19, 2], [30, 6], ...top.slice().reverse()], .5, .03), DARK, place(0, 0, s * z)); b.put(sweep(top.map(([x, y]) => [x, y + .06, s * z]), rect(.62, .15)), STONE); }
  for (const s of [-1, 1]) b.put(slab([[STEP1.x0 - .3, 0], [STEP1.x1 + .1, 0], [STEP1.x1 + .1, MID.y + .35], [STEP1.x1 - .3, MID.y + .35], [STEP1.x0 - .3, .4]], .36, .02), STONE, place(0, 0, s * (STEP1.half + .2)));
  return b.build();
}
export function walls() { // 高台的石墙：依山筑起，自下而上略收；院墙
  const b = new Batch(), y0 = 4, h = TOP - y0, face = (x0, z0, x1, z1, nx, nz) => { const l = Math.hypot(x1 - x0, z1 - z0); b.put(sheet((u, v) => [x0 + (x1 - x0) * u + nx * (1 - v) * .9, y0 + h * v, z0 + (z1 - z0) * u + nz * (1 - v) * .9], Math.ceil(l / 3), 4, [l, h], [nx, 0, nz]), 0x76726a, null, { keepUv: true, wobble: 0 }); };
  const { x0, z0, z1 } = TERRACE, c = STAIR.half + .5; face(x0, z0, x0, -c, -1, 0); face(x0, c, x0, z1, -1, 0); face(x0, z0, 64, z0, 0, -1); face(x0, z1, 64, z1, 0, 1); return b.build();
}
export function bricks() { // 砖：窑室七券、花墙、台沿矮墙、院墙
  const b = new Batch(), { x0, x1, half, arches, y } = KILN, step = 2 * half / arches, H = 3.98, D = x1 - x0; reseed(7);
  const arch = (z, r, spring) => { const p = new T.Path(); p.moveTo(z - r, .0); p.lineTo(z + r, .0); p.lineTo(z + r, spring); p.absarc(z, spring, r, 0, PI, false); p.lineTo(z - r, 0); return p; };
  const wall = (x, w, open) => b.put(slab([[-half, -.02], [half, -.02], [half, H], [-half, H]], w, 0, open), BRICK, place(x, y, 0, PI / 2), { wobble: 0 }), holes = (r, all) => Array.from({ length: arches }, (_, i) => (i - 3) * step).filter((z) => all || !z).map((z) => arch(z, z ? 1.2 : r, z ? 1.5 : 2));
  // 圆券要从地面起，外框比洞低一点点
  wall(x0 + .3, .6, holes(1.6, true)); wall(x1 - .25, .5, holes(1.6, false)); b.put(bx(D, .3, 2 * half, 0), BRICK, place((x0 + x1) / 2, y + H - .15, 0)); for (const s of [-1, 1]) b.put(bx(D, H, .5, 0), BRICK, place((x0 + x1) / 2, y + H / 2, s * (half - .25)));
  b.put(sheet((u, v) => { const l = [[1.6, 0], [1.6, 2], ...Array.from({ length: 11 }, (_, i) => [1.6 * Math.cos((i + 1) / 12 * PI), 2 + 1.6 * Math.sin((i + 1) / 12 * PI)]), [-1.6, 2], [-1.6, 0]], p = l[Math.round(u * 14)]; return [x0 + D * v, y + p[1], p[0]]; }, 14, 4, [9, D], [0, -1, 0]), BRICK, null, { keepUv: true, wobble: 0 }); // 门洞的券
  for (let i = 0; i < 3; i++) b.put(bx(.7 - .16 * i, .12, 2 * half + .2 - .1 * i, .01), 0x7f796d, place(x0 + .16, y + H + .05 - .13 * i, 0)); // 檐头三皮砖
  for (const s of [-1, 1]) { b.put(bx(1.62, 1.42, half - STAIR.half, .02), BRICK, place((KILN.stepX + x0) / 2, y - .73, s * (half + STAIR.half) / 2)); b.put(bx(1.7, .1, half - STAIR.half + .04, .02), STONE, place((KILN.stepX + x0) / 2 - .03, y - .03, s * (half + STAIR.half) / 2)); }
  const low = (x, z, len, ry, yy, h, w = .4) => { b.put(bx(w, h, len, .02), BRICK, place(x, yy + h / 2, z, ry)); b.put(bx(w + .14, .1, len + .06, .025), 0x7b766c, place(x, yy + h + .04, z, ry)); };
  const { half: g } = STEP1; for (const s of [-1, 1]) { low(STEP1.x0 + 1.2, s * (g + .4 + 35.4) / 2, 35 - g, 0, -.05, 2.15); for (let i = 0; i < 16; i++) b.put(bx(.44, .3, .3, .02), 0x6d685e, place(STEP1.x0 + 1.2, 1.85, s * (g + 1.3 + i * .78), 0, PI / 4)); } // 两院之间的花墙
  const c = STAIR.half + .1; low(TERRACE.x0 + .3, (TERRACE.z1 + c) / 2, TERRACE.z1 - c, 0, TOP, .82, .5); low(TERRACE.x0 + .3, (TERRACE.z0 - c) / 2, -TERRACE.z0 - c, 0, TOP, .82, .5); for (const z of [TERRACE.z0 + .25, TERRACE.z1 - .25]) low(46, z + Math.sign(z) * .1, 32, PI / 2, TOP - .008 /* 墙角的压顶不叠面 */, .82, .5);
  for (const s of [-1, 1]) low(-22, s * 35.4, 72, PI / 2, -.3, 3.1, .5); for (const s of [-1, 1]) low(-55.4, s * (35.4 + GATE.hd) / 2, 35.4 - GATE.hd, 0, -.3, 3.1, .5);
  return b.build();
}
export const kilnBacks = () => { const b = new Batch(), step = 2 * KILN.half / KILN.arches; for (let i = 0; i < KILN.arches; i++) if (i !== 3) { const z = (i - 3) * step; b.put(bx(.06, 3, 2.6, 0), 0x40352b, place(KILN.x0 + .55, KILN.y + 1.4, z)); b.put(bx(.1, 2.3, 1.1, .02), 0x6a4a38, place(KILN.x0 + .5, KILN.y + 1.15, z)); for (let k = -4; k <= 4; k++) b.put(bx(.05, .9, .05, 0), 0x77604a, place(KILN.x0 + .48, KILN.y + 2.1, z + k * .26)); b.put(bx(.06, .06, 2.3, 0), 0x77604a, place(KILN.x0 + .47, KILN.y + 1.62, z)); } return b.build(); };

// ---- 两坡顶的屋子：文殊殿（悬山，金代）、山门（硬山，近世）、第二进院的偏殿（清式）。正面朝 +z，原点在台基顶面 ----
function gabled(wood, tiles, wall, { w, d, col, bays, reach, over, pitch, sets = 0, open = false, lowPower, wallC = 0x857c70, plain = false }) {
  const eave = col + (sets ? 1.5 : .42), run = d / 2 + reach, ridge = eave + d * pitch + reach * .3, Y = (z) => { const t = 1 - Math.abs(z) / run; return eave - .1 + (ridge - eave) * (t * .72 + t * t * .28); };
  const c = WOOD, xs = Array.from({ length: bays + 1 }, (_, i) => -w / 2 + w * i / bays), R = sets ? .26 : .16, put = (g, k, ...m) => wood.put(g, k, place(...m));
  for (const x of xs) { put(round([[R, 0], [R, col - .2], [R * .8, col]], 12), c, x, 0, d / 2); put(stack([[-.06, R * 1.7], [.06, R * 1.5]]), STONE, x, 0, d / 2); }
  for (const s of [-1, 1]) { put(bx(w, .38, .2), c, 0, col - .2, s * d / 2); put(bx(w + .3, .13, .36), c, 0, col + .05, s * d / 2); put(bx(w + 2 * over, .26, .26), c, 0, eave - .22, s * (d / 2 + (sets ? .8 : .1))); put(bx(w + .2, .24, .176), c, 0, eave - .5, s * d / 2) /* 和下面那根叠着，薄 2 厘米多一点才不闪 */; }
  put(bx(w, eave - col, .12, 0), 0xa58b70, 0, (eave + col) / 2, d / 2 - .1); if (open) for (const s of [-1, 1]) wall.put(bx((w - 4.2) / 2, eave, .5), wallC, place(s * (w + 4.2) / 4, eave / 2, -d / 2)); else wall.put(bx(w, eave, .5), wallC, place(0, eave / 2, -d / 2));
  for (const s of [-1, 1]) { const gable = [[-d / 2 - .2, 0], [d / 2 + (open ? .3 : -.3), 0]], n = 8; for (let i = n; i >= -n; i--) { const z = i / n * d / 2; gable.push([z, Y(z) - .14]); } wall.put(slab(gable, .5, .01), wallC, place(s * (w / 2 - .05), 0, 0, -PI / 2)); if (over > .3) put(slab([...Array.from({ length: 9 }, (_, i) => { const z = (i / 4 - 1) * run * .99; return [z, Y(z) - .5]; }), ...Array.from({ length: 9 }, (_, i) => { const z = (1 - i / 4) * run * .99; return [z, Y(z) + .02]; })], .09, .01), c, s * (w / 2 + over - .02), 0, 0, -PI / 2); }
  xs.slice(0, bays).forEach((x0, i) => { // 格子门窗：中间几间是门
    const x = x0 + w / bays / 2, l = w / bays - 2 * R, mid = Math.abs(i - (bays - 1) / 2), door = mid < (bays > 5 ? 1.2 : .6) || i === 0 && bays > 5 && false; if (open && !mid) return;
    const z = d / 2 - .08, h = col - .42, sill = door ? .12 : 1.05; if (!door) put(bx(l, sill, .3, .02), BRICK, x, sill / 2, z); put(bx(l, h - sill, .05, 0), door ? 0x64422f : 0x2d241c, x, (h + sill) / 2, z - .04); const n = door ? 4 : 13;
    for (let k = 0; k <= n; k++) put(bx(door ? .1 : .06, h - sill, .09, 0), c, x - l / 2 + l * k / n, (h + sill) / 2, z); for (const y of door ? [sill + .06, 1.1, h - .06] : [sill + .06, h - .06]) put(bx(l, .12, .11, 0), c, x, y, z);
    if (door && !plain) for (let k = 0; k < 4; k++) for (let r = 0; r < 4; r++) put(bx(.03, h - 1.2, .06, 0), c, x - l / 2 + l * (k + (r + .5) / 4) / 4, (h + 1.1) / 2, z);
  });
  if (sets) for (let i = 0; i <= bays * 2; i++) { const x = -w / 2 + w * i / bays / 2, y = col + .11; put(stack([[0, .15], [.12, .21], [.26, .21]]), c, x, y, d / 2); // 五铺作的样子
    for (const [k, o] of [[0, .42], [1, .8]]) { put(bx(.15, .2, o + .5, .02), c, x, y + .3 + k * .28, d / 2 + o / 2 - .1, 0, .05); put(bx(.95 + .3 * k, .19, .15, .03), c, x, y + .3 + k * .28, d / 2); put(bx(.95, .18, .14, .03), c, x, y + .58 + k * .24, d / 2 + o); for (const q of [-.4, 0, .4]) put(stack([[0, .07], [.09, .11], [.15, .11]]), c, x + q, y + .67 + k * .24, d / 2 + o); }
    if (i % 2 && Math.abs(i - bays) < 4) for (const q of [-1, 1]) put(bx(.13, .19, 1.3, .02), c, x + q * .4, y + .44, d / 2 + .36, q * PI / 4); } // 金代的 45 度斜栱
  const L = w / 2 + over, gap = .42; for (const s of [-1, 1]) {
    const n = lowPower ? 4 : 6; tiles.put(sheet((u, v) => { const z = s * run * (1 - v); return [(u - .5) * 2 * L, Y(z), z]; }, 6, 6, [2 * L, run]), 0x4b4d4a, null, { keepUv: true, wobble: 0 }); wood.put(sheet((u, v) => { const z = s * run * (1 - v); return [(u - .5) * 2 * L, Y(z) - .1, z]; }, 6, 6, [2 * L, run], [0, -1, 0]), 0x8b6d55, null, { wobble: 0 });
    for (let i = 0; i <= Math.floor(2 * L / gap); i++) worldRow(tiles, Array.from({ length: n + 1 }, (_, k) => { const z = s * run * (1 - k / n); return [-L + .1 + i * gap, Y(z) + .03, z]; }), lowPower);
    tiles.put(bx(2 * L, .14, .05, 0), 0x74766f, place(0, Y(run) - .02, s * (run + .01))); if (s > 0 || !plain) for (let i = 0; i <= Math.floor(2 * L / .34); i++) wood.put(bx(.1, .1, reach + .3, 0), c, place(-L + .1 + i * .34, eave - .18 + (sets ? .1 : 0), s * (d / 2 + reach / 2), 0, s * .32)); }
  tiles.put(bx(2 * L, .5, .3, .06), 0x5f625d, place(0, ridge + .1, 0)); for (const s of [-1, 1]) tiles.put(slab([[-.5, 0], [.5, 0], [.55, .35], [.3, .55], [.25, .95], [.5, 1.2], [.1, 1.35], [-.35, 1.1], [-.5, .6]], .33, .04), 0x5a5d57, place(s * (L - .4), ridge - .05, 0, s > 0 ? PI : 0));
}
function worldRow(b, pts, lowPower) { // tileRow 用的是世界坐标：照当前的坐标系换过去
  const m = b.stack[b.stack.length - 1], v = new T.Vector3(), q = new T.Vector3(1, 0, 0).transformDirection(m); tileRow(b, pts.map((p) => v.set(...p).applyMatrix4(m).toArray()), q.toArray(), .125, TILE, lowPower ? 2 : 4);
}
export function* houses(lowPower) {
  const wood = new Batch(), tiles = new Batch(), stone = new Batch(), wall = new Batch(), at = (m, f) => wood.within(m, () => tiles.within(m, () => stone.within(m, () => wall.within(m, f)))); reseed(1137);
  const W = WENSHU; at(place(W.x, W.base, W.z), () => { // 文殊殿：七间、悬山
    gabled(wood, tiles, wall, { w: 2 * (W.hw - W.out), d: 2 * (W.hd - W.out), col: 4.3, bays: 7, reach: 2.4, over: 1.5, pitch: .26, sets: 1, lowPower });
    stone.put(bx(2 * W.hw, W.base, 2 * W.hd, .03), DARK, place(0, -W.base / 2 - .01, 0)); stone.put(bx(2 * W.hw + .1, .14, .5, .02), STONE, place(0, -.06, W.hd - .2)); for (let i = 0; i < 5; i++) stone.put(bx(5, W.base / 5, .5, .02), STONE, place(0, -W.base / 5 * (i + .5) - .01, W.hd + .16 + i * .33));
  });
  yield; at(place(GATE.x, .12, 0, PI / 2), () => { gabled(wood, tiles, wall, { w: 2 * GATE.hd, d: 2 * GATE.hw - 1, col: 3.5, bays: 5, reach: 1, over: .15, pitch: .3, open: true, lowPower, plain: true }); }); // 山门：朝外的一面在 -x；这里做朝里的一面
  for (const s of [-1, 1]) yield at(place(2, MID.y + .3, s * 19.5, s > 0 ? PI : 0), () => { gabled(wood, tiles, wall, { w: 13, d: 7, col: 3.4, bays: 3, reach: 1.1, over: .2, pitch: .3, lowPower, plain: true }); stone.put(bx(14, .5, 8.6, .03), DARK, place(0, -.26, 0)); });
  yield; const out = {}; for (const [k, b] of Object.entries({ wood, tiles, stone, wall })) { out[k] = b.build(); yield; } return out;
}

// ---- 石经幢、祖师塔、旧柱础 ----
const petals = (r0, y0, r1, y1, n, bulge, seg = 6) => sheet((u, v) => { const a = u * PI * 2, k = Math.abs(Math.sin(a * n / 2)) ** .6, r = r0 + (r1 - r0) * v + bulge * k * Math.sin(v * PI * .9 + .2); return [Math.cos(a) * r, y0 + (y1 - y0) * v - .05 * (1 - k) * (y1 > y0 ? v : 1 - v), Math.sin(a) * r]; }, n * seg, 5, [r0 * 6, 1], [0, 0, 0]);
function ring(b, r0, y0, r1, y1, n, bulge, c) { const g = petals(r0, y0, r1, y1, n, bulge); const p = g.attributes.position, m = g.attributes.normal; let k = 0; for (let i = 0; i < p.count; i++) k += p.getX(i) * m.getX(i) + p.getZ(i) * m.getZ(i); if (k < 0) { for (let i = 0; i < g.index.count; i += 3) { const q = g.index.getX(i); g.index.setX(i, g.index.getX(i + 1)); g.index.setX(i + 1, q); } for (let i = 0; i < m.array.length; i++) m.array[i] *= -1; } b.put(g, c); }
export function* pillars() {
  const all = new Batch(), S = 0xa39d91; let b = new Batch(); reseed(877);
  b.within(place(PILLAR857.x, TOP, 0), () => { // 大中十一年幢，高 3.24 米：方土衬石、八角座、狮子、仰覆莲、幢身、宝盖、矮柱、莲瓣和宝珠
    b.put(bx(1.42, .1, 1.42, .02), S, place(0, -.03, 0)); b.put(stack([[.02, .62], [.14, .62], [.2, .52], [.44, .47], [.5, .58], [.6, .58]], 8), S);
    ring(b, .56, .6, .4, .74, 8, .06, S); b.put(round([[.36, .72], [.3, .78], [.3, 1.02], [.36, 1.06]], 16), S); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; b.within(place(Math.cos(a) * .33, .74, Math.sin(a) * .33, -a), () => { b.put(round([[.001, 0], [.09, .04], [.075, .16], [.001, .2]], 8), S); b.put(round([[.001, .14], [.075, .19], [.07, .27], [.001, .31]], 8), S, place(.05, 0, 0)); for (const s of [-1, 1]) b.put(bx(.05, .15, .045, .01), S, place(.11, .08, s * .045)); }); }
    for (let k = 0; k < 3; k++) ring(b, .3 + k * .05, 1.02 + k * .07, .43 + k * .035, 1.18 + k * .075, 12, .035, S); b.put(round([[.46, 1.3], [.46, 1.345], [.001, 1.35]], 20), S);
    b.put(stack([[1.34, .29], [2.46, .28]], 8), 0xb0a899); b.put(stack([[2.44, .3], [2.5, .47], [2.68, .45], [2.72, .36]], 8), S); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * PI * 2; b.put(round([[.001, -.07], [.05, 0], [.001, .07]], 8), S, place(Math.cos(a) * .48, 2.56, Math.sin(a) * .48)); }
    b.put(stack([[2.72, .22], [2.94, .21]], 8), S); ring(b, .2, 2.93, .3, 3.04, 8, .03, S); b.put(round([[.12, 3.02], [.13, 3.08], [.1, 3.17], [.001, 3.24]], 12), S);
  });
  yield; all.join(shadeIn(b.build(), .05, .6)); yield; b = new Batch();
  b.within(place(PILLAR877.x, 0, PILLAR877.z), () => { // 乾符四年幢，高 4.90 米：八角须弥座、伎乐八龛、幢身、宝盖、攒尖屋盖、山花蕉叶、覆钵宝珠
    b.put(bx(1.9, .12, 1.9, .02), S, place(0, -.02, 0)); b.put(stack([[.04, .82], [.2, .82], [.24, .76]], 8), S); ring(b, .76, .24, .56, .42, 16, .06, S); b.put(stack([[.4, .52], [.86, .52]], 8), S); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * PI * 2; b.put(slab([[-.15, 0], [.15, 0], [.15, .22], [0, .32], [-.15, .22]], .03, .006), 0x6f695e, place(Math.cos(a) * .53, .47, Math.sin(a) * .53, PI / 2 - a)); b.put(round([[.001, 0], [.07, .06], [.045, .16], [.04, .23], [.001, .26]], 8), S, place(Math.cos(a) * .54, .48, Math.sin(a) * .54)); }
    b.put(stack([[.86, .56], [.92, .66], [1.0, .66]], 8), S); for (let k = 0; k < 2; k++) ring(b, .52 + k * .06, 1.0 + k * .12, .7 + k * .05, 1.2 + k * .13, 12, .05, S); b.put(round([[.74, 1.33], [.74, 1.4], [.001, 1.41]], 24), S); b.put(stack([[1.4, .41], [2.98, .39]], 8), 0xb0a899);
    b.put(stack([[2.96, .4], [3.02, .62], [3.3, .6], [3.36, .42]], 8), S); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + PI / 8; b.put(round([[.001, -.12], [.085, -.03], [.08, .07], [.001, .13]], 8), S, place(Math.cos(a) * .66, 3.18, Math.sin(a) * .66)); }
    b.put(stack([[3.34, .3], [3.66, .29]], 8), S); b.put(stack([[3.62, .34], [3.7, .7], [3.78, .68], [3.9, .42], [4.06, .22]], 8), S); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; b.put(slab([[-.1, 0], [.1, 0], [.12, .16], [0, .3], [-.12, .16]], .05, .01), S, place(Math.cos(a) * .24, 4.06, Math.sin(a) * .24, PI / 2 - a, -.25)); }
    b.put(round([[.2, 4.06], [.21, 4.22], [.12, 4.36], [.001, 4.4]], 16), S); ring(b, .1, 4.36, .24, 4.5, 8, .03, S); b.put(round([[.1, 4.46], [.16, 4.6], [.13, 4.74], [.001, 4.9]], 14), S);
  });
  yield; all.join(shadeIn(b.build(), .06, .6)); yield; b = new Batch(); BASES.forEach((p, i) => b.within(place(p.x, MID.y, p.z, i), () => { b.put(bx(1.16, .36, 1.16, .04), DARK, place(0, .12, 0)); b.put(round([[.54, .28], [.5, .38], [.4, .44], [.001, .45]], 24), S); }));
  return all.join(b.build()).build();
}
export function pagoda() { // 祖师塔：砖砌，六角两层，刷白
  const b = new Batch(), C = 0xb3ab9d; b.within(place(PAGODA.x, TOP, PAGODA.z, PI / 6), () => {
    const lap = (y, r, n, out) => { for (let i = 0; i < n; i++) b.put(stack([[y + i * .07, r + (out > 0 ? i : n - 1 - i) * .085], [y + i * .07 + .065, r + (out > 0 ? i : n - 1 - i) * .085]], 6), C); };
    b.put(stack([[-.05, 1.75], [.22, 1.75], [.24, 1.6], [.4, 1.6]], 6), 0x958d7f); b.put(stack([[.4, 1.38], [2.3, 1.34]], 6), C); lap(2.28, 1.36, 5, 1); for (let i = 0; i < 6; i++) for (let k = -2; k <= 2; k++) { const a = i / 6 * PI * 2 + PI / 6; b.within(place(0, 0, 0, a), () => b.put(round([[.001, 2.6], [.13, 2.68], [.15, 2.8], [.001, 2.86]], 8), C, place(0, 0, 0).multiply(place(k * .3, 0, 1.68)))); }
    lap(2.84, 1.1, 7, -1); b.put(stack([[3.32, 1.0], [3.42, 1.0], [3.46, .84], [3.62, .84], [3.66, .98], [3.74, .98]], 6), C); b.put(stack([[3.74, .72], [4.72, .7]], 6), C); for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * PI * 2; for (const y of [3.78, 4.22, 4.62]) b.put(round([[.07, -.05], [.12, 0], [.07, .05]], 8), C, place(Math.sin(a) * .82, y, Math.cos(a) * .82)); b.put(round([[.055, 0], [.055, .98]], 8), C, place(Math.sin(a) * .82, 3.74, Math.cos(a) * .82)); }
    lap(4.7, .74, 4, 1); lap(4.98, .55, 5, -1); ring(b, .3, 5.3, .5, 5.5, 8, .05, C); b.put(round([[.2, 5.45], [.28, 5.62], [.24, 5.8], [.08, 5.9], [.001, 6.0]], 14), C);
    b.within(place(0, 0, 0, -PI / 2 - PI / 6), () => { b.put(slab([[-.42, .4], [.42, .4], [.42, 1.3], ...Array.from({ length: 7 }, (_, i) => [.42 * Math.cos((i + 1) / 8 * PI), 1.3 + .5 * Math.sin((i + 1) / 8 * PI)]), [-.42, 1.3]], .2, .01), 0x2c2620, place(0, 0, 1.30)); b.put(slab([[-.66, 1.3], [-.5, 1.3], ...Array.from({ length: 7 }, (_, i) => [-.5 * Math.cos((i + 1) / 8 * PI), 1.3 + .6 * Math.sin((i + 1) / 8 * PI)]), [.5, 1.3], [.66, 1.3], [.6, 1.78], [0, 2.2], [-.6, 1.78]], .16, .02), C, place(0, 0, 1.40)); }); // 门朝西，莲瓣形的券面
  }); return shadeIn(b.build(), .07, .6);
}

// ---- 树：油松。树干在 trunk，针叶是一片片贴图；一棵大松、一棵远处用的 ----
export function pine(n, seed, spread = 1) {
  reseed(seed); const b = new Batch(), leaf = { p: [], n: [], u: [], c: [] }, H = 9.5, bend = (y) => [Math.sin(y * .55 + seed) * .22 * spread, Math.cos(y * .4 + seed * 2) * .2 * spread], line = Array.from({ length: 9 }, (_, i) => { const y = i / 8 * H; return [bend(y)[0], y - .15, bend(y)[1]]; });
  const bit = n > 150 ? 1 : 4; for (let i = 0; i < 8; i += bit) { const p = line[i], q = line[i + bit], h = q[1] - p[1]; b.put(new T.CylinderGeometry(.27 * (1 - i / 9) + .02, .27 * (1 - (i - 1) / 9) + (i ? .02 : .12), h + .06, n > 150 ? 9 : 4, 1, true), 0x6b5140, place((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, 0, (q[2] - p[2]) / h, -(q[0] - p[0]) / h)); }
  const arms = Math.round(n / 9), mid = new T.Vector3(0, H * .62, 0), tuft = (x, y, z, s) => { for (let k = 0; k < 2; k++) { const m = place(x, y, z, rnd() * 6.3, span(-.5, .5) + k * 1.3, span(-.45, .45)), shade = span(.72, 1.15) * (.72 + .4 * Math.min(1, Math.hypot(x, z) / 3)); for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const q = new T.Vector3((u - .5) * 2 * s, 0, (v - .5) * 1.7 * s).applyMatrix4(m), o = q.clone().sub(mid).normalize(); o.y += .55; o.normalize(); leaf.p.push(q.x, q.y, q.z); leaf.n.push(o.x, o.y, o.z); leaf.u.push(u / 2, v / 2); leaf.c.push(.155 * shade, .205 * shade, .075 * shade); } } };
  for (let i = 0; i < arms; i++) { const y = H * ((n > 150 ? .42 : .2) + (n > 150 ? .56 : .76) * i / arms), a = i * 2.4 + seed, l = (n > 150 ? 3.3 - 2.5 * Math.max(0, (y / H - .42) / .58) ** 1.5 : 3 - 2.6 * (y / H - .2) / .8) * span(.75, 1.1) * spread, [ox, oz] = bend(y), dy = span(-.05, .28) * l; if (n > 150) b.put(new T.CylinderGeometry(.02, .075, l, 5, 1, true).translate(0, l / 2, 0), 0x5b4738, place(ox, y, oz, -a, 0, -PI / 2 + dy / l)); const m = Math.max(2, Math.round(n / arms)); for (let k = 0; k < m; k++) { const t = .42 + .62 * (k + .5) / m; tuft(ox + Math.cos(a) * l * t + span(-.35, .35), y + dy * t + span(-.05, .25), oz + Math.sin(a) * l * t + span(-.35, .35), span(.55, .95) * (n > 200 ? .72 : 1.1)); } } tuft(line[8][0], H + .2, line[8][2], n > 150 ? .7 : 1);
  const g = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k); g.setAttribute('position', f(leaf.p, 3)); g.setAttribute('normal', f(leaf.n, 3)); g.setAttribute('uv', f(leaf.u, 2)); g.setAttribute('color', f(leaf.c, 3)); return { trunk: b.build(), leaf: g };
}
const sprite = (planes, w, h, cell) => { // 几片交叉的直立面，贴上图里的一格
  const p = [], n = [], u = [], c = [], U0 = (cell & 1) / 2, V0 = (cell >> 1) / 2;
  for (let k = 0; k < planes; k++) { const a = k / planes * PI + .3, x = Math.cos(a) * w / 2, z = Math.sin(a) * w / 2; for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const s = i * 2 - 1, m = new T.Vector3(x * s, h * .22 + h * .3 * j, z * s).normalize(); p.push(x * s, h * j, z * s); n.push(m.x, m.y, m.z); u.push(U0 + (.01 + i * .98) / 2, V0 + (.012 + j * .976) / 2); const q = .55 + .5 * j; c.push(.15 * q, .185 * q, .075 * q); } }
  const g = new T.BufferGeometry(), f = (a, k) => new T.Float32BufferAttribute(a, k); g.setAttribute('position', f(p, 3)); g.setAttribute('normal', f(n, 3)); g.setAttribute('uv', f(u, 2)); g.setAttribute('color', f(c, 3)); return g;
};
// 林子：成片成丛，丛里的树有高有低、胖瘦不一、稍微歪；同一片的颜色相近（云杉深绿，落叶松转黄，间着灌木）
export const treeTone = (x, z, q) => { const patch = fbm(x * .022 + 31, z * .022 + 8), gold = smooth(.50, .66, patch * .8 + q * .24), v = .72 + .5 * q; return [v * (.80 + 1.05 * gold), v * (.86 + .42 * gold), v * (.92 - .28 * gold)]; };
export const treeShape = ([x, y, z, s, w = 1], i) => place(x, y, z, i * 2.4, Math.sin(i * 3.7) * .055, Math.cos(i * 5.1) * .055, [s * w, s, s * w]);
export const spruce = () => sprite(3, 5.2, 10.5, 1);
export const grass = () => sprite(2, .6, .35, 2);
export function weeds(count) { // 墙脚、阶边、荒了的院角的草；不长在路上
  reseed(66); const out = [], put = (x, y, z, s = 1) => out.push([x, y - .02, z, span(.6, 1.25) * s]);
  for (let i = 0; i < count; i++) { const k = i % 8, s = i % 16 < 8 ? 1 : -1, t = rnd();
    if (k === 0) put(-13.2 - rnd() ** 2 * 1.5, 0, s * (3.4 + t * 31)); else if (k === 1) put(-49 + t * 35, 0, 13.4 + rnd() ** .7 * 21, 1.3); else if (k === 2) put(-48 + t * 34, 0, s > 0 ? 34.6 - rnd() : -13.6 - rnd() * .5); else if (k === 3) put(-9 + t * 21, MID.y, s * (12.9 + rnd() * 1.6), 1.1);
    else if (k === 4) { const x = span(14.6, 29.4), z = s * (rnd() < .4 ? span(14.5, 34) : span(2.3, 34)); put(x, land(x, z), z, 1.7); } else if (k === 5) put(TERRACE.x0 + .8 + rnd() ** 2 * 1.2, TOP, s * (2.6 + t * 23)); else if (k === 6) put(12.3 - rnd() ** 2, MID.y, s * (2.2 + t * 11)); else { const x = span(33, 60); put(x, TOP, s > 0 ? TERRACE.z1 - .6 - rnd() ** 2 * 2 : TERRACE.z0 + .6 + rnd() ** 2); }
  } return out;
}
export function forest(count) { // 三面山上的松；庭院里几棵老的
  reseed(2024); const near = [[PINES[0].x, TOP, PINES[0].z, .82], [PINES[1].x, TOP, PINES[1].z, .9], [-41, 0, 17, 1.05], [-24, 0, 19, 1.15], [-33, 0, 25, .95], [11.4, MID.y, 15.4, .9], [33, 8.2, 34, 1.1], [58, 12, 35, 1.2], [36, 8.8, -31, 1.1]], far = [];
  for (let i = 0; i < count * 20 && far.length < count; i++) { const a = rnd() * 6.283, r = 40 + 135 * rnd() ** 1.25, x = 8 + Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(z) < 38 && x < 66 && x > -72 || x < -60 && Math.abs(z) < 60 && rnd() < .8 || fbm(x * .03 + 4, z * .03) < .37 + .10 * rnd()) continue; const big = span(.65, 1.3) * (.75 + .6 * fbm(x * .05 + 2, z * .05 + 6)), k = 2 + Math.floor(rnd() * 4); for (let j = 0; j < k && far.length < count; j++) { const q = j ? span(1.5, 5.5) : 0, t = rnd() * 6.283, X = x + Math.cos(t) * q, Z = z + Math.sin(t) * q; if (Math.abs(Z) < 38 && X < 67 && X > -73) continue; const low = j && rnd() < .3; far.push([X, land(X, Z) - .3, Z, low ? span(.16, .34) : big * (j ? span(.4, .95) : 1), low ? span(1.6, 2.6) : span(.8, 1.25)]); } }
  for (let i = 0; i < 44; i++) { const s = i % 2 ? 1 : -1, x = span(16, 62), z = s * span(33, 41); far.push([x, land(x, z) - .4, z, span(.6, 1.05)]); } return { near, far };
}
