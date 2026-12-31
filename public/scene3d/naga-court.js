// 静山寺 · 龙宫大殿的四位眷属（#785）：两位龙女、两位侍者。不挂名字，不做龙王像；师子座空着。
// 依据见 docs/sutra/figures/scene-people.md 第 10 节：龙女「各以右手執珠瓔珞，一心視佛，目未曾眴，禮佛而立」；侍者「手自斟酌」「飲食畢訖，行澡水竟」（海龙王经3），头后的蛇依正法念处经18「其頂上有龍蛇頭」。
// 站在哪里是设计：让开殿正中的路（两边各四米），左右错开；捧澡瓶的在右边柱子外侧的走道。身高 3.4 米也是设计，经文没有写。
import { THRONE, elevation } from '../shared/naga.js';
import { pearls, serving } from './deva-acts.js';
import { beads, bowl, ewer } from './deva-props.js';
import { createDevas } from './deva.js';

export const TALL = 3.4 / 1.75;
const height = (x, z) => elevation(x * TALL, z * TALL) / TALL, m = (v) => v / TALL;
const stand = (x, z) => [{ x: m(x), z: m(z), y: height(m(x), m(z)) }, Math.atan2(THRONE.x - x, THRONE.z - z)], path = (list) => list.map(([x, z]) => [m(x), m(z)]);
export const COURT = [
  { who: 'naga', loop: pearls(...stand(-4.9, -204.6)), thing: 'beads' },
  { who: 'nagab', loop: pearls(...stand(5.3, -200.8), { whole: 41 }), from: 17, thing: 'beads' },
  { who: 'naga2', loop: serving(path([[-5.3, -184.5], [-4.9, -190.4], [-5.3, -196]]), -Math.PI / 2, { height }), thing: 'bowl' },
  { who: 'naga2b', loop: serving(path([[15.6, -183.5], [15.2, -189.6], [15.6, -196.2]]), Math.PI / 2, { height }), from: 21, thing: 'ewer' },
];
export const createCourt = (opts) => createDevas({ devas: COURT, things: { beads, bowl, ewer }, tall: TALL, reach: [9, 38, 95], ...opts });
