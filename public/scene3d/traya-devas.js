// 静山寺 · 忉利天的七位天人、三位天子站在哪里、做什么（#785）。依据见 docs/sutra/figures/trayastrimsa-devas.md 第 2 节：
// 善法堂一带：两位绕着堂合掌右绕，停在四角外朝堂欠身（正法25「皆為天王稽首作禮，右遶而住」；绕着整座堂、停几处是设计）；堂前路两边一位弹琵琶（起世7「或彈或擊」）、一位来回缓步（起世7「隨意遊行」）。
// 昼度树下：一位持花供养（正法27「如是眾華以為供養」）、一位绕着树走（正法27「圍遶樹王」）、一位缓步。各在哪里都是设计：让开大路和各处的门，不排成一条直线。
// 数字都从共享地图算；写的是场景的米，交给动作前除以 TALL。
import { HALL, TREE } from '../shared/trayastrimsa.js';
import { circling, discoursing, offering, playing, strolling } from './deva-acts.js';
import { lute, tray } from './deva-props.js';
import { SKY, HAZE } from './traya-look.js';
import { TALL, createDevas } from './deva.js';

const m = (v) => v / TALL, spot = (x, z) => ({ x: m(x), z: m(z) }), path = (list) => list.map(([x, z]) => [m(x), m(z)]);
const ROUND = 28.5, SHADE = 21.5;                 // 右绕善法堂、昼度树的圈（米）：在堂的台基、檐外，在树冠外
const hall = circling({ ...spot(HALL.x, HALL.z), r: m(ROUND), from: Math.PI / 4, stops: 4 }), tree = circling({ ...spot(TREE.x, TREE.z), r: m(SHADE), from: 0, stops: 3 });
const facing = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
const TALK = [[-37, 43.5], [-30.6, 40.4]], WAY = [[TREE.x - 27, TREE.z + 26], [TREE.x - 30, TREE.z + 15], [TREE.x - 26, TREE.z + 5]];
export const DEVAS = [
  { who: 'woman2', loop: hall },
  { who: 'man', loop: hall, from: hall.whole / 2 },
  { who: 'woman3', loop: playing(spot(-13.5, 41), facing(-13.5, 41, 3, 62)), thing: 'lute' },
  { who: 'man2', loop: strolling(path([[14, 44], [24, 40.5], [36, 43]]), { rest: 10 }) },
  { who: 'woman', loop: offering(spot(TREE.x + 10, TREE.z + 25), facing(TREE.x + 10, TREE.z + 25, TREE.x, TREE.z)), from: 5, thing: 'tray' },
  { who: 'man2b', loop: tree },
  { who: 'woman2b', loop: strolling(path([[TREE.x + 27, TREE.z + 8], [TREE.x + 31, TREE.z + 18], [TREE.x + 27, TREE.z + 29]]), { rest: 12 }), from: 17 },
  // 天子（第二批）：善法堂西边两位对面论法（起世6「於中唯論微妙細密善語深義」），一位在昼度树西边的路上缓步；和天女错开
  { who: 'lord', loop: discoursing(spot(...TALK[0]), facing(...TALK[0], ...TALK[1])) },
  { who: 'lord2', loop: discoursing(spot(...TALK[1]), facing(...TALK[1], ...TALK[0]), true) },
  { who: 'lordb', loop: strolling(path(WAY), { rest: 11 }), from: 9 },
];
export const createTrayaDevas = (opts) => createDevas({ devas: DEVAS, things: { lute, tray }, air: { head: SKY, body: HAZE }, ...opts });
