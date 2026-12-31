// 灵鹫山 · 鹫峰岩（docs/sutra/places/gijjhakuta.md「光和材质」）。大的轮廓是原来那条颈脊（CREST），这里把它横着切成一层层岩层，粗糙全是形状：
// 层厚薄不一、整体微微倾斜；薄的软岩层往里凹，层间一道阴线；每层分几块，块和块错开几厘米，有的崩掉一块露出断口；几道竖裂贯穿好几层。
// 只算数字：回传三角形 { p: 三个点, n: 三个法线, k: 三个角的明暗, c: 颜色 }。
const { sin, cos, hypot, min, max, PI, floor, round, abs, sqrt } = Math, TAU = PI * 2, mix = (a, b, t) => a + (b - a) * t;
const X = -19, CREST = [[-50, 41, 3.4, 3.2], [-49.6, 43, 2.75, 2.68], [-49.8, 45, 1.96, 1.73], [-49, 46.4, 2.2, 2.24], [-47.5, 47.5, 2.48, 2.13], [-45.8, 47.55, 1.78, 1.38], [-44, 47.16, 1.1, .8], [-43.1, 46.6, .63, .64], [-43.04, 45.78, .1, .16]]; // [z, y, 半宽, 半高]
const TILT = [0, 0, 0, .74, .74, 1.5, 1.5, 2.48, 2.48], dip = (x, z) => .105 * (x + 19) - .055 * (z + 49) + .075 * sin(x * 1.25 + z * .85); // 岩层往哪边斜
// 层的分界（斜过来以前的高）：脚下厚重，颈上薄厚相间，喙上又薄又密
const NECK = [40.5, 41.95, 42.15, 42.5, 43.65, 43.8, 44.12, 44.98, 45.2, 45.5, 46.3, 46.52, 47.2, 47.38, 47.72, 48.5, 48.68, 49.3, 49.95], BACK = [41, 42.2, 42.42, 43.6, 44.45, 44.66, 45.7, 46.5, 46.95];
const CRACKS = [[.25, 40.2, 45.4, .22], [1.25, 43.7, 48.6, -.16], [5.5, 41, 44.6, .12], [2.6, 42.8, 47.3, .1]]; // 竖裂：朝哪边、从多高到多高、往上偏多少

// 整片崩掉的断面，一刀贯穿好几层：[朝外的方向, 面上一点, 只在这个高度以上, 以下]
const BREAKS = [[[.80, .10, .59], [-16.75, 43, -47.9], 40, 45.2], [[.93, .28, -.22], [-17.45, 46.6, -49.2], 44.6, 60], [[-.86, .16, .48], [-21.0, 43.4, -48.6], 40, 46], [[.55, .55, .63], [-18.1, 48.35, -45.6], 46, 60], [[-.7, .62, .35], [-20.3, 48.5, -47.4], 46, 60], [[.35, .05, -.93], [-18.6, 44, -52.3], 40, 60]].map(([n, p, lo, hi]) => { const l = hypot(...n); n = n.map((v) => v / l); return [n, n[0] * p[0] + n[1] * p[1] + n[2] * p[2], lo, hi]; });

