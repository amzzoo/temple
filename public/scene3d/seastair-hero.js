// 静山寺 · 龙宫入海宝阶的高精度件（#783 第 17 件）：一段 3.2 米一个 spot，两段坡各二十段。形体在 seastair-carve.js，材质是龙宫自己的（native-hero.js）。
import * as T from '../vendor/three.module.min.js';
import { native } from './native-hero.js';
import { STAIRS, REST, elevation } from '../shared/naga.js';

const LONG = 3.2, DROP = 1.1, FLIGHTS = [[STAIRS.z0, REST.z0], [REST.z1, STAIRS.z1]]; // 同 seastair-carve.js、naga-land.js
// 圈住的是栏楯那几间的原点（x ±7.75、±2.95）。z 只圈 5 厘米：阶首的宝柱（差 10 厘米以上）、平台的栏楯不跟着换
export const spots = () => FLIGHTS.flatMap(([a, b], f) => Array.from({ length: 20 }, (_, i) => {
  const z = a - i * LONG, y = elevation(0, z), drop = y - elevation(0, z - LONG);
  return { x: 0, y: y - drop / 2, z: z - LONG / 2, mid: .6, size: 8.4, at: [y, z, drop], boxes: [[0, y, z, 8.2, .6, .05]], rails: (f ? i < 19 : i > 0) ? [-7.75, -2.95, 2.95, 7.75] : [-7.75, 7.75] };
}));
const place = { // 级面要平，照比例拉高；栏楯的柱子要直、高矮不变，斜着推
  steps: ({ at: [y, z, d] }) => [new T.Matrix4().makeScale(1, d / DROP, 1).setPosition(0, y, z)],
  rail: ({ at: [y, z, d], rails }) => rails.map((x) => new T.Matrix4().set(1, 0, 0, x, 0, 1, (d - DROP) / LONG, y + .02, 0, 0, 1, z, 0, 0, 0, 1)),
};
spots.parts = () => place;
// 龙宫的材质照每一件的原点把明暗差开一点（naga-water.js 的 vC）；阶身是一整条、原点在零，所以贴上去的几段补回同一个明暗
const even = ({ at: [, z] }) => { const s = Math.sin(z * 78.2) * 43.7; return .88 / (.88 + .2 * (s - Math.floor(s))); };
// cut：挡在镜头和人之间的那一间会打成网点（同原来的栏楯）
export const load = ({ made, material, cut, was, slots, uniforms }) => native({ parts: [{ name: 'sea-steps', made: made.steps, max: slots, at: place.steps, material, tint: true, dye: even }, { name: 'sea-rail', made: made.rail, max: slots * 4, at: place.rail, material: cut, tint: true }], was, uniforms });
