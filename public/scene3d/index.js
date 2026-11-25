// 静山寺 · 3D 画面（#30）。第 1 个 PR：骨架，取代原来的 2D 画面。
// - 地面、可走范围、障碍都从 rules.WORLD 生成，和服务器检查的是同一份。
// - 自己（先用胶囊体代替）站在服务器确认过的位置（posAt）；点地面用 walk.js 一段一段走过去，服务器确认了才动。
// - 别人、寺院建筑、时辰、动作效果在之后的 PR 里加。
// 给 app.js 的接口：FX、hit、seat、ring、flare、arc、invalidate、width。这个文件夹只依赖 shared/ 和 vendor/。
import * as THREE from '../vendor/three.module.js';
import { WORLD } from '../shared/rules.js';
import { posAt } from '../shared/room.js';
import { CAM, clamp, orbit, facing, cameraFacing, groundHit, isTap, blockList } from './geom.js';

// 浏览器能不能用 WebGL（不能就请访客换浏览器）
export function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

// 不支持 WebGL 时用：同样的接口，什么都不画（app.js 会请访客换浏览器，不进寺）
export function createInert() {
  return { FX: { entered: false, veil: 0, meLabelUntil: 0 }, hit: () => null, palette: () => null, seat: () => ({ x: -999, y: -999, r: 16 }), invalidate() {}, ring() {}, flare() {}, arc() {}, width: 0 };
}

const COL = {
  sky: 0xa9b8c6, outside: 0x4a5640, court: 0x8b8374, stone: 0x6f665b, object: 0x9a7a4c, water: 0x46606c,
  me: 0xb9844a, marker: 0xf3e3b5,
};

