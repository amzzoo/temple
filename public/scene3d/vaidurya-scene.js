// 静山寺 · 净琉璃世界的画面（#794）。位置和尺寸只从 shared/vaidurya.js 读；经文依据、哪些是设计见 docs/sutra/places/vaidurya.md。
// 清晨的青色里一座透光的方城：琉璃地看得进深处，金绳界道一直延到天边；双阙、城楼、宫、阁；中台一张空的方座和焰网的大圆光，不画佛身。
// 近处全部在程序里拼，没有要下载的模型。人物、镜头、点地面由 realm.js 做。
import * as T from '../vendor/three.module.min.js';
import { elevation, HALO } from '../shared/vaidurya.js';
import { createFinish } from './finish.js';
import { noiseTexture } from './yama-light.js';
import { pieces } from './vaidurya-place.js';
import { lightMap } from './vaidurya-ground.js';
import { materials } from './vaidurya-light.js';
import { createMirror, mirrorCity } from './vaidurya-mirror.js';
import * as F from './vaidurya-forms.js';

export async function buildScene({ scene, renderer, lowPower: low, signal, first, more }) {
  signal?.throwIfAborted();
  const fin = createFinish({ renderer, lowPower: low, bevel: .05, signal }), root = new T.Group(), look = { background: scene.background, fog: scene.fog }; root.name = 'vaidurya';
  const grain = noiseTexture(), U = { grain: { value: grain }, clock: { value: 0 }, view: { value: new T.Vector2(1280, 720) }, lightMap: { value: null }, mirrorMap: { value: null }, mirrorMat: { value: new T.Matrix4() }, mirrorOn: { value: 0 } };
  scene.background = null; scene.fog = null; scene.userData.ground = { elevation, light: { dir: [.5, .6, 0], cast: .12, soft: .7 } }; scene.add(root);
  if (renderer) { renderer.shadowMap.enabled = false; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; }
  const lamp = new T.DirectionalLight(0xfff0d2, 1.5); lamp.position.set(.8, .6, 0); root.add(new T.HemisphereLight(0xcfe9f2, 0x3f8ba0, 1.7), lamp); // 只照访客
  U.lightMap.value = await fin.rest.run(lightMap(low));
  const mat = materials(U, low), add = (name, geometry, material, order = 0) => { const m = new T.Mesh(geometry, material); m.name = name; m.renderOrder = order; root.add(m); return m; };
  const many = (name, geometry, material, list) => { const m = new T.InstancedMesh(geometry, material, list.length); m.name = name; list.forEach((q, i) => m.setMatrixAt(i, q)); m.computeBoundingSphere(); root.add(m); return m; };
  const sky = add('sky', new T.SphereGeometry(10, 24, 16), mat.sky, 5); sky.frustumCulled = false;
  const floor = add('floor', new T.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), mat.floor); floor.frustumCulled = false;
  const mirror = createMirror({ renderer, scene, root, floor, U, low });
  const update = (tms, focus, camera) => { U.clock.value = tms / 1000; if (renderer) renderer.getDrawingBufferSize(U.view.value); };
  first?.({ update, far: 3200, pitch: .03 });
  const small = [];
  for (const { name, form, list, ground } of pieces(fin, low)) { const g = await fin.smooth(form.done(), { pack: ['shine', 0, 8], ground, refine: 0, shade: .6, voxels: 2.5e5, turned: true }); many(name, g, mat.plain, list); small.push([g, list]); }
  many('ropes', F.rope(low), mat.rope, F.ropeRows().map(([x, z, t]) => new T.Matrix4().makeRotationY(t ? -Math.PI / 2 : 0).setPosition(x, 0, z)));
  { const n = F.nets(low); add('net', F.ribbons(n.lines), mat.net, 2); const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('spot', new T.InstancedBufferAttribute(new Float32Array(n.beads.flat()), 4)); g.instanceCount = n.beads.length; add('beads', g, mat.bead, 4).frustumCulled = false; }
  add('flame', F.ribbons(F.flameNet(low)), mat.flame, 3).position.set(HALO.x, HALO.y, 0);
  many('far', F.farCity().done(), mat.plain, F.farRows().map(([x, z, k]) => new T.Matrix4().makeScale(k, k, k).setPosition(x, 0, z)));
  mirror.city(await fin.rest.run(mirrorCity(small)), mat.plain); more?.();
  return { update, far: 3200, pitch: .03, root, dispose() { mirror.dispose(); Object.assign(scene, look); delete scene.userData.ground; } };
}
