// 静山寺 · 九色鹿的动作，烤成一格一格的四元数：长跪 ↔ 起身、水里蹬腿、喝完水绕一圈回来。
// 绕圈那一段先定每只蹄踩在地上的哪一点，再倒推腿的角度：踩着地的那段时间，蹄在地上一动不动，不会滑。
import { V, I, mul, rot, apply, turn } from './sdf.mjs';
import { bones, chain, settleLeg, POSES, J, TREE } from './deer.mjs';
import { DRINK, land } from '../../shared/deerking.js';
const { sin, cos, PI, max, min, floor, atan2, abs } = Math, smooth = (a, b, v) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const quat = (r) => { const t = r[0] + r[4] + r[8]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(r[7] - r[5]) / s, (r[2] - r[6]) / s, (r[3] - r[1]) / s, s / 4]; } else if (r[0] > r[4] && r[0] > r[8]) { const s = Math.sqrt(1 + r[0] - r[4] - r[8]) * 2; q = [s / 4, (r[1] + r[3]) / s, (r[2] + r[6]) / s, (r[7] - r[5]) / s]; } else if (r[4] > r[8]) { const s = Math.sqrt(1 + r[4] - r[0] - r[8]) * 2; q = [(r[1] + r[3]) / s, s / 4, (r[5] + r[7]) / s, (r[2] - r[6]) / s]; } else { const s = Math.sqrt(1 + r[8] - r[0] - r[4]) * 2; q = [(r[2] + r[6]) / s, (r[5] + r[7]) / s, s / 4, (r[3] - r[1]) / s]; } return q; };
const T3 = (r) => [r[0], r[3], r[6], r[1], r[4], r[7], r[2], r[5], r[8]], inv = (m) => { const r = T3(m.r); return { r, t: V.mul(turn({ r }, m.t), -1) }; };
// 骨头的矩阵（绕站立时的关节转）→ 每根骨头相对上一根的四元数、胯在哪里
export function local(B, tree = TREE, at = J) { const q = []; for (const [n, up] of tree) q.push(...quat(up ? mul({ r: T3(B[up].r), t: [0, 0, 0] }, { r: B[n].r, t: [0, 0, 0] }).r : B[n].r)); const [n0] = tree[0]; return { t: apply(B[n0], at[n0]), q }; }
export const pose = (p) => local(bones(p));
const lerpPose = (a, b, t) => { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { if (k === 'put') continue; if (k === 'root') { const A = a.root || { at: [0, 0, 0], rot: [0, 0, 0] }, B = b.root || { at: [0, 0, 0], rot: [0, 0, 0] }; o.root = { at: V.mix(A.at, B.at, t), rot: V.mix(A.rot, B.rot, t) }; continue; } const A = a[k] || [], B = b[k] || []; o[k] = [0, 1, 2].map((i) => mix(A[i] || 0, B[i] || 0, t)); } return o; };

// 长跪 → 起身：先伸右前蹄踩稳，身子抬起来，再收左膝。后蹄一直踩在原处
export const UP = { ...POSES.stand, neck2: [0], head: [-4], put: { ...POSES.stand.put, fetL: [.42, .115], fetR: [.30, .115], fetHL: POSES.kneel.put.fetHL, fetHR: POSES.kneel.put.fetHR } };
export function rise(n = 22) {
  const out = [], K = POSES.kneel; for (let i = 0; i <= n; i++) {
    const t = i / n, s = smooth(.22, .95, t), p = lerpPose(K, UP, s), put = { fetHL: K.put.fetHL, fetHR: K.put.fetHR }; p.neck = [mix(K.neck[0], UP.neck[0], s) + 9 * sin(PI * smooth(.1, .8, t))];
    for (const [S, a, b] of [['R', .04, .40], ['L', .42, .80]]) { const k = smooth(a, b, t), f0 = K.put['fet' + S], f1 = UP.put['fet' + S]; put['fet' + S] = [mix(f0[0], f1[0], k) , mix(f0[1], f1[1], k) + .16 * sin(PI * k)]; const kn = K.put['knee' + S], w = smooth(a, a + .16, t); if (w < .3) put['knee' + S] = kn; for (const [b0, base] of [['arm', K['arm' + S][0]], ['elbow', K['elbow' + S][0]], ['knee', K['knee' + S][0]]]) p[b0 + S] = [mix(base, 0, smooth(a, b + .15, t))]; }
    p.put = put; out.push({ ...pose(p), fix: { kneel: 1 - smooth(.15, .6, t) } }); } return out;
}
// 水里走：腿一前一后慢慢划，身子由外面那一层上下浮
export function wade(n = 24) { const out = [], W = POSES.wade; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, put = {}, p = { ...W }; for (const [k, ph, x, y] of [['fetL', 0, .42, .22], ['fetR', PI, .30, .22], ['fetHL', PI * 1.5, -.62, .15], ['fetHR', PI * .5, -.62, .15]]) put[k] = [x + .20 * cos(a + ph), y + .11 * max(-.6, sin(a + ph))]; p.kneeL = p.kneeR = [-34]; p.armL = p.armR = [24]; p.elbowL = p.elbowR = [-8]; p.put = put; p.tail = [24 + 5 * sin(a), 8 * sin(a)]; out.push({ ...pose(p), fix: {} }); } return out; }

