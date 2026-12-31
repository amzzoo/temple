// 静山寺 · 海城里的一座座（#762）：城墙、门楼、大道的龙柱、宫、侧殿、珊瑚园、明珠庭、殿后的圆亭。
// 经只写「海城」「諸海宮」「紺琉璃、紫磨黃金」「七寶」；样子、大小、摆法全部是设计。拱一律是圆的。原点在各自的脚下，正面朝 +z。
import * as T from '../vendor/three.module.min.js';
import { Relief, AMBER, LOTUS, BRANCH, FISH, WINDOW } from './naga-forms.js';
import { PEARLS, KIOSK, SIDE_AT, GATE, DECKS } from '../shared/naga.js';
import { deck } from './naga-hall.js';

const PI = Math.PI, turn = (ry) => new T.Matrix4().makeRotationY(ry);
const FEW = [-1, -.88, -.5, .5, .88, 1], FINE = [-1, -.93, -.8, -.4, .4, .8, .93, 1], lit = () => [WINDOW, AMBER, .85];
const gem = (m, y, r, low) => { m.lathe(0, 0, [[r * 1.3, y], [r * 1.6, y + r * .4, 'gold'], [r * .6, y + r * .7, 'gold'], [r * 1.15, y + r, 'aqua'], [r * .5, y + r * 1.2, 'gold']], low ? 8 : 12, .06); m.ink('pearl', 1, 1.7).ball(0, y + r * 2, 0, r, low ? 8 : 12); };

