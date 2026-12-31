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
export const spacing=4.2,views={full:[4.3,3.4,11.6,0,3.87,0,41],near:[.82,1.85,3.48,0,1.74,.12,49],lod:[0,3.5,13,0,3.98,0,39]};
export const buildHero=T=>seat(T,2),build=T=>seat(T,1),buildFar=T=>seat(T,0);
function seat(T,l){
 const {box,rod,bead,lathe,tau,finish}=atelier(T);
 const gold=0xde9730,gilt=0xffd574,blue=0x0a546e,glass=0x179eae,red=0xb7253d,white=0xfff3bc;
 const n=[10,22,48][l];
 lathe('column',[0,0,-2.79],[1,1,1],[[1.46,0],[1.46,.31],[1.31,.4],[1.34,.55],[1.04,.86],[.972,1.12],[.972,7.76],[1.02,7.82],[1.02,8]],n,gold);
 for(const y of [1.04,4.56,7.51])lathe('band',[0,y,-2.79],[1,1,1],[[.972,0],[1.03,.033],[1.03,.157],[.972,.19]],n,blue);
 if(l)for(let i=0;i<n;i++){
   const a=tau*i/n;
   const p=(r,y)=>[r*Math.sin(a),y,-2.79+r*Math.cos(a)];
   box(p(.979,3.974),[.031,5.55,.04],gilt,[0,a,0]);
   if(l===2){
     for(let j=0;j<12;j++)bead(p(1.02,4.65+.108*Math.sin(i*.524+j*.2)+j*.077),.044,j%2?glass:gilt);
     for(let j=0;j<4;j++)box(p(.995,6.29+j*.234),[.124,.124,.038],j%2?blue:gilt,[0,a,.785])
   }
 }
 const slab=(y,h,w,c)=>box([0,y+h/2,0],[w,h,w],c);
 for(const a of [[0,.17,3,gold],[.17,.09,2.88,gilt],[.26,.56,2.72,blue],[.82,.117,2.91,gold],[.937,.11,3,gilt],[1.047,.111,2.84,glass]])slab(...a);
 for(let i=0;i<4;i++){
   const a=i*tau/4;
   const p=(x,y,d)=>[x*Math.cos(a)+d*Math.sin(a),y,d*Math.cos(a)-x*Math.sin(a)];
   for(let j=-2;j<=2;j++){
     const x=j*.521;
     box(p(x,.54,1.387),[.466,.456,.064],gold,[0,a,0]);
     box(p(x,.54,1.422),[.414,.398,.04],blue,[0,a,0]);
     box(p(x,.54,1.45),[.245,.245,.037],gilt,[0,a,.785]);
     if(l)bead(p(x,.54,1.458),.041,j%2?red:glass);
     if(l===2)for(let k=0;k<12;k++){
       const b=tau*k/12;
       bead(p(x+.167*Math.sin(b),.54+.167*Math.cos(b),1.477),.019,white)
     }
   }
 }
 for(const f of [-1,1]){
   box([f*1.289,1.42,0],[.155,.54,2.72],gold);
   box([f*1.289,1.724,0],[.231,.104,2.79],glass);
   box([f*1.29,2.105,-1.298],[.183,2.109,.192],gilt);
   bead([f*1.29,3.18,-1.298],.134,red);
   for(const z of [-1.27,1.27])bead([f*1.29,1.81,z],.118,gilt)
 }
 box([0,1.98,-1.31],[2.49,1.69,.14],gold);
 lathe('disk',[0,2.61,-1.213],[1,1,1],[[0,0],[1.376,0],[1.376,.11],[1.284,.141],[0,.141]],n,gilt,[Math.PI/2,0,0]);
 lathe('glaze',[0,2.61,-1.08],[1,1,1],[[1.25,0],[1.25,.031],[0,.031]],n,blue,[Math.PI/2,0,0]);
 for(let i=0;i<n;i++){
   const a=tau*i/n;
   const p=(r,z)=>[Math.sin(a)*r,2.61+Math.cos(a)*r,z];
   box(p(.765,-1.029),[.064,.754,.045],i%2?glass:gold,[0,0,-a]);
   if(l)bead(p(1.191,-1.006),.055,i%2?white:red);
   if(l===2)for(let j=0;j<5;j++)bead(p(.48+.116*j,-.989),.042,j%2?red:gilt)
 }
 bead([0,2.61,-1.003],.349,glass,l===2?14:7);
 return finish()
}
