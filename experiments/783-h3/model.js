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
     if(["ring","shaft","tip","roof"].includes(key)){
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
   if(positions.length){
     const geo=new T.BufferGeometry();
     for(const [k,a] of Object.entries({position:positions,color:colors,normal:normals}))geo.setAttribute(k,new T.Float32BufferAttribute(a,3));
     root.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.36,metalness:.31})))
   }
   for(const m of root.children)m.castShadow=m.receiveShadow=true;
   root.userData.dispose=()=>{root.removeFromParent();for(const m of root.children){m.geometry.dispose();m.material.dispose();m.dispose?.()}};
   return root
 }
 return {box,rod,bead,lathe,item,finish,tau}
}
export const views={full:[14,11,36,0,10.1,0,36],near:[.1,11.95,6.4,2.9,14,3.65,64],lod:[0,10,40,0,10.1,0,35]},spacing=12;
export const buildHero=T=>throne(T,2),build=T=>throne(T,1),buildFar=T=>throne(T,0);
function throne(T,l){
 const {box,rod,bead,lathe,item,finish,tau}=atelier(T);
 const gold=0xe6a844,topaz=0xffda81,aqua=0x148c91,blue=0x163c63,ruby=0xb02944,ivory=0xffeac3,rose=0xe07669;
 const step=(y,h,w,c)=>box([0,y+h/2,0],[w,h,w],c);
 for(const p of [[0,.55,9.8,blue],[.55,.29,9.64,gold],[.84,.84,9.1,aqua],[1.68,.32,9.41,topaz],[2,5.9,8.35,blue],[7.9,.32,9.1,gold],[8.22,1.23,9.4,aqua],[9.45,.35,9.8,gold],[9.8,.5,9.26,ruby],[16.46,.4,10.2,gold],[16.86,.24,10.5,blue]])step(...p);
 box([0,10.46,0],[5.95,.32,5.95],ivory);
 if(l===2){
   box([0,16.43,0],[7.2,.1,7.2],blue);
   for(let i=0;i<24;i++){
     const a=i*tau/24;
     box([1.75*Math.sin(a),16.33,1.75*Math.cos(a)],[.19,.12,2.54],i%2?topaz:aqua,[0,a,0]);
     bead([3.18*Math.sin(a),16.31,3.18*Math.cos(a)],.11,ivory)
   }
   bead([0,16.43,0],.58,gold)
 }
 const petal=()=>{
   const arr=[],n=[2,3,7][l];
   for(let i=0;i<n;i++){
     const p=(j,w)=>{const t=j/n;return [w*(.025+.31*Math.sin(Math.PI*t)),t*t*.8+.15*t+.08*w*w,t*.9+.1]};
     for(let w=-1;w<1;w++)arr.push(...p(i,w),...p(i+1,w),...p(i+1,w+1),...p(i,w),...p(i+1,w+1),...p(i,w+1))
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(arr,3));g.computeVertexNormals();return g
 };
 for(const x of [-3.82,3.82])for(const z of [-3.82,3.82]){
   lathe('shaft',[x,10.3,z],[1,1,1],[[.45,0],[.45,.23],[.27,.61],[.18,1.12],[.18,5.41],[.48,5.93],[.48,6.2]],[6,9,18][l],gold);
   for(let j=0;j<(l?2:1);j++){
     const n=[7,9,15][l];
     for(let i=0;i<n;i++)item('petal',petal,[x,10.43+j*.32,z],[1-j*.26,.84+j*.29,1.08-j*.29],j?ivory:rose,[0,(i+j*.5)*tau/n,0])
   }
   if(l)for(const y of [11.82,15.64])lathe('ring',[x,y,z],[1,1,1],[[.18,0],[.28,.07],[.26,.17],[.18,.21]],10,aqua)
 }
 for(let k=0;k<4;k++){
   const a=k*tau/4;
   function pt(x,y,z){return [x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a)]}
   const panel=(x,y,z,w,h,d,c,r=0)=>box(pt(x,y,z),[w,h,d],c,[0,a,r]);
   const bar=(x,y,b,h,z,w,c)=>rod(pt(x,y,z),pt(b,h,z),w,c);
   for(let j=-1;j<=1;j++){
     const x=j*2.66;
     panel(x,4.95,4.2,2.34,5.65,.19,gold);
     panel(x,4.95,4.31,2.13,5.39,.1,aqua);
     panel(x,4.95,4.39,1.44,1.44,.12,topaz,.785);
     panel(x,4.95,4.48,1.23,1.23,.09,blue,.785);
     if(l){
       const n=l===2?16:6;
       for(let q=0;q<n;q++){
         const u=tau*q/n;
         panel(x+.53*Math.sin(u),4.95+.53*Math.cos(u),4.56,.124,.53,.11,q%2?topaz:gold,-u)
       }
       bead(pt(x,4.95,4.64),.235,ruby);
       for(const f of [-1,1])panel(x,4.95+1.86*f,4.42,.63,.63,.13,topaz,.785)
     }
   }
   for(let j=0;j<3;j++){
     const n=[4,7,16][l];
     const arc=(i,y=0)=>[j*3.4-5.1+3.4*i/n,16.48-(.93+y)*Math.sin(Math.PI*i/n)-y*.43];
     for(let i=0;i<n;i++){
       const [x,h]=arc(i),[b,g]=arc(i+1);
       bar(x,h,b,g,5,.2,ruby);
       {
         const y=(h+g)/2;
         panel((x+b)/2,(y+16.55)/2,4.93+.045*(i%2),3.45/n,16.55-y,.125,i%2?ruby:0x932440)
       }
       bar(x,h-.13,b,g-.13,5.12,.065,topaz);
       if(l===2){
         const [u,v]=arc(i,.54),[s,t]=arc(i+1,.54);
         bar(x,h,s,t,4.95,.024,gold);bar(b,g,u,v,4.95,.024,gold);
         bead(pt(u,v,4.95),.079,ivory);
         bead(pt(x,h,5.18),.079,aqua)
       }
       if(i===Math.floor(n/2)||l===2&&i%4===0){
         const len=i===Math.floor(n/2)?1.49:.86;
         bar(x,h,x,h-len,5,.044,gold);
         lathe('bell',pt(x,h-len-.31,5),[1,1,1],[[.18,0],[.192,.05],[.13,.103],[.11,.28],[.04,.34],[0,.34]],[4,6,10][l],topaz);
         bead(pt(x,h-len-.33,5),.065,ruby)
       }
     }
   }
   for(let i=0;i<8;i++){
     const x=(i-3.5)*1.27;
     rod(pt(x,17.08,5.18),pt(x*.29,18.75,1.51),.15,gold)
     if(l===2)for(let q=0;q<5;q++)bead(pt(x+.225*(q-2),9.58,4.95),.096,q%2?ivory:aqua)
   }
 }
 item('roof',()=>new T.CylinderGeometry(2.14,7.34,1.64,4).rotateY(Math.PI/4),[0,17.91,0],[1,1,1],aqua);
 lathe('tip',[0,18.72,0],[1,1,1],[[1.61,0],[1.4,.23],[.65,.29],[.4,.61],[.53,.91],[0,1.69]],l?14:6,topaz);
 return finish()
}
