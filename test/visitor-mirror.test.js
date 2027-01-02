import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three.module.min.js';
import { visitorMirror } from '../public/scene3d/visitor-mirror.js';

function setup() {
  const scene = new T.Scene(), group = new T.Group(), camera = new T.PerspectiveCamera();
  camera.position.y = 31;
  const uniforms = { selfMap: { value: null }, selfMix: { value: 0 } };
  const g = new T.PlaneGeometry(), actor = new T.InstancedMesh(g, new T.MeshBasicMaterial(), 2);
  for (const [key, size] of [['aAnim', 3], ['aFade', 3], ['aLook', 2]]) {
    const a = new T.InstancedBufferAttribute(new Float32Array(2 * size), size);
    a.setXYZ(0, 1, 1, 1); a.setXY(1, 2, 3); g.setAttribute(key, a);
  }
  actor.userData.visitorIndex = 1;
  actor.setMatrixAt(0, new T.Matrix4().makeTranslation(54, 28, -149));
  actor.setMatrixAt(1, new T.Matrix4().makeTranslation(54, 28, -149));
  scene.add(group); group.add(actor);
  const r = { autoClear: false, target: null, alpha: .5, color: new T.Color(0xff5511),
    getDrawingBufferSize: v => v.set(960,540), getRenderTarget() { return this.target; }, setRenderTarget(t) { this.target = t; },
    getClearAlpha() { return this.alpha; }, getClearColor(c) { return c.copy(this.color); },
    setClearColor(c, a) { this.color.set(c); this.alpha = a; }, render(s) { this.last = s.children[0]; this.calls++; }, calls: 0 };
  const mirror = visitorMirror(uniforms, 28, false);
  return { r, camera, actor, uniforms, mirror, draw: (k=1) => mirror.draw(r, scene, camera, k) };
}

test('两位访客站在同一点，只取本人。姿势、衣色和转头随原实例更新，脚底在镜面上', () => {
  const { r, actor, uniforms, mirror, draw } = setup();
  draw(0); assert.equal(r.calls, 0);
  draw(); assert.equal(r.last.count, 1); assert.equal(r.last.material, actor.material);
  for (const key of ['aAnim','aFade','aLook']) assert.equal(r.last.geometry.getAttribute(key).getX(0), 2);
  const m = new T.Matrix4(); r.last.getMatrixAt(0, m); m.premultiply(r.last.matrix);
  assert.equal(new T.Vector3().applyMatrix4(m).y, 28);
  assert.equal(new T.Vector3(0,1,0).applyMatrix4(m).y, 27);
  actor.userData.visitorIndex=0; draw(); assert.equal(r.last.geometry.getAttribute('aAnim').getX(0), 1);
  actor.visible=false; draw(); assert.equal(r.calls, 2); assert.equal(uniforms.selfMix.value, -1);
  mirror.dispose(); assert.equal(uniforms.selfMap.value, null); assert.ok(actor.geometry.index);
});

test('镜面绘制中断后恢复主画面，水面以下和 XR 不重画', () => {
  const { r, camera, mirror, draw } = setup();
  camera.position.y = 26; draw(); camera.position.y = 31;
  r.xr = { isPresenting: true }; draw(); assert.equal(r.calls, 0); r.xr.isPresenting = false;
  r.render = () => { throw Error('stop'); };
  assert.throws(()=>draw(), /stop/);
  assert.equal(r.autoClear,false); assert.equal(r.target,null); assert.equal(r.alpha,.5); assert.equal(r.color.getHex(),0xff5511);
  mirror.dispose();
});
