// 静山寺 · 飞的画面（#713）：人离地多高、身体怎么倾。纯函数，不碰 three，测试直接用。
// 高度不在协议里：服务器只管平面上的位置（shared/room.js 的 posAt，FLY_SPEED），这里照离落脚处还有多远算，大家看到的都一样。
import { airborne, posAt } from '../shared/room.js';

export const HIGH = 18;  // 飞稳了离地几米（从殿顶上面过去）；飞得近的到不了这么高
const DOWN = 32;         // 离落脚处几米开始往下降
const RISE = 1.5;        // 往上、往下追得多快（每秒）

// 离落脚处还有 left 米时该在多高
export function flyHeight(left) { const u = Math.min(1, Math.max(0, left) / DOWN); return HIGH * u * u * (3 - 2 * u); }

// 每个人现在的高度：往 flyHeight 追过去，所以起飞、半路改目的地都不会跳。第一次看到就已经在飞的人，直接放在那个高度
export function createFlights() {
  const all = new Map(); // id → { h, t, seen }
  return {
    at(id, p, now, tms) {
      const up = airborne(p, now), c = up && posAt(p, now), goal = up ? flyHeight(Math.hypot(p.dx - c.x, p.dz - c.z)) : 0;
      let f = all.get(id);
      if (!f) all.set(id, f = { h: goal, t: tms });
      const dt = Math.min(0.25, Math.max(0, tms - f.t) / 1000); f.t = tms;
      f.h += (goal - f.h) * (1 - Math.exp(-dt * RISE * (goal < f.h ? 2.4 : 1)));
      if (!up && f.h < 0.03) f.h = 0;
      return f.h;
    },
    get: (id) => all.get(id)?.h || 0,
    keep(ids) { for (const id of all.keys()) if (!ids.has(id)) all.delete(id); },
  };
}

// 离地 h 米的样子：lean 身体前倾，sway 左右轻晃（衣摆），shade 脚下的影子还剩多深、size 放大几倍
export function flyPose(h, tms, seed = 0) {
  const k = Math.min(1, h / 5);
  return { k, lean: 0.95 * k, sway: 0.05 * k * Math.sin(tms * 0.0031 + seed), flap: k * (0.16 * Math.sin(tms * 0.011 + seed) + 0.05 * Math.sin(tms * 0.023 + seed)), shade: 1 - 0.75 * k, size: 1 + 0.09 * h };
}
