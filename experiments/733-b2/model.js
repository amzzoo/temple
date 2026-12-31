export function light(T,s,r){
 s.background=new T.Color(0xc9dde3);s.fog=new T.FogExp2(0xe1d7c6,.006);
 const floor=new T.Mesh(new T.PlaneGeometry(400,400),new T.MeshStandardMaterial({color:0xab9270}));
 floor.rotation.x=-Math.PI/2;floor.position.y=-.025;floor.receiveShadow=true;s.add(floor);
 const sun=new T.DirectionalLight(0xffecd3,2.36);
 sun.position.set(-28,31,36);s.add(sun,new T.HemisphereLight(0xfff7ea,0xe4d7c3,1.54));
 
 if(r){
   r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
   sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
   Object.assign(sun.shadow.camera,{left:-29,right:29,bottom:-22,top:30,near:1,far:108});
   sun.shadow.normalBias=.015;sun.shadow.bias=-.00016
 }
}
function atelier(T){
 const root=new T.Group(),batches=new Map(),v=(...p)=>new T.Vector3(...p),tau=Math.PI*2;
 function item(name,geo,p,scale,c,rot){
   if(!batches.has(name))batches.set(name,[geo(),[]]);
   const a=new T.Object3D();a.position.set(...p);a.scale.set(...scale);
   if(Array.isArray(rot))a.rotation.set(...rot,'YXZ');else if(rot)a.quaternion.copy(rot);
   a.updateMatrix();batches.get(name)[1].push([a.matrix,new T.Color(c)])
 }
 const box=(p,s,c,r)=>item('block',()=>new T.BoxGeometry(),p,s,c,r);
 function rod(p,q,w,c,d=w){
   const a=v(...p),b=v(...q),u=b.clone().sub(a);
   box(a.lerp(b,.5).toArray(),[w,u.length(),d],c,new T.Quaternion().setFromUnitVectors(v(0,1,0),u.normalize()))
 }
 const bead=(p,r,c,n=5)=>item('bead',()=>new T.SphereGeometry(1,n,3),p,[r,r,r],c);
 function lathe(name,p,s,profile,n,c,rot){
   item(name,()=>new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),n),p,s,c,rot)
 }
 function finish(stone=false){
   const positions=[],colors=[],normals=[];
   for(const [key,[g,list]] of batches){
     if(stone){
       const buf=g.index?g.toNonIndexed():g;
       for(const [m,c] of list){
         const obj=buf.clone().applyMatrix4(m);
         positions.push(...obj.attributes.position.array);normals.push(...obj.attributes.normal.array);
         for(let i=0;i<obj.attributes.position.count;i++)colors.push(c.r,c.g,c.b)
       }
       g.dispose();continue
     }
     const mesh=new T.InstancedMesh(g,new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.36,metalness:.31}),list.length);
     list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});root.add(mesh)
   }
   if(stone){
     const geo=new T.BufferGeometry();
     for(const [k,a] of Object.entries({position:positions,color:colors,normal:normals}))geo.setAttribute(k,new T.Float32BufferAttribute(a,3));
     root.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.95})))
   }
   for(const m of root.children)m.castShadow=m.receiveShadow=true;
   root.userData.dispose=()=>{root.removeFromParent();for(const m of root.children){m.geometry.dispose();m.material.dispose();m.dispose?.()}};
   return root
 }
 return {box,rod,bead,lathe,item,finish,tau}
}
const sand=0xaba89f,grey=0x97958f,ivory=0xbbb9b0,shadow=0x706e68;
function carving(T,far){
 const a=atelier(T),{box,rod,lathe,item,tau}=a;
 const lump=(p,s,c,n=7,h=4,r)=>item('oval'+n+'_'+h,()=>new T.SphereGeometry(1,n,h),p,s,c,r);
 function face(x,y,z,s,kind='kala',low=false){
   const head=kind==='kala',n=low?4:7,h=low?2:4;
   const ball=(u,v,d,w,b,r,c=sand)=>lump([x+s*u,y+s*v,z+s*d],[s*w,s*b,s*r],c,n,h);
   const block=(u,v,d,w,b,r,c=sand,t=0)=>box([x+s*u,y+s*v,z+s*d],[s*w,s*b,s*r],c,[0,0,t]);
   ball(0,.14,0,.52,.355,.26);
   if(!head){
     block(0,-.163,.22,.64,.12,.51,shadow);
     block(0,-.312,.29,.68,.14,.58,sand);
     block(0,.022,.29,.71,.145,.56,ivory);
   }
   for(const f of [-1,1]){
     ball(.243*f,.155,.222,.147,.147,.085,grey);
     ball(.243*f,.155,.281,.079,.079,.053,ivory);
     block(.254*f,.316,.19,.443,.107,.154,ivory,f*.34);
     block(.305*f,-.082,.306,.081,.23,.099,ivory,.17*f);
     if(!low)for(let i=0;i<5;i++){
       const t=i*.53;
       ball(f*.53*Math.cos(t),.155+.39*Math.sin(t),.005,.126,.129,.147,i%2?sand:grey)
     }
   }
   if(head){
     ball(0,.063,.29,.162,.132,.137,ivory);
     for(let i=-2;i<=2;i++)block(.08*i,-.073,.224,.074,.119,.091,ivory);
   }else{
     const p=(v,d)=>[x,y+s*v,z+s*d];
     const pts=[[.01,.41],[.12,.61],[.31,.69],[.45,.58],[.39,.45]];
     for(let i=1;i<pts.length;i++)rod(p(...pts[i-1]),p(...pts[i]),.132*s,sand)
   }
 }
 return {...a,lump,face}
}
export const views={full:[2.55,1.54,8.2,0,2.56,0,42],near:[.24,1.1,2.69,0,3.47,0,58],lod:[0,2,13,0,2.47,0,39],rail:[4.1,1.5,4.65,0,1.43,0,40]},spacing=4.7;
export const build=T=>gate(T,false),buildFar=T=>gate(T,true),buildRail=T=>rail(T,false),buildRailFar=T=>rail(T,true);
function gate(T,far){
 const {box,face,finish}=carving(T,far);
 for(const f of [-1,1]){
   const x=f*1.415;
   if(far)box([x,1.3,0],[1.17,2.6,1.15],sand);
   else{
     for(let j=0;j<10;j++)box([x,.13+j*.26,0],[1.164,.257,1.15],j%3?sand:grey);
     for(let j=0;j<3;j++){
       box([x,.093+j*.179,0],[1.17-j*.069,.177,1.49-j*.1],ivory);
       box([x,2.56-j*.09,0],[1.17-j*.069,.086,1.47-j*.09],ivory)
     }
     for(const u of [-1,1])box([x+u*.384,1.448,.607],[.137,1.763,.183],ivory);
     face(x,.93,.71,.86,'makara');
   }
   for(let i=0;i<4;i++)box([f*(1.305-i*.176),2.702+i*.205,0],[1.39+i*.024,.205,1.31],i%2?sand:ivory)
 }
 for(let j=0;j<6;j++)box([0,3.544+j*.25,0],[3.43-j*.483,.25,1.48-.153*j],j%2?grey:sand);
 if(!far){
   for(let j=0;j<5;j++)box([0,3.46+.25*j,0],[3.57-j*.483,.078,1.57-.153*j],ivory);
   face(0,3.386,.893,1.41);
   for(const f of [-1,1])for(let j=0;j<8;j++)box([f*(1.12-.097*j),3.52+j*.122,.784-.042*j],[.17,.194,.215],j%2?ivory:sand,[0,0,.52*f])
 }
 return finish(true)
}
function rail(T,far){
 const {box,face,rod,finish}=carving(T,far);
 for(const f of [-1,1]){
   const x=f*1.3275;
   const n=far?6:12;
   for(let i=0;i<n;i++){
     const y=(i+1)*2.04/n+.57;
     box([x,y/2,1.385-2.77*(i+.5)/n],[1.035,y,2.77/n-.002],i%2?sand:grey)
   }
   box([x,1.782,0],[1.035,.18,Math.hypot(2.77,2.04)],ivory,[Math.atan2(2.04,2.77),0,0]);
   if(!far)face(x,.54,1.385,.76,'makara')
 }
 return finish(true)
}
