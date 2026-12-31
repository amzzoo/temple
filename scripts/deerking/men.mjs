// 静山寺 · 九色鹿本生的人：摆姿势、减面、打包。node scripts/deerking/men.mjs <工作文件夹>（先跑 people.py）→ public/models/deerking-{drown,king,guard}.bin
// 姿势在人自己的坐标里写：脸朝 +Z，左手是 +X。手、脚给目标，上臂、大腿由两节骨头解出来。存档时转成朝 +X，和鹿、马一样。
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { V, I, mul, rot, apply, turn, reduce } from './sdf.mjs';
import { bones as deerBones, POSES as DEER, onHead } from './deer.mjs';
import { quat } from './clips.mjs';
import { pack } from './pack.mjs';
const { sin, cos, PI, max, min, hypot, acos } = Math, U = V.unit;
const axis = (u, a) => { const [x, y, z] = u, c = cos(a), s = sin(a), t = 1 - c; return { r: [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c], t: [0, 0, 0] }; };
const aim = (a, b) => { a = U(a); b = U(b); const c = V.cross(a, b), l = V.len(c); return l < 1e-6 ? I : axis(V.mul(c, 1 / l), Math.atan2(l, V.dot(a, b))); };
const frame = (d, n) => { const x = U(d), z = U(V.sub(n, V.mul(x, V.dot(n, x)))), y = V.cross(z, x); return { r: [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]], t: [0, 0, 0] }; }, T3 = (m) => ({ r: [m.r[0], m.r[3], m.r[6], m.r[1], m.r[4], m.r[7], m.r[2], m.r[5], m.r[8]], t: [0, 0, 0] });

// P：{ hips: 胯在哪里, tilt: 胯的转动 [前俯, 左转, 侧倾], spine, chest, neck, head: 同上（相对上一根）, handL/R: { at 手腕, to 手指朝哪边, palm 掌心朝哪边, pole 肘往哪边, curl 握几成 }, footL/R: { at 脚踝, yaw, pitch, pole 膝往哪边 } }
export function solve(M, P) {
  const J = Object.fromEntries(M.bones.map(([n, , x, y, z]) => [n, [x, y, z]])), up = Object.fromEntries(M.bones.map(([n, u]) => [n, u])), G = {}, at = {}; const put = (n, g) => { G[n] = g; at[n] = up[n] ? V.add(at[up[n]], turn(G[up[n]], V.sub(J[n], J[up[n]]))) : P.hips; }, R = (a = [0, 0, 0]) => rot(...a);
  put('hips', R(P.tilt)); for (const n of ['spine', 'chest', 'neck', 'head']) put(n, mul(G[up[n]], R(P[n])));
  const two = (a, b, c, goal, pole, sw = I) => { const A = at[a], l1 = V.len(V.sub(J[b], J[a])), l2 = V.len(V.sub(J[c], J[b])); let d = V.sub(goal, A), l = min(V.len(d), (l1 + l2) * .998); d = U(d); const k = acos(max(-1, min(1, (l1 * l1 + l * l - l2 * l2) / (2 * l1 * l)))), p = U(V.sub(pole, V.mul(d, V.dot(pole, d)))), mid = V.add(A, V.add(V.mul(d, cos(k) * l1), V.mul(p, sin(k) * l1))), end = V.add(A, V.mul(d, l)); const base = mul(sw, I); G[a] = mul(aim(turn(base, V.sub(J[b], J[a])), V.sub(mid, A)), base); at[b] = mid; G[b] = mul(aim(turn(G[a], V.sub(J[c], J[b])), V.sub(end, mid)), G[a]); at[c] = end; return V.len(V.sub(goal, end)); };
  const off = []; for (const S of ['L', 'R']) {
    const s = S === 'L' ? 1 : -1, h = P['hand' + S], f = P['foot' + S]; put('clav' + S, mul(G.chest, rot(0, 0, s * (h.shrug || 0)))); put('arm' + S, I); off.push(two('arm' + S, 'fore' + S, 'hand' + S, h.at, h.pole, G.chest));
    const d0 = V.sub(J['fing' + S], J['hand' + S]), across = V.sub(J['thumb' + S], J['hand' + S]); let n0 = U(V.cross(d0, across)); if (n0[0] * s > 0) n0 = V.mul(n0, -1); const H = h.to ? mul(frame(h.to, h.palm), T3(frame(d0, n0))) : G['fore' + S]; // 掌心在站着时朝里
    // 前臂跟着手腕转一半，不拧成麻花
    G['hand' + S] = H; const c = h.curl || 0, hinge = U(V.cross(d0, n0)); at['fing' + S] = V.add(at['hand' + S], turn(H, V.sub(J['fing' + S], J['hand' + S]))); G['fing' + S] = mul(H, axis(hinge, c * 1.25)); at['tips' + S] = V.add(at['fing' + S], turn(G['fing' + S], V.sub(J['tips' + S], J['fing' + S]))); G['tips' + S] = mul(H, axis(hinge, c * 2.7)); at['thumb' + S] = V.add(at['hand' + S], turn(H, V.sub(J['thumb' + S], J['hand' + S]))); G['thumb' + S] = mul(H, axis(U(d0), -s * c * .5));
    put('thigh' + S, I); off.push(two('thigh' + S, 'shin' + S, 'foot' + S, f.at, f.pole || [s * .12, 0, 1], G.hips)); G['foot' + S] = rot(f.pitch || 0, (f.yaw ?? s * 10), 0);
  }
  return { G, at, off: max(...off) };
}
const turnX = { r: [0, 0, 1, 0, 1, 0, -1, 0, 0], t: [0, 0, 0] }, toX = (p) => [p[2], p[1], -p[0]]; // +Z → +X
export function store(M, P) { const { G, at, off } = solve(M, P), q = [], C = (g) => mul(mul(turnX, { r: g.r, t: [0, 0, 0] }), T3(turnX)); for (const [n, u] of M.bones) q.push(...quat(u ? mul(T3(C(G[u])), C(G[n])).r : C(G[n]).r)); const r = (v) => Math.round(v * 1e4) / 1e4; if (off > .03) console.log('  够不到', off.toFixed(3)); return { t: toX(at.hips).map(r), q: q.map(r) }; }

