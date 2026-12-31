// 静山寺 · 琉璃地映出来的城和人：从地面底下对称的一点再画一次，只画三样：线条干净的一座简城（vaidurya-forms.js 的 mirrorCity）、焰网、访客；天由地自己算。
import * as T from '../vendor/three.module.min.js';

export function createMirror({ renderer, scene, root, floor, U, low }) {
  const view = new T.PerspectiveCamera(), bias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), eye = new T.Vector3(), way = new T.Vector3(), up = new T.Vector3(), size = new T.Vector2(), none = new T.Color(0); let target = null, city = null, busy = false;
  if (renderer) floor.onBeforeRender = (r, s, camera) => {
    if (busy || !city || !camera.isPerspectiveCamera || renderer.getRenderTarget()) return; eye.setFromMatrixPosition(camera.matrixWorld); if (eye.y < .02) return;
    renderer.getDrawingBufferSize(size); const k = low ? .5 : .75, w = Math.max(2, Math.round(size.x * k)), h = Math.max(2, Math.round(size.y * k)); if (!target) { target = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: low ? 0 : 4 }); U.mirrorMap.value = target.texture; } else if (target.width !== w || target.height !== h) target.setSize(w, h);
    way.set(0, 0, -1).transformDirection(camera.matrixWorld); up.set(0, 1, 0).transformDirection(camera.matrixWorld); view.position.set(eye.x, -eye.y, eye.z); view.up.set(up.x, -up.y, up.z); view.lookAt(eye.x + way.x, -eye.y - way.y, eye.z + way.z); view.projectionMatrix.copy(camera.projectionMatrix); view.projectionMatrixInverse.copy(camera.projectionMatrixInverse); view.near = camera.near; view.far = camera.far; view.updateMatrixWorld();
    U.mirrorMat.value.copy(bias).multiply(view.projectionMatrix).multiply(view.matrixWorldInverse);
    const shown = root.children.filter((o) => o.visible && !o.isLight && o !== city && o.name !== 'flame' && o.name !== 'aura'); for (const o of shown) o.visible = false; city.visible = true; busy = true; U.mirrorOn.value = 0;
    const clear = renderer.getClearAlpha(), was = renderer.getClearColor(new T.Color()), auto = renderer.autoClear; renderer.setClearColor(none, 0); renderer.autoClear = true;
    try { renderer.setRenderTarget(target); renderer.render(scene, view); } finally { renderer.setRenderTarget(null); renderer.setClearColor(was, clear); renderer.autoClear = auto; for (const o of shown) o.visible = true; city.visible = false; busy = false; U.mirrorOn.value = 1; }
  };
  return { city(g, material) { city = new T.Mesh(g, material); city.name = 'mirror'; city.visible = false; city.frustumCulled = false; root.add(city); return city; }, dispose() { target?.dispose(); } };
}
