// 静山寺 · 婆罗浮屠（约 830 年）的画面（#778）。位置和尺寸只从 shared/borobudur.js 读；依据、哪些是设计见 docs/sutra/places/borobudur.md。
// 塔身 borobudur-body.js、浮雕 borobudur-relief.js、重复的件 borobudur-pieces.js、外面的地 borobudur-land.js、光和材质 borobudur-look.js、廊里的镜头 borobudur-view.js、挑着画 borobudur-cull.js；这里只管摆在哪里、先后、天什么时候亮。
// 不放像：龛里、漏孔塔里只有一点光；两位比丘（右绕）在 borobudur-monks.js，看不到大家时不画。
import * as T from '../vendor/three.module.min.js';
import { DECK, FLIGHTS, FOOT, GALLERIES, LIONS, MAIN, ROUNDS, STUPA, WAY, elevation, footOf, land, stupasOn } from '../shared/borobudur.js';
import { BANDSPEC, CREST, JAMB, NICHE_H, bandSide, base, court, terraces, turn } from './borobudur-body.js';
import { createBhikkhus } from './bhikkhu.js';
import { MONKS, THINGS, FLAT, play } from './borobudur-monks.js';
import * as P from './borobudur-pieces.js';
import * as C from './borobudur-carve.js';
import * as N from './borobudur-land.js';
import * as L from './borobudur-look.js';
import { bake } from './borobudur-relief.js';
import { createCull } from './borobudur-cull.js';
import { createView } from './borobudur-view.js';
import { pick } from './borobudur-kit.js';
import { smooth, rnd, reseed } from './foguang-kit.js';
import { pacer } from './warm.js';
import { distances } from './grounded.js';

export const RELIEF = '/textures/borobudur-relief.webp';
const PI = Math.PI, at = (k, d, t) => [[d, t], [-t, d], [-d, -t], [t, -d]][k], put = (x, y, z, r = 0, s = 1) => new T.Matrix4().makeRotationY(r).scale(new T.Vector3(...[s, s, s].flat().slice(0, 3))).setPosition(x, y, z);

