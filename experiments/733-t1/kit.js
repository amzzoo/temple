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
 const bounce=new T.PointLight(0xffd9a1,58,14);bounce.position.set(0,4.7,1);s.add(bounce);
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
   groups.get(key).list.push([new T.Matrix4().compose(new T.Vector3(x,y,z),q,new T.Vector3(w,h,d)),new T.Color(c)])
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
 function roof(w,d,y,rise,{gable=false,depth=0,ends=false,density=.34,rows=3,rafters=true}={}){
   // w,d 是挑檐外缘半跨。上下相邻两坡在同一条垂脊相交。
   const k=gable?.68:0,l=w-d+d*k,bend=Math.min(.46,rise*.132);
   const level=(t,u)=>y+rise*t*(.58+.42*t)+bend*(1-t)*u**6;

   const sheet=[],under=[];
   const quad=(p,a,b,c,e)=>{p.push(...a,...b,...c);if(c.some((v,i)=>Math.abs(v-e[i])>1e-5))p.push(...a,...c,...e)};
   for(const f of [-1,1])for(const side of [false,true]){
     const N=far?6:Math.ceil((side?d:w)*2/density);
     const steps=side&&gable?[0,.16,.32]:gable?[0,.16,.32,.65,1]:Array.from({length:rows+1},(_,i)=>i/rows);
     function point(u,t,dy=0){
       const v=d*(1-t),a=Math.max(l,w-d*t);
       return side?[f*a,level(t,1)+dy,u*v]:[u*a,level(t,u)+dy,f*v]
     }
     for(let i=0;i<N;i++){
       const u=2*i/N-1,v=2*(i+1)/N-1;
       for(let j=1;j<steps.length;j++){
         const a=steps[j-1],b=steps[j];
         quad(sheet,point(u,a),point(v,a),point(v,b),point(u,b));
         if(!far){
           const p=point((u+v)/2,a,.028),q=point((u+v)/2,b,.028);
           const dir=new T.Vector3(...q).sub(new T.Vector3(...p));
           add('tile-roll',()=>new T.CylinderGeometry(1,1,1,5,1,true),ridge,...p.map((x,i)=>(x+q[i])/2),.057,dir.length(),.057,new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
         }
       }
       quad(under,point(u,0),point(v,0),point(v,0,-.17),point(u,0,-.17));
       if(!far&&rafters&&i%2===0)line(point(u,0,-.19),point(u,.32,-.24),.105,.131,wood)
     }
     if(!side)for(const u of [-1,1]){
       for(let j=1;j<steps.length;j++)line(point(u,steps[j-1],.075),point(u,steps[j],.075),.176,.164,ridge);
       if(gable){
         const low=point(u,.32);
         for(let j=3;j<steps.length;j++)sheet.push(...[low[0],low[1],0],...point(u,steps[j-1]),...point(u,steps[j]));
       }
     }
   }
   const key='roof'+[w,d,y,depth];
   poly(key,sheet,tile);poly(key+' fascia',under,wood);
   if(Math.abs(l)<.001)return;
   box(0,y+rise+.13,0,l*2+.4,.36,.44,tile);
   if(gable)for(const f of [-1,1]){
     const h=level(.32,1);
     box(l*f,h,0,.22,.27,2*k*d,red);
     box(l*f,(h+y+rise)/2,0,.19,y+rise-h,.2,red)
   }
   if(ends)for(const f of [-1,1]){
     const n=far?2:10;
     for(let i=0;i<n;i++){
       const t=(i+.5)/n;
       box(f*(l+.52*t*t),y+rise+.28+t*1.2,0,.89-.75*t,1.2/n+.025,.52-.22*t,ridge)
     }
   }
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
 return {box,line,post,add,poly,roof,finish}
}
