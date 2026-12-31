// 静山寺 · 须弥山成百上千的构件怎么画（#710）：每一种一份几何，照镜头挑看得到的，近的画细的、远的画粗的，太远的不画；
// 影子另外用粗的那一份，只在重画阴影的那一格画，和镜头看不看得到无关。
//   const field = createField(group, fine, decks);   decks：不透的平台（sumeru-forms.js 的 DECKS），完全被它挡住的不送（#783）；   fine：hero.js 的 uniforms（#783），圈到的 hero: true 那一种照它淡出；hero 也可以给另一份 uniforms（莲花圈一整格，不能连池边的东西一起淡）
//   field.add({ name, items: [{ m, pair }], near: 几何, far: 几何, tiny: 几何, material, farMaterial, radius, reach, limit, cast: 几何, casts: (item) => 真假 });
//   radius 米以外换 far，reach 米以外换 tiny（再省一档，只剩十几个像素高的时候，#783）；三档都用同一条淡过去，不会忽然换
//   每格 field.update(camera, focus)；重画阴影前 field.shade(中心)。
import * as T from '../vendor/three.module.min.js';
import { BAND } from './sumeru-look.js';

const REACH = 62; // 离阴影中心多远以内的东西才投影子

// 从 eye 看过去，整个圆球（放在方盒子里）都被一片平台挡住：八个角的视线都穿过台面，中间的就一定也穿过
export function behind(decks, eye, c, r) {
  next: for (const { half, z0, z1, y } of decks) {
    if (eye.y <= y + .1 || c.y + r >= y) continue;
    for (let k = 0; k < 8; k++) { const py = c.y + (k & 1 ? r : -r), t = (eye.y - y) / (eye.y - py), x = eye.x + (c.x + (k & 2 ? r : -r) - eye.x) * t, z = eye.z + (c.z + (k & 4 ? r : -r) - eye.z) * t; if (Math.abs(x) > half || z > z0 || z < z1) continue next; }
    return true;
  }
  return false;
}

