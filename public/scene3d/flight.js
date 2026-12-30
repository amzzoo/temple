// 静山寺 · 飞的画面（#713）：人离地多高、身体怎么倾。纯函数，测试直接用。
// 高度不在协议里：服务器只管平面上的位置（shared/room.js 的 posAt，FLY_SPEED），这里照离落脚处还有多远算，大家看到的都一样。
import { airborne, posAt, flyHeight, flyStep, FLY_HIGH } from '../shared/room.js';
import { CLIPS, phaseOf } from './monk-vat.js';

// 飞多高、降得多快的算法在 shared/room.js（flyHeight、flyStep）：服务器用同一份查会不会穿墙。high：这张图最高飞几米（flyHigh）

// 每个人现在的高度：往 flyHeight 追过去，所以起飞、半路改目的地都不会跳。第一次看到就已经在飞的人，直接放在那个高度
export function createFlights(high = FLY_HIGH) {
  const all = new Map(); // id → { h, t, seen }
  return {
    at(id, p, now, tms) {
      const up = airborne(p, now), c = up && posAt(p, now), left = up ? Math.hypot(p.dx - c.x, p.dz - c.z) : 0;
      let f = all.get(id);
      if (!f) all.set(id, f = { h: up ? flyHeight(left, high) : 0, t: tms });
      const dt = Math.min(0.25, Math.max(0, tms - f.t) / 1000); f.t = tms;
      f.h = flyStep(f.h, left, dt, high);
      if (!up && f.h < 0.03) f.h = 0;
      return f.h;
    },
    get: (id) => all.get(id)?.h || 0,
    keep(ids) { for (const id of all.keys()) if (!ids.has(id)) all.delete(id); },
  };
}

// 把 pilgrims.js 要画的一个人改成离地 h 米的样子：身体前倾、左右轻晃，步子停住、只在两帧之间来回一点点（衣摆飘动）；
// 脚下的影子留在地上，飞高了变大变淡
export function flySpotOf(spot, h, tms) {
  if (!h) return;
  const k = Math.min(1, h / 5), seed = phaseOf(String(spot.id)) * 6.28;
  spot.y += h; spot.pitch += 0.95 * k; spot.roll += 0.05 * k * Math.sin(tms * 0.0031 + seed);
  const [from, n] = CLIPS.walk; spot.clip = [from, n, n * (0.5 + 0.06 * Math.sin(tms * 0.007 + seed))];
  spot.shade = 1 - 0.75 * k; spot.shadeSize = 1 + 0.09 * h;
}
