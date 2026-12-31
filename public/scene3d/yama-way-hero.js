// 静山寺 · 夜摩天主路两边的宝铃树、路中间的宝门：高精度件怎么装（#783 第 18、19 件）。形体在 yama-way-carve.js，材质是夜摩天自己的（native-hero.js）。
import * as T from '../vendor/three.module.min.js';
import { native } from './native-hero.js';
import { bones, KINDS } from './yama-build.js';

const FILE = 'yama-way-carve.js', hue = new T.Color(), put = (x, y, z, a = 0, s = 1) => new T.Matrix4().makeRotationY(a).scale(new T.Vector3(s, s, s)).setPosition(x, y, z);
// 骨架抄成数字送进 worker：枝和原来的叶团接得上
export const plain = (kind) => { const { k, tall, limbs } = bones(kind), a = (v) => v.toArray(); return { kind, r: k.r, first: k.first, tall, limbs: limbs.map((l) => ({ line: [l.from, l.knee, l.c].map(a), w: l.w, t: l.t, twigs: l.twigs.map((q) => q.map(a)) })) }; };
// trees：场景里每一棵 { kind, x, y, z, turn, k, bark }（k：放大多少）；gates：[[x, y, z], …]；was(名字) → 原来那几个网格
export const pieces = ({ mat, was, trees, gates }) => {
  const kinds = Object.keys(KINDS).filter((k) => trees.some((t) => t.kind === k));
  return [
    { key: '宝铃树', near: 11, far: 14, fade: 1000, tiers: { hero: { slots: 2, faces: 2 * 29000 }, mid: { slots: 2, faces: 2 * 4500 } }, spots: trees.map((t) => ({ ...t, mid: 4, size: 5, boxes: [[t.x, t.y, t.z, .05, .05, .05]] })),
      load: async ({ tier, slots, uniforms, away }) => { const parts = []; for (const k of kinds) { const made = await away(FILE, 'tree', tier !== 'hero', plain(k)), at = (s) => (s.kind === k ? [put(s.x, s.y, s.z, s.turn, s.k)] : []); parts.push({ name: `tree-wood-${k}`, made: made.wood, max: slots, material: mat.bark, tint: true, dye: (s) => hue.setHex(s.bark), at }, { name: `tree-bells-${k}`, made: made.gems, max: slots, material: mat.gem, at }); } return native({ parts, was: was(/^tree-trunk-(?!far-)/), uniforms }); } },
    { key: '宝门', near: 14, far: 18, fade: 1000, tiers: { hero: { slots: 1, faces: 43000 }, mid: { slots: 1, faces: 8000 } }, spots: gates.map(([x, y, z]) => ({ x, y, z, mid: 8, size: 9, area: [x - 6.7, z - 1.1, x + 6.7, z + 1.1], boxes: [[x, y, z, .1, .1, .1]] })),
      load: async ({ tier, uniforms, away }) => native({ parts: [{ name: 'gate', made: (await away(FILE, 'gate', tier !== 'hero')).gate, max: 1, material: mat.gem, at: (s) => [put(s.x, s.y, s.z)] }], was: was(/^gates$/), uniforms }) },
  ];
};