// settleLeg 只在腿的平面里试角度，还让着一点自然的弯度，蹄会差三四厘米；这里从它的答案出发，连往旁边斜的那一度一起算到准
function exact(p, want) {
  const put = p.put, o = { ...p }; delete o.put; const B0 = bones(o), S = (k) => k.slice(-1);
  for (const [k, names] of Object.entries(chain)) { const { turns } = settleLeg(p, k[0] === 'H' ? B0.hip : B0.chest, names, put); names.slice(0, 3).forEach((n, i) => { o[n] = [turns[i], ...(o[n] || []).slice(1)]; }); }
  let miss = 0; for (const [k, names] of Object.entries(chain)) {
    const f = names[3], w = want[f], at = [J[f][0], J[f][1], J[f][2]], q = [o[names[0]][0], o[names[1]][0], o[names[2]][0], o[names[0]][2] || 0], start = q.slice(), foot = (v) => { o[names[0]] = [v[0], o[names[0]][1] || 0, v[3]]; o[names[1]] = [v[1], ...o[names[1]].slice(1)]; o[names[2]] = [v[2], ...o[names[2]].slice(1)]; return apply(bones(o)[f], at); };
    for (let r = 0; r < 12; r++) { const a = foot(q), e = V.sub(w, a); if (V.len(e) < 2e-4) break; const C = q.map((_, i) => { const v = q.slice(); v[i] += .05; return V.mul(V.sub(foot(v), a), 20); }), A = [0, 1, 2].map((i) => [0, 1, 2].map((j) => C.reduce((t, c) => t + c[i] * c[j], 0) + (i === j ? 1e-7 : 0))), y = solve3(A, e); q.forEach((_, i) => { q[i] += max(-12, min(12, V.dot(C[i], y))); }); } void start; { const d = V.len(V.sub(w, foot(q))); if (d > .004 && globalThis.TRACE) console.log(k, 'miss', d.toFixed(3), q.map((v) => v.toFixed(0)).join(), 'from', start.map((v) => v.toFixed(0)).join(), w.map((v) => v.toFixed(2)).join()); miss = max(miss, d); }
    const u = w[1], M = bones(o)[names[2]].r, z = atan2(M[3], M[0]) * 180 / PI; o[f] = [u > .07 && u < .13 ? -z : p[f]?.[0] ?? -12]; void S;
  } return [o, miss];
}
const solve3 = (A, b) => { const d = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]), D = d(A); return [0, 1, 2].map((k) => d(A.map((r, i) => r.map((v, j) => (j === k ? b[i] : v)))) / D); };
// 四条腿踩在斜坡上：照前后蹄下的地算要抬多高、俯仰多少（和 deerking-deer.js 的 stand 同一条）
export function stance(x, z, yaw, front = .40, hind = -.68) { const f = [cos(yaw), -sin(yaw)], a = land(x + f[0] * front, z + f[1] * front), b = land(x + f[0] * hind, z + f[1] * hind), p = atan2(a - b, front - hind); return mul({ r: I.r, t: [x, a - sin(p) * front, z] }, mul(rot(0, yaw * 180 / PI, 0), rot(0, 0, p * 180 / PI))); }
export const LOOP = { R: 2.0, speed: .60, fps: 12, beat: 1.05, hold: .62 }; // 圈的半径、快慢、一步多久、踩着地占几成
export function stroll() {
  const { R, speed, fps, beat, hold } = LOOP, len = 2 * PI * R, ease = 1.4, time = len / speed + ease, N = Math.round(time * fps), s = (t) => { const v = speed; if (t < 0) return 0; if (t < ease) return v * (t * t / 2 / ease); if (t > time) return len; if (t > time - ease) return len - v * ((time - t) ** 2) / 2 / ease; return v * (t - ease / 2); };
  const cx = DRINK.x - sin(DRINK.yaw) * R, cz = DRINK.z - cos(DRINK.yaw) * R, at = (t) => { const a = s(t) / R, yaw = DRINK.yaw + a; return { x: cx + sin(yaw) * R, z: cz + cos(yaw) * R, yaw }; }; // 往左手边绕：右边那一圈有一半在水里
  const body = (t) => { const p = at(t); return stance(p.x, p.z, p.yaw); }, D = POSES.drink.put, home = { fetL: [...D.fetL, J.fetL[2]], fetR: [...D.fetR, -J.fetL[2]], fetHL: [...D.fetHL, J.fetHL[2]], fetHR: [...D.fetHR, -J.fetHL[2]] }, mid = { fetL: .37, fetR: .37, fetHL: -.65, fetHR: -.65 }, phase = { fetHL: 0, fetL: .25, fetHR: .5, fetR: .75 }, foot = {};
  for (const k of Object.keys(home)) { // 每只蹄的脚印：[离地, 落地, 踩在哪里]。第一个、最后一个就是喝水时站的地方
    const M0 = body(0), M1 = body(time), first = apply(M0, home[k]), last = apply(M1, home[k]), L = [{ on: -9, at: first }]; let u = .25 + phase[k] * beat; for (; u + beat * (1 - hold) < time + .15; u += beat) { const on = u + beat * (1 - hold), M = body(min(time, on + beat * hold / 2)), w = apply(M, [mid[k], home[k][1], home[k][2]]); L.push({ off: u, on, at: w }); }
    if (V.len(V.sub(L.at(-1).at, last)) > .01) { const e = L.at(-1); if (e.on > time - .55) e.at = last; else L.push({ off: e.on + beat * hold, on: e.on + beat, at: last }); } for (const q of L) { const lift = k[3] === 'H' ? .12 : .115; q.at = [q.at[0], land(q.at[0], q.at[2]) + lift, q.at[2]]; } L[0].at = first; L.at(-1).at = last; foot[k] = L;
  }
  const end = max(...Object.values(foot).map((l) => l.at(-1).on || 0), time), n = Math.ceil(end * fps), out = []; let slip = 0; const prev = {}; let miss = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / fps, M = body(min(t, time)), back = inv(M), go = smooth(0, ease, t) * smooth(end, end - ease, t), p = { neck: [-4 * go + 2.2 * go * sin(t / beat * 4 * PI)], neck2: [0, -6 * go], head: [-2 * go], tail: [6, 9 * sin(t * 2.1)], earL: [0, 14 * max(0, sin(t * 1.3))], earR: [0, -14 * max(0, sin(t * 1.3 + 2))], root: { at: [0, -.022 * go - .012 * go * (1 + sin(t / beat * 4 * PI)), 0], rot: [1.2 * go * sin(t / beat * 2 * PI), 0, 0] }, put: {} };
    for (const [k, L] of Object.entries(foot)) {
      let a = L[0], b = null; for (const q of L) { if (q.on <= t) a = q; else if (q.off !== undefined && q.off <= t) b = q; } const u = b ? (t - b.off) / (b.on - b.off) : 0, e = smooth(0, 1, u), w = b ? V.add(V.mix(a.at, b.at, e), [0, (k[3] === 'H' ? .11 : .13) * sin(PI * u) ** 1.2, 0]) : a.at, q = apply(back, w), S = k.slice(-1), hind = k[3] === 'H'; if (!b && prev[k]?.a === a) slip = max(slip, V.len(V.sub(w, prev[k].w))); prev[k] = { a: b ? null : a, w };
      p.put[k] = [q[0], q[1]]; const first = (hind ? 'thigh' : 'arm') + S, J0 = J[first], side = atan2(-(q[2] - J[k][2]), J0[1] - q[1]) * 180 / PI, f = sin(PI * u); p[first] = [hind ? 14 * f : 16 * f, 0, side]; if (hind) { p['stifle' + S] = [-30 * f]; p['hock' + S] = [22 * f]; } else { p['elbow' + S] = [10 * f]; p['knee' + S] = [-52 * f]; }
    }
    const want = {}; for (const k of Object.keys(foot)) want[k] = apply(back, prev[k].w); const [o, off] = exact(p, want); miss = max(miss, off); const c = at(min(t, time)); out.push({ ...pose(o), fix: {}, m: [M.t[0], M.t[1], M.t[2], ...quat(M.r)] }); void c;
  } console.log('绕一圈', end.toFixed(1), '秒，', n + 1, '格；踩着地的蹄最多动了', slip.toFixed(4), '米；骨头转出来的蹄离该踩的地方最多', miss.toFixed(4), '米'); return out;
}
// 走完一圈接回喝水：四蹄站在原处，头抬着
export const LOOKUP = { neck: [0], neck2: [0], head: [0], tail: [6], root: { at: [0, 0, 0], rot: [0, 0, 0] }, put: POSES.drink.put };
void abs; void floor;
