// 静山寺 · 唐招提寺的两位比丘（#785）：一位合掌立在金堂前廊，一位在回廊里缓步。只算数，不碰 three；画在 bhikkhu.js、bhikkhu-tang.js。
// 鉴真一系讲四分律，僧衣照唐式（docs/sutra/figures/scene-people.md 第 3 节）。《敕修百丈清规》（元）有「合掌中立」「叉手而立」「徐步行」。
// 本寺僧人日常的走法没有查到：站在哪里、走哪一段、几秒一轮是设计。两位隔着廊，不会并排；不在正中的一间，不挡进堂的路。照挂钟算，各人看到的一样。
import { ease } from './bhikkhu-motion.js';
import { chain, stand, turn, walk, with_ } from './bhikkhu-play.js';
import { blend, clasped, folded, greet } from './bhikkhu-acts.js';
import { CORRIDOR, XS, elevation } from '../shared/toshodaiji.js';

export const MONKS = [
  { kind: 'tang', size: 1, face: { width: .3, long: .5 }, tone: [.95, .90, .87], robe: [.90, .86, .84], skirt: [.92, .94, 1] },          // 前廊
  { kind: 'tang', size: .975, face: { width: -.7, long: -.4 }, tone: [1.02, 1, .98], robe: [1.10, 1.02, .88], skirt: [1.10, 1.04, .96] }, // 回廊
];
export const THINGS = [];

// ---- 前廊：西边第二间，面朝堂里。合掌站着，躬身问讯，放下来叉手站一会儿，再合掌 ----
const SPOT = { x: (XS[2] + XS[3]) / 2, z: 5.75 }; SPOT.y = elevation(SPOT.x, SPOT.z) - .018; // 画出来的廊面低一点
function change(a, b, k) { const o = { ...b }; for (const s of ['armL', 'armR']) o[s] = blend(a[s], b[s], k); return o; }
const long = 74, standing = with_(stand(SPOT, Math.PI, long), (p, t) => { const k = ease(0, 2.2, t) * (1 - ease(46, 48.4, t)), bow = ease(33, 35.6, t) * (1 - ease(37.6, 40.6, t)), low = folded(p); return k <= 0 ? low : k >= 1 ? greet(clasped(p), bow) : change(low, clasped(p), k); });

// ---- 回廊：从金堂东边出来，沿着朝院子的走道，转角往南，走到头站一站，向右转身走回来 ----
const Z = CORRIDOR.z0 + CORRIDOR.aisle / 2 + .08, X = CORRIDOR.x - CORRIDOR.aisle / 2 - .05, WAY = [[19.9, Z], [X, Z], [X, 22]], H = Math.PI / 2, road = (l) => walk(l, .46, { height: elevation, round: .9, bowed: .22 }), out = road(WAY), home = road([...WAY].reverse());
const strolling = chain([out.part, stand(out.end, 0, 4), turn(out.end, 0, -Math.PI, 5, true), stand(out.end, -Math.PI, 2), home.part, stand(home.end, -H, 4), turn(home.end, -H, -H * 3, 5, true), stand(home.end, -H * 3, 2)].map((p) => with_(p, (q) => folded(q))));

export const TIMES = { standing: long, strolling: strolling.whole };
export function play(t) { return { monks: [standing[1](t % long, long), strolling.at((t + 12) % strolling.whole)], things: [] }; }
