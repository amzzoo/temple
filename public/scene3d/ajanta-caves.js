// 静山寺 · 阿旃陀走得进去的三座窟的墙、顶、地：第 17、16 窟（僧房：廊、一圈柱的大厅、两边各六间小室、后面的佛堂）和第 19 窟（支提堂：前庭、马蹄形大窗、肋拱、绕塔的侧廊）。
// 尺寸只从 shared/ajanta.js 读；柱、塔、檐口、门窗的雕饰在 ajanta-stone.js；哪些有依据、哪些是设计见 docs/sutra/places/ajanta.md。
import { C16, C17, C19, TERRACE, at, inner, cellAt, ringOf } from '../shared/ajanta.js';
import { pierced, tunnel, steps, PLAIN } from './cave-kit.js';
import { fbm, smooth } from './foguang-kit.js';
import { uvOf, tile, SPOTS } from './ajanta-paint.js';
import { RAW, FLOOR, DARK } from './ajanta-cliff.js';

const { max, min, abs, sin, cos, PI, hypot } = Math, grey = (k) => [k, k, k], wob = (a, b) => (fbm(a * .8 + 30, b * .8 + 11) - .5) * .045; // 凿平再抹灰的墙，不是一块玻璃
export const world = (c) => (u, v, d) => { const [x, z] = at(c, u, d); return [x, TERRACE + v, z]; };
const way = (W, u, d) => { const a = W(0, 0, 0), b = W(u, 0, d); return b.map((q, i) => q - a[i]); };
const low = { on: false }, seg = () => (low.on ? .62 : .4);
// 一面墙：side = 'back' 朝外（面对来人）、'front' 前壁的里面、'left'、'right'；a0–a1 沿墙的范围，p 墙在哪里。横座标 q 从看的人左手边算起
function wall(skin, W, side, p, a0, a1, h, { holes = [], uv = () => PLAIN, k = 1, rough = 1, cell = seg(), v0 = 0 } = {}) {
  const L = a1 - a0, pos = { back: (q, v, e) => W(a0 + q, v, p + e), front: (q, v, e) => W(a1 - q, v, p - e), left: (q, v, e) => W(p - e, v, a0 + q), right: (q, v, e) => W(p + e, v, a1 - q) }[side], toward = { back: way(W, 0, -1), front: way(W, 0, 1), left: way(W, 1, 0), right: way(W, -1, 0) }[side];
  const n = (l) => max(2, Math.round(l / cell)); const loops = pierced(skin, { us: steps(0, L, n(L)), vs: steps(v0, h, n(h - v0)), holes: holes.map((o) => ({ rise: 0, ...o })), toward, uv: (q, v) => uv(q, v), tint: (q, v) => grey(k * (1 - .2 * (1 - smooth(0, .4, v)) - .16 * (1 - smooth(0, .45, min(q, L - q))) - .16 * smooth(h - .6, h, v))),
    at: (q, v) => { const e = min(q, L - q, v - v0, h - v), out = holes.some((o) => q > o.u0 - .06 && q < o.u1 + .06 && v < o.v1 + .06 && v > o.v0 - .06) ? 0 : smooth(0, .4, e) * rough; return pos(q, v, wob(q + p * 7, v) * out); } }); return loops.map((l) => Object.assign(l, { pos }));
}
const slabTo = (skin, W, u0, u1, d0, d1, v, uv, { k = 1, up = false, edge = .24, nu, nd } = {}) => pierced(skin, { us: steps(u0, u1, nu || max(2, Math.round((u1 - u0) / (seg() * 1.6)))), vs: steps(d0, d1, nd || max(2, Math.round((d1 - d0) / (seg() * 1.6)))), at: (u, d) => W(u, v + (up ? -.012 * smooth(0, 1, min(u - u0, u1 - u, d - d0, d1 - d)) * fbm(u, d) : wob(u, d) * .4), d), uv, tint: (u, d) => grey(k * (1 - edge * (1 - smooth(0, .5, min(u - u0, u1 - u, d - d0, d1 - d))))), toward: [0, up ? 1 : -1, 0] });
const plank = (skin, W, u0, u1, d0, d1, v0, v1, kind) => { const S = SPOTS[kind][5], b = (s, t) => tile(kind, s, t), long = u1 - u0 > d1 - d0, L = long ? u1 - u0 : d1 - d0, H = v1 - v0, q = (pts, n, face) => skin.quad(pts, [b(0, .02), b(L, .02), b(L, S * n), b(0, S * n)], [.92, .92, .92], face); // 梁：两面和底
  if (long) { q([W(u0, v0, d0), W(u1, v0, d0), W(u1, v1, d0), W(u0, v1, d0)], 1, way(W, 0, -1)); q([W(u0, v0, d1), W(u1, v0, d1), W(u1, v1, d1), W(u0, v1, d1)], 1, way(W, 0, 1)); q([W(u0, v0, d0), W(u1, v0, d0), W(u1, v0, d1), W(u0, v0, d1)], min(1, (d1 - d0) / H), [0, -1, 0]); }
  else { q([W(u0, v0, d0), W(u0, v0, d1), W(u0, v1, d1), W(u0, v1, d0)], 1, way(W, -1, 0)); q([W(u1, v0, d0), W(u1, v0, d1), W(u1, v1, d1), W(u1, v1, d0)], 1, way(W, 1, 0)); q([W(u0, v0, d0), W(u0, v0, d1), W(u1, v0, d1), W(u1, v0, d0)], min(1, (u1 - u0) / H), [0, -1, 0]); } };