function surface() { // 颈脊围成的面，斜过来（岩层放平）
  const at = (k, a) => { const [z, y, w, h] = CREST[k], t = TILT[k]; return [X + w * cos(a), y + h * sin(a) * sin(t), z - h * sin(a) * cos(t)]; }, K = 48, J = 64, P = [];
  for (let i = 0; i <= K; i++) for (let j = 0; j < J; j++) { const s = min(CREST.length - 2, floor(i / 6)), f = i / 6 - s, a = TAU * j / J, p = at(s, a), q = at(s + 1, a), v = p.map((o, c) => mix(o, q[c], f)); if (!i) v[1] -= .5; for (const [n, d, lo, hi] of BREAKS) { const o = n[0] * v[0] + n[1] * v[1] + n[2] * v[2] - d; if (o > 0) { const t = min(1, max(0, (v[1] - lo) / .5), max(0, (hi - v[1]) / .5)); v.forEach((_, c) => { v[c] -= n[c] * o * t; }); } } v[1] -= dip(v[0], v[2]); P.push(v); }
  const T = []; for (let i = 0; i < K; i++) for (let j = 0; j < J; j++) { const l = (j + 1) % J, a = i * J + j, b = a + J, c = (i + 1) * J + l, d = i * J + l; T.push([a, b, c], [c, d, a]); }
  return { P, T };
}
function slices({ P, T }) { // 在高 y 横切：一圈或几圈
  return (y) => {
    const next = new Map(), add = (a, b, p) => { if (!next.has(a)) next.set(a, { p, to: [] }); next.get(a).to.push(b); };
    for (const t of T) { const hit = []; for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3], u = P[a][1] - y, v = P[b][1] - y; if (u < 0 !== v < 0) { const f = u / (u - v); hit.push([min(a, b) * 1e5 + max(a, b), [mix(P[a][0], P[b][0], f), mix(P[a][2], P[b][2], f)]]); } } if (hit.length === 2) { add(hit[0][0], hit[1][0], hit[0][1]); add(hit[1][0], hit[0][0], hit[1][1]); } }
    const loops = [], seen = new Set(); for (const s of next.keys()) { if (seen.has(s)) continue; const out = []; let c = s; while (c !== undefined) { seen.add(c); out.push(next.get(c).p); c = next.get(c).to.find((v) => !seen.has(v)); } if (out.length > 5) loops.push(out); } return loops.map(ring).filter((r) => r.L > .5);
  };
}
function ring(pts) { // 逆时针，从朝东的一点起；照走了多远取点、取朝外的方向
  let A = 0; const c = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]); pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; A += p[0] * q[1] - q[0] * p[1]; }); if (A < 0) pts.reverse();
  let k = 0, best = 9; pts.forEach((p, i) => { const a = abs(Math.atan2(p[1] - c[1], p[0] - c[0])); if (a < best) { best = a; k = i; } }); const q = [...pts.slice(k), ...pts.slice(0, k)], d = [0]; q.forEach((p, i) => { const n = q[(i + 1) % q.length]; d.push(d[i] + hypot(n[0] - p[0], n[1] - p[1])); }); const L = d.at(-1);
  const at = (s) => { s = (s % 1 + 1) % 1 * L; let i = 0; while (i < q.length - 1 && d[i + 1] < s) i++; const f = (s - d[i]) / (d[i + 1] - d[i] || 1), a = q[i], b = q[(i + 1) % q.length]; return [mix(a[0], b[0], f), mix(a[1], b[1], f)]; };
  return { L, c, at, out(s) { const a = at(s - .25 / L), b = at(s + .25 / L), l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }, bearing(t) { let k = 0, m = 9; for (let i = 0; i < 64; i++) { const p = at(i / 64), e = abs(((Math.atan2(p[1] - c[1], p[0] - c[0]) - t) % TAU + TAU + PI) % TAU - PI); if (e < m) { m = e; k = i / 64; } } return k; } };
}

