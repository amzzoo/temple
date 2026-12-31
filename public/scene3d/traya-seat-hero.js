// 静山寺 · 忉利天善法堂的帝释御座和中柱走近时换上的高精度件（#783）。形体在 traya-seat-carve.js，材质在 carve-material.js。
//   buildHero(T, low, { uniforms, fade, made }) → Group：原点在堂正中、座基底下，和场景里的 `throne`（连 `throne-mid` 那一种）同一个位置、同样大小；左右各十六座（seats）不动。
//   uniforms：要 peek（忉利天的材质是 three 自带的，peek 在 trayastrimsa-scene.js 里）；made：在 worker 里先算好的 carve(low)，不给就当场算；fade：hero.js 的交叠。收掉用 group.userData.dispose()。
import { HALL } from '../shared/trayastrimsa.js';
import { HAZE, SKY } from './traya-look.js';
import { assemble } from './carve-material.js';
import { carve } from './traya-seat-carve.js';

const AIR = `${SKY}\nvec3 veil(vec3 c,vec3 wpos){ ${HAZE.replaceAll('gl_FragColor.rgb', 'c')} return c; }\n`; // 雾和场景同一条
export const SPOT = Object.freeze({ x: HALL.x, y: .06, z: HALL.z }), REPLACES = ['throne'], WORK = ['traya-seat-carve.js', 'carve'];
export function buildHero(T, low = false, { uniforms = {}, fade = null, made = carve(low) } = {}) {
  return assemble(T, made, { name: 'traya-seat-hero', place: 'traya', air: AIR, uniforms, peel: ['rear', 'seat'], fade, low });
}
