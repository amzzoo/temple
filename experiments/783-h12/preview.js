import * as T from '/public/vendor/three.module.min.js';
import * as F from '/public/scene3d/tushita-forms.js';
import {tier} from './model.js';
export function preview(scene){
 const row=F.tierRows()[0], group=new T.Group();
 const objects=['hero','medium','far','original'].map(level=>{
   const g=level==='original'?F.tier(null,16,true):tier(F,null,level);
   const count=g.attributes.position.count;
   for(const attr of Object.values(g.attributes)){
     if(attr.count!==count||!attr.array.every(Number.isFinite))throw Error('bad attributes')
   }
   let radius=0;
   const p=g.attributes.position;
   for(let i=0;i<count;i++)radius=Math.max(radius,Math.hypot(p.getX(i),p.getZ(i)));
   g.computeBoundingBox();
   if(radius>1.03501||g.boundingBox.max.y>1.00001||g.boundingBox.min.y<0||count/3>60000)throw Error('tier envelope');
   console.log(level,count/3,radius,row.r,row.h);
   const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.39,metalness:.25}));
   m.scale.set(row.r,row.h,row.r);
   m.rotation.y=Math.PI/16;group.add(m);return m
 });
 scene.add(group);
 scene.background=new T.Color(0xb9cce7);
 const sun=new T.DirectionalLight(0xffefc6,2.25);
 sun.position.set(-45,58,41);scene.add(sun,new T.HemisphereLight(0xfffaff,0xc3c5ef,1.7));
 return {
 views:{full:[17,29,83,0,1,0,42],near:[2.9,1.05,41.12,0,1.21,34.9,35],rail:[3.82,1.02,48.3,3.15,1.04,42.65,27],under:[2,-4,49,0,1.43,39,54],medium:[2.9,1.05,41.12,0,1.21,34.9,35],original:[2.9,1.05,41.12,0,1.21,34.9,35]},
 show(k){objects.forEach((q,i)=>q.visible=i===(k==='medium'?1:k==='original'?3:0))}
 }
}
