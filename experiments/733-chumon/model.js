// 独立 B 版。只使用中门参数，模型在局部坐标，接入时移至 z=50。
import {kit,grid,light as setup} from './kit.js';
export const views={front:[0,2.35,29,0,4.07,0,33],corner:[15,3.8,19,0,4.15,0,38],under:[.51,1.98,6.18,2.57,4.39,2.33,55],door:[.23,2.04,1.19,1.97,2.14,-.73,56]};
export function light(T,s,r){setup(T,s,r)}
const X=grid([12,14,16,14,12]),x=34*.2965,z=11*.2965;
export const buildFar=T=>build(T,true);
export function build(T,far=false){
 const red=0x9a4a30,dark=0x6b3322,oak=0xa65c3a,iron=0x463328,wall=0xe4dccb,stone=0xb0a68f,grey=0x6c6d69;
 const {box,post,add,line,poly,finish}=kit(T,far,red,dark);
 const D=z+1.5,W=x+.82;
 box(0,.222,0,W*2,.696,D*2,stone);
 box(0,.568,0,W*2,.064,D*2,0xb8ae99);
 for(const f of [-1,1]){
   for(let j=0;j<3;j++)box(0,(3-j)*.1,f*(D+.18+.36*j),44*.2965,(3-j)*.2,.36,stone);
   if(!far)for(let j=-9;j<=9;j++){
     const w=W*2/19;
     box(j*w,.482,f*D,w-.012,.223,.074,stone)
   }
   box(f*x,2.79,0,.178,4.38,2*z,wall);
   box(f*(x-6*.2965),2.73,0,12*.2965,4.26,.183,wall);
   box(0,5.014,f*z,2*x+.52,.296,.28,red);
   box(f*x,2.74,0,.22,.145,2*z,dark);
   box(f*(x-6*.2965),2.74,0,12*.2965,.145,.216,dark);
   box(f*x,5.038,0,.29,.29,2*z,dark)
 }
 function dou(a,b){
   const s=Math.sign(b);
   box(a,5.201,b,.558,.22,.511,dark);
   box(a,5.344,b,1.17,.162,.265,red);
   box(a,5.37,b+s*.26,.245,.215,1.27,red);
   for(const u of [-1,0,1])box(a+.455*u,5.508,b,.235,.173,.298,oak);
   box(a,5.532,b+s*.712,.98,.177,.243,red);
   for(const u of [-1,1])box(a+.371*u,5.68,b+s*.712,.23,.132,.27,dark)
 }
 for(const a of X){
   for(const b of [-z,0,z]){
     post(a,.6,b,.25,4.32,red,far?6:12);
     if(far&&b)box(a,5.45,b+Math.sign(b)*.35,.71,.61,1.12,red);
     if(!far){
       add('foot',()=>new T.LatheGeometry([[.372,0],[.372,.11],[.325,.174],[.254,.192]].map(q=>new T.Vector2(...q)),9),stone,a,.6,b);
       if(b)dou(a,b)
     }
   }
   if(!far){
     box(a,5.24,0,.256,.74,.31,red);
     box(a,5.714,0,.226,.265,2*z+1.97,dark);
     for(const f of [-1,1]){
       box(a,6.166,f*z*.62,.251,.702,.287,red);
       box(a,6.584,f*z*.62,.358,.17,.65,oak)
     }
   }
 }
 box(0,5.37,0,x*2,1.68,.161,wall);
 box(0,4.825,0,x*2,.18,.334,dark);
 box(0,4.62,0,x*2,.319,.352,red);
 for(const sign of [-1,1]){
   if(!far)box(0,6.755,sign*z*.62,2*x+.42,.191,.229,dark);
   box(0,5.853,sign*(z+.74),2*x+3,.234,.248,red);
   box(0,5.859,sign*z,2*x+3,.235,.308,red);
   if(!far){
     for(let j=0;j<5;j++){
       const a=(X[j]+X[j+1])/2;
       box(a,5.4,sign*z,.218,.59,.205,oak);
       box(a,5.663,sign*z,.467,.15,.283,dark)
     }
   }
 }
 for(let j=1;j<4;j++){
   const mid=(X[j]+X[j+1])/2,w=X[j+1]-X[j];
   box(mid,4.347,0,w,.209,.411,dark);
   for(const s of [-1,1]){
     const a=mid+s*(w/2-.34);
     box(a,2.53,0,.18,3.86,.29,red);
     if(far){box(a,2.456,-.983,.104,3.63,1.75,oak);continue}
     for(let i=0;i<5;i++)box(a,2.456,-.279-i*.349,.101,3.632,.346,i%2?0x904830:oak);
     for(const f of [-1,1]){
       const face=a+.068*f;
       for(const h of [.91,1.85,3.09,4.026]){
         box(face,h,-.978,.046,.112,1.68,dark);
         for(const t of [-1.679,-.244])
           add('rivet',()=>new T.SphereGeometry(.033,4,2),iron,face+f*.023,h,t)
       }
     }
     for(const h of [1.12,3.8])box(a,h,-.26,.21,.092,.34,iron);
     add('pull',()=>new T.TorusGeometry(.111,.018,4,12).rotateY(Math.PI/2),iron,a-s*.113,2.11,-1.54);
     box(a-s*.073,2.22,-1.54,.061,.265,.215,iron)
   }
 }
 const U=x+1.75,V=z+1.75;
 const height=(u,t)=>5.99+2.53*t*(.65+.35*t)+.35*(1-t)*u**6;
 const pts=[],ends=[];
 for(const f of [-1,1]){
   const n=far?10:72;
   function p(u,t){return [u*U,height(u,t),f*V*(1-t)]}
   for(let j=0;j<n;j++){
     const a=j*2/n-1,b=(j+1)*2/n-1;
     for(let i=0;i<3;i++)pts.push(...p(a,i/3),...p(b,i/3),...p(b,(i+1)/3),...p(b,(i+1)/3),...p(a,(i+1)/3),...p(a,i/3));
     if(far)continue;
     const u=(a+b)/2;
     const point=p(u,0);
     const roll=add('roll',()=>{const points=[];
       for(let i=0;i<3;i++)for(let k=0;k<3;k++){
         const v=(j,t)=>[.076*Math.cos(j*Math.PI/3),height(0,t)-5.99+.076*Math.sin(j*Math.PI/3),-V*t];
         points.push(...v(k,i/3),...v(k+1,i/3),...v(k+1,(i+1)/3),...v(k+1,(i+1)/3),...v(k,(i+1)/3),...v(k,i/3))
       }
       const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.computeVertexNormals();return g
     },0x82817c,...point,1,1,1,f>0?0:Math.PI);
     // 局部 -Z 指向屋脊，瓦垄随翼角向脊线收平。
     roll.elements[9]=(point[1]-5.99)/V;
     add('cap',()=>new T.CircleGeometry(.089,8),0x65635f,point[0],point[1],point[2]+f*.006);
     if(j%2===0)line([point[0],point[1]-.177,point[2]], [point[0],6.57,1.99*f],.116,.138,oak)
   }
   for(const u of [-1,1])for(let i=0;i<3;i++){
     const a=p(u,i/3),b=p(u,(i+1)/3);
     line(a,b,.218,.286,dark);
     ends.push(...[u*x,4.9,0],...[u*x,a[1],a[2]*z/V],...[u*x,b[1],b[2]*z/V])
   }
   for(let i=-5;i<5;i++)line([U*i/5,height(i/5,0)-.105,V*f],[U*(i+1)/5,height((i+1)/5,0)-.105,V*f],.162,.153,dark)
 }
 poly('roof',pts,grey);poly('gable',ends,wall);
 box(0,8.706,0,2*U+.2,.442,.403,0x625f59);
 if(!far)for(const f of [-1,1]){
   box(f*(x+.14),6.77,0,.229,3.263,.244,dark);
   for(const s of [-1,1])line([f*(x+.18),5.28,s*z],[f*(x+.18),7.15,0],.216,.195,red);
   box(f*(x+.17),6.41,0,.207,.204,z*2);
   box(f*(U-.06),8.89,0,.254,.264,.523,grey)
 }
 return finish()
}
