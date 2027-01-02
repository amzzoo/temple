// 静山寺 · 天上各处和山水寺院的访客（#709）：和那烂陀寺同一个小和尚（monk-vat.js、monk-lod.js、monk-variants.js、monk-impostors.js），同样的大小、动作和进度。
// 分两层：
// - createVisitors：只管画。每格 begin(view) → draw(spot)… → end(tms)。
//   spot = { id, own, x, y, z（脚底）, yaw, pitch, roll, clip: [起始帧, 帧数, 第几帧], opacity, tint }；clip 用 monk-vat.js 的 vatClip 或 CLIPS 取。
// - pilgrims：照服务器确认过的 S.people 决定画谁、在哪里、做什么，再交给上面画。看不到大家时不画别人（诚实原则 2）。
//   opts.place(spot, p, tms)：画之前最后改一次（例如飞在空中：改 y、pitch、clip）；spot.ground 是脚下地面的高度，影子和自己的圈留在那里；spot.shade、shadeSize 是影子剩多深、放大几倍。
import * as T from '../vendor/three.module.min.js';
import { WORLD } from '../shared/rules.js';
import { posAt } from '../shared/room.js';
import { facing } from './geom.js';
import { poseAt } from './anim.js';
import { monkStatusStyle } from './people.js';
import { CLIPS, createMonkVat, phaseOf, vatClip, vatOwnsPose } from './monk-vat.js';
import { MONK_FRAMES, createMonkLOD } from './monk-lod.js';
import { MONK2, monkVariantOf, variantClip } from './monk-variants.js';
import { createMonkImpostors } from './monk-impostors.js';
import { createShadows } from './ground-shadow.js';

export const STRIDE = 1.6; // 走一圈动画（两步）脚往后蹬多远（米，从 monk-vat.bin 量的）：照走过的路换帧，脚不滑
export const TOP = { stand: 1.32, sit: .86 }; // 头顶多高

// 两只脚此刻在哪里 [左右, 前后, 离地]（米，从 monk-vat.bin 量的）：走路那一段 24 格走两圈，左脚第 3.7 格伸得最前
export function feetOf(clip, high = 0) {
  const walk = clip[0] === CLIPS.walk[0], a = walk ? (clip[2] / clip[1] * 24 - 3.7) / 12 * Math.PI * 2 : 0;
  return [-1, 1].map((s) => (walk ? [s * .08, .035 - s * .17 * Math.cos(a), high + .02 * Math.max(0, s * Math.sin(a))] : [s * .1, .06, high]));
}

// 身体此刻有多高、重心往前多少（米，从 monk-vat.bin 量的）：[第几格, 高, 往前]。坐、鞠躬、拜下去，影子跟着变矮、往前移
const SHAPES = {
  sit: [[0, .84, -.1]], rise: [[0, .84, -.1], [12, .9, -.07], [18, 1.17, 0], [24, 1.31, 0]],
  bow: [[0, 1.31, 0], [6, 1.27, .1], [13, .85, .2], [20, 1.07, .16], [27, 1.28, .05], [34, 1.31, 0]],
  worshipV34: [[0, 1.31, 0], [9, 1.31, 0], [13, .88, -.08], [17, .84, -.01], [19, .72, .08], [21, .52, .12], [23, .4, .13], [30, .42, .13], [32, .63, .1], [34, .83, .01], [38, .92, -.07], [40, 1.23, -.03], [42, 1.31, 0]],
};
export function shapeOf(clip) {
  const keys = Object.entries(SHAPES).find(([k]) => CLIPS[k][0] === clip[0])?.[1]; if (!keys) return { tall: 1.31, ahead: 0 };
  const i = keys.findIndex((k) => k[0] > clip[2]), b = keys.at(i), a = i > 0 ? keys[i - 1] : b, u = b === a ? 0 : (clip[2] - a[0]) / (b[0] - a[0]);
  return { tall: a[1] + (b[1] - a[1]) * u, ahead: a[2] + (b[2] - a[2]) * u };
}
const KID = 1.31 / 1.76; // 小和尚和 ground-shadow.js 里那个人的身高比

// 镜头看着离地多高的地方：平常照旧（人在画面下方，看得到前面的路），拉近时降到脸
export const eyeLevel = (dist) => (dist > 6.6 ? 2.12 + (dist - 6.6) * .29 : 1 + 1.12 * T.MathUtils.smoothstep(dist, 2.5, 6.6));
// 镜头最低离地多高：拉近时可以和脸一样高
export const eyeFloor = (dist) => T.MathUtils.clamp(dist * .22, .5, 1.4);

