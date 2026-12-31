// 静山寺 · 琉璃地映出来的城和人：从地面底下对称的一点再画一次，画面小一半。只画三样：并成一件的粗城、焰网、访客；天由地自己算。
import * as T from '../vendor/three.module.min.js';

// 粗城：CELL 米以内的顶点并成一点
export function* mirrorCity(list, low) {
  const CELL = low ? 1.5 : 1.15;
  const BLOCK = 60, blocks = new Map(), v = new T.Vector3(), nm = new T.Matrix3();
  for (const [g, ms] of list) {
    yield; const p = g.attributes.position, c = g.attributes.color, s = g.attributes.shine, ix = g.index?.array, n = ix ? ix.length : p.count, ids = new Map(), at = [], id = new Int32Array(p.count);
    for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) / CELL)},${Math.round(p.getY(i) / CELL)},${Math.round(p.getZ(i) / CELL)}`; let q = ids.get(k); if (q === undefined) { q = at.length; ids.set(k, q); at.push([0, 0, 0, 0]); } const a = at[q]; a[0] += p.getX(i); a[1] += p.getY(i); a[2] += p.getZ(i); a[3]++; id[i] = q; }
    const spot = at.map(([x, y, z, w]) => new T.Vector3(x / w, y / w, z / w)), seen = new Set(), tris = [], a = new T.Vector3(), b = new T.Vector3();
    for (let i = 0; i < n; i += 3) { const e = [0, 1, 2].map((k) => (ix ? ix[i + k] : i + k)), q = e.map((k) => id[k]); if (q[0] === q[1] || q[1] === q[2] || q[0] === q[2]) continue; const key = [...q].sort((x, y) => x - y).join(); if (seen.has(key)) continue; seen.add(key); a.subVectors(spot[q[1]], spot[q[0]]); b.subVectors(spot[q[2]], spot[q[0]]); a.cross(b); if (a.length() < .12) continue; tris.push([q, a.clone().normalize(), e[0]]); }
    for (const m of ms) { nm.getNormalMatrix(m); const o = v.setFromMatrixPosition(m), key = `${Math.round(o.x / BLOCK)},${Math.round(o.z / BLOCK)}`; if (!blocks.has(key)) blocks.set(key, [[], [], [], []]); const [P, N, C, S] = blocks.get(key); for (const [q, normal, e] of tris) { const w = v.copy(normal).applyMatrix3(nm).normalize().toArray(); for (const k of q) { const o = v.copy(spot[k]).applyMatrix4(m); P.push(o.x, o.y, o.z); N.push(...w); C.push(c.getX(e), c.getY(e), c.getZ(e)); S.push(s.getX(e)); } } }
  }
  // 一块一块分开（BLOCK 米见方）：镜头背后的不画，近的先画
  const f = (a, k) => new T.Float32BufferAttribute(a, k); return [...blocks.values()].map(([P, N, C, S]) => { const g = new T.BufferGeometry(); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('color', f(C, 3)); g.setAttribute('shine', f(S, 1)); g.computeBoundingSphere(); return g; });
}
export function createMirror({ renderer, scene, root, cue, U, low }) {
  const view = new T.PerspectiveCamera(), bias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), eye = new T.Vector3(), way = new T.Vector3(), up = new T.Vector3(), size = new T.Vector2(), none = new T.Color(0); let target = null, city = null, tiles = [], busy = false;
  if (renderer) cue.onBeforeRender = (r, s, camera) => {
    if (busy || !city || !camera.isPerspectiveCamera || renderer.getRenderTarget()) return; eye.setFromMatrixPosition(camera.matrixWorld); if (eye.y < .02) return;
    renderer.getDrawingBufferSize(size); const k = low ? .4 : .5, w = Math.max(2, Math.round(size.x * k)), h = Math.max(2, Math.round(size.y * k)); if (!target) { target = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: low ? 0 : 4 }); U.mirrorMap.value = target.texture; } else if (target.width !== w || target.height !== h) target.setSize(w, h);
    way.set(0, 0, -1).transformDirection(camera.matrixWorld); up.set(0, 1, 0).transformDirection(camera.matrixWorld); view.position.set(eye.x, -eye.y, eye.z); view.up.set(up.x, -up.y, up.z); view.lookAt(eye.x + way.x, -eye.y - way.y, eye.z + way.z); view.projectionMatrix.copy(camera.projectionMatrix); view.projectionMatrixInverse.copy(camera.projectionMatrixInverse); view.near = camera.near; view.far = camera.far; view.updateMatrixWorld();
    U.mirrorMat.value.copy(bias).multiply(view.projectionMatrix).multiply(view.matrixWorldInverse);
    const shown = root.children.filter((o) => o.visible && !o.isLight && o !== city && o.name !== 'flame' && o.name !== 'aura'); for (const o of shown) o.visible = false; city.visible = true; busy = true; tiles.map((o) => [o.geometry.boundingSphere.center.distanceTo(view.position) - o.geometry.boundingSphere.radius, o]).sort((a, b) => a[0] - b[0]).forEach(([, o], i) => { o.renderOrder = i / 100; }); U.mirrorOn.value = 0;
    const clear = renderer.getClearAlpha(), was = renderer.getClearColor(new T.Color()), auto = renderer.autoClear; renderer.setClearColor(none, 0); renderer.autoClear = true;
    try { renderer.setRenderTarget(target); renderer.render(scene, view); } finally { renderer.setRenderTarget(null); renderer.setClearColor(was, clear); renderer.autoClear = auto; for (const o of shown) o.visible = true; city.visible = false; busy = false; U.mirrorOn.value = 1; }
  };
  return { city(list, material) { city = new T.Group(); city.name = 'mirror'; city.visible = false; tiles = list.map((g) => { const m = new T.Mesh(g, material); m.name = 'mirror'; city.add(m); return m; }); root.add(city); return city; }, dispose() { target?.dispose(); } };
}
