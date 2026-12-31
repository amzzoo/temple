// 静山寺 · 九色鹿本生的白模：把地、山、树、石、人、马、车、鹿照 shared/deerking.js 摆好。node scripts/deerking/stage.mjs <模型文件夹> <输出 png> [小|机位名]
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import '../../test/_browser-paths.js';
import { V, I, mul, rot, apply, turn, mesh, settle, reduce } from './sdf.mjs';
import { bones, POSES, J } from './deer.mjs';
import { MEN, horse, crow } from './figures.mjs';
import { Tris, shot, sheet } from './draw.mjs';
const T = await import('../../public/vendor/three.module.min.js'), M = await import('../../shared/deerking.js'), N = await import('../../public/scene3d/deerking-land.js'), C = await import('../../public/scene3d/deerking-car.js'), S = await import('../../public/scene3d/sanchi-hill.js'), K = await import('../../public/scene3d/foguang-kit.js');

const D = Math.PI / 180, where = (x, y, z, yaw = 0, pitch = 0) => mul({ r: I.r, t: [x, y, z] }, mul(rot(0, yaw / D, 0), rot(0, 0, pitch / D)));
// 四条腿踩在斜坡上：照前后蹄下的地，算出要抬多高、俯仰多少
export function stand(x, z, yaw, front = .40, hind = -.68, ground = N.ground) { const f = [Math.cos(yaw), -Math.sin(yaw)], a = ground(x + f[0] * front, z + f[1] * front), b = ground(x + f[0] * hind, z + f[1] * hind), p = Math.atan2(a - b, front - hind); return where(x, a - Math.sin(p) * front, z, yaw, p); }
const seat = bones(POSES.wade), grip = [1, -1].map((s) => apply(seat.head, [.716, 2.050, s * .099]));
export const PLACES = {
  drink: stand(M.DRINK.x, M.DRINK.z, M.DRINK.yaw), wade: where(M.RESCUE.x, M.RESCUE.bed, M.RESCUE.z, M.RESCUE.yaw), stand: stand(M.BOW.x, M.BOW.z, M.BOW.yaw), sleep: stand(M.SLEEP.x, M.SLEEP.z, M.SLEEP.yaw), kneel: stand(M.KING.deer.x, M.KING.deer.z, M.KING.deer.yaw),
};
export const headTop = (pose) => { const B = bones(POSES[pose]); return apply(PLACES[pose], apply(B.head, [.782, 1.945, 0])); };
export const muzzle = (pose) => { const B = bones(POSES[pose]); return apply(PLACES[pose], apply(B.head, [1.10, 1.66, 0])); };
const gy = N.ground, on = (o) => where(o.x, gy(o.x, o.z), o.z, o.yaw);
export const PEOPLE = [['rider', PLACES.wade], ['bow', on(M.BOW.man)], ['king', where(M.KING.x + .05, gy(M.KING.x, M.KING.z) + C.FLOOR, M.KING.z, M.KING.yaw)], ['sick', on(M.KING.man)], ...M.KING.men.map(([x, z, yaw]) => ['guard', on({ x, z, yaw })])];
const f0 = Math.cos(M.KING.yaw), HORSES = [-1, 1].map((s) => stand(M.KING.x + f0 * 2.65, M.KING.z + s * .46, M.KING.yaw, .46, -.70)); // 前胸到轭
const top = headTop('sleep'); export const CROWS = [['look', where(M.DRINK.crow.x, gy(M.DRINK.crow.x, M.DRINK.crow.z) + .60, M.DRINK.crow.z, -.35)], ['peck', where(top[0] + .03, top[1] - .005, top[2], M.SLEEP.yaw + 1.3)]];

