// 平坦宝地上的本人倒影。只借正在画的那个人的网格和材质，不为倒影再加载一次人物。
import * as T from '../vendor/three.module.min.js';

export function visitorMirror(uniforms, height, lowPower) {
  const pass = new T.Scene(), size = new T.Vector2(), color = new T.Color();
  let source, image, target;
  function release() {
    if (!image) return;
    pass.remove(image);
    // 静态顶点和索引归原人物所有，只释放这一份实例属性。
    const g = image.geometry;
    g.setIndex(null);
    for (const name of ['position', 'normal', 'uv']) g.deleteAttribute(name);
    g.dispose(); image.dispose(); source = image = null;
  }
  function copy(actor, index) {
    if (actor !== source) {
      release();
      const g = new T.BufferGeometry(), model = actor.geometry;
      g.setIndex(model.index);
      for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, model.attributes[name]);
      for (const name of ['aAnim', 'aFade', 'aLook']) {
        const a = model.attributes[name];
        if (a) g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(a.itemSize), a.itemSize).setUsage(T.DynamicDrawUsage));
      }
      image = new T.InstancedMesh(g, actor.material, 1);
      image.frustumCulled = false; image.matrixAutoUpdate = false;
      pass.add(image); source = actor;
    }
    image.matrix.makeScale(1, -1, 1).setPosition(0, height * 2, 0).multiply(actor.matrixWorld);
    image.matrixWorldNeedsUpdate = true;
    image.instanceMatrix.copyAt(0, actor.instanceMatrix, index); image.instanceMatrix.needsUpdate = true;
    for (const name of ['aAnim', 'aFade', 'aLook']) {
      const a = image.geometry.attributes[name];
      if (a) { a.copyAt(0, actor.geometry.attributes[name], index); a.needsUpdate = true; }
    }
  }
  function draw(renderer, scene, camera, amount) {
    uniforms.selfMix.value = 0;
    if (!amount || !camera.isPerspectiveCamera || camera.position.y <= height || renderer.xr?.isPresenting) return;
    let found = false;
    for (const group of scene.children) {
      if (!group.visible) continue;
      for (const o of group.children) {
        const i = o.userData.visitorIndex;
        if (!o.visible || !o.isInstancedMesh || !(i >= 0 && i < o.count)) continue;
        copy(o, i); found = true; break;
      }
      if (found) break;
    }
    // 看不见本人时不凭空画人。只在此区域替换原着色器的近似倒影。
    if (!found) { uniforms.selfMix.value = -amount; return; }
    if (!target) {
      renderer.getDrawingBufferSize(size);
      size.multiplyScalar(Math.min(1, (lowPower ? 384 : 640) / Math.max(size.x, size.y))).round();
      target = new T.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y));
      uniforms.selfMap.value = target.texture;
    }
    const previous = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), auto = renderer.autoClear;
    renderer.getClearColor(color);
    try {
      renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.autoClear = true;
      renderer.render(pass, camera);
      uniforms.selfMix.value = amount;
    } finally {
      renderer.setRenderTarget(previous); renderer.setClearColor(color, alpha); renderer.autoClear = auto;
    }
  }
  return { draw, dispose() {
    uniforms.selfMix.value = 0; uniforms.selfMap.value = null;
    release(); target?.dispose(); target = null;
  } };
}