export function beak(low, rnd, triangles) { // triangles(平面上的一圈点) → 三角形的下标；一圈可能是月牙形，不能从中心扇开
  const out = [], r = (a, b) => mix(a, b, rnd()), tint = (a, b, t, g = 1) => { const c = [16, 8, 0].map((s) => min(255, round(mix(a >> s & 255, b >> s & 255, t) * g))); return c[0] << 16 | c[1] << 8 | c[2]; };
  function face(a, b, c, col, k, soft, wall) { // wall：岩层的侧面，一圈是逆时针走的，绕向就定了朝外（挑檐的面朝下，拿 soft 猜会翻）
    // soft：三个角各自朝外的方向，和这一面自己的混一点，棱还在，面不死板
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; let m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = hypot(...m); if (l < 1e-6) return; if (wall || soft.reduce((t, o) => t + o[0] * m[0] + o[1] * m[1] + o[2] * m[2], 0) < 0) { m = m.map((q) => -q); [b, c] = [c, b]; k = [k[0], k[2], k[1]]; soft = [soft[0], soft[2], soft[1]]; } m = m.map((q) => q / l);
    out.push({ p: [a, b, c], c: col, k, n: soft.map((o) => { const q = m.map((w, i) => w * .72 + o[i] * .28), d = hypot(...q); return q.map((w) => w / d); }) });
  }
  function slab(cut, y0, y1, soft, top, seed) {
    const H = y1 - y0;
    for (const M of cut((y0 + y1) / 2)) {
      const near = (y) => { const c = cut(y).sort((a, b) => hypot(a.c[0] - M.c[0], a.c[1] - M.c[1]) - hypot(b.c[0] - M.c[0], b.c[1] - M.c[1]))[0]; return c && c.L > M.L * .55 && c.L < M.L * 1.6 && hypot(c.c[0] - M.c[0], c.c[1] - M.c[1]) < 1 ? [c, 0] : [M, -.06 * M.L]; }; // 切不到、或那一高已经和别的连成一片：用这一层自己的，收一点
      const [B, bi] = near(y0 + .03), [U, ui] = near(y1 - .03), size = min(1, M.L / 9), N = max(8, min(low ? 22 : 34, round(M.L / (low ? .76 : .57)))), mark = [], push = soft && size > .55 ? r(-.13, -.07) * size : r(-.05, .06) * size, small = .03 / M.L;
      const blocks = round(mix(1, soft ? 2 : H > .8 ? 2.6 : 4.2, size) + r(-.5, .5)) || 1, sect = []; for (let i = 0; i < blocks; i++) sect.push([(i + r(.1, .9)) / blocks, !soft && rnd() < .2 ? r(-.34, -.19) * size : r(-.085, .065) * size, r(-.10, .10), r(-.045, .045)]); // [从哪里起、错开多少、顶上斜多少、缝往哪边歪]
      const which = (s) => { let k = blocks - 1; for (let i = 0; i < blocks; i++) if (sect[i][0] <= s) k = i; return sect[k]; };
      for (let i = 0; i < N; i++) mark.push([(i + r(-.32, .32)) / N, 0]); for (const [s, , , o] of sect) mark.push([s - small, 0, 1, o], [s + small, 0, 1, o]);
      if (seed === 0) for (const [t, a, b, lean] of CRACKS) if (y0 > a - .3 && y1 < b + .3) { const s = M.bearing(t + lean * ((y0 + y1) / 2 - 44)) + r(-.004, .004), w = r(.05, .09) / M.L; mark.push([s - w, 0, 1], [s, 1, 1], [s + w, 0, 1]); }
      const pts = mark.map(([s, ...o]) => [(s % 1 + 1) % 1, ...o]).sort((a, b) => a[0] - b[0]).filter((m, i, l) => m[2] || !l.some((o) => o[2] && abs(o[0] - m[0]) < small * 3)); // 裂口、错开处旁边不留别的点
      const rows = [[y0, B, bi, -1, .34], [y0 + min(.05, H * .16), B, bi, 0, .84], [y0 + H * r(.42, .62), M, 0, 1, 1], [y1 - min(.05, H * .16), U, ui, 0, 1.05], [y1, U, ui, -1, .42]], creep = r(.10, .17) * mix(.3, 1, size), ph = r(0, TAU), ph2 = r(0, TAU), deep = (s) => max(.06, min(1.25, .55 + .55 * sin(s * TAU + ph) + .4 * sin(s * TAU * 3 + ph2))); // 阴线有深有浅，浅的地方上下两层连着
      const grid = rows.map(([y, R, inset, kind, k], q) => pts.map(([s0, crack, , askew]) => {
        const s = s0 + (askew || 0) * (q / 4 - .5) * min(1, H), [x, z] = R.at(s), [a, b] = R.out(s), [, step, slant] = which(s0), wear = kind < 0 ? -creep * deep(s) * r(.85, 1.15) : kind ? r(-.045, .045) * size : r(-.03, .02) * size, d = push + step + wear + inset / 6 - crack * .20 * (kind < 0 ? .5 : 1), h = kind < 0 ? y : y + (kind ? r(-.05, .05) : r(-.03, .03)) * min(1, H * 1.6) + (q === 3 ? slant * step * 2 : 0), px = x + a * d, pz = z + b * d, foot = min(1, .52 + .48 * (y - 41) / .8);
        return { p: [px, min(y1, max(y0, h)) + dip(px, pz), pz], o: [a, q === 3 ? .5 : q === 1 ? -.35 : .05, b], k: (kind < 0 ? mix(.9, k, min(1, deep(s))) : k) * (crack ? .42 : 1) * max(.5, foot) };
      }));
      const t = max(0, min(1, (y0 - 41.5) / 7)), base = soft ? tint(0x8f8270, 0xa39883, t) : tint(0xa48c72, 0xbdab92, t * t * (3 - 2 * t), r(.965, 1.035)), dark = tint(0x786f62, 0x897f70, t);
      for (let q = 0; q < 4; q++) for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length, a = grid[q][i], b = grid[q][j], c = grid[q + 1][j], d = grid[q + 1][i], col = q === 0 ? dark : base; if ((i + q) % 2) { face(a.p, b.p, c.p, col, [a.k, b.k, c.k], [a.o, b.o, c.o], true); face(c.p, d.p, a.p, col, [c.k, d.k, a.k], [c.o, d.o, a.o], true); } else { face(a.p, b.p, d.p, col, [a.k, b.k, d.k], [a.o, b.o, d.o], true); face(b.p, c.p, d.p, col, [b.k, c.k, d.k], [b.o, c.o, d.o], true); } }
      const cap = (row, up) => { const n0 = [0, up ? 1 : -1, 0], kk = up ? .68 : .42; if (!top || !up) { for (const t of triangles(row.map((v) => [v.p[0], v.p[2]]))) face(...t.map((i) => row[i].p), up ? base : dark, [kk, kk, kk], [n0, n0, n0]); return; } const c = up ? U.c : B.c, m = [c[0], y1 + .1 + dip(...c), c[1]]; for (let i = 0; i < pts.length; i++) { const a = row[i], b = row[(i + 1) % pts.length]; face(m, a.p, b.p, base, [1, 1, 1], [n0, n0, n0]); } }; // 上一层缩进去时露出来的台面；悬着的底
      cap(grid[4], true); if (y0 > 41) cap(grid[0], false);
    }
  }
  const main = slices(surface()), egg = (y) => { const e = 1 - ((y - 44) / 2.84) ** 2; return e > .02 ? [ring(Array.from({ length: 40 }, (_, i) => { const a = i / 40 * TAU, w = .9 * sqrt(e), sq = 1 + .10 * abs(sin(2 * a)); return [-19.8 + 2.16 * w * cos(a) * sq, -51 + 1.39 * w * sin(a) * sq]; }))] : []; };
  for (const [cut, Y, seed] of [[main, NECK, 0], [egg, BACK, 1]]) for (let i = 0; i < Y.length - 1; i++) slab(cut, Y[i], Y[i + 1], Y[i + 1] - Y[i] < .3, i === Y.length - 2, seed);
  // 崩下来的石块：四面带棱，堆在脚边。y 由场景照岩盘的高低放
  const blocks = Array.from({ length: low ? 12 : 22 }, (_, i) => { const a = i < 13 ? r(-1.25, 1.5) : r(1.5, 5), g = r(.08, .2) * (i % 5 ? 1 : 2.1), d = 3.45 + r(.0, .75) + g * .4; return { x: min(-15.45 - g * .6, X + d * cos(a)), z: -50 + d * .97 * sin(a), g, turn: r(0, TAU), wide: r(.8, 1.5), tall: r(.4, .85), lean: r(-.45, .45), nip: r(.45, .85), c: tint(0x98826a, 0xa8937a, rnd()) }; });
  const chunk = ({ x, z, g, turn, wide, tall, lean, nip, c }, y) => { const e = [], ca = cos(turn), sa = sin(turn); for (const v of [-.35, 1]) for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = u * g * wide * r(.6, 1.1) * (v > 0 ? nip : 1), q = w * g * r(.6, 1.1) * (v > 0 ? nip : 1); e.push([x + p * ca - q * sa, y + (v > 0 ? 1.7 * tall * g * r(.7, 1.1) + lean * p : v * g), z + p * sa + q * ca]); }
    const m = [x, y + g * .5, z], side = (l) => { const o = l.map((i) => { const q = e[i].map((v, j) => v - m[j]), d = hypot(...q); return q.map((v) => v / d); }), k = l.map((i) => (i < 4 ? .4 : 1)); face(e[l[0]], e[l[1]], e[l[2]], c, [k[0], k[1], k[2]], [o[0], o[1], o[2]]); face(e[l[2]], e[l[3]], e[l[0]], c, [k[2], k[3], k[0]], [o[2], o[3], o[0]]); }; side([4, 5, 6, 7]); for (let i = 0; i < 4; i++) side([i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i]); };
  return { faces: out, blocks, chunk };
}
