import {stone,lighting} from './stone.js';
export const light=(T,s,r)=>lighting(T,s,r,40);
export const views={rail:[-4,4.6,36,7,1.1,21,40],capital:[-8.5,12.4,29,-6,11.87,25,31],third:[49,4,23,38,4,4,38]};
const A=Math.PI*2,C=0xcfab87,D=0x9f704d,H=0xe0be95;
// 每象限沿 +Z 到 +X 布置，原点为大塔地心，复制时绕 Y 旋转。
function quadrant({box,rod},far){
 const R=24.5;
 const point=i=>[R*Math.sin(.078+i*(A/4-.156)/29),0,R*Math.cos(.078+i*(A/4-.156)/29)];
 function section(a,b){
   const [x,,z]=a;
   box(x,1.37,z,.42,2.74,.35,C,Math.atan2(x,z));
   if(!b)return;
   for(const h of far?[.68,1.79,2.61]:[.55,1.21,1.87,2.61]){
     const r=h>2.5?.225:.167;
     rod([x,h,z],[b[0],h,b[2]],r,r,h>2.5?H:C,far?5:10)
   }
 }
 for(let i=0;i<30;i++)section(point(i),i===29?null:point(i+1));
 // 外折短栏留侧向入口。独立于弧段 30 柱。
 const rail=[[1.91,0,25.64],[1.91,0,26.85],[.73,0,26.85],[-.45,0,26.85],[-1.63,0,26.85]];
 const a=point(0);
 for(const h of [.55,1.21,1.87,2.61])rod([a[0],h,a[2]],[1.91,h,25.64],.17,.17,C,8);
 rail.forEach((p,i)=>section(p,rail[i+1]))
}
function pillar({lathe,oval,rod},far,x,z){
 const tint=0xc18b59;
 lathe(x,0,z,[[.53,0],[.52,.21],[.395,10.34],[.46,10.38],[.46,10.52],[.53,10.58],[.675,10.71],[.739,10.93],[.74,11],[.63,11.09],[.8,11.12],[.8,11.46],[0,11.46]],tint,far?14:36);
 for(let i=0;i<4;i++){
   const a=i*A/4;
   function pt(u,h,v){return [x+u*Math.cos(a)+v*Math.sin(a),h,z+v*Math.cos(a)-u*Math.sin(a)]}
   function ball(u,h,v,w,b,d,c=tint,n=8){oval(...pt(u,h,v),w,b,d,c,far?5:n,a)}
   ball(0,11.86,.325,.296,.46,.356);
   ball(0,12.25,.445,.34,.386,.341,D);
   ball(0,12.443,.573,.286,.299,.258,tint);
   if(far)continue;
   for(const f of [-1,1]){
     ball(f*.219,12.645,.48,.091,.086,.073);
     ball(f*.117,12.46,.798,.043,.018,.016,0x563c25,8);
     ball(f*.104,12.324,.808,.115,.081,.068,tint);
     rod(pt(f*.054,12.495,.817),pt(f*.185,12.531,.763),.031,.021,tint,7);
     rod(pt(f*.047,12.47,.81),pt(f*.072,12.393,.847),.032,.041,tint,7);
     ball(f*.162,12.383,.743,.083,.065,.055,tint);
     ball(f*.165,11.54,.606,.108,.081,.156,H);
     rod(pt(f*.165,11.54,.56),pt(f*.177,12.08,.521),.076,.107,tint,8);
     for(let j=0;j<6;j++){
       const v=.585+.021*j,u=f*(.266-.013*j),h=12.626-.108*j;
       rod(pt(u,h,v),pt(u*.83,h-.147,v+.022),.066,.011,0xa97c4e,7);
       rod(pt(u*1.07,h+.06,v-.111),pt(u*.97,h-.123,v-.093),.075,.009,tint,7)
     }
     // 算盘座上雁身与曲颈的浅浮雕
     const b=a+f*.314;
     const g=(t,h)=>[x+.803*Math.sin(b+t),h,z+.803*Math.cos(b+t)];
     oval(...g(0,11.273),.128,.062,.035,H,6,b);
     rod(g(-f*.095,11.28),g(-f*.147,11.37),.022,.018,H,6);
     oval(...g(-f*.157,11.37),.039,.028,.033,H,6,b)
   }
   ball(0,12.386,.853,.085,.041,.048,0x765334);
   ball(0,12.181,.771,.141,.066,.092,tint);
   for(let j=-3;j<=3;j++){
     const h=12.801-.009*j*j;
     rod(pt(.062*j,h-.071,.527),pt(.068*j,h-.143,.667),.055,.017,tint,7);
     ball(.062*j,h-.068,.502,.059,.067,.088,0xb3804c,6)
   }
   ball(0,12.238,.8,.142,.039,.053,D)
 }
}
function stupa({box,rod,lathe},far,x,z){
 const r=7.55,Y=2.12,n=far?32:72;
 lathe(x,0,z,[[r,0],[r,.24],[7.46,.29],[7.46,1.96],[r,2],[r,Y],[0,Y]],C,n);
 const shell=[],m=far?8:22;
 for(let i=0;i<=m;i++){
   const a=i*A/(4*m);
   shell.push([6.09*Math.cos(a),Y+5.68*Math.sin(a)])
 }
 lathe(x,0,z,shell,H,n);
 box(x,7.86,z,2.56,.55,2.56,D);
 box(x,8.18,z,2.76,.14,2.76,C);
 lathe(x,8.24,z,[[.135,0],[.125,1.53],[1.23,1.44],[1.23,1.56],[.18,1.81],[0,2.04]],H,far?14:32);
 const count=far?32:52;
 function fence(p,q){
   box(p[0],p[1]+.476,p[2],.195,.952,.195,C);
   for(const h of far?[.87]:[.22,.5,.87])rod([p[0],p[1]+h,p[2]],[q[0],q[1]+h,q[2]],.084,.084,H,far?4:7)
 }
 const at=j=>[x+7.28*Math.sin(A*j/count),Y,z+7.28*Math.cos(A*j/count)];
 for(let j=1;j<count-1;j++)fence(at(j),at(j+1));
 const end=at(count-1);
 box(end[0],Y+.476,end[2],.195,.952,.195,C);
 for(let i=0;i<12;i++){
   const h=(12-i)*Y/12;
   box(x,h/2,z+7.55+i*.32,1.77,h,.32,C)
 }
 for(const f of [-1,1]){
   const p=i=>[x+.825*f,Y*(1-i/12),z+7.4+i*.32];
   for(let j=0;j<12;j+=3)fence(p(j),p(j+3));
   box(x+.825*f,.476,z+11.24,.195,.952,.195,C)
 }
}
export function build(T,far=false,part='all'){
 const kit=stone(T),all=part==='all';
 if(all||part==='rail')quadrant(kit,far);
 if(all||part==='pillar')pillar(kit,far,all?-6:0,all?25:0);
 if(all||part==='third')stupa(kit,far,all?38:0,all?4:0);
 return kit.finish()
}
export const buildFar=(T,part)=>build(T,true,part);

