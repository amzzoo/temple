import {stone,lighting} from './stone.js';
export const light=(T,s,r)=>lighting(T,s,r,11);
import {carve} from './carve.js';
export const views={front:[0,4.9,16,0,5.27,0,41],detail:[3.94,4.2,5.5,0,6.98,0,59],far:[9,4.5,32,0,5,0,24]};
export const buildFar=(T,gate)=>build(T,gate,true);
export function build(T,gate='north',far=false){
 if(typeof gate==='boolean'){far=gate;gate='north'}
 if(!['north','east','south','west'].includes(gate))throw Error('Unknown gate: '+gate);
 const {box,oval,rod,add,finish}=stone(T),C=0xd1ab83,D=0xa57c57,H=0xe6c9a2,P=Math.PI;
 const ball=(x,y,z,w,h,d,c=C)=>oval(x,y,z,w,h,d,c,far?5:10);
 const bar=(a,b,r,c=C)=>rod(a,b,r,r,c,far?4:8);
 function wheel(x,y,z,r){
   add('rim'+r,()=>new T.TorusGeometry(r,r*.105,far?4:7,far?12:32),x,y,z,1,1,1,C);
   ball(x,y,z,r*.21,r*.21,.107,H);
   const n=far?6:16;
   for(let i=0;i<n;i++)bar([x,y,z],[x+r*Math.sin(i*2*P/n),y+r*Math.cos(i*2*P/n),z],r*.039)
 }
 const levels=[5.54,6.84,8.15],heights=[.63,.64,.55];
 function figure(x,y,z,h,arms){
   const p=(u,v)=>[x+h*u,y+h*v,z];
   ball(...p(0,.84),.116*h,.135*h,.113*h,H);
   ball(...p(0,.56),.154*h,.23*h,.123*h);
   if(!far&&h>.4){
     oval(...p(0,.943),.118*h,.059*h,.125*h,D,6);
     oval(...p(0,.997),.065*h,.041*h,.06*h,C,6);
     oval(x,y+h*.819,z+.11*h,h*.022,h*.04,h*.026,H,5);
     rod(p(0,.232),p(0,.486),h*.186,h*.116,C,9,true);
     oval(...p(0,.472),h*.144,h*.037,h*.135,D,6);
     for(const s of [-1,1]){
       oval(x+s*h*.05,y+h*.866,z+.098*h,.033*h,.011*h,.018*h,D,5);
       oval(x+s*h*.133,y+h*.046,z+.033*h,.068*h,.04*h,.089*h,H,5);
       rod([x+s*.084*h,y+.69*h,z+.092*h],[x,y+.582*h,z+.13*h],.015*h,.015*h,H,4)
     }
   }
   for(const f of [-1,1]){
     bar(p(f*.086,.405),p(f*.138,.04),.06*h);
     bar(p(f*.106,.684),p(f*.24,arms?.94:.45),.043*h)
   }
 }
 for(const f of [-1,1]){
   const x=f*1.315;
   box(x,2.085,0,.69,4.17,.69,C);
   box(x,4.322,0,1.08,.304,.94,D);
   box(x,5.439,0,1.21,.363,.94,C);
   // 象首柱头
   for(const u of [-1,1]){
     const X=x+u*.246;
     if(gate==='west'){
       figure(X,4.44,.09,.88,true);
       ball(X,4.81,.115,.207,.168,.184);
       continue
     }
     if(gate==='south'){
       ball(X,4.86,0,.236,.421,.28);
       ball(X,5,.193,.254,.31,.22,D);
       ball(X,5.024,.326,.191,.199,.177,H);
       ball(X,4.957,.497,.116,.067,.071);
       for(const t of [-1,1]){
         bar([X+t*.123,4.47,.247],[X+t*.13,4.904,.222],.065);
         if(!far){
           ball(X+t*.075,5.05,.487,.022,.019,.022,D);
           ball(X+t*.142,5.159,.316,.048,.052,.055);
           for(let j=0;j<5;j++)ball(X+t*(.19-j*.01),5.115-.069*j,.337,.053,.071,.048)
         }
       }
       continue
     }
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
     box(x,y+1.044,0,.68,.706,.56,C);
     if(f===1)for(const u of [-.58,0,.58])box(u,y+1.066,0,.102,.699,.21,H);
     if(!far){
       if(y<6){
         ball(f*.294,y+1.015,0,.182,.133,.165);
         ball(f*.413,y+1.044,.118,.092,.095,.091);
         for(const t of [-1,1])bar([f*.294+.089*t,y+.73,.05],[f*.294+.089*t,y+.99,.05],.038);
         figure(f*.278,y+1.102,0,.298,false)
       }else figure(f*.29,y+.736,0,.635,false);
       figure(f*.817,y+.72,0,.663,false)
     }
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
     oval(...a(2.26,5.192,.23),.145,.048,.135,D,7);
     oval(...a(2.13,4.614,.219),.166,.038,.151,D,7);
     for(const t of [-1,1]){
       oval(...a(2.26+.046*t,5.121,.35),.024,.009,.012,D,5);
       oval(...a(2.26+.124*t,5.081,.25),.021,.058,.023,H,5)
     }
     for(let j=0;j<9;j++)ball(...a(1.92+j*.092,5.446+.044*(j%2),.16),.084,.106,.098)
     for(let j=0;j<5;j++){
       const y=.48+j*.81;
       for(const t of [-1,1]){
         box(x+t*.296,y,.359,.041,.79,.049,H);box(x,y+t*.385,.357,.627,.041,.044,D)
       }
       if(j===2 || (j===3 && gate==='north'))continue;
       if(j%2===0)wheel(x,y,.38,.218);
       else for(let k=0;k<8;k++)ball(x+.155*Math.sin(k*P/4),y+.176*Math.cos(k*P/4),.38,.062,.084,.042,H)
     }
   }
   if(!far){
     figure(f*.675,8.79,0,.845,false);
     bar([f*.81,9.18,.08],[f*.94,9.59,.11],.024,H);
     ball(f*.96,9.64,.114,.071,.153,.051);
     box(f*.85,.162,0,.45,.324,.64,D);
     box(f*.85,.34,0,.51,.065,.71,H);
     figure(f*.894,.371,0,1.57,false)
   }
   box(x,8.86,0,.63,.206,.53,C);
   for(const t of [-1,1])bar([x,9.08,0],[x+t*.32,9.495,0],.074);
   bar([x,8.92,0],[x,9.56,0],.075);
   ball(x,9.074,0,.174,.175,.111,H)
 }
 // 分段曲梁，端部卷纹
 for(const [i,y] of levels.entries()){
   const w=3.01-.08*i,n=far?8:32;
   const point=(j,up,z)=>{
     const u=j*2/n-1;
     return [u*w,y+.1*(1-u*u)+(up?heights[i]:0),z]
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
       const X=s*(w-.297),Y=y+heights[i]/2+.019;
       let a=[X,Y,.302];
       for(let j=1;j<=28;j++){
         const b=[X+.009*j*Math.sin(.46*j),Y+.009*j*Math.cos(.46*j),.302];
         bar(a,b,.027,H);a=b
       }
     }
     for(let j=0;j<n;j++)for(const k of [0,1])bar(point(j,k,.28),point(j+1,k,.28),.028,D);
   }
 }
 box(0,8.938,0,.79,.304,.55,D);
 wheel(0,9.644,0,.518);
 const root=finish();
 if(!far)carve(T,root,gate,levels,heights);
 return root
}
