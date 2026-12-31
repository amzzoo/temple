// 静山寺 · 三道宝阶最近的几间栏楯，高精度的（#783）。走近了才下载（hero.js）；形体和贴图都是算出来的（stairs-carve.js，在 worker 里），这里只把数字装进画面。
import * as T from '../vendor/three.module.min.js';
import { LAYOUT, SLOPE, stoneMaterial } from './jeweled-stairs.js';

export const FULL = 3;
export async function build({ tier, slots, uniforms, lowPower, away }) {
  const made = await away('stairs-carve.js', 'carve', tier, { BAY: LAYOUT.BAY, SLOPE }), { size, layers, data } = made.map;
  const map = new T.DataArrayTexture(data, size, size, layers); Object.assign(map, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: lowPower ? 2 : 4, needsUpdate: true });
  const material = stoneMaterial({ ...uniforms, uCarve: { value: map } }, lowPower, true), m4 = new T.Matrix4(), meshes = {};
  for (const level of ['fine', 'plain']) for (const [k, n] of made[level] ? [['bay', slots], ['post', slots], ['newel', slots * 2]] : []) {
    const g = new T.BufferGeometry(), a = made[level][k]; for (const q of ['position', 'normal', 'color']) g.setAttribute(q, new T.BufferAttribute(a[q], 3)); g.setAttribute('uv', new T.BufferAttribute(a.uv, 2)); g.setIndex(new T.BufferAttribute(a.index, 1));
    g.setAttribute('aStone', new T.InstancedBufferAttribute(new Float32Array(n), 1)); g.computeBoundingSphere();
    const o = meshes[level + k] = new T.InstancedMesh(g, material, n); o.name = `stairs-hero-${k}${level === 'fine' ? '' : '-plain'}`;
  }
  const put = (o, stone, x, y, z, sx = 1) => { const i = o.count++; o.setMatrixAt(i, m4.makeScale(sx, 1, 1).setPosition(x, y, z)); o.geometry.attributes.aStone.setX(i, stone); };
  return {
    meshes: Object.values(meshes), textures: [map],
    place(spots) { // 近的在前：最近的 FULL 间用最细的形体
      for (const o of Object.values(meshes)) o.count = 0;
      spots.forEach(({ x, y, z, stone, bay, post, newels }, i) => { const rail = (px) => y - SLOPE * (px - x), k = made.plain && i >= FULL ? 'plain' : 'fine'; put(meshes[k + 'bay'], stone, bay[0], bay[1], z, bay[2]); if (post !== null) put(meshes[k + 'post'], stone, post, rail(post), z); for (const n of newels) put(meshes[k + 'newel'], stone, n, rail(n), z); });
      for (const o of Object.values(meshes)) { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = o.geometry.attributes.aStone.needsUpdate = true; }
    },
    dispose() { for (const o of Object.values(meshes)) { o.geometry.dispose(); o.dispose(); } material.dispose(); map.dispose(); },
  };
}
