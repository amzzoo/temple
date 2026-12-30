// 静山寺 · 他化自在天的「他化」（paranirmita-scene.js 用）：访客一站定，别处已经做好的宝物从宝殿的光里送过来，停在身边；走开了就回到光里去。
// 依据：「此天奪他所化而自娛樂」（大智度论卷九）、「樂受他化諸妙欲境」（俱舍论卷十一）。物从哪里来、什么时候来、是什么，是设计。
// 和化乐天分开：化乐天是自己脚边长出来的；这里自己什么都不做，成品从外面来。
// 只在自己这台机器上画，不经过服务器、不进共享状态，别人看不到；没有人形、没有名字、不写是谁给的，不会让人以为有别的访客在做（#716）。
export const WAIT = 1.1, STAY = 7; // 站定几秒开始来；离开原地几米就收
// 每一样停在哪里：[种类, 角度（0 是正前方，正北）, 离人多远, 高, 晚几秒来]。正前方、正后方空着，不挡大殿、不挡镜头
export const PLACES = [['parasol', 0, 0, 6.5, 0], ...[34, -34, 66, -66, 98, -98, 128, -128].map((d, i) => ['lamp', d, [5.6, 4.6, 4.1, 4.4][i >> 1], [.55, .95, 1.25, .8][i >> 1], .5 + i * .3]), ...[78, -78].map((d, i) => ['wreath', d, 5.8, 3.1, 1.7 + i * .4])].map(([kind, d, r, lift, late]) => Object.freeze({ kind, a: d * Math.PI / 180, r, lift, late }));
// 竖屏（画面比高窄）看不到两边：莲灯改成前方 4–9 米的两列，越远越高，画面上一盏不叠着一盏；花鬘排在最前面，中间留出路和大殿。顺序、种类和 PLACES 一样，只换停的地方
const COLUMN = [[4, 1.85, .4], [5.6, 1.9, .9], [7.3, 1.95, 1.5], [9, 2, 2.2]], pair = [0, 0];
export const TALL = PLACES.map((p) => { if (p.kind === 'parasol') return p; const side = Math.sign(p.a), n = p.kind === 'lamp' ? pair[side > 0 ? 0 : 1]++ : -1, [ahead, x, lift] = n < 0 ? [10, 3.1, 3.1] : COLUMN[n]; return Object.freeze({ ...p, a: Math.atan2(side * x, ahead), r: Math.hypot(x, ahead), lift }); });
const FLIGHT = 3.4, ease = (t) => t * t * (3 - 2 * t);

// sources：宝殿亮着的地方 [x, y, z]…。landY(x, z) 地面高低。step(dt, at) 每一格走一步，items 是每一样此刻的位置、大小、走到哪里
export function createGifts(sources, landY) {
  const items = PLACES.map((p) => ({ ...p, turn: 0, x: 0, y: 0, z: 0, size: 0, t: 0, on: false })); let home = null, upright = false, was = null, still = 0;
  const from = (i, at) => { const near = sources.map((s) => [Math.hypot(s[0] - at.x, s[2] - at.z), s]).filter(([d]) => d > 16).sort((a, b) => a[0] - b[0]); return i % 3 ? near[i % Math.min(5, near.length)][1] : sources[0]; }; // 三样里一样从大殿来，其余从近的几座来
  return {
    items, get home() { return home; },
    step(dt, at, tall = false) { // tall：画面比高窄
      const ground = at.y < landY(at.x, at.z) + 3, moved = was ? Math.hypot(at.x - was.x, at.z - was.z) : 9; was = { x: at.x, z: at.z }; still = moved < .02 && ground ? still + dt : 0;
      if (home && (Math.hypot(at.x - home.x, at.z - home.z) > STAY || !ground || tall !== upright)) { home = null; for (const o of items) o.on = false; }
      if (!home && still > WAIT && items.every((o) => o.t === 0)) { home = { x: at.x, z: at.z, y: landY(at.x, at.z), t: 0 }; upright = tall; items.forEach((o, i) => { const { a, r, lift } = (tall ? TALL : PLACES)[i]; Object.assign(o, { a, r, lift, turn: a, on: true }); o.src = from(i, at); o.dst = [home.x + Math.sin(o.a) * o.r, 0, home.z - Math.cos(o.a) * o.r]; o.dst[1] = Math.max(landY(o.dst[0], o.dst[2]), home.y - .4) + o.lift; }); }
      if (home) home.t += dt; let live = false;
      for (const o of items) {
        if (o.on) { if (home.t > o.late) o.t = Math.min(1, o.t + dt / FLIGHT); } else o.t = Math.max(0, o.t - dt / 1.6);
        if (o.t > 0 && o.src) { live = true; const k = ease(o.t), q = 1 - k, len = Math.hypot(o.src[0] - o.dst[0], o.src[2] - o.dst[2]); o.x = o.src[0] * q + o.dst[0] * k; o.z = o.src[2] * q + o.dst[2] * k; o.y = o.src[1] * q + o.dst[1] * k + Math.min(16, len * .16) * 4 * k * q; o.size = Math.min(1, o.t * 5) * (.45 + .55 * k) * (o.kind === 'lamp' ? .68 : 1); o.going = 4 * k * q; } else o.size = 0;
      }
      return live;
    },
  };
}