// ---- 各人的姿势 ----
// 骑在鹿背上：坐的地方、角上握的两点都从鹿在水里的姿势算出来（鹿朝 +x 的坐标 → 人朝 +Z 的坐标）
const B = deerBones(DEER.wade), D = (bone, p) => { const q = apply(B[bone], p); return [-q[2], q[1], q[0]]; }, seat = D('chest', [.10, 1.265, 0]), grip = [1, -1].map((s) => D('head', onHead([.722, 1.992, -s * .096])));
const kneel = (f, y = .055) => ({ footL: { at: [.12, y, f - .47], yaw: 4, pitch: 158, pole: [.1, -1, .9] }, footR: { at: [-.12, y, f - .47], yaw: -4, pitch: 158, pole: [-.1, -1, .9] } });
const stand = (w = .11, o = {}) => ({ footL: { at: [w, .075, o.lz || .02], yaw: 14 }, footR: { at: [-w, .075, o.rz ?? -.05], yaw: -16 } });
const SIT = { footL: { at: [.135, .075, .43], yaw: 12, pole: [.25, .6, 1] }, footR: { at: [-.135, .075, .40], yaw: -12, pole: [-.25, .6, 1] } };
const hang = (s, z = .06, o = .27, y = .80) => ({ at: [s * o, y, z], to: [s * .05, -1, .18], palm: [-s, 0, .1], pole: [s * .5, 0, -1], curl: .25 });
const joined = (y, z, up = 1) => ({ handL: { at: [.030, y, z], to: [-.05, up, .35], palm: [-1, 0, 0], pole: [.9, -.7, -.2] }, handR: { at: [-.030, y, z], to: [.05, up, .35], palm: [1, 0, 0], pole: [-.9, -.7, -.2] } });
const POSES = {
  drown: {
    ride: { hips: V.add(seat, [0, .085, -.02]), tilt: [22, 0, 0], spine: [12, 0, 0], chest: [8, 0, 0], neck: [-8, 14, 0], head: [-18, 20, 6], handL: { at: V.add(grip[0], [.028, -.045, -.055]), to: [-.35, .55, .75], palm: [-.8, .1, .35], pole: [1, -.8, 0], curl: .95, shrug: 14 }, handR: { at: V.add(grip[1], [-.028, -.045, -.055]), to: [.35, .55, .75], palm: [.8, .1, .35], pole: [-1, -.8, 0], curl: .95, shrug: 14 }, footL: { at: V.add(seat, [.235, -.60, -.10]), pitch: 30, yaw: 6, pole: [.55, .1, 1] }, footR: { at: V.add(seat, [-.235, -.60, -.10]), pitch: 30, yaw: -6, pole: [-.55, .1, 1] } },
    down: { hips: [0, .37, -.26], tilt: [84, 0, 0], spine: [20, 0, 0], chest: [10, 0, 0], neck: [-6, 0, 0], head: [34, 0, 0], handL: { at: [.17, .045, .52], to: [-.12, -.06, 1], palm: [0, -1, 0], pole: [1, .15, -.4], curl: .06, shrug: 10 }, handR: { at: [-.17, .045, .52], to: [.12, -.06, 1], palm: [0, -1, 0], pole: [-1, .15, -.4], curl: .06, shrug: 10 }, ...kneel(-.02) },
    up: { hips: [0, .315, -.33], tilt: [10, 0, 0], spine: [8, 0, 0], chest: [6, 0, 0], neck: [-6, 0, 0], head: [-16, 0, 0], ...joined(1.02, .20), ...kneel(-.02) },
    shield: { hips: [0, .90, 0], tilt: [8, -8, 0], spine: [10, -4, 0], chest: [12, -4, 0], neck: [14, 6, 0], head: [16, 12, 0], handR: { at: [-.090, 1.44, .30], to: [.55, .8, -.05], palm: [.35, -.1, -1], pole: [-.8, -.8, .1], curl: .10 }, handL: { at: [.05, 1.06, .24], to: [-1, .1, .2], palm: [0, .15, -1], pole: [.9, -.6, -.2], curl: .3 }, ...stand(.10) },
    shame: { hips: [0, .89, 0], tilt: [10, 6, 0], spine: [14, 2, 0], chest: [14, 2, 0], neck: [18, -6, 0], head: [20, -6, 0], ...joined(1.16, .30, .9), ...stand(.10) },
  },
  king: { // 坐在车上的高座：座面离脚凳半米，腰直，两脚平放
    halt: { hips: [0, .60, 0], tilt: [-2, 4, 0], spine: [2, 4, 0], chest: [0, 6, 2], neck: [4, -4, 0], head: [8, -8, 0], handR: { at: [-.34, .98, .40], to: [-.12, .85, .45], palm: [-.1, -.35, 1], pole: [-.8, -1, -.2], curl: .06 }, handL: { at: [.20, .70, .36], to: [-.15, -.25, 1], palm: [0, -1, -.1], pole: [1, -.1, -.4], curl: .35 }, ...SIT },
    hear: { hips: [0, .60, 0], tilt: [3, 0, 0], spine: [4, 0, 0], chest: [4, 0, 0], neck: [8, 0, 0], head: [10, 2, 3], handR: { at: [-.20, .70, .37], to: [.15, -.25, 1], palm: [0, -1, -.1], pole: [-1, -.1, -.4], curl: .35 }, handL: { at: [.20, .70, .36], to: [-.15, -.25, 1], palm: [0, -1, -.1], pole: [1, -.1, -.4], curl: .35 }, ...SIT },
  },
  guard: {
    spear: { hips: [0, .915, 0], tilt: [0, -4, 0], spine: [2, 0, 0], chest: [0, 0, 0], neck: [2, 4, 0], head: [2, 6, 0], handR: { at: [-.275, 1.17, .30], to: [.25, .12, 1], palm: [1, 0, -.2], pole: [-.7, -1, -.2], curl: .92 }, handL: hang(1), ...stand(.12) },
    bow: { hips: [0, .910, 0], tilt: [2, 8, 0], spine: [2, 4, 0], chest: [2, 0, 0], neck: [4, -6, 0], head: [6, -8, 0], handL: { at: [.285, .86, .22], to: [.0, -.75, .65], palm: [-1, 0, 0], pole: [.6, 0, -1], curl: .92 }, handR: hang(-1, .10, .24, .83), ...stand(.13, { lz: .10, rz: -.10 }) },
    honor: { hips: [0, .905, 0], tilt: [6, 0, 0], spine: [6, 0, 0], chest: [6, 0, 0], neck: [6, 0, 0], head: [10, 0, 0], ...joined(1.20, .24), ...stand(.10) },
    drive: { hips: [0, .52, 0], tilt: [4, 0, 0], spine: [6, 0, 0], chest: [4, 0, 0], neck: [0, 6, 0], head: [0, 8, 0], handL: { at: [.10, .78, .42], to: [-.1, .1, 1], palm: [-1, 0, 0], pole: [.8, -1, -.3], curl: .9 }, handR: { at: [-.10, .78, .42], to: [.1, .1, 1], palm: [1, 0, 0], pole: [-.8, -1, -.3], curl: .9 }, footL: { at: [.12, .075, .42], yaw: 8, pole: [.2, .6, 1] }, footR: { at: [-.12, .075, .40], yaw: -8, pole: [-.2, .6, 1] } }, // 坐在车前的小板上
  },
};
export const GRIP = { spear: ['guard', 'spear', 'R'], bow: ['guard', 'bow', 'L'], drive: ['guard', 'drive', 'L'] };
export { POSES as MEN_POSES };
// ---- 减面：每一块各自减，颜色、份量从最近的原来那一点拿 ----
const LEAVE = { drown: { near: 11000, mid: 4600, far: 1700 }, king: { near: 13500, mid: 6200, far: 2300 }, guard: { near: 9000, mid: 4200, far: 1500 } }, SHARE = { body: .50, eye: 0, lash: 0, hair: .08, bun: .02, dhoti: .20, sash: .06, tail: .02, shawl: .10, crown: .15, gem: .04, necklace: .05, pendant: .01, bangle: .05, ring: .012, turban: .22, tunic: .19, cuff: .025, hem: .035, garland: .13, ribbon: .02, knot: .03 };
export function thin(M, lod, who) {
  const byName = new Map(); for (const q of M.parts) { const k = q.name + q.kind, o = byName.get(k) || { ...q, p: [], n: [], c: [], ix: [], bone: [] }, b = o.p.length / 3; for (const e of ['p', 'n', 'c', 'bone']) for (const v of q[e]) o[e].push(v); for (const i of q.ix) o.ix.push(i + b); byName.set(k, o); }
  const list = [...byName.values()], sum = list.reduce((s, q) => s + (SHARE[q.name] ?? .02), 0), eye = M.eye, out = [];
  for (const q of list) {
    if (q.name === 'lash' && lod !== 'near' || q.name === 'eye' && lod === 'far') continue; let m = q; const want = q.name === 'eye' ? (lod === 'near' ? 280 : 90) : q.name === 'lash' ? 1e9 : Math.round(LEAVE[who][lod] * (SHARE[q.name] ?? .02) / sum);
    if (q.ix.length / 3 > want) {
      const keep = q.name === 'body' ? (x, y, z) => { const d = hypot(x - eye[0], y - eye[1] + .03, z - eye[2]), e = hypot(Math.abs(x) - .031, y - eye[1], z - eye[2]); return 1 + 26 * Math.exp(-((d / .085) ** 4)) + 90 * Math.exp(-((e / .022) ** 4)) + (Math.abs(x) > .44 && y > .8 ? 7 : 0); } : undefined, r = weldReduce(q, want, keep), G = new Map(), H = .012, key = (x, y, z) => `${Math.floor(x / H)},${Math.floor(y / H)},${Math.floor(z / H)}`;
      for (let i = 0; i < q.p.length; i += 3) { const k = key(q.p[i], q.p[i + 1], q.p[i + 2]); if (!G.has(k)) G.set(k, []); G.get(k).push(i / 3); }
      m = { ...q, p: r.p, ix: r.ix, n: [], c: [], bone: [] }; const fn = normals(r); for (let i = 0; i < r.p.length; i += 3) { const [x, y, z] = [r.p[i], r.p[i + 1], r.p[i + 2]], near = []; for (let R = 1; R < 5 && !near.length; R++) { const a = Math.floor(x / H), b = Math.floor(y / H), c = Math.floor(z / H); for (let u = -R; u <= R; u++) for (let v = -R; v <= R; v++) for (let w = -R; w <= R; w++) for (const j of G.get(`${a + u},${b + v},${c + w}`) || []) near.push([hypot(q.p[j * 3] - x, q.p[j * 3 + 1] - y, q.p[j * 3 + 2] - z) + (fn[i] * q.n[j * 3] + fn[i + 1] * q.n[j * 3 + 1] + fn[i + 2] * q.n[j * 3 + 2] < 0 ? .02 : 0), j]); } near.sort((a, b) => a[0] - b[0]); const j = near[0][1]; m.n.push(...q.n.slice(j * 3, j * 3 + 3)); m.c.push(...q.c.slice(j * 3, j * 3 + 3)); m.bone.push(q.bone[j]); }
    } out.push(m);
  } return out;
}
const normals = (m) => { const n = new Float64Array(m.p.length); for (let t = 0; t < m.ix.length; t += 3) { const [a, b, c] = [m.ix[t] * 3, m.ix[t + 1] * 3, m.ix[t + 2] * 3], u = [0, 1, 2].map((k) => m.p[b + k] - m.p[a + k]), v = [0, 1, 2].map((k) => m.p[c + k] - m.p[a + k]), f = V.cross(u, v); for (const i of [a, b, c]) for (let k = 0; k < 3; k++) n[i + k] += f[k]; } return n; };
function weldReduce(q, want, keep) { const id = new Map(), p = [], ix = [], to = []; for (let i = 0; i < q.p.length; i += 3) { const k = [q.p[i], q.p[i + 1], q.p[i + 2]].map((v) => Math.round(v * 2e4)).join(); if (!id.has(k)) { id.set(k, p.length / 3); p.push(q.p[i], q.p[i + 1], q.p[i + 2]); } to.push(id.get(k)); } for (let i = 0; i < q.ix.length; i += 3) { const [a, b, c] = [to[q.ix[i]], to[q.ix[i + 1]], to[q.ix[i + 2]]]; if (a !== b && b !== c && a !== c) ix.push(a, b, c); } return reduce({ p, ix }, want, keep); }
const swing = (a) => { const o = new Array(a.length); for (let i = 0; i < a.length; i += 3) { o[i] = a[i + 2]; o[i + 1] = a[i + 1]; o[i + 2] = -a[i]; } return o; };
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) for (const who of (process.argv[3] || 'drown,king,guard').split(',')) {
  const M = JSON.parse(fs.readFileSync(path.join(process.argv[2], `man-${who}.json`))), out = (n) => new URL(`../../public/models/${n}`, import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), id = M.bones.map((b) => b[0]);
  console.log(who); const poses = Object.fromEntries(Object.entries(POSES[who]).map(([k, P]) => [k, store(M, P)])), grips = {}; for (const [k, [w, p, S]] of Object.entries(GRIP)) if (w === who) { const { at } = solve(M, POSES[who][p]); grips[k] = toX(V.mix(at['fing' + S], at['tips' + S], .5)).map((v) => +v.toFixed(3)); }
  { const M2 = M, out2 = []; for (const [k, P] of Object.entries(POSES[who])) { const { G, at } = solve(M2, P), low = {}, J = Object.fromEntries(M2.bones.map(([n, , x, y, z]) => [n, [x, y, z]])); for (const q of M2.parts) if (q.name === 'body') for (let i = 0; i < q.p.length / 3; i++) { const b = q.bone[i].reduce((a, c) => (c[1] > a[1] ? c : a))[0], y = V.add(at[b], turn(G[b], V.sub(q.p.slice(i * 3, i * 3 + 3), J[b])))[1]; low[b] = min(low[b] ?? 9, y); } out2.push(k + ' 头 ' + low.head.toFixed(2) + ' 手 ' + min(low.tipsL, low.fingL).toFixed(2) + ' 膝 ' + min(low.shinL, low.thighL).toFixed(2) + ' 脚 ' + low.footL.toFixed(2)); } console.log('  最低处', out2.join('；')); }
  const lods = ['near', 'mid', 'far'].map((l) => thin(M, l, who).map((q) => ({ ...q, p: swing(q.p), n: swing(q.n) }))); pack(out(`deerking-${who}.bin`), { bones: M.bones.map(([n, u, x, y, z]) => [n, u ? id.indexOf(u) : -1, z, y, -x]), extra: { poses, grips, eye: toX(M.eye) } }, lods);
}
