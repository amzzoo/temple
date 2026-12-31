// 静山寺 · 夜摩天佛塔走近时换上的高精度件（#783）。形体在 stupa-carve.js，材质在 carve-material.js。
//   buildHero(T, low, { uniforms, fade, made }) → Group：原点在塔心的地面、门朝 +z，和场景里的 `stupa`、`pearls` 同一个位置、同样大小（两件一起换）；四面的壁画（mural）是另一件，不动。
//   uniforms：夜摩天材质共用的那些（要 peek）；made：在 worker 里先算好的 carve(low)，不给就当场算；fade：hero.js 的交叠。收掉用 group.userData.dispose()。
import { elevation, STUPA } from '../shared/yama.js';
import { AIR } from './yama-light.js';
import { assemble } from './carve-material.js';
import { carve } from './stupa-carve.js';

export const SPOT = Object.freeze({ x: STUPA.x, y: elevation(STUPA.x, STUPA.z), z: STUPA.z }), REPLACES = ['stupa', 'pearls'], WORK = ['stupa-carve.js', 'carve'];
export function buildHero(T, low = false, { uniforms = {}, fade = null, made = carve(low) } = {}) {
  return assemble(T, made, { name: 'stupa-hero', place: 'sky', air: AIR, uniforms: { ...uniforms, uEave: { value: new T.Vector4(SPOT.x, SPOT.z, SPOT.y + 4.9, 10.2) } }, peel: ['body'], fade, low }); // 地面、塔刹不会挡在镜头和人之间
}