export function createField(group, fine = null, decks = []) {
  const gone = (p, fine) => { if (fine) for (let i = 0; i < fine.uHeroN.value; i++) { const a = fine.uHeroAt.value[i], b = fine.uHeroBox.value[i]; if (Math.abs(p.x - a.x) < b.x && Math.abs(p.y - a.y) < b.y && Math.abs(p.z - a.z) < b.z) return a.w; } return 0; }; // 换成高精度的换了多少
  const watched = new Set(fine ? [fine] : []), stage = () => { let n = 0; for (const u of watched) for (let i = 0; i < u.uHeroN.value; i++) { const a = u.uHeroAt.value[i]; n += (a.w + .001) * (a.x * 7 + a.z * 13 + 1000); } return n; }; let staged = 0; // 换的时候镜头没动也要重挑
  const kinds = [], frustum = new T.Frustum(), mat = new T.Matrix4(), seen = new T.Matrix4(), ball = new T.Sphere(), at = new T.Vector3(1e9, 0, 0), from = new T.Vector3();
  const share = (g, n) => { const o = new T.BufferGeometry(); o.index = g.index; Object.assign(o.attributes, g.attributes); o.setAttribute('pair', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage)); return o; };
  const mesh = (g, material, n, name) => { const o = new T.InstancedMesh(share(g, n), material, n); o.name = name; o.count = 0; o.frustumCulled = false; o.matrixAutoUpdate = false; o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.receiveShadow = true; group.add(o); return o; };
  const put = (o, item, radius, side) => { const i = o.count++; item.m.toArray(o.instanceMatrix.array, i * 16); const a = o.geometry.attributes.pair.array, k = i * 4; a[k] = item.pair[0]; a[k + 1] = item.pair[1]; a[k + 2] = radius; a[k + 3] = side; };
  const send = (o) => { o.visible = o.count > 0; for (const a of [o.instanceMatrix, o.geometry.attributes.pair]) { a.clearUpdateRanges(); a.addUpdateRange(0, o.count * a.itemSize); a.needsUpdate = true; } };
  return {
    add({ name = '', items, near = null, far = null, tiny = null, reach = Infinity, material, farMaterial = material, radius = 0, limit = Infinity, cast = null, casts = () => true, order = 0, fade = false, hero = false }) { // fade：只有一版的，也在 radius 那里淡出（near）、淡入（far）
      if (!items.length) return;
      const g = near || far, c = g.boundingSphere, scale = new T.Vector3();
      const list = items.map((o) => { scale.setFromMatrixScale(o.m); return { m: o.m, pair: o.pair || [0, 0], c: c.center.clone().applyMatrix4(o.m), r: c.radius * Math.max(scale.x, scale.y, scale.z), p: new T.Vector3().setFromMatrixPosition(o.m), shade: cast && casts(o) }; });
      if (hero && hero !== true) watched.add(hero); const k = { list, radius, limit, fade, hero: hero === true ? fine : hero, reach: tiny ? reach : Infinity, near: near && mesh(near, material, list.length, name), far: far && mesh(far, farMaterial, list.length, name + '-far'), tiny: tiny && mesh(tiny, farMaterial, list.length, name + '-tiny'), cast: null };
      for (const o of [k.near, k.far, k.tiny]) if (o) o.renderOrder = order;
      const shady = list.filter((o) => o.shade).length;
      if (shady) { // 影子：平常那一格一件也不画，画阴影贴图时才有数
        const o = k.cast = mesh(cast, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide }), shady, name + '-shadow'); o.castShadow = true; o.receiveShadow = false; o.renderOrder = -20;
        let n = 0; o.userData.set = () => { n = o.count; o.count = 0; o.visible = n > 0; };
        o.onBeforeShadow = () => { o.count = n; }; o.onAfterShadow = () => { o.count = 0; };
      }
      kinds.push(k); at.set(1e9, 0, 0); // 后来才加的，镜头没动也要挑一次
    },
    // 镜头没动就不用重挑
    update(camera, focus, force = false) {
      mat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const now = stage(); if (!force && now === staged && at.distanceToSquared(focus) < .01 && mat.elements.every((v, i) => Math.abs(v - seen.elements[i]) < 1e-4)) return;
      staged = now; seen.copy(mat); at.copy(focus); frustum.setFromProjectionMatrix(mat); from.setFromMatrixPosition(camera.matrixWorld);
      for (const { list, radius, reach, limit, near, far, tiny, fade, hero } of kinds) {
        for (const o of [near, far, tiny]) if (o) o.count = 0;
        for (const o of list) {
          const d = o.p.distanceTo(focus); if (d > limit) continue;
          ball.center.copy(o.c); ball.radius = o.r + .3; if (!frustum.intersectsSphere(ball) || decks.length && behind(decks, from, ball.center, ball.radius)) continue;
          const w = hero ? gone(o.p, hero) : 0; if (w > 0) { if (w < 1) put(near, o, d - w * BAND, -1); continue; } // 高精度的在旁边长出来，这一件照同一条淡出
          if (near && (!far && !fade || d < radius + BAND)) put(near, o, radius, far || fade ? -1 : 0);
          if (far && (!near && !fade || d > radius) && d < reach + BAND) { if (d > reach) put(far, o, reach, -1); else put(far, o, radius, near || fade ? 1 : 0); }
          if (d > reach) put(tiny, o, reach, 1);
        }
        for (const o of [near, far, tiny]) if (o) send(o);
      }
    },
    shade(centre) {
      for (const { list, cast } of kinds) if (cast) { cast.count = 0; for (const o of list) if (o.shade && Math.hypot(o.c.x - centre.x, o.c.z - centre.z) < REACH + o.r) put(cast, o, 0, 0); send(cast); cast.userData.set(); }
    },
    dispose() { for (const { near, far, tiny, cast } of kinds) for (const o of [near, far, tiny, cast]) if (o) { o.removeFromParent(); o.geometry.dispose(); o.dispose(); if (o === cast) o.material.dispose(); } },
  };
}