// 脚踩的高度：地图的 elevation 在阶道上是一条斜线，画出来的踏步高出半级；取脚边最高的地方，脚不会陷进踏步里
export const feetOn = (elevation) => (x, z) => Math.max(elevation(x, z), elevation(x - .22, z), elevation(x + .22, z), elevation(x, z - .22), elevation(x, z + .22));

// 人身上的光照场景里现在的灯算（白天夜里、海面水下都跟着变）；人物的着色是柔光，背光面只暗一点，不会黑
export function lightOn(lights) {
  let level = 0, sun = null; const tint = [0, 0, 0], add = (light, hex, k) => {
    const c = [hex >> 16 & 255, hex >> 8 & 255, hex & 255].map((v) => v / 255), w = light.intensity * k;
    level += w * (.3 * c[0] + .59 * c[1] + .11 * c[2]); c.forEach((v, i) => { tint[i] += w * v; });
  };
  for (const l of lights) {
    if (l.isHemisphereLight) { add(l, l.color.getHex(), .65); add(l, l.groundColor.getHex(), .35); }
    else { add(l, l.color.getHex(), .35); if (l.intensity > (sun?.intensity ?? 0)) sun = l; }
  }
  if (!level) return { brightness: .8, tint: [1, 1, 1], direction: [0, 1, 0], strength: 0 };
  const most = Math.max(...tint), d = sun ? sun.position.clone().sub(sun.target.position).normalize() : new T.Vector3(0, 1, 0);
  return { brightness: T.MathUtils.clamp(.82 * Math.sqrt(level / 2), .42, .9), tint: tint.map((v) => .7 + .3 * v / most), direction: d.toArray(), strength: sun ? Math.min(.3, .12 * sun.intensity) : 0 };
}

export function createVisitors(root, { lowPower = false, vatOptions, loadAtlas, after, last } = {}) {
  const small = lowPower || !!globalThis.matchMedia?.('(pointer: coarse)').matches; // 图集用哪一张：和那烂陀寺的默认一样，不会多下载一种
  // 低模下载不到就一直再试（1 秒起，最久隔 15 秒）；没到之前不拿别的样子顶替
  function model(variant) {
    let vat = null, timer = 0, tries = 0, dead = false, settle; const settled = new Promise((r) => { settle = r; });
    const start = () => {
      vat = createMonkVat(root, { quick: !vatOptions?.fetchBytes, after, last, ...vatOptions, variant, castShadow: false, onState(s) {
        if (s === 'ready' || s === 'failed') settle();
        if (s === 'failed' && !dead) timer = setTimeout(() => { vat.dispose(); start(); }, Math.min(15000, 1000 * 2 ** tries++));
      } }); vat.configure(true);
    };
    const far = createMonkImpostors(root, loadAtlas, undefined, variant, small ? .5 : 1);
    return { settled, far, need() { if (!vat) start(); }, get vat() { return vat; }, get ready() { return !!vat?.ready; }, dispose() { dead = true; clearTimeout(timer); vat?.dispose(); far.dispose(); } };
  }
  const first = model(), second = model(MONK2), both = [first, second]; first.need();
  // 60 米以内、不超过 60（手机 30）个人都画低模；更远、更多的才用图集（那时才下载）
  const lod = createMonkLOD({ nearLimit: lowPower ? 30 : 60, enterPx: 14, exitPx: 11 });
  const frustum = new T.Frustum(), m = new T.Matrix4(), ball = new T.Sphere(new T.Vector3(), 1.3), at = new T.Vector3(), turn = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'), one = new T.Vector3(1, 1, 1);
  let lights = [], actors = [], view = null, light = null;
  function begin(next) {
    view = next; actors = [];
    if (!lights.length || lights.some((l) => !l.parent)) { let top = root; while (top.parent) top = top.parent; lights = []; top.traverse((o) => { if (o.isHemisphereLight || o.isDirectionalLight) lights.push(o); }); }
    light = lightOn(lights);
    frustum.setFromProjectionMatrix(m.multiplyMatrices(view.camera.projectionMatrix, view.camera.matrixWorldInverse));
  }
  function draw(spot) {
    ball.center.set(spot.x, spot.y + .64, spot.z);
    if (!frustum.intersectsSphere(ball)) return;
    const depth = -at.copy(ball.center).applyMatrix4(view.camera.matrixWorldInverse).z;
    const other = view.two && monkVariantOf(spot.id) === 1; if (other) second.need();
    const variant = !!other && second.ready;
    actors.push({ ...spot, id: String(spot.id), px: TOP.stand * view.height * .5 * view.camera.projectionMatrix.elements[5] / Math.max(.1, depth), variant, clip: variant ? variantClip(spot.clip, MONK_FRAMES.vat.clips) : spot.clip });
  }
  function end(tms) {
    const { near, far } = lod.update(actors, tms);
    for (const [i, k] of both.entries()) {
      const mine = (x) => x.actor.variant === !!i, away = far.filter(mine); if (away.length) k.far.load();
      k.far.draw(away, view.camera.position, light.brightness, light);
      if (!k.vat) continue;
      k.vat.begin(light.brightness, light); let visitorIndex = -1;
      const close = near.filter(mine), drawn = new Set(close.map((x) => x.actor));
      for (const { actor: a, coverage } of k.far.ready ? close : [...close, ...away.filter((x) => !drawn.has(x.actor))]) { // 图集还没到：远的也照低模画
        const index = k.vat.count;
        k.vat.add(m.compose(at.set(a.x, a.y, a.z), turn.setFromEuler(e.set(a.pitch, a.yaw, a.roll)), one), a.clip, a.opacity, k.far.ready ? coverage : 1, a.tint);
        if (a.own && k.vat.count > index) visitorIndex = index;
      }
      k.vat.end(visitorIndex);
    }
  }
  return { begin, draw, end, settled: first.settled, dispose() { for (const k of both) k.dispose(); },
    debug: () => ({ state: first.vat.state, part: first.vat.part, near: both.map((k) => k.vat?.count ?? 0), far: both.map((k) => k.far.count), light }) };
}