// 窟外面再包一层黑的：窄的地方镜头退到墙后面，看出去是黑的石头，不是外面的天
function shell(skin, W, half, r, d0, d1, top) {
  const q = (pts, n) => skin.quad(pts.map(([u, v, d]) => W(u, v, d)), [DARK], [0, 0, 0], way(W, n[0], n[2]).map((v, i) => (i === 1 ? n[1] : v)));
  for (const s of [-1, 1]) { q([[s * r, -.4, d0], [s * r, -.4, d1], [s * r, top, d1], [s * r, top, d0]], [-s, 0, 0]); q([[s * half, -.4, d0], [s * r, -.4, d0], [s * r, top, d0], [s * half, top, d0]], [0, 0, 1]); }
  q([[-r, -.4, d1], [r, -.4, d1], [r, top, d1], [-r, top, d1]], [0, 0, -1]); q([[-r, top, d0], [r, top, d0], [r, top, d1], [-r, top, d1]], [0, -1, 0]); q([[-r, -.4, d0], [r, -.4, d0], [r, -.4, d1], [-r, -.4, d1]], [0, 1, 0]);
}
export const BEAM = .46; // 柱头上面的梁多高

// ---------- 僧房 ----------
export function* vihara(skin, c, loop, lowPower) {
  low.on = lowPower; const W = world(c), h = c.h, i = inner(c), e = i + c.deep, w = c.half, L = 2 * w, is17 = c.key === '17', faded = (H) => (q, v) => tile('faded', q, v * 3.98 / H), slot = (name, W0, H) => (q, v) => uvOf(name, max(.01, min(.999, q / W0)) * SPOTS[name][4], max(.002, min(.998, v / H)) * SPOTS[name][5]), s0 = loop.u0 + w;
  tunnel(skin, loop, { place: (u, v, d) => W(s0 - u, v - TERRACE, d), back: false, rings: [{ d: .4, k: 1 }], uv: (u, v, d, floor) => (floor ? FLOOR : RAW) });
  const q = c.cell, nook = (m) => (c.end ? [{ u0: m - q.half, u1: m + q.half, v0: 0, v1: q.h }] : []), room = (l) => tunnel(skin, l, { place: l.pos, crisp: true, rings: [{ d: q.wall, k: .8 }, { d: q.wall, s: q.room / q.half, t: q.top / q.h, k: .62 }, { d: q.wall + q.deep, s: q.room / q.half, t: q.top / q.h, k: .5 }], uv: (u, v, d, floor) => (floor ? FLOOR : PLAIN), first: .95 }); // 一间小室
  // 廊：两头的墙、顶、地；后壁的门和窗
  const P = c.porch, ph = c.ph; slabTo(skin, W, -w, w, .4, P, 0, () => FLOOR, { up: true }); slabTo(skin, W, -w, w, .4, P, ph, (u, d) => tile('panel', u + w, d), { k: .95 }); wall(skin, W, 'left', -w, .4, P, ph, { uv: faded(ph), holes: nook((c.end || 0) - .4) }).forEach(room); wall(skin, W, 'right', w, .4, P, ph, { uv: faded(ph), holes: nook(P - (c.end || 0)) }).forEach(room); yield;
  const doors = [...c.doors.map(([u, half, t]) => ({ u, half, v0: 0, v1: t })), ...c.windows.map(([u, half]) => ({ u, half, v0: c.sill, v1: c.lintel }))], cut = (sign) => doors.map((o) => ({ u0: w + sign * o.u - o.half, u1: w + sign * o.u + o.half, v0: o.v0, v1: o.v1 }));
  for (const l of wall(skin, W, 'back', P, -w, w, ph, { holes: cut(1), uv: is17 ? (q, v) => uvOf('porch17', q / L * 19.4, v) : faded(ph) })) tunnel(skin, l, { place: l.pos, back: false, crisp: true, rings: [{ d: c.wall / 2, k: .97 }, { d: c.wall, k: .92 }], uv: (u, v, d, floor) => (floor ? FLOOR : RAW) });
  yield; wall(skin, W, 'front', i, -w, w, h, { holes: cut(-1), uv: faded(h) });
  // 大厅：两边的墙各六扇小室的门
  const cells = cellAt(c).map((d) => d - i), holes = cells.map((d) => ({ u0: d - q.half, u1: d + q.half, v0: 0, v1: q.h })), H4 = c.key === '16' ? 'left16' : 'left17';
  for (const [side, p, uv] of [['left', -w, slot(H4, c.deep, h)], ['right', w, is17 ? slot('right17', c.deep, h) : faded(h)]]) { for (const l of wall(skin, W, side, p, i, e, h, { holes: side === 'left' ? holes : holes.map((o) => ({ ...o, u0: c.deep - o.u1, u1: c.deep - o.u0 })), uv, cell: lowPower ? .62 : is17 ? .5 : .36 })) room(l); yield; }
  const gate = c.ante ? { u0: w - c.ante.half, u1: w + c.ante.half, v0: 0, v1: 3.35 } : { u0: w - 1.25, u1: w + 1.25, v0: 0, v1: 3.1 }, half = w - (c.ante ? 3 : 1.25);
  const [open, ...rooms] = wall(skin, W, 'back', e, -w, w, h, { holes: [gate, ...(c.backU || []).map((u) => ({ u0: w + u - q.half, u1: w + u + q.half, v0: 0, v1: q.h }))], cell: c.backU ? .55 : seg(), uv: is17 ? (u, v) => (u <= w ? uvOf('back17L', min(.999, u / half) * 6.7, min(.998, v / h) * 3.96) : uvOf('back17R', max(.001, (u - w - 3) / half) * 6.7, min(.998, v / h) * 3.96)) : faded(h) }); rooms.forEach(room); yield;
  slabTo(skin, W, -w, w, i, e, 0, () => FLOOR, { up: true, edge: .3 }); const { r, a, b: z } = ringOf(c), m = .3, mid = (i + e) / 2, span = min(r, (z - a) / 2) - m; // 顶：柱圈里面一整幅花环，外面一圈格板
  slabTo(skin, W, -r - m, r + m, a - m, z + m, h, (u, d) => (max(abs(u) / (r + m), abs(d - mid) / ((z - a) / 2 + m)) <= 1.001 ? uvOf('medal', 5 + 4.97 * u / (r + m), 5 + 4.97 * (d - mid) / ((z - a) / 2 + m)) : RAW), { k: .95, edge: .1 });
  for (const [u0, u1, d0, d1] of [[-w, w, i, a - m], [-w, w, z + m, e], [-w, -r - m, a - m, z + m], [r + m, w, a - m, z + m]]) slabTo(skin, W, u0, u1, d0, d1, h - .02, (u, d) => tile('panel', u + w, d), { k: .92, edge: .16 });
  const t = .29, v0 = h - BEAM; for (const d of [a, z]) plank(skin, W, -r - t, r + t, d - t, d + t, v0, h + .02, 'band'); for (const u of [-r, r]) plank(skin, W, u - t, u + t, a + t, z - t, v0, h + .02, 'band2'); plank(skin, W, -w, w, .2, .72, ph - .3, ph + .02, 'band2');
  if (c.key === '16') for (let k = 0; k < 13; k++) { const u = -w + (k + .5) * L / 13; plank(skin, W, u - .1, u + .1, i, a - t, h - .3, h, 'band2'); } yield; // 前廊的顶凿成一根根梁
  // 前室、佛堂：座子空着，墙上一圈大背光
  const S = c.shrine; let d0 = e, off = 0;
  if (c.ante) {
    const A = c.ante, end = e + A.deep, th = 3.35; slabTo(skin, W, -A.half, A.half, e, end, 0, () => FLOOR, { up: true, edge: .3 }); slabTo(skin, W, -A.half, A.half, e, end, th, (u, d) => tile('panel', u + w, d - e), { k: .85 }); for (const [side, p] of [['left', -A.half], ['right', A.half]]) wall(skin, W, side, p, e, end, th, { uv: faded(th), k: .92 });
    const [l] = wall(skin, W, 'back', end, -A.half, A.half, th, { holes: [{ u0: A.half - .72, u1: A.half + .72, v0: 0, v1: 2.5 }], uv: faded(th), k: .92 }); tunnel(skin, l, { place: l.pos, back: false, crisp: true, rings: [{ d: .55, k: .8 }], uv: (u, v, d, floor) => (floor ? FLOOR : RAW) }); d0 = end; off = .55;
    wall(skin, W, 'front', d0 + off, -S.half, S.half, S.h, { holes: [{ u0: S.half - .72, u1: S.half + .72, v0: 0, v1: 2.5 }], k: .8 });
  } else { tunnel(skin, open, { place: open.pos, back: false, crisp: true, rings: [{ d: .6, k: .85 }], uv: (u, v, d, floor) => (floor ? FLOOR : RAW) }); off = .6; }
  const s = d0 + off, f = s + S.deep; slabTo(skin, W, -S.half, S.half, s, f, 0, () => FLOOR, { up: true, k: .9 }); slabTo(skin, W, -S.half, S.half, s, f, S.h, (u, d) => tile('panel', u + w, d), { k: .8 }); for (const [side, p] of [['left', -S.half], ['right', S.half]]) wall(skin, W, side, p, s, f, S.h, { uv: faded(S.h), k: .85 });
  const g = min(S.half, S.h / 2); wall(skin, W, 'back', f, -S.half, S.half, S.h, { uv: (u, v) => uvOf('shrine', max(.02, min(3.58, 1.8 + (u - S.half) / g * 1.78)), max(.02, min(3.58, 1.8 + (v - S.h * .55) / g * 1.6))), k: .95 }); yield;
  shell(skin, W, c.half, c.half + 3.3, c.end ? 1.3 : 2.6, inner(c) + c.deep + (c.ante ? c.ante.deep + c.shrine.deep + .8 : 8.6), c.h + 1.6);
}

