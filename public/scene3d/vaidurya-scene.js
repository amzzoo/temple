// 静山寺 · 净琉璃世界的画面（#794）。位置和尺寸只从 shared/vaidurya.js 读；经文依据、哪些是设计见 docs/sutra/places/vaidurya.md。
// 清明的青色里一座七宝的方城：琉璃地看得进深处，金绳界道一直延到天边；双阙、城楼、宫、阁；中台一张空的方座和焰网的大圆光，不画佛身。
// 近处全部在程序里拼，没有要下载的模型。人物、镜头、点地面由 realm.js 做。
import * as T from '../vendor/three.module.min.js';
import { elevation, GATE, HALO, SUN, MOON } from '../shared/vaidurya.js';
import { createFinish } from './finish.js';
import { noiseTexture } from './yama-light.js';
import { at, pieces } from './vaidurya-place.js';
import { crystalMap, lightMap } from './vaidurya-ground.js';
import { materials } from './vaidurya-light.js';
import { createMirror } from './vaidurya-mirror.js';
import * as F from './vaidurya-forms.js';

const BEADS = [0xffe2a0, 0xeaf6ff, 0x8fd0ff, 0xc8fbf4, 0xfff3e0, 0xffb0a4, 0xd9c0f4]; // 七宝的珠：每颗一色

export async function buildScene({ scene, renderer, lowPower: low, signal, first, more }) {
  signal?.throwIfAborted();
  const fin = createFinish({ renderer, lowPower: low, bevel: .05, signal }), root = new T.Group(), look = { background: scene.background, fog: scene.fog }; root.name = 'vaidurya';
  const grain = noiseTexture(), U = { grain: { value: grain }, clock: { value: 0 }, view: { value: new T.Vector2(1280, 720) }, lightMap: { value: null }, crystal: { value: null }, mirrorMap: { value: null }, mirrorMat: { value: new T.Matrix4() }, mirrorOn: { value: 0 } };
  scene.background = null; scene.fog = null; scene.userData.ground = { elevation, light: { dir: [.5, .6, 0], cast: .34, soft: .45 } }; scene.add(root);
  if (renderer) { renderer.shadowMap.enabled = false; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; }
  const lamp = new T.DirectionalLight(0xfff0d2, 1.5); lamp.position.set(.8, .6, 0); root.add(new T.HemisphereLight(0xf4fcff, 0x8fcbe0, 2.1), lamp); // 只照访客
  U.lightMap.value = await fin.rest.run(lightMap(low)); U.crystal.value = await fin.rest.run(crystalMap(low));
  const mat = materials(U, low), add = (name, geometry, material, order = 0) => { const m = new T.Mesh(geometry, material); m.name = name; m.renderOrder = order; root.add(m); return m; };
  const many = (name, geometry, material, list) => { const m = new T.InstancedMesh(geometry, material, list.length); m.name = name; list.forEach((q, i) => m.setMatrixAt(i, q)); m.computeBoundingSphere(); root.add(m); geometry.computeBoundingSphere(); solid.push({ mesh: m, gap: 0, balls: list.map((q, i) => { m.getMatrixAt(i, one); ball.copy(geometry.boundingSphere).applyMatrix4(one); return [...ball.center.toArray(), ball.radius]; }) }); return m; };
  const sky = add('sky', new T.SphereGeometry(10, 24, 16), mat.sky, 5); sky.frustumCulled = false;
  const floor = add('floor', new T.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), mat.floor, 1); floor.frustumCulled = false; // 排在房子后面画：被挡住的地不用算
  const cue = add('cue', new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([], 3)), mat.plain, -1); cue.frustumCulled = false; // 不画东西，只在这一格最前面叫倒影先画好：画到一半再换画布，手机要多倒一次
  const mirror = createMirror({ renderer, scene, root, cue, U, low }), solid = [], ball = new T.Sphere(), one = new T.Matrix4();
  // 近的先画，后面被挡住的就不用上色：每一样照它离镜头最近的一座排，画面不变
  const nearFirst = (eye) => { for (const o of solid) { o.gap = Infinity; for (const [x, y, z, r] of o.balls) o.gap = Math.min(o.gap, Math.hypot(x - eye.x, y - eye.y, z - eye.z) - r); } solid.sort((a, b) => a.gap - b.gap).forEach((o, i) => { o.mesh.renderOrder = i / 100; }); };
  const update = (tms, focus, camera) => { U.clock.value = tms / 1000; if (renderer) renderer.getDrawingBufferSize(U.view.value); if (camera) nearFirst(camera.position); };
  first?.({ update, far: 3200, pitch: .03 });
  for (const { name, form, list, ground, round, raw, dyes } of pieces(fin, low)) { const g = raw ? form.done() : await fin.smooth(form.done(), { pack: ['shine', 0, 8], ground, refine: 0, shade: .6, voxels: 2.5e5, turned: true }); if (!dyes) many(name, g, name === 'terrace' ? mat.deck : round ? mat.round : mat.jewel, list); else for (const key of new Set(dyes[1])) many(name + '-' + key, key === dyes[0] ? g : F.recolor(g, dyes[0], key), mat.jewel, list.filter((_, i) => dyes[1][i] === key)); }
  many('ropes', F.rope(low), mat.rope, F.ropeRows().map(([x, z, t, l]) => at(x, 0, z, t, [l, 1, 1])));
  { const n = F.nets(low); add('net', F.ribbons(n.lines), mat.net, 2); const hue = new T.Color(), spots = (list, colors) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('spot', new T.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); g.setAttribute('hue', new T.InstancedBufferAttribute(new Float32Array(list.flatMap((_, i) => hue.setHex(colors[i % colors.length]).toArray())), 3)); g.instanceCount = list.length; return g; };
    add('beads', spots(n.beads, BEADS), mat.bead, 3).frustumCulled = false;
    add('glow', spots([[HALO.x - 2, HALO.y, 0, 19], [GATE.x, 4.6, 0, 11], [SUN.x, 7, SUN.z, 17], [SUN.x, 20, SUN.z, 9], [SUN.x, SUN.top - 2.5, SUN.z, 7], [MOON.x, 7, MOON.z, 17], [MOON.x, 20, MOON.z, 9], [MOON.x, MOON.top - 2.5, MOON.z, 7]], [0xfff0cc, 0xffeecb, 0xffa844, 0xffa844, 0xffc870, 0xbcd8ff, 0xbcd8ff, 0xe2f0ff]), mat.glow, 4).frustumCulled = false; }
  add('aura', new T.PlaneGeometry(24, 24).rotateY(Math.PI / 2), mat.aura, 4).position.set(HALO.x + .15, HALO.y, 0);
  add('flame', F.ribbons(F.flameNet(low)), mat.flame, 5).position.set(HALO.x, HALO.y, 0);
  for (const lod of [0, 1, 2]) { const list = F.farRows(low).filter((q) => q[3] === lod); if (list.length) many('far' + lod, F.farCity(lod).done(), mat.plain, list.map(([x, z, k]) => new T.Matrix4().makeScale(k, k, k).setPosition(x, 0, z))); }
  mirror.city(F.mirrorCity().done(), mat.plain); more?.();
  return { update, far: 3200, pitch: .03, root, dispose() { mirror.dispose(); Object.assign(scene, look); delete scene.userData.ground; } };
}
