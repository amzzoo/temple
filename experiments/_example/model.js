// 例子的另一版：只搭出体量，不是候选。占地从 shared 读，和现有的一样高。
import { PALACE } from '../../shared/trayastrimsa.js';

const body = (T, sides) => {
  const root = new T.Group(), stone = new T.MeshStandardMaterial({ color: 0xe8ba5c, roughness: .35, metalness: .4 }), roof = new T.MeshStandardMaterial({ color: 0xd9a441, roughness: .4 }), W = PALACE.half * 2, all = [];
  const add = (g, m, y) => { const o = new T.Mesh(g, m); o.position.y = y; all.push(g); root.add(o); };
  [[W, 0, 2.2], [W - 5.2, 2.2, 4.3], [W - 10.4, 4.3, 6.2]].forEach(([w, y0, y1]) => add(new T.BoxGeometry(w, y1 - y0, w), stone, (y0 + y1) / 2)); // 三层台
  let y = 6.2; for (const [r, h] of [[19, 16], [15, 14.5], [11.4, 13.5], [8, 12.4]]) { add(new T.CylinderGeometry(r * .8, r * .8, h, sides), stone, y + h / 2); add(new T.ConeGeometry(r, h * .6, sides), roof, y + h * 1.1); y += h * 1.4; }
  root.userData.dispose = () => { root.removeFromParent(); all.forEach((g) => g.dispose()); stone.dispose(); roof.dispose(); };
  return root;
};
export const build = (T) => body(T, 32);
export const buildFar = (T) => body(T, 8);
