// 静山寺 · 婆罗浮屠的窄廊里镜头放在哪里（#778）。廊只有 1.75 到 2 米宽，照平常那样往后拉六米多，一转头就钻进墙里。
// 所以在廊里、阶梯上，镜头只沿着廊（或阶梯）往前往后退，左右不出廊的边，拐角处贴着里角走；人往哪边看，镜头就偏过去看那边的墙，人还在画面里。
// 出了廊到平台、圆台，慢慢换回平常的镜头。纯函数加一点缓动，测试在 test/borobudur-scene.test.js。
import { GALLERIES, DECK, ROUNDS, WAY, elevation } from '../shared/borobudur.js';

const PI = Math.PI, OUT = 53.2, IN = 26.3, HALF = WAY.half - .16, SIDE = .27, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ring = (d) => GALLERIES.find((g) => d <= g.out + .02 && d >= g.in - .02);
// 站在这里，镜头可以往哪几个方向退、各退得了多远：[ux, uz, 多远, 横着的边从多少到多少（以世界座标计）]；不在窄处回传 null
export function ways(x, z) {
  const ax = Math.abs(x), az = Math.abs(z), d = Math.max(ax, az), t = Math.min(ax, az), out = [], g = ring(d);
  if (t < WAY.half + .05 && d < OUT && d > IN) { const s = Math.sign(ax > az ? x : z) || 1; for (const q of [1, -1]) out.push({ x: ax > az ? s * q : 0, z: ax > az ? 0 : s * q, far: q > 0 ? OUT + 4 - d : d - IN + 2.5, lo: -HALF, hi: HALF, stair: true }); }
  if (g) { const m = g.out - SIDE, n = g.in + SIDE; // 沿着廊：在哪一面，就有哪两个方向；墙角两面都算
    if (ax >= g.in - .02) for (const q of [1, -1]) out.push({ x: 0, z: q, far: m - z * q, lo: x > 0 ? n : -m, hi: x > 0 ? m : -n });
    if (az >= g.in - .02) for (const q of [1, -1]) out.push({ x: q, z: 0, far: m - x * q, lo: z > 0 ? n : -m, hi: z > 0 ? m : -n }); }
  return out.length ? out : null;
}
// 点在不在廊或阶梯里（离墙留一点）；外面的平台、里面的圆台都是空的
export function free(x, z, pad = .12) {
  const ax = Math.abs(x), az = Math.abs(z), d = Math.max(ax, az), t = Math.min(ax, az); return (t <= WAY.half - pad && d < OUT + 6 && d > IN - 3) || GALLERIES.some((g) => d <= g.out - pad && d >= g.in + pad) || d > DECK.in + .3 || d < 25.6;
}
// 拉回最近的廊里
function hold(p) {
  if (free(p.x, p.z)) return p; const ax = Math.abs(p.x), az = Math.abs(p.z), d = Math.max(ax, az), t = Math.min(ax, az); let best = null, gap = 1e9;
  for (const g of GALLERIES) { const q = clamp(d, g.in + SIDE * .7, g.out - SIDE * .7), e = Math.abs(q - d); if (e < gap) { gap = e; best = q; } } if (t - HALF < gap && d > IN - 3) { const s = (v, w) => Math.sign(w || 1) * Math.min(Math.abs(w), HALF); if (ax < az) p.x = s(0, p.x); else p.z = s(0, p.z); return p; }
  if (ax >= az) { p.x = Math.sign(p.x || 1) * best; if (az > ax - .01) p.z = Math.sign(p.z || 1) * best; } else p.z = Math.sign(p.z || 1) * best; return p;
}

// 两点之间隔着墙：先往转弯的那一点走（同一道廊是墙角，阶梯进廊是正中的路口）。看得过去就回传 null
export function around(a, b) {
  let clear = true; for (let i = 1; i < 9 && clear; i++) clear = free(a.x + (b.x - a.x) * i / 9, a.z + (b.z - a.z) * i / 9, .1); if (clear) return null;
  const far = (p) => Math.max(Math.abs(p.x), Math.abs(p.z)), near = (p) => Math.min(Math.abs(p.x), Math.abs(p.z)), A = ring(far(a)), B = ring(far(b)), g = B || A; if (!g) return null; const m = (g.out + g.in) / 2;
  if (A !== B) { const s = B ? a : b; if (near(s) > WAY.half) return null; return Math.abs(s.x) > Math.abs(s.z) ? { x: Math.sign(s.x) * m, z: 0 } : { x: 0, z: Math.sign(s.z) * m }; }
  const onX = Math.abs(a.x) > Math.abs(a.z), p = onX ? a : b, q = onX ? b : a; return { x: Math.sign(p.x) * m, z: Math.sign(q.z) * m };
}

