// 例子：把网站现有的一件（忉利天的帝释宫）包成可以对比的样子。照这个写自己的 current.js。
// 部件档的函数多半回传几何（BufferGeometry），材质在那一处的 *-look.js，摆法在 *-scene.js；三样都从网站的档 import，不抄。
import { sakraPalace } from '../../public/scene3d/traya-palaces.js';
import { materials, netTexture, noiseTexture } from '../../public/scene3d/traya-look.js';
import { createField } from '../../public/scene3d/traya-field.js';
import { contactMap } from '../../public/scene3d/ground-shadow.js';
import { createFinish } from '../../public/scene3d/finish.js';

const AREA = { x0: -60, x1: 60, z0: -60, z1: 60 };
// lod：2 近、1 中、0 远，和 trayastrimsa-scene.js 的 put('palace', …) 一样
function palace(T, lod) {
  const root = new T.Group(), fin = createFinish({}), touch = contactMap(AREA, [], 8), blank = noiseTexture(8), net = netTexture(); // 材质要的贴图：地面图、接触阴影用空的
  const mat = materials({ fin, tex: { noise: noiseTexture(), net, near: touch.map, plan: blank }, peek: { value: new T.Vector4() }, clock: { value: 0 }, area: touch.area });
  const field = createField(root), mesh = field.add('palace', mat.stone, [[sakraPalace(lod), Infinity]], [[0, 0, 0]], [0xd9a441]); // 顶点里要有的 swap、每一座的瓦色由它加
  root.userData.dispose = () => { root.removeFromParent(); mesh.geometry.dispose(); mesh.dispose(); for (const m of Object.values(mat)) m.dispose?.(); for (const t of [touch.map, blank, net]) t.dispose(); };
  return root;
}
export const buildHero = (T) => palace(T, 2);
export const build = (T) => palace(T, 1);
export const buildFar = (T) => palace(T, 0);
// 那一处自己的灯和反光（照 trayastrimsa-scene.js）；两边都用它，才比得公平
export async function light(T, scene, renderer) {
  const sun = new T.DirectionalLight(0xffeccb, 3.1); sun.position.set(-.62, .62, .5); scene.add(sun, new T.HemisphereLight(0xe6f0ff, 0xdcb482, .62)); scene.background = new T.Color(0xc3d6e2);
  renderer.shadowMap.enabled = false; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1;
  scene.environment = (await createFinish({ renderer }).reflections({ zenith: 0x3563ab, sky: 0xa9c9e2, horizon: 0xfbe6c0, ground: 0xc79a55, light: [-.5, .5, .6] })).texture; scene.environmentIntensity = .55;
}
