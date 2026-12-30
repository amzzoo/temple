// Illustrative figures have their own scene graph. They never join Room or send events.
import * as T from '../vendor/three.module.min.js';
import { elevation } from '../shared/land.js';
import { facing } from './geom.js';

const pi=Math.PI;
const rest=[0,24], work=[5,18], dawn=[5,11];
// role, x, z, yaw, robe, hours, relative height
export const routines=[
  ['sweep',-4.5,7.3,1,2,work], ['study',5.1,-5,-2.5,4,work], ['sitZen',-2,-6.7,pi,5,rest],
  ['water',-37.52,2,pi/2,4,work], ['study',-47,-1,.6,2,work], ['sitZen',-42,-1,pi,4,rest],
  ['sweep',-85,-2,1.4,4,work], ['sitZen',-75,-4,-2.3,2,rest],
  ['teach',41.46,-.71,.24,1,[7,19],.76],
  ['listen',38.2,1.7,2.22,0,rest,.08], ['listen',42.12,1.7,-2.87,1,rest,.08],
  ['listen',40.29,3.47,2.89,1,rest,.08], ['listen',44.21,3.47,-2.56,0,rest,.08],
  ['alms',49,4,0,1,dawn], ['alms',49,2,0,0,dawn],
  ['pace',42,-6.1,0,1,work],
  ['circle',88,-19,0,1,rest], ['circle',88,-19,2,0,rest], ['circle',88,-19,4.7,1,rest],
  ['wheel',129.08,2,pi,3,rest], ['kora',134,0,0,3,rest], ['kora',148,0,2,3,rest],
];

export function route(role,x,z,yaw,t) {
  if (role==='circle' || role==='kora') {
    const r=role==='circle' ? 7.59 : 2.93;
    const a=yaw+t*.78/r;
    return {x:x+r*Math.cos(a), z:z+r*Math.sin(a), yaw:-a};
  }
  // West leg of a clockwise circuit. The right hand reaches east to the drums.
  if (role==='wheel') {
    const a=t*.128, dx=Math.cos(a), dz=Math.sin(a);
    return {x:128.65+.44*dx,z:z-5.26*dz,yaw:facing(-.44*dz,-5.26*dx),touch:dx>.46};
  }
  if (role==='alms') {
    const a=t*.162;
    return {x:x+1.24*Math.sin(a),z:z+4.55*Math.cos(a),yaw:facing(1.24*Math.cos(a),-4.55*Math.sin(a))};
  }
  if (role==='pace') {
    // Walk the length, slow down and turn at the ends.
    const a=t*.167;
    return {x:x+5.73*Math.sin(a),z,yaw:Math.atan2(Math.cos(a),.081*Math.sin(a))};
  }
  if (role==='water') z+=1.79*Math.sin(t*.26);
  return {x,z,yaw};
}

function prop(role) {
  const g=new T.Group();
  const add=(geo,color,x,y,z)=>{
    const m=new T.Mesh(geo,new T.MeshLambertMaterial({color,side:T.DoubleSide}));
    m.position.set(x,y,z); g.add(m);
    return m;
  };
  if (role==='sweep') {
    add(new T.CylinderGeometry(.017,.021,1.31,8),0x966639,0,.926,0);
    add(new T.CylinderGeometry(.046,.213,.37,12),0xc3914b,0,.205,0).scale.z=.36;
    add(new T.CylinderGeometry(.074,.089,.064,8),0x6a4426,0,.32,0).scale.z=.52;
  } else if (role==='study') {
    for (const side of [-1,1]) {
      add(new T.BoxGeometry(.185,.023,.25),0x63351c,side*.092,0,0).rotation.z=side*.17;
      add(new T.BoxGeometry(.172,.024,.232),0xf3d9a5,side*.092,.018,0).rotation.z=side*.17;
    }
  } else if (role==='water') {
    add(new T.CylinderGeometry(.155,.112,.32,12),0x88512b,0,0,0);
    for (const y of [-.11,.11]) add(new T.CylinderGeometry(.156,.154,.024,12),0x302621,0,y,0);
    add(new T.CylinderGeometry(.146,.146,.014,12),0x4895a5,0,.165,0);
    const flow=add(new T.CylinderGeometry(.02,.039,.71,7),0x91bcc2,0,.1,.494);
    flow.name='flow';
  } else if (role==='alms') {
    add(new T.SphereGeometry(.165,16,9,0,pi*2,pi*.37,pi*.63),0x392e29,0,.07,0);
    add(new T.CylinderGeometry(.149,.147,.029,16),0x241e1c,0,.135,0);
  }
  return g;
}

