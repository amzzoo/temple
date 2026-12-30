import {grid,foot,kit,wall,stone} from './kit.js';
export function hall(T,lecture,far,walls){
 const X=grid(lecture?Array(9).fill(13):[11,13,15,16,15,13,11]);
 const Z=grid(lecture?Array(4).fill(11.4):[11,13.5,13.5,11]);
 const x=X.at(-1),z=Z.at(-1),y=lecture?.86:1,H=16*foot,base=y+H;
 const red=lecture?0x804330:0xa34731,wood=lecture?0x69402d:0x793d28;
 const {box,line,post,add,roof,finish}=T?kit(T,far,red,wood):{};
 const collision=(a,b,w,d,kind)=>walls?.push({minX:a-w/2,maxX:a+w/2,minZ:b-d/2,maxZ:b+d/2,kind});
 const W=lecture?41:36.4,D=lecture?20:23,door=lecture?z:Z[3];
 if(T){
   box(0,y*.21,0,W,.42*y,D,stone);
   box(0,y*.71,0,W-.74,.58*y,D-.74,stone);
   if(!far){
     for(let i=0;i<7;i++)box(0,y*(7-i)/14,D/2-.2+.365*i,6,y*(7-i)/7,.375,stone);
     for(const sign of [-1,1]){
       for(let j=0;j<Math.floor(W/1.1);j++){
         const n=Math.floor(W/1.1),w=(W-.72)/n;
         box((j-(n-1)/2)*w,y*.75,sign*(D/2-.34),w-.012,.45,.091,stone)
       }
       for(let j=1;j<7;j++)box(0,y*(7-j)/14,-D/2+.2-.36*j,4,y*(7-j)/7,.37,stone)
     }
   }else box(0,y*.4,D/2+.81,6,y*.8,2.2,stone)
 }
 function bracket(a,b,angle){
   const u=Math.sin(angle),v=Math.cos(angle);
   function block(h,d,w,l,t,c=red,dx=0){
     box(a+d*u+dx*v,base+h,b+d*v-dx*u,w,l,t,c,angle)
   }
   block(.102,0,.63,.25,.62,wood);
   for(let k=0;k<(lecture?1:3);k++){
     const h=.31+.362*k,d=.55*(k+1),w=1.16+.4*k;
     block(h,d*.46,.22,.18,d+.36);
     block(h+.105,d,w,.16,.21,wood);
     for(const f of [-1,0,1])block(h+.244,d,.252,.137,.27,red,f*(w/2-.136))
   }
   if(!lecture)for(let j=0;j<6;j++){
     const offset=(j-2.5)*.29;
     line([a+v*offset+u*.32,base+.31,b-u*offset+v*.32],
          [a+v*offset+u*1.46,base+1.31,b-u*offset+v*1.46],.132,.105,wood)
   }
 }
 const r=foot;
 for(const a of X)for(const b of Z){
   const front=b===z,back=b===Z[0],outer=a===X[0]||a===x;
   if(!(front||back||outer||b===door||((lecture?Math.abs(Math.abs(a)-X.at(-3))<.01:Math.abs(Math.abs(a)-X.at(-2))<.01)&&b!==0)))continue;
   collision(a,b,2*r,2*r,'pillar');
   if(!T)continue;
   post(a,y,b,r,H);
   if(!far){
     box(a,y+.082,b,.78,.164,.78,stone);
     if(front||back)bracket(a,b,front?0:Math.PI);
     if(outer)bracket(a,b,Math.sign(a)*Math.PI/2);
     if(!front&&!back&&!outer)box(a,base+.23,b,.94,.46,.74,wood)
   }
 }
 function panel(a,b,w,d,window=false){
   collision(a,b,w,d,'wall');
   if(!T)return;
   if(!window||far){box(a,y+H/2,b,w,H,d,window?wood:wall);return}
   box(a,y+.65,b,w,1.3,d,wall);
   box(a,base-.476,b,w,.952,d,wall);
   for(const h of [1.29,H-.95])box(a,y+h,b,w,.16,.27,red);
   for(let j=-8;j<=8;j++)box(a+j*w/19,y+(H+.34)/2,b,.083,H-2.24,.114,wood)
 }
 for(const f of [-1,1])panel(x*f,(door-z)/2,.195,z+door);
 for(const b of [door,-z])for(let i=1;i<X.length;i++){
   const a=(X[i-1]+X[i])/2,w=X[i]-X[i-1],front=b===door;
   if(front?Math.abs(a)>(lecture?9:10):Math.abs(a)>.01)panel(a,b,w,.18,front);
   else{
     for(const f of [-1,1])collision(a+f*(w/2-.421),b,.32,.32,'jamb');
     if(!T)continue;
     box(a,base-.445,b,w,.86,.24,wall);
     if(!far)for(const f of [-1,1]){
       const j=a+f*(w/2-.421);
       box(j,y+1.91,b,.296,3.82,.295,wood);
       box(j,base-.88,b,.34,.15,.36,red)
     }
     if(!far)box(a,base-.88,b,w,.15,.34,red)
   }
 }
 const altarZ=lecture?-2:-2.48;
 collision(0,altarZ,15.6,4.6,'altar');
 if(!T)return;
 const B=base+(lecture?.69:1.42);
 for(const f of [-1,1]){
   box(0,base-.144,f*z,2*x+.55,.32,.3,red);
   box(x*f,base-.144,0,.3,.32,2*z+.5,red);
   box(0,B,f*(z+(lecture?.55:1.65)),2*x+3.5,.29,.31,wood);
   box(f*(x+(lecture?.55:1.65)),B,0,.31,.29,2*z+3.5,wood)
 }
 if(!far){
   box(0,base+.405,-z,2*x,.89,.2,wall);
   for(const f of [-1,1])box(f*x,base+.405,(door-z)/2,.21,.89,z+door,wall);
   box(0,base+.405,door,2*x,.89,.18,wall);
   for(const f of [-1,1]){
     for(const d of [0,.53]){
       box(0,base+.23+d,f*z,2*x,.15,.34,wood);
       box(f*x,base+.23+d,0,.34,.15,2*z,wood)
     }
     const offset=lecture?1.92:2.43;
     box(0,B+.22,f*(z+offset),2*(x+offset),.22,.26,red);
     box(f*(x+offset),B+.22,0,.26,.22,2*(z+offset),red);
   }
   box(0,base-.18,door,2*x,.37,.4,red);
   for(const a of X)box(a,base+.11,0,.296,.426,2*z+.5,wood);
   // 折上天井，内侧格框升起，两侧斜向过渡。
   const ceiling=base+.86;
   box(0,ceiling+.1,0,2*x,.18,2*z,0x835439);
   if(!lecture)for(const f of [-1,1]){
     box(0,ceiling-.34,f*(z-.6),2*x,.071,1.38,0x835439,new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),f*.54));
     box(f*(x-.6),ceiling-.34,0,1.38,.071,2*z-2.4,0x835439,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-f*.54))
   }
   for(let i=-15;i<=15;i++){
     const a=i*(x-1.2)/15;
     box(a,ceiling,0,.067,.089,2*z-2.4,wood);
     for(const f of [-1,1])line([a,ceiling,f*(z-1.2)],[a,ceiling-(lecture?0:.72),f*z],.089,.086,wood)
   }
   for(let j=-7;j<=7;j++){
     const b=j*(z-1.2)/7;
     box(0,ceiling,b,2*x-2.4,.09,.072,wood);
     for(const f of [-1,1])line([f*(x-1.2),ceiling,b],[f*x,ceiling-(lecture?0:.72),b],.085,.081,wood)
   }
 }else box(0,base+.56,0,x*2+1,1.24,z*2+1,wood);
 const eave=B+.22,over=lecture?2.53:3.18;
 roof(x+over,z+over,eave,(lecture?11.94:12.59)-eave,{gable:lecture,ends:!lecture,density:lecture?.417:.332});
 box(0,y+.51,altarZ,15,1.02,4.34,red);
 if(!far){
   for(const f of [-1,1]){
     for(let i=-7;i<=7;i++){
       box(i,y+.52,altarZ+f*2.176,.83,.51,.04,wood);
       box(i,y+.52,altarZ+f*2.206,.69,.37,.024,red)
     }
     for(const h of [.23,.79])box(0,y+h,altarZ+f*2.2,15,.06,.1,0xb8814c)
   }
 }
 box(0,y+1.076,altarZ,15.6,.142,4.6,wood);
 if(!far)for(const h of [.14,.89])box(0,y+h,altarZ,15.37,.14,4.52,0xa96c3c);
 for(const i of [-1,0,1]){
   const a=i*4.99,k=i?1.62:2.07;
   add('lotus',()=>new T.LatheGeometry([[1,0],[1,.13],[.68,.28],[.64,.42],[.89,.66],[.8,.754],[0,.754]].map(v=>new T.Vector2(...v)),far?9:32),0xc38a44,a,y+1.147,altarZ,k,k,k);
   if(!far)for(let j=0;j<18;j++)for(const f of [-1,1]){
     const t=(j+.23*f)*Math.PI/9;
     const q=new T.Quaternion().setFromEuler(new T.Euler(-f*.52,t,0,'YXZ'));
     add('petal',()=>new T.SphereGeometry(1,6,4),f>0?0xe5b169:0xc68142,a+.736*k*Math.sin(t),y+1.147+(.428+.105*f)*k,altarZ+.736*k*Math.cos(t),.14*k,.087*k,.271*k,q)
   }
 }
 return finish()
}
