// 静山寺 · 须弥山的画面（#674、#710）：海边 → 三级七宝阶道 → 四天王天 → 云海 → 山顶。
// 尺寸、位置、高度只从 shared/sumeru.js 读；依据和「设计」的部分见 docs/sutra/places/sumeru.md。
// 形体、位置在 sumeru-forms.js，天空、空气、材质在 sumeru-look.js，成百上千的构件怎么画在 sumeru-field.js；模型由 scripts/sumeru.py 做出。
import * as T from '../vendor/three.module.min.js';
import { POOLS, STAGES, buildSumeru, elevation } from '../shared/sumeru.js';
import { seaGate } from './sea-gate.js';
import { createFigures } from './figures.js';
import { contacting, solidsOf } from './ground-shadow.js';
import { darken, environment, environmentStand } from './finish.js';
import { pacer } from './warm.js';
import { DECKS, GOLD, LANDINGS, LAPIS, PAIRS, RUBY, SHELL, RISER, S, SEA, SPOTS, SRI, groundGeometry, layout, ringsGeometry, shoreSand, unpackTight } from './sumeru-forms.js';
import { SUN, birdMesh, cloudMesh, glowMesh, haloMesh, grain, jewelled, ringMaterial, rock, seaMesh, skyMesh } from './sumeru-look.js';
import { createField } from './sumeru-field.js';
import { REACH, tiny } from './sumeru-tiny.js';
import { createHeroes, lotusBeds, planted } from './hero.js';
import { heroUniforms } from './near-far.js';
import { OFFSET, dressCity, loadCity } from './sumeru-city.js';
import { canSqueeze } from './bc3.js';
export { INNER, LANDINGS, PAIRS, ROW, ROWS, SPOTS, groundGeometry, layout } from './sumeru-forms.js';

// 阶道的踏步：访客脚下的影子（ground-shadow.js）和地面用同一份
export const FLIGHTS = STAGES.filter((s) => s.stair).map((s) => ({ axis: 'z', from: s.z0, to: s.z1, y0: s.y0, y1: s.y1, n: Math.round((s.y1 - s.y0) / RISER) }));

// 地面先出来了，后到的断一次不要整处换成方块：再试两次。网址相对这个模块，用得上不会过期的那一份快取
async function get(file, as, signal) {
  for (let i = 0; ; i++) try { const r = await fetch(new URL('../' + file, import.meta.url).href, { signal, priority: 'low' }); if (!r.ok) throw new Error('Scene HTTP ' + r.status); return await r[as](); } catch (e) { if (signal?.aborted || i > 1) throw e; await new Promise((r) => setTimeout(r, 1000 * 2 ** i)); }
}
const stonePicture = (signal) => get('textures/sumeru-rock.webp', 'blob', signal).then((b) => createImageBitmap(b, { imageOrientation: 'flipY', colorSpaceConversion: 'none' }));
const model = (name, signal) => get(`models/sumeru-${name}.bin`, 'arrayBuffer', signal).then(unpackTight);

// 山体分成几块，看不到的那几块不画；顶点共用
export function rockChunks(whole) {
  if (!whole.getAttribute('normal')) whole.computeVertexNormals();
  const p = whole.getAttribute('position'), ix = whole.index.array, cuts = [-120, -205, -325, -500], lists = Array.from({ length: 10 }, () => []);
  for (let i = 0; i < ix.length; i += 3) {
    const x = p.getX(ix[i]) + p.getX(ix[i + 1]) + p.getX(ix[i + 2]), z = (p.getZ(ix[i]) + p.getZ(ix[i + 1]) + p.getZ(ix[i + 2])) / 3;
    lists[cuts.filter((c) => z < c).length * 2 + (x > 0 ? 1 : 0)].push(ix[i], ix[i + 1], ix[i + 2]);
  }
  return lists.filter((l) => l.length).map((l) => {
    const g = new T.BufferGeometry(), box = new T.Box3(), v = new T.Vector3(); Object.assign(g.attributes, whole.attributes); g.setIndex(l);
    for (const i of l) box.expandByPoint(v.fromBufferAttribute(p, i)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new T.Sphere()); return g;
  });
}

