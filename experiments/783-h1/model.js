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
export const spacing=34,views={full:[14,9,47,0,15,0,39],near:[0,1.65,3.28,.8,6.6,0,76],flower:[.3,12.7,16.3,.1,11.8,12,37],lod:[0,12,88,0,15,0,39]};
export const buildHero=T=>tree(T,2),build=T=>tree(T,1),buildFar=T=>tree(T,0);
function spray(T){
 if(typeof document==="undefined"&&typeof OffscreenCanvas==="undefined")return null;
 const cv=typeof document==='undefined'?new OffscreenCanvas(512,512):document.createElement('canvas');
 cv.width=cv.height=512;
 const c=cv.getContext('2d');let s=246;
 const rand=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
 function line(x,y,a,b,w,color){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()}
 function oval(x,y,a,b,r,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,r,0,Math.PI*2);c.fill()}
 for(let j=0;j<23;j++){
   let t=j*2.4,d=Math.sqrt((j+1)/23),x=256+177*d*Math.cos(t),y=245+161*d*Math.sin(t);
   line(256,414,x,y,4,'#825336');
   for(let i=0;i<9;i++){
     const a=i*2.4,r=23+rand()*22,u=Math.cos(a),v=Math.sin(a);
     oval(x+r*u,y+r*v,32,12,a,['#46643e','#799149','#a7b450','#627741'][i%4]);
     line(x,y,x+(r+27)*u,y+(r+27)*v,1.8,'#d7c976')
   }
   for(let i=0;i<9;i++){
     const a=i*2.4,b=x+Math.cos(a)*rand()*56,h=y+Math.sin(a)*rand()*53,r=6+rand()*8;
     const color=['#ff7445','#ffd394','#ffab81','#ea5439','#ffc482'][Math.floor(rand()*5)];
     for(let k=0;k<5;k++){
       const w=k*1.256+i;
       oval(b+r*Math.cos(w),h+r*Math.sin(w),r*1.12,r*.77,w,color)
     }
     oval(b,h,r*.54,r*.54,0,'#ffdb65')
   }
 }
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;return tex
}
function tree(T,l){
 const root=new T.Group(),V=(...q)=>new T.Vector3(...q),tau=2*Math.PI;
 const radial=(a,d,y)=>V(Math.sin(a)*d,y,Math.cos(a)*d);
 let seed=98233;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const pos=[],col=[],idx=[],cards=[],blooms=[],buds=[],leaves=[];
 function limb(path,radii,n,phase=0){
   let b=V(0,0,1);
   for(let i=0;i<path.length;i++){
     const axis=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(i-1,0)]).normalize();
     let u=V().crossVectors(axis,b).normalize();b=V().crossVectors(u,axis).normalize();
     const start=pos.length/3;
     for(let j=0;j<n;j++){
       const a=j*tau/n+phase+i*.075,r=radii[i]*(1+.09*Math.sin(5*a-i*.46)+.042*Math.sin(9*a));
       const vertex=path[i].clone().addScaledVector(u,r*Math.cos(a)).addScaledVector(b,r*Math.sin(a));
       vertex.y=Math.max(0,vertex.y);
       pos.push(...vertex.toArray());
       col.push(...new T.Color(0x885032).multiplyScalar(.83+.19*Math.sin(a*5)).toArray());
       if(i){let k=start+j,h=start+(j+1)%n;idx.push(k-n,h-n,k,k,h-n,h)}
     }
   }
 }
 const N=[5,8,16][l];
 limb([V(),V(.06,.85,.03),V(.19,2.4,-.14),V(-.12,4.8,-.23),V(-.4,6.9,0),V(.18,9,.17),V(.46,12,0),V(-.32,16,.12),V(0,21,0),V(0,27,0)],[1.36,1.22,1.04,1.1,1.23,1.04,.85,.71,.43,.09],N*2);
 for(let j=0;j<11;j++){
   const a=j*tau/11;
   limb([radial(a,1.91,.015),radial(a,1.68,.28),radial(a-.17,1.14,1.12),radial(a-.34,.79,2.4+j%4*.41),radial(a-.42,.68,4.65)],[.12,.32,.42,.27,.06],N);
 }
 for(let i=0;i<5;i++){
   const n=[8,8,7,6,4][i],R=[12.6,10.6,9.8,7.45,4.1][i];
   for(let j=0;j<n;j++){
     const a=tau*j/n+i*1.083,y=7.6+i*3.68+rand()*.82;
     const P=(d,h,w=0)=>radial(a+w,d,y+h);
     const elbow=P(R*.35,1.43,-.17),fork=P(R*.68,2.07,.04),end=P(R,4.34);
     limb([P(0,0),P(R*.16,1.01,-.09),elbow,fork,end],[.66-i*.075,.51,.39,.21,.05],N);
     for(let k=0;k<7;k++){
       const t=(k-3)/3,w=t*3.1/R, r=R*(k%2?.76:.985),h=3.8+rand()*.84-(k%2)*.63;
       const p=P(r,h,w),q=P(r*.87,h-1.57,w*.91);
       if(l||k%2===0)limb([k%2?elbow:fork,q,p],[.167,.107,.019],l===2?6:3);
       for(let b=0;b<9;b++){
         const ang=b*2.4+j,pt=p.clone().add(radial(ang,rand()*1.53,rand()*.96-.49));
         if(l===2)limb([q,pt],[.063,.012],4);
         if(b<[4,5,9][l])cards.push([pt,ang,[2.3,2.23,1.83][l],.84+rand()*.47]);
         else rand();
         if(l===2&&b%2===0){
           const f=pt.clone().add(radial(ang,.17,-.081));
           blooms.push([f,ang,.19+(b%4)*.018,[0xff4325,0xffb195,0xffcd62][k%3]]);
           buds.push([pt,ang,.076,0xff7946]);
           leaves.push([pt,ang,.46,0x809936])
         }
       }
     }
   }
 }
 if(l===2)for(let i=0;i<8;i++){
   const a=i*2.4,y=2.1+i*.49;
   limb([radial(a,.66,y-.53),radial(a,1,y-.07),radial(a,1.12,y+.14),radial(a,1.17,y+.21)],[.28,.35,.24,.01],14)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();
 root.add(new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.91})));
 function batch(data,geometry,options={}){
   const mesh=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.87,...options}),data.length);
   data.forEach(([p,a,r,c],i)=>{
     const obj=new T.Object3D();obj.position.copy(p);obj.rotation.set(1.05*Math.sin(3*a)+.61,a,a*.21,'YXZ');obj.scale.setScalar(r);obj.updateMatrix();
     mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,typeof c==='number'&&c<2?new T.Color(c,c*.95,c*.91):new T.Color(c))
   });root.add(mesh)
 }
 batch(cards,new T.PlaneGeometry(),{map:spray(T),alphaTest:.38});
 if(l===2){
   const petals=[];
   for(let j=0;j<5;j++){
     const a=j*tau/5,pt=(w,r,z)=>[r*Math.sin(a+w),r*Math.cos(a+w),z],left=pt(-.5,.69,.16),right=pt(.5,.69,.16);
     petals.push(0,0,0,...left,...right,...left,...pt(-.24,1,.34),...right,...right,...pt(-.24,1,.34),...pt(.24,1,.34))
   }
   function geom(p){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.computeVertexNormals();return geo}
   batch(blooms,geom(petals));batch(buds,new T.OctahedronGeometry());
   batch(leaves,geom([0,0,0,.21,.5,.04,0,1,0,0,0,0,0,1,0,-.21,.5,.04,0,0,.01,0,.9,.01,0,.5,.1]))
 }
 root.children.forEach(m=>{m.castShadow=m.receiveShadow=true});
 root.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(root);
 for(const m of root.children){
   m.scale.set(15.1/Math.max(bounds.max.x,-bounds.min.x),30.2/bounds.max.y,15.1/Math.max(bounds.max.z,-bounds.min.z))
 }
 root.userData.dispose=()=>{root.removeFromParent();for(const m of root.children){m.material.map?.dispose();m.material.dispose();m.geometry.dispose();m.dispose?.()}};
 return root
}
