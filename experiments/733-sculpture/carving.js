// 坐标单位为米。截面点为 [高度, 横半径, 前后半径, 前移, 侧移]。
export const stone=0xd3ac81, lightStone=0xe5c49a, ochre=0xba8960, shade=0x875c40;
export function carving(T){
 const parts=[];
 function mesh(p,idx,color,crease=0){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));
   g.setIndex(idx);g.computeVertexNormals();
   if(crease){
     const flat=g.toNonIndexed(),smooth=flat.attributes.normal.clone();
     flat.computeVertexNormals();
     const normal=flat.attributes.normal,u=new T.Vector3(),v=new T.Vector3();
     for(let i=0;i<normal.count;i++){
       u.fromBufferAttribute(smooth,i).lerp(v.fromBufferAttribute(normal,i),crease).normalize();
       normal.setXYZ(i,u.x,u.y,u.z)
     }
     g.dispose();parts.push([flat,color]);return
   }
   parts.push([g,color])
 }
 function rings(rows,n=8,c=stone){
   const p=[],idx=[];
   for(const [y,w,d=w,z=0,x=0] of rows){
     const start=p.length/3;
     for(let j=0;j<n;j++){
       const a=(j+.5)*Math.PI*2/n;
       p.push(x+w*Math.sin(a),y,z+d*Math.cos(a));
       if(start){
         const i=start+j,k=start+(j+1)%n;
         if(rows[start/n-1][1])idx.push(i-n,k-n,i);
         if(w)idx.push(i,k-n,k)
       }
     }
   }
   mesh(p,idx,c)
 }
 function oval(x,y,z,w,h,d,c=stone,n=6,v=3){
   parts.push([new T.SphereGeometry(1,n,v).scale(w,h,d).translate(x,y,z),c])
 }
 function box(x,y,z,w,h,d,c=stone){parts.push([new T.BoxGeometry(w,h,d).translate(x,y,z),c])}
 function bar(a,b,r,t=r,c=stone,n=5){
   const dir=new T.Vector3(...b).sub(new T.Vector3(...a));
   const g=new T.CylinderGeometry(t,r,dir.length(),n,1,true);
   g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
   parts.push([g.translate(...a.map((q,i)=>(q+b[i])/2)),c])
 }
 const root=new T.Group();
 const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.9});
 function flush(name,count){
   const p=[],norm=[],col=[];
   for(const [g,c] of parts){
     const {position:v,normal:n}=g.attributes,rgb=new T.Color(c);
     for(let i=0;i<(g.index?.count??v.count);i++){
       const j=g.index?g.index.getX(i):i;
       const x=v.getX(j),y=v.getY(j),z=v.getZ(j);
       const f=(.95+.05*Math.sin(41*x+27*y+19*z))*(.91+.09*n.getY(j));
       p.push(x,y,z);norm.push(n.getX(j),n.getY(j),n.getZ(j));col.push(rgb.r*f,rgb.g*f,rgb.b*f)
     }
     g.dispose()
   }
   parts.length=0;
   const g=new T.BufferGeometry();
   for(const [k,a] of [['position',p],['normal',norm],['color',col]])g.setAttribute(k,new T.Float32BufferAttribute(a,3));
   const obj=new T.InstancedMesh(g,m,count);
   for(let i=0;i<count;i++)obj.setMatrixAt(i,new T.Matrix4().makeRotationY(i*2*Math.PI/count));
   obj.castShadow=obj.receiveShadow=true;obj.name=name;root.add(obj)
 }
 function capital(far){
   box(0,.046,0,.69,.092,.69);
   box(0,.137,0,1.14,.09,1.14);
   box(0,1.3,0,1.19,.14,1.19);
   if(!far){
     box(0,.101,0,.94,.026,.94,ochre);
     box(0,.185,0,1.17,.028,1.17,lightStone);
     box(0,1.228,0,1.12,.032,1.12,ochre);
     box(0,1.338,0,1.21,.026,1.21,lightStone)
   }
   flush('slabs',1)
 }
 function finish(name,count=4){
   flush(name,count);
   root.userData.dispose=()=>{root.removeFromParent();for(const o of root.children){o.geometry.dispose();o.dispose()}m.dispose()};
   return root
 }
 return {rings,box,oval,bar,mesh,flush,capital,finish}
}
export const views={front:[.85,.93,2.71,0,.68,0,34],side:[1.72,.34,1.94,0,.66,0,39],far:[2.8,1.31,6,0,.67,0,23]};
export function light(T,s,r){
 s.background=new T.Color(0xb5c3c7);
 const sun=new T.DirectionalLight(0xffebd1,2.26);
 sun.position.set(-2.7,4,3.7);s.add(sun,new T.HemisphereLight(0xfff4df,0xe8d2bf,1.47));
 if(r){
   r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
   sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
   Object.assign(sun.shadow.camera,{left:-1.95,right:1.95,top:2,bottom:-1.1,near:.1,far:11});
   sun.shadow.normalBias=.002;sun.shadow.bias=-.00018
 }
}
