// 静山寺 · 天上各处共用的步行画面（#694）：镜头、点地走路、选人、访客、落点记号。
// 地方本身（山、殿、天空、灯光）由各自的场景模块做：buildScene({ scene, renderer, lowPower, play: opts.play, signal }) → { update(tms, focus), dispose(), npcs? }。
// 对外的方法和 createMountain 一样。位置只画服务器确认过的；看不到大家时不画别人（pilgrims.js）。
import * as THREE from '../vendor/three.module.min.js';
import { TOP, eyeFloor, eyeLevel, feetOn, pilgrims } from './pilgrims.js';
import { footing } from './ground-shadow.js';
import { bodyDrop, createFlights, flySpotOf, flyView, openArm } from './flight.js';
import { createExitGlow } from './exit-glow.js';
import { arrivals, dawn } from './warm.js';
import { prepass } from './prepass.js';
import { chosen, createPace } from './pace.js';
import { armLength, arrivalYaw, clamp, orbit, facing, cameraFacing, isTap } from './geom.js';
import { WORLD } from '../shared/rules.js';
import { flownAt, walkable } from '../shared/room.js';

const CAM = { dist: 6.6, min: 1.2, max: 28, pitch: .155, pitchMin: -.28, pitchMax: 1.35 };

// 视线第一次碰到地面的地方；高度照共享地图的 elevation
export function groundPick(o, d, elevation, far = 180) {
  const gap = (t) => o.y + t * d.y - elevation(o.x + t * d.x, o.z + t * d.z);
  if (gap(0) <= 0) return null;
  for (let end = .4; end < far; end += .4) {
    if (gap(end) > 0) continue;
    let a = end - .4, b = end;
    for (let i = 0; i < 11; i++) { const m = (a + b) / 2; if (gap(m) > 0) a = m; else b = m; }
    return { x: Math.round((o.x + b * d.x) * 100) / 100, z: Math.round((o.z + b * d.z) * 100) / 100 };
  }
  return null;
}

export { arrivalYaw };

// 场景模块还没有、或下载不到时顶替的样子：照共享地图铺平地、放方块，路线照样走得通
function plainScene(scene, elevation) {
  scene.background = new THREE.Color(0xcfdce6);
  scene.fog = new THREE.Fog(0xcfdce6, 60, 260);
  const sun = new THREE.DirectionalLight(0xfff2dc, 2);
  sun.position.set(40, 80, 30);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9080, 1.6), sun);
  const xs = WORLD.walk.map((p) => p[0]), zs = WORLD.walk.map((p) => p[1]), step = 2, pos = [], index = [];
  for (let x = Math.min(...xs); x < Math.max(...xs); x += step) for (let z = Math.min(...zs); z < Math.max(...zs); z += step) {
    if (!walkable(x + step / 2, z + step / 2)) continue;
    const n = pos.length / 3;
    for (const [a, b] of [[0, 0], [0, step], [step, step], [step, 0]]) pos.push(x + a, elevation(x + a, z + b), z + b);
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const ground = new THREE.BufferGeometry();
  ground.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  ground.setIndex(index); ground.computeVertexNormals();
  scene.add(new THREE.Mesh(ground, new THREE.MeshLambertMaterial({ color: 0xc9b98f, side: THREE.DoubleSide })));
  const blocks = Object.values(WORLD.blocks);
  const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xa89878 }), blocks.length);
  const m = new THREE.Matrix4();
  blocks.forEach((poly, i) => {
    const bx = poly.map((p) => p[0]), bz = poly.map((p) => p[1]), x0 = Math.min(...bx), x1 = Math.max(...bx), z0 = Math.min(...bz), z1 = Math.max(...bz);
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    boxes.setMatrixAt(i, m.makeScale(x1 - x0, 3, z1 - z0).setPosition(x, elevation(x, z) + 1.5, z));
  });
  boxes.computeBoundingSphere();
  scene.add(boxes);
  return { placeholder: true, update() {}, dispose() {} };
}

