import {stone,lighting} from './stone.js';
export const light=(T,s,r)=>lighting(T,s,r,11);
export const views={front:[0,4.9,16,0,5.27,0,41],detail:[3.94,4.2,5.5,0,6.98,0,59],far:[9,4.5,32,0,5,0,24]};
export const buildFar=T=>build(T,true);
export function build(T,far=false){
 const {box,oval,rod,add,finish}=stone(T),C=0xd1ab83,D=0xa57c57,H=0xe6c9a2,P=Math.PI;
 const ball=(x,y,z,w,h,d,c=C)=>oval(x,y,z,w,h,d,c,far?5:10);
 const bar=(a,b,r,c=C)=>rod(a,b,r,r,c,far?4:8);
 function wheel(x,y,z,r){
   add('rim'+r,()=>new T.TorusGeometry(r,r*.105,far?4:7,far?12:32),x,y,z,1,1,1,C);
   ball(x,y,z,r*.21,r*.21,.107,H);
   const n=far?6:16;
   for(let i=0;i<n;i++)bar([x,y,z],[x+r*Math.sin(i*2*P/n),y+r*Math.cos(i*2*P/n),z],r*.039)
 }
 const levels=[5.4864,6.868,8.25];
 for(const f of [-1,1]){
   const x=f*1.4;
   box(x,2.15,0,.69,4.3,.69,C);
   box(x,4.38,0,1.08,.2,.94,D);
   box(x,5.39,0,1.21,.29,.94,C);
   // 象首柱头
   for(const u of [-1,1]){
     const X=x+u*.246;
     ball(X,4.94,0,.294,.33,.46);
     ball(X,5,.378,.224,.244,.23,H);
     bar([X,4.96,.55],[X+.06*u,4.56,.6],.062);
     if(!far){
       for(const s of [-1,1]){
         ball(X+s*.155,5.02,.41,.112,.174,.094);
         ball(X+s*.093,5.026,.576,.025,.022,.023,D);
         rod([X+s*.094,4.91,.548],[X+s*.12,4.79,.743],.039,.007,H);
         for(const v of [-1,1])bar([X+.106*s,4.46,.22*v],[X+.106*s,4.86,.22*v],.085)
       }
       ball(X+.033*u,4.557,.636,.093,.063,.088)
     }
   }
   if(far)box(x,4.86,0,.81,.84,.47,D);
   for(const y of levels.slice(0,2)){
     box(x,y+.998,0,.726,.82,.56,C);
     for(let j=0;j<4;j++)box(f*(.17+j*.246),y+.998,0,.09,.84,.15,C)
   }
   // 树下承托人物，手攀枝、曲腿和斜向石托。
   const a=(u,h,z=.08)=>[f*u,h,z];
   bar(a(1.68,4.17),a(2.71,5.57),.099,D);
   ball(...a(2.26,5.1,.24),.122,.148,.118,H);
   bar(a(2.14,4.59,.22),a(2.24,4.99,.22),.133);
   if(!far){
     ball(...a(2.22,5.21,.196),.135,.119,.112,D);
     ball(...a(2.105,4.55,.218),.161,.2,.147,C);
     for(const t of [-1,1]){
       const elbow=a(2.26+.222*t,5.12,.24),knee=a(2+.115*t,4.32,.24);
       bar(a(2.23+.073*t,4.96,.22),elbow,.052);
       bar(elbow,a(2.33+.26*t,5.43,.17),.048);
       bar(a(2.12,4.57,.215),knee,.085);bar(knee,a(1.77,4.24,.17),.066)
     }
     for(let j=0;j<9;j++)ball(...a(1.92+j*.092,5.446+.044*(j%2),.16),.084,.106,.098)
     for(let j=0;j<5;j++){
       const y=.48+j*.81;
       for(const t of [-1,1]){
         box(x+t*.296,y,.359,.041,.79,.049,H);box(x,y+t*.385,.357,.627,.041,.044,D)
       }
       if(j%2===0)wheel(x,y,.38,.218);
       else for(let k=0;k<8;k++)ball(x+.155*Math.sin(k*P/4),y+.176*Math.cos(k*P/4),.38,.062,.084,.042,H)
     }
   }
   box(x,9.03,0,.63,.25,.53,C);
   for(const t of [-1,1])bar([x,9.29,0],[x+t*.32,9.757,0],.074);
   bar([x,9.12,0],[x,9.82,0],.075);
   ball(x,9.284,0,.174,.175,.111,H)
 }
 // 分段曲梁，端部卷纹
 for(const [i,y] of levels.entries()){
   const w=3.048-.14*i,n=far?8:32;
   const point=(j,up,z)=>{
     const u=j*2/n-1;
     return [u*w,y+.165*u*u+(up?.627:0),z]
   };
   const p=[];
   function quad(a,b,c,d){p.push(...a,...b,...c,...c,...d,...a)}
   for(let j=0;j<n;j++){
     for(const z of [-.28,.28])quad(point(j,0,z),point(j+1,0,z),point(j+1,1,z),point(j,1,z));
     for(const k of [0,1])quad(point(j,k,-.28),point(j+1,k,-.28),point(j+1,k,.28),point(j,k,.28))
   }
   for(const j of [0,n])quad(point(j,0,-.28),point(j,1,-.28),point(j,1,.28),point(j,0,.28));
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();
   add('lintel'+i,()=>g,0,0,0,1,1,1,C);
   if(!far){
     for(const s of [-1,1]){
       const X=s*(w-.297),Y=y+.449;
       let a=[X,Y,.302];
       for(let j=1;j<=28;j++){
         const b=[X+.009*j*Math.sin(.46*j),Y+.009*j*Math.cos(.46*j),.302];
         bar(a,b,.027,H);a=b
       }
     }
     for(let j=0;j<n;j++)for(const k of [0,1])bar(point(j,k,.28),point(j+1,k,.28),.028,D);
   }
 }
 box(0,9.035,0,.79,.36,.55,D);
 wheel(0,9.928,0,.67);
 return finish()
}
