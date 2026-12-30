// 静山寺 · 天上各处共用的步行画面（#694）：镜头、点地走路、选人、访客、落点记号。
// 地方本身（山、殿、天空、灯光）由各自的场景模块做：buildScene({ scene, renderer, lowPower, signal }) → { update(tms, focus), dispose(), npcs? }。
// 对外的方法和 createMountain 一样。位置只画服务器确认过的；看不到大家时不画别人（pilgrims.js）。
import * as THREE from '../vendor/three.module.min.js';
import { faceDetail } from './lens.js';
import { FIGURE_PARTS, loadParts } from './land-parts.js';
import { pilgrims } from './pilgrims.js';
import { createFlights, flyPose, HIGH } from './flight.js';
import { clamp, orbit, facing, cameraFacing, isTap } from './geom.js';
import { WORLD } from '../shared/rules.js';
import { posAt, walkable } from '../shared/room.js';

const CAM = { dist: 6.6, min: 1.2, max: 28, pitch: .155, pitchMin: -.28, pitchMax: 1.35, height: 2.12 };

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

// 刚从尽头的入口进来：背对那个入口，看向里面。附近没有入口（例如重新整理）就照旧看向北
export function arrivalYaw(at, w) {
  const far = (o) => (o.hd > o.hw ? (Math.abs(o.z - at.z) <= o.hd ? Math.abs(o.x - at.x) : 99) : Math.abs(o.x - at.x) <= o.hw ? Math.abs(o.z - at.z) : 99);
  const near = Object.values(w.objects).filter((o) => o.edge && far(o) < 12).sort((a, b) => far(a) - far(b))[0];
  if (near && near.hd > near.hw) return near.x > at.x ? Math.PI / 2 : -Math.PI / 2; // 入口开在东西两边
  return near && near.z < at.z ? Math.PI : 0;
}

