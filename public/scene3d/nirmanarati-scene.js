// 静山寺 · 化乐天的画面（#716）。位置和尺寸只从 shared/nirmanarati.js 读；经文依据、哪些是设计见 docs/sutra/places/nirmanarati.md。
// 一片无边的、像镜子的宝地：天、宫殿、树、人都照在里面；踩下去是软的，一圈涟漪；树下自己落花；走近了，地上变化出花、宝树、小亭，走开就化去。
// 全部在程序里拼，没有要下载的模型。天人还没有做。人物、镜头、点地面由 realm.js 做。能走的地方，膝盖到头顶之间只有共享地图里挡路的东西（变化出来的会让开）。
import * as T from '../vendor/three.module.min.js';
import { elevation, HALL, HALL_POSTS, VAULT, VAULT_POSTS, TOWER, CLOUD, GROVES, TREES, FAR_FROM } from '../shared/nirmanarati.js';
import { createFinish, finishTexture, fineTexture } from './finish.js';
import { noiseTexture } from './yama-light.js';
import { TAU, rnd, seedAt, span } from './yama-forms.js';
import { footMap, tree } from './tushita-nature.js';
import { AIR, materials, dome, glows, rain, STEPS } from './nirmanarati-light.js';
import { createBloom, KINDS } from './nirmanarati-bloom.js';
import * as F from './nirmanarati-forms.js';
import { createHeroes, planted, worn, fading } from './hero.js';
import { TREE_FAR } from './lotus-far.js';

const tone = new T.Color(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), M = new T.Matrix4(), POS = new T.Vector3(), SIZE = new T.Vector3();
const LEAVES = [0xfbf4ea, 0xf3dcd4, 0xf7ecd2, 0xe6eef0, 0xf6e4dc]; // 白花为主，淡淡的粉、金、水色（设计）
const PETALS = [0xffffff, 0xf8e4de, 0xfaf1da, 0xe4edf0, 0xfffaf5];
const HEIGHT = 1.6; // 树的大小：约 26 米，天人两倍高

