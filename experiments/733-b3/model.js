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
export const views={full:[1.31,1.37,3.1,0,1.3,0,49],near:[.73,.51,1.8,0,1.41,.15,57],lod:[0,1,5,0,1.32,0,37]},spacing=1.78;
export const build=T=>niche(T,false),buildFar=T=>niche(T,true);
function niche(T,far){
 const {box,lathe,face,finish}=carving(T,far);
 box([0,.863,-.378],[1.5,1.726,.144],grey);
 for(const f of [-1,1])box([.649*f,.804,.07],[.202,1.608,.758],sand);
 box([0,1.739,-.084],[1.5,.265,.732],sand);
 if(far){lathe('cap',[0,1.87,0],[1,1,1],[[.38,0],[.25,.4],[0,.73]],3,sand);return finish(true)}
 box([0,.083,0],[1.5,.166,.9],ivory);
 for(const f of [-1,1])for(let j=0;j<3;j++)box([f*(.523-j*.071),1.4+j*.083,0],[.178+j*.101,.086,.81],j%2?ivory:sand);
 for(const f of [-1,1]){
   for(let j=0;j<5;j++)box([f*.649,.292+j*.243,.39],[.199,.232,.12],j%2?ivory:sand);
   for(const h of [.235,1.335])box([f*.63,h,.23],[.225,.087,.44],grey)
 }
 face(0,1.711,.288,.38,'kala',true);
 lathe('seat',[0,.163,.04],[1,1,1],[[.365,0],[.31,.073],[.38,.131],[0,.131]],10,ivory);
 lathe('tip',[0,1.87,0],[1,1,1],[[.391,0],[.383,.085],[.29,.118],[.25,.326],[.131,.43],[.144,.51],[0,.73]],10,sand);
 for(let j=0;j<11;j++){
   const a=j*Math.PI*2/11;box([.334*Math.sin(a),.236,.04+.334*Math.cos(a)],[.132,.116,.071],sand,[.36,a,.01])
 }
 return finish(true)
}