const up = new T.Vector3(0, 1, 0);
const compose = (x, y, z, angle, k, ky = k) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(up, angle), new T.Vector3(k, ky, k));
const chance = (i) => { const f = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return f - Math.floor(f); };

// 云：山腰一圈、云海平台两边一片、山脚和海天之间几重。[x, y, z, 宽, 浓]
export function clouds(lowPower) {
  const out = [];
  for (let i = 0; i < 26; i++) { // 山腰：绕着直立的上半截
    const a = i / 26 * Math.PI * 2, front = Math.cos(a) > .8; if (front) continue;
    out.push([Math.sin(a) * (150 + 30 * chance(i)), 84 + 22 * chance(i + 40), -420 + Math.cos(a) * (170 + 40 * chance(i + 9)), 90 + 60 * chance(i + 20), .8]);
  }
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) out.push([side * (24 + i * 11 + 6 * chance(i)), 80 + 5 * chance(i + 3) - i * .4, -389 + 9 * (chance(i + 60) - .5), 26 + 5 * i, .9]); // 云海平台的两边
  for (const [x, y, z, w] of [[-104, 66, -268, 74], [108, 70, -262, 78], [-92, 104, -318, 60], [90, 108, -322, 62], [-62, 128, -470, 60], [66, 131, -478, 64], [-130, 46, -150, 80], [136, 50, -160, 86], [-190, 24, -40, 110], [200, 26, -56, 120]]) out.push([x, y, z, w, .8]);
  for (const side of [-1, 1]) for (const [x, y, z, w] of [[36, 131, -432, 46], [58, 126, -462, 62], [30, 127, -466, 36], [74, 140, -560, 90], [44, 134, -640, 120], [70, 100, -300, 56], [96, 92, -230, 60]]) out.push([side * (x + 4 * chance(x + side)), y, z, w, .5]); // 宫城脚下、山顶后面，城像浮在云上
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + .2; out.push([Math.sin(a) * (560 + 130 * chance(i + 7)), 70 + 60 * chance(i + 80), -270 + Math.cos(a) * (560 + 130 * chance(i + 7)), 250 + 160 * chance(i + 5), .62]); } // 海天之间
  return lowPower ? out.filter((_, i) => i % 5) : out;
}

