// 静山寺 · 兜率天七宝大师子座和宝帐走近时换上的高精度件（#783）。形体在 tushita-seat-carve.js，材质在 carve-material.js。
//   buildHero(T, low, { uniforms, fade, made }) → Group：原点在座的正中、地面，和场景里的 `throne`、`tent`、`tent-net`、`bells`、`bells-far` 同一个位置、同样大小（一起换）。
//   uniforms：兜率天材质共用的那些（要 peek）；made：在 worker 里先算好的 carve(low)，不给就当场算；fade：hero.js 的交叠。收掉用 group.userData.dispose()。
import { THRONE } from '../shared/tushita.js';
import { AIR } from './tushita-light.js';
import { assemble } from './carve-material.js';
import { carve } from './tushita-seat-carve.js';

export const SPOT = Object.freeze({ x: THRONE.x, y: 0, z: THRONE.z }), REPLACES = ['throne', 'tent', 'tent-net', 'bells'], WORK = ['tushita-seat-carve.js', 'carve'];
export function buildHero(T, low = false, { uniforms = {}, fade = null, made = carve(low) } = {}) {
  return assemble(T, made, { name: 'tushita-seat-hero', place: 'tushita', air: AIR, uniforms, peel: ['body', 'tent', 'cloth'], sheer: ['cloth'], fade, low }); // 台脚两米以下，不会挡在镜头和人之间
}
