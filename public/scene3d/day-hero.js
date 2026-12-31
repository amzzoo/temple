// 静山寺 · 昼度树走近时换上的高精度件（#783，整个清单的第一件）。形体 day-carve.js（worker 里算），材质 day-material.js。接线照 docs/sutra/places/trayastrimsa.md「高精度的昼度树」。
//   buildHero(T, low, { uniforms, fade, made }) → 一组六件：干枝（带云的底子）、近看的花、铺满的花、花苞、叶、光。原点在树脚，1 单位 1 米，不用再放大。
//   load(T, { low, uniforms, fade, made }) → hero.js 要的 { meshes, textures, place(spots), dispose }；spot = { x, y, z, boxes: BOXES }。
//   uniforms：场景共用的 peek、clock；made：worker 里先算好的 carve(low)；fade：hero.js 的交叠。
import { PARTS, carve } from './day-carve.js';
import { dayMaterial } from './day-material.js';
import { shapes } from './tree-hero.js';

// 圈住原来那几件的原点 [中心, 半边长]：干的原点在树脚，花云的原点在 5.5 米以上。中间空着，地上的花不会跟着淡掉
export const BOXES = [[0, 0, 0, .3, .3, .3], [0, 18.5, 0, 16, 13, 16]], REPLACES = ['day-tree', 'day-tree-crown'], WORK = ['day-carve.js', 'carve'];

// 远处那棵的五种花色（day-tree-crown 的 instanceColor，次序同 trayastrimsa-scene.js 那一串）改成这样，换的时候颜色才接得上。照实测的平均色换算的，没有再回头量
export const FAR = [0xf58265, 0xfbad7d, 0xfcd776, 0xf37f85, 0xfee8b5];

export function buildHero(T, low = false, { uniforms = {}, fade = null, made = carve(low) } = {}) {
  const kit = shapes(T, made, low, PARTS), group = new T.Group(); group.name = 'day-tree-hero';
  for (const part of PARTS) { const m = kit.mesh(part, dayMaterial(T, { part, map: kit.map, uniforms, fade })); m.name = `day-hero-${part}`; if (part === 'glow') { m.renderOrder = 2; m.frustumCulled = false; } group.add(m); } // 花瓣在着色器里落下来，外框不准
  group.userData.textures = [kit.map]; group.userData.dispose = () => { for (const o of group.children) { o.material.dispose(); o.dispose?.(); } kit.dispose(); }; return group;
}
export function load(T, opts = {}) {
  const g = buildHero(T, opts.low, opts), meshes = [...g.children]; g.remove(...meshes);
  return { meshes, textures: g.userData.textures, place(spots) { const s = spots[0]; for (const o of meshes) { o.visible = !!s; if (s) { o.position.set(s.x, s.y ?? 0, s.z); o.updateMatrixWorld(true); } } }, dispose() { for (const o of meshes) o.removeFromParent(); g.add(...meshes); g.userData.dispose(); } };
}
