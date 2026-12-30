import * as T from '../vendor/three.module.min.js';
import { WORLD } from '../shared/rules.js';
import { elevation } from '../shared/land.js';
import { posAt } from '../shared/room.js';
import { facing } from './geom.js';
import { createShadows } from './ground-shadow.js';

const robes = [0xaf4a24,0xbd782e,0x637475,0x782f35,0x87563a,0x50615d,0x836450,0xaf863f];
export function pilgrims(scene, parts, S, selected) {
  const figures = new Map(), shapes = new Map();
  const mat = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:false});
  const circle = new T.RingGeometry(.469,.491,48);
  const ring = new T.MeshBasicMaterial({color:0xffdc8a,transparent:true,opacity:.81});
  const shadows=createShadows(), extras=[]; // 脚下的影子（#701）：所有人合起来画一次
  scene.add(shadows.mesh);
  // 脚在哪里、离地多高，从腿摆出来的样子算
  function cast(f,sit,at) {
    const feet=f.legs.map(leg=>{
      const a=leg.rotation.x, c=Math.cos(a), s=Math.sin(a), L=.83*leg.scale.y, end=a<0?-.117:.205; // 往前先着地的是脚跟，往后是脚尖
      return [leg.position.x, .045+(end-.045)*Math.min(1,Math.abs(s))-L*s, leg.position.y-L*c-Math.abs(end*s)];
    });
    shadows.add(f.group.position.x,f.group.position.z,f.group.rotation.y,{feet,sit,...at});
  }
  function create(p) {
    const group = new T.Group();
    const upper = new T.Group();
    group.add(upper);
    const index = p.id===S.me ? 0 : Math.abs(p.color)%robes.length;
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
    const mark = new T.Mesh(circle,ring);
    mark.rotation.x = -Math.PI/2;
    mark.position.y = .029;
    group.add(mark);
    scene.add(group);
    group.rotation.y=Math.PI;
    return {group,upper,head,arms,legs,seated,mark,yaw:Math.PI};
  }
  function update(t,faceYaw) {
    shadows.begin(t);
    pose(t,faceYaw);
    for (const f of extras) if (f.group.visible) cast(f,+f.seated.visible,f.seated.visible ? {y:f.group.position.y-.01} : {}); // 寺里的人物（daily.js）
    shadows.end();
  }
  function pose(t,faceYaw) {
    const live = S.status==='live' || S.status==='demo';
    const now = Date.now();
    for (const [id,f] of figures) {
      const p=S.people.get(id);
      if (!live || !p || p.away || p.leaving) { scene.remove(f.group); figures.delete(id); }
    }
    if (!live) return;
    for (const [id,p] of S.people) {
      if (p.away || p.leaving) continue;
      if (!figures.has(id)) figures.set(id,create(p));
      const f=figures.get(id), c=posAt(p,now);
      const walking=Math.hypot(p.dx-c.x,p.dz-c.z)>.015;
      const anim = p.anim, u=anim ? (t-anim.t0)/anim.dur : 1;
      const action = u>=0 && u<1 ? anim.type : '';
      const target = action==='bow' ? S.people.get(anim.to) : null;
      const goal=target ? posAt(target,now) : WORLD.objects[anim?.near];
      if (walking) f.yaw=facing(p.dx-c.x,p.dz-c.z);
      else if (action && goal) f.yaw=facing(goal.x-c.x,goal.z-c.z);
      else if (id===S.me) f.yaw=faceYaw;
      else if (p.sitting && c.x>34 && c.x<53) f.yaw=facing(41-c.x,-2-c.z);
      const d=f.yaw-f.group.rotation.y;
      f.group.rotation.y+=Math.atan2(Math.sin(d),Math.cos(d))*.31;
      const level=f.group.position.y-.005; // 场景摆过的高度
      const climb=c.x < -14 && c.x > -34 || c.x < -54 && c.x > -70;
      f.group.position.set(c.x,elevation(c.x,c.z)+(climb?.09:.005),c.z);
      const stride=walking ? Math.sin(t*.011+p.seat) : 0;
      const bow=action==='bow' ? Math.sin(u*Math.PI)**2 : 0;
      const worship=action==='worship' ? Math.sin(u*Math.PI*3)**2 : 0;
      const hands=action ? Math.min(1,u*6,(1-u)*6) : 0;
      const sit=p.sitting ? 1 : worship;
      f.upper.position.y=.83-.55*sit+.028*Math.abs(stride);
      f.upper.rotation.x=.83*bow+1.21*worship;
      f.head.rotation.x=.06+.18*hands+.023*Math.sin(t*.002+p.seat);
      f.seated.visible=sit>.44;
      f.mark.visible=id===S.me || selected()?.id===id;
      for (const [i,s] of [-1,1].entries()) {
        const leg=f.legs[i], arm=f.arms[i];
        leg.rotation.x=s*stride*.46;
        leg.scale.y=1-sit*.68;
        leg.position.y=.83*leg.scale.y;
        leg.visible=!f.seated.visible;
        arm.rotation.x=-s*stride*.37-1.05*hands-.48*sit;
        arm.rotation.z=s*(.091-.409*hands-.24*sit);
        if (action==='muyu' && i===1) arm.rotation.x+=.23*Math.sin(u*32);
      }
      cast(f,p.sitting?1:sit,{level});
    }
  }
  return { update, figures, create(p) { const f=create(p); extras.push(f); return f; } };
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
