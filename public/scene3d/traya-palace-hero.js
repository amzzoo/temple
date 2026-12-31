// 静山寺 · 忉利天帝释宫走近时换上的高精度件（#783）。形体在 traya-palace-carve.js，楼阁的件在 traya-house-carve.js，材质在 carve-material.js。
//   buildHero(T, low, { uniforms, fade, made }) → Group：原点在台正中的地面，轮廓、大小同场景里的 `palace`（traya-palaces.js 的 sakraPalace）。
//   uniforms：要 peek（忉利天的在 trayastrimsa-scene.js 里）；made：在 worker 里先算好的 carve(low)，不给就当场算；fade：hero.js 的交叠。收掉用 group.userData.dispose()。
import { PALACE } from '../shared/trayastrimsa.js';
import { HAZE, SKY } from './traya-look.js';
import { assemble } from './carve-material.js';
import { carve } from './traya-palace-carve.js';

const AIR = `${SKY}\nvec3 veil(vec3 c,vec3 wpos){ ${HAZE.replaceAll('gl_FragColor.rgb', 'c')} return c; }\n`; // 雾和场景同一条
export const WITHIN = 70; // 离台正中多远以内才换：原来最细的那一份（56,054 面）也只画到 70 米，再远是 13,464 面的，换在 70 米以外就比原来多
export const SPOT = Object.freeze({ x: PALACE.x, y: 0, z: PALACE.z }), REPLACES = ['palace'], WORK = ['traya-palace-carve.js', 'carve'];
export function buildHero(T, low = false, { uniforms = {}, fade = null, made = carve(low) } = {}) {
  return assemble(T, made, { name: 'traya-palace-hero', place: 'traya', air: AIR, uniforms, peel: ['base'], fade, low, far: [.82, .30, .28, .22, .64, .38, .07] });
}
