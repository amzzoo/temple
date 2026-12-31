// 没有写 views 的，照实物的包围盒取三个机位：眼 x y z、看向 x y z、垂直视角。+Z 是正面。
export function viewsOf(T, root) {
  const b = new T.Box3().setFromObject(root), s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()), fov = 45, r = (v) => +v.toFixed(2);
  const back = Math.max(s.y, s.x, s.z) / 2 / Math.tan(fov * Math.PI / 360) * 1.25 + Math.max(s.x, s.z) / 2, eye = Math.min(b.min.y + 1.65, b.max.y); // 大件从人的高度看近处，小件平视
  return {
    full: [c.x + back * .5, c.y + s.y * .15, c.z + back * .87, c.x, c.y, c.z, fov].map(r),
    front: [c.x, c.y, c.z + back, c.x, c.y, c.z, fov].map(r),
    near: [c.x, eye, b.max.z + Math.min(3, Math.max(.6, back * .3)), c.x, Math.min(eye + s.y * .1, b.max.y), c.z, 60].map(r),
  };
}