// heightAt(x, z)：脚踩的高度；seatYaw(c)：坐在 c 的人面向哪里（没有特别的方向就不回传）
export function pilgrims(root, S, { heightAt, selected, seatYaw = () => undefined, place, lowPower, vatOptions, loadAtlas, after, last }) { // after、last：人物的动作、整份资料各等它好了才下载
  const figures = new Map(), visitors = createVisitors(root, { lowPower, vatOptions, loadAtlas, after, last });
  const circle = new T.RingGeometry(.469, .491, 48), body = new T.CylinderGeometry(.34, .34, 1, 8).translate(0, .5, 0);
  const ring = new T.MeshBasicMaterial({ color: 0xffdc8a, transparent: true, opacity: .81 }), hidden = new T.MeshBasicMaterial({ visible: false });
  const shadows = createShadows(), others = []; root.add(shadows.mesh); // 脚下的影子（#701）：所有人合起来画一次；others：场景里别的人物（npcFigures）
  function create(id, c) {
    const group = new T.Group(), pick = new T.Mesh(body, hidden), mark = new T.Mesh(circle, ring); // pick：点人用，看不见
    mark.rotation.x = -Math.PI / 2; group.add(pick, mark); group.rotation.y = Math.PI; root.add(group);
    return { group, pick, mark, yaw: Math.PI, y: null, t: 0, walked: phaseOf(String(id)), x: c.x, z: c.z, spot: null };
  }
  function drop(id) { root.remove(figures.get(id).group); figures.delete(id); }
  function update(tms, faceYaw, camera, height) {
    const live = S.status === 'live' || S.status === 'demo', now = Date.now();
    for (const id of figures.keys()) if (!live || !S.people.has(id)) drop(id);
    visitors.begin({ camera, height, two: S.avatars === 2 }); shadows.begin(tms);
    if (live) for (const [id, p] of S.people) {
      const c = posAt(p, now), own = id === S.me; if (!figures.has(id)) figures.set(id, create(id, c));
      const f = figures.get(id), ex = p.dx - c.x, ez = p.dz - c.z, moving = Math.hypot(ex, ez) > .02;
      const step = Math.hypot(c.x - f.x, c.z - f.z); if (step < 1.5) f.walked = (f.walked + step / STRIDE) % 1; f.x = c.x; f.z = c.z;
      const a = p.anim, acting = a && tms >= a.t0 && tms < a.t0 + a.dur, to = acting && a.type === 'bow' ? S.people.get(a.to) : null, goal = to ? posAt(to, now) : acting && WORLD.objects[a.near];
      if (moving) f.yaw = facing(ex, ez);
      else if (goal) f.yaw = facing(goal.x - c.x, goal.z - c.z);
      else if (own) f.yaw = faceYaw;
      else if (p.sitting) f.yaw = seatYaw(c) ?? f.yaw;
      const d = f.yaw - f.group.rotation.y, clip = vatClip(p, tms, moving, phaseOf(String(id)));
      if (clip[0] === CLIPS.walk[0]) clip[2] = f.walked * clip[1];
      const pose = vatOwnsPose(a) ? null : poseAt(a, tms), style = monkStatusStyle(p.away, false, p.leaving, tms), floor = heightAt(c.x, c.z);
      f.y = Math.abs(floor - (f.y ?? 1e9)) > .5 ? floor : f.y + (floor - f.y) * (1 - Math.exp(-Math.min(100, Math.max(0, tms - f.t)) / 45)); f.t = tms; const ground = f.y; // 上下踏步：很快地移过去，不跳
      const spot = f.spot = { id, own, x: c.x, y: ground - (pose?.drop ?? 0), z: c.z, ground, yaw: f.group.rotation.y + Math.atan2(Math.sin(d), Math.cos(d)) * .31, pitch: pose?.tilt ?? 0, roll: 0, clip, moving, sitting: !!p.sitting, ...style };
      place?.(spot, p, tms);
      f.group.position.set(spot.x, spot.y, spot.z); f.group.rotation.y = spot.yaw;
      f.pick.visible = !p.leaving; f.pick.scale.y = spot.sitting ? TOP.sit : TOP.stand;
      f.mark.position.y = spot.ground - spot.y + .024;
      f.mark.visible = own || selected()?.id === id;
      const high = Math.max(0, spot.y - spot.ground), { tall, ahead } = shapeOf(spot.clip); // 飞在空中（#713）：影子留在地上，飞得越高越淡、越大
      shadows.add(spot.x + Math.sin(spot.yaw) * ahead, spot.z + Math.cos(spot.yaw) * ahead, spot.yaw, { feet: feetOf(spot.clip, high).map(([a, b, up]) => [a, b - ahead, up]), sit: (1.76 - tall / KID) / .78, fade: (spot.opacity ?? 1) * (spot.shade ?? 1), size: KID * (spot.shadeSize ?? 1), level: spot.ground });
      visitors.draw(spot);
    }
    for (const add of others) add(shadows);
    shadows.end(); visitors.end(tms);
  }
  return { update, shade: (add) => others.push(add), figures, ready: visitors.settled, debug: visitors.debug, dispose() { visitors.dispose(); shadows.dispose(); others.length = 0; for (const id of [...figures.keys()]) drop(id); for (const x of [circle, body, ring, hidden]) x.dispose(); } };
}