export function createScene3D(cv, opts) {
  const { S, fps, lowPower, walkTo } = opts;
  const FX = { entered: false, veil: 0, meLabelUntil: 0 };
  let W = 1, H = 1;

  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !lowPower, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowPower ? 1 : 1.5));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COL.sky);
  scene.fog = new THREE.Fog(COL.sky, 30, 90);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xeef2f6, 0x5b5346, 1.6));
  const sun = new THREE.DirectionalLight(0xfff1dc, 1.4); sun.position.set(-12, 20, 10); scene.add(sun);

  // ---------- 地图：从 WORLD 生成 ----------
  // 多边形 (x, z) → 平放在地上的形状。Shape 在 xy 平面，转 -90° 后 (x, -z) 落到 (x, 0, z)，挤出的厚度朝上
  const shapeOf = (poly) => new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const flat = (poly, y, color) => {
    const g = new THREE.ShapeGeometry(shapeOf(poly)); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color })); m.position.y = y; return m;
  };
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshLambertMaterial({ color: COL.outside }));
  outside.rotation.x = -Math.PI / 2; outside.position.y = -0.02; scene.add(outside);
  scene.add(flat(WORLD.walk, 0, COL.court)); // 可走的庭院
  for (const b of blockList()) {
    if (b.kind === 'water') { scene.add(flat(b.poly, 0.03, COL.water)); continue; }
    const g = new THREE.ExtrudeGeometry(shapeOf(b.poly), { depth: b.h, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
    scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: b.kind === 'object' ? COL.object : COL.stone })));
  }

  // ---------- 自己 ----------
  const me = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.9, 4, 12), new THREE.MeshLambertMaterial({ color: COL.me }));
  body.position.y = 0.77; me.add(body);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.2), new THREE.MeshLambertMaterial({ color: 0x5a3f25 }));
  nose.position.set(0, 1.25, 0.3); me.add(nose); // 看得出面向哪里
  me.visible = false; scene.add(me);
  let faceYaw = Math.PI; // 一开始面向大殿（z 负方向）

  // 点地面时的落点记号
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.4, 24), new THREE.MeshBasicMaterial({ color: COL.marker, transparent: true, opacity: 0 }));
  marker.rotation.x = -Math.PI / 2; marker.position.y = 0.05; scene.add(marker);
  let markerT = 0;

  // ---------- 视角 ----------
  const cam = { yaw: 0, pitch: CAM.pitch, dist: CAM.dist };
  const focus = new THREE.Vector3(WORLD.spawn.x, CAM.height, WORLD.spawn.z);
  function placeCamera() {
    const c = orbit(focus, cam.yaw, cam.pitch, cam.dist);
    camera.position.set(c.x, c.y, c.z); camera.lookAt(focus);
  }

  // ---------- 操作：左键拖动转视角、点一下走过去；右键拖动转视角并转身；滚轮 / 双指缩放 ----------
  const ptrs = new Map(); let pinch = null;
  const spread = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  cv.addEventListener('pointerdown', (e) => {
    if (!FX.entered) return;
    try { cv.setPointerCapture(e.pointerId); } catch { /* 合成事件 */ }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, button: e.button, moved: 0, pinched: false });
    if (ptrs.size === 2) { for (const p of ptrs.values()) p.pinched = true; pinch = { d0: spread(), dist0: cam.dist }; }
  });
  cv.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY; p.moved = Math.max(p.moved, Math.hypot(p.x - p.x0, p.y - p.y0));
    if (pinch && ptrs.size === 2) { cam.dist = clamp(pinch.dist0 * (pinch.d0 / spread()), CAM.min, CAM.max); return; }
    if (!isTap(p) || p.button === 2) { // 拖动
      cam.yaw -= dx * 0.006; cam.pitch = clamp(cam.pitch + dy * 0.004, CAM.pitchMin, CAM.pitchMax);
      if (p.button === 2) faceYaw = cameraFacing(cam.yaw);
    }
  });
  const up = (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
    if (e.type === 'pointerup' && isTap(p)) tapAt(e.clientX, e.clientY);
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = clamp(cam.dist * Math.exp(e.deltaY * 0.0012), CAM.min, CAM.max); }, { passive: false });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  // 点一下：算出地面上的点，交给 walk.js 走过去（走不到由 app.js 提示）
  function tapAt(x, y) {
    if (S.status !== 'live' && S.status !== 'demo') return;
    const r = cv.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = groundHit(ray.ray.origin, ray.ray.direction); if (!h) return;
    const g = { x: Math.round(h.x * 100) / 100, z: Math.round(h.z * 100) / 100 }; // 和协议一样到公分
    marker.position.x = g.x; marker.position.z = g.z; markerT = performance.now();
    walkTo?.(g);
  }

  // ---------- 每一帧 ----------
  function update(tms) {
    const p = S.people.get(S.me);
    if (p) {
      const c = posAt(p, Date.now()), ex = p.dx - c.x, ez = p.dz - c.z;
      if (Math.hypot(ex, ez) > 0.02) faceYaw = facing(ex, ez); // 走路时面向前方
      me.visible = true; me.position.set(c.x, 0, c.z);
      let d = faceYaw - me.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); me.rotation.y += d * 0.25;
      focus.x += (c.x - focus.x) * 0.2; focus.z += (c.z - focus.z) * 0.2;
    } else me.visible = false;
    const age = (tms - markerT) / 900; marker.material.opacity = age < 1 ? 0.8 * (1 - age) : 0;
    placeCamera();
  }
  let last = 0;
  function frame(tms) {
    requestAnimationFrame(frame);
    if (tms - last < 1000 / fps() - 2) return;
    last = tms; update(tms); renderer.render(scene, camera);
  }
  function resize() { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize);
  resize(); placeCamera();
  requestAnimationFrame(frame);

  // 人物在画面上的位置（选人的小框用）；在镜头后面就放到画面外
  const v3 = new THREE.Vector3();
  function seat(p) {
    const c = posAt(p, Date.now()); v3.set(c.x, 1.9, c.z).project(camera);
    if (v3.z > 1) return { x: -999, y: -999, r: 16 };
    return { x: ((v3.x + 1) / 2) * W, y: ((1 - v3.y) / 2) * H, r: 16 };
  }

  return {
    FX, three: true,
    hit: () => null, // 选人、点物件在第 4 个 PR（人物）之后再接上
    palette: () => null,
    seat,
    invalidate() {}, ring() {}, flare() {}, arc() {},
    get width() { return W; },
    debug: { cam, me: () => ({ x: me.position.x, z: me.position.z, ry: me.rotation.y, visible: me.visible }), tapAt },
  };
}
