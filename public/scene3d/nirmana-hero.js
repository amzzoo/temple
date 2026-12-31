// 静山寺 · 化乐天落花树走近时换上的高精度件（#783 第 20 件）。宝莲在 lotus-hero.js 的 loadGreat。形体 nirmana-carve.js（worker 里算），材质 nirmana-material.js。接线照 docs/sutra/places/nirmanarati.md「高精度的宝莲、落花树」。
//   load(T, { air, low, slots, uniforms, fade, mirror, made, less }) → hero.js 要的 { meshes, textures, place(spots), dispose }：几棵一起画，地上四次、倒影两次。
//   spot = { x, y, z, turn, scale: [x, y, z], hue: 0…4, boxes: BOXES }，数字照场景 trees 那一批的每一棵；air：nirmanarati-light.js 的 AIR。
//   made：worker 里先算好的 carve(low)；less：carve(true, 'mirror')，倒影用。
import { PARTS, carve } from './nirmana-carve.js';
import { blossomMaterial } from './nirmana-material.js';

export const WORK = ['nirmana-carve.js', 'carve'], REPLACES = ['trees', 'trees-under'], BOXES = [[0, 0, 0, .4, .6, .4]], MIRROR = ['wood', 'string'];

// 远处那几棵的五种颜色（次序同 LEAVES）改成这样，换的时候不跳：instanceColor 的线性 RGB，可以大于 1（devbox 的 Chrome 实测，六个方向的平均，改后每一色都差不到 1%）
export const FAR = [[1.239, 1.238, 1.222], [1.177, .956, .987], [1.229, 1.124, .821], [.946, 1.199, 1.307], [1.211, 1.018, .907]];

function crowd(T, p, count, material) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p.position, 3)); g.setAttribute('normal', new T.BufferAttribute(p.normal, 3, true)); g.setAttribute('uv', new T.BufferAttribute(p.uv, 2)); g.setAttribute('aKind', new T.BufferAttribute(p.kind, 4)); g.setIndex(new T.BufferAttribute(p.index, 1));
  const m = new T.InstancedMesh(g, material, count); m.boundingSphere = new T.Sphere(); m.count = 0; m.visible = false; return m;
}
export const load = (T, { place = 'nirmana', air, low = false, slots = 2, uniforms = {}, fade = null, mirror = true, made = carve(low), less = mirror ? carve(true, 'mirror') : null } = {}) => plant(T, { name: 'blossom-hero', parts: PARTS, made, less, slots, mirrored: mirror ? MIRROR : [], paint: (part, flip) => blossomMaterial(T, { place, air, uniforms, fade, part, flip }) });
// 一种树几棵一起画：parts 第一样是干，其余是花叶那几批；mirrored：倒影要画的；reach：离树心多远、多高（算包围盒）。龙宫海边的思夷华树（siyi-hero.js）也用
export function plant(T, { name, parts, made, less = null, slots, mirrored = [], paint, reach = [9, 16.5] }) {
  const meshes = [], kit = parts.map((part) => {
    const c = made.crowds[part], n = c ? c.kin.length : 1, m = crowd(T, made.parts[part], n * slots, paint(part, false)), tree = new T.InstancedBufferAttribute(new Float32Array(n * slots * 4), 4), mark = c && new T.InstancedBufferAttribute(new Int8Array(n * slots * 4), 4, true); m.name = `${name}-${part}`; m.renderOrder = 1; const all = [m];
    if (mirrored.includes(part)) { const u = crowd(T, less.parts[part], 1, paint(part, true)); u.instanceMatrix = m.instanceMatrix; u.name = m.name + '-under'; u.renderOrder = 2; all.push(u); }
    for (const e of all) { e.geometry.setAttribute('aTree', tree); if (mark) e.geometry.setAttribute('aMark', mark); } meshes.push(...all); return { c, n, all, tree, mark };
  });
  const M = new T.Matrix4(), L = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3(), v = new T.Vector3(), up = new T.Vector3(0, 1, 0), box = new T.Box3();
  return {
    meshes, textures: [],
    place(spots) {
      const now = spots.slice(0, slots); box.makeEmpty();
      now.forEach((t, k) => { M.compose(p.set(t.x, t.y, t.z), q.setFromAxisAngle(up, t.turn ?? 0), s.set(...(t.scale ?? [1, 1, 1]))); box.expandByPoint(v.set(t.x - reach[0] * s.x, t.y, t.z - reach[0] * s.z)).expandByPoint(v.set(t.x + reach[0] * s.x, t.y + reach[1] * s.y, t.z + reach[0] * s.z));
        for (const { c, n, all, tree, mark } of kit) for (let i = 0; i < n; i++) { const e = k * n + i; if (c) L.fromArray(c.at, i * 16).premultiply(M); else L.copy(M); all[0].setMatrixAt(e, L); tree.setXYZW(e, t.x, t.y, t.z, t.hue ?? c?.kin[i] ?? 0); if (mark) { v.set(c.mark[i * 4], c.mark[i * 4 + 1], c.mark[i * 4 + 2]).applyQuaternion(q); mark.array.set([v.x, v.y, v.z, c.mark[i * 4 + 3]], e * 4); } } });
      for (const { n, all, tree, mark } of kit) { all[0].instanceMatrix.needsUpdate = tree.needsUpdate = true; if (mark) mark.needsUpdate = true; all.forEach((m, k) => { m.count = n * now.length; m.visible = now.length > 0; if (!now.length) return; box.getBoundingSphere(m.boundingSphere); if (k) m.boundingSphere.center.y *= -1; }); }
    },
    dispose() { for (const m of meshes) { m.geometry.dispose(); m.material.dispose(); m.dispose(); } },
  };
}