// ---- 重复的件摆在哪里 ----
export function places() {
  const out = { niche: [], finial: [], lattice: [], square: [], gate: [], makara: [], lion: [], spout: [] };
  BANDSPEC.forEach((b, i) => { for (let k = 0; k < 4; k++) {
    const n = b.count / 2, s = NICHE_H[i], w = 1.1 * s, t0 = JAMB + .25 + w, t1 = b.niche - (i ? 1.02 * s : .86) - .12 - w, step = (t1 - t0) / (n - 1), y = b.y0 + b.ledge, tag = i;
    for (const h of [1, -1]) for (let j = 0; j < n; j++) { const t = t0 + j * step, [x, z] = at(k, b.niche, h * t); out.niche.push({ m: put(x, y, z, turn(k), i ? s : [.84, s, s]), tag, k }); /* 第一道栏后面就是廊，龛浅一点，不能穿过去 */ if (j) { const [u, v] = at(k, b.niche - CREST - .32, h * (t - step / 2)); out.finial.push({ m: put(u, b.y0 + b.top, v, turn(k), i ? .92 : 1), tag, k }); } }
    { const [x, z] = at(k, b.niche - CREST - .32, b.niche - CREST - .32); out.finial.push({ m: put(x, b.y0 + b.top, z, turn(k), 1.25), tag, k }); }
    const [x, z] = at(k, i ? b.foot : DECK.in + .06, 0); out.gate.push({ m: put(x, i ? b.y0 : GALLERIES[0].y, z, turn(k)), tag, k });
    if (i) for (const h of [1, -1]) { const [u, v] = at(k, b.foot + .29, h * 1.62); out.makara.push({ m: put(u, b.y0 - .04, v, turn(k) - h * PI / 2, [.84, .84, .7]), tag, k }); } // 门柱脚下的 Makara，贴着墙、背对着门
    if (i < 4) out.spout.push({ m: put(...((c) => [c[0], b.y0 + b.ledge - .22, c[1]])(at(k, b.foot + .02, b.foot + .02)), turn(k) - PI / 4), tag, k }); // 墙角的滴水兽
  } });
  ROUNDS.forEach((r, i) => stupasOn(r).forEach((a, j) => { const x = r.at * Math.cos(a), z = r.at * Math.sin(a), s = footOf(i); out[i === 2 ? 'square' : 'lattice'].push({ m: put(x, r.y, z, -a + j * 5 * PI / 6, s) /* 每座转几格，石块不会一样 */, tag: 5 + i, spot: { x, z, r: STUPA.bell * s + .1, y0: r.y + .7, y1: r.y + STUPA.h * s } }); }));
  for (const [f, i] of [[FLIGHTS[0], 0], [FLIGHTS[1], 1], [FLIGHTS[2], 2]]) for (let k = 0; k < 4; k++) for (const h of [1, -1]) { const [x, z] = at(k, f.a1 - .5, h * (WAY.half + .035 + WAY.wall) / 2), rise = (f.y1 - f.y0) / (f.a1 - f.a0); out.makara.push({ m: put(x, f.y0 + rise * .5 + .72, z, turn(k), [.86, .9, 1.02]), tag: -1 - i, k }); }
  for (const l of LIONS) out.lion.push({ m: put(l.x, l.y, l.z, Math.atan2(-Math.cos(l.yaw), Math.sin(l.yaw)) || 0, l.s), tag: -1 }); return out;
}
// 镜头在第几道廊里（正中的阶梯前后看得穿，不算）：-1 是不在
export function inside(x, y, z) { const d = Math.max(Math.abs(x), Math.abs(z)), t = Math.min(Math.abs(x), Math.abs(z)); return t < 3 ? -1 : GALLERIES.findIndex((g) => d < g.out + .05 && d > g.in - .05 && y < g.y + 2.6 && y > g.y); }
// 站得越高，天越亮（0 到 1）
export const morning = (y) => { const S = [[-13, 0], [0, .02], [DECK.y, .12], [GALLERIES[0].y, .20], [GALLERIES[1].y, .34], [GALLERIES[2].y, .46], [GALLERIES[3].y, .58], [ROUNDS[0].y, 1]]; for (let i = 1; i < S.length; i++) if (y < S[i][0]) { const [a, p] = S[i - 1], [b, q] = S[i]; return p + (q - p) * Math.max(0, (y - a) / (b - a)); } return 1; };

// 接触暗（#787，grounded.js）：每一层的地面离这一层的墙脚多远；墙里、墙头是负的，不压暗。阶梯口不算墙，两边的矮墙另外算
export function footing(x, z) {
  const ax = Math.abs(x), az = Math.abs(z), m = Math.max(ax, az), t = Math.min(ax, az), r = Math.hypot(x, z), G = GALLERIES, out = (a) => Math.hypot(Math.max(ax - a, 0), Math.max(az - a, 0)), way = t < 1.845;
  let side = 3; for (const f of FLIGHTS.slice(0, 3)) if (m > f.a0 - .3 && m < f.a1 + 3) { const o = Math.max(0, m - f.a1), q = t < WAY.half + .035 ? 3 : t < 1.845 ? 0 : t - 1.845; side = Math.min(side, m <= f.a1 && t >= WAY.half + .035 && way ? -1 : Math.hypot(o, q)); }
  if (side < 0) return side; const wall = (v) => (way ? side : Math.min(v, side));
  if (m > FOOT.d + .28) return wall(out(FOOT.d + .28)); if (m > DECK.out + .92) return wall(out(DECK.out + .92)); if (m > BANDSPEC[0].foot + .1) return wall(out(BANDSPEC[0].foot + .1));
  for (let i = 0; i < 4; i++) { if (m > G[i].out) return -1; if (m > G[i].in) return Math.min(G[i].out - m, t < 1.2 ? 3 : out(G[i].in)); }
  if (m > ROUNDS[0].out + 1.84) return -1; const rim = t < 1.2 ? 3 : ROUNDS[0].out + 1.84 - m; for (const v of [ROUNDS[1].out + .1, ROUNDS[2].out + .1, MAIN.r + .45]) if (r > v) return Math.min(rim, t < 1.2 ? 3 : r - v); return -1;
}
const STANDING = [...ROUNDS.flatMap((o, k) => stupasOn(o).map((a) => ({ x: Math.cos(a) * o.at, z: Math.sin(a) * o.at, r: STUPA.foot * footOf(k) }))), ...LIONS.filter((l) => l.y === 0).map((l) => { const o = Math.abs(l.x) > Math.abs(l.z) !== l.s > 1; /* 大的一对脸对脸，长边沿着墙；小的朝外 */ return { x: l.x, z: l.z, hx: (o ? .55 : .37) * l.s, hz: (o ? .37 : .55) * l.s }; })];

