import {carving,stone as S,lightStone as L,ochre as O,shade as D} from './carving.js';
export {light} from './carving.js';
export const views={front:[.74,.71,2.56,.61,.68,0,36],side:[2.32,.29,1.84,.62,.69,0,39],far:[2.1,1.5,5,.61,.68,0,22]};
export const buildFar=T=>build(T,true);
export function build(T,far=false){
 const {rings,oval,bar,box,mesh,finish}=carving(T);
 function complete(){
   const root=finish('yakshi',1);
   const m=root.children[0].material;
   m.vertexColors=false;m.color.setHex(S);
   return root
 }
 // 沿曲线平行搬移截面，避免分段圆柱在关节留下折口。
 function sweep(points,radii,steps,sides){
   const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
   const g=new T.TubeGeometry(curve,steps,1,sides,false);
   const {position,normal}=g.attributes;
   for(let i=0;i<=steps;i++){
     const t=i/steps,center=curve.getPointAt(t);
     const u=curve.getUtoTmapping(t)*(radii.length-1);
     const k=Math.min(Math.floor(u),radii.length-2);
     const radius=T.MathUtils.lerp(radii[k],radii[k+1],u-k);
     for(let j=0;j<=sides;j++){
       const a=i*(sides+1)+j;
       const p=new T.Vector3().fromBufferAttribute(normal,a).multiplyScalar(radius).add(center);
       position.setXYZ(a,p.x,p.y,p.z)
     }
   }
   const vertices=[];
   for(let i=0;i<position.count;i++)if(i%(sides+1)!==sides)
     vertices.push(position.getX(i),position.getY(i),position.getZ(i));
   const indices=Array.from(g.index.array,i=>Math.floor(i/(sides+1))*sides+i%(sides+1)%sides);
   mesh(vertices,indices,S);g.dispose()
 }
 const n=far?4:9;
 const limb=(a,b,r,t,c=S)=>bar(a,b,r,t,c,n);
 box(0,.041,0,.26,.082,.34,O);
 box(1.11,1.325,0,.48,.09,.35,O);
 const trunk=[[0,.101,0],[.205,.249,-.038],[.291,.56,-.09],[.317,.903,-.104],[.556,1.177,-.071],[.994,1.293,-.036]];
 if(!far)sweep(trunk,[.116,.104,.093,.08,.068,.057],13,9);
 else for(let i=0;i<5;i++)limb(trunk[i],trunk[i+1],.116-.012*i,.105-.012*i,O);
 limb([.23,.354,-.056],[.49,.318,.047],.109,.065);
 limb([.347,.93,-.103],[.12,1.203,-.03],.056,.026,O);
 limb([.51,1.14,-.077],[.84,1.092,-.08],.062,.027,O);
 limb([.769,1.231,-.05],[1.139,1.241,-.063],.046,.028,O);
 limb([.81,1.253,-.04],[.978,1.23,.054],.038,.029,O);
 const dress=[[.323,0,0,.054,.411],[.327,.138,.112,.054,.411],[.478,.088,.076,.062,.501],[.687,.118,.088,.05,.62],[.782,.076,.066,.04,.608],[.941,.137,.079,.048,.557],[.986,.05,.046,.052,.56]];
 const cubic=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
 const sample=t=>{
   const i=Math.min(Math.floor(t),dress.length-2);
   return dress[i].map((v,j)=>cubic(dress[i-1]?.[j]??v,v,dress[i+1][j],dress[i+2]?.[j]??dress[i+1][j],t-i))
 };
 const folds=Array.from({length:7},(_,i)=>sample(1+i*.5));
 rings(far?dress:[dress[0],...folds,sample(4.5),sample(5),sample(5.5),dress[6]],far?6:14,S);
 const high=[[.645,.912,.041],[.807,1.036,.063],[.935,1.234,.042]];
 const low=[[.449,.919,.04],[.376,.769,.083],[.535,.693,.15]];
 for(const [a,b,c] of [high,low]){
   if(far){limb(a,b,.048,.036);limb(b,c,.037,.023,L)}
   else sweep([a,b,c],[.052,.038,.024],6,8)
 }
 oval(.566,1.051,.081,.076,.093,.077,L,far?5:14,far?3:7);
 if(far){
   for(const [x,y] of [[.195,1.19],[.524,1.207],[.838,1.153]])oval(x,y,-.052,.201,.106,.109,O,5,3);
   return complete()
 }

 for(const [a,b,c] of [high,low]){
   oval(...a,.056,.057,.058,S);

   oval(...c,.036,.047,.034,L);
   for(const t of [.72,.81])oval(...b.map((v,i)=>v+(c[i]-v)*t),.033,.033,.033,O,5)
 }
 // 长衣下缘、褶线与斜披帛。
 for(let j=-2;j<=2;j++){
   const path=folds.map(([y,w,d,z,x])=>[x+j*w*.31,y,z+d*Math.sqrt(1-(j*.31)**2)]);
   sweep(path,[.007,.007,.006,.006,.005,.005,.003],6,4)
 }
 for(const y of [.345,.369,.765]){
   const base=y>.7?.61:.416+(y-.345)*.7;
   rings([[y,y>.7?.09:.139,y>.7?.078:.116,.051,base],[y+.016,y>.7?.089:.136,y>.7?.077:.114,.052,base+.003]],12,O)
 }
 for(let j=0;j<3;j++)bar([.444+j*.015,.932,.111],[.685,.772+j*.015,.124],.014,.014,j===1?O:L,6);
 oval(.53,1.101,.057,.086,.067,.084,O,9,4);
 oval(.477,1.112,.028,.063,.057,.063,O,7);
 oval(.574,1.117,.085,.079,.025,.078,S,8);
 oval(.567,1.053,.156,.011,.019,.012,L,6);
 for(const f of [-1,1]){
   oval(.566+f*.029,1.073,.15,.015,.004,.006,D,5);
   oval(.566+f*.078,1.022,.089,.013,.031,.013,O,6);
   bar([.566+f*.057,.962,.108],[.565,.891,.14],.008,.008,L)
 }
 bar([.551,1.018,.15],[.583,1.018,.15],.003,.003,O,6);
 for(let i=0;i<4;i++){
   const x=[.133,.394,.679,1.131][i],y=[1.195,1.212,1.223,1.233][i];
   if(i>=2)bar([x,y,-.066],[x+.106,1.246,-.061],.02,.034,O,6);
   for(let j=0;j<5;j++){
     const a=(j-2)*.61;
     const g=[x+.14*Math.sin(a),y-.145*Math.cos(a),-.07+.036*Math.sin(i+j)];
     const start=[x,y,-.066],mid=g.map((v,k)=>(v+start[k])*.5);
     bar(start,mid,.009,.035,O,4);bar(mid,g,.035,.001,S,4)
   }
   oval(x+.043,y-.117,.001,.037,.065,.039,S,7,4);
   bar([x,y,-.061],[x+.043,y-.102,.001],.009,.009,O,5)
 }
 for(let i=0;i<3;i++)bar([.919+i*.013,1.219,.062],[.922+i*.013,1.255,.071],.007,.006,L,5);
 for(const f of [-1,1]){
   oval(.4+.065*f,.321,.119,.041,.028,.075,L);
   bar([.41+f*.064,.37,.123],[.45+f*.074,.433,.121],.009,.007,O,6)
 }
 bar([.379,1.21,-.063],[.561,1.173,-.076],.025,.036,O,6);
 return complete()
}