// 圆台的走道：里面高一层。照平常往里退，台边会把人挡掉；改成顺着走道往旁边绕，绕到刚好不进高的那一层，再偏头看访客想看的那一边。
// 正中的阶梯前面往外看不绕（里面就是阶梯，是空的）；往里看、顺着走道看，平常的镜头就好，回传 null
export function terrace(feet, yaw, pitch, dist, was = null) {
  const r = Math.hypot(feet.x, feet.z), k = r > ROUNDS[1].out - .1 && r < 22 ? 1 : r > ROUNDS[2].out - .1 && r < 15.6 ? 2 : 0; if (!k) return null;
  const lim = ROUNDS[k].out + .32, ux = feet.x / r, uz = feet.z / r, rad = Math.sin(yaw) * ux + Math.cos(yaw) * uz, tan = -Math.sin(yaw) * uz + Math.cos(yaw) * ux, l = clamp(dist, 1.8, 5), low = clamp((lim * lim - r * r - l * l) / (2 * r * l), -1, 1); // rad：镜头往外多少；tan：往顺时针那边多少
  if (rad >= low || Math.min(Math.abs(feet.x), Math.abs(feet.z)) < .9 && rad < -.86) return null;
  const side = was?.round && Math.abs(tan) < .3 ? was.round : tan < 0 ? -1 : 1, t = side * Math.sqrt(1 - low * low), dx = low * ux - t * uz, dz = low * uz + t * ux, eye = { x: feet.x + dx * l, z: feet.z + dz * l }, back = Math.atan2(dx, dz), turn = clamp(wrap(yaw - back), -1.2, 1.2) * .5, y = elevation(eye.x, eye.z);
  eye.y = y + clamp(1.75 + l * Math.tan(clamp(pitch, -.4, .7)) * .8, .8, 4); const f = back + Math.PI + turn, aim = { x: eye.x + Math.sin(f) * l, z: eye.z + Math.cos(f) * l }; return { eye, at: { ...aim, y: feet.y + 1.4 - clamp((pitch - .155) * .5, -.4, .4) * l }, way: { round: side } };
}

// 理想的位置：feet 是人站的地方（脚下的高 y），yaw、pitch、dist 照访客自己转的
export function spot(feet, yaw, pitch, dist, was = null) {
  const list = ways(feet.x, feet.z); if (!list) return terrace(feet, yaw, pitch, dist, was); const ox = Math.sin(yaw), oz = Math.cos(yaw); let w = null, top = -9;
  for (const q of list) { const c = q.x * ox + q.z * oz, room = clamp((q.far - .6) / 1.8, 0, 1), v = c - .8 * (1 - room) + (was && was.x === q.x && was.z === q.z ? .22 : 0) - (q.stair && ring(Math.max(Math.abs(feet.x), Math.abs(feet.z))) ? .12 : 0); if (v > top) { top = v; w = q; } }
  const cos = Math.max(0, w.x * ox + w.z * oz), l = Math.min(clamp(Math.min(dist, w.stair ? 4.6 : 5.4) * (.52 + .48 * cos), 1.7, 6), Math.max(1, w.far)), back = Math.atan2(w.x, w.z), turn = wrap(yaw - back); // turn：看的方向和廊差多少
  // 横着：看左墙就靠右墙；不看墙就在人身后略偏一点，看得到前面的路
  const across = w.x ? 'z' : 'x', here = feet[across], bias = clamp(across === 'x' ? ox : oz, -1, 1) * 1.1, mid = (w.lo + w.hi) / 2, aside = clamp((here * .35 + mid * .65) + bias, w.lo, w.hi);
  const eye = { x: w.x ? feet.x + w.x * l : aside, z: w.x ? aside : feet.z + w.z * l }; hold(eye);
  const ground = elevation(eye.x, eye.z), slope = (feet.y - ground) / Math.max(1, l), tall = clamp(1.42 + l * Math.tan(clamp(pitch, -.5, .7)) * .8, .55, 2.45); eye.y = ground + tall + Math.max(0, slope) * .15;
  const look = clamp(turn, -1.15, 1.15) * .62, ahead = back + PI + look, up = clamp(-(pitch - .155) * .55, -.4, .5); // 往人那边看，再偏向他看的那面墙；镜头压低就是抬头看天
  const e = Math.hypot(feet.x - eye.x, feet.z - eye.z), aim = { x: eye.x + Math.sin(ahead) * e, z: eye.z + Math.cos(ahead) * e }, k = Math.abs(look) > .02 ? .35 : 1, at = { x: aim.x * (1 - k) + feet.x * k, z: aim.z * (1 - k) + feet.z * k, y: feet.y + 1.28 + up * e };
  return { eye, at, way: w };
}

// 每一格：c 是平常的镜头（会改），focus 是人；回传看向哪里，不在窄处、已经换好了就回传 null
export function createView() {
  let k = 0, eye = null, at = null, way = null, last = null; const out = { x: 0, y: 0, z: 0 };
  return (c, focus, lift, { yaw, pitch, dist }, soar = 0, ms = performance.now()) => {
    const dt = last === null ? 1 : Math.min(.2, Math.max(0, (ms - last) * .001)); last = ms; const feet = { x: focus.x, z: focus.z, y: focus.y - lift }, want = soar > .06 ? null : spot(feet, yaw, pitch, dist, way), first = k === 0;
    k = clamp(k + (want ? dt / .45 : -dt / .6), 0, 1); if (!eye && !want) { k = 0; return null; } if (k === 0) { eye = at = way = null; return null; }
    if (want) { way = want.way; if (!eye || Math.hypot(eye.x - want.eye.x, eye.z - want.eye.z) > 14) { eye = { ...want.eye }; at = { ...want.at }; if (first && dt >= .2) k = 1; } else { const go = { ...want.eye, ...around(eye, want.eye) }, a = Math.min(1 - Math.exp(-dt * 7), 11 * dt / (Math.hypot(go.x - eye.x, go.z - eye.z) || 1)), /* 一秒最多挪 11 米 */ b = 1 - Math.exp(-dt * 11); for (const q of ['x', 'y', 'z']) { eye[q] += (go[q] - eye[q]) * a; at[q] += (want.at[q] - at[q]) * b; } hold(eye); eye.y = Math.max(eye.y, elevation(eye.x, eye.z) + .5); } } else { at.x = focus.x; at.y = focus.y - lift + 1.28; at.z = focus.z; }
    const s = k * k * (3 - 2 * k); c.x += (eye.x - c.x) * s; c.y += (eye.y - c.y) * s; c.z += (eye.z - c.z) * s; out.x = focus.x + (at.x - focus.x) * s; out.y = focus.y + (at.y - focus.y) * s; out.z = focus.z + (at.z - focus.z) * s; return out;
  };
}
