// 静山寺 · 化乐天的「自化」（nirmanarati-scene.js 用）：访客走近，地上长出莲花、宝树、小亭；走开，慢慢化去。
// 依据：论「自化五塵而自娛樂」（大智度论卷九），样子、位置、快慢是设计。
// 只是这台机器的画面：不送服务器、不挡路，别人看不到这些；也不画成是哪一位天人或访客做的。规则只照自己的位置算，没有随机的时刻，方便测试。
import { HALL, VAULT, GROVES, TREES, REACH, EDGE_S } from '../shared/nirmanarati.js';
import { rnd, seedAt, span, TAU } from './yama-forms.js';

// 每一种：隔多远一处、走到几米以内长出来、几秒长好、几秒化去、最多同时几件
export const KINDS = {
  flower: { every: 11.5, reach: 25, grow: 2.6, fade: 5, most: 130, each: 5 },
  tree: { every: 34, reach: 40, grow: 4, fade: 7, most: 8, each: 1 },
  house: { every: 58, reach: 40, grow: 5, fade: 8, most: 3, each: 1 },
};
export const HIGH = 16; // 飞得比这高就不长
const edge = (x, z) => Math.max((Math.abs(x / REACH) ** 3 + Math.abs(z / REACH) ** 3) ** (1 / 3), z / EDGE_S);
const inVault = (x, z, m) => { const c = Math.cos(VAULT.turn), s = Math.sin(VAULT.turn), a = x - VAULT.x, b = z - VAULT.z; return Math.abs(a * c + b * s) < VAULT.half + 3 + m && Math.abs(b * c - a * s) < VAULT.w + 3 + m; };
// 长的地方：离宫殿、林子、落脚处、带子远一点；正中往圆殿去的一条留空
const free = (x, z, m) => edge(x, z) < .97 - m / REACH && Math.hypot(x - HALL.x, z - HALL.z) > HALL.r + 3 + m && !inVault(x, z, m) && Math.hypot(x, z - 178) > 11 + m && !(z > 185 && Math.abs(x) < 16 + m) && TREES.every(([a, b]) => Math.hypot(x - a, z - b) > 3 + m) && (m < 2 || Math.abs(x + 12 * (178 - z) / 274) > 6 + m);

export function spots(kind, low = false) {
  const { every, each } = KINDS[kind], out = [], m = { flower: 1.5, tree: 5, house: 7 }[kind], n = Math.ceil(REACH / every); seedAt({ flower: 201, tree: 202, house: 203 }[kind]);
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
    const x = (i + (j % 2 ? .25 : -.25) + span(-.28, .28)) * every, z = (j + span(-.28, .28)) * every, seed = rnd(); if (!free(x, z, m)) continue;
    if (kind === 'tree' && GROVES.some((g) => Math.hypot(x - g.x, z - g.z) < g.r + 9)) continue;
    out.push({ x, z, seed, on: false, g: 0, items: Array.from({ length: low ? Math.ceil(each / 2) : each }, (_, k) => { const a = k * 2.4 + seed * TAU, r = each > 1 ? .5 + 2.6 * Math.sqrt((k + .5) / each) : 0; return { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, turn: rnd() * TAU, size: rnd(), hue: Math.floor(rnd() * 97) }; }) });
  }
  return out;
}
export function createBloom(low = false) {
  const lists = Object.fromEntries(Object.keys(KINDS).map((k) => [k, spots(k, low)]));
  lists.tree = lists.tree.filter((t) => lists.house.every((h) => Math.hypot(t.x - h.x, t.z - h.z) > 11)); lists.flower = lists.flower.filter((f) => lists.house.every((h) => Math.hypot(f.x - h.x, f.z - h.z) > 7.5));
  return {
    lists,
    // 走了 dt 秒，人在 at（at.y 离地多高）。回传有没有东西在变
    step(dt, at) {
      let busy = false;
      for (const [kind, o] of Object.entries(KINDS)) for (const a of lists[kind]) {
        const d = at.y > HIGH ? Infinity : Math.hypot(a.x - at.x, a.z - at.z), r = o.reach * (.8 + .3 * a.seed);
        if (d < r) a.on = true; else if (d > r * 1.2) a.on = false;
        const goal = a.on ? 1 : 0; if (a.g === goal) continue;
        a.g = a.on ? Math.min(1, a.g + dt / (o.grow * (.8 + .5 * a.seed))) : Math.max(0, a.g - dt / o.fade); busy = true;
      }
      return busy;
    },
    // 现在看得见的，近的在前，最多 most 件
    showing(kind, at) {
      const { most } = KINDS[kind], cap = low ? Math.ceil(most / 2) : most, out = [];
      for (const a of lists[kind].filter((a) => a.g > 0).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))) for (const i of a.items) if (out.length < cap) out.push({ ...i, g: a.g }); return out;
    },
  };
}
