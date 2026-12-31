// 静山寺 · 毗耶离城维摩诘宅：丈室变大、三万二千师子座、天女散花。位置和尺寸只从 shared/vimalakirti.js 读；依据、哪些是设计见 docs/sutra/places/vimalakirti.md。
// 怎么变大在 vimalakirti-grow.js（只算数），构件 -forms.js，座 -throne.js，材质 -look.js，花 -petals.js，人 -people.js；这里管什么时候画什么、灯怎么变。
// 每位访客各看各的（设计）：走到床前才变大；镜头到了室外就还原，室外永远是原来那间小房（经：「悉見如故」）。
// 系统设了「减少动态效果」：不看过程，暗一下直接就是变大以后，花都已经落定。
import * as T from '../vendor/three.module.min.js';
import { DOOR, FIGURES, FLOOR, HALL, PORCH, ROOM, SEATS, elevation, seatAt } from '../shared/vimalakirti.js';
import { COUNT, LOOPS, ROUND, TIME, flight, room, seats, smooth, turnOf, wants } from './vimalakirti-grow.js';
import * as F from './vimalakirti-forms.js';
import { building, card, ground as pure, photograph, shafts, throne as jewels, wallShade, CARD } from './vimalakirti-look.js';
import { carving, lotus, throne } from './vimalakirti-throne.js';
import { petals } from './vimalakirti-petals.js';
import { GIANT, ascending, handAt, people } from './vimalakirti-people.js';
import { createShadows } from './ground-shadow.js';
import { reflections } from './finish.js';

const NEAR = 4, NEAR_LOW = 2, MID = 11, MID_LOW = 5, PETALS = 1100, PETALS_LOW = 320, mix = (a, b, k) => a + (b - a) * k;
const TINT = { out: new T.Color(0xc9d6dd), dim: new T.Color(0x2a1a10), wide: new T.Color(0xe6dcc0), sunOut: new T.Color(0xffe6c0), sunIn: new T.Color(0xffd9a0), sunWide: new T.Color(0xfffaf0) };