// 成百上千的构件都交给 field（test/sumeru-scene.test.js 用同一份量每个镜头多少面）
export function plant(field, { kit, city }, { jewel, lace, lowPower = false, keep = (o) => o, lily = false }) { // lily：莲花走近时换成高精度的，用这一份 uniforms（#783）
  const R = lowPower ? 13 : 27, sets = new Map();
  for (const o of layout()) { if (!sets.has(o.part)) sets.set(o.part, []); sets.get(o.part).push(o); }
  const plate = (w, h, d, x = 0) => { const g = new T.BoxGeometry(w, h, d).translate(x, h / 2, d / 2); g.computeBoundingSphere(); keep(g); return g; }; // 投影子用的方块
  const K = (k) => kit.get(k), put = (part, o) => field.add({ name: part, items: sets.get(part), material: jewel, ...o }), far = tiny(kit); Object.values(far).forEach(keep); // far：一百米外的那一档
  put('wall', { near: K('wall'), radius: R, limit: R + 8, fade: true, cast: plate(.6, 2.2, 6) });
  put('rail', { near: K('rail'), radius: R, limit: R + 8, fade: true, cast: plate(.2, 1.36, 6) });
  put('net', { near: K('net'), radius: R, limit: R + 8, fade: true, material: lace });
  put('strip', { far: K('strip'), tiny: far.strip, reach: REACH.strip, radius: R, fade: true, farMaterial: lace });
  put('gate', { near: K('gate'), far: K('gateFar'), radius: lowPower ? R : R + 2, limit: 190, cast: K('gateFar') });
  put('tala', { near: K('tala'), far: K('talaFar'), tiny: far.tala, reach: REACH.tala, radius: lowPower ? R - 4 : R - 8, material: lace, cast: K('talaFar'), hero: true });
  put('palace', { near: city.get('royal'), far: city.get('royalFar'), radius: lowPower ? 24 : 44, cast: city.get('royalFar') });
  put('podium', { near: K('podium'), limit: 150, cast: K('podium') });
  put('banner', { near: K('banner'), far: K('bannerFar'), radius: lowPower ? 14 : 34, cast: K('bannerFar') });

  // 海面四种莲花：优钵罗青、钵头摩红、俱物头（黄）、分陀利白
  const lotus = [], tones = [LAPIS, RUBY, GOLD, SHELL].map((gem, i) => [gem + (i + 1) / 10, GOLD]); // 小数：第几种莲花，材质照它把瓣的颜色调到和走近时换上的一样（lotus-far.js 的 FAR.sumeru）
  for (let i = 0; i < (lowPower ? 70 : 220); i++) {
    const bed = i % 14, side = bed % 2 ? 1 : -1, a = i * 2.399, r = 1.6 + 1.15 * Math.sqrt(i), cx = side * (43 + (bed * 13) % 48), cz = 10 + (bed * 17) % 62;
    const x = cx + Math.cos(a) * r * .75, z = cz + Math.sin(a) * r * .55; if (Math.abs(z - 20) < 4.5 && x > 0 || shoreSand(x, z) > SEA - .15) continue;
    lotus.push({ m: compose(x, SEA + .03, z, a, .75 + .55 * chance(i)), pair: tones[(bed + (i % 7 === 0 ? 1 : 0)) % 4] });
  }
  POOLS.forEach((p, k) => { for (let i = 0; i < (lowPower ? 14 : 26); i++) { // 「花量大小。皆如車輪」：四个莲池里
    const a = i * 2.399 + k, r = Math.sqrt((i + .5) / 26), x = p.x + Math.cos(a) * r * (p.hx - 2), z = p.z + Math.sin(a) * r * (p.hz - 2); if (Math.hypot(x - SRI.x, z - SRI.z) < SRI.clear) continue; // 吉祥天站的地方
    lotus.push({ m: compose(x, S.kings.y0 + .22, z, a, .8 + .4 * chance(i + k * 30)), pair: tones[(i + k) % 4] });
  } });
  field.add({ name: 'lotus', items: lotus, near: K('lotus'), material: jewel, limit: lowPower ? 60 : 110, hero: lily }); return { lotus: lotus.map(({ m, pair }) => { const e = m.elements; return { kind: tones.findIndex((t) => t[0] === pair[0]), x: e[12], y: e[13], z: e[14], turn: Math.atan2(e[8], e[0]), size: Math.hypot(e[0], e[2]) }; }) };
}

// 山上的宝树：位置在山的模型里
export function plantTrees(field, { mountain, kit }, { jewel, lace, lowPower = false, keep = (o) => o } = {}) {
  const K = (k) => kit.get(k), R = lowPower ? 13 : 27;
  const at = mountain.get('trees'), spot = at.getAttribute('position'), size = at.getAttribute('color');
  field.add({ name: 'scent', items: Array.from({ length: spot.count }, (_, i) => ({ i, m: compose(spot.getX(i), spot.getY(i), spot.getZ(i), i * 2.4, .75 + .8 * size.getX(i), .8 + .85 * size.getX(i)) })).filter((o) => (lowPower ? o.i % 3 === 1 : o.i % 5 < 4)), near: K('scent'), far: K('scentFar'), tiny: keep(tiny(kit).scent), reach: REACH.scent, material: jewel, radius: R * 2.2, cast: K('scentFar') });
}