const down=new T.Vector3(0,-1,0);
function reach(arm,x,y,z) {
  const v=new T.Vector3(x,y,z).sub(arm.position);
  arm.scale.y=v.length()/.59;
  arm.quaternion.setFromUnitVectors(down,v.normalize());
}

export function dailyLife(create,world) {
  const canvas=document.createElement('canvas');
  canvas.width=144; canvas.height=58;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#1a2729cc'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(0,0,144,58,28); else ctx.rect(0,0,144,58); ctx.fill();
  ctx.fillStyle='#fce4ac'; ctx.font='600 36px sans-serif'; ctx.textAlign='center'; ctx.fillText('NPC',72,42);
  const texture=new T.CanvasTexture(canvas); texture.colorSpace=T.SRGBColorSpace;
  const label=new T.SpriteMaterial({map:texture,depthWrite:false,transparent:true});
  const cast=routines.map(([role,x,z,yaw,color,hours,base=0],i)=>{
    const seated=['sitZen','listen','teach','study'].includes(role);
    const robes=['listen','teach','alms','pace','circle','kora','wheel'].includes(role);
    const f=create({id:'actor'+i,color,wrap:robes});
    f.mark.visible=false;
    f.seated.visible=seated;
    f.legs.forEach(l=>l.visible=!seated);
    const tag=new T.Sprite(label);
    tag.position.y=seated ? 1.42 : 1.99;
    f.group.add(tag);
    const tool=prop(role);
    (role==='sweep'?f.group:f.upper).add(tool);
    return {role,x,z,yaw,hours,f,tag,base,seated,tool};
  });
  function update(ms,hour,focus,show) {
    for (const [i,n] of cast.entries()) {
      const {role,x,z,yaw,hours,f,tag,base,seated,tool}=n;
      const {group,upper,arms,legs,head}=f;
      group.visible=show && hour>=hours[0] && hour<hours[1] && Math.hypot(focus.x-x,focus.z-z)<46;
      if (!group.visible) continue;
      const t=ms*.001+(role==='alms'?0:i*2.56);
      const p=route(role,x,z,yaw,t);
      const distance=Math.hypot(focus.x-p.x,focus.z-p.z);
      const width=Math.min(.94,.36+distance*.028);
      tag.scale.set(width,width*.4,1);
      group.position.set(p.x,elevation(p.x,p.z)+base+.01,p.z);
      group.rotation.y=p.yaw;
      const step=seated || role==='sweep' ? 0 : Math.sin(t*5.7)*(role==='water'?.1:.28);
      const stride=role==='pace'?step*Math.abs(Math.cos(t*.167)):step;
      legs[0].rotation.x=stride; legs[1].rotation.x=-stride;
      upper.position.y=(seated?.294:.83)+.05*Math.abs(stride);
      head.rotation.x=.045+.026*Math.sin(t*1.54);
      for (const [j,s] of [-1,1].entries()) {
        const arm=arms[j];
        if (seated) reach(arm,s*.037,.097+(j?0:.033),.298);
        else { arm.rotation.set(s*stride*.68,0,s*.108); arm.scale.y=1; }
      }
      if (role==='sweep') {
        const arc=Math.sin(t*2.25);
        tool.position.set(arc*.51,.016,.79);
        tool.rotation.set(-.333,0,.43*arc);
        head.rotation.x=.33;
        for (const [j,h] of [.91,1.23].entries()) {
          const v=new T.Vector3(0,h,0).applyQuaternion(tool.quaternion).add(tool.position).sub(upper.position);
          reach(arms[j],v.x,v.y,v.z);
        }
      } else if (role==='study' || role==='water' || role==='alms') {
        const pour=role==='water'?Math.max(0,Math.sin(1.69*t)):0;
        const y=role==='study'?.241:.166;
        tool.position.set(0,y,.416);
        tool.rotation.x=role==='study'?-.56:pour*1.26;
        head.rotation.x=role==='study'?.418:.23;
        for (const [j,s] of [-1,1].entries()) reach(arms[j],s*.135,y,.41);
        if (role==='water') {
          const flow=tool.getObjectByName('flow');
          flow.visible=pour>.72;
          flow.rotation.x=-tool.rotation.x;
          flow.position.set(0,.17-.36*Math.cos(tool.rotation.x),.11+.36*Math.sin(tool.rotation.x));
        }
      } else if (role==='teach') {
        reach(arms[0],-.229,.474+.067*Math.sin(t*1.5),.36);
      } else if (role==='wheel' && p.touch) {
        reach(arms[0],-.635,.49,.14);
        world.turnWheels(p.z,ms);
      } else if (role==='circle' || role==='kora') {
        for (const [j,s] of [-1,1].entries()) reach(arms[j],s*.038,.387,.34);
      }
    }
  }
  return {cast,update};
}
