// 静山寺 · 飞的画面（#713、#788）：在空中的人身体怎么倾、影子多淡，镜头怎么不钻进屋顶。纯函数，测试直接用。
// 人在多高由服务器说了算（shared/room.js 的 flownAt），这里只管样子。
import { WORLD } from '../shared/rules.js';
import { flownAt, solidAt } from '../shared/room.js';
import { CLIPS, phaseOf } from './monk-vat.js';

// 每个人在空中的样子：{ h 绝对高度, lean 往前飞 1、停着 0 }；在地上是 null。lean 慢慢变，起步、停下不会一顿
export function createFlights() {
  const all = new Map(); // id → { lean, t }
  return {
    at(id, p, now, tms) {
      const c = flownAt(p, now);
      if (c.h === undefined) { all.delete(id); return null; }
      let f = all.get(id); const goal = Math.hypot(p.dx - c.x, p.dz - c.z) > .02 ? 1 : 0;
      if (!f) all.set(id, f = { lean: goal, t: tms }); f.h = c.h;
      const dt = Math.min(.25, Math.max(0, tms - f.t) / 1000); f.t = tms; f.lean += (goal - f.lean) * (1 - Math.exp(-dt * 6));
      return { h: c.h, lean: f.lean };
    },
    get: (id) => all.get(id)?.h || 0, // 给测试看：绝对高度，在地上是 0
    keep(ids) { for (const id of all.keys()) if (!ids.has(id)) all.delete(id); },
  };
}

// 把 pilgrims.js 要画的一个人（spot.ground 是脚下的地面）改成在空中的样子：往前飞时前倾、停着时直立，左右轻晃，
// 步子停住、只在两帧之间来回一点点（衣摆飘动）；影子留在正下方的地上，越高越大越淡
export function flySpotOf(spot, f, tms) {
  const up = f ? f.h - spot.ground : 0; if (up <= 0) return;
  const k = Math.min(1, up / 2), seed = phaseOf(String(spot.id)) * 6.28;
  spot.y += up; spot.pitch += (.15 + .8 * f.lean) * k; spot.roll += .05 * k * Math.sin(tms * .0031 + seed);
  const [from, n] = CLIPS.walk; spot.clip = [from, n, n * (.5 + .06 * Math.sin(tms * .007 + seed))];
  spot.shade = 1 / (1 + up / 5); spot.shadeSize = 1 + Math.min(2.5, .09 * up);
}

// 镜头 eye 看着在空中的人 focus：从人往镜头，前几米里没有屋顶、墙（最多回 want 米）
export function openArm(focus, eye, want, w = WORLD) {
  const len = Math.hypot(eye.x - focus.x, eye.y - focus.y, eye.z - focus.z) || 1;
  for (let d = .4; d < want + .5; d += .4) { const k = d / len; if (solidAt(focus.x + (eye.x - focus.x) * k, focus.z + (eye.z - focus.z) * k, focus.y + (eye.y - focus.y) * k, w, .3)) return Math.max(0, d - .8); }
  return want;
}
