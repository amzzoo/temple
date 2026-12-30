// 静山寺 · 山水游线。联机位置来自服务器，客户端只负责镜头、表现和拾取。
import { faceDetail } from './lens.js';
import { scripture } from './sutra.js';
import { dailyLife } from './daily.js';
import { STOPS, elevation } from '../shared/land.js';
import { daylight, populate, trailHit, unpack } from './landscape.js';
import { pilgrims, offerings } from './pilgrims.js';
import * as THREE from '../vendor/three.module.min.js';
import { WORLD } from '../shared/rules.js';
import { posAt } from '../shared/room.js';
import { clamp, orbit, facing, cameraFacing, isTap } from './geom.js';

export function createMountain(cv, opts) {
  const { S, fps, lowPower, walkTo } = opts;
  const FX = { entered: false, veil: 0, meLabelUntil: 0 };
  let W = 1, H = 1;

  const CAM = { dist: 6.6, min: 1.2, max: 28, pitch: .155, pitchMin: -.28, pitchMax: 1.35, height: 2.12 };
  const renderer = opts.renderer, life=new AbortController();
  const on=(el,type,fn,opt)=>el.addEventListener(type,fn,{...opt,signal:life.signal});
  const oldShadow=renderer.shadowMap.autoUpdate;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowPower ? 1 : 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.075, 330);
  const viewer = scripture(cv,renderer,on);
  const light = daylight(scene, camera, renderer, lowPower);
  const ritual = offerings(scene,S);
  let world, people, daily, parts;
  const faces=faceDetail(lowPower?8:18);
  let seen=[];
  function lod(tms){
    if (!daily)return;
    const list=[...people.figures.values(),...daily.cast.map(n=>n.f)].filter(f=>f.group.visible);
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
    life.abort(); viewer.dispose(release); release(scene);parts?.forEach(({geometry})=>geometry.dispose());
    renderer.shadowMap.autoUpdate=oldShadow;
    renderer.renderLists.dispose();
  }
  const ready = fetch('/models/jingshan.bin').then(async response => {
    if (!response.ok) throw new Error('Scene HTTP ' + response.status);
    parts = unpack(await response.arrayBuffer());
    if (life.signal.aborted) return;
    world = populate(scene,parts,light);
    people = pilgrims(scene,parts,S,opts.selected);
    daily=dailyLife(people.create,world);
    scene.updateMatrixWorld(true);
    renderer.shadowMap.needsUpdate = true;
  });
  let faceYaw = Math.PI, following = false;

  // 点地面时的落点记号
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.4, 24), new THREE.MeshBasicMaterial({ color: 0xffd078, transparent: true, opacity: 0 }));
  marker.rotation.x = -Math.PI / 2; marker.position.y = 0.05; scene.add(marker);
  let markerT = -1000;

  // ---------- 视角 ----------
  const cam = { yaw: 0, pitch: CAM.pitch, dist: CAM.dist };
  const focus = new THREE.Vector3(WORLD.spawn.x, CAM.height, WORLD.spawn.z);
  const previousEye=new THREE.Vector3(), previousTarget=new THREE.Vector3();
  function placeCamera() {
    const c = orbit(focus, cam.yaw, cam.pitch, cam.dist);
    camera.position.set(c.x, Math.max(c.y,elevation(c.x,c.z)+1.4), c.z);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    if (world && (previousEye.distanceToSquared(camera.position)>.00005 ||
                  previousTarget.distanceToSquared(focus)>.00005)) {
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
    if (viewer.active || !world || !people) return null;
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
    if (!people || (S.status!=='live' && S.status!=='demo')) return;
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
    focus.set(stop.x,CAM.height+Math.max(0,cam.dist-CAM.dist)*.29+elevation(stop.x,stop.z),stop.z);
    markerT=-1000;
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
      focus.y+=(CAM.height+Math.max(0,cam.dist-CAM.dist)*.29+elevation(c.x,c.z)-(p.sitting?.6:0)-focus.y)*speed;
    }
    people?.update(tms,faceYaw);
    daily?.update(tms,opts.hour(),focus,opts.showNPC());
    ritual.update(tms);
    marker.material.opacity=.83*Math.max(0,1-(tms-markerT)/900);
    placeCamera();
    light.tick(focus,opts.hour(),tms);
  }
  let last = 0;
  function frame(tms) {
    if(life.signal.aborted)return;
    requestAnimationFrame(frame);
    if (tms - last < 1000 / fps() - 2) return;
    last = tms;
    if (viewer.active) return viewer.frame(tms);
    update(tms);lod(tms); renderer.render(scene, camera);
  }
  function resize() { W = innerWidth; H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }
  on(window,'resize', resize);
  resize(); placeCamera();
  requestAnimationFrame(frame);

  // 人物在画面上的位置（选人的小框用）；在镜头后面就放到画面外
  const v3 = new THREE.Vector3();
  function seat(p) {
    const c = posAt(p, Date.now()); v3.set(c.x, elevation(c.x,c.z)+(p.sitting?1.25:1.84), c.z).project(camera);
    if (v3.z > 1) return { x: -999, y: -999, r: 16 };
    return { x: ((v3.x + 1) / 2) * W, y: ((1 - v3.y) / 2) * H, r: 16 };
  }

  return {
    FX, viewer, three:true, ready, on, renderer, dispose, camYaw:()=>cam.yaw, monks:()=>[], monkBow(){}, visit, hit, seat, follow(value) { following=value; },
    invalidate() {}, ring: ritual.ring, flare() {}, arc() {},
    get width() { return W; },
    debug: { cam, tapAt, me() {
      const me=people?.figures.get(S.me)?.group;
      return me ? {x:me.position.x,z:me.position.z,ry:me.rotation.y,visible:true} : {visible:false};
    } },
  };
}
