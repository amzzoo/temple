// 静山寺 · 婆罗浮屠的两位比丘（#785）：在最下面那层圆台上合掌右绕中央大塔，走到东面、西面停下来躬身。只算数，不碰 three；画在 bhikkhu.js。
// 右绕：寄归传 3；从东面往南，塔一直在右手。衣照塔上的浮雕（第二廊主墙《入法界品》第 16 幅听文殊说法的比丘、第 81 幅佛前的四位比丘）：剃发，袒右肩，布薄、贴身。见 docs/sutra/figures/scene-people.md 第 19 节。
// 面貌是爪哇人的（设计），衣色没有查到，是设计；停在哪里、几秒一轮是设计。照挂钟算，各人看到的一样。
import { ease } from './bhikkhu-motion.js';
import { greet, joined } from './bhikkhu-acts.js';
import { along, chain, stand, turn, with_ } from './bhikkhu-play.js';
import { ROUNDS } from '../shared/borobudur.js';

export const MONKS = [
  { kind: 'open', face: { south: .45, old: .8, width: .7, long: -.4 }, tone: [.225, .118, .062], robe: [.250, .112, .036], skirt: [.165, .066, .028] },
  { kind: 'open', face: { south: .45, young: .9, width: .9, long: -.7 }, tone: [.262, .142, .076], robe: [.285, .138, .042], skirt: [.195, .084, .032] },
];
export const THINGS = [], FLAT = true;
export const R = 20.55;                                       // 走在外侧，里侧留出一米多给访客
const Y = ROUNDS[0].y, H = Math.PI / 2, on = (a) => ({ x: R * Math.sin(a), z: R * Math.cos(a), y: Y });   // a：0 朝南，90 度朝东；右绕时越来越小
const half = (a) => along({ length: Math.PI * R, at: (d) => { const b = a - d / R; return { ...on(b), yaw: b - H }; } }, .52, { bowed: .20 }), join = (p) => with_(p, (q) => joined(q));
const bow = (a) => { const at = on(a), out = a + Math.PI; return [join(turn(at, a - H, out - 2 * Math.PI, 3)), with_(stand(at, a - Math.PI, 11), (p, t) => greet(joined(p), ease(2.4, 4.8, t) * (1 - ease(6.6, 9.4, t)))), join(turn(at, a - Math.PI, a - H, 3))]; };
const circling = chain([...bow(H), join(half(H).part), ...bow(-H), join(half(-H).part)]);

export const TIMES = { circling: circling.whole };
export function play(t) { return { monks: [circling.at((t + 6) % circling.whole), circling.at((t + 6 + circling.whole / 2) % circling.whole)], things: [] }; }
