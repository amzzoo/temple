// 共用实例批次、屋面及展示光。+Z 南。
export const foot=.2965, stone=0xb4aa96,tile=0x4b5055,ridge=0x626568,wall=0xede4cf;
export function grid(spans){
 let x=-spans.reduce((s,v)=>s+v,0)*foot/2;
 return [x,...spans.map(w=>x+=w*foot)]
}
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
export function kit(T,far,red=0x99432e,wood=0x693923){
 const root=new T.Group(),groups=new Map(),up=new T.Vector3(0,1,0);
 function add(key,geo,c,x,y,z,w=1,h=1,d=1,a=0){
   if(!groups.has(key))groups.set(key,{g:geo(),list:[]});
   const q=typeof a==='number'?new T.Quaternion().setFromAxisAngle(up,a):a;
   const matrix=new T.Matrix4().compose(new T.Vector3(x,y,z),q,new T.Vector3(w,h,d));
   groups.get(key).list.push([matrix,new T.Color(c)]);
   return matrix
 }
 const box=(x,y,z,w,h,d,c,a=0)=>add('wood',()=>new T.BoxGeometry(),c,x,y,z,w,h,d,a);
 function line(p,q,w,h,c){
   const dir=new T.Vector3(...q).sub(new T.Vector3(...p));
   box(...p.map((v,i)=>(v+q[i])/2),w,h,dir.length(),c,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),dir.normalize()))
 }
 function post(x,y,z,r,h,c=red,n=far?5:14){
   add('column'+n,()=>new T.LatheGeometry([[1,0],[1,.666],[.865,1]].map(v=>new T.Vector2(...v)),n),c,x,y,z,r,h,r)
 }
 function poly(name,points,c,x=0,y=0,z=0){
   add(name,()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();return g},c,x,y,z)
 }
 function finish(){
   for(const [key,{g,list}] of groups){
     const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.93});
     // 近看在木枋、切石的边缘模拟小半径倒圆，颜色仍用原实例色。
     if(!far&&key==='wood')mat.onBeforeCompile=s=>{
       s.vertexShader='varying vec3 bp;varying vec3 bs;varying mat3 br;\n'+s.vertexShader.replace('#include <begin_vertex>',`
         #include <begin_vertex>
         bp=position;
         mat3 r=mat3(modelViewMatrix)*mat3(instanceMatrix);
         bs=vec3(length(r[0]),length(r[1]),length(r[2]));
         br=mat3(r[0]/bs.x,r[1]/bs.y,r[2]/bs.z);`);
       s.fragmentShader='varying vec3 bp;varying vec3 bs;varying mat3 br;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
         #include <normal_fragment_maps>
         float rad=min(.026,min(bs.x,min(bs.y,bs.z))*.19);
         vec3 soften=max(vec3(0.),rad-(.5-abs(bp))*bs);
         normal=normalize(br*(sign(bp)*soften));`)
     };
     const m=new T.InstancedMesh(g,mat,list.length);m.name=key;
     list.forEach(([x,c],i)=>{m.setMatrixAt(i,x);m.setColorAt(i,c)});
     m.castShadow=m.receiveShadow=true;root.add(m)
   }
   root.userData.dispose=()=>{root.removeFromParent();for(const m of root.children){m.material.dispose();m.geometry.dispose();m.dispose()}};
   return root
 }
 return {box,line,post,add,poly,finish}
}