export function wall(low, len = 10) { // 一段城墙，朝 +z 是城里；高 8 米，两面都是圆拱的龛
  const m = new Relief(), L = len / 2, H = 7.2; m.ink('navy', 1.2).box(-L, -2.5, -.95, L, -.03, .95, false); // 顶面比铺地低一点，不叠在同一面上（会闪）
  for (const s of ['s', 'n']) {
    m.ink('aqua', .8).course(-L, -.8, L, .8, 0, .9, 'petal', s, .12); m.ink('coral').course(-L, -.62, L, .62, .9, 1.3, 'gems', s, .1);
    m.thin(() => { m.bays(-L, -.55, L, .55, 1.3, 4.6, (i) => [[LOTUS, 'lapis'], [BRANCH, 'agate'], [FISH, 'lapis']][i % 3], s); m.ink('lapis').course(-L, -.6, L, .6, 4.6, 5.9, 'wave', s); }); // 门楼边上那一头没有封 m.ink('shell').course(-L, -.62, L, .62, 5.9, 6.5, 'gems', s, .28); m.ink('gold').course(-L, -.9, L, .9, 6.5, H, 'petal', s, .12);
  }
  m.ink('shell', .8).quad([-L, H, 1.02], [L, H, 1.02], [L, H, -1.02], [-L, H, -1.02]); for (let i = 0; i < (low ? 2 : 4); i++) m.lathe(-L + (i + .5) * len / (low ? 2 : 4), 0, [[.34, H], [.62, H + .5, 'jade'], [.3, H + 1.1, 'jade'], [.02, H + 1.6, 'gold']], 5, .04); return m.done();
}
export function wallTower(low) { // 城墙上的圆楼，夜灯一样亮着
  const m = new Relief(), n = low ? 8 : 14; m.ink('aqua', .8).drum(0, 0, 3.3, -.2, 3, 1, n, 'petal', 2); m.lathe(0, 0, [[3.3, -2], [3.3, -.2, 'navy']], n); m.ink('lapis').drum(0, 0, 2.9, 1, 2.7, 3.2, n, 'wave', 2).drum(0, 0, 2.7, 4.2, 2.6, 6.4, n, 'wave', 2); m.ink('coral').drum(0, 0, 2.85, 3.2, 2.85, 4.2, n, 'gems', 1);
  m.ink('shell').drum(0, 0, 2.7, 6.4, 3.4, 7.4, n, 'petal', 2); m.lathe(0, 0, [[3.4, 7.4], [3.45, 7.6, 'gold'], [2.2, 7.7, 'shell']], n); m.ink(AMBER, 1, .85); for (let i = 0; i < 8; i++) { const P = (k, y) => { const a = k / 8 * PI * 2; return [Math.sin(a) * 2.15, y, Math.cos(a) * 2.15]; }; m.panel([P(i, 7.7), P(i + 1, 7.7), P(i + 1, 9.6), P(i, 9.6)], WINDOW); }
  m.lathe(0, 0, [[2.3, 9.6], [2.4, 9.9, 'gold'], [3.7, 9.7, 'agate'], [3.75, 9.95, 'gold'], [2.6, 10.9, 'navy'], [1.75, 12, 'navy'], [1.6, 12.15, 'gold'], [1.5, 13.4, AMBER, 1], [2.3, 13.5, 'gold'], [2.3, 13.7, 'gold'], [1.5, 14.7, 'navy'], [.5, 15.8, 'navy'], [.55, 16, 'gold']], n); gem(m, 15.9, .42, true); return m.done();
}
export function gateTower(low) { // 城门两边的门楼：三重顶；门洞上面不架拱，从半路的平台一直看得到大殿
  const m = new Relief(), { hw, hd } = GATE, S = low ? 2 : 4, A = low ? FEW : FINE; m.ink('aqua', .8).course(-hw, -hd, hw, hd, 0, 1, 'petal', 'sewn', .2); m.ink('coral').course(-hw, -hd, hw, hd, 1, 1.5, 'gems', 'sewn', .15);
  m.bays(-hw, -hd, hw, hd, 1.5, 4.7, (i) => (i === 1 ? [LOTUS, 'lapis'] : [BRANCH, 'agate']), 'sewn'); m.bays(-hw, -hd, hw, hd, 4.7, 7.9, lit, 'sewn'); m.ink('lapis').course(-hw, -hd, hw, hd, 7.9, 9, 'dragon'); m.ink('coral').course(-hw, -hd, hw, hd, 9, 9.4, 'gems', 'sewn', .5);
  m.tiled({ ex: 7, ez: 7, tx: 4.3, tz: 4.3, y0: 10.1, y1: 11.8, lift: 1.2, steps: S, across: A, deep: .4 }); m.ink('aqua').course(-4.2, -4.2, 4.2, 4.2, 11.5, 12.2, 'petal', 'sewn', .2); m.bays(-4, -4, 4, 4, 12.2, 14.9, lit, 'sewn'); m.ink('coral').course(-4, -4, 4, 4, 14.9, 15.4, 'gems', 'sewn', .5);
  m.tiled({ ex: 5.9, ez: 5.9, tx: 3.2, tz: 3.2, y0: 15.9, y1: 17.6, lift: 1.1, steps: S, across: A, tile: 'aqua', deep: .35 }); m.bays(-3, -3, 3, 3, 17.5, 19.5, lit, 'sewn'); m.ink('coral').course(-3, -3, 3, 3, 19.5, 19.9, 'gems', 'sewn', .4); m.tiled({ ex: 4.7, ez: 4.7, tx: .3, tz: .3, y0: 20.3, y1: 23, lift: 1, steps: S, across: A, deep: .35 }); gem(m, 22.9, .5, low);
  return m.done();
}
export function palace(low) { // 城里的宫：两重顶，16 × 12 米
  const m = new Relief(), S = low ? 1 : 2, A = FEW, n = low ? 4 : 6; m.ink('aqua', .8).course(-8, -6, 8, 6, 0, .7, 'petal', 'sewn', -.1); m.ink('coral').course(-8, -6, 8, 6, .7, 1.1, 'gems', 'sewn', .1); m.ink('shell', .85).quad([-8.1, 1.1, 6.1], [8.1, 1.1, 6.1], [8.1, 1.1, -6.1], [-8.1, 1.1, -6.1]);
  m.bays(-6.4, -4.4, 6.4, 4.4, 1.1, 5.2, (i, k) => (k === 3 && i === 1 ? [WINDOW, AMBER, 1.1] : [WINDOW, AMBER, .7]), 'sewn'); m.ink('lapis').course(-6.4, -4.4, 6.4, 4.4, 5.2, 6, 'scroll', 'sewn', .1); m.ink('coral').course(-7.4, -5.4, 7.4, 5.4, 5.9, 6.4, 'gems', 'sewn', .2); m.ink('agate', .7).thin(() => m.quad([-7.4, 5.9, -5.4], [7.4, 5.9, -5.4], [7.4, 5.9, 5.4], [-7.4, 5.9, 5.4]));
  for (const x of [-7, -4.2, -1.5, 1.5, 4.2, 7]) m.lathe(x, 5, [[.42, 1.1], [.42, 1.4, 'gold'], [.27, 1.6, 'gold'], [.24, 5.1, 'lapis'], [.46, 5.5, 'gold'], [.46, 5.9, 'gold']], n); for (const s of [-1, 1]) for (const z of [-5, -1.7, 1.7]) m.lathe(s * 7, z, [[.42, 1.1], [.27, 1.6, 'gold'], [.24, 5.1, 'lapis'], [.46, 5.9, 'gold']], n);
  m.tiled({ ex: 9.5, ez: 7.5, tx: 5.5, tz: 3.5, y0: 6.9, y1: 9, lift: 1.1, steps: S, tile: 'lapis', across: A, deep: .4 }); m.bays(-5, -3, 5, 3, 8.9, 11.2, lit, 'sewn'); m.ink('coral').course(-5, -3, 5, 3, 11.2, 11.7, 'gems', 'sewn', .4);
  m.tiled({ ex: 7.2, ez: 5.2, tx: 3.2, tz: .2, y0: 12.1, y1: 14.7, lift: 1, steps: S + 1, tile: 'lapis', across: A, deep: .38 }); m.ink('gold').box(-3.4, 14.6, -.25, 3.4, 15, .25, false); gem(m, 14.9, .42, true); return m.done();
}
export function sideHall(low) { // 侧殿：四面敞开，抬头是莲花的藻井
  const m = new Relief(), d = DECKS[3], S = low ? 2 : 4, n = low ? 8 : 12, H = d.high, cx = 7.6, cz = 11.4; deck(m, { ...d, steps: [['w', ...DECKS[2].steps[0].slice(1)]] }); // 照东边那座做（阶朝西），西边那座转半圈
  for (const p of SIDE_AT) { m.lathe(p.x, p.z, [[.62, H], [.62, H + .25, 'gold'], [.55, H + .6, 'shell'], [.42, H + .75, 'gold'], [.38, 5.6, p.z % 2 ? 'agate' : 'lapis'], [.62, 6.1, 'aqua'], [.5, 6.2, 'gold'], [.6, 6.5, 'gold']], n); }
  for (const s of [-1, 1]) { for (let i = -1; i <= 1; i++) m.at(turn(s * PI / 2), () => m.arch(i * 7.6, 3.2, 3.62, 3.8, 6.9, cx - .2, cx + .2, low ? 6 : 10)); for (const x of [-3.8, 3.8]) m.arch(x, 3.2, 3.62, 3.8, 6.9, s * cz - .2, s * cz + .2, low ? 6 : 10); }
  m.ink('lapis').course(-cx - .4, -cz - .4, cx + .4, cz + .4, 6.9, 7.7, 'dragon'); m.ink('coral').course(-cx - .4, -cz - .4, cx + .4, cz + .4, 7.7, 8.1, 'gems', 'sewn', .5);
  for (let i = -2; i < 2; i++) for (let j = -3; j < 3; j++) m.ink('navy', 2.1, .1).panel([[i * 4, 6.95, j * 3.93], [i * 4 + 4, 6.95, j * 3.93], [i * 4 + 4, 6.95, j * 3.93 + 3.93], [i * 4, 6.95, j * 3.93 + 3.93]], LOTUS);
  m.tiled({ ex: 11.8, ez: 15.4, tx: 6.2, tz: 9.2, y0: 8.5, y1: 10.8, lift: 1.3, steps: S, tile: 'aqua', across: low ? FEW : FINE, deep: .45, eaves: .62 }); m.bays(-5.8, -8.8, 5.8, 8.8, 10.7, 12.7, lit, 'sewn'); m.ink('coral').course(-5.8, -8.8, 5.8, 8.8, 12.7, 13.1, 'gems', 'sewn', .4);
  m.tiled({ ex: 8, ez: 11, tx: .3, tz: 6.4, y0: 13.4, y1: 16.1, lift: 1.1, steps: S, tile: 'aqua', across: low ? FEW : FINE, deep: .4 }); m.ink('gold').box(-.3, 16, -6.6, .3, 16.4, 6.6, false); return m.done();
}
export function treasure(low) { // 侧殿中间供的一颗大宝珠，坐在莲花上
  const m = new Relief(), n = low ? 14 : 24; m.ink('lapis').drum(0, 0, 2.7, 0, 2.5, .7, n, 'gems', 1); m.lathe(0, 0, [[2.5, .7], [2.2, .8, 'gold'], [1.5, 1, 'gold'], [1.3, 1.5, 'navy'], [1.6, 1.7, 'gold']], n); m.ink('shell').drum(0, 0, 1.5, 1.6, 2.4, 2.5, n, 'petal', 1); m.lathe(0, 0, [[2.4, 2.5], [1.3, 2.4, 'gold']], n);
  m.ink('pearl', 1, 1.5).ball(0, 3.65, 0, 1.35, low ? 14 : 24); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, P = (q, y, e = 0) => [Math.cos(a + e) * q, y, Math.sin(a + e) * q]; m.ink('gold', 1, .45).tri(P(1.5, 2.5, -.28), P(1.5, 2.5, .28), P(1.62, 4.1)); } return m.done();
}
export function bed(r, key) { const m = new Relief(), n = r > 5 ? 36 : 24; m.ink('lapis').drum(0, 0, r, 0, r, .62, n, 'gems', Math.round(r * .8)); m.lathe(0, 0, [[r, .62], [r - .5, .62, 'gold'], [r - .55, .4, key], [.01, .8, 0x9a8c6c]], n); return m.done(); }
export function arcade(low) { // 明珠庭的一间：一根柱、一道圆拱。原点在柱脚，拱往 +x 伸到下一根
  const m = new Relief(), L = 2 * PEARLS.out * Math.sin(PI / PEARLS.n), c = L / 2, n = low ? 7 : 12, H = 8.2; m.lathe(0, 0, [[.6, 0], [.6, .3, 'gold'], [.5, .7, 'shell'], [.36, .85, 'gold'], [.32, 4.5, 'shell'], [.6, 5, 'aqua'], [.5, 5.1, 'gold'], [.55, 5.35, 'gold']], n);
  m.arch(c, c - .48, 5, c, H, -.32, .32, low ? 6 : 12, 'aqua'); m.ink('coral').course(0, -.34, L, .34, H, H + .45, 'gems', 'sn', .2); m.ink('shell', .85).quad([0, H + .45, .54], [L, H + .45, .54], [L, H + .45, -.54], [0, H + .45, -.54]); m.ink('pearl', 1, 1.6).ball(0, H + .95, 0, .5, low ? 6 : 10); return m.done();
}
export function kiosk(low) { // 殿后海草园里的圆亭：八面圆拱的窗、覆钵形的顶
  const m = new Relief(), n = low ? 16 : 24, r = KIOSK.r; m.ink('aqua').drum(0, 0, r, 0, r - .3, .9, n, 'petal', 4); m.ink('coral').drum(0, 0, r - .3, .9, r - .1, 1.3, n, 'gems', 5); m.lathe(0, 0, [[r - .1, 1.3], [4.4, 1.32, 'shell']], n);
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * PI * 2; m.lathe(Math.sin(a) * 5.4, Math.cos(a) * 5.4, [[.5, 1.3], [.5, 1.6, 'gold'], [.32, 1.8, 'gold'], [.3, 5.4, 'lapis'], [.55, 5.9, 'aqua'], [.5, 6.2, 'gold']], low ? 5 : 8); const P = (k, y) => { const b = k / 8 * PI * 2; return [Math.sin(b) * 4.5, y, Math.cos(b) * 4.5]; }; m.ink(AMBER, 1, .8).panel([P(i, 1.4), P(i + 1, 1.4), P(i + 1, 5.6), P(i, 5.6)], WINDOW); }
  m.ink('lapis').drum(0, 0, 5.9, 6.2, 5.9, 7.1, n, 'dragon', 6); m.ink('coral').drum(0, 0, 5.9, 7.1, 6.3, 7.5, n, 'gems', 5); m.lathe(0, 0, [[6.3, 7.5], [8.1, 7.6, 'agate'], [8.2, 7.9, 'gold'], [6.6, 8.6, 'navy'], [5.2, 9.7, 'navy'], [5, 9.9, 'gold']], n); m.ink(AMBER, 1, .8); for (let i = 0; i < 12; i++) { const P = (k, y) => { const b = k / 12 * PI * 2; return [Math.sin(b) * 4.6, y, Math.cos(b) * 4.6]; }; m.panel([P(i, 9.8), P(i + 1, 9.8), P(i + 1, 11.9), P(i, 11.9)], WINDOW); }
  m.lathe(0, 0, [[4.7, 11.9], [5.6, 12, 'gold'], [5.6, 12.3, 'gold'], [4.9, 13.2, 'lapis'], [3.4, 14.4, 'lapis'], [1.5, 15.2, 'lapis'], [.7, 15.5, 'gold']], n); gem(m, 15.4, .55, low); return m.done();
}
export function pearlChain() { // 两座门楼之间的珠链，垂得低低的
  const m = new Relief(), w = GATE.x - 4; for (const [sag, r, n] of [[2.6, .2, 40], [4.6, .14, 52]]) for (let i = 1; i < n; i++) { const t = i / n * 2 - 1; m.ink(i % 4 ? 'pearl' : 'gold', 1, i % 4 ? 1.2 : 0).ball(t * w, 14.6 - sag * (1 - t * t), 0, i % 4 ? r : r * 1.3, 5); } return m.done();
}