export async function buildScene({ scene, renderer, lowPower, signal, first, more }) {
  signal?.throwIfAborted(); const pause = pacer(signal), root = new T.Group(); root.name = 'borobudur'; let mat = null, relief = null, gone = false, fogs = null, shed = null;
  const old = { background: scene.background, fog: scene.fog, onBeforeRender: scene.onBeforeRender }, kept = renderer && { on: renderer.shadowMap.enabled, type: renderer.shadowMap.type, auto: renderer.shadowMap.autoUpdate, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure };
  const free = () => { root.removeFromParent(); root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.name === 'sky' || o.name === 'mist') o.material.dispose(); if (o.isLight) o.shadow?.dispose(); }); mat?.dispose(); shed?.dispose(); relief?.dispose(); relief = null; Object.assign(scene, old); delete scene.userData.ground; if (kept) { Object.assign(renderer.shadowMap, { enabled: kept.on, type: kept.type, autoUpdate: kept.auto }); renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure; } };
  try {
    mat = L.materials(lowPower); const { U } = mat, ORDER = { sky: 4, soil: 2, court: 1, mist: 6 }; await pause();
    const still = (o, late = 0) => { o.renderOrder = ORDER[o.name] ?? (/leaf|grove|grass/.test(o.name) ? 1 : 0); o.updateMatrix(); o.matrixAutoUpdate = false; if (late) o.userData.late = late; root.add(o); return o; };
    const solid = (name, g, m, cast = true, late = 0) => { const o = new T.Mesh(g, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; return still(o, late); };

    // ---- 光：定好以后只改强弱和颜色 ----
    const sun = new T.DirectionalLight(0xffc790, 0), air = new T.HemisphereLight(0xffffff, 0xffffff, 2); sun.target.position.set(0, 14, 0); sun.position.copy(L.SUN).multiplyScalar(140).add(sun.target.position); sun.castShadow = true; sun.shadow.mapSize.set(lowPower ? 2048 : 4096, lowPower ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; sun.shadow.radius = 1.4;
    Object.assign(sun.shadow.camera, { left: -78, right: 78, top: 30, bottom: -32, near: 20, far: 300 }); sun.shadow.camera.updateProjectionMatrix(); root.add(sun, sun.target, air);
    if (renderer) { Object.assign(renderer.shadowMap, { enabled: true, type: T.PCFShadowMap, autoUpdate: false, needsUpdate: true }); renderer.toneMapping = T.ACESFilmicToneMapping; }
    scene.background = null; scene.fog = new T.FogExp2(0x808898, L.DENSE); scene.userData.ground = { elevation, pads: [], flights: [], light: { dir: L.SUN.toArray(), cast: 0, soft: .16 } }; const cast = scene.userData.ground.light; scene.add(root);

    // ---- 天、地、塔身 ----
    still(L.sky(U, lowPower)); solid('soil', await pause.run(N.terrain(lowPower)), mat.soil, false); solid('court', court().build(), mat.stone, false); await pause(); solid('base', base().build(), mat.stone); await pause();
    const bands = BANDSPEC.map(() => []); for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) { bands[i][k] = solid(`band${i}${k}`, bandSide(i, k).build(), mat.stone); await pause(); } solid('terraces', terraces(lowPower).build(), mat.stone); await pause(); solid('main', P.mainStupa(lowPower).translate(0, ROUNDS[2].y, 0), mat.stone); await pause();

    // 镜头不钻进去的实心处：各层台、五道墙带（廊里另有自己的镜头）、中央大塔
    const solids = [], box = (x0, x1, z0, z1, y0, y1) => solids.push({ x0, x1, y0, y1, z0, z1 }), square = (d, y0, y1) => box(-d, d, -d, d, y0, y1); square(FOOT.d + .2, -3, FOOT.y - .02); square(DECK.out + .7, -3, DECK.y - .02); for (const b of BANDSPEC.slice(0, 4)) { const o = b.foot + .1, n = b.back, t = b.y0 + b.ledge, q = b.niche - .2; for (const [a, h] of [[o, t], [q, b.y0 + b.top]]) { box(n, a, -a, a, -3, h); box(-a, -n, -a, a, -3, h); box(-a, a, n, a, -3, h); box(-a, a, -a, -n, -3, h); } } square(27.4, -3, ROUNDS[0].y - .02);
    for (const [r, y0, y1] of [[ROUNDS[1].out - .1, 0, ROUNDS[1].y - .02], [ROUNDS[2].out - .1, 0, ROUNDS[2].y - .02], [7.7, ROUNDS[2].y, ROUNDS[2].y + 1.5], [5.2, ROUNDS[2].y, ROUNDS[2].y + 7.4], [3, ROUNDS[2].y, ROUNDS[2].y + 9.6]]) for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * PI / 2; box(-r * Math.cos(a), r * Math.cos(a), -r * Math.sin(a), r * Math.sin(a), y0, y1); }

    // ---- 天亮、眼睛适应 ----
    const cull = createCull(U.peek.value), view = createView(), hue = (k, c) => L.TINT[k](U.dawn.value, c); let day = 0, eye = 0, last = null, high = 0, ring = -1, stand = 99; const show = {}; for (let k = -1; k < 4; k++) show[k] = Object.assign((tag) => k < 0 || tag === k || tag === k + 1, { key: k });
    const paint = () => { const d = day; U.dawn.value = d; hue('haze', U.haze.value); scene.fog.color.copy(U.haze.value); hue('sky', air.color); hue('ground', air.groundColor); hue('east', U.east.value); const up = smooth(.45, 1, d); const M = L.MOOD; sun.intensity = M.key * up; air.intensity = 1.55 + (M.air - 1.55) * d; U.lamp.value = 1.25 + (M.lamp - 1.25) * d; cast.cast = .72 * up; if (renderer) renderer.toneMappingExposure = (1.50 + (M.exposure - 1.50) * d) * (1 + (.12 + .26 * d) * eye); };
    const monks = createBhikkhus({ monks: MONKS, things: THINGS, play, lowPower, flat: FLAT, bounce: [.20, .17, .13] }); root.add(monks.group);
    const place3d = {
      root, npcs: monks.group, sun, solids, pitch: .03, far: 420, view,
      floor: (x, z) => { const y = elevation(x, z); return y + (Math.hypot(x, z) < ROUNDS[1].out && y > stand + .3 ? .7 : 0); }, // 人在低一层的圆台上往外看，镜头在后面高一层：抬高一点，不让台边挡住人

      update(tms, focus) {
        monks.update(tms, focus);
        const dt = last === null ? 9 : Math.min(.25, Math.max(0, (tms - last) * .001)); last = tms; U.tick.value = tms * .001 % 3600; if (relief && U.done.value < 1) U.done.value = Math.min(1, U.done.value + dt * 1.6);
        if (focus) { U.peek.value.set(focus.x, focus.y, focus.z, 1); const y = stand = elevation(focus.x, focus.z), in_ = inside(focus.x, y + 1, focus.z); if (focus.y < y + 3.5) high = Math.max(high, morning(y)); eye += ((in_ < 0 ? 0 : 1) - eye) * (1 - Math.exp(-dt / .9)); day += (high - day) * (1 - Math.exp(-dt / 3.2)); if (dt > 8 || high - day < .002) day = high; } else U.peek.value.w = 0; paint();
      },
      get carved() { return U.done.value === 1; }, get dawn() { return day; }, set dawn(v) { day = high = v; paint(); }, cull,
      dispose() { gone = true; monks.dispose(); free(); },
    };
    const seen = (camera) => { const p = camera.matrixWorld.elements, all = !!renderer?.shadowMap.needsUpdate; ring = inside(p[12], p[13], p[14]); for (let i = 0; i < 5; i++) for (const o of bands[i]) o.visible = all || ring < 0 || i === ring || i === ring + 1; cull.run(camera, show[ring], all); if (fogs) fogs.visible = ring < 0; /* 廊里没有雾 */ };
    scene.onBeforeRender = (_r, _s, camera) => { if (camera.isPerspectiveCamera) seen(camera); }; paint(); first?.(place3d); await pause();
    if (renderer) bake(renderer, RELIEF, pause, signal).then((t) => { if (!t) return; if (gone) return t.dispose(); relief = t; U.relief.value = t.texture; }, (e) => { if (!signal?.aborted) console.warn('[borobudur] 浮雕没有载好：', e); });

    // ---- 重复的件 ----
    const where = places(), make = async (name, own, opt, late = 0) => { const geo = pick(name, own), near = geo(false); await pause(); const far = geo(true); await pause(); for (const o of cull.add(name, { near, far, material: mat.stone, items: where[name], ...opt })) still(o, late); await pause(); };
    const K = lowPower ? .55 : 1, holes = { beyond: 15 * K, cut: mat.stoneCut, shadow: 'near' }; await make('gate', C.gate, { beyond: 34 * K }); await make('niche', C.niche, { beyond: 17 * K }); await make('lattice', C.lattice, holes); await make('square', (far) => C.lattice(far, true), holes); await make('finial', P.finial, { beyond: 14 * K }); await make('lion', C.lion, { beyond: 20 * K }); await make('makara', C.makara, { beyond: 14 * K }); await make('spout', C.spout, { beyond: 16 * K }); more?.();

    // ---- 草木、雾 ----
    const plan = N.planting(lowPower), many = (name, g, m, list, late, q = 1) => { const o = new T.InstancedMesh(g, m, list.length); o.name = name; reseed(list.length); list.forEach(([x, y, z, s], i) => o.setMatrixAt(i, put(x, y, z, rnd() * 6.283, [s, s * (.85 + .3 * rnd()), s]))); o.castShadow = false; o.receiveShadow = q > 0; o.computeBoundingSphere(); return still(o, late); }; await pause();
    for (const k of [0, 1]) { const g = N.palm(lowPower, k); many('palm-leaf' + k, g.leaf, mat.leaf, plan.palm[k], 120, 0); many('palm-bark' + k, g.bark, mat.bark, plan.palm[k], 120, 0); await pause(); }
    many('grove', N.grove(lowPower), mat.leaf, plan.grove, 260, 0); many('grass', N.tuft(), mat.leaf, plan.grass, 60, 1); await pause();
    reseed(9); { const n = lowPower ? 10 : 22; fogs = still(L.mist(U, Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI + .35, r = 118 + 34 * (i % 3) + 14 * rnd(), x = Math.cos(a) * r, z = Math.sin(a) * r, h = 10 + 4 * rnd(), w = 85 + 45 * rnd(), q = (u) => land(x + u * w * z / r, z - u * w * x / r); return [x, land(x, z) + h * .38, z, w, h, [q(-.5), q(-.167), q(.167), q(.5)]]; })), 400); } // 三圈，贴着地：椰子的梢在雾上面
    const feet = await pause.run(distances({ x0: -78, x1: 78, z0: -78, z1: 78 }, footing, STANDING, lowPower ? 512 : 1024)); U.feet.value = feet.map; U.feetAt.value = feet.area; U.footing.value = 1; shed = feet.map;
    if (renderer) renderer.shadowMap.needsUpdate = true; return place3d;
  } catch (e) { gone = true; free(); throw e; }
}
