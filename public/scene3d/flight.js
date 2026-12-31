// 静山寺 · 飞的画面（#713、#788）：在空中的人身体怎么倾、影子多淡，镜头怎么不钻进屋顶。纯函数，测试直接用。
// 人在多高由服务器说了算（shared/room.js 的 flownAt），这里只管样子。
import { WORLD } from '../shared/rules.js';
import { flownAt, solidAt } from '../shared/room.js';
import { CLIPS, phaseOf } from './monk-vat.js';

// 每个人在空中的样子：{ h 绝对高度, lean 往前飞 1、停着 0 }；在地上是 null。lean 慢慢变，起步、停下不会一顿
const WIDE = new WeakMap(); // 地图 → 挡镜头的高物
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
  spot.shade = Math.max(.22, 1 / (1 + up / 5)); spot.shadeSize = 1 + Math.min(2.5, .09 * up);
}

// 飞到离地 up 米时平常的镜头：在身后 8 米、往下看 22 度，看得到前面和地平线，人约占画面高的七分之一；
// 高低都一样，正下方的影子离地 3 米以内看得到。up 0 到 3 米慢慢接过来。aim：看着脚上面几米
const ease = (v) => { const k = Math.min(1, Math.max(0, v)); return k * k * (3 - 2 * k); };
export function flyView(up) { return { pitch: .38, dist: 8, aim: 1.5, on: ease(up / 3) }; }

// 场景把镜头和「看着的地方」之间的东西打成网点（near-far.js 的 PEEK）。走路时那里在头顶上面 lift 米，脚下的东西才不会被挖开；
// 飞着时脚下是空的，低到身子中间，从头到脚都看得见。回要低几米
export const bodyDrop = (up, lift) => Math.max(0, lift - .7) * ease(up / 3);

// 镜头 eye 看着在空中的人 focus：从人往镜头，前几米里没有屋顶、墙、山（最多回 want 米）。细的（柱、树干）不算挡着，
// 只是镜头不停在它里面；ground(x, z)：画面上的地面，高过人的脚才算山壁
const thin = (o) => (o.hx ? Math.min(o.hx, o.hz) : o.r) < 2.2;
export function openArm(focus, eye, want, w = WORLD, ground = null, feet = -Infinity) {
  const big = { ...w, flySolid: (WIDE.get(w) || WIDE.set(w, (w.flySolid || []).filter((o) => !thin(o))).get(w)) };
  const len = Math.hypot(eye.x - focus.x, eye.y - focus.y, eye.z - focus.z) || 1;
  for (let d = .4; d < want + .5; d += .4) { const k = d / len, x = focus.x + (eye.x - focus.x) * k, z = focus.z + (eye.z - focus.z) * k, y = focus.y + (eye.y - focus.y) * k, g = ground ? ground(x, z) : -Infinity;
    if ((g > feet + 1 && y < g + .5) || solidAt(x, z, y, big, .3)) { want = Math.max(0, d - .8); break; } }
  for (let d = want; d > .8; d -= .4) { const k = d / len; if (!solidAt(focus.x + (eye.x - focus.x) * k, focus.z + (eye.z - focus.z) * k, focus.y + (eye.y - focus.y) * k, w, .3)) return d; }
  return Math.min(want, .8);
}