export async function buildScene({ scene, renderer, lowPower: low, signal, first, bring, after }) {
  signal?.throwIfAborted(); seedAt(11);
  const fin = createFinish({ renderer, lowPower: low, bevel: .09, signal }), rough = createFinish({ renderer, lowPower: true }), peek = { value: new T.Vector4() }, clock = { value: 0 }, shower = { value: new T.Vector4(0, 0, 9, 0) }, root = new T.Group(); root.name = 'nirmanarati';
  const steps = { value: Array.from({ length: STEPS }, () => new T.Vector4(0, 0, -99, 0)) };
  await fin.rest(); const mat = materials({ peek, clock, steps, grain: { value: noiseTexture() }, finTex: { value: finishTexture() }, finFine: { value: fineTexture() } }, low), look = { background: scene.background, fog: scene.fog, before: scene.onBeforeRender };
  await fin.rest(); scene.background = null; scene.fog = null; scene.userData.ground = { elevation, light: { dir: [-.46, .55, .70], cast: .22, soft: .6 } }; scene.add(root); // ground：访客脚下的影子（#701）
  if (renderer) { renderer.shadowMap.enabled = false; renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; }
  const soft = new T.DirectionalLight(0xffeed6, 1.7); soft.position.set(-.46, .55, .70); root.add(new T.HemisphereLight(0xf2f7ff, 0xe6cdbd, 2.0), soft); // 只照访客

  const add = (name, geometry, material, x = 0, y = 0, z = 0, turn = 0) => { const m = new T.Mesh(geometry, material); m.name = name; m.position.set(x, y, z); m.rotation.y = turn; root.add(m); return m; };
  const smooth = (g, ground = null, o = {}) => fin.smooth(g, { pack: ['shine', 0, 4], ground, refine: 0, shade: .6, voxels: 2.5e5, ...o });
  const place = (m, i, x, y, z, turn = 0, size = 1, hex) => { const s = Array.isArray(size) ? size : [size, size, size]; m.setMatrixAt(i, M.compose(POS.set(x, y, z), Q.setFromAxisAngle(UP, turn), SIZE.set(...s))); if (hex !== undefined) m.setColorAt(i, hex.length ? tone.setRGB(...hex) : tone.setHex(hex)); };
  const many = (name, geometry, material, list) => { const m = new T.InstancedMesh(geometry, material, list.length); m.name = name; list.forEach((v, i) => place(m, i, ...v)); m.computeBoundingSphere(); root.add(m); return m; };
  // 倒影：同样的位置、同样的排法，翻到地底下画（nirmanarati-light.js 的 FLIP）。先画地上的，再画倒影，再画天，最后盖上宝地
  const under = (m, material, geometry = m.geometry) => {
    let o; if (m.isInstancedMesh) { o = new T.InstancedMesh(F.below(geometry), material, 1); o.instanceMatrix = m.instanceMatrix; o.instanceColor = m.instanceColor; o.count = m.count; if (m.boundingSphere) { o.boundingSphere = m.boundingSphere.clone(); o.boundingSphere.center.y *= -1; } else o.frustumCulled = false; }
    else { o = new T.Mesh(F.below(geometry), material); o.position.copy(m.position); o.rotation.copy(m.rotation); }
    o.name = m.name + '-under'; o.renderOrder = 2; root.add(o); return o;
  };
  // 远近两种：离访客 r 米以内画细的，远的画粗的。没有访客的位置时画细的
  const pairs = [], pair = (near, far, x, z, r) => { far.visible = false; pairs.push({ near, far, x, z, r }); };

  // ---------- 天、宝地 ----------
  root.add(dome(mat.make));
  const feet = [...HALL_POSTS.map(([x, z]) => [x, z, 2.2, 2, .95]), ...VAULT_POSTS.map(([x, z]) => [x, z, 1.8, 1.7, .95]), ...TREES.map(([x, z]) => [x, z, 1.6, 2.6, .92]), [HALL.x, HALL.z, HALL.lotus, 2, .85]];
  mat.ground.uniforms.foot.value = footMap(feet, low ? 1024 : 2048); const land = new T.CircleGeometry(1700, 64); land.rotateX(-Math.PI / 2); add('ground', land, mat.ground).renderOrder = 4; first?.({ update(tms, at) { clock.value = tms / 1000 % 3600; if (at) peek.value.set(at.x, at.y, at.z, 1); } });

  // ---------- 几座宫殿 ----------
  // 圆殿、拱堂立在地上；方塔、重阁浮在空中，底映在宝地里
  const big = async (name, make, x, y, z, turn, r) => {
    await fin.rest(); const body = make(fin, low, false); await fin.rest(); const near = add(name, await smooth(body, y ? null : 0, { shade: .44 }), mat.gem, x, 0, z, turn); await fin.rest(); const plain = low ? null : make(rough, true, false);
    if (!low) pair(near, add(name + '-far', plain, mat.plain, x, 0, z, turn), x, z, r);
    under(near, mat.under, low ? make(rough, true, true) : plain).name = name + '-under'; await breathe(); signal?.throwIfAborted();
  };
  await big('hall', F.hall, HALL.x, 0, HALL.z, 0, 92); await big('vault', F.vault, VAULT.x, 0, VAULT.z, -VAULT.turn, 80); await big('tower', F.tower, TOWER.x, 1, TOWER.z, Math.PI / 10, 88);
  const cloud = add('cloud', await smooth(F.cloudPalace(rough, true), null, { shade: .44 }), mat.gem, CLOUD.x, CLOUD.y, CLOUD.z), mist = F.cloudPalace(rough, false); await fin.rest(); under(cloud, mat.under, mist);
  // 正中的大莲：人走近就开
  const lotus = many('great-lotus', F.greatLotus(low ? rough : fin, low), mat.lotus, [[HALL.x, 0, HALL.z]]); lotus.geometry.setAttribute('grow', new T.InstancedBufferAttribute(new Float32Array([1]), 1)); const lotusUnder = under(lotus, mat.lotusUnder);

  // ---------- 宝树 ----------
  const grove = TREES.map(([x, z], i) => { const s = HEIGHT * (.92 + .16 * rnd()); return [x, -.3, z, rnd() * TAU, [s, s * 1.02, s], TREE_FAR[(i * 3) % 5]]; }), JADE = [0xdde2d5, 0xe4ece2, 0xc5c6b7], crown = tree(low ? 48 : 112, low ? 5 : 7, 9, JADE), thin = tree(low ? 26 : 56, 4, 9, JADE); // 干是白玉，和走近时换上的一样
  const trees = many('trees', crown, mat.leaf, grove); trees.renderOrder = 1; await fin.rest(); under(trees, mat.leafUnder, thin);

  // ---------- 远处浮在空中的宫殿（走不到、飞不到）：一座一座慢慢现出来、又慢慢化去 ----------
  seedAt(97); const far = Array.from({ length: low ? 5 : 8 }, (_, i) => { const a = i * 2.39996 + 2.6, r = FAR_FROM + 60 + 380 * ((i * .618) % 1), s = span(1.1, 2.1); return [Math.cos(a) * r, span(70, 130) + r * .06, Math.sin(a) * r, rnd() * TAU, s]; });
  const isles = many('far-palaces', mist.clone(), mat.fade, far), dim = new T.InstancedBufferAttribute(new Float32Array(far.length).fill(1), 1); isles.geometry.setAttribute('grow', dim); isles.frustumCulled = false; const islesUnder = under(isles, mat.fadeUnder); islesUnder.frustumCulled = false;

  // ---------- 自己变化出来的 ----------
  const bloom = createBloom(low), sprouts = {};
  for (const [kind, geometry, a, b] of [['flower', F.flower(rough, low), mat.sprout, mat.sproutUnder], ['tree', tree(low ? 36 : 84, 5, 5), mat.leafSprout, mat.leafSproutUnder], ['house', F.pavilion(rough), mat.house, mat.houseUnder]]) {
    const n = low ? Math.ceil(KINDS[kind].most / 2) : KINDS[kind].most, m = new T.InstancedMesh(geometry, a, n); m.name = 'sprout-' + kind; m.setColorAt(0, tone.setHex(0xffffff)); geometry.setAttribute('grow', new T.InstancedBufferAttribute(new Float32Array(n), 1)); m.frustumCulled = false; m.count = 0; m.visible = false; m.renderOrder = 1; root.add(m);
    const o = under(m, b); o.frustumCulled = false; o.visible = false; sprouts[kind] = [m, o];
  }
  const SIZES = { flower: (s) => .55 + .75 * s * s, tree: (s) => .62 + .2 * s, house: (s) => 1 + .15 * s };
  const show = (at) => {
    for (const [kind, [m, o]] of Object.entries(sprouts)) {
      const list = bloom.showing(kind, at), grow = m.geometry.attributes.grow; list.forEach((v, i) => { place(m, i, v.x, 0, v.z, v.turn, SIZES[kind](v.size), (kind === 'flower' ? PETALS : LEAVES)[v.hue % 5]); grow.array[i] = v.g; });
      m.count = o.count = list.length; m.visible = o.visible = list.length > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = grow.needsUpdate = true;
    }
  };

  // ---------- 光、落花 ----------
  root.add(glows([[HALL.x, 82.5, HALL.z, 9], [HALL.x, 5, HALL.z, 6], [TOWER.x, TOWER.low + 1.2, TOWER.z, 7], [TOWER.x, 96, TOWER.z, 6], [CLOUD.x, CLOUD.low + 1.4, CLOUD.z, 6], [CLOUD.x, 82, CLOUD.z, 5]], mat.make), rain(low ? 160 : 420, mat.make, { shower }));

  // ---------- 人的倒影：每位在场的访客正下方一个，不多画。上面没有人的影子会被当成别的访客（CLAUDE.md 诚实原则 1），所以经文「一天之身無量處現」没有照字面做 ----------
  // 访客是一整批实例（monk-vat.js：姿势存在贴图里，每人一格 aAnim、aFade），名单由 pilgrims.js 照服务器给的画；这里只照着抄一份翻到地底下，姿势、淡入淡出都一样。每一种人物一次绘制
  const shades = new Map(), WHO = new T.Matrix4(), drop = (s) => { s.removeFromParent(); s.dispose(); s.geometry.dispose(); };
  function shadeOf(o) {
    let s = shades.get(o.geometry); if (s && s.instanceMatrix.count >= o.count) return s;
    if (s) drop(s); const g = new T.BufferGeometry(), cap = Math.max(16, o.count * 2); g.setIndex(o.geometry.index); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, o.geometry.attributes[k]);
    for (const k of ['aAnim', 'aFade']) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(T.DynamicDrawUsage));
    s = Object.assign(new T.InstancedMesh(g, o.material, cap), { frustumCulled: false, renderOrder: 2, name: 'shade' }); s.scale.y = -1; root.add(s); s.updateMatrixWorld(true); shades.set(o.geometry, s); return s;
  }
  const reflect = () => {
    for (const s of shades.values()) s.visible = false;
    for (const g of scene.children) if (g !== root && g.visible) for (const o of g.children) {
      const { aAnim, aFade } = o.geometry?.attributes ?? {}; if (!o.isInstancedMesh || !o.visible || !o.count || !aAnim || !aFade) continue;
      const s = shadeOf(o), { aAnim: anim, aFade: fade } = s.geometry.attributes;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, WHO); s.setMatrixAt(i, WHO); anim.setXYZ(i, aAnim.getX(i), aAnim.getY(i), aAnim.getZ(i)); fade.setXYZ(i, aFade.getX(i), aFade.getY(i), aFade.getZ(i)); }
      s.count = o.count; s.visible = true; for (const a of [s.instanceMatrix, anim, fade]) a.needsUpdate = true;
    }
  };
  scene.onBeforeRender = reflect;

  // ---------- 实心的（世界座标的框）：realm.js 把镜头停在它前面，树干、柱子、宫殿不挡住人。自己长出来的树也算 ----------
  const solid = (x, z, r, y0, y1) => ({ x0: x - r, x1: x + r, y0, y1, z0: z - r, z1: z + r });
  const solids = [...TREES.map(([x, z]) => solid(x, z, 1.4, 0, 14)), ...HALL_POSTS.map(([x, z]) => solid(x, z, HALL.post, 0, 18)), ...VAULT_POSTS.map(([x, z]) => solid(x, z, VAULT.post, 0, VAULT.eave)), solid(HALL.x, HALL.z, 5, 0, 1.6),
    solid(HALL.x, HALL.z, 18, 30, 62), solid(TOWER.x, TOWER.z, 12, TOWER.y, TOWER.y + 50), solid(CLOUD.x, CLOUD.z, CLOUD.r * .66, CLOUD.y, CLOUD.y + 30)], still = solids.length;
  const block = () => { solids.length = still; for (const t of bloom.lists.tree) if (t.g > .3) solids.push(solid(t.x, t.z, .9, 0, 7)); };

  // ---------- 每格 ----------
  let last = null, foot = null, next = 0, high = false, open = 0; const wet = { x: 0, z: 0, k: 0 };
  const press = (x, z, k) => { steps.value[next].set(x, z, clock.value, k); next = (next + 1) % STEPS; };
  const stand = [...TREES.map(([x, z]) => ({ x, z, r: 8 })), ...GROVES.map((g) => ({ x: g.x, z: g.z, r: g.r + 5 }))];
  // 走近时换上高精度的（#783）：落花树两棵、圆殿正中的宝莲，倒影一起换
  const heroes = createHeroes({ root, lowPower: low, signal, bring, after }), own = { peek, clock }, named = (...names) => root.children.filter((o) => names.includes(o.name));
  heroes.add(planted({ key: '落花树', file: 'nirmana-hero.js', air: AIR, own, near: 16, far: 20, fade: 1100, tiers: { hero: { slots: 2, faces: 78300 }, mid: { slots: 1, faces: 11900 } }, was: () => named('trees', 'trees-under'), spots: grove.map(([x, y, z, turn, scale], i) => ({ x, y, z, turn, scale, hue: (i * 3) % 5, boxes: [[x, y, z, .4, .6, .4]] })) }));
  heroes.add({ key: '宝莲', near: 24, far: 29, fade: 1100, tiers: { hero: { slots: 1, faces: 11700 }, mid: { slots: 1, faces: 5800 } }, spots: [{ x: HALL.x, y: 0, z: HALL.z, boxes: [[HALL.x, 0, HALL.z, .3, .3, .3]] }],
    load: async ({ tier, uniforms, away }) => { const L = await import('./lotus-hero.js'), rough = tier !== 'hero', less = await away(...L.WORK, true, 'great'); return worn(L.loadGreat(T, { air: AIR, low: rough, uniforms: own, fade: fading(uniforms), grow: () => open, made: rough ? less : await away(...L.WORK, false, 'great'), less }), named('great-lotus', 'great-lotus-under'), uniforms, true); } });
  return {
    root, bloom, solids, heroes,
    update(tms, at, camera) {
      heroes.update(tms, at, camera);
      const now = tms / 1000, dt = last === null ? 0 : Math.min(.1, Math.max(0, now - last)); last = now; clock.value = now % 3600;
      for (let i = 0; i < far.length; i++) dim.array[i] = Math.min(1, Math.max(0, .5 + 1.5 * Math.sin(now * .021 + i * 2.4))); dim.needsUpdate = true;
      if (!at) return;
      peek.value.set(at.x, at.y, at.z, 1); const up = at.y > 3.2;
      for (const o of pairs) { o.near.visible = Math.hypot(o.x - at.x, o.z - at.z) < o.r; o.far.visible = !o.near.visible; }
      if (!up && (!foot || Math.hypot(at.x - foot.x, at.z - foot.z) > .85)) { const s = next % 2 ? .13 : -.13, dx = foot ? at.x - foot.x : 1, dz = foot ? at.z - foot.z : 0, l = Math.hypot(dx, dz) || 1; press(at.x - dz / l * s, at.z + dx / l * s, high ? 1.8 : 1); foot = { x: at.x, z: at.z }; } // 每走一步一圈；飞下来那一下大一点
      high = up;
      open += ((Math.hypot(at.x - HALL.x, at.z - HALL.z) < 34 ? 1 : .12) - open) * Math.min(1, dt * .5); lotus.geometry.attributes.grow.array[0] = open; lotus.geometry.attributes.grow.needsUpdate = true;
      if (bloom.step(dt, at)) { show(at); block(); }
      let near = null, best = 1; for (const t of [...stand, ...bloom.lists.tree.filter((t) => t.g > .7).map((t) => ({ x: t.x, z: t.z, r: 7 }))]) { const d = Math.hypot(t.x - at.x, t.z - at.z) / (t.r + 7); if (d < best && at.y < 12) { best = d; near = t; } } // 走到哪棵树下，哪棵就落花
      if (near && (near.x !== wet.x || near.z !== wet.z) && wet.k > .02) near = null; if (near) { wet.x = near.x; wet.z = near.z; wet.r = near.r; } wet.k += ((near ? 1 : 0) - wet.k) * Math.min(1, dt * .8); shower.value.set(wet.x, wet.z, wet.r || 8, wet.k);
    },
    dispose() {
      heroes.dispose(); root.removeFromParent(); scene.background = look.background; scene.fog = look.fog; scene.onBeforeRender = look.before; delete scene.userData.ground; for (const s of shades.values()) drop(s); shades.clear();
      const done = new Set(), free = (o) => { if (o?.dispose && !done.has(o)) { done.add(o); o.dispose(); } };
      root.traverse((o) => { free(o.geometry); if (o.isInstancedMesh) free(o); if (o.material) free(o.material); }); for (const m of Object.values(mat)) if (m.isMaterial) { for (const u of Object.values(m.uniforms)) if (u?.value?.isTexture && u.value !== finishTexture()) free(u.value); free(m); }
    },
  };
}
// 做一大段停一下，不让页面卡住太久
const breathe = () => new Promise((r) => setTimeout(r, 0));
