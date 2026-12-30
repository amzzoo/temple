// 静山寺 · 须弥山海边通往龙宫的三道宝路（#705）：铺在沙上，一路没进海里。
// 经（海龙王经卷三）只写宝阶从海边通到龙宫；放在须弥山的东岸是设计。左右照走下去（朝东）的方向算：左琉璃、中金、右银，和 shared/naga.js 一致
import { Mould, stairPost, rail } from './naga-parts.js';
import * as T from '../vendor/three.module.min.js';

const LANES = [['lapis', -2.15], ['gold', 0], ['silver', 2.15]], END = 46;
// sand(x)：那里沙面多高
export function seaGate({ x0, z, sand, envMap, lowPower }) {
  const m = new Mould(), group = new T.Group(), D = .55, y = (x) => sand(x) + .1;
  for (const [key, dz] of LANES) for (let x = x0; x < END; x += D) { // 一级一级；踏面的中间正好在坡上
    const h = (y(x) + y(x + D)) / 2, k = Math.round((x - x0) / D) % 2 ? .92 : 1.06;
    m.ink(key, k).box(x, h - .3, z + dz - .98, x + D - .03, h, z + dz + .98, false); m.ink('gold', .8).box(x + D - .03, h - .3, z + dz - .98, x + D, h - .03, z + dz + .98, false);
  }
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .3, envMap, envMapIntensity: .8 }), add = (g, x, yy, zz, ry = 0) => { const o = new T.Mesh(g, mat); o.position.set(x, yy, zz); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; group.add(o); };
  add(m.done(), 0, 0, 0);
  const many = (g, rows) => { const o = new T.InstancedMesh(g, mat, rows.length), p = new T.Object3D(); rows.forEach(([x, yy, zz, ry, tilt = 0], i) => { p.rotation.set(tilt, ry, 0, 'YXZ'); p.position.set(x, yy, zz); p.updateMatrix(); o.setMatrixAt(i, p.matrix); }); o.computeBoundingSphere(); o.castShadow = true; group.add(o); };
  many(stairPost(), [-1, 1].map((s) => [x0 + .1, 0, z + s * 3.75, 0]));
  const rows = []; for (const s of [-1, 1]) for (let x = x0 + 1; x < END - 6; x += 2) rows.push([x, y(x), z + s * 3.5, Math.PI / 2, Math.atan2(y(x) - y(x + 2), 2)]);
  many(rail(2, 0, lowPower), rows); group.name = 'sea-gate'; return group;
}
