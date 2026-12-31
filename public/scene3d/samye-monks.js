// 静山寺 · 桑耶寺（吐蕃）的两位（#785）：年轻的一位右绕乌孜大殿，到东门前合掌躬身；年长的一位在译经洲北边捧着梵夹，慢慢走着看。只算数，不碰 three；画在 bhikkhu.js、bhikkhu-tang.js。
// 绕寺转经、在桑耶译经见后世的书；八世纪吐蕃僧人的衣没有查到：绛色厚毛料的披单斜过前胸、搭上左肩，里面的衣、鞋都是设计；不画黄帽、尖帽（那是后来的）。见 docs/sutra/figures/scene-people.md 第 13 节。
// 停在哪里、几秒一轮是设计；殿一直在绕的人右手边。照挂钟算，各人看到的一样。
import { ease } from './bhikkhu-motion.js';
import { chain, stand, turn, walk, with_ } from './bhikkhu-play.js';
import { bookPose, clasped, greet, place } from './bhikkhu-acts.js';
import { LANDS, elevation } from '../shared/samye.js';

const OVER = [.112, .034, .024];
export const MONKS = [
  { kind: 'tang', over: OVER, size: .99, face: { young: 1, width: .5, long: -.7 }, tone: [.84, .72, .66], robe: [.34, .32, .50], skirt: [1.05, .50, .46] },       // 右绕
  { kind: 'tang', over: OVER.map((v) => v * .82), size: 1.01, face: { old: 1, width: .1, long: .3 }, tone: [.78, .66, .60], robe: [.30, .28, .44], skirt: [.95, .45, .42] }, // 看经
];
export const THINGS = ['folio'], FLAT = true;
const H = Math.PI / 2, height = elevation;

// ---- 右绕：从东门的石阶前往南、往西、往北绕一圈回来 ----
const E = 27, R = 21.3, STOP = { x: E, z: 0, y: 0 };
const ring = walk([[E, 0], [E, 14.6], [R, R], [-R, R], [-R, -R], [16.4, -R], [E, -12], [E, 0]], .52, { round: 1.2, bowed: .20, height });
const hail = with_(stand(STOP, -H, 14), (p, t) => greet(clasped(p), ease(3, 5.6, t) * (1 - ease(8, 11, t))));
const circling = chain([hail, ...[turn(STOP, -H, -H * 2, 3), turn(STOP, -H * 2, -H * 4, 4.6, true), ring.part, turn(STOP, 0, -H, 3)].map((p) => with_(p, (q) => clasped(q)))]);

// ---- 看经：译经洲门前的空地，来回走；走到头停下来看一会儿 ----
const [, SOUTH] = LANDS, Z = SOUTH.z - SOUTH.r - 2.3, A = -4.6, C = 4.6, pace = (from, to) => walk([[from, Z], [to, Z]], .30, { height, bowed: .30, swing: 0 }), out = pace(A, C), home = pace(C, A);
const reading = chain([out.part, stand(out.end, H, 9), turn(out.end, H, -H, 5.6, true), stand(out.end, -H, 3), home.part, stand(home.end, -H, 9), turn(home.end, -H, -H * 3, 5.6, true), stand(home.end, -H * 3, 3)].map((p) => with_(p, (q, t) => bookPose(q, 1, .5 + .5 * Math.sin(t * .7)))));

export const TIMES = { circling: circling.whole, reading: reading.whole };
export function play(t) {
  const a = circling.at((t + 4) % circling.whole), b = reading.at((t + 15) % reading.whole);
  return { monks: [a, b], things: [Object.assign([...place(b.pose, b.pose.hold.folio)], { who: 1 })] };
}