// 山水寺院里程序拼的人物（daily.js 的 NPC）：成年人的样子，不是访客
const robes = [0xaf4a24,0xbd782e,0x637475,0x782f35,0x87563a,0x50615d,0x836450,0xaf863f];
export function npcFigures(scene, parts, people) {
  const shapes = new Map();
  const mat = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:false});
  // 脚在哪里、离地多高，从腿摆出来的样子算；影子和访客的合在一起画（#701）
  function cast(shadows, f) {
    if (!f.group.visible) return;
    const sit=+f.seated.visible, feet=f.legs.map(leg=>{
      const a=leg.rotation.x, c=Math.cos(a), s=Math.sin(a), L=.83*leg.scale.y, end=a<0?-.117:.205; // 往前先着地的是脚跟，往后是脚尖
      return [leg.position.x, .045+(end-.045)*Math.min(1,Math.abs(s))-L*s, leg.position.y-L*c-Math.abs(end*s)];
    });
    shadows.add(f.group.position.x,f.group.position.z,f.group.rotation.y,{feet,sit,...(sit ? {y:f.group.position.y-.01} : {})});
  }
  return function create(p) {
    const group = new T.Group();
    const upper = new T.Group();
    group.add(upper);
    const index = p.color%robes.length;
    function mesh(parent,name,x,y,z) {
      if (name==='head') {
        const m=new T.Mesh(parts.get(name).geometry,mat);
        m.position.set(x,y,z);m.receiveShadow=true;parent.add(m);return m;
      }
      const key = index+name;
      if (!shapes.has(key)) {
        const g = parts.get(name).geometry.clone();
        const cloth = new T.Color(robes[index]);
        const trim = cloth.clone().lerp(new T.Color(0xffdc94),.48);
        const {surface,color} = g.attributes;
        for (let j=0;j<surface.count;j++) {
          const tag=surface.getX(j);
          if (tag===2 || tag===3) {
            const c=tag===2 ? cloth : trim;
            color.setXYZ(j,c.r,c.g,c.b);
          }
        }
        shapes.set(key,g);
      }
      const m=new T.Mesh(shapes.get(key),mat);
      m.position.set(x,y,z);
      m.receiveShadow = true;
      parent.add(m);
      return m;
    }
    mesh(upper,p.wrap?'wrap':'robe',0,0,0);
    const head=mesh(upper,'head',0,.58,0);
    const arms=[], legs=[];
    for (const s of [-1,1]) {
      arms.push(mesh(upper,'arm'+s,s*.211,.48,0));
      legs.push(mesh(group,'leg'+s,s*.103,.83,0));
    }
    const seated=mesh(group,'sit',0,.174,0);
    scene.add(group);
    const f={group,upper,head,arms,legs,seated,mark:{}}; // mark：NPC 没有圈，daily.js 会设它
    people?.shade((shadows)=>cast(shadows,f));
    return f;
  };
}

