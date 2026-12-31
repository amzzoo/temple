// 静山寺 · 琉璃地映出来的城和人：从地面底下对称的一点再画一次，只画三样：线条干净的一座简城（vaidurya-forms.js 的 mirrorCity）、焰网、访客；天由地自己算。
import * as T from '../vendor/three.module.min.js';

// 一块一块分开（四角各一块，照三角形的中心）：镜头背后的不画，近的先画
const BLOCK = 90;
function tilesOf(g) {
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position.array, all = new Map();
  for (let i = 0; i < p.length; i += 9) { const k = `${Math.floor((p[i] + p[i + 3] + p[i + 6]) / 3 / BLOCK)},${Math.floor((p[i + 2] + p[i + 5] + p[i + 8]) / 3 / BLOCK)}`; if (!all.has(k)) all.set(k, []); all.get(k).push(i / 3); }
  return [...all.values()].map((list) => { const q = new T.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) { const n = a.itemSize, out = new a.array.constructor(list.length * 3 * n); list.forEach((v, j) => out.set(a.array.subarray(v * n, (v + 3) * n), j * 3 * n)); q.setAttribute(name, new T.BufferAttribute(out, n, a.normalized)); } q.computeBoundingSphere(); return q; });
}
export function createMirror({ renderer, scene, root, cue, U, low }) {
  const view = new T.PerspectiveCamera(), bias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), eye = new T.Vector3(), way = new T.Vector3(), up = new T.Vector3(), size = new T.Vector2(), none = new T.Color(0); let target = null, city = null, tiles = [], busy = false;
  if (renderer) cue.onBeforeRender = (r, s, camera) => {
    if (busy || !city || !camera.isPerspectiveCamera || renderer.getRenderTarget()) return; eye.setFromMatrixPosition(camera.matrixWorld); if (eye.y < .02) return;
    renderer.getDrawingBufferSize(size); const k = low ? .5 : .62, w = Math.max(2, Math.round(size.x * k)), h = Math.max(2, Math.round(size.y * k)); if (!target) { target = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: low ? 0 : 2 }); U.mirrorMap.value = target.texture; } else if (target.width !== w || target.height !== h) target.setSize(w, h);
    way.set(0, 0, -1).transformDirection(camera.matrixWorld); up.set(0, 1, 0).transformDirection(camera.matrixWorld); view.position.set(eye.x, -eye.y, eye.z); view.up.set(up.x, -up.y, up.z); view.lookAt(eye.x + way.x, -eye.y - way.y, eye.z + way.z); view.projectionMatrix.copy(camera.projectionMatrix); view.projectionMatrixInverse.copy(camera.projectionMatrixInverse); view.near = camera.near; view.far = camera.far; view.updateMatrixWorld();
    U.mirrorMat.value.copy(bias).multiply(view.projectionMatrix).multiply(view.matrixWorldInverse);
    const shown = root.children.filter((o) => o.visible && !o.isLight && o !== city && o.name !== 'flame' && o.name !== 'aura'); for (const o of shown) o.visible = false; city.visible = true; busy = true; tiles.map((o) => [o.geometry.boundingSphere.center.distanceTo(view.position) - o.geometry.boundingSphere.radius, o]).sort((a, b) => a[0] - b[0]).forEach(([, o], i) => { o.renderOrder = i / 100; }); U.mirrorOn.value = 0;
    const clear = renderer.getClearAlpha(), was = renderer.getClearColor(new T.Color()), auto = renderer.autoClear; renderer.setClearColor(none, 0); renderer.autoClear = true;
    try { renderer.setRenderTarget(target); renderer.render(scene, view); } finally { renderer.setRenderTarget(null); renderer.setClearColor(was, clear); renderer.autoClear = auto; for (const o of shown) o.visible = true; city.visible = false; busy = false; U.mirrorOn.value = 1; }
  };
  return { city(g, material) { city = new T.Group(); city.name = 'mirror'; city.visible = false; tiles = tilesOf(g).map((g) => { const m = new T.Mesh(g, material); m.name = 'mirror'; city.add(m); return m; }); root.add(city); return city; }, dispose() { target?.dispose(); } };
}