// 地方还没载好时的背景：从淡青到天边的米白，和天上各处的天空接近；不用灯光，不会是黑的
function dawn() {
  const n = 64, px = new Uint8Array(n * 4), stops = [[0, [226, 231, 230]], [.42, [240, 235, 222]], [.6, [205, 222, 231]], [1, [134, 176, 214]]]; // 由下往上
  for (let i = 0; i < n; i++) {
    const v = i / (n - 1), k = Math.max(1, stops.findIndex((s) => s[0] >= v)), [a, p] = stops[k - 1], [b, q] = stops[k], t = (v - a) / (b - a);
    px.set([...p.map((c, j) => c + (q[j] - c) * t), 255], i * 4);
  }
  const tex = new THREE.DataTexture(px, 1, n); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return tex;
}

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
  const air = createFlights(); // 飞（#713）：每个人离地多高，只是画面
  const FX = { entered: false, veil: 0, meLabelUntil: 0 };
  let W = 1, H = 1;
  const life = new AbortController();
  const on = (el, type, fn, opt) => el.addEventListener(type, fn, { ...opt, signal: life.signal });
  // 场景模块可以改 renderer 的设定；离开时放回原样，下一张图照旧
  const kept = { auto: renderer.shadowMap.autoUpdate, on: renderer.shadowMap.enabled, type: renderer.shadowMap.type, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure };
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowPower ? 1 : 1.5));
  const scene = new THREE.Scene();
  const waiting = scene.background = dawn();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.075, 330);
  const live = () => S.status === 'live' || S.status === 'demo';
  let built = null, people = null, parts = null;

  // 近的人用细的脸，远的用粗的（和山水寺院同一套，lens.js）
  const faces = faceDetail(lowPower ? 8 : 18);
  let watched = [];
  function lod(tms) {
    if (!people) return;
    const list = [...people.figures.values()];
    if (list.length !== watched.length || watched.some((f, i) => f !== list[i])) {
      watched = list; faces.clear();
      for (const f of list) { f.head.geometry = parts.get('head').geometry; faces.watch(f.head, parts.get('headFar').geometry, .306, .183); }
    }
    faces.update(camera, H, tms);
  }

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
    life.abort(); built?.dispose?.(); release(scene); waiting.dispose();
    parts?.forEach(({ geometry }) => geometry.dispose()); // 只放掉显卡那一份；下一处要画时会再送上去
    Object.assign(renderer.shadowMap, { autoUpdate: kept.auto, enabled: kept.on, type: kept.type });
    renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure;
    renderer.renderLists.dispose();
  }

  async function buildPlace() {
    // 做到一半失败时，把它已经放进来的拿掉，不会和顶替的混在一起
    const before = new Set(scene.children), look = { background: scene.background, fog: scene.fog, environment: scene.environment };
    let b;
    try { b = await (await load()).buildScene({ scene, renderer, lowPower, signal: life.signal }) || {}; }
    catch (e) {
      if (life.signal.aborted) return;
      console.warn('[realm] 场景用简单的地面顶替：', e);
      for (const o of [...scene.children]) if (!before.has(o)) { scene.remove(o); release(o); }
      Object.assign(scene, look);
      b = plainScene(scene, elevation);
    }
    if (life.signal.aborted) { b.dispose?.(); release(scene); return; }
    built = b; crowd.visible = marker.visible = true;
  }
  async function buildPeople() {
    const p = await loadParts(FIGURE_PARTS, { signal: life.signal });
    if (life.signal.aborted) return;
    parts = p; people = pilgrims(crowd, parts, S, opts.selected);
  }

  const crowd = new THREE.Group(); crowd.visible = false; // 访客都在这一组；地方载好、有了灯光和地面才画
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.4, 24), new THREE.MeshBasicMaterial({ color: 0xffd078, transparent: true, opacity: 0 }));
  marker.rotation.x = -Math.PI / 2; marker.visible = false;
  scene.add(crowd, marker);
  let markerT = -1000;
  const ready = Promise.all([buildPlace(), buildPeople()]).then(() => { if (!life.signal.aborted) renderer.shadowMap.needsUpdate = true; });

  // ---------- 视角 ----------
  const cam = { yaw: 0, pitch: CAM.pitch, dist: CAM.dist };
  let faceYaw = cameraFacing(cam.yaw), following = false, placed = false;
  const lift = () => CAM.height + Math.max(0, cam.dist - CAM.dist) * .29;
  let soar = 0; // 自己飞得多高（0 到 1）：镜头跟着拉远、抬高，落地回到原来的；cam 是访客自己转的，不改它
  const focus = new THREE.Vector3(WORLD.spawn.x, CAM.height + elevation(WORLD.spawn.x, WORLD.spawn.z), WORLD.spawn.z);
  function placeCamera() {
    const c = orbit(focus, cam.yaw, Math.min(CAM.pitchMax, cam.pitch + .16 * soar), cam.dist * (1 + .55 * soar) + 2 * soar);
    camera.position.set(c.x, Math.max(c.y, elevation(c.x, c.z) + 1.4), c.z);
    camera.lookAt(focus);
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
    for (const [id, f] of (crowd.visible && people?.figures) || []) { // 还没画出来的点不到
      if (id === S.me || !S.people.has(id)) continue;
      const near = ray.intersectObject(f.group, true).find((h) => h.object.visible);
      if (near && near.distance < distance) { distance = near.distance; best = { kind: 'person', p: S.people.get(id) }; }
    }
    return best;
  }
  function tapAt(x, y) {
    if (!live()) return;
    const h = hit(x, y);
    opts.onPick(h);
    if (h) return;
    const { origin: o, direction: d } = ray.ray, fly = opts.flying?.() === true;
    let g = groundPick(o, d, elevation, fly ? 600 : 180);
    if (fly) { // 点到天空、看不到地面的方向：往那个方向飞（落在哪里由 app.js 算）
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
      const up = air.at(S.me, p, Date.now(), tms); soar = Math.min(1, up / HIGH);
      const c = posAt(p, Date.now()), ex = p.dx - c.x, ez = p.dz - c.z, moving = Math.hypot(ex, ez) > .02;
      if (!placed) { placed = true; cam.yaw = arrivalYaw(c, WORLD); faceYaw = cameraFacing(cam.yaw); focus.set(c.x, elevation(c.x, c.z) + lift() + up, c.z); }
      if (moving) faceYaw = facing(ex, ez);
      if (following && moving) { const d = faceYaw - Math.PI - cam.yaw; cam.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * .14; }
      const speed = Math.hypot(focus.x - c.x, focus.z - c.z) > 9 ? 1 : .28;
      focus.x += (c.x - focus.x) * speed;
      focus.z += (c.z - focus.z) * speed;
      focus.y += (lift() + elevation(c.x, c.z) + up - (p.sitting ? .6 : 0) - focus.y) * speed;
    }
    if (people) {
      // pilgrims.js 照湖山的高度和祇园讲席的方向摆：高度换成这里的，坐着的人不转向那里没有的讲席
      const still = [...people.figures].filter(([id]) => id !== S.me && S.people.get(id)?.sitting && !S.people.get(id).anim).map(([, f]) => [f, f.group.rotation.y]);
      people.update(tms, faceYaw);
      for (const [f, ry] of still) f.group.rotation.y = ry;
      for (const [id, f] of people.figures) { const g = f.group.position, q = S.people.get(id), h = air.at(id, q, Date.now(), tms); g.y = elevation(g.x, g.z) + .005 + h; soarPose(f, h, tms, q.seat); }
      air.keep(people.figures);
    }
    if (built?.npcs) built.npcs.visible = live() && opts.showNPC?.() !== false; // 看不到大家时，寺里、天上的人物也不画
    marker.material.opacity = .83 * Math.max(0, 1 - (tms - markerT) / 900);
    placeCamera();
    built?.update?.(tms, focus);
  }
  // 飞的姿势：身体前倾、腿往后、衣摆轻轻动；脚下的影子和光环留在地上，飞高了变大变淡
  function soarPose(f, h, tms, seed) {
    if (!h && !f.soaring) return;
    f.soaring = h > 0;
    const s = flyPose(h, tms, seed);
    f.upper.rotation.x += s.lean; f.upper.rotation.z = s.sway;
    f.head.rotation.x -= s.lean * .7;
    for (const [i, side] of [-1, 1].entries()) {
      f.legs[i].rotation.x = f.legs[i].rotation.x * (1 - s.k) + (s.lean + .25 * s.k + s.flap);
      f.arms[i].rotation.x = f.arms[i].rotation.x * (1 - s.k) + (.5 * s.k + s.flap);
      f.arms[i].rotation.z = f.arms[i].rotation.z * (1 - s.k) + side * .35 * s.k;
    }
    if (f.foot) {
      f.shade ??= f.foot.material = f.foot.material.clone(); f.shadeFull ??= f.shade.opacity;
      f.foot.position.y = .024 - h; f.foot.scale.setScalar(s.size); f.shade.opacity = f.shadeFull * s.shade;
    }
    if (f.mark) f.mark.position.y = .029 - h;
  }
  let last = 0;
  function frame(tms) {
    if (life.signal.aborted) return;
    requestAnimationFrame(frame);
    if (tms - last < 1000 / fps() - 2) return;
    last = tms;
    update(tms); lod(tms); renderer.render(scene, camera);
  }
  function resize() { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }
  on(window, 'resize', resize);
  resize(); placeCamera();
  requestAnimationFrame(frame);

  const v3 = new THREE.Vector3();
  function seat(p) {
    const c = posAt(p, Date.now()); v3.set(c.x, elevation(c.x, c.z) + air.get(p.id) + (p.sitting ? 1.25 : 1.84), c.z).project(camera);
    if (v3.z > 1) return { x: -999, y: -999, r: 16 };
    return { x: ((v3.x + 1) / 2) * W, y: ((1 - v3.y) / 2) * H, r: 16 };
  }

  return {
    FX, three: true, ready, on, renderer, dispose, camYaw: () => cam.yaw, monks: () => [], monkBow() {}, visit() {}, hit, seat, follow(value) { following = value; },
    invalidate() {}, ring() {}, flare() {}, arc() {},
    get width() { return W; },
    debug: {
      cam, tapAt, get placeholder() { return built?.placeholder === true; }, stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
      people: () => [...(people?.figures || [])].map(([id, f]) => ({ id, x: f.group.position.x, y: f.group.position.y, z: f.group.position.z })),
      me() { const g = people?.figures.get(S.me)?.group; return g ? { x: g.position.x, z: g.position.z, ry: g.rotation.y, visible: crowd.visible } : { visible: false }; },
    },
  };
}
