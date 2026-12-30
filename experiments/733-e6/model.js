import {workshop} from './kit.js';
export const views={
 front:[0,3,46,0,6.5,0,34],side:[30,7,39,0,6,0,36],
 eaves:[.4,4.1,13,2.55,7.45,8.6,59],inside:[0,3.35,8.84,0,3.44,-3,65],
 near80:[32,7,74,0,6,0,30],far80:[32,7,74,0,6,0,30]
};
export function light(T,scene,renderer){
 const ground=new T.Mesh(new T.PlaneGeometry(170,170),new T.MeshStandardMaterial({color:0x93846a}));
 ground.rotation.x=-Math.PI/2;ground.position.y=-.02;ground.receiveShadow=true;scene.add(ground);
 scene.background=new T.Color(0xbed5de);
 scene.fog=new T.FogExp2(0xe4dbcb,.008);
 const sun=new T.DirectionalLight(0xffe3ba,2.24);
 sun.position.set(-6,22,26);
 scene.add(sun,new T.HemisphereLight(0xffefd7,0xd7c5ac,1.38));
 const fill=new T.PointLight(0xffd8a4,100,16);fill.position.set(0,6,-2);scene.add(fill);
 if(renderer){
   sun.castShadow=true;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
   sun.shadow.mapSize.set(2048,2048);
   Object.assign(sun.shadow.camera,{left:-24,right:24,top:23,bottom:-23,near:1,far:65});
   sun.shadow.normalBias=.017;sun.shadow.bias=-.00018
 }
}
export function build(T,far=false){
 const {put,box,lathe,rod,leaf,batch,finish,sin,cos,A}=workshop(T);
 const red=0x883325,dark=0x51291e,wood=0xa45031,tile=0x4d5153,stone=0xb4a592,ivory=0xe2cfaa,black=0x34281f;


 const xs=[-14,-10.2,-6.2,-2.2,2.2,6.2,10.2,14],zs=[-8.5,-4.25,0,4.25,8.5];
 box(0,.55,0,31,1.1,20,stone);
 box(0,1.14,0,31.2,.12,20.2,0xc5b69f);
 for(let j=0;j<7;j++)box(0,.6*(7-j)/7,10.25+j*.34,8.7,1.2*(7-j)/7,.34,stone);
 if(!far)for(let i=-7;i<=7;i++)for(let j=-5;j<=5;j++)
   box(i*2,1.204,j*1.8,1.995,.015,1.793,(i+j)%2?0xb7ab97:0xb3a48f);
 function column(x,z){
   if(far)return box(x,3.9,z,.66,5.4,.66,red);
   lathe(x,1.21,z,[[.59,0],[.59,.19],[.46,.31],[.39,.38]],stone,12);
   lathe(x,1.58,z,[[.39,0],[.38,3],[.335,4.55],[.31,4.99]],red,16)
 }
 // 局部坐标 u 沿面，v 朝外；逐跳加长横拱，最上两跳以斜昂承托。
 function bracket(x,z,a,small=false){
   if(far){
     const v=small?.56:.92;
     box(x+sin(a)*v,small?7.65:7.43,z+cos(a)*v,small?.7:1.46,small?1.03:1.62,small?.78:1.46,red);
     return
   }
   const c=cos(a),s=sin(a);
   function beam(u,y,v,w,h,d,col,tilt=0){
     put(new T.BoxGeometry(w,h,d),col,x+u*c+v*s,y+1.85,z+v*c-u*s,tilt,a)
   }
   const n=small?2:4;
   if(small)beam(0,5.14,0,.25,1.09,.29,wood);
   else{
     beam(0,4.77,0,.64,.26,.61,dark);
     beam(0,4.93,0,.82,.16,.78,wood)
   }
   for(let k=0;k<n;k++){
     const v=(k+1)*.43,y=5.08+.316*(k+4-n),w=.9+k*.38;
     beam(0,y,-.14,.23,.2,2*v+.44,k>1?dark:red,k>1?.092:0);
     beam(0,y+.09,v,w,.155,.2,wood);
     beam(0,y-.017,v,w*.68,.1,.195,dark);
     for(const f of [-1,1]){
       beam(f*(w*.5-.11),y+.22,v,.235,.14,.27,dark);
       beam(f*(w*.5-.11),y+.289,v,.29,.068,.29,wood)
     }
   }
 }

 for(const f of [-1,1]){
   const x=14*f,z=8.5*f;
   for(const X of xs){column(X,z);bracket(X,z,f===1?0:Math.PI)}
   for(const Z of zs){
     if(Math.abs(Z)<8)column(x,Z);
     bracket(x,Z,f*A/4)
   }
   for(let i=0;i<7;i++)bracket((xs[i]+xs[i+1])/2,z,f===1?0:Math.PI,true);
   for(let i=0;i<4;i++)bracket(x,(zs[i]+zs[i+1])/2,f*A/4,true);
   box(0,6.33,z,28.6,.41,.42,dark);box(x,6.33,0,.42,.41,17.4,dark);
   box(x,4.79,0,.23,7.16,17,ivory);
   for(const d of far?[1.6]:[.86,1.72]){
     box(0,8.31,z+f*d,28+2*d,.43,.32,red);
     box(x+f*d,8.31,0,.32,.43,17+2*d,red)
   }
   for(const X of [8.2,12.1]){
     const w=X<10?4:3.8;
     box(f*X,1.94,8.5,w,1.46,.22,ivory);
     if(far)box(f*X,4.43,8.5,w,3.54,.19,dark);
     else{
       for(let j=-10;j<=10;j++)box(f*X+j*.168,4.42,8.5,.089,3.5,.16,dark);
       for(const y of [2.69,5.99])box(f*X,y,8.5,w,.19,.27,red)
     }
   }
 }
 box(0,4.79,-8.5,28,7.16,.23,ivory);
 if(!far){
   for(const f of [-1,1]){
     box(f*13.85,6.32,0,.22,.46,17,dark);
     for(const x of xs)rod([x,8,8.5*f],[x*.46,11.49,0],.18,.18,wood,8);
     for(const z of [-4.25,4.25])column(f*10.2,z);
     if(f===1)for(const z of [-4.25,4.25])box(0,6.67,z,27.95,.56,.46,red);
     for(const a of [-1,1])rod([f*14,7.69,8.5*a],[f*16.69,8.78,11.19*a],.24,.19,dark,8)
   }
   for(const X of xs){
     box(X,6.88,0,.54,.72,17.5,wood);
     if(Math.abs(X)>11)continue;
     for(const z of [-4.25,4.25])box(X,8.01,z,.45,1.62,.48,red);
     box(X,8.99,0,.46,.46,9.45,dark);
     box(X,Math.abs(X)>9?9.62:10.1,0,.42,Math.abs(X)>9?1.08:2,.42,wood)
   }
   for(let i=-3;i<=3;i++)box(0,11.33-Math.abs(i)*.87,i*2.16,16+Math.abs(i)*2.24,.32,.31,dark)
 }
 if(far){
   box(0,7.87,0,30,.62,18.8,dark);
   for(const f of [-1,1]){
     box(0,7.15,8.46*f,28.5,1.3,.5,dark);
     box(15.5*f,8.36,0,.88,.38,20.26,dark)
   }
 }
 batch('timber',0,.86);
 // 单檐四阿。四坡沿相同曲线相交，檐角缓起；檐下按同一曲面布椽。
 const rise=(t,q)=>8.52+4.41*(.62*t+.38*t*t)+.39*(1-t)*q**6;
 const ribs=[];
 for(const side of [false,true])for(const f of [-1,1]){
   const n=far?12:side?60:88;
   const point=(u,t,dy=0)=>{
     const w=11.19*(1-t),d=w+5.5,h=rise(t,u)+dy;
     return side?[d*f,h,u*w]:[u*d,h,w*f]
   };
   const pts=[];
   for(let i=0;i<n;i++){
     const a=2*i/n-1,b=2*(i+1)/n-1;
     for(let j=0;j<5;j++){
       const t=j/5,v=(j+1)/5;
       pts.push(...point(a,t),...point(b,t),...point(a,v));
       if(!side||j!==4)pts.push(...point(a,v),...point(b,t),...point(b,v))
     }
     if(far)continue;     const q=(a+b)/2;
     rod(point(q,0,-.15),point(q,.32,-.15),.077,.077,wood,6);
     rod(point(a,0,-.08),point(b,0,-.08),.097,.097,dark,6);
     for(let j=0;j<3;j++)ribs.push([point(q,j/3,.055),point(q,(j+1)/3,.055)]);
     const [x,y,z]=point(q,0,.06);
     put(new T.CylinderGeometry(.088,.088,.13,8,1,true),tile,x,y,z,Math.PI/2,side?Math.PI/2:0)
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals();put(g,tile,0,0,0);
   if(!side&&!far)for(const q of [-1,1])for(let j=0;j<6;j++)
     rod(point(q,j/6,.11),point(q,(j+1)/6,.11),.15,.15,0x626360,8)
 }
 for(const [a,b] of ribs)rod(a,b,.057,.055,0x676866,5);
 box(0,13.05,0,11.34,.41,.41,tile,0);
 for(const s of [-1,1]){
   for(let i=0;i<6;i++)
     box(s*(5.48+i*i*.019),13.24+i*.17,0,.86-i*.132,.2,.46-.044*i,tile,0);
 }
 batch('tile',0,.81);


 box(0,1.77,-4.18,17,1.14,5.1,red);
 box(0,2.4,-4.18,17.22,.14,5.32,wood);
 for(const i of [-1,0,1]){
   const x=i*5.28,z=-4.08,k=i?1.85:2.26;
   if(far){
     lathe(x,2.47,z,[[.94,0],[.62,.32],[.91,.58],[.78,.8],[0,.8]].map(([r,h])=>[r*k,h*k]),0xdaac66,10);
     continue
   }
   lathe(x,2.47,z,[[.94,0],[.94,.12],[.61,.24],[.53,.43],[.82,.69],[.85,.79],[0,.79]].map(([r,h])=>[r*k,h*k]),0xa96b34,28);
   for(let j=0;j<18;j++)for(const f of [-1,1]){
     const a=(j+.25*f)*A/18;
     leaf(x+.69*k*sin(a),2.47+(.45+.1*f)*k,z+.69*k*cos(a),.131*k,.1*k,.305*k,j%2?0xe3af61:0xd19c53,-.48*f,a,6)
   }
   lathe(x,2.47+.79*k,z,[[.76*k,0],[.76*k,.08],[0,.08]],0xe6b86e,24)
 }
 batch('altar',.12,.61);return finish()
}
export const buildFar=T=>build(T,true);
