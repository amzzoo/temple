// 静山寺 · 须弥山最远的一档（#783）：一百多米外、只剩几十个像素高的栏墙、多罗树、香树。照 kit 里「远」的那一份再省一次，形状、颜色、明暗都从它来，不另做模型。
//   tiny(kit) → { strip, tala, scent }；什么时候换、怎么淡过去在 sumeru-field.js（reach）
import * as T from '../vendor/three.module.min.js';

export const REACH = { strip: 100, tala: 100, scent: 130 }; // 几米以外换；手机一样（省的是同样的面）

// 连在一起的三角形算一块；回传每一块的三角形（顶点号）
function pieces(g) {
  const P = g.getAttribute('position'), I = g.index.array, root = Array.from({ length: P.count }, (_, i) => i), find = (a) => { while (root[a] !== a) a = root[a] = root[root[a]]; return a; }, seen = new Map();
  for (let i = 0; i < P.count; i++) { const k = `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`; if (seen.has(k)) root[find(i)] = find(seen.get(k)); else seen.set(k, i); }
  for (let i = 0; i < I.length; i += 3) { root[find(I[i])] = find(I[i + 1]); root[find(I[i + 1])] = find(I[i + 2]); }
  const out = new Map(); for (let i = 0; i < I.length; i += 3) { const r = find(I[i]); if (!out.has(r)) out.set(r, []); out.get(r).push(I[i], I[i + 1], I[i + 2]); }
  return [...out.values()].map((ix) => { const box = new T.Box3(), v = new T.Vector3(); for (const i of ix) box.expandByPoint(v.fromBufferAttribute(P, i)); return { ix, box, size: box.getSize(new T.Vector3()), tag: g.getAttribute('surface').getX(ix[0]) }; });
}
// 只留挑出来的三角形，再加上新画的（位置自己给，法线、颜色、记号抄最近的那个原来的顶点）
function rebuild(g, keep, extra = []) {
  const from = g.attributes, out = Object.fromEntries(Object.entries(from).map(([k, a]) => [k, []])), index = [], at = new Map();
  const copy = (i) => { for (const [k, a] of Object.entries(from)) for (let c = 0; c < a.itemSize; c++) out[k].push(a.getComponent(i, c)); return out.surface.length - 1; };
  for (const i of keep) { if (!at.has(i)) at.set(i, copy(i)); index.push(at.get(i)); }
  for (const { points, faces, among } of extra) {
    const base = out.surface.length;
    for (const p of points) { let best = among[0], d = Infinity; for (const i of among) { const e = (from.position.getX(i) - p[0]) ** 2 + (from.position.getY(i) - p[1]) ** 2 + (from.position.getZ(i) - p[2]) ** 2; if (e < d) { d = e; best = i; } } const n = copy(best); for (let c = 0; c < 3; c++) out.position[n * 3 + c] = p[c]; }
    for (let i = 0; i < faces.length; i += 3) { // 两面都画的材质照绕的方向翻法线：绕法要和抄来的法线同一边
      const [a, b, c] = [0, 1, 2].map((k) => base + faces[i + k]), at3 = (l, v) => new T.Vector3().fromArray(l, v * 3), n = at3(out.position, b).sub(at3(out.position, a)).cross(at3(out.position, c).sub(at3(out.position, a))), way = n.dot(at3(out.normal, a).add(at3(out.normal, b)).add(at3(out.normal, c)));
      index.push(...(way < 0 ? [a, c, b] : [a, b, c]));
    }
  }
  const o = new T.BufferGeometry(); for (const [k, a] of Object.entries(from)) o.setAttribute(k, new T.BufferAttribute(new Float32Array(out[k]), a.itemSize));
  o.setIndex(index); o.computeBoundingBox(); o.boundingSphere = g.boundingSphere.clone(); return o; // 球照原来的：挑看不看得到时三档一致
}
const quads = (rows) => { const points = rows.flat(), n = rows[0].length, faces = []; for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i + 1 < n; i++) { const a = r * n + i; faces.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } return { points, faces }; };

export function tiny(kit) {
  const strip = kit.get('strip'), tala = kit.get('talaFar'), scent = kit.get('scentFar');
  // 栏墙：网四折剩两折，细柱六面剩交叉两片
  const S = pieces(strip), net = S.find((p) => p.tag === 40), post = S.find((p) => p.tag === 10 && p.size.x < .3), P = strip.getAttribute('position'), droop = (z) => { const y = net.ix.filter((i) => Math.abs(P.getZ(i) - z) < .02).map((i) => P.getY(i)); return [[0, Math.max(...y), z], [0, Math.min(...y), z]]; };
  const { min: a, max: b } = post.box, [t0, t1, t2] = [0, 3, 6].map(droop), slim = [[[a.x, b.y, 0], [b.x, b.y, 0]], [[0, b.y, a.z], [0, b.y, b.z]]].map((top) => ({ ...quads([top, top.map(([x, , z]) => [x, a.y, z])]), among: post.ix }));
  // 多罗树：叶柄细得看不见，不画；树身去掉上下两个盖
  const leaf = pieces(tala), Q = tala.getAttribute('position'), flat = (ix) => ix.filter((_, i) => { const t = ix.slice(i - i % 3, i - i % 3 + 3).map((v) => Q.getY(v)); return Math.max(...t) - Math.min(...t) > .01; });
  // 香树：每一团四圈六边（四十四面）剩两圈五边（二十面）；五边的放大一点，影子一样大
  const crowns = pieces(scent).filter((p) => p.ix.length > 60), blob = ({ ix, box, size }) => {
    const c = box.getCenter(new T.Vector3()), r = size.x / 2 * 1.045, y = (k) => box.min.y + size.y * k, ring = (k, w, turn) => Array.from({ length: 5 }, (_, i) => [c.x + Math.cos((i + turn) / 5 * Math.PI * 2) * r * w, y(k), c.z + Math.sin((i + turn) / 5 * Math.PI * 2) * r * w]);
    const points = [[c.x, y(0), c.z], ...ring(.27, 1, 0), ...ring(.66, .95, 0), [c.x, y(1), c.z]], faces = []; for (let i = 0; i < 5; i++) { const j = (i + 1) % 5, p = 1 + i, q = 1 + j; faces.push(0, p, q, p, p + 5, q, q, p + 5, q + 5, p + 5, 11, q + 5); } return { points, faces, among: ix };
  };
  return {
    strip: rebuild(strip, S.filter((p) => p !== net && p !== post).flatMap((p) => p.ix), [{ ...quads([[t0[0], t1[0], t2[0]], [t0[1], t1[1], t2[1]]]), among: net.ix }, ...slim]),
    tala: rebuild(tala, leaf.filter((p) => p.tag !== 11).flatMap((p) => (p.tag === 10 ? flat(p.ix) : p.ix))),
    scent: rebuild(scent, pieces(scent).filter((p) => p.ix.length <= 60).flatMap((p) => p.ix), crowns.map(blob)),
  };
}
