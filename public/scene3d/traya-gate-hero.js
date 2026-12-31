// 静山寺 · 忉利天南门走近时换上的高精度件（#783）。形体在 traya-gate-carve.js，楼阁的件在 traya-house-carve.js，材质在 carve-material.js。
//   buildHero(T, low, { uniforms, fade, made }) → Group：原点在门洞正中的地面，轮廓、大小同场景里的 `south-gate`（traya-gate.js，顶点就在世界的位置上）。
//   uniforms：要 peek（忉利天的在 trayastrimsa-scene.js 里）；made：在 worker 里先算好的 carve(low)，不给就当场算；fade：hero.js 的交叠。收掉用 group.userData.dispose()。
import { HAZE, SKY } from './traya-look.js';
import { assemble } from './carve-material.js';
import { MID, carve } from './traya-gate-carve.js';

const AIR = `${SKY}\nvec3 veil(vec3 c,vec3 wpos){ ${HAZE.replaceAll('gl_FragColor.rgb', 'c')} return c; }\n`; // 雾和场景同一条
export const SPOT = Object.freeze({ x: 0, y: 0, z: MID }), REPLACES = ['south-gate'], WORK = ['traya-gate-carve.js', 'carve'];
// 镜头和人之间有没有门的墙：洞里（离洞壁两米多以上）和门外都是空的
const blocks = (camera, focus) => { for (let i = 0; i <= 8; i++) { const t = i / 8, x = Math.abs(camera.x + (focus.x - camera.x) * t), z = Math.abs(camera.z + (focus.z - camera.z) * t - MID); if (x > 2.2 && x < 17.5 && z < 15.6) return true; } return false; };
export function buildHero(T, low = false, { uniforms = {}, fade = null, made = carve(low) } = {}) {
  return assemble(T, made, { name: 'traya-gate-hero', place: 'traya', air: AIR, uniforms, peel: ['wall'], blocks, fade, low, far: [.62, .20, .20, .80, .36, .055], halo: [4.8, 3.3, MID] });
}