export async function buildScene({ scene, renderer = null, lowPower, signal }) {
  signal?.throwIfAborted(); const rest = () => new Promise((r) => setTimeout(r)), root = new T.Group(); root.name = 'vimalakirti';
  const look = { background: scene.background, fog: scene.fog, environment: scene.environment, environmentIntensity: scene.environmentIntensity, ground: scene.userData.ground }, stage = renderer && { type: renderer.shadowMap.type, enabled: renderer.shadowMap.enabled, auto: renderer.shadowMap.autoUpdate };
  const v = (value) => ({ value }), u = { uK: v(0), uRoom: v(new T.Vector3()), uWin: v(new T.Vector3()), uHigh: v(ROOM.high), uGold: v(0), uBeam: v(0), uCarve: v(null), uFace: v(null), uForm: v(null), uT: v(0), uHand: v(new T.Vector3(...handAt())) }; // uWin：窗半宽、半高、第几秒；uRoom：长、半宽、窗离地多高
  const build = building(u), inner = building(u, { scaled: true }), add = (name, geometry, material, cast = true) => { const m = new T.Mesh(geometry, material); m.name = name; m.castShadow = cast; m.receiveShadow = true; root.add(m); return m; };
  add('court', F.court(lowPower), build); await rest(); add('city', F.city(lowPower), build); await rest(); const shell = add('shell', F.shell(lowPower), build), bed = add('bed', F.bed(lowPower), build), walls = add('chamber', F.chamber(lowPower), inner), west = add('west-wall', F.westWall(), build), outside = ['court', 'city'].map((n) => root.getObjectByName(n)); await rest();
  const floor = add('floor', F.floor(lowPower), pure(u, lowPower), false), pane = add('window-light', F.windowLight(), new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, vertexShader: `uniform vec3 uRoom; uniform float uHigh; varying vec2 vQ; void main(){ vQ=position.zy; gl_Position=projectionMatrix*viewMatrix*vec4(position.x*uRoom.x/${ROOM.long}.,${FLOOR}+(position.y-${FLOOR})*uHigh/${ROOM.high},position.z*uRoom.y/${ROOM.half}.,1.); }`, fragmentShader: 'uniform float uK, uGold; varying vec2 vQ; void main(){ gl_FragColor=vec4(mix(vec3(.95,.72,.42),vec3(4.2,3.3,2.1),min(1.,uGold)),1.); }' }), false);
  const light = add('light-shafts', F.beams(lowPower ? 3 : 5), shafts(u), false); light.renderOrder = 6; light.receiveShadow = false; walls.customDepthMaterial = wallShade(u); west.castShadow = false; for (const m of [walls, west, floor, pane, light]) m.frustumCulled = false;

  // ---- 座。近：访客身边的几座，CPU 摆；中：能走到的地方外面二十米以内；远：其余，一座一张卡，都在顶点着色器里摆 ----
  await rest(); signal?.throwIfAborted(); u.uCarve.value = carving(lowPower); const fine = throne(2); await rest(); const middle = throne(1); await rest(); signal?.throwIfAborted();
  if (renderer) { const [a, b] = photograph(renderer, fine, u.uCarve.value); u.uFace.value = a.texture; u.uForm.value = b.texture; u.uFace.target = a; u.uForm.target = b; }
  const most = lowPower ? NEAR_LOW : NEAR, close = new T.InstancedMesh(fine, jewels(u, false), most), split = [[], []]; close.name = 'throne'; close.frustumCulled = false; close.castShadow = close.receiveShadow = true; close.count = 0; root.add(close);
  for (let i = 0; i < COUNT; i++) { const x = seats[i * 7], z = seats[i * 7 + 2], d = Math.hypot(Math.max(0, x - HALL.x1), Math.max(0, Math.abs(z) - HALL.half)); split[d < (lowPower ? MID_LOW : MID) ? 0 : 1].push(i); }
  const placed = (name, from, list, material) => {
    const g = new T.InstancedBufferGeometry(), S = new Float32Array(list.length * 4), W = new Float32Array(list.length * 4), K = new Float32Array(list.length); g.setIndex(from.index); for (const [k, a] of Object.entries(from.attributes)) g.setAttribute(k, a);
    list.forEach((i, n) => { const o = i * 7; S.set([seats[o], seats[o + 1], seats[o + 2], turnOf(i)], n * 4); W.set([seats[o + 3], seats[o + 4], seats[o + 5], seats[o + 6]], n * 4); }); g.setAttribute('seat', new T.InstancedBufferAttribute(S, 4)); g.setAttribute('fly', new T.InstancedBufferAttribute(W, 4)); g.setAttribute('skip', new T.InstancedBufferAttribute(K, 1)); g.instanceCount = list.length;
    const m = new T.Mesh(g, material); m.name = name; m.frustumCulled = false; m.receiveShadow = name === 'throne-mid'; m.userData.list = list; root.add(m); return m;
  };
  const flat = new T.PlaneGeometry(CARD.w, CARD.h).translate(0, CARD.h / 2, 0), mids = placed('throne-mid', middle, split[0], jewels(u, true)), fars = placed('throne-far', flat, split[1], card(u)), thrones = [close, mids, fars], slot = new Map(split[0].map((i, n) => [i, n]));
  const pads = new T.InstancedMesh(lotus(lowPower), close.material, 2); pads.name = 'lotus'; pads.frustumCulled = false; pads.castShadow = pads.receiveShadow = true; pads.visible = false; root.add(pads); const a4 = {};
  // 谁用细的：绕过头顶的四座先占着，落定以后是离访客最近的几座
  let chosen = []; const at4 = [0, 0, 0, 0], m4 = new T.Matrix4(), one = new T.Vector3(1, 1, 1), spin = new T.Quaternion(), up = new T.Vector3(0, 1, 0), spot = new T.Vector3();
  const pick = (focus, t) => { const x = focus?.x ?? 4, z = focus?.z ?? 0, d = (i) => Math.hypot(seats[i * 7] - x, seats[i * 7 + 2] - z) - (chosen.includes(i) ? 1.5 : 0) - (t < TIME.last + .5 && LOOPS.has(i) ? 100 : 0), next = [...split[0]].sort((a, b) => d(a) - d(b)).slice(0, most); if (next.length === chosen.length && next.every((i) => chosen.includes(i))) return false; const skip = mids.geometry.attributes.skip; skip.array.fill(0); for (const i of next) skip.array[slot.get(i)] = 1; /* 手机：绕过头顶的四座里两座是中间一档，走平常的路 */ skip.needsUpdate = true; chosen = next; return true; };
  const place = (t, now) => { let n = 0; for (const i of chosen) { flight(i, t, now, at4); if (!at4[3]) continue; close.setMatrixAt(n++, m4.compose(spot.set(at4[0], at4[1], at4[2]), spin.setFromAxisAngle(up, turnOf(i)), one)); } close.count = n; close.visible = n > 0; close.instanceMatrix.needsUpdate = true; };

  // ---- 灯：一盏平行光（室外是下午的太阳，室里是窗里来的光，变大以后是高处的光）、一盏油灯、四面八方的天光 ----
  const sun = new T.DirectionalLight(), hemi = new T.HemisphereLight(), lamp = new T.PointLight(0xffa452, 0, 11, 1.7); lamp.position.set(...F.LAMP).add(new T.Vector3(-.12, .16, -.12)); sun.castShadow = true; sun.shadow.mapSize.setScalar(lowPower ? 1024 : 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; const glow_ = new T.PointLight(0xffd9a4, 0, 5.5, 1.6); glow_.position.set(2.75, 2.35, -.1); /* 床和文殊之间的一团暖光：「此室常以金色光照」 */ root.add(sun, sun.target, hemi, lamp, glow_);
  scene.fog = new T.Fog(0xc9d6dd, 60, 400); scene.background = new T.Color(); let env = null;
  if (renderer) { Object.assign(renderer.shadowMap, { enabled: true, type: T.PCFShadowMap, autoUpdate: false }); renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; env = await reflections(renderer, { zenith: 0x9a7a4a, sky: 0xe9c888, horizon: 0xffe2a8, ground: 0x4a3a2a, light: [.8, .5, .1] }, signal); scene.environment = env.texture; }
  const shine = { dir: [-.6, .7, .3], cast: .3, soft: .1 }, sole = createShadows(); scene.userData.ground = { elevation, light: shine, flights: [{ axis: 'x', from: PORCH.x0 - PORCH.step, to: PORCH.x0, y0: FLOOR / 6, y1: FLOOR * 7 / 6, n: PORCH.steps, half: PORCH.way }], pads: [{ x0: PORCH.x0, x1: 60, z0: -PORCH.half, z1: PORCH.half, y: FLOOR }] }; root.add(sole.mesh);
  const aim = new T.Vector3(), to = new T.Vector3(); let shadowKey = '';
  const lit = (inside, t, k, glow) => { // k：变大几成；glow：金光几成
    const c = sun.shadow.camera, half = inside ? (k < .37 ? 6.5 + 90 * k : 34) : 30; u.uGold.value = glow;
    if (!inside) { aim.set(-.62, .66, .42); to.set(-14, 1, 0); sun.color.copy(TINT.sunOut); sun.intensity = 3.3; hemi.color.setHex(0xcfe0ee); hemi.groundColor.setHex(0xb08a60); hemi.intensity = 1.15; lamp.intensity = glow_.intensity = 0; scene.environmentIntensity = .25; }
    else { k < .37 ? aim.set(.86, .50, -.04) : aim.set(.42, 1, .36); to.set(k < .37 ? 3 : 15, 1, 0); sun.color.lerpColors(TINT.sunIn, TINT.sunWide, k); sun.intensity = k < .37 ? (1.7 + 2.6 * glow) * (1 - smooth(k / .35)) : 3.1 * smooth((k - .4) / .6); hemi.color.setRGB(mix(.66, .97, k), mix(.47, 1, k), mix(.30, .98, k)); hemi.groundColor.setRGB(mix(.40, .52, k), mix(.25, .56, k), mix(.15, .52, k)); hemi.intensity = mix(.95 + .2 * glow, 1.55, k); lamp.intensity = 8.5 * (1 - .9 * k); glow_.color.setRGB(1, mix(.70, .90, k), mix(.37, .76, k)); glow_.intensity = mix(1.5 + 1.2 * glow, 4.2, k); scene.environmentIntensity = mix(.07, .85, k); }
    aim.normalize(); sun.target.position.copy(to); sun.position.copy(to).addScaledVector(aim, 70); Object.assign(c, { left: -half, right: half, top: half, bottom: -half, near: 5, far: 150 }); c.updateProjectionMatrix(); sun.shadow.normalBias = half * .0016; walls.castShadow = inside && k < .37; shine.dir = [aim.x, aim.y, aim.z]; shine.cast = inside ? mix(.10, .32, k) : .42;
    const f = scene.fog; f.color.copy(inside ? TINT.dim : TINT.out); if (inside) f.color.lerp(TINT.wide, k); f.near = inside ? mix(30, 110, k) : 45; f.far = inside ? mix(200, 2600, k) : 330; scene.background.copy(f.color);
  };

  // ---- 人、花 ----
  let t = 0, wall = 0; const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'), folk = renderer ? people({ root, scene, renderer, lowPower, signal, now: () => t }) : null; let flowers = null;
  folk?.surfaces.then((stuck) => { if (signal?.aborted) return; flowers = petals(F.petal(), lowPower ? PETALS_LOW : PETALS, { stuck, slide: folk.stands }, u); flowers.visible = false; root.add(flowers); }).catch((e) => { if (!signal?.aborted) console.warn('[vimalakirti] 花', e.message); });
  scene.add(root);

  // 镜头不钻进去的实心处：西墙不动，别的三面跟着室变；变大以后门也当作关着，镜头不会退到室外去；身边的座也挡镜头
  const box = (x0, x1, y0, y1, z0, z1) => ({ x0, x1, y0, y1, z0, z1 }), D = DOOR, W = -ROOM.wall, S = { south: box(W, 1400, 0, 760, ROOM.half, 1400), north: box(W, 1400, 0, 760, -1400, -ROOM.half), east: box(ROOM.long, 1400, 0, 760, -1400, 1400), top: box(0, 1400, FLOOR + ROOM.high, 760, -1400, 1400), door: box(W, 0, 0, 760, 0, 0) }, stops = split[0].filter((i) => seats[i * 7] < HALL.x1 + 8 && Math.abs(seats[i * 7 + 2]) < HALL.half + 8).map((i) => ({ i, b: box(0, 0, 0, 0, 0, 0) })), solids = [box(W, 0, 0, 760, D.half, 1400), box(W, 0, 0, 760, -1400, -D.half), box(W, 0, FLOOR + D.high, 760, -D.half, D.half), ...Object.values(S), ...stops.map((s) => s.b)];
  let start = null, last = null, seen = null, veil = 0, was = null;
  const ahead = new T.Vector3(); // 往西看（回头看门）：门外还是原来的院子（经：「悉見如故」）；整个背对着座的时候座不画
  const show = (time, { focus = null, inside = true, back = 0 } = {}) => {
    t = time; const now = room(t, focus), k = now.k, glow = t > 0 ? smooth(t / 3) : 0; u.uK.value = k; u.uT.value = t; u.uRoom.value.set(now.long, now.half, now.wy); u.uWin.value.set(now.wz, now.wh, t); u.uHigh.value = now.high; u.uBeam.value = .20 * glow * mix(.45, 1, k);
    const swap = pick(focus, t), key = `${now.long},${now.half},${t < TIME.last + .2 ? t : 0}`; if (key !== last || swap) { last = key; place(t, now); S.south.z0 = now.half; S.north.z1 = -now.half; S.east.x0 = now.long; S.top.y0 = FLOOR + now.high; S.door.z0 = t > 0 ? -D.half : 0; S.door.z1 = t > 0 ? D.half : 0; const landed = t > TIME.last; for (const { i, b } of stops) { const r = landed ? SEATS.half * 1.05 : 0, y = seats[i * 7 + 1]; Object.assign(b, { x0: seats[i * 7] - r, x1: seats[i * 7] + r, z0: seats[i * 7 + 2] - r, z1: seats[i * 7 + 2] + r, y0: y, y1: landed ? y + 5.2 : y }); } }
    lit(inside, t, k, glow); shell.visible = !inside; for (const m of [floor, walls, west, pane, light]) m.visible = inside; light.visible = inside && glow > .02; const far_ = inside && t > TIME.open; outside[0].visible = !far_ || back > .3; outside[1].visible = !far_ || back > .85; mids.visible = fars.visible = inside && t > TIME.fly - 2.6 && back < .85; if (!inside) close.visible = false; pads.visible = inside && t > TIME.rise && back < .85; if (pads.visible) { for (const n of [0, 1]) { ascending(n, t, a4); const r = a4.S / GIANT.scale * smooth(a4.u * 8); pads.setMatrixAt(n, m4.compose(spot.set(a4.x, a4.y, a4.z), spin.setFromAxisAngle(up, a4.yaw), one.setScalar(Math.max(1e-4, r)))); } one.setScalar(1); pads.instanceMatrix.needsUpdate = true; } if (flowers) flowers.visible = inside && t > TIME.devi; if (folk) folk.group.visible &&= inside || !focus || focus.x > -14; // 看不看得到大家由 realm.js 先说
    if (renderer) { const now_ = `${inside},${k.toFixed(3)},${swap},${flowers !== null}`; if (now_ !== shadowKey || t > 0 && t < TIME.last + .3) { shadowKey = now_; renderer.shadowMap.needsUpdate = true; } } // 影子只在有东西动的时候重画
  };
  show(0, { inside: false });
  return {
    root, solids, far: 2200, show, npcs: folk?.group,
    get time() { return t; }, set time(s) { this.hold = s; },
    update(tms, focus, camera) {
      const dt = seen === null ? 0 : Math.min(100, tms - seen); seen = tms; const inside = !camera || camera.position.x > W;
      if (focus && start === null && inside && wants(focus)) { start = tms; veil = calm?.matches ? 1 : 0; } if (camera && !inside) { start = null; veil = 0; }
      let s = this.hold ?? root.userData.hold ?? (start === null ? 0 : (tms - start) / 1000); if (veil && this.hold === undefined && root.userData.hold === undefined) { const f = (tms - start) / 1000; s = f < .7 ? 0 : TIME.devi + ROUND * 2; if (renderer) renderer.toneMappingExposure = f < .7 ? 1 - smooth(f / .7) : smooth((f - .7) / 1.1); } else if (renderer && was) renderer.toneMappingExposure = 1; was = veil;
      show(s, { focus, inside, back: camera?.getWorldDirection ? -camera.getWorldDirection(ahead).x : 0 }); wall += dt; if (!folk) return; folk.update(tms, focus, camera, t); sole.begin(null); if (folk.group.visible) for (const p of folk.feet) sole.add(p.x, p.z, p.yaw, { press: true, size: 1.55, y: FLOOR }); sole.end();
    },
    dispose() {
      folk?.dispose(); sole.dispose(); root.removeFromParent(); root.traverse((m) => { m.geometry?.dispose(); m.material?.dispose?.(); if (m.isInstancedMesh) m.dispose(); }); u.uCarve.value?.dispose(); u.uFace.target?.dispose(); u.uForm.target?.dispose(); env?.dispose(); sun.shadow.map?.dispose(); if (look.ground === undefined) delete scene.userData.ground;
      if (stage) Object.assign(renderer.shadowMap, { type: stage.type, enabled: stage.enabled, autoUpdate: stage.auto }); Object.assign(scene, { background: look.background, fog: look.fog, environment: look.environment, environmentIntensity: look.environmentIntensity });
    },
  };
}
