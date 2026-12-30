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
      const road = x > 0 ? smooth(ROAD.half + 1.3, ROAD.half - .5, side(z + x * .02)) * smooth(300, 170, x) : 0, turf = 1 - smooth(55, 105, d - COURT + 26 * (fbm(x * .03, z * .03) - .5)); c.push(road, .98 - .3 * smooth(2.4, 0, d - COURT), turf); } if (j % 6 === 5) yield; }
  const M = lines.length; for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < M; i++) { const a = j * M + i, b = j * M + (i + 1) % M; ix.push(a, b, a + M, b, b + M, a + M); }
  const g = new T.BufferGeometry(); for (const [k, a] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(k, new T.Float32BufferAttribute(a, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(p.filter((_, i) => i % 3 !== 1), 2)); g.setIndex(ix); { const A = new T.Vector3().fromArray(p, ix[0] * 3), B = new T.Vector3().fromArray(p, ix[1] * 3), C = new T.Vector3().fromArray(p, ix[2] * 3); if (B.sub(A).cross(C.sub(A)).y < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; g.setIndex(ix); } } g.computeBoundingSphere(); return g;
}

const strip = (q, rows, cell, tone) => { const k = q.p.length / 3; rows.forEach(([a, b, n, v]) => { for (const [x, e] of [[a, 0], [b, 1]]) { q.p.push(...x); q.n.push(...n); q.u.push((cell + e) / 4, v); q.c.push(...tone(v)); } }); for (let i = 1; i < rows.length; i++) { const a = k + i * 2; q.i.push(a - 2, a - 1, a + 1, a - 2, a + 1, a); } };
// 椰子：干微微弯，十几片大叶往外垂
export function palm(low, kind) {
  const q = sheet(), b = sheet(); reseed(50 + kind); const H = 11 + 2.5 * kind, bend = 1.5 + kind, S = low ? 4 : 6, L = low ? 3 : 5, at = (t) => [bend * t * t, H * t, .5 * bend * sin(t * 2.2)];
  for (let i = 0; i <= L; i++) { const t = i / L, c = at(t), r = .21 * (1 - .45 * t) + .14 * max(0, 1 - t * 9); for (let j = 0; j <= S; j++) { const a = j / S * 2 * PI; b.p.push(c[0] + cos(a) * r, c[1] - (i ? 0 : .5), c[2] + sin(a) * r); b.n.push(cos(a), 0, sin(a)); b.u.push(j / S, H * t); b.c.push(...Array(3).fill(.65 + .35 * t)); if (i && j) { const k = i * (S + 1) + j; b.i.push(k - S - 2, k - 1, k - S - 1, k - S - 1, k - 1, k); } } }
  const top = at(1), n = low ? 10 : 15, m = low ? 2 : 3; for (let i = 0; i < n; i++) { const a = i * 2.39996, up = .95 - 1.25 * (i / n), l = span(3.5, 4.4), w = .62, X = [cos(a), sin(a)], rows = []; for (let j = 0; j <= m; j++) { const t = j / m, r = l * t * (.95 - .12 * t), y = top[1] + l * (up * t * .75 - (.72 + .25 * rnd()) * t * t), c = [top[0] + X[0] * r, y, top[2] + X[1] * r], sag = w * (.35 + .65 * sin(PI * min(1, .25 + t * .7))); rows.push([[c[0] - X[1] * sag, c[1] - .10 * sag, c[2] + X[0] * sag], [c[0] + X[1] * sag, c[1] - .10 * sag, c[2] - X[0] * sag], new T.Vector3(X[0] * .5, .8, X[1] * .5).normalize().toArray(), .02 + .96 * t]); } const k = i > n * .8 ? [.62, .50, .24] : [.36, .47, .17]; strip(q, rows, 0, (v) => k.map((g) => g * (.62 + .5 * v))); }
  return { leaf: sewn(q), bark: sewn(b) };
}
// 一团树：几片朝不同方向的叶片，法线从中心往外
export function grove(low) {
  const q = sheet(); reseed(33); const n = low ? 8 : 13; for (let i = 0; i < n; i++) { const v = 1 - 1.55 * (i + .5) / n, a = i * 2.39996, h = Math.sqrt(max(0, 1 - v * v)), c = [cos(a) * h * .62, .82 + v * .52, sin(a) * h * .62], s = span(.48, .64) * (low ? 1.12 : 1), th = a + 1.57 + (rnd() - .5), dep = .36 + .64 * smooth(-.7, .9, v), N = new T.Vector3(c[0] * 1.3, v + .55, c[2] * 1.3).normalize().toArray(), X = [cos(th) * s, 0, sin(th) * s], Y = [-sin(th) * s * .4, s * .85, cos(th) * s * .4]; strip(q, [[c.map((g, j) => g - X[j] - Y[j]), c.map((g, j) => g + X[j] - Y[j]), N, .01], [c.map((g, j) => g - X[j] + Y[j]), c.map((g, j) => g + X[j] + Y[j]), N, .99]], 1, () => [.265 * dep, .345 * dep, .135 * dep]); } return sewn(q);
}
export function tuft() { const q = sheet(); reseed(6); for (let i = 0; i < 3; i++) { const a = i * 1.05, s = .42, X = [cos(a) * s, 0, sin(a) * s], l = .10 * (i % 2 ? 1 : -1), N = [cos(a + 1.57) * .25, .96, sin(a + 1.57) * .25]; strip(q, [[X.map((g) => -g), X, N, .01], [[-X[0] - sin(a) * l, .5, -X[2] + cos(a) * l], [X[0] - sin(a) * l, .5, X[2] + cos(a) * l], N, .97]], 2, (v) => [.30 + .16 * v, .37 + .17 * v, .14 + .06 * v]); } return sewn(q); }

export function planting(low) {
  reseed(830); const out = { palm: [[], []], grove: [], grass: [] }, d = (x, z) => max(abs(x), abs(z)), open = (x, z) => x > 0 && abs(z) < 13 + max(0, x - 110) * .12; // 路两边留开：远远就看得到塔
  for (let i = 0, n = low ? 62 : 118; i < 6000 && out.palm[0].length + out.palm[1].length < n; i++) { const a = rnd() * 2 * PI, r = 118 + 105 * rnd() ** 1.3, x = cos(a) * r, z = sin(a) * r; if (d(x, z) < 104 || open(x, z) || noise(x * .035, z * .035) < .40) continue; const k = 1 + Math.floor(rnd() * 3); for (let j = 0; j < k; j++) { const u = x + span(-5, 5), w = z + span(-5, 5); if (!open(u, w)) out.palm[j % 2].push([u, land(u, w), w, span(.78, 1.12)]); } }
  for (const [x, z, s] of [[112, 17.5, 1.02], [117, 20.5, .86], [126, -18.5, 1.05], [103, -23, .9], [121, -23.5, .84]]) out.palm[(x | 0) % 2].push([x, land(x, z), z, s]); // 路边几棵，框住远处的塔
  for (let i = 0, n = low ? 260 : 560; i < 20000 && out.grove.length < n; i++) { const a = rnd() * 2 * PI, r = 108 + 150 * rnd() ** .8, x = cos(a) * r, z = sin(a) * r, dd = d(x, z); if (dd < 104 || dd > EDGE - 6 || open(x, z) || fbm(x * .022 + 5, z * .022) < .47 - .06 * smooth(150, 240, r)) continue; const y = land(x, z) * (1 - smooth(EDGE - 60, EDGE, dd)) + PLAIN * smooth(EDGE - 60, EDGE, dd); out.grove.push([x, y - .5, z, span(2.6, 5.4)]); }
  for (let i = 0, n = low ? 520 : 1900; i < 30000 && out.grass.length < n; i++) { const near = i % 3, x = near ? span(COURT + .6, 152) : (rnd() < .5 ? -1 : 1) * span(20, COURT + 14), z = near ? (rnd() < .5 ? -1 : 1) * (ROAD.half + .5 + 11 * rnd() ** 1.8) : (rnd() < .5 ? -1 : 1) * (COURT + .5 + 9 * rnd() ** 2), t = rnd(); if (!near && t < .25) { out.grass.push([-(COURT + .5 + 6 * t), 0, x * .9, .5]); continue; } if (d(x, z) < COURT + .4) continue; out.grass.push([x, 0, z, span(.32, .8)]); }
  for (const g of out.grass) g[1] = land(g[0], g[2]) - .04; return out;
}
