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
// 镜头和人之间有没有台、阶、栏杆：只有挡着才要挖洞
const deck = (x, z) => { const m = Math.max(Math.abs(x), Math.abs(z)), h = PALACE.half, f = PALACE.front, step = Math.abs(x) < PALACE.steps && z > h - 5.4 ? 6.2 * Math.min(1, Math.max(0, (h + f - z) / (f + 5.4))) + (Math.abs(x) > PALACE.steps - 1.2 ? 2.2 : 0) : 0; return Math.max(step, m < h - 5 ? 7.6 : m < h - 2.4 ? 5.8 : m < h + .2 ? 3.7 : 0); };
const blocks = (camera, focus) => { for (let i = 0; i < 10; i++) { const t = i / 10, x = camera.x + (focus.x - camera.x) * t - PALACE.x, z = camera.z + (focus.z - camera.z) * t - PALACE.z, h = deck(x, z); if (h && camera.y + (focus.y - camera.y) * t < h + .1) return true; } return false; };
export function buildHero(T, low = false, { uniforms = {}, fade = null, made = carve(low) } = {}) {
  return assemble(T, made, { name: 'traya-palace-hero', place: 'traya', air: AIR, uniforms, peel: ['base'], blocks, fade, low, far: [.30, .46, .62, .47, .245, .036], patina: true });
}
