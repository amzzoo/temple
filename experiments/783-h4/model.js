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
export const spacing=3.13,views={full:[1.36,1.21,3.57,0,.64,0,32],near:[.95,1.05,2.07,1.14,.76,0,28],lod:[0,1,6.8,0,.66,0,44]};
export const buildHero=(T,kind='gold')=>panel(T,2,kind),build=(T,kind='gold')=>panel(T,1,kind),buildFar=(T,kind='gold')=>panel(T,0,kind);
function panel(T,l,kind){
 const {box,bead,lathe,tau,item,finish}=atelier(T);
 const [main,bright,dark]=({gold:[0xe2a137,0xffda76,0x985018],glass:[0x198696,0x97e3e4,0x114b71],agate:[0xa9372c,0xffae79,0x641b2d]})[kind];
 const n=[5,6,12][l];
 for(let j=0;j<3;j++){
   const y=.246+j*.296;
   box([0,y,0],[2.238,.133,.109],main);
   if(l===2){
     for(const f of [-1,1])box([0,y+f*.046,.055],[2.203,.012,.011],bright);
     for(let i=-8;i<=8;i++){
       box([i*.118,y,.061],[.045,.045,.013],dark,[0,0,.785]);
       box([i*.118,y,.07],[.027,.027,.012],bright,[0,0,.785])
     }
   }
 }
 for(const f of [-1,1]){
   const x=1.2*f;
   box([x,.515,0],[.22,1.03,.22],main);
   for(let j=0;j<2;j++)box([x,.066+j*.933,0],[.282,.132,.282],bright);
   lathe('lotus',[x,1.065,0],[1,1,1],[[.09,0],[.11,.064],[.083,.154],[0,.235]],n,main);
   if(l===2)for(let j=0;j<n;j++){
     const a=tau*j/n;
     item('petal',()=>new T.SphereGeometry(1,5,3),[x+.078*Math.sin(a),1.155,.078*Math.cos(a)],[.035,.086,.031],bright,[-.32,a,0])
   }
   for(const side of [-1,1]){
     const r=[Math.PI/2*side,0,0];
     lathe('disk',[x,.685,side*.108],[1,1,1],[[.149,0],[.149,.014],[0,.014]],n,dark,r);
     if(l)for(let j=0;j<n;j++){
       const a=tau*j/n;
       const p=(d,z)=>[x+d*Math.sin(a),.685+d*Math.cos(a),side*z];
       if(l===2){
         item('petal',()=>new T.SphereGeometry(1,5,3),p(.078,.124),[.025,.056,.015],bright,[0,0,-a]);
         bead(p(.138,.125),.009,main)
       }else box(p(.071,.129),[.041,.104,.016],bright,[0,0,-a])
     }
     if(l===2)item('hub',()=>new T.SphereGeometry(1,8,4),[x,.685,side*.13],[.035,.035,.017],main)
   }
 }
 const root=finish();
 const [metalness,roughness]={gold:[.52,.29],glass:[.12,.135],agate:[.04,.33]}[kind];
 for(const m of root.children){
   m.material.metalness=metalness;
   m.material.roughness=roughness;
 }
 return root
}
