// 静山寺 · 婆罗浮屠换石构件的口子（#778、#733）：现在用的是 borobudur-carve.js 里我们自己做的第一版，别人的版本从这里换上来比。别人做的件：每件一个合并好的几何，原点在底面中心，脸朝 +Z，build(T) 是近的、buildFar(T) 是远的。
// 件到了，在 KIT 里写一行就换掉同名的那一种（niche、finial、lattice、square、gate、makara、lion、spout；square 是最上一层圆台 16 座方孔的漏孔塔），摆放、剔除、远近、淡出都不用动：
//   import * as LION from './borobudur-kit-lion.js';   KIT.lion = { build: LION.build, buildFar: LION.buildFar };
// 场景里的件朝 +X、龛和门的原点在正面的脚下，所以还可以写 scale（倍数）、shift（转到朝 +X 以后再挪 [x, y, z] 米）、glow(x, y, z)（这一点离里面的光多远，回传 null 就是石头）。
import * as T from '../vendor/three.module.min.js';

export const KIT = {};
// 转成场景要的样子：朝 +X，有 color（受到多少天光）、uv（以米计，排石缝）、cell（第四个数 1 = 被里面的光照着）
export function fit(source, { scale = 1, shift = [0, 0, 0], glow = null } = {}) {
  const g = source.clone().scale(scale, scale, scale).rotateY(Math.PI / 2).translate(...shift); if (!g.attributes.normal) g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, N = p.count, uv = new Float32Array(N * 2), cell = new Float32Array(N * 4), had = g.attributes.color, color = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), far = glow?.(x, y, z) ?? null, ax = Math.abs(n.getX(i)), az = Math.abs(n.getZ(i)); if (far !== null) { cell[i * 4 + 3] = 1; uv[i * 2] = far; } else { uv[i * 2] = n.getY(i) > .72 ? x : ax > az ? -z : x; uv[i * 2 + 1] = n.getY(i) > .72 ? z : y; } color.fill(had ? Math.min(1.05, (had.getX(i) + had.getY(i) + had.getZ(i)) / 3) : 1, i * 3, i * 3 + 3); }
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); for (const [k, a, s] of [['uv', uv, 2], ['color', color, 3], ['cell', cell, 4]]) g.setAttribute(k, new T.BufferAttribute(a, s)); if (!g.index) g.setIndex(Array.from({ length: N }, (_, i) => i)); g.clearGroups(); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
// 有换件就用换件，没有就用自己做的
export const pick = (name, own) => (far) => { const k = KIT[name]; if (!k) return own(far); const s = (far && k.buildFar || k.build)(T), g = fit(s, k); s.dispose(); return g; };