const flat = (g) => ({ p: Array.from(g.attributes.position.array), n: Array.from(g.attributes.normal.array), ix: g.index ? Array.from(g.index.array) : Array.from({ length: g.attributes.position.count }, (_, i) => i), uv: g.attributes.uv ? Array.from(g.attributes.uv.array) : null });
const m4 = (m) => { const e = m.elements; return { r: [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]], t: [e[12], e[13], e[14]] }; }, body = (F, h, n) => settle(F, reduce(mesh(F, h), n));
export function compose(dir) {
  const A = new Tris(), stat = {}; A.uv = []; const put = (what, g, m = I, col = .74, kind = 0) => { const c = Array.isArray(col) ? col : [col, col * .985, col * .96]; A.add(g, c, (p) => apply(m, p), (n) => V.unit(turn(m, n)), kind); for (const i of g.ix) A.uv.push(g.uv ? g.uv[i * 2] : 0, g.uv ? g.uv[i * 2 + 1] : 0); const s = (stat[what] ||= { tris: 0, draws: new Set() }); s.tris += g.ix.length / 3; s.draws.add(g); };
  const load = (k) => JSON.parse(fs.readFileSync(`${dir}/${k}.json`));
  put('地', flat(N.terrain()), I, .56); put('水', flat(N.water()), I, [.40, .47, .50], 2);
  for (const [x, z, r, h, seed, lean] of [...N.hills(), ...N.knolls()]) put('山', flat(N.peak({ r, h, seed, lean, detail: seed >= 200 ? .8 : seed < 60 ? 1 : .75 })), { r: I.r, t: [x, gy(x, z) - .25, z] }, .66);
  const b = new K.Batch(); M.STONES.forEach((s, i) => S.boulder(b, s.x, gy(s.x, s.z) + s.r * .16, s.z, s.r, i + 6, [1.25, .8, 1.05], 2)); S.boulder(b, M.DRINK.crow.x, gy(M.DRINK.crow.x, M.DRINK.crow.z) + .10, M.DRINK.crow.z, .62, 3, [1, .82, .9], 2); put('石', flat(b.build()), I, .62);
  const tree = (t, o, s) => { const m = m4(K.place(o.x, gy(o.x, o.z) - .1, o.z, o.x, 0, 0, s)); put('树', t[0], m, .50); put('树', t[1], m, .58, 6); }, big = S.banyan(false), mid = S.bodhi(false), B = [flat(big.trunk), flat(big.leaf)], Q = [flat(mid.trunk), flat(mid.leaf)]; tree(B, M.SHADE, .62); for (const t of M.TREES) tree(Q, t, t.s);
  const deep = load('stand').far; void deep; for (const [pose, m] of Object.entries(PLACES)) { const g = load(pose).near; for (const k of ['coat', 'hoof', 'horn', 'eye']) put('鹿（全用近的一份）', g[k], m, k === 'eye' || k === 'hoof' ? .14 : k === 'horn' ? [1, 1, .99] : .90); }
  const cache = {}, one = (k, n) => (cache[k] ||= body(k === 'rider' ? MEN.rider({ seat: [-.02, 1.27], horns: grip }) : MEN[k](), .0085, n)); for (const [k, m] of PEOPLE) put('人', one(k, k === 'guard' ? 3000 : 7000), m, k === 'guard' ? .72 : .80);
  const H = body(horse(), .014, 7000); for (const m of HORSES) put('马', H, m, .76); put('车', flat(C.chariot()), where(M.KING.x, gy(M.KING.x, M.KING.z), M.KING.z, M.KING.yaw), .70);
  for (const [k, m] of CROWS) put('乌', body(crow(k === 'peck'), .0045, 1800), m, .13); const arms = [flat(C.bow()), flat(C.spear())]; M.KING.men.forEach(([x, z, yaw], i) => put('弓矛', arms[i === 5 ? 0 : i % 2 ? 0 : 1], mul(on({ x, z, yaw }), { r: I.r, t: [.37, i === 5 || i % 2 ? 1.14 : 1.16, -.28] }), .4));
  { const g = new T.CylinderGeometry(.13, .19, 4.2, 9).rotateZ(Math.PI / 2 - .10), o = M.RESCUE.log; put('木', flat(g), where(o.x, M.RIVER.water + .04, o.z, o.yaw), .45); }
  { const g = flat(N.tuft()), W = M.buildDeerKing(); let n = 0; K.reseed(18); for (let i = 0; i < 9000 && n < 1500; i++) { const x = K.span(-54, 54), z = K.span(-27, 30), d = z - M.bank(x); if (d < 1.2 || K.fbm(x * .16 + 9, z * .16 + 3) < .50 + .12 * K.rnd() || Object.values(W.blocks).some((p) => Math.hypot(p[0][0] - x, p[0][1] - z) < 1.3)) continue; put('草', g, m4(K.place(x, N.ground(x, z) - .03, z, i, 0, 0, K.span(.6, 1.25))), .60); n++; } }
  { const g = flat(S.farTree()); K.reseed(41); let n = 0; for (let i = 0; i < 4000 && n < 220; i++) { const x = K.span(-90, 95), z = M.midstream(x) - K.span(15, 40), o = K.fbm(x * .06 + 3, z * .06); if (o < .5) continue; put('远树', g, m4(K.place(x, N.ground(x, z) - .2, z, i, 0, 0, K.span(.28, .55))), .52, 6); n++; } }
  return { tris: A, stat };
}
export const keep = (A) => (t, a, b, c) => { const k = A.m[t]; if (k < 6) return true; const o = t * 6, u = (A.uv[o] * a + A.uv[o + 2] * b + A.uv[o + 4] * c) * 2 % 1 - .5, v = (A.uv[o + 1] * a + A.uv[o + 3] * b + A.uv[o + 5] * c) * 2 % 1 - .5; if (k === 7) return Math.abs(Math.sin((u + .3 * u * (v + .5)) * 46)) > .62 + .5 * (v + .5) - .25; const r = Math.hypot(u, v); return r < .46 && Math.sin(u * 47 + 3 * Math.sin(v * 19)) * Math.sin(v * 43 + 2 * Math.sin(u * 23)) > -.32 + r * 1.1 - .28; };
// 六个机位：到达、第一处近看、第二处、熟睡、王前、回头的横卷。人眼高 1.6，镜头照平常的步行镜头略高
export const VIEWS = { arrive: { eye: [-47.8, 2.45, -17.6], look: [-33.5, .75, -25.2], fov: 46, center: [-26, 0, -18], span: 80 }, rescue: { eye: [-17.6, 1.35, -20.6], look: [-20.8, .45, -27.2], fov: 42, span: 26 }, bow: { eye: [-4.4, 1.75, -9.0], look: [-6.5, .85, -14.4], fov: 46, span: 24 }, sleep: { eye: [5.6, 1.45, -3.9], look: [8.3, .75, -9.4], fov: 44, span: 30 }, king: { eye: [21.6, 1.9, -1.2], look: [28.2, 1.1, -8.4], fov: 52, span: 34 }, scroll: { eye: [6, 7.2, 17.6], look: [5.4, .8, -14], fov: 65, center: [6, 0, -12], span: 100 } };
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [dir, file, mode = ''] = process.argv.slice(2), { tris, stat } = compose(dir), small = mode === '小', only = VIEWS[mode] ? [mode] : Object.keys(VIEWS); let sum = 0; for (const [k, s] of Object.entries(stat)) { console.log(k, Math.round(s.tris), '面，不同的几何', s.draws.size); sum += s.tris; } console.log('合计', Math.round(sum));
  console.log('嘴离水面', (muzzle('drink')[1] - M.RIVER.water).toFixed(3), '米；角上握点', grip.map((q) => q.map((v) => +v.toFixed(2))));
  sheet(file, only.map((k) => shot(tris, { ...VIEWS[k], w: small ? 620 : 1000, h: small ? 372 : 600, ss: small ? 1 : 2, sun: [-.45, .62, .52], sm: small ? 2200 : 4000, keep: keep(tris), fog: .0052, aoR: k === 'scroll' ? .8 : .3, fill: .50, sky: [[.72, .77, .81], [.90, .90, .88]] })), only.length > 1 ? 2 : 1);
}