export function createRealm(cv, opts, { elevation, load }) {
  const { S, fps, lowPower, walkTo, renderer } = opts;
  const air = createFlights(); // 飞（#713）：在空中的人的样子
  const FX = { entered: false, veil: 0, meLabelUntil: 0 };
  let W = 1, H = 1;
  const life = new AbortController(); let see; const seen = new Promise((r) => { see = r; });
  const on = (el, type, fn, opt) => el.addEventListener(type, fn, { ...opt, signal: life.signal });
  // 场景模块可以改 renderer 的设定；离开时放回原样，下一张图照旧
  const kept = { auto: renderer.shadowMap.autoUpdate, on: renderer.shadowMap.enabled, type: renderer.shadowMap.type, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure };
  const sharp = Math.min(devicePixelRatio || 1, lowPower ? 1 : 1.5); renderer.setPixelRatio(sharp);
  const pace = createPace({ fps, fixed: chosen(), ease: () => built?.heroes?.ease?.() ?? false, scale: (k) => renderer.setPixelRatio(sharp * k) }); // 一直画得慢：先降高精度件，仍慢才降一点分辨率
  const scene = new THREE.Scene();
  const waiting = scene.background = dawn(), empty = new THREE.Scene(); empty.background = waiting; // 地方还没好以前只画 empty：不画建到一半的，也不会为它停下来编译
  const camera = new THREE.PerspectiveCamera(55, 1, 0.075, 330);
  const live = () => S.status === 'live' || S.status === 'demo';
  let built = null, exits = null, depths = null, shown = false, risen = false, staged = false; const times = {}, stamp = (k) => { times[k] = Math.round(performance.now()); }; stamp('start'); // exits：可以去下一处的地方的光（#734）

  function release(root) {
    const done = new Set(), free = (o) => { if (o && !done.has(o)) { done.add(o); o.dispose?.(); } };
    root.traverse((o) => {
      free(o.geometry); free(o.shadow);
      if (o.isInstancedMesh) free(o);
      for (const m of [o.material].flat().filter(Boolean)) {
        for (const v of [...Object.values(m), ...Object.values(m.uniforms || {}).map((u) => u?.value)]) if (v?.isTexture) free(v);
        free(m);
      }
    });
    for (const v of [root.background, root.environment]) if (v?.isTexture) free(v);
  }
  function dispose() {
    if (built?.birds) opts.birdsNear?.(0, null); // 离开林子，鸟声就停
    life.abort(); come.dispose(); depths?.dispose(); built?.dispose?.(); exits?.dispose(); people.dispose(); release(scene); waiting.dispose();
    Object.assign(renderer.shadowMap, { autoUpdate: kept.auto, enabled: kept.on, type: kept.type });
    renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure;
    renderer.renderLists.dispose();
  }

  // 天、地、主路、自己的人先出来，能走；其余由近到远淡入（warm.js 的 arrivals）
  const come = arrivals(renderer, scene, camera, { signal: life.signal, onShow: () => { renderer.shadowMap.needsUpdate = true; } });
  const dress = (tms) => { built?.update?.(tms, focus, camera); scene.onBeforeRender(renderer, scene, camera); people.update(tms, faceYaw, camera, H); };
  async function show(part, list) {
    if (part.far) { camera.far = part.far; camera.updateProjectionMatrix(); } // 有远景的地方自己说要看多远
    if (part.pitch !== undefined && cam.pitch === CAM.pitch) cam.pitch = home.pitch = part.pitch; // 有高塔的地方：还没转过镜头，就往上看一点
    built = part; await people.ready; if (life.signal.aborted) return;
    crowd.visible = marker.visible = true; dress(performance.now()); stamp('built'); crowd.traverse((o) => { if (list && o.material) list.push(o); });
    try { await come.first(list && [...new Set(list)]); } catch (e) { if (life.signal.aborted) return; console.warn('[realm] 着色器没有先编译：', e); }
    shown = true; renderer.shadowMap.needsUpdate = true; stamp('ground'); see();
  }
  const FIRST = /sky|dome|heaven|ground|grounds|land|sea|water|river|floor|rock|cliff|valley|path|road|terrace/i; // 场景没有自己说先后：照名字挑天、地、水
  const pick = (test) => { const out = []; scene.traverseVisible((o) => { if (o.material && test(o)) out.push(o); }); return out; };

  async function buildPlace() {
    // 做到一半失败时，把它已经放进来的拿掉，不会和顶替的混在一起
    const before = new Set(scene.children), look = { background: scene.background, fog: scene.fog, environment: scene.environment, onBeforeRender: scene.onBeforeRender };
    let b, early = null; const first = (part = {}) => { early ??= show(part, pick(() => true)); }; // 场景建好天、地、路、灯就叫 first({ update, far })，不用等它
    try { b = await (await load()).buildScene({ scene, renderer, lowPower, signal: life.signal, first, later: people.ready, ground: seen, early: come.early, more: () => { staged = true; come.open(false); }, change: come.change, bring: come.bring, after: come.all }) || {}; }
    catch (e) {
      if (life.signal.aborted) return;
      console.warn('[realm] 场景用简单的地面顶替：', e);
      for (const o of [...scene.children]) if (!before.has(o)) { scene.remove(o); release(o); }
      Object.assign(scene, look);
      b = plainScene(scene, elevation);
    }
    if (life.signal.aborted) { b.dispose?.(); release(scene); return; }
    if (b.prepass) depths = prepass(scene.children.filter((o) => o !== crowd && o !== marker), b.prepass); // 盖得多、着色器又挖洞的地方：先画深度
    exits = createExitGlow(scene, { ...opts, hour: null, heightAt: stand }); // 天上不照人间的时辰
    if (early) { await early; if (life.signal.aborted) return b.dispose?.(); if (b.far) { camera.far = b.far; camera.updateProjectionMatrix(); } built = b; dress(performance.now()); }
    else { const some = pick((o) => (b.first || FIRST).test(o.name)); if (b.together) for (const o of pick((o) => o.name)) o.userData.together ??= b.together(o.name); // first、together：场景说哪几件先出、哪几件是一座房子要一起出
      await show(b, some.length > 1 ? some : null); if (life.signal.aborted) return b.dispose?.(); }
    built.heroes?.share?.(pace); renderer.shadowMap.needsUpdate = true; come.open(); come.all.then(() => stamp('all'));
  }

  const crowd = new THREE.Group(); crowd.visible = false; // 访客都在这一组；地方载好、有了灯光和地面才画
  const rough = feetOn(elevation), stand = (x, z) => (scene.userData.ground ? footing(scene.userData.ground, x, z) : rough(x, z)); // 场景说了踏步在哪里，就踩在那一级上
  const people = pilgrims(crowd, S, { seatYaw: (c) => built?.seatYaw?.(c), heightAt: stand, selected: opts.selected, lowPower, after: seen, last: come.all, place: (spot, p, tms) => flySpotOf(spot, air.at(p.id, p, Date.now(), tms), tms) });
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.4, 24), new THREE.MeshBasicMaterial({ color: 0xffd078, transparent: true, opacity: 0 }));
  marker.rotation.x = -Math.PI / 2; marker.visible = false;
  scene.add(crowd, marker);
  let markerT = -1000;
  const whole = buildPlace(), ready = Promise.race([seen, whole]); // 看得到地面、能走就算好了（地名这时浮出来）；全部到齐是 complete

  // ---------- 视角 ----------
  const cam = { yaw: 0, pitch: CAM.pitch, dist: CAM.dist }, home = { pitch: CAM.pitch }; // home：这一处平常的俯角
  let faceYaw = cameraFacing(cam.yaw), following = false, placed = false;
  const lift = () => eyeLevel(cam.dist);
  let flying = false;
  let alt = 0, feet = 0, soar = 0; // soar：自己飞得多高（0 到 1），给场景的 view 用；alt：离地几米；feet：脚在多高。cam 是访客自己转的，不改它
  const focus = new THREE.Vector3(WORLD.spawn.x, lift() + elevation(WORLD.spawn.x, WORLD.spawn.z), WORLD.spawn.z);
  let arm = Infinity; // 场景说了哪里是实心的（built.solids，世界座标的框），镜头就停在它前面：马上收，慢慢放
  function placeCamera() {
    // 飞着：没自己转过上下、没缩放过的用 flyView 的，转过的照访客的
    const v = flying ? flyView(alt) : null, mix = (a, b) => a + (b - a) * v.on;
    const pitch = v && cam.pitch === home.pitch ? mix(cam.pitch, v.pitch) : cam.pitch, want = v && cam.dist === CAM.dist ? mix(cam.dist, v.dist) : cam.dist;
    let near = 0; // 看着的地方比平常低几米
    if (v) { // 镜头不钻进屋顶、墙里：马上收，慢慢放；连同看着的地方一起低下来，角度不变，不会变成俯冲
      const drop = lift() - mix(lift(), v.aim); focus.y -= drop; const free = Math.max(1.4, openArm(focus, orbit(focus, cam.yaw, pitch, want), want, WORLD, built?.floor || elevation, feet)); focus.y += drop;
      arm = Math.min(free, arm + (free - Math.min(arm, free)) * .12 + .01); near = Math.max(drop, lift() - eyeLevel(Math.min(arm, want)));
    } else {
      if (built?.solids) { const free = Math.min(want, Math.max(CAM.min, armLength(focus, cam.yaw, pitch, want, built.solids, .15))); arm = Math.min(free, arm + (free - Math.min(arm, free)) * .12 + .01); }
      near = arm < cam.dist ? lift() - eyeLevel(arm) : 0; // 镜头被挡得很近时往下看一点，人还在画面里
    }
    if (v) focus.y -= near;
    const c = orbit(focus, cam.yaw, pitch, Math.min(want, arm)); if (v) focus.y += near;
    c.y = Math.max(c.y, (built?.floor || elevation)(c.x, c.z) + eyeFloor(flying ? Math.min(arm, cam.dist) : cam.dist));
    camera.position.set(c.x, c.y, c.z);
    // 很窄的地方（婆罗浮屠的廊，#778）：场景自己说镜头放哪里、看哪里；回传 null 就照平常
    const own = built?.view?.(camera.position, focus, lift(), { yaw: cam.yaw, pitch, dist: cam.dist }, soar); if (own) { camera.lookAt(own.x, own.y, own.z); camera.updateMatrixWorld(); return; }
    focus.y -= near; camera.lookAt(focus); focus.y += near;
    camera.updateMatrixWorld();
  }

  // ---------- 操作：和山水寺院一样 ----------
  const ptrs = new Map(); let pinch = null;
  const spread = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  on(cv, 'pointerdown', (e) => {
    if (!FX.entered) return;
    following = false;
    try { cv.setPointerCapture(e.pointerId); } catch { /* 合成事件 */ }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, button: e.button, moved: 0, pinched: false });
    if (ptrs.size === 2) { for (const p of ptrs.values()) p.pinched = true; pinch = { d0: spread(), dist0: cam.dist }; }
  });
  on(cv, 'pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY; p.moved = Math.max(p.moved, Math.hypot(p.x - p.x0, p.y - p.y0));
    if (pinch && ptrs.size === 2) { cam.dist = clamp(pinch.dist0 * (pinch.d0 / spread()), CAM.min, CAM.max); return; }
    if (!isTap(p) || p.button === 2) {
      cam.yaw -= dx * 0.006; cam.pitch = clamp(cam.pitch + dy * 0.004, CAM.pitchMin, CAM.pitchMax);
      if (p.button === 2) faceYaw = cameraFacing(cam.yaw);
    }
  });
  const up = (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
    if (e.type === 'pointerup' && isTap(p)) tapAt(e.clientX, e.clientY);
  };
  on(cv, 'pointerup', up); on(cv, 'pointercancel', up);
  on(cv, 'contextmenu', (e) => e.preventDefault());
  on(cv, 'wheel', (e) => { e.preventDefault(); cam.dist = clamp(cam.dist * Math.exp(e.deltaY * 0.0012), CAM.min, CAM.max); }, { passive: false });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function hit(x, y) {
    const r = cv.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2);
    ray.setFromCamera(ndc, camera);
    let best = null, distance = Infinity;
    for (const [id, f] of built ? people.figures : []) { // 还没画出来的点不到
      if (id === S.me || !S.people.has(id)) continue;
      const near = ray.intersectObject(f.group, true).find((h) => h.object.visible);
      if (near && near.distance < distance) { distance = near.distance; best = { kind: 'person', p: S.people.get(id) }; }
    }
    // 场景有蒲团的（竹林精舍禅修场）：人比蒲团优先；instanceId 就是 userData.cushions 的第几个
    if (!best && built?.cushions && opts.tapCushion && live()) { const h = ray.intersectObjects(built.cushions.meshes, false)[0], c = h?.object.userData.cushions?.[h.instanceId]; if (c) best = { kind: 'cushion', c }; }
    return best;
  }
  function tapAt(x, y) {
    if (!live()) return;
    const h = hit(x, y);
    if (h?.kind === 'cushion') { opts.tapCushion(h.c); return; }
    opts.onPick(h);
    if (h) return;
    const { origin: o, direction: d } = ray.ray, fly = opts.flying?.() === true;
    let g = groundPick(o, d, elevation, fly ? 600 : 180);
    if (fly) { // 点到天空、看不到地面的方向：往那个方向飞（飞得到哪里由 app.js 算，记号画在那里的地上）
      const flat = Math.hypot(d.x, d.z);
      if (!g && flat < .05) return;
      g = walkTo?.(g || { dir: { x: d.x / flat, z: d.z / flat } });
    }
    if (!g) return;
    marker.position.set(g.x, elevation(g.x, g.z) + .11, g.z);
    markerT = performance.now();
    if (!fly) walkTo?.(g);
  }

  function update(tms) {
    const p = S.people.get(S.me);
    if (p) {
      const c = flownAt(p, Date.now()), floor = elevation(c.x, c.z), up = c.h === undefined ? 0 : Math.max(0, c.h - floor); flying = up > .3; soar = Math.min(1, up / 40); alt = up; feet = floor + up;
      const ex = p.dx - c.x, ez = p.dz - c.z, moving = Math.hypot(ex, ez) > .02;
      if (!placed) { placed = true; cam.yaw = arrivalYaw(c, WORLD); faceYaw = cameraFacing(cam.yaw); focus.set(c.x, floor + lift() + up, c.z); }
      if (moving) faceYaw = facing(ex, ez);
      else if (p.sitting) faceYaw = built?.seatYaw?.(c) ?? faceYaw; // 坐在蒲团上：面向蒲团朝的那边
      if (following && moving) { const d = faceYaw - Math.PI - cam.yaw; cam.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * .14; }
      const speed = Math.hypot(focus.x - c.x, focus.z - c.z) > 9 ? 1 : .28;
      focus.x += (c.x - focus.x) * speed;
      focus.z += (c.z - focus.z) * speed;
      focus.y += (lift() + floor + up - (p.sitting ? TOP.stand - TOP.sit : 0) - focus.y) * speed;
    }
    if (built?.npcs) built.npcs.visible = live() && opts.showNPC?.() !== false; // 看不到大家时，寺里、天上的人物也不画
    marker.material.opacity = .83 * Math.max(0, 1 - (tms - markerT) / 900);
    placeCamera();
    const drop = flying ? bodyDrop(alt, lift()) : 0; focus.y -= drop; built?.update?.(tms, focus, camera); focus.y += drop; // 飞着时挡住的东西对着人的身子挖开
    exits?.update(tms, camera, H);
    if (built?.birds && tms - earAt > 1000) { earAt = tms; opts.birdsNear?.(built.birds, { day: .8, night: 0 }); } // 有鸟叫的林子（场景说 birds：多近 0–1）；用网站本来的合成鸟声
    air.keep(S.people);
    if (shown) people.update(tms, faceYaw, camera, H); // 地方载好才画：光照场景里的灯
  }
  let last = 0, earAt = 0;
  function frame(tms) {
    if (life.signal.aborted) return;
    requestAnimationFrame(frame);
    if (tms - last < 1000 / fps() - 2) return;
    last = tms;
    pace.tick(tms, !!times.all && !document.hidden); update(tms);
    if (!shown || !risen) renderer.render(empty, camera);
    if (!shown) return; if (!risen) { risen = true; come.crossfade?.snap(); } // 从那一片天色化开
    if (staged && !times.all) scene.onBeforeRender(renderer, scene, camera); // 还在一批批来的时候：先挑好这一格要画哪几件，没编译好的才藏得住，不会先闪一格
    come.frame(() => renderer.render(scene, camera));
  }
  function resize() { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }
  on(window, 'resize', resize);
  resize(); placeCamera();
  requestAnimationFrame(frame);

  const v3 = new THREE.Vector3();
  function seat(p) {
    const c = posAt(p, Date.now()); v3.set(c.x, elevation(c.x, c.z) + (p.sitting ? TOP.sit : TOP.stand) + .2, c.z).project(camera);
    if (v3.z > 1) return { x: -999, y: -999, r: 16 };
    return { x: ((v3.x + 1) / 2) * W, y: ((1 - v3.y) / 2) * H, r: 16 };
  }

  return {
    FX, get npcs() { return !!built?.npcs && !built.npcs.userData.empty?.(); /* 一位都没放出来的，路标里就不出现人物开关 */ }, three: true, ready, complete: Promise.all([whole, come.all]), on, renderer, dispose, camYaw: () => cam.yaw, monks: () => [], monkBow() {}, visit() {}, hit, seat, follow(value) { following = value; },
    invalidate() {}, ring() {}, flare() {}, arc() {},
    get width() { return W; },
    debug: {
      times, arrivals: come.state,
      cam, tapAt, visitors: people.debug, get scale() { return pace.scale; }, get heroes() { return built?.heroes; }, get placeholder() { return built?.placeholder === true; }, stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
      people: () => [...people.figures].map(([id, f]) => ({ id, x: f.group.position.x, y: f.group.position.y, z: f.group.position.z, h: air.get(id) })),
      me() { const g = people.figures.get(S.me)?.group; return g ? { x: g.position.x, z: g.position.z, ry: g.rotation.y, visible: shown } : { visible: false }; },
    },
  };
}
