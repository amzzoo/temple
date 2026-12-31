// 对比版模板：整个文件夹复制成 experiments/<Issue 编号>-<短名>/，再改这里。规矩见 docs/COMPARE.md。
// 单位米，Y 向上，+Z 朝南，底面中心是原点。T 由外面传进来，不自己 import three（同一页只能有一份）。
const make = (T, sides) => {
  const g = new T.CylinderGeometry(.8, 1, 2, sides).translate(0, 1, 0), m = new T.MeshStandardMaterial({ color: 0xb79a63, roughness: .6 }), root = new T.Group();
  root.add(new T.Mesh(g, m));
  root.userData.dispose = () => { root.removeFromParent(); g.dispose(); m.dispose(); };
  return root;
};
export const buildHero = (T) => make(T, 64); // 近看（2 米）。只做一档的话，只留 build
export const build = (T) => make(T, 24);     // 平常
export const buildFar = (T) => make(T, 8);   // 远处
// 对照机位不写就照实物大小自动取（experiments/views.js）。要看特定的角度才写：
// export const views = { eave: [眼 x, y, z, 看向 x, y, z, 垂直视角] };
