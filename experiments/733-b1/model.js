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
export const views={full:[1.1,1.65,7.35,0,1.94,0,40],near:[0,1.65,3.04,0,1.63,0,53],hole:[0,1.485,1.265,0,1.485,0,66],lod:[0,1.7,12,0,1.94,0,39]},spacing=4.28;
export const build=(T,square=false)=>stupa(T,false,square),buildFar=T=>stupa(T,true,false);
export const buildSquare=T=>build(T,true);
function stupa(T,far,square){
 const {box,lathe,item,finish,tau}=atelier(T),stone=0xaaa69d,pale=0xb9b6ae,dark=0x837f78;
 const ring=(name,profile,n,c)=>lathe(name,[0,0,0],[1,1,1],profile,n,c);
 if(far){
   ring('body',[[1.945,0],[1.945,.22],[1.32,.54],[1.06,.93],[.94,2.01],[.61,2.48],[.33,2.56]],8,stone);
   box([0,2.71,0],[.83,.34,.83],pale);
   ring('tip',[[.36,2.87],[.28,3.17],[.056,4.03],[0,4.03]],8,stone);
   return finish(true)
 }
 ring('base',[[1.945,0],[1.945,.145],[1.86,.18],[1.85,.23],[1.83,.24],[1.85,.252],[1.85,.32],[1.63,.41],[1.37,.47],[1.25,.74],[1.212,.78],[1.205,.85],[1.065,.899],[0,.899]],20,stone);
 ring('crown',[[0,2.459],[.704,2.459],[.66,2.53],[.54,2.564],[.54,2.6]],12,stone);
 box([0,2.685,0],[.827,.182,.827],pale);
 box([0,2.826,0],[.913,.112,.913],stone);
 ring('spire',[[.374,2.88],[.371,2.987],[.297,3.028],[.309,3.142],[.268,3.176],[.072,4.008],[0,4.03]],10,pale);
 const pos=[],color=[];
 function tri(c,...ps){const rgb=new T.Color(c).toArray();for(const p of ps){pos.push(...p);color.push(...rgb)}}
 function quad(c,a,b,d,e){tri(c,a,b,d,a,d,e)}
 function polar(a,y,r){return [Math.sin(a)*r,y,Math.cos(a)*r]}
 const levels=[1.065,1.046,.988,.896,.704];
 for(let i=0;i<4;i++)for(let j=0;j<12;j++){
   const a=j*tau/12;
   const pt=(u,v,inside=0)=>{
     const r=levels[i]*(1-v)+levels[i+1]*v;
     const rr=inside ? .675*(r/1.065):r;
     const y=.899+.39*(i+v);
     const x=rr*Math.sin(Math.PI/12)*(2*u-1),z=rr*Math.cos(Math.PI/12);
     return [Math.cos(a)*x+Math.sin(a)*z,y,Math.cos(a)*z-Math.sin(a)*x]
   };
   const h=.39/(2*levels[i]*Math.sin(Math.PI/12)),d=square?.31:.424,w=d*h;
   const inner=square?[[.5-w,.5-d],[.5+w,.5-d],[.5+w,.5+d],[.5-w,.5+d]]:[[.5,.5-d],[.5+w,.5],[.5,.5+d],[.5-w,.5]];
   const outer=[[0,0],[1,0],[1,1],[0,1]];
   for(let k=0;k<4;k++){
     const b=(k+1)%4;
     for(let f=0;f<2;f++){
       const c=f?dark:[stone,pale,0xafada6,0xa5a39d][(j+i*3)%4];
       const v=[pt(...outer[k],f),pt(...outer[b],f),pt(...inner[b],f),pt(...inner[k],f)];
       quad(c,...(f?v.reverse():v))
     }
     quad(0x98958e,pt(...inner[k]),pt(...inner[b]),pt(...inner[b],1),pt(...inner[k],1))
   }
 }
 for(let j=0;j<20;j++){
   const a=j*tau/20,p=(w,y,r)=>polar(a+w,y,r);
   const low=p(0,.403,1.57),peak=p(0,.773,1.23),mid=p(0,.582,1.566);
   for(const f of [-1,1]){
     const side=p(.147*f,.549,1.355),shoulder=p(.095*f,.665,1.379),toe=p(.089*f,.455,1.488);
     tri(pale,low,mid,toe,toe,mid,side,side,mid,shoulder,shoulder,mid,peak);
     tri(stone,low,toe,p(.09*f,.445,1.442),peak,shoulder,p(.102*f,.666,1.274))
   }
   item('pearl',()=>new T.OctahedronGeometry(),p(0,.814,1.219),[.073,.065,.064],pale)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.computeVertexNormals();
 const root=finish(true),m=root.children[0];
 for(const attr of ['position','color','normal'])m.geometry.setAttribute(attr,new T.Float32BufferAttribute([...m.geometry.attributes[attr].array,...g.attributes[attr].array],3));
 g.dispose();return root
}
