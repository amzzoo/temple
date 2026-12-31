// 静山寺 · 把 native-carve.js 刻好的形体装起来，用场景自己的材质（#783 第 14、15、17 件）。换的时候照 hero.js 的网点。
import * as T from '../vendor/three.module.min.js';
import { heroic, worn } from './hero.js';

const shade = new T.Color(), SIZE = { position: 3, normal: 3, color: 3, shine: 1, mat: 3, uv: 2 };
export function geometry(p) {
  const g = new T.BufferGeometry(); for (const k in SIZE) if (p[k]) g.setAttribute(k, new T.BufferAttribute(p[k], SIZE[k], k === 'normal')); g.setIndex(new T.BufferAttribute(p.index, 1)); g.computeBoundingSphere(); return g;
}
// 和原来共用时钟、贴图、peek，只多一个淡入
function fresh(m, uniforms) { const u = m.uniforms; m.uniforms = {}; const c = m.clone(); m.uniforms = u; c.uniforms = { ...u, ...uniforms }; c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; return heroic(c, uniforms); }

const where = new T.Matrix4(), q = new T.Vector3(), way = new T.Vector3(), off = new T.Vector3();
// 镜头到人的线（到九成为止，同 naga-cull.js）离 p 不到 r 米
export const blocks = (eye, man, p, r) => { way.subVectors(man, eye); const t = Math.min(.9, Math.max(0, off.subVectors(p, eye).dot(way) / (way.lengthSq() || 1))); return off.addScaledVector(way, -t).length() < r; };
// parts：[{ name, made（bare 的数字）, material, max 最多几个, tint 是不是要 instanceColor, dye(spot, 第几个) → 整件乘多少，或一个 Color（不写是 1）, at(spot) → [Matrix4, …], cut: { material, r, y } 会挖洞的那一种：平常不用（有 discard 就不能先比深度，慢），镜头到人的那条线离哪一件（原点上去 y 米）不到 r 米才换上，要每格叫 tend }]；was：换掉的那几个网格
export function native({ parts, was, uniforms, single = false }) {
  const paints = new Map(), paint = (m) => paints.get(m) ?? paints.set(m, fresh(m, uniforms)).get(m);
  const all = parts.map(({ name, made, material, max, tint, dye, at, cut }) => { const m = new T.InstancedMesh(geometry(made), paint(material), max); m.name = `hero-${name}`; m.count = 0; m.visible = false; if (tint) for (let i = 0; i < max; i++) m.setColorAt(i, new T.Color(1, 1, 1)); m.boundingSphere = new T.Sphere(); return { m, at, dye, max, cut, two: cut && [m.material, paint(cut.material)] }; });
  const kit = worn({
    meshes: all.map((q) => q.m), textures: [],
    place(spots) { for (const { m, at, dye, max } of all) { let n = 0; for (const s of spots) { let i = 0; for (const M of at(s)) if (n < max) { if (dye) { const c = dye(s, i++); m.setColorAt(n, c.isColor ? c : shade.setScalar(c)); } m.setMatrixAt(n++, M); } } if (dye && n) m.instanceColor.needsUpdate = true; m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); } } },
    tend(eye, man) { for (const { m, cut, two } of all) if (cut && m.visible) { let hit = false; if (man) for (let i = 0; i < m.count && !hit; i++) { m.getMatrixAt(i, where); hit = blocks(eye, man, q.setFromMatrixPosition(where).setY(q.y + cut.y), cut.r); } m.material = two[+hit]; } },
    dispose() { for (const { m } of all) { m.geometry.dispose(); m.dispose(); } for (const c of paints.values()) c.dispose(); },
  }, was, uniforms, single);
  for (const { m, two } of all) if (two) { const o = new T.InstancedMesh(m.geometry, two[1], 1); if (m.instanceColor) o.setColorAt(0, new T.Color()); kit.also.push(o); } // 会挖洞的那一种也先编译好，用到时不停一下
  return kit;
}

const turned = (x, y, z, a = 0) => new T.Matrix4().makeRotationY(a).setPosition(x, y, z);
// 兜率天四角宝柱：at 是四根的 [x, z]。原来四根是同一批，柱身、珠串、小阁各转各的角度。s.y 放在半腰：地上走、飞到柱腰都算「近」
export const pillars = ({ at, was, ...rest }) => ({
  key: '四角宝柱', near: 28, far: 33, fade: 1100, tiers: { hero: { slots: 1, faces: 61500 }, mid: { slots: 1, faces: 20000 } }, spots: at.map(([x, z], k) => ({ x, y: 15, z, k, size: 16, boxes: [[x, 46, z, 4.4, 48, 4.4]] })), ...rest,
  load: async ({ tier, slots, uniforms, away }) => {
    const made = await away('pillar-carve.js', 'carve', tier !== 'hero'), olds = was(), { material } = olds.find((o) => o.name === 'pillars'), part = (name, turn) => ({ name: 'pillar-' + name, made: made[name], max: slots, material, at: (s) => [turned(s.x, 0, s.z, turn * s.k)] });
    return native({ parts: [part('shaft', .7), part('pavilions', -1), part('strings', 1)], was: olds, uniforms });
  },
});
// 夜摩天角峰：独一件，换完就不送原来的
export const horn = ({ at: { x, y, z }, was, ...rest }) => ({
  key: '角峰', near: 30, far: 35, fade: 1000, tiers: { hero: { slots: 1, faces: 80000 }, mid: { slots: 1, faces: 19500 } }, spots: [{ x, y: y + 12, z, size: 16, boxes: [[x, y, z, 3, 3, 3]] }], saves: () => was().reduce((n, o) => n + (o.visible ? o.geometry.index.count / 3 : 0), 0), ...rest,
  load: async ({ tier, uniforms, away }) => { const olds = was(); return native({ parts: [{ name: 'horn', made: (await away('horn-carve.js', 'carve', tier !== 'hero')).horn, max: 1, material: olds[0].material, at: () => [turned(x, y, z)] }], was: olds, uniforms, single: true }); },
});
