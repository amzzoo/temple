// 静山寺 · 嵩岳寺的逍遥楼、引水的竹管、玉池（#763）：Codex 作的 E7，提交 c53d74e005a8374da00dfde5918d534b7eeefaf6（experiments/733-e7/model.js）。碑：「逍遙樓者魏主之所構也」「引流揷竹上激登樓」「菱鏡漾於玉池金虬飛於布水」。
// 搬进来时改了：面照颜色分到本场景的材质里（songyue-hall.js 的 tools）；瓦面用本场景的瓦垄贴图；台地、石坎、树、水面改由 songyue-hill.js 照同样的位置做，和全场的地、石、水是一套。楼、管、池的造型和尺寸没有改。
// 两层、池形、相对位置都是设计；水从高处顺竹管下来直接入池，没有表现「上激登楼」的做法。原点在台地中心的下层地面，南面是 +Z。
import * as T from '../vendor/three.module.min.js';
import { tools, RIB } from './songyue-hall.js';

// 一圈的瓦面（下层是一道腰檐）：贴图顺着檐口铺，正反照朝上定
function tiles(S,p,l){
 const g=new T.BufferGeometry(),out=[],uv=[],a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
 for(let i=0;i<p.length;i+=9){a.fromArray(p,i);b.fromArray(p,i+3).sub(a);c.fromArray(p,i+6).sub(a);const up=b.cross(c).y>=0,side=Math.abs(b.x)>Math.abs(b.z);
  for(const j of up?[0,3,6]:[0,6,3]){const [x,y,z]=p.slice(i+j,i+j+3);out.push(x,y,z);uv.push(side?z:x,(side?-Math.abs(x-4.75):-Math.abs(z+1.45))*1.1+l)}}
 for(const [k,q,c_] of [['roof',out,RIB],['wood',out.map((_,i)=>out[i-i%9+[0,1,2,6,7,8,3,4,5][i%9]]-(i%3===1?.05:0)),0x583626]]){const h=new T.BufferGeometry();h.setAttribute('position',new T.Float32BufferAttribute(q,3));h.setAttribute('uv',new T.Float32BufferAttribute(uv,2));h.computeVertexNormals();S[k].put(h,c_,null,{keepUv:k==='roof',wobble:0});h.dispose()} g.dispose()
}
export function* lou(S){
 const {sin,cos}=Math,A=Math.PI*2,{box,lathe,rod}=tools(S),X=-2.5;
 const red=0x883325,wood=0xa45031,dark=0x51291e,tile=0x4d5153,stone=0xb4a592; // 颜色跟 E5、E6 的殿一致
 const cx=4.75,cz=-1.45;
 box(cx,2.94,cz,8.25,.46,5.88,stone);
 for(const level of [0,1]){
   yield;
   const y=3.17+level*3.66,w=3.35-level*.56,d=2.18-level*.36;
   if(level)box(cx,y-.17,cz,7.57,.32,5.21,wood);
   for(const s of [-1,1]){
     for(const t of [-1,-.333,.333,1]){
       const x=cx+w*t,z=cz+d*s;
       lathe(x,y,z,[[.27,0],[.27,.16],[.185,.24],[.155,2.94]],red,10);
       for(let j=0;j<3;j++){
         box(x,y+2.94+j*.15,z,.42+.34*j,.14,.44+.29*j,wood);
         box(x,y+3.02+j*.15,z+s*.12,.26,.12,.68+.36*j,dark)
       }
     }
     box(cx,y+2.81,cz+d*s,2*w+.21,.2,.25,dark);
     box(cx+w*s,y+2.81,cz,.25,.2,2*d,dark);
     if(level){
       for(let j=-8;j<=8;j++)box(cx+j*.421,y+.42,cz+s*2.48,.072,.84,.07,red);
       for(let j=-5;j<=5;j++)box(cx+s*3.56,y+.42,cz+j*.44,.072,.84,.07,red);
       for(const h of [.19,.86]){
         box(cx,y+h,cz+s*2.48,7.2,.11,.12,wood);
         box(cx+s*3.56,y+h,cz,.12,.11,4.98,wood)
       }
     }
   }
   box(cx,y+1.41,cz-d,w*1.96,2.8,.12,0xd5be99);
   for(const s of [-1,1])for(let j=-7;j<=7;j++)box(cx+w*s,y+1.42,cz+j*d/8,.09,2.8,.078,dark);
   const W=w+1.22,D=d+1.17,H=level?1.68:.87;
   function rim(i,t){
     const u=[-1,1,1,-1,-1],v=[-1,-1,1,1,-1],k=Math.floor(i/8)%4,f=i%8/8;
     const a=u[k]*(1-f)+u[k+1]*f,b=v[k]*(1-f)+v[k+1]*f;
     return [cx+a*(W-D*t),y+3.36+H*(.6*t+.4*t*t)+.28*(1-t)*(a*b)**4,cz+b*D*(1-t)]
   }
   const p=[];
   for(let i=0;i<32;i++){
     for(let j=0;j<(level?4:1);j++){
       const a=rim(i,j/4),b=rim(i+1,j/4),c=rim(i,(j+1)/4),e=rim(i+1,(j+1)/4);
       p.push(...a,...c,...b);
       if(j<3||Math.floor(i/8)%2===0)p.push(...c,...e,...b);
       if(i%8===0)rod(a,c,.09,.09,tile,6)
     }
     rod(rim(i,0),rim(i+1,0),.082,.082,dark,6)
   }
   tiles(S,p,W+D);
   if(level)box(cx,y+3.36+H,cz,(W-D)*2+.35,.22,.26,tile)
 }
 for(let j=0;j<3;j++)box(cx,2.74+.07*(3-j),1.67+j*.31,2.6,.14*(3-j),.31,stone);
 for(let i=0;i<5;i++)box(1.65+.57*i,2.755,2.63-.11*i,.55,.08,.82,stone);
 yield;
 // 毛竹管自西北岩间沿支架缓降，出水口在池面上方。
 const pipe=t=>[-10.6+6.87*t,5.54-1.21*t,-6.28+6.42*t];
 for(let i=0;i<18;i++){
   rod(pipe(i/18),pipe((i+1)/18),.161,.159,i%2?0x8c9542:0x91974d,12);
   rod(pipe((i+.87)/18),pipe((i+.97)/18),.178,.178,0x56632c,12)
 }
 rod(pipe(1),pipe(.966),.125,.126,0x443a22,12);
 for(const t of [.34,.62,.92]){
   const [x,y,z]=pipe(t);
   for(const s of [-1,1])rod([x+s*.56,2.71,z-s*.56],[x-s*.12,y+.2,z+s*.12],.092,.083,dark,7);
   rod([x-.42,y-.18,z+.42],[x+.42,y-.18,z-.42],.081,.081,wood,7)
 }
 const Z=1.22;
 for(let i=1;i<31;i++){
   const a=(i+.5)*A/32;
   box(X+3.14*sin(a),3.05,Z+3.14*cos(a),.617,.67,.38,i%3?0xb8b49c:0xc6c6ac,a)
 }
 for(const s of [-1,1]){
   box(X+s*.743,3.05,4.49,.31,.65,1.09,stone);
   box(X+s*.76,1.65,4.42,.43,3.12,.54,0x75786c);
 }
 box(X,2.96,4.52,1.26,.43,.89,stone);
}