export function offerings(scene,S) {
  const group=new T.Group();
  scene.add(group);
  const stick=new T.CylinderGeometry(.009,.013,.49,5), cup=new T.CylinderGeometry(.067,.036,.066,10);
  const ember=new T.SphereGeometry(.021,6,5);
  const bronze=new T.MeshLambertMaterial({color:0xc08044});
  const flame=new T.MeshBasicMaterial({color:0xffcf71});
  const smoke=new T.MeshBasicMaterial({color:0xf9f2db,transparent:true,opacity:.17,depthWrite:false});
  let signature='', ringStart=-1e5;
  const ripple=new T.Mesh(new T.RingGeometry(.99,1,60),new T.MeshBasicMaterial({color:0xffcb75,transparent:true,opacity:0,side:T.DoubleSide}));
  ripple.rotation.x=-Math.PI/2; ripple.position.set(9,1.38,7); scene.add(ripple);
  const mist=new T.SphereGeometry(.064,5,4);
  function put(geometry,material,x,y,z) {
    const m=new T.Mesh(geometry,material);
    m.position.set(x,y,z);
    group.add(m);
    return m;
  }
  let wisps=[];
  function update(t) {
    const lit=S.status==='live' || S.status==='demo';
    const {incense,lamp}=S.offerings;
    const next=lit ? incense.map(o=>o.id).join(',')+'|'+lamp.map(o=>o.id).join(',') : '';
    if (next!==signature) {
      signature=next; group.clear(); wisps=[];
      if (lit) {
        for (const {slot} of incense) {
          const r=.49*Math.sqrt((slot+1)/50),x=r*Math.cos(slot*2.4),z=3+r*Math.sin(slot*2.4);
          put(stick,bronze,x,1.36,z);
          put(ember,flame,x,1.61,z);
          if (wisps.length<30) for (let i=0;i<5;i++) wisps.push({m:put(mist,smoke,x,1.62,z), x,z,i});
        }
        for (const {slot} of lamp) {
          const x=-5+((slot%15)-7)*.17, y=.585+Math.floor(slot/15)*.32;
          put(cup,bronze,x,y,-4.72);
          put(ember,flame,x,y+.088,-4.72).scale.set(1.29,3,1.29);
        }
      }
    }
    for (const {m,x,z,i} of wisps) {
      const u=(t*.00048+i*.2+x+1)%1;
      m.position.set(x+.19*u+.054*Math.cos(t*.003+u*6),1.62+u*1.28,z+.047*Math.sin(u*5));
      m.scale.set(.24+u,2.3,.32+u);
    }
    const age=Math.min(1,(t-ringStart)/2200);
    ripple.scale.setScalar(1+age*6);
    ripple.material.opacity=.54*(1-age);
  }
  return {update,ring:()=>{ringStart=performance.now();}};
}
