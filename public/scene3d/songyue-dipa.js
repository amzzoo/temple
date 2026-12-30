// 静山寺 · 嵩岳寺塔西的定光佛堂（#763）：Codex 作的 E8，提交 1676e18174794934131b9f8bc3fad8b061ad0bc5（experiments/733-e8/model.js）。面东朝塔，三间 × 三间，单檐歇山，一个空着的座；尺寸、屋顶、座式都是设计。
// 搬进来时只改了：面照颜色分到本场景的材质里（songyue-hall.js 的 tools、roofFace），不带自己的光；建的时候一段一段地做（yield）；远看的版本瓦垄用贴图、加一片檐下的影。造型、尺寸没有改。
// 原点在柱网中心的地面，+Z 是正面（摆放时转向东）。
import * as T from '../vendor/three.module.min.js';
import { tools, roofFace } from './songyue-hall.js';

export function* dipa(S,far=false){
 const {sin,cos}=Math,A=Math.PI*2,{put,box,lathe,rod,leaf}=tools(S);
 const red=0x883325,dark=0x51291e,wood=0xa45031,tile=0x4d5153,stone=0xb4a592,ivory=0xe2cfaa;
 box(0,.29,0,14,.58,12,stone);box(0,.62,0,14.12,.095,12.12,0xb7ab97);
 for(let i=0;i<4;i++)box(0,.083*(4-i),6.23+i*.34,4.6,.166*(4-i),.342,stone);
 const xs=[-6,-2.14,2.14,6],zs=[-5,-1.7,1.7,5];
 function column(x,z){
   if(far)return box(x,2.65,z,.55,4,.55,red);
   lathe(x,.668,z,[[.47,0],[.47,.17],[.36,.24],[.32,.29]],stone,12);
   lathe(x,.94,z,[[.299,0],[.294,2.1],[.264,3.48],[.232,3.78]],red,16)
 }
 // 局部坐标 u 沿面，v 朝外；逐跳加长横拱，最上两跳以斜昂承托。
 function bracket(x,z,a,small=false){
   if(far)return; const c=cos(a),s=sin(a);
   function beam(u,y,v,w,h,d,col,tilt=0){
     box(x+u*c+v*s,y,z+v*c-u*s,w,h,d,col,a,tilt)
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
   yield;const z=f*5,x=f*6,a=f>0?0:Math.PI;
   for(const X of xs){column(X,z);bracket(X,z,a)}
   for(const Z of zs){
     if(Math.abs(Z)<5)column(x,Z);
     bracket(x,Z,f*A/4)
   }
   for(let j=0;j<3;j++)bracket((xs[j]+xs[j+1])/2,z,a,true);
   for(let j=0;j<3;j++)bracket(x,(zs[j]+zs[j+1])/2,f*A/4,true);
   box(0,4.51,z,12.8,.34,.33,dark);box(x,4.51,0,.33,.34,10.3,dark);
   for(const d of [.86,1.72]){
     box(0,6.36,z+f*d,12+2*d,.27,.24,red);
     box(x+f*d,6.36,0,.24,.27,10+2*d,red)
   }
   box(x,2.58,0,.18,3.81,10,ivory);
   box(x-f*.13,2.46,0,.13,.12,10,red)
 }
 box(0,2.59,-5.01,12,3.84,.16,ivory);
 box(0,5.26,-5.04,12,1.34,.14,dark);
 for(const s of [-1,1]){
   box(s*6,5.26,0,.14,1.34,10,dark);
   for(let j=-2;j<=2;j++)box(s*5.88,5.24,j*2,.17,1.33,.12,red);
   for(const d of [-1,1]){
     rod([6*s,5.91,5*d],[8.25*s,6.79,7.25*d],.18,.12,dark,8)
   }
   box(0,6.61,s*7.22,15.45,.36,.26,dark);
   box(s*7.72,6.61,0,.26,.36,13.45,dark)
 }
 for(const x of xs)box(x,5.24,-4.87,.24,1.33,.2,red);
 // 明间敞开，两梢间直棂窗。
 for(const s of [-1,1]){
   box(s*4.07,1.23,5,3.8,1.13,.18,ivory);
   if(far)box(s*4.07,3.09,5,3.8,2.53,.1,dark);else for(let j=-9;j<=9;j++)box(s*4.07+j*.182,3.09,5,.073,2.53,.105,dark);
   for(const h of [1.83,4.28])box(s*4.07,h,5,3.87,.16,.22,red)
 }
 if(!far)for(const x of xs)box(x,5.19,0,.41,.54,10.2,wood);
 if(!far)for(let j=-4;j<=4;j++)box(0,5.85,j*1.17,12,.23,.19,dark);
 box(0,6.04,0,12,.14,10,wood);
 yield;
 if(far)box(0,5.57,0,13,1.68,11,dark);
 // 下段四坡，至收山线后两坡直上正脊。
 const e=8.26,d=7.26,g=5.66,k=d-e+g;
 const y=(z,x)=>6.66+3.42*(1-z/d)*(.61+.39*(1-z/d))+.34*(x/e)**6*(z/d)**2;
 function gable(points,f){ // 山花：朝外
   const [,ay,az,,by,bz,,cy,cz]=points,turn=((by-ay)*(cz-az)-(bz-az)*(cy-ay))*f<0,geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(turn?[...points.slice(0,3),...points.slice(6),...points.slice(3,6)]:points,3));geo.computeVertexNormals();put(geo,ivory,null)
 }
 for(const f of [-1,1]){
   const n=far?4:48;
   for(const end of [false,true]){
     const p=[],rows=end?2:6;
     function pt(u,j){
       const z=j<=2?d-(d-k)*j/2:k*(6-j)/4,w=Math.max(g,z+1);
       return end?[f*w,y(z,w),u*z]:[u*w,y(z,u*w),f*z]
     }
     for(let i=0;i<n;i++){
       const u=2*i/n-1,v=2*(i+1)/n-1;
       for(let j=0;j<rows;j++){
         const a=pt(u,j),b=pt(v,j),c=pt(u,j+1),q=pt(v,j+1);
         p.push(...a,...b,...c,...c,...b,...q);
         if(!far&&j%2===0)rod(a,pt(u,j+2),.043,.043,0x676866,5)
       }
       if(!far){
         rod(pt(u,0),pt(v,0),.1,.1,dark,6);
         rod(pt(u,0).map((v,i)=>i===1?v-.14:v),pt(u,2).map((v,i)=>i===1?v-.14:v),.071,.071,wood,6)
       }
     }
     roofFace(S,p,{ribs:!far});yield
   }
   for(const h of [-1,1]){
     const edge=z=>[f*g,y(z,g),h*z];
     for(let j=0;j<4;j++){
       const a=edge(j*k/4),b=edge((j+1)*k/4);
       gable([f*g,y(k,g)-.06,0,...a,...b],f);
       rod(a,b,.122,.122,dark,6)
     }
     if(!far)rod(edge(k),[e*f,y(d,e),h*d],.147,.147,tile,8)
   }
   box(f*g,8.74,0,.18,2.45,.22,red);
   box(f*g,y(k,g),0,.21,.21,k*2,dark);
   for(let i=0;i<5;i++)box(f*(g+i*i*.021),10.27+i*.145,0,.68-i*.124,.17,.4-i*.044,tile)
 }
 box(0,10.12,0,11.56,.34,.32,tile);
 yield;
 box(0,1.08,-2,5.8,.84,3.94,red);
 box(0,1.54,-2,6,.14,4.02,wood);
 lathe(0,1.61,-2,[[1.46,0],[1.46,.16],[.95,.44],[1.31,1.08],[1.25,1.22],[0,1.22]],0xba864a,far?10:28);
 if(!far){
   for(let j=0;j<16;j++)for(const f of [-1,1]){
     const a=(j+f*.25)*A/16;
     leaf(1.09*sin(a),2.3+.17*f,-2+1.09*cos(a),.224,.16,.55,f>0?0xe5b36b:0xc78842,-.51*f,a,6)
   }
   lathe(0,2.83,-2,[[1.18,0],[1.18,.1],[0,.1]],0xeac384,32)
 }
}
