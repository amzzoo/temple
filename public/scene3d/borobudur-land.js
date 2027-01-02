// 静山寺 · 婆罗浮屠外面的地（#778）：塔在小山上，山坡缓缓低下去，一条土路往东；坡上修得短短的草，再外面椰子、杂树的林子，接着是田（天边那一片画在 borobudur-look.js 的天上）。
// 高低从 shared/borobudur.js 读，草木是设计。塔这一圈留得开阔：到的时候先看到整座塔。
import * as T from '../vendor/three.module.min.js';
import { COURT, ROAD, land } from '../shared/borobudur.js';
import { fbm, noise, smooth, reseed, rnd, span } from './foguang-kit.js';
import { EDGE, PLAIN } from './borobudur-look.js';

const { abs, min, max, cos, sin, PI } = Math;
const sheet = () => ({ p: [], n: [], u: [], c: [], i: [] });
const sewn = (q) => { const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', 'p', 3], ['normal', 'n', 3], ['uv', 'u', 2], ['color', 'c', 3]]) g.setAttribute(k, new T.Float32BufferAttribute(q[a], s)); g.setIndex(q.i); g.computeBoundingSphere(); return g; };
const side = (z) => abs(z) - .7 * sin(z * .3); // 路边不是一条直线

export function* terrain(low) {
  const p = [], c = [], n = [], ix = [], N = low ? 40 : 60, rings = [], q = low ? 1.42 : 1.2; for (let r = COURT, g = low ? 1.9 : 1.2; r < EDGE + 60; r += g *= q ** .5) rings.push(r); rings.push(EDGE + 90); const lines = []; // 从外院的方边往外，一圈圈；东边路口密一点
  for (let k = 0; k < 4; k++) for (let i = 0; i < N; i++) { const t = -1 + 2 * i / N, s = k === 0 ? Math.sign(t) * abs(t) ** 1.75 : t; lines.push([k, s]); }
  const at = (k, s, d) => { const m = smooth(COURT, COURT + 70, d), a = s * PI / 4, x = d * ((1 - m) + m * cos(a) * 1.12), z = d * ((1 - m) * s + m * sin(a) * 1.12); return [[x, z], [-z, x], [-x, -z], [z, -x]][k]; };
  for (const [j, d] of rings.entries()) { for (const [k, s] of lines) { const [x, z] = at(k, s, d), y = d >= EDGE ? PLAIN - .2 : land(x, z) * (1 - smooth(EDGE - 60, EDGE, d)) + PLAIN * smooth(EDGE - 60, EDGE, d), e = 1.2, h = (a, b) => land(a, b), v = new T.Vector3(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize(); p.push(x, j ? y : -.24, z); n.push(v.x, v.y, v.z);
      const road = x > 0 ? smooth(ROAD.half + 1.3, ROAD.half - .5, side(z)) * smooth(300, 170, x) : 0, turf = 1 - smooth(55, 105, d - COURT + 26 * (fbm(x * .03, z * .03) - .5)); c.push(road, .98 - .3 * smooth(2.4, 0, d - COURT), turf); } if (j % 6 === 5) yield; }
  const M = lines.length; for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < M; i++) { const a = j * M + i, b = j * M + (i + 1) % M; ix.push(a, b, a + M, b, b + M, a + M); }
  const g = new T.BufferGeometry(); for (const [k, a] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(k, new T.Float32BufferAttribute(a, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(p.filter((_, i) => i % 3 !== 1), 2)); g.setIndex(ix); { const A = new T.Vector3().fromArray(p, ix[0] * 3), B = new T.Vector3().fromArray(p, ix[1] * 3), C = new T.Vector3().fromArray(p, ix[2] * 3); if (B.sub(A).cross(C.sub(A)).y < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; g.setIndex(ix); } } g.computeBoundingSphere(); return g;
}

const strip = (q, rows, cell, tone) => { const k = q.p.length / 3; rows.forEach(([a, b, n, v]) => { for (const [x, e] of [[a, 0], [b, 1]]) { q.p.push(...x); q.n.push(...n); q.u.push((cell + e) / 4, v); q.c.push(...tone(v)); } }); for (let i = 1; i < rows.length; i++) { const a = k + i * 2; q.i.push(a - 2, a - 1, a + 1, a - 2, a + 1, a); } };
// 椰子：干微微弯，十几片大叶往外垂
export function palm(low, kind) {
  const q = sheet(), b = sheet(); reseed(50 + kind); const H = 11 + 2.5 * kind, bend = 1.5 + kind, S = low ? 4 : 6, L = low ? 3 : 5, at = (t) => [bend * t * t, H * t, .5 * bend * sin(t * 2.2)];
  for (let i = 0; i <= L; i++) { const t = i / L, c = at(t), r = .21 * (1 - .45 * t) + .14 * max(0, 1 - t * 9); for (let j = 0; j <= S; j++) { const a = j / S * 2 * PI; b.p.push(c[0] + cos(a) * r, c[1] - (i ? 0 : .5), c[2] + sin(a) * r); b.n.push(cos(a), 0, sin(a)); b.u.push(j / S, H * t); b.c.push(...Array(3).fill(.65 + .35 * t)); if (i && j) { const k = i * (S + 1) + j; b.i.push(k - S - 2, k - 1, k - S - 1, k - S - 1, k - 1, k); } } }
  // 内层向上、外层下垂。每片只选一次弧度，沿叶轴切线积分，避免折点随机翻转。
  const top = at(1), n = low ? 10 : 15, m = low ? 2 : 3;
  for (let i = 0; i < n; i++) {
    const age = i / (n - 1), a = i * 2.39996 + kind * .73, dx = cos(a), dz = sin(a);
    const rise = 1.48 - 1.68 * age + span(-.09, .09);
    const bendAngle = .74 + .87 * sin(PI * age) + .24 * age;
    const length = span(4.0, 4.65) * (.79 + .21 * sin(PI * age));
    const roll = span(-.46, .46), rows = [];
    for (let j = 0; j <= m; j++) {
      const t = j / m, angle = rise - bendAngle * t;
      const r = length * (sin(rise) - sin(angle)) / bendAngle;
      const y = top[1] + length * (cos(angle) - cos(rise)) / bendAngle;
      const x = top[0] + dx * r, z = top[2] + dz * r;
      const width = .80 * (.50 + .50 * sin(PI * t)), tilt = roll * t;
      const side = (s) => [x - s * dz * width, y + s * tilt * width, z + s * dx * width];
      const normal = new T.Vector3(-dx * sin(angle) + dz * tilt * cos(angle), cos(angle),
        -dz * sin(angle) - dx * tilt * cos(angle)).normalize().toArray();
      rows.push([side(1), side(-1), normal, .02 + .96 * t]);
    }
    const color = age > .85 ? [.56, .44, .19] : [.25 + .12 * (1 - age), .43 + .10 * (1 - age), .15];
    strip(q, rows, 0, v => color.map(g => g * (.64 + .54 * v)));
  }
  return { leaf: sewn(q), bark: sewn(b) };
}
// 一团树：几片朝不同方向的叶片，法线从中心往外
export function grove(low) {
  const q = sheet(); reseed(33); const n = low ? 8 : 13; for (let i = 0; i < n; i++) { const v = 1 - 1.55 * (i + .5) / n, a = i * 2.39996, h = Math.sqrt(max(0, 1 - v * v)), c = [cos(a) * h * .62, .82 + v * .52, sin(a) * h * .62], s = span(.48, .64) * (low ? 1.12 : 1), th = a + 1.57 + (rnd() - .5), dep = .36 + .64 * smooth(-.7, .9, v), N = new T.Vector3(c[0] * 1.3, v + .55, c[2] * 1.3).normalize().toArray(), X = [cos(th) * s, 0, sin(th) * s], Y = [-sin(th) * s * .4, s * .85, cos(th) * s * .4]; strip(q, [[c.map((g, j) => g - X[j] - Y[j]), c.map((g, j) => g + X[j] - Y[j]), N, .01], [c.map((g, j) => g - X[j] + Y[j]), c.map((g, j) => g + X[j] + Y[j]), N, .99]], 1, () => [.27 * dep, .32 * dep, .145 * dep]); } return sewn(q);
}
// 一丛草：五片往外倒的短叶，矮、贴着地
export function tuft() { const q = sheet(); reseed(6); for (let i = 0; i < 5; i++) { const a = i * 1.2566 + .5 * rnd(), s = .20 + .08 * rnd(), r = .05 + .05 * rnd(), l = .20 + .12 * rnd(), h = .20 + .09 * rnd(), O = [cos(a), 0, sin(a)], X = [-sin(a) * s, 0, cos(a) * s], N = [O[0] * .22, .97, O[2] * .22]; strip(q, [[[O[0] * r - X[0], 0, O[2] * r - X[2]], [O[0] * r + X[0], 0, O[2] * r + X[2]], N, .01], [[O[0] * (r + l) - X[0] * 1.15, h, O[2] * (r + l) - X[2] * 1.15], [O[0] * (r + l) + X[0] * 1.15, h, O[2] * (r + l) + X[2] * 1.15], N, .97]], 2, (v) => [.26 + .22 * v, .29 + .24 * v, .165 + .17 * v]); } return sewn(q); }

export function planting(low) {
  reseed(830); const out = { palm: [[], []], grove: [], grass: [] }, d = (x, z) => max(abs(x), abs(z)), open = (x, z) => x > 0 && abs(z) < 13 + max(0, x - 110) * .12; // 路两边留开：远远就看得到塔
  for (let i = 0, n = low ? 62 : 118; i < 6000 && out.palm[0].length + out.palm[1].length < n; i++) { const a = rnd() * 2 * PI, r = 118 + 105 * rnd() ** 1.3, x = cos(a) * r, z = sin(a) * r; if (d(x, z) < 104 || open(x, z) || noise(x * .035, z * .035) < .40) continue; const k = 1 + Math.floor(rnd() * 3); for (let j = 0; j < k; j++) { const u = x + span(-5, 5), w = z + span(-5, 5); if (!open(u, w)) out.palm[j % 2].push([u, land(u, w), w, span(.78, 1.12)]); } }
  for (const [x, z, s] of [[112, 17.5, 1.02], [117, 20.5, .86], [126, -18.5, 1.05], [103, -23, .9], [121, -23.5, .84]]) out.palm[(x | 0) % 2].push([x, land(x, z), z, s]); // 路边几棵，框住远处的塔
  for (let i = 0, n = low ? 260 : 560; i < 20000 && out.grove.length < n; i++) { const a = rnd() * 2 * PI, r = 108 + 150 * rnd() ** .8, x = cos(a) * r, z = sin(a) * r, dd = d(x, z); if (dd < 104 || dd > EDGE - 6 || open(x, z) || fbm(x * .022 + 5, z * .022) < .47 - .06 * smooth(150, 240, r)) continue; const y = land(x, z) * (1 - smooth(EDGE - 60, EDGE, dd)) + PLAIN * smooth(EDGE - 60, EDGE, dd); out.grove.push([x, y - .5, z, span(2.6, 5.4)]); }
  for (let i = 0, n = low ? 520 : 1900; i < 60000 && out.grass.length < n; i++) { // 一片片地长，路边稀、离路远一点才密，不沿着路排
    const by = i % 4, x = by ? span(COURT + .6, 158) : (rnd() < .5 ? -1 : 1) * span(20, COURT + 14), z = (rnd() < .5 ? -1 : 1) * (by ? ROAD.half + .2 + 24 * rnd() ** 1.15 : COURT + .5 + 9 * rnd() ** 2), off = side(z + .7 * sin(x * .055)) - ROAD.half, clump = fbm(x * .16 + 3, z * .16 + 8);
    if (d(x, z) < COURT + .4 || rnd() > smooth(.44, .62, clump) * (by ? .06 + .94 * smooth(.3, 4.5, off) : 1) + .02) continue; out.grass.push([x, 0, z, span(.55, 1.4) * (by ? .6 + .4 * smooth(0, 4, off) : 1)]); }
  for (const g of out.grass) g[1] = land(g[0], g[2]) - .03; return out;
}