export async function buildScene({ scene, renderer, lowPower = false, signal, first, later, early, more, bring, after }) { // more()：身边的好了，可以先淡入，不等山顶的城；early(list)：先送去编译，不等；later：自己的人到了；地面用不到的大档等它，不抢（#758）
  const rest = pacer(signal), small = lowPower || !!renderer && !canSqueeze(renderer), soon = Promise.resolve(later), near1 = soon.then(() => Promise.all([model('kit', signal), model('city', signal)])), far1 = near1.then(() => Promise.all([model('mountain', signal), stonePicture(signal)])); near1.catch(() => {}); far1.catch(() => {}); // 等的时候先不报
  const root = new T.Group(), trash = [], keep = (o) => { trash.push(o); return o; };
  await rest(); const grains = keep(grain());
  const rockMap = keep(new T.Texture()); Object.assign(rockMap, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, flipY: false, anisotropy: 4 }); // 山石的图，地面用不到，到了才放
  const uniforms = { rockMap: { value: rockMap }, grainMap: { value: grains }, sunDir: { value: SUN }, clock: { value: 0 }, peek: { value: new T.Vector4(0, 0, 0, 0) }, nearMap: { value: null }, nearArea: { value: null } };
  const old = { fog: scene.fog, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure, shadow: renderer.shadowMap.enabled, type: renderer.shadowMap.type, auto: renderer.shadowMap.autoUpdate, before: scene.onBeforeRender };

  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; // 压住金、银的高光；不亮的颜色不变
  scene.fog = null; // 远近的空气由各材质自己算（sumeru-look.js 的 AIR）

  const add = (o, cast = false, receive = false) => { o.castShadow = cast; o.receiveShadow = receive; o.matrixAutoUpdate = false; o.updateMatrix(); root.add(o); keep(o.geometry); keep(o.material); return o; };
  const stand = keep(environmentStand()), [paved, lace] = ['GROUND', 'WORKS'].map((part) => keep(jewelled(uniforms, stand, { soft: !lowPower, part }))); // 栏、宫殿同一个材质；地面的先好，所以分开（#758）
  const sky = add(skyMesh(uniforms)); sky.frustumCulled = false; sky.renderOrder = 4; // 最后画：被山挡住的天不用算
  const sea = add(seaMesh(uniforms)); sea.name = 'sea'; sea.renderOrder = 3;
  // ---------- 光：和太阳同一个方向；阴影只在走远了才重画 ----------
  const sun = new T.DirectionalLight(0xffd29a, 3.7), air = new T.HemisphereLight(0xa9c8ff, 0x8a6a4c, .55), offset = SUN.clone().multiplyScalar(190), wide = lowPower ? 40 : 56;
  sun.castShadow = true; sun.shadow.mapSize.setScalar(lowPower ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .07;
  Object.assign(sun.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: 5, far: 400 }); sun.shadow.camera.updateProjectionMatrix();
  Object.assign(renderer.shadowMap, { enabled: true, type: T.PCFShadowMap, autoUpdate: false });
  root.add(sun, sun.target, air); scene.add(root);
  { // 灯和画面的设定齐了，地面的着色器马上送去编译；影子图、反光、几何在它编译的时候做
    const bit = new T.InstancedMesh(new T.PlaneGeometry(), paved, 1); for (const [k, n] of [['color', 3], ['surface', 1], ['pair', 4]]) bit.geometry.setAttribute(k, new T.BufferAttribute(new Float32Array(4 * n), n));
    bit.receiveShadow = true; early?.([bit, sky, sea]); bit.geometry.dispose(); bit.dispose();
  }
  await rest(); const near = await rest.run(contacting({ x0: -62, x1: 62, z0: -500, z1: 24 }, [ // 宫殿、莲座、池边、栏脚压着地面的那一圈
    ...solidsOf(buildSumeru().blocks),
    ...STAGES.filter((s) => s.key !== 'shore').flatMap((s) => [-1, 1].map((side) => ({ x: side * (s.half + (s.key === 'kings' || s.key === 'summit' || s.key === 'clouds' ? .5 : .4)), z: (s.z0 + s.z1) / 2, hx: .1, hz: (s.z0 - s.z1) / 2 }))),
  ], lowPower ? 128 : 256, lowPower ? 512 : 1024));
  keep(near.map); uniforms.nearMap.value = near.map; uniforms.nearArea.value = near.area; await rest();
  // 反光用的环境：同一个天空
  const stage = new T.Scene(), dome = skyMesh(uniforms, true);
  stage.add(dome);
  const env = keep(await environment(renderer, stage, signal)); dome.geometry.dispose(); dome.material.dispose();
  paved.envMap = lace.envMap = env.texture;
  await rest(); { // 只有一件也写成实例：先送去编译的就是这一种。第三、四个数（换远近用）是 0
    const g = groundGeometry(), two = g.getAttribute('pair'), four = new Float32Array(two.count * 4); for (let i = 0; i < two.count; i++) { four[i * 4] = two.getX(i); four[i * 4 + 1] = two.getY(i); } g.setAttribute('pair', new T.BufferAttribute(four, 4));
    const m = new T.InstancedMesh(g, paved, 1); m.setMatrixAt(0, new T.Matrix4()); add(m, false, true).name = 'ground';
  }
  scene.userData.ground = { elevation, flights: FLIGHTS, pads: LANDINGS }; // 访客的影子照这个贴地（ground-shadow.js）
  const centre = new T.Vector3(1e9, 0, 0), want = new T.Vector3(), eye = new T.Vector3(0, 2, S.shore.z0), fine = heroUniforms(); let field = null, heroes = null;
  const follow = (focus) => {
    eye.copy(focus); uniforms.peek.value.set(focus.x, focus.y, focus.z, 1);
    want.set(focus.x, elevation(focus.x, focus.z - 14), focus.z - 14);
    if (want.distanceTo(centre) > 9) {
      centre.copy(want); sun.target.position.copy(want); sun.position.copy(want).add(offset);
      field?.shade(want); renderer.shadowMap.needsUpdate = true;
    }
  };
  // 海、沙滩、宝阶先出来能走，不用等任何下载；铁围山、山、宫殿、城随后淡入
  first?.({ far: 4200, update(tms, focus) { uniforms.clock.value = (tms * .001) % 4000; if (focus) follow(focus); } });
  // 由近到远，一批到了就先出一批：身边的栏、树、宫殿 → 山和树 → 山顶的城
  const parts = {}; [parts.kit, parts.city] = await near1; const top = S.summit.y1; let castle = null; signal?.throwIfAborted();
  await rest(); { const rings = add(new T.Mesh(ringsGeometry(lowPower), ringMaterial(uniforms))); rings.name = 'rings'; rings.renderOrder = 3; }
  for (const [m, k, shade] of [['kit', 'wall', .7], ['kit', 'rail', .7], ['kit', 'gate', .7], ['kit', 'gateFar', .7], ['kit', 'podium', .7], ['city', 'royal', .55], ['city', 'royalFar', .55]]) { await rest(); darken(parts[m].get(k), { ground: 0, shade }); } // 檐下、栏脚、柱后压暗（#783）
  await rest(); field = createField(root, fine, DECKS); const lily = heroUniforms(), { lotus } = plant(field, parts, { jewel: lace, lace, lowPower, keep, lily }); centre.set(1e9, 0, 0); // 影子照现在站的地方重排
  scene.onBeforeRender = (r, s, camera) => { field.update(camera, eye); castle?.update(camera.position, camera); }; more?.();
  const [mountain, picture] = await far1; parts.mountain = mountain; rockMap.addEventListener('dispose', () => picture.close()); signal?.throwIfAborted();
  rockMap.image = picture; rockMap.needsUpdate = true; const stone = rock(uniforms, env.texture);
  const whole = keep(mountain.get(lowPower ? 'rockFar' : 'rock')); await rest(); whole.computeVertexNormals(); await rest(); for (const g of rockChunks(whole)) { const m = add(new T.Mesh(g, stone), true, true); m.name = 'rock'; m.renderOrder = 1; }
  await rest(); plantTrees(field, parts, { jewel: lace, lace, lowPower, keep }); centre.set(1e9, 0, 0);

  // ---------- 山顶宫城：忉利天的城 ----------
  const summit = await loadCity({ renderer, lowPower, small, signal });
  await rest(); castle = dressCity(summit, { uniforms, envMap: env.texture, renderer, lowPower });
  add(castle.city, false, true); add(castle.far); add(castle.gate, true); trash.push(castle);
  const glow = glowMesh(uniforms, 8.8, 17); glow.position.set(0, top + 8.6, 205 + OFFSET); add(glow).renderOrder = 6;
  const halo = haloMesh(uniforms, 330); halo.position.set(0, top + 62, -690); add(halo).renderOrder = 4.5;

  await rest(); add(cloudMesh(uniforms, clouds(lowPower)));
  add(birdMesh(uniforms, lowPower ? 20 : 48)).renderOrder = 2;

  const npcs = createFigures(SPOTS, { lowPower, envMap: env.texture, bring, onArrive: () => npcs.group.traverse((o) => { o.castShadow = false; }) }); // 「諸天之身有形無影」（起世经卷七）
  root.add(npcs.group);
  const shore = seaGate({ x0: S.shore.half, z: 20, envMap: env.texture, lowPower, sand: (x) => shoreSand(x, 20) }); // 东岸往龙宫的宝路
  shore.traverse((o) => { if (o.isMesh) { keep(o.geometry); keep(o.material); } }); root.add(shore);

  // 走近时多罗树换上高精度的（#783）
  heroes = createHeroes({ root, lowPower, signal, bring, after, uniforms: fine }); const size = new T.Vector3(), pick = ({ peek, clock, sunDir }) => ({ peek, clock, sunDir });
  heroes.add(planted({ key: '多罗树', file: 'tree-hero.js', form: 'tala', own: pick(uniforms), near: 11, far: 15, fade: 1100, tiers: { hero: { slots: 1, faces: 18200 }, mid: { slots: 2, faces: 7500 } }, spots: layout().filter((o) => o.part === 'tala').map(({ m, pair }) => { const e = m.elements; size.setFromMatrixScale(m); return { x: e[12], y: e[13], z: e[14], turn: Math.atan2(e[8], e[0]), scale: size.toArray(), pair: PAIRS.findIndex((p) => p[0] === pair[0] && p[1] === pair[1]) }; }) }));

  heroes.soon(() => lotusBeds({ place: 'sumeru', slots: { mid: 6 }, list: lotus, low: lowPower, uniforms: lily, own: { ...pick(uniforms), grainMap: uniforms.grainMap }, keep: (x, z) => (z > -150 ? shoreSand(x, z) < SEA - .15 : POOLS.some((p) => Math.abs(x - p.x) < p.hx - .7 && Math.abs(z - p.z) < p.hz - .7)) })); // 海面和四个莲池的四色莲花

  function update(tms, focus, camera) {
    uniforms.clock.value = (tms * .001) % 4000; heroes.update(tms, focus, camera);
    npcs.update(tms, focus);
    if (!focus) return;
    follow(focus);
  }
  function dispose() {
    heroes.dispose(); npcs.dispose(); field.dispose(); scene.remove(root); scene.fog = old.fog; scene.onBeforeRender = old.before; delete scene.userData.ground; sun.shadow.dispose();
    renderer.toneMapping = old.tone; renderer.toneMappingExposure = old.exposure;
    Object.assign(renderer.shadowMap, { enabled: old.shadow, type: old.type, autoUpdate: old.auto });
    for (const list of Object.values(parts)) for (const g of list.values()) g.dispose();
    for (const o of new Set(trash)) o.dispose();
  }
  return { update, dispose, heroes, far: 4200, prepass: { skip: (o) => /^(sea|rings|summit-city-far)$/.test(o.name) }, /* 先画深度（prepass.js）；最后面、挡不住什么的不做替身，少画一遍（#783）。山石、地面要留：面数会少六万，每格反而慢 0.9 到 1.8 毫秒 */ spots: SPOTS, npcs: npcs.group };
}
