// 静山寺 · 七宝行树走近时换上的高精度件（#783）：忉利天、兜率天、须弥山共用。形体在 tree-carve.js（worker 里算），材质在 tree-material.js。接线照 docs/sutra/places/trayastrimsa.md「高精度的行树」。
//   buildHero(T, low, { form, pair, place, uniforms, fade, made }) → 一棵（Group，四件：干枝、叶、花、果）。原点在树脚，大小和场景里同一种树的几何一样；转角、放大照场景那一棵的。
//   load(T, { form, place, low, slots, uniforms, fade, made }) → hero.js 要的 { meshes, textures, place(spots), dispose }：几棵共用一份形体；spot = { x, y, z, turn, scale: [x, y, z], pair }。
//   uniforms：场景共用的 peek、clock（须弥山还有 sunDir）；made：worker 里先算好的 carve(low, form)；fade：hero.js 的交叠。
import { carve } from './tree-carve.js';
import { treeMaterial } from './tree-material.js';

// 长阿含经卷二十，善见城（大正 1，忉利天品）：根枝一种宝，叶、花、果另一种
export const SUTRA = '其金樹者金根金枝銀葉花實，其銀樹者銀根銀枝金葉花實，其水精樹水精根枝琉璃花葉，其琉璃樹琉璃根枝水精花葉，其赤珠樹赤珠根枝馬瑙花葉，馬瑙樹者馬瑙根枝赤珠花葉，車𤦲樹者車𤦲根枝眾寶花葉';
export const TREASURES = ['金', '銀', '水精', '琉璃', '赤珠', '馬瑙', '車𤦲', '眾寶'];
export const PAIRS = [[0, 1], [1, 0], [2, 3], [3, 2], [4, 5], [5, 4], [6, 7]]; // [根枝, 叶花果]，次序和 traya-plants.js、sumeru-forms.js 的 PAIRS 一样
// 远看的平均色，照 PAIRS 的次序（devbox 的 Chrome 实测：同一棵、同样的光、六个方向，没压色调）。把原来的树调成这样，换的时候颜色不跳：
//   row：[干的 instanceColor, 树冠的 instanceColor]；grove：整棵的 instanceColor（原来那棵干和叶是同一个颜色乘上去的，只对得上平均）；tala：原来的颜色要乘的倍数（它的颜色在材质里照 pair 挑）
export const FAR = {
  row: [[0xa48455, 0xf2ffff], [0x9da7bc, 0xffd36e], [0xb8d9e8, 0x338dea], [0x3e72b2, 0xbfe8fc], [0xb94443, 0xc99470], [0xb68169, 0xcf464a], [0xc8beb6, 0xcabbca]],
  grove: [0xd4e8ff, 0xe0c89b, 0x70b9ff, 0xa9edff, 0xad7f86, 0xcb718d, 0xc2c8e3],
  tala: [[1.17, 1.34, 1.59], [1.09, 1.07, 0.96], [0.85, 1.17, 1.69], [1.09, 1.32, 1.57], [1.03, 1.14, 1.32], [1.31, 1.05, 1.42], [1.55, 1.23, 1.79]],
};
export const PLACE = { row: 'traya', grove: 'tushita', tala: 'sumeru' }; // 每种外形是哪个景的
export const REPLACES = { row: ['tree-trunk', 'tree-crown'], grove: ['trees', 'trees-far'], tala: ['tala', 'talaFar'] }, WORK = ['tree-carve.js', 'carve'];
export const PARTS = ['wood', 'leaf', 'flower', 'fruit'];

// 数字 → 几何；几棵树共用
export function shapes(T, made, low, parts = PARTS) {
  const { size, layers, data } = made.map, map = new T.DataArrayTexture(data, size, size, layers); Object.assign(map, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: low ? 2 : 8, needsUpdate: true });
  const kit = {}; for (const k of parts) {
    const p = made.parts[k], g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p.position, 3)); g.setAttribute('normal', new T.BufferAttribute(p.normal, 3, true)); g.setAttribute('uv', new T.BufferAttribute(p.uv, 2)); g.setAttribute('aKind', new T.BufferAttribute(p.kind, 4)); g.setIndex(new T.BufferAttribute(p.index, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    kit[k] = { g, n: 1 }; const c = made.crowds[k]; if (!c) continue;
    g.setAttribute('aMark', new T.InstancedBufferAttribute(c.mark, 4, true)); g.setAttribute('aKin', new T.InstancedBufferAttribute(c.kin, 1)); kit[k].n = c.kin.length; kit[k].at = new T.InstancedBufferAttribute(c.at, 16);
  }
  const mesh = (k, material) => { const { g, n, at } = kit[k]; if (!at) return new T.Mesh(g, material); const o = new T.InstancedMesh(g, material, 1); o.instanceMatrix = at; o.count = n; o.boundingSphere = kit[k].ball ??= (o.computeBoundingSphere(), o.boundingSphere); return o; };
  return { map, mesh, dispose() { for (const { g } of Object.values(kit)) g.dispose(); map.dispose(); } };
}
const paint = (meshes, pair) => meshes.forEach((o) => { const u = o.material.uniforms; u.uWood.value = pair[0]; u.uLeaf.value = pair[1]; });
function tree(T, kit, o) { return PARTS.map((part) => { const m = kit.mesh(part, treeMaterial(T, { ...o, part, map: kit.map })); m.name = `tree-hero-${part}`; return m; }); }

export function buildHero(T, low = false, { form = 'row', pair = 0, place = PLACE[form], uniforms = {}, fade = null, made = carve(low, form) } = {}) {
  const kit = shapes(T, made, low), group = new T.Group(); group.name = `tree-hero-${form}`; group.add(...tree(T, kit, { form, place, low, uniforms, fade, pair: PAIRS[pair] }));
  group.userData.textures = [kit.map]; group.userData.dispose = () => { for (const o of group.children) { o.material.dispose(); o.dispose?.(); } kit.dispose(); }; return group;
}
export function load(T, { form = 'row', place = PLACE[form], low = false, slots = 3, uniforms = {}, fade = null, made = carve(low, form) } = {}) {
  const kit = shapes(T, made, low), trees = Array.from({ length: slots }, () => tree(T, kit, { form, place, low, uniforms, fade, pair: PAIRS[0] })), meshes = trees.flat();
  return {
    meshes, textures: [kit.map],
    place(spots) { trees.forEach((t, i) => { const s = spots[i]; for (const o of t) { o.visible = !!s; if (!s) continue; o.position.set(s.x, s.y, s.z); o.rotation.y = s.turn ?? 0; o.scale.set(...(s.scale ?? [1, 1, 1])); o.updateMatrixWorld(true); } if (s) paint(t, PAIRS[s.pair ?? 0]); }); },
    dispose() { for (const o of meshes) { o.material.dispose(); o.dispose?.(); } kit.dispose(); },
  };
}