// ---------- 支提堂 ----------
export const FRONT = 12.6; // 前庭里面那面立面多高
// 一条绕着塔的路线：半径 r 处的一串点（从左边前壁到右边前壁）
export function around(r, d0 = C19.wall, n = 14, m = 16) { const c = C19, p = []; for (let i = 0; i < n; i++) p.push([-r, d0 + (c.apse - d0) * i / n]); for (let i = 0; i <= m; i++) { const a = i / m * PI; p.push([-cos(a) * r, c.apse + sin(a) * r]); } for (let i = n - 1; i >= 0; i--) p.push([r, d0 + (c.apse - d0) * i / n]); let s = 0; return p.map((q, i) => { if (i) s += hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); return [...q, s]; }); }
export function* chaitya(skin, loop, lowPower) {
  low.on = lowPower; const c = C19, W = world(c), n = lowPower ? 11 : 22, m = lowPower ? 14 : 26, half = c.court.half, s0 = loop.u0 + half, ribs = (skinRows, uv, toward, tint = () => grey(1)) => { const base = skinRows.map((r, i) => r.map((p, j) => skin.add(p, uv(i, j), tint(i, j)))), list = []; for (let i = 1; i < base.length; i++) for (let j = 1; j < base[i].length; j++) list.push(base[i - 1][j - 1], base[i][j - 1], base[i][j], base[i - 1][j - 1], base[i][j], base[i - 1][j]); skin.faces(list, toward); };
  // 前庭：从崖面推进来，往里顶低一点；再是立面
  tunnel(skin, loop, { place: (u, v, d) => W(s0 - u, v - TERRACE, d - c.court.deep), back: false, crisp: true, rings: [{ d: 3.4, t: .97, k: .97 }, { d: 6.4, t: .935, k: .94 }, { d: c.court.deep, t: .9, k: .88 }], uv: (u, v, d, floor) => (floor ? FLOOR : RAW) }); yield;
  const door = { u0: -c.door.half, u1: c.door.half, v0: 0, v1: c.door.h }, w = c.window, win = { u0: -w.half, u1: w.half, v0: w.sill, v1: w.sill + w.h, rise: 1.6 }, shift = (o, k) => ({ ...o, u0: o.u0 + k, u1: o.u1 + k });
  for (const l of wall(skin, W, 'back', 0, -half, half, FRONT, { holes: [shift(door, half), shift(win, half)], uv: () => RAW, cell: lowPower ? .5 : .3 })) tunnel(skin, l, { place: l.pos, back: false, crisp: true, rings: [{ d: c.wall * .5, k: .95 }, { d: c.wall, k: .9 }], uv: (u, v, d, floor) => (floor && l.v0 < .1 ? FLOOR : RAW) });
  wall(skin, W, 'front', c.wall, -c.half, c.half, c.h + .1, { holes: [shift(door, c.half), shift(win, c.half)], uv: () => PLAIN, cell: lowPower ? .5 : .34, rough: 0 }); yield;
  slabTo(skin, W, -c.half, c.half, c.wall, c.deep + c.wall + .1, 0, () => FLOOR, { up: true, edge: .2 });
  // 侧廊：外墙一排排圆光，平顶缠枝花；殿身上面一圈带空龛的檐部
  const outer = around(c.half, c.wall, n, m), top = c.shaft + .02, in0 = 1.79, ring = around(in0, c.wall, n, m), axis = (p) => { const a = W(0, 0, 0), q = p.map((v, i) => v - a[i]), d = -q[0]; return d < c.apse ? [0, 0, -q[2]] : [-(d - c.apse) * -1, 0, -q[2]]; }, vs = steps(0, top, lowPower ? 5 : 9);
  ribs(outer.map(([u, d]) => vs.map((v) => W(u + (u ? -Math.sign(u) : 0) * 0, v, d))), (i, j) => tile('halos', outer[i][2], vs[j]), axis, (i, j) => grey(1 - .2 * (1 - smooth(0, .4, vs[j])) - .18 * smooth(top - .5, top, vs[j])));
  ribs(outer.map((o, i) => [0, .5, 1].map((t) => { const r = ring[i]; return W(o[0] + (r[0] - o[0]) * t, top, o[1] + (r[1] - o[1]) * t); })), (i, j) => tile('scroll', outer[i][2], j * .75), () => [0, -1, 0], (i, j) => grey(.92 - .1 * (j === 0)));
  const y1 = c.shaft + c.entab, prof = [[0, top], [0, y1 - .12], [-.07, y1 - .06], [-.07, y1]]; for (let k = 1; k < prof.length; k++) { const [a, b] = [prof[k - 1], prof[k]].map(([e, y]) => [around(in0 + e, c.wall, n, m), y]); ribs(ring.map((_, i) => [a, b].map(([l, y]) => W(l[i][0], y, l[i][1]))), (i, j) => (k === 1 ? tile('frieze', ring[i][2], (j ? 1.5 : .02)) : RAW), axis); } yield;
  // 肋拱：直的一段、后面半个穹顶；一根根石肋。R 是拱半宽，rise 拱高
  const R = in0 + .04, rise = c.h - y1, vault = (r, k, a) => (f) => { const h = cos(f) * r, y = y1 + sin(f) * k; return a.d !== undefined ? W(-h * a.s, y, a.d) : W(-cos(a.a) * h, y, c.apse + sin(a.a) * h); }, arcs = steps(0, PI, lowPower ? 14 : 24), bays = steps(c.wall, c.apse, 8), mid = (p) => { const a = W(0, y1 + .6, 0), q = p.map((v, i) => v - a[i]), d = -q[0]; return [d > c.apse ? d - c.apse : 0, -q[1], -q[2]]; };
  ribs(bays.map((d) => arcs.map(vault(R, rise, { d, s: 1 }))), () => PLAIN, mid, () => grey(.92)); const fan = steps(0, PI, lowPower ? 12 : 22), up = steps(0, PI / 2, lowPower ? 7 : 12); ribs(fan.map((a) => up.map(vault(R, rise, { a }))), () => PLAIN, mid, () => grey(.9)); yield;
  const bar = (line, across) => { const e = .16, t = .055, rows = (r, s) => line(r, s); for (const [a, b, toward] of [[[R - e, -t], [R - e, t], mid], [[R + .01, -t], [R - e, -t], () => across], [[R - e, t], [R + .01, t], () => across.map((v) => -v)]]) { const A = rows(a[0], a[1]), B = rows(b[0], b[1]); ribs(A.map((p, i) => [p, B[i]]), () => PLAIN, toward, () => grey(1)); } };
  const count = 17; for (let i = 0; i < count; i++) { const d = c.wall + .22 + i * (c.apse - c.wall - .3) / (count - 1); bar((r, s) => steps(0, PI, lowPower ? 12 : 20).map(vault(r, rise - (R - r), { d: d + s, s: 1 })), way(W, 0, -1)); if (i % 6 === 5) yield; }
  for (let i = 1; i < 11; i++) { const a = i / 11 * PI, tx = way(W, sin(a), cos(a)); bar((r, s) => steps(0, 1.42, lowPower ? 7 : 11).map((f) => { const h = cos(f) * r, y = y1 + sin(f) * (rise - (R - r)), u = -cos(a) * h + sin(a) * s * (.25 + .75 * cos(f)), d = c.apse + sin(a) * h + cos(a) * s * (.25 + .75 * cos(f)); return W(u, y, d); }), tx.map((v) => -v)); } yield;
  shell(skin, W, c.half, 5.6, .05, c.wall + c.deep + 2.4, c.h + 1.4);
}
