// 静山寺 · 龙宫大殿师子座走近时换上的高精度件（#783）。形体在 throne-carve.js，材质在 carve-material.js。
//   buildHero(T, low, { uniforms, fade, made }) → Group：原点在座的正中、殿的地面，朝 +z，已经照场景放大 1.7 倍，不用再放大；换掉场景里的 `throne`、`silks`，宝盖（throne-canopy）不动。
//   uniforms：龙宫材质的 mat.U（clock、peek、grain、caus、pool）；made：在 worker 里先算好的 carve(low)，不给就当场算；fade：hero.js 的交叠。收掉用 group.userData.dispose()。
import { FLOOR, HALL, THRONE } from '../shared/naga.js';
import { LIGHT, WATER } from './naga-water.js';
import { assemble } from './carve-material.js';
import { carve } from './throne-carve.js';

export const SPOT = Object.freeze({ x: THRONE.x, y: FLOOR + HALL.high, z: THRONE.z }), REPLACES = ['throne', 'silks'], WORK = ['throne-carve.js', 'carve'];
export function buildHero(T, low = false, { uniforms = {}, fade = null, made = carve(low) } = {}) {
  const grey = (v) => { const t = new T.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1); t.needsUpdate = true; return { value: t }; }, need = { clock: { value: 0 }, ...uniforms }; for (const k of ['grain', 'caus', 'pool']) need[k] ??= grey(k === 'grain' ? 128 : 0);
  return assemble(T, made, { name: 'throne-hero', place: 'sea', air: WATER + LIGHT, uniforms: need, peel: ['upper'], fade, low }); // 座身和师子矮，不会挡在镜头和人之间；背光、天缯会
}
