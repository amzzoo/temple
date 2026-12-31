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
 return {...a,lump}
}
export const spacing=1.39,views={full:[1.25,.75,2.26,0,.61,0,36],near:[0,.82,1.87,0,.78,0,35],lod:[0,.77,3.65,0,.59,0,39],rail:[.96,.52,1.54,0,.285,0,31]};
export const build=T=>lion(T,false),buildFar=T=>lion(T,true),buildSpout=T=>drain(T,false),buildSpoutFar=T=>drain(T,true),buildRail=buildSpout;
function lion(T,far){
 const {box,lump,item,finish}=carving(T,far);
 box([0,.039,0],[.79,.078,.91],grey);
 const b=(p,s,c=sand)=>lump(p,s,c,far?5:9,far?3:5);
 b([0,.461,-.061],[.306,.416,.338]);
 b([0,.91,.102],[.331,.29,.304]);
 for(const f of [-1,1]){
   lump([f*.231,.274,-.168],[.196,.209,.247],sand,far?4:7,far?2:4);
   if(far)box([f*.169,.332,.224],[.157,.511,.179],sand);
   else{
     lump([f*.169,.39,.224],[.101,.309,.104],sand,8,5);
     lump([f*.169,.567,.184],[.116,.151,.13],sand,7,4);
     lump([f*.123,1.048,.333],[.128,.045,.066],ivory,7,4,[0,0,f*.32])
   }
   if(far)continue;
   b([f*.165,.138,.298],[.123,.093,.146],ivory);
   for(let i=-1;i<=1;i++)lump([f*.165+.057*i,.12,.407],[.032,.048,.047],ivory,5,3);
   b([f*.126,.973,.36],[.108,.091,.064],grey);
   b([f*.126,.968,.398],[.075,.074,.051],ivory);
   lump([f*.124,.966,.442],[.029,.031,.012],shadow,6,3);
   b([f*.078,.827,.397],[.109,.072,.079],ivory);
   b([f*.289,1.04,.088],[.076,.087,.09]);
   for(let i=0;i<6;i++){
     const a=i*.437;
     const x=f*.317*Math.sin(a+.21),y=.86+.251*Math.cos(a+.21);
     lump([x,y,.226],[.077,.083,.084],grey,6,3);
     item('curl',()=>new T.TorusGeometry(.044,.017,3,7,5.52),[x,y,.303],[1,1,1],sand,[0,0,f*a])
   }
 }
 if(!far){
   b([0,.722,.347],[.17,.055,.082],grey);
   lump([0,.865,.469],[.073,.048,.046],shadow,7,3)
 }
 return finish(true)
}
function drain(T,far){
 const {box,lump,rod,item,finish}=carving(T,far);
 box([0,.065,0],[.49,.13,.8],sand);
 box([0,.321,0],[.49,.124,.8],sand);
 for(const f of [-1,1]){
   box([f*.189,.195,0],[.112,.143,.8],grey);
   if(!far){
     lump([f*.159,.411,.19],[.146,.135,.141],sand,8,4);
     lump([f*.157,.449,.304],[.064,.064,.032],ivory,6,3);
     lump([f*.157,.449,.33],[.029,.033,.013],grey,5,3);
     for(let i=0;i<5;i++)lump([f*.25,.32,.18-i*.102],[.056,.081,.069],ivory,5,3)
   }
 }
 if(!far){
   for(const f of [-1,1]){
     lump([f*.237,.198,.3],[.108,.191,.092],sand,8,5);
     lump([f*.168,.068,.286],[.146,.065,.11],ivory,7,4);
     item('hook',()=>new T.TorusGeometry(.085,.029,4,9,5.7),[f*.266,.29,.165],[1,1,1],ivory,[0,f*1.57,.5]);
     for(let j=0;j<2;j++)lump([f*.157,.136+j*.109,.383],[.027,.053,.017],ivory,6,3)
   }
   const p=[[0,.363,.27],[0,.489,.33],[0,.612,.241],[0,.59,.089],[0,.49,.11]];
   for(let i=1;i<p.length;i++)rod(p[i-1],p[i],.103,ivory)
 }
 return finish(true)
}
