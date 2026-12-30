// Shared metric primitives. One instanced draw per shape, with per-instance tint.
export function stone(T){
 const root=new T.Group(),groups=new Map(),v=new T.Vector3(),up=v.clone().set(0,1,0);
 const mat=new T.MeshStandardMaterial({roughness:.88,side:T.DoubleSide});
 mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 rockP;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nrockP=(instanceMatrix*vec4(transformed,1.)).xyz;');
   s.fragmentShader=`varying vec3 rockP;
   float speck(vec3 a){a=fract(a*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
   float dust(vec3 p){
     vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     vec3 a=vec3(1,0,0),b=a.yxz,c=a.yzx;
     return mix(mix(mix(speck(i),speck(i+a),f.x),mix(speck(i+b),speck(i+a+b),f.x),f.y),
       mix(mix(speck(i+c),speck(i+a+c),f.x),mix(speck(i+b+c),speck(i+a+b+c),f.x),f.y),f.z);
   }
   `+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float grain=dust(rockP*38.);
     float wear=dust(rockP*1.6)*.62+dust(rockP*8.)*.38;
     diffuseColor.rgb*=.73+.25*grain+.25*wear;
     diffuseColor.rgb*=mix(vec3(1.),vec3(1.,.64,.55),smoothstep(.57,.83,wear)*.65);
   `)
 };
 function add(id,make,x,y,z,w,h,d,c,rot=0){
   if(!groups.has(id))groups.set(id,{geo:make(),items:[]});
   const q=typeof rot==='number'?new T.Quaternion().setFromAxisAngle(up,rot):rot;
   groups.get(id).items.push([new T.Matrix4().compose(new T.Vector3(x,y,z),q,new T.Vector3(w,h,d)),new T.Color(c)])
 }
 const box=(...args)=>add('block',()=>new T.BoxGeometry(),...args);
 function oval(x,y,z,w,h,d,c,n=8,a=0){add('oval'+n,()=>new T.SphereGeometry(1,n,Math.max(3,n/2)),x,y,z,w,h,d,c,a)}
 function rod(a,b,r,t,c,n=8,closed=false){
   const v=new T.Vector3(...b).sub(new T.Vector3(...a)),l=v.length();
   add('r'+[n,t/r,closed],()=>new T.CylinderGeometry(t/r,1,1,n,1,!closed),
     ...(a.map((x,i)=>(x+b[i])/2)),r,l,r,c,new T.Quaternion().setFromUnitVectors(up,v.normalize()))
 }
 function lathe(x,y,z,pts,c,n=36){add('l'+[n,...pts.flat()],()=>new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),n),x,y,z,1,1,1,c)}
 function finish(){
   for(const [name,{geo,items}] of groups){
     const m=new T.InstancedMesh(geo,mat,items.length);m.name=name;
     items.forEach(([p,c],i)=>{m.setMatrixAt(i,p);m.setColorAt(i,c)});
     m.castShadow=m.receiveShadow=true;root.add(m)
   }
   root.userData.dispose=()=>{root.removeFromParent();root.children.forEach(m=>{m.geometry.dispose();m.dispose()});mat.dispose()};
   return root
 }
 return {add,box,oval,rod,lathe,finish}
}
export function lighting(T,s,r,size){
 s.background=new T.Color(0xc2d9de);s.fog=new T.FogExp2(0xe7d6b8,.19/size);
 const ground=new T.Mesh(new T.PlaneGeometry(500,500),new T.MeshStandardMaterial({color:0xb69b73}));
 ground.rotation.x=-Math.PI/2;ground.position.y=-.018;ground.receiveShadow=true;s.add(ground);
 const l=new T.DirectionalLight(0xffefcf,2.24);l.position.set(-size*1.6,size*2,size*1.3);
 s.add(l,new T.HemisphereLight(0xfff6e9,0xe6cab7,1.33));
 if(r){
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;l.castShadow=true;l.shadow.mapSize.set(2048,2048);
  Object.assign(l.shadow.camera,{left:-size,right:size,bottom:-size,top:size,near:.1,far:size*6});
  l.shadow.normalBias=size*.001;l.shadow.bias=-.00012
 }
}
