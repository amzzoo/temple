// 静山寺 · 山水游线。联机位置来自服务器，客户端只负责镜头、表现和拾取。
import { createExitGlow } from './exit-glow.js';
import { arrivals, dawn } from './warm.js';
import { faceDetail } from './lens.js';
import { scripture } from './sutra.js';
import { dailyLife } from './daily.js';
import { STOPS, elevation } from '../shared/land.js';
import { daylight, populate, trailHit } from './landscape.js';
import { FIGURE_PARTS, GROUND_PARTS, FIRST, forgetLand, leading, loadParts, wanted } from './land-parts.js';
import { TOP, eyeFloor, eyeLevel, npcFigures, offerings, pilgrims } from './pilgrims.js';
import { LANDSCAPE, footing } from './ground-shadow.js';
import * as THREE from '../vendor/three.module.min.js';
import { WORLD } from '../shared/rules.js';
import { posAt } from '../shared/room.js';
import { arrivalYaw, clamp, orbit, facing, cameraFacing, isTap } from './geom.js';

export const FIRST_LAND = [...GROUND_PARTS, ...FIGURE_PARTS].map((n) => 'land-' + n); // 快走到时先下载的（app.js）：有这几件就看得到地面
export function createMountain(cv, opts) {
  const { S, fps, lowPower, walkTo } = opts;
  const FX = { entered: false, veil: 0, meLabelUntil: 0 };
  let W = 1, H = 1;

  const CAM = { dist: 6.6, min: 1.2, max: 28, pitch: .155, pitchMin: -.28, pitchMax: 1.35 };
  const renderer = opts.renderer, life=new AbortController();
  const on=(el,type,fn,opt)=>el.addEventListener(type,fn,{...opt,signal:life.signal});
  const oldShadow=renderer.shadowMap.autoUpdate;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowPower ? 1 : 1.5));
  const scene = new THREE.Scene(), empty = new THREE.Scene(), waiting = empty.background = dawn(); // 第一批没好以前只画 empty（warm.js）
  let shown = false, risen = false, see; const sight = new Promise((r) => { see = r; }), times = { start: Math.round(performance.now()) }, stamp = (k) => { times[k] = Math.round(performance.now()); };
  const camera = new THREE.PerspectiveCamera(55, 1, 0.075, 330);
  const viewer = scripture(cv,renderer,on);
  const light = daylight(scene, camera, renderer, lowPower);
  const ritual = offerings(scene,S);
  let exits; // 可以去下一处的地方的光（#734），有了地面才画
  let world, daily, parts; // parts：NPC 的构件
  const people = pilgrims(scene, S, { heightAt: (x, z) => footing(LANDSCAPE, x, z), selected: opts.selected, lowPower, after: sight.then(() => lead), last: sight.then(() => around).then(() => come.all), seatYaw: (c) => (c.x > 34 && c.x < 53 ? facing(41 - c.x, -2 - c.z) : undefined) });
  const faces=faceDetail(lowPower?8:18);
  let lead, around; // 正对着的殿、第一批全部：人物的动作和整份排在它们后面下载
  let seen=[];
  function lod(tms){
    if (!daily)return;
    const list=daily.cast.map(n=>n.f).filter(f=>f.group.visible);
    if (list.length!==seen.length||seen.some((f,i)=>f!==list[i])){
      seen=list;faces.clear();
      for (const f of list) {
        f.head.geometry=parts.get('head').geometry;
        faces.watch(f.head,parts.get('headFar').geometry,.306,.183);
      }
    }
    faces.update(camera,H,tms);
  }
  function release(root){
    const seen=new Set();
    function free(o){if(o && !seen.has(o)){seen.add(o);o.dispose?.();}}
    root.traverse(o=>{
      free(o.geometry); free(o.shadow);
      if (o.isInstancedMesh) free(o);
      for(const m of [o.material].flat().filter(Boolean)){
        for(const v of Object.values(m)) if(v?.isTexture) free(v);
        free(m);
      }
    });
  }
  function dispose(){
    life.abort(); come.dispose(); waiting.dispose(); viewer.dispose(release); exits?.dispose(); people.dispose(); release(scene);parts?.forEach(({geometry})=>geometry.dispose());forgetLand();
    renderer.shadowMap.autoUpdate=oldShadow;
    renderer.renderLists.dispose();
  }

  // ---------- 构件分批载入（#693）----------
  // 第一批：地面、人物、进门附近的。之后每四分之一秒看一次站在哪里、看向哪里，近的先载，最多同时 LANES 个
  const LANES = 6, placed = new Set(), busy = new Set(), failed = new Set();
  const frustum = new THREE.Frustum(), view = new THREE.Matrix4();
  const lacking = (...range) => {
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    return wanted(focus, frustum, ...range).filter((n) => !placed.has(n) && !busy.has(n));
  };
  let lanes = 0, planned = -1e9, moved = true, opened = false, giveUp; // opened：第一批到齐（或到不齐、或选了直达）才载其余的
  // 下载不到就一直再试（1 秒起，最久隔 15 秒）；第三次还不行就告诉访客，补到了收起
  async function fetchPart(name) {
    busy.add(name);
    for (let n = 0; ; n++) {
      try {
        const part = (await loadParts([name], { signal: life.signal })).get(name);
        if (failed.delete(name) && !failed.size) opts.onLoad?.({ done: 1, total: 1, paused: false, failed: 0, pausable: false });
        return part;
      } catch (e) {
        if (life.signal.aborted) throw e;
        if (n === 2) {
          if (!failed.size) { shown = opened = true; giveUp(e); opts.onLoadError?.(e); }
          failed.add(name);
          opts.onLoad?.({ done: 0, total: failed.size, paused: false, failed: failed.size, pausable: false });
        }
        await new Promise((r) => setTimeout(r, Math.min(15000, 1000 * 2 ** n)));
      }
    }
  }
  async function place(name) {
    const part = await fetchPart(name);
    await base; // 先有地面才放建筑
    if (life.signal.aborted) return;
    world.add(name, part);
    busy.delete(name); placed.add(name);
    moved = true; renderer.shadowMap.needsUpdate = true;
  }
  function pump() {
    if (!world || !opened || viewer.active || life.signal.aborted) return;
    for (const name of lacking().slice(0, LANES - lanes)) {
      lanes++;
      place(name).catch((e) => { if (!life.signal.aborted) console.error(e); }).finally(() => { lanes--; pump(); });
    }
  }
  const come = arrivals(renderer, scene, camera, { signal: life.signal, onShow: () => { renderer.shadowMap.needsUpdate = true; } });
  let base;
  async function first() {
    await null; // 建画面时快照里的人还没放进 S.people（app.js）：等这一段跑完，第一批才照自己在的地方（重连时不一定在山门）
    const me = S.people.get(S.me);
    if (me) { cam.yaw = arrivalYaw({ x: me.dx, z: me.dz }, WORLD); faceYaw = cameraFacing(cam.yaw); focus.set(me.dx, eyeLevel(cam.dist) + elevation(me.dx, me.dz), me.dz); placeCamera(); }
    const names = lacking(...FIRST);
    const all = async (list) => new Map(await Promise.all(list.map(async (n) => { const part = await fetchPart(n); busy.delete(n); return [n, part]; })));
    base = Promise.all([all(GROUND_PARTS), all(FIGURE_PARTS)]).then(([ground, figures]) => {
      if (life.signal.aborted) return;
      parts = figures;
      world = populate(scene, ground, light);
      exits = createExitGlow(scene, { ...opts, heightAt: (x, z) => footing(LANDSCAPE, x, z) });
      daily = dailyLife(npcFigures(scene, parts, people), world);
      renderer.shadowMap.needsUpdate = true;
    });
    let came; lead = new Promise((r) => { came = r; }); const near = base.then(async () => { // 正对着的殿先，两旁的廊、树随后；最多让它四秒
      const [front, others] = leading(names, focus, camera.getWorldDirection(new THREE.Vector3())), one = Promise.all(front.map(place)); one.catch(() => {}); came(await Promise.race([one, new Promise((r) => setTimeout(r, 4000))])); await Promise.all([one, ...others.map(place)]);
    }); around = near.catch(() => {}); await Promise.all([base, people.ready]); // 地、水、远山、人先出来，能走；身边的房舍、树跟着淡入
    scene.updateMatrixWorld(true);
    if (life.signal.aborted) return;
    try { update(performance.now()); lod(performance.now()); stamp('built'); await come.first(); } catch (e) { if (life.signal.aborted) return; console.warn('[mountain] 着色器没有先编译：', e); }
    shown = true; renderer.shadowMap.needsUpdate = true; stamp('ground'); come.open(); see(); await near; opened = true; come.all.then(() => stamp('all'));
  }
  let faceYaw = Math.PI, following = false;

  // 点地面时的落点记号
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.4, 24), new THREE.MeshBasicMaterial({ color: 0xffd078, transparent: true, opacity: 0 }));
  marker.rotation.x = -Math.PI / 2; marker.position.y = 0.05; scene.add(marker);
  let markerT = -1000;

  // ---------- 视角 ----------
  const cam = { yaw: 0, pitch: CAM.pitch, dist: CAM.dist };
  const focus = new THREE.Vector3(WORLD.spawn.x, eyeLevel(CAM.dist), WORLD.spawn.z);
  const previousEye=new THREE.Vector3(), previousTarget=new THREE.Vector3();
  function placeCamera() {
    const c = orbit(focus, cam.yaw, cam.pitch, cam.dist);
    camera.position.set(c.x, Math.max(c.y,elevation(c.x,c.z)+eyeFloor(cam.dist)), c.z);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    if (world && (moved || previousEye.distanceToSquared(camera.position)>.00005 ||
                  previousTarget.distanceToSquared(focus)>.00005)) {
      moved=false;
      world.clearView(camera,focus);
      previousEye.copy(camera.position);
      previousTarget.copy(focus);
    }
  }

  // ---------- 操作：左键拖动转视角、点一下走过去；右键拖动转视角并转身；滚轮 / 双指缩放 ----------
  const ptrs = new Map(); let pinch = null;
  const spread = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  on(cv,'pointerdown', (e) => {
    if (!FX.entered || viewer.active) return;
    following = false;
    try { cv.setPointerCapture(e.pointerId); } catch { /* 合成事件 */ }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, button: e.button, moved: 0, pinched: false });
    if (ptrs.size === 2) { for (const p of ptrs.values()) p.pinched = true; pinch = { d0: spread(), dist0: cam.dist }; }
  });
  on(cv,'pointermove', (e) => {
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
  on(cv,'pointerup', up); on(cv,'pointercancel', up);
  on(cv,'contextmenu', (e) => e.preventDefault());
  on(cv,'wheel', (e) => { e.preventDefault(); if (viewer.active) return; cam.dist = clamp(cam.dist * Math.exp(e.deltaY * 0.0012), CAM.min, CAM.max); }, { passive: false });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function aim(x,y) {
    const r=cv.getBoundingClientRect();
    ndc.set(((x-r.left)/r.width)*2-1,1-((y-r.top)/r.height)*2);
    ray.setFromCamera(ndc,camera);
  }
  function hit(x,y) {
    if (viewer.active || !world) return null;
    aim(x,y);
    const object=ray.intersectObjects(world.objects.filter(o=>o.visible),false)[0];
    let distance=object?.distance ?? Infinity;
    let result=object ? {kind:object.object.userData.kind} : null;
    for (const [id,f] of people.figures) {
      if (id===S.me) continue;
      const nearest=ray.intersectObject(f.group,true).find(h=>h.object.visible);
      if (nearest && nearest.distance<distance) {
        distance=nearest.distance;
        result={kind:'person',p:S.people.get(id)};
      }
    }
    for (const n of daily.cast) {
      if (!n.f.group.visible) continue;
      const h=ray.intersectObject(n.f.group,true).find(h=>h.object.visible);
      if (h && h.distance<distance) {
        distance=h.distance;
        result={kind:'npc',role:n.role};
      }
    }
    return result;
  }
  function tapAt(x,y) {
    if (!world || (S.status!=='live' && S.status!=='demo')) return;
    const h=hit(x,y);
    opts.onPick(h);
    if (h) return;
    const g=trailHit(ray.ray.origin,ray.ray.direction);
    if (!g) return;
    marker.position.set(g.x,elevation(g.x,g.z)+.11,g.z);
    markerT=performance.now();
    walkTo?.(g);
  }
  function visit(key) {
    following = false;
    const stop=STOPS.find(s=>s.key===key);
    if (!stop) return;
    // Keep the summit tower in frame on a portrait display.
    const yaw=key==='summit' ? stop.yaw*Math.min(1,W/H) : stop.yaw;
    Object.assign(cam,{yaw,pitch:stop.dist ? .065 : CAM.pitch,dist:stop.dist || CAM.dist});
    faceYaw=cameraFacing(cam.yaw);
    focus.set(stop.x,eyeLevel(cam.dist)+elevation(stop.x,stop.z),stop.z);
    markerT=-1000;
    placeCamera(); shown = opened = true; pump(); // 直达：先载这一站
  }
  function update(tms) {
    const p=S.people.get(S.me);
    if (p) {
      const c=posAt(p,Date.now()), ex=p.dx-c.x, ez=p.dz-c.z;
      if (Math.hypot(ex,ez)>.02) faceYaw=facing(ex,ez);
      if (following && Math.hypot(ex,ez)>.02) {
        const d=faceYaw-Math.PI-cam.yaw;
        cam.yaw+=Math.atan2(Math.sin(d),Math.cos(d))*.14;
        const slope=(elevation(p.dx,p.dz)-elevation(c.x,c.z))/Math.hypot(ex,ez);
        cam.pitch+=(.22-Math.atan(slope)*.71-cam.pitch)*.16;
      }
      const speed=Math.hypot(focus.x-c.x,focus.z-c.z)>9 ? 1 : .28;
      focus.x+=(c.x-focus.x)*speed;
      focus.z+=(c.z-focus.z)*speed;
      focus.y+=(eyeLevel(cam.dist)+elevation(c.x,c.z)-(p.sitting?TOP.stand-TOP.sit:0)-focus.y)*speed;
    }
    daily?.update(tms,opts.hour(),focus,opts.showNPC());
    ritual.update(tms);
    marker.material.opacity=.83*Math.max(0,1-(tms-markerT)/900);
    placeCamera();
    light.tick(focus,opts.hour(),tms);
    if (world) people.update(tms,faceYaw,camera,H);
    exits?.update(tms,camera,H);
    if (tms-planned>250) { planned=tms; pump(); }
  }
  let last = 0;
  function frame(tms) {
    if(life.signal.aborted)return;
    requestAnimationFrame(frame);
    if (tms - last < 1000 / fps() - 2) return;
    last = tms;
    if (viewer.active) { exits?.hide(); return viewer.frame(tms); }
    update(tms);lod(tms); if (!shown || !risen) renderer.render(empty, camera);
    if (!shown) return; if (!risen) { risen = true; come.crossfade?.snap(); } // 从那一片天色化开
    come.frame(() => renderer.render(scene, camera));
  }
  function resize() { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }
  on(window,'resize', resize);
  resize(); placeCamera();
  requestAnimationFrame(frame);
  // 画面好了；一直下载不到时先报一次失败（app.js 提示访客），背后照样再试
  const ready = new Promise((resolve, reject) => { giveUp = reject; sight.then(resolve); first().then(resolve, (e) => (life.signal.aborted ? resolve() : reject(e))); });

  // 人物在画面上的位置（选人的小框用）；在镜头后面就放到画面外
  const v3 = new THREE.Vector3();
  function seat(p) {
    const c = posAt(p, Date.now()); v3.set(c.x, elevation(c.x,c.z)+(p.sitting?TOP.sit:TOP.stand)+.2, c.z).project(camera);
    if (v3.z > 1) return { x: -999, y: -999, r: 16 };
    return { x: ((v3.x + 1) / 2) * W, y: ((1 - v3.y) / 2) * H, r: 16 };
  }

  return {
    FX, viewer, npcs:true, three:true, ready, on, renderer, dispose, camYaw:()=>cam.yaw, monks:()=>[], monkBow(){}, visit, hit, seat, follow(value) { following=value; },
    invalidate() {}, ring: ritual.ring, flare() {}, arc() {},
    get width() { return W; },
    debug: { times, arrivals: come.state, cam, tapAt, visitors: people.debug, stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }), loading: () => busy.size + (opened ? lacking().length : 1), me() {
      const me=people.figures.get(S.me)?.group;
      return me ? {x:me.position.x,z:me.position.z,ry:me.rotation.y,visible:true} : {visible:false};
    } },
  };
}
