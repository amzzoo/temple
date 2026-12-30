import {workshop} from './kit.js';
export const views={
 front:[-3.8,10.8,28,0,5,0,38],
 pool:[-6.96,4.88,3.9,-4.4,4.3,-.5,65],
 falls:[-5.52,1.18,8.98,-2.31,2.26,4.83,63]
};
export function light(T,s,r){
 s.background=new T.Color(0xc9dce2);s.fog=new T.FogExp2(0xd8e4df,.012);
 const sun=new T.DirectionalLight(0xffeac1,2.18);
 sun.position.set(-11,21,14);s.add(sun,new T.HemisphereLight(0xfff6eb,0xc6e3f6,1.56));
 if(r){
   r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
   sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
   Object.assign(sun.shadow.camera,{left:-18,right:18,bottom:-12,top:17,near:1,far:70});
   sun.shadow.normalBias=.018;sun.shadow.bias=-.0002
 }
}
export function build(T){
 const {put,box,lathe,leaf,rod,batch,finish,rand,sin,cos,A}=workshop(T);
 const red=0x8d3b24,wood=0xae673f,dark=0x583626,tile=0x48505a,stone=0xa49c87;
 function rock(x,y,z,w,h,d,c,detail=0){
   const g=new T.DodecahedronGeometry(1,detail),p=g.attributes.position;
   for(let i=0;i<p.count;i++){
     const u=p.getX(i),v=p.getY(i),t=p.getZ(i),q=1+.08*sin(7*u+3*t+v*6+x);
     p.setXYZ(i,w*(q*u+.16*v),h*(v*q+.11*t),d*t*q)
   }
   g.computeVertexNormals();put(g,c,x,y,z,0,.24*sin(x))
 }
 const X=-2.5;
 // 北高南低，两级台地，池口前留出水槽。
 box(0,-.47,0,24,.88,18,0x6b7352);
 box(0,1.34,-2.32,23.5,2.78,13.25,0x86815e);
 box(0,3.63,-6.98,23.5,2.63,4,0x647449);
 for(let i=0;i<26;i++){
   const x=-11.6+i*.92;
   rock(x,3.41,-5.24,.95,1.58,.82,i%2?0x696d51:0x81846a);
   if(Math.abs(x-X)<1.37)continue;
   rock(x,1.18,4.29,.8+rand()*.42,1.5+rand()*.28,.76+rand()*.6,i%3?0x646555:0x747767);
   rock(x,.12,5.36,.64+rand(),rand()*.6+.13,.48+rand()*.68,0x686c55)
 }
 for(let i=0;i<45;i++){
   const x=i<22?-10+rand()*3:9.5+rand()*2;
   rock(x,2.82,rand()*8-4,.65+rand(),rand()*1.18,.46+rand(),i%2?0x929386:0x656958)
 }
 for(let i=0;i<23;i++){
   const x=-11+rand()*21,z=-6-rand()*2,h=1+rand()*2.4;
   rod([x,4.7,z],[x+.28,5+h,z],.16,.084,dark,6);
   for(let j=0;j<3;j++)rock(x+.28+sin(j*4)*.76,h+5+j*.39,z+.44*cos(j*4),1.38,.73,1.11,[0x3d5637,0x506839,0x748342][j])
 }
 for(let i=0;i<52;i++){
   const x=-10+rand()*20;if(Math.abs(x-X)<1.7)continue;
   for(let j=0;j<5;j++)leaf(x,2.91,3.78+sin(i)*.23,.059,.38,.05,0x869047,.79,j*A/5,4)
 }
 for(let j=0;j<32;j++){
   const x=-11+22*rand();
   if(Math.abs(x-X)<1.22)continue;
   rock(x,2.28+rand()*.36,4.74,.29+.55*rand(),.28,.48,0x637440)
 }
 batch('slope',0,.93);
 const cx=4.75,cz=-1.45;
 box(cx,2.94,cz,8.25,.46,5.88,stone,.08);
 for(const level of [0,1]){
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
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();put(g,tile,0,0,0);
   if(level)box(cx,y+3.36+H,cz,(W-D)*2+.35,.22,.26,tile)
 }
 for(let j=0;j<3;j++)box(cx,2.74+.07*(3-j),1.67+j*.31,2.6,.14*(3-j),.31,stone);
 for(let i=0;i<5;i++)box(1.65+.57*i,2.755,2.63-.11*i,.55,.08,.82,stone);
 batch('tower',0,.8);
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
   box(X+3.14*sin(a),3.05,Z+3.14*cos(a),.617,.67,.38,i%3?0xb8b49c:0xc6c6ac,.037,a)
 }
 for(const s of [-1,1]){
   box(X+s*.743,3.05,4.49,.31,.65,1.09,stone,.04);
   box(X+s*.76,1.65,4.42,.43,3.12,.54,0x75786c);
   for(let j=0;j<6;j++)rock(X+s*(1.24+rand()*.38),.23+j*.44,4.81,.51,.56,.49,0x747763)
 }
 box(X,2.96,4.52,1.26,.43,.89,stone);
 for(let i=0;i<13;i++){
   const a=(i-6)*.27;
   rock(X+2.94*sin(a),.18,5.43+2.15*cos(a),.72,.26+rand()*.33,.48,i%2?0x747766:0x979582)
 }
 batch('bamboo',0,.82);
 // 水面用薄片；竹口与池口的水迹按自由落体参数采样。
 function surface(x,y,z,w,d,c){
   put(new T.CircleGeometry(1,48).rotateX(-Math.PI/2).scale(w,1,d),c,x,y,z)
 }
 surface(X,3.245,Z,3.04,3.04,0x358e85);
 surface(X,.27,5.67,2.92,1.93,0x377979);
 box(X,3.221,4.56,1.2,.05,.95,0x6fc2ae);
 const jet=t=>[-3.73+.49*t,4.33-.07*t-1.018*t*t,.14+.46*t];
 for(let i=0;i<14;i++)rod(jet(i/14),jet((i+1)/14),.116-.004*i,.112-.004*i,0xafe9e3,8);
 for(let i=0;i<32;i++){
   const x=X+(i-15.5)*.037;
   const v=.77+.08*sin(i*1.4)+.058*rand(),w=.027+.017*rand();
   const path=t=>[x+(x-X)*.21*t+.024*sin(t*5+i)*t,3.247-3*t*t,5.024+v*t+.045*sin(i*7)*t];
   for(let j=0;j<9;j++)rod(path(j/9),path((j+1)/9),w,w*.91,[0x9ddad7,0x86cecd,0x93d0ce,0xc9f5eb][Math.floor(rand()*4)],5)
 }
 batch('water',.05,.24);
 for(const [x,y,z,w] of [[-3.24,3.26,.6,.56],[X,.298,5.85,1.33]]){
   for(let j=1;j<=3;j++)put(new T.TorusGeometry(w*j*.4,.013,4,32).rotateX(Math.PI/2).scale(1,1,.73),0x98d9ca,x,y,z);
   for(let j=0;j<45;j++)leaf(x+w*(rand()-.5),y+rand()*.105,z+rand()*.26-.13,.083,.072,.087,0xdafaf1,0,0,4)
 }
 for(let i=0;i<38;i++){
   const x=X+rand()*4.5-2.25,z=Z+rand()*3.54-1.77;
   leaf(x,3.255,z,.04+rand()*.22,.006,.012,0x72b8a4,0,rand()*.3,4)
 }
 for(let i=0;i<54;i++){
   const x=X+1.83*(rand()-.5),y=.31+.61*rand()**3;
   leaf(x,y,5.92+.38*rand(),.038,.072,.043,0xe0fff7,.7,0,4)
 }
 batch('foam',0,.62);
 return finish()
}
