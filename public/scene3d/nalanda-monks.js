// 静山寺 · 那烂陀寺院里的几位比丘：经行、井边打水观水、洗钵（#788）。只算数，不碰 three；画在 bhikkhu.js（现有的比丘，动作也是现有的）。
// 依据：寄归传卷三「經行……直去直來唯遵一路」、卷二「知事苾芻，晨旦井邊觀水，無蟲得用」。站在哪里、几秒一轮是设计。照挂钟算，各人看到的一样。
// 他们不是访客，也不是走道上那一队僧人（shared/monks.js）；不挡路、点不到。
import { ease } from './bhikkhu-motion.js';
import { BENCH, POT, RINSE, WELLSIDE, place, pullPose, rinsePose } from './bhikkhu-acts.js';
import { chain, stand, still, turn, walk, with_ } from './bhikkhu-play.js';
import { WELL } from './vihara-life.js';

const dyed = [{ robe: [.235, .088, .042], skirt: [.150, .056, .030] }, { robe: [.265, .120, .042], skirt: [.190, .070, .034] }, { robe: [.215, .076, .036], skirt: [.140, .050, .027] }];
const A = { kind: 'open', face: { old: 1, age: 1 }, tone: [.285, .150, .084], ...dyed[0] }, B = { kind: 'work', face: { young: 1, age: 0 }, tone: [.290, .142, .076], ...dyed[1] }, C = { kind: 'work', face: { age: .55, brow: 1 }, tone: [.225, .106, .056], ...dyed[2] };
export const MONKS = [A, B, C, { ...A, face: { young: -.4, age: .4, brow: .5 }, tone: [.255, .122, .066], ...dyed[1] }, { ...C, face: { young: .5, age: .3 }, tone: [.270, .134, .074], ...dyed[0] }];
const SET = ['pot', 'bowl', 'ladle', 'towel', 'stool'];
export const THINGS = ['bucket', 'rope', 'tail', 'rope', ...SET, ...SET];

// courts：[{ side, z, x0 }]（院门中点，side 1 东 −1 西）；第一座院有三位，第二座两位。height(x, z)：地面多高
export function createPlay([one, two], height) {
  const at = (c, X, Z, yaw = 0) => { const x = c.side * (c.x0 + X), z = c.z + c.side * Z; return { x, z, y: height(x, z) + .02, yaw: yaw + (c.side < 0 ? Math.PI : 0) }; }, H = (x, z) => height(x, z) + .02;
  const pace = (c, Z) => { const a = at(c, 3.6, Z), b = at(c, 10.8, Z), go = walk([[a.x, a.z], [b.x, b.z]], .6, { height: H }), back = walk([[b.x, b.z], [a.x, a.z]], .6, { height: H }), y = go.end.yaw; return chain([go.part, stand(go.end, y, 2), turn(go.end, y, y + Math.PI - .001, 4.6, true), stand(go.end, y + Math.PI - .001, 1), back.part, stand(back.end, y - Math.PI, 2), turn(back.end, y - Math.PI, y - .001, 4.6, true), stand(back.end, y - .001, 1)]); };
  const n = WELLSIDE.strokes, pull = n * WELLSIDE.pull, W = at(one, WELL[0] - WELLSIDE.z, WELL[1], Math.PI / 2), here = (s) => stand(W, W.yaw, s);
  // 放下去、停一停、拉上来，低头看水里有没有虫，再放
  const well = chain([with_(here(pull + 1), (p, t, s) => pullPose(p, n * (1 - t / s))), with_(here(2.4), (p) => pullPose(p, 0)), with_(here(pull + 2), (p, t, s) => pullPose(p, n * t / s)), with_(here(11), (p, t, s) => { const o = pullPose(p, n), k = ease(0, 1.4, t) * (1 - ease(s - 1.6, s, t)); return { ...o, fore: o.fore - .03 * k, pelvis: [o.pelvis[0] + .10 * k, ...o.pelvis.slice(1)] }; })]);
  const wash = (c, X, Z) => { const tub = at(c, X, Z), yaw = 1.8 + (c.side < 0 ? Math.PI : 0), s = Math.sin(yaw), k = Math.cos(yaw), x = tub.x - (POT[0] * k + POT[2] * s), z = tub.z - (-POT[0] * s + POT[2] * k); return { tub, seat: { x, z, y: H(x, z), yaw } }; };
  const p1 = pace(one, -7.4), p2 = two && pace(two, 6.6), w1 = wash(one, 10.4, -5.6), w2 = two && wash(two, 11.4, -6.2);
  const rinse = (w, t) => { const c = rinsePose(w.seat, t % RINSE, t), on = (m) => (m ? place(w.seat, m) : null); return [{ pose: c, seen: 1, sit: .9 }, [place(w.tub, still(0, 0, 0)), on(c.hold.bowl), on(c.hold.ladle), on(c.hold.towel), on(BENCH)]]; };
  return (t) => {
    const b = well.at(t % well.whole), h = b.pose.hold, on = (m) => (m ? place(b.pose, m) : null), [c, set] = rinse(w1, t), [e, more] = two ? rinse(w2, t + 23) : [c, set.map(() => null)];
    return { monks: [p1.at(t % p1.whole), b, c, two ? p2.at((t + 17) % p2.whole) : { ...c, seen: 0 }, two ? e : { ...c, seen: 0 }], things: [on(h.bucket), on(h.rope), on(h.tail), on(h.slack), ...set, ...more] };
  };
}
