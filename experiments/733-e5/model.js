import {workshop} from './kit.js';
// 建模局部 +Z 为正立面，输出整体朝西，原点在柱网中心正下方。
export const views=Object.fromEntries(Object.entries({
 front:[0,2,31,0,4.6,0,34],side:[20,4,26,0,4.35,0,37],
 eaves:[.65,3.2,9.3,2.3,5.7,5.5,57],inside:[0,2.84,5.1,0,2.45,-2,70]
}).map(([key,[x,y,z,a,b,c,f]])=>[key,[-z,y,x,-c,b,a,f]]));
export function light(T,scene,renderer){
 const ground=new T.Mesh(new T.PlaneGeometry(170,170),new T.MeshStandardMaterial({color:0x93846a}));
 ground.rotation.x=-Math.PI/2;ground.position.y=-.02;ground.receiveShadow=true;scene.add(ground);
 scene.background=new T.Color(0xbed5de);
 scene.fog=new T.FogExp2(0xe4dbcb,.008);
 const sun=new T.DirectionalLight(0xffe3ba,2.24);
 sun.position.set(-23,17,-14);
 scene.add(sun,new T.HemisphereLight(0xffefd7,0xd7c5ac,1.38));
 const fill=new T.PointLight(0xffd8a4,53,12);fill.position.set(-1,4,0);scene.add(fill);
 if(renderer){
   sun.castShadow=true;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
   sun.shadow.mapSize.set(2048,2048);
   Object.assign(sun.shadow.camera,{left:-17,right:17,top:16,bottom:-15,near:1,far:65});
   sun.shadow.normalBias=.017;sun.shadow.bias=-.00018
 }
}
export function build(T){
 const {put,box,lathe,rod,leaf,batch,finish,sin,cos,A}=workshop(T);
 const red=0x883325,dark=0x51291e,wood=0xa45031,tile=0x4d5153,stone=0xb4a592,ivory=0xe2cfaa,black=0x34281f;

 box(0,.29,0,21,.58,14,stone,.07);
 for(let j=-5;j<=5;j++)for(let i=-3;i<=3;i++)
   box(j*1.9,.62,i*2,1.894,.095,1.993,(i+j)%2?0xb7ab97:0xb3a48f);
 for(let i=0;i<4;i++)box(0,.083*(4-i),7.17+i*.34,6,.166*(4-i),.342,stone);
 const xs=[-9,-5.6,-2,2,5.6,9],zs=[-5.5,-1.9,1.9,5.5];
 function column(x,z){
   lathe(x,.668,z,[[.47,0],[.47,.17],[.36,.24],[.32,.29]],stone,12);
   lathe(x,.94,z,[[.299,0],[.294,2.1],[.264,3.48],[.232,3.78]],red,16)
 }
 // 局部坐标 u 沿面，v 朝外；逐跳加长横拱，最上两跳以斜昂承托。
 function bracket(x,z,a,small=false){
   const c=cos(a),s=sin(a);
   function beam(u,y,v,w,h,d,col,tilt=0){
     put(new T.BoxGeometry(w,h,d),col,x+u*c+v*s,y,z+v*c-u*s,tilt,a)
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
   const z=f*5.5,x=f*9,a=f>0?0:Math.PI;
   for(const X of xs){column(X,z);bracket(X,z,a)}
   for(const Z of zs){
     if(Math.abs(Z)<5)column(x,Z);
     bracket(x,Z,f*A/4)
   }
   for(let j=0;j<5;j++)bracket((xs[j]+xs[j+1])/2,z,a,true);
   for(let j=0;j<3;j++)bracket(x,(zs[j]+zs[j+1])/2,f*A/4,true);
   box(0,4.51,z,18.8,.34,.33,dark);box(x,4.51,0,.33,.34,11.3,dark);
   for(const d of [.86,1.72]){
     box(0,6.36,z+f*d,18+2*d,.27,.24,red);
     box(x+f*d,6.36,0,.24,.27,11+2*d,red)
   }
   box(x,2.58,0,.18,3.81,11,ivory);
   box(x-f*.13,2.46,0,.13,.12,11,red)
 }
 box(0,2.59,-5.51,18,3.84,.16,ivory);
 box(0,5.26,-5.54,18,1.34,.14,dark);
 for(const s of [-1,1]){
   box(s*9,5.26,0,.14,1.34,11,dark);
   for(let j=-2;j<=2;j++)box(s*8.88,5.24,j*2,.17,1.33,.12,red);
   for(const d of [-1,1]){
     rod([9*s,5.91,5.5*d],[11.54*s,6.88,8.04*d],.18,.12,dark,8)
   }
   box(0,6.61,s*7.22,21.45,.36,.26,dark);
   box(s*10.72,6.61,0,.26,.36,14.45,dark)
 }
 for(const x of xs)box(x,5.24,-5.37,.24,1.33,.2,red);
 // 正面三间敞开，两梢间直棂窗。
 for(const s of [-1,1]){
   box(s*7.3,1.23,5.5,3.3,1.13,.18,ivory);
   for(let j=-9;j<=9;j++)box(s*7.3+j*.154,3.09,5.5,.073,2.53,.105,dark);
   for(const h of [1.83,4.28])box(s*7.3,h,5.5,3.43,.16,.22,red)
 }
 for(const x of xs)box(x,5.19,0,.41,.54,11.2,wood);
 for(let j=-4;j<=4;j++)box(0,5.85,j*1.26,18,.23,.19,dark);
 box(0,6.04,0,18,.14,11,wood);
 batch('timber',0,.86);

 // 单檐四阿。四坡沿相同曲线相交，檐角缓起；檐下按同一曲面布椽。
 const rise=(t,q)=>6.67+3.21*(.62*t+.38*t*t)+.39*(1-t)*q**6;
 const ribs=[];
 for(const side of [false,true])for(const f of [-1,1]){
   const n=side?50:72;
   const point=(u,t,dy=0)=>{
     const w=8.04*(1-t),d=w+3.5,h=rise(t,u)+dy;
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
     const q=(a+b)/2;
     rod(point(q,0,-.15),point(q,.32,-.15),.077,.077,wood,6);
     rod(point(a,0,-.08),point(b,0,-.08),.097,.097,dark,6);
     for(let j=0;j<3;j++)ribs.push([point(q,j/3,.055),point(q,(j+1)/3,.055)]);
     const [x,y,z]=point(q,0,.06);
     put(new T.CylinderGeometry(.088,.088,.13,8,1,true),tile,x,y,z,Math.PI/2,side?Math.PI/2:0)
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals();put(g,tile,0,0,0);
   if(!side)for(const q of [-1,1])for(let j=0;j<6;j++)
     rod(point(q,j/6,.11),point(q,(j+1)/6,.11),.15,.15,0x626360,8)
 }
 for(const [a,b] of ribs)rod(a,b,.057,.055,0x676866,5);
 box(0,10,0,7.34,.41,.41,tile,.06);
 for(const s of [-1,1]){
   for(let i=0;i<6;i++)
     box(s*(3.48+i*i*.019),10.19+i*.17,0,.86-i*.132,.2,.46-.044*i,tile,0);
 }
 batch('tile',0,.81);

 box(0,.96,-2.45,16,.56,3.18,red,.045);
 box(0,1.29,-2.45,16.16,.13,3.29,wood,.025);
 for(let i=-3;i<=3;i++){
   const x=i*2.22,z=-2.33;
   lathe(x,1.36,z,[[.91,0],[.91,.11],[.64,.26],[.53,.46],[.82,.64],[.86,.79],[0,.79]],0xb78245,20);
   for(let j=0;j<12;j++){
     const a=j*A/12;
     leaf(x+.634*sin(a),1.87,z+.634*cos(a),.18,.11,.315,j%2?0xe5b36b:0xd7a158,-.54,a,5)
   }
   lathe(x,1.44,z,[[.904,0],[.904,.059],[.812,.094]],0x945a2c,20);
   for(let j=0;j<12;j++){
     const a=(j+.5)*A/12;
     leaf(x+.658*sin(a),1.735,z+.658*cos(a),.168,.084,.274,0xc98c40,.39,a,5)
   }
   lathe(x,2.149,z,[[.745,0],[.745,.054],[0,.054]],0xeac384,24)
 }
 batch('seven',.19,.54);
 const root=finish();root.rotation.y=-Math.PI/2;return root
}
