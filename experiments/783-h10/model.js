// Additive detail for main's southGate. World coordinates, no base mesh duplication.
export const views={full:[17,10,292,0,27,205,41],inside:[-.98,1.65,212,.45,15,203,81],near:[3.58,1.62,211.92,5.09,1.89,211.19,68],middle:[17,10,292,0,27,205,41],original:[17,10,292,0,27,205,41]};
export const buildHero=T=>detail(T,true),build=T=>detail(T,false),buildFar=T=>{const g=new T.Group();g.userData.dispose=()=>g.removeFromParent();return g};
function detail(T,high){
 const gold=0xe4a94b,light=0xffda87,bronze=0x9e5328,silver=0xffefd1,blue=0x234567,jade=0x177e78,red=0x92392a;
 const p=[],c=[],tau=2*Math.PI;
 const root=new T.Group(),rgb=new Map();
 function tri(color,a,b,d){
   if(!rgb.has(color))rgb.set(color,new T.Color(color).toArray());
   const m=rgb.get(color);p.push(...a,...b,...d);c.push(...m,...m,...m)
 }
 const quad=(color,a,b,d,e)=>{tri(color,a,b,d);tri(color,a,d,e)};
 // Local u horizontal, v vertical, w outward from the old surface.
 function face(x,y,z,nx,nz){
   const pt=(u,v,w)=>[x+nz*u+nx*w,y+v,z-nx*u+nz*w];
   function plate(u,v,width,height,color,h=.036,angle=0,base=.001,round=high){
     const co=Math.cos(angle),si=Math.sin(angle),a=width/2,b=height/2;
     const q=(i,j,k)=>pt(u+co*i-si*j,v+si*i+co*j,k);
     if(!round){
       const r=h*.7;
       quad(color,q(-a,-b,r),q(a,-b,r),q(a,b,r),q(-a,b,r));return
     }
     const t=Math.min(a*.24,b*.24,.014,(h-base)*.45);
     function path(m,k){
       const i=a-m,j=b-m,r=t*1.25;
       return [[-i+r,-j],[i-r,-j],[i,-j+r],[i,j-r],[i-r,j],[-i+r,j],[-i,j-r],[-i,-j+r]].map(([g,f])=>q(g,f,k))
     }
     const back=path(0,base),rim=path(0,h-t),front=path(t,h);
     for(let i=0;i<8;i++){
       const j=(i+1)%8;
       quad(color,back[i],back[j],rim[j],rim[i]);quad(color,rim[i],rim[j],front[j],front[i])
     }
     for(let i=1;i<7;i++)tri(color,front[0],front[i],front[i+1])
   }
   function boss(u,v,r,h,color=light,base=.012){
     const n=high?10:5;
     const q=(i,r,k)=>pt(u+r*Math.cos(tau*i/n),v+r*Math.sin(tau*i/n),k);
     for(let i=0;i<n;i++){
       if(high)quad(gold,q(i,r,base),q(i+1,r,base),q(i+1,r*.76,h*.82),q(i,r*.76,h*.82));
       const k=high?h*.82:base,s=high?r*.76:r;
       tri(color,q(i,s,k),q(i+1,s,k),pt(u,v,h))
     }
   }
   function collar(u,v,r,base=.022){
     const n=20;
     for(let i=0;i<n;i++){
       const ring=(i,d,h)=>pt(u+r*d*Math.cos(tau*i/n),v+r*d*Math.sin(tau*i/n),h);
       quad(bronze,ring(i,1,base),ring(i+1,1,base),ring(i+1,.85,.028),ring(i,.85,.028));
       quad(light,ring(i,.85,.028),ring(i+1,.85,.028),ring(i+1,.57,.024),ring(i,.57,.024))
     }
   }
   function flower(u,v,r){
     const n=high?12:8;
     for(let j=0;j<n;j++){
       const a=j*tau/n;
       const q=(d,f,h)=>pt(u+r*d*Math.sin(a+f),v+r*d*Math.cos(a+f),h);
       const b=q(.14,0,.017),e=q(1,0,.02),mid=q(.61,0,.042);
       for(const f of [-1,1]){
         const s=q(.62,f*2.73/n,.019);
         tri(j%2?light:silver,b,s,mid);tri(j%2?gold:light,s,e,mid)
       }
     }
     boss(u,v,r*.235,.046,jade,.018)
   }
   function arch(u,v,r,h,w,color,n){
     let prev;
     for(let i=0;i<=n;i++){
       const a=Math.PI*i/n;
       const point=(d,k)=>pt(u+(r+d)*Math.cos(a),v+(h+d)*Math.sin(a),k);
       const row=high?[point(0,0),point(.02,.034),point(w-.02,.034),point(w,.001)]:[point(.01,.01),point(w,.01)];
       if(prev)for(let j=1;j<row.length;j++)quad(j===2?color:light,prev[j-1],prev[j],row[j],row[j-1]);
       prev=row
     }
   }
   return {plate,boss,collar,flower,arch,pt}
 }
 for(const side of [-1,1]){
   const z=side===1?214:196;
   const front=face(0,0,z+side*.9,0,side);
   // Match the original seven chords per half, including the outward spring.
   for(const f of [-1,1]){
     const R=4.575,t=-Math.acos(4.5/R);
     let last;
     for(let i=0;i<=14;i++){
       const a=t+(Math.PI/2-t)*i/14;
       const row=[.085,.14,.36,.45,.67,.76].map((d,k)=>front.pt(f*(R+d)*Math.cos(a),18-R+(R+d)*Math.sin(a),[.002,.035,.046,.013,.037,.002][k]));
       if(last)for(let j=1;j<row.length;j++)quad([0,gold,silver,gold,light,bronze][j],last[j-1],row[j-1],row[j],last[j]);
       last=row
     }
     for(const [offset,width,color] of [[.221,.252,silver],[.55,.237,light]])front.plate(f*(4.5+offset),6.295,width,12.59,color);
     const pier=face(11.04*f,0,z+side*4.2,0,side);
     for(const [y,h] of [[5.15,6.91],[15.45,6.95]]){
       pier.arch(0,y+h,1.47,1.52,.206,light,high?22:10);
       for(const d of [-1,1])pier.plate(d*1.57,y+h*.5,.2,h,gold);
       pier.plate(0,y,3.45,.18,light);
       pier.flower(0,y+h+2.6,.71)
     }
     for(const y of [1.14,2.24,25.67,29.45,30.42])pier.plate(0,y,7.72,.13,light);
     for(const d of [-1,1]){
       pier.plate(d*3.45,13.91,.19,22.86,light);
       if(high)for(let i=0;i<10;i++)pier.plate(d*2.53,3.36+i*2.24,1.5,.028,bronze,.012)
     }
   }
   front.plate(0,22.91,12.24,2.85,blue,.012);
   for(let j=-2;j<=2;j++)front.flower(j*2.74,22.91,j===0?1.19:.83);
   for(const y of [21.46,24.36,26.12,28.92])front.plate(0,y,13.84,.16,gold);
   // Stepped brackets are tucked under the two existing soffits.
   for(const [y,w,d] of [[38.13,12.18,2.25],[48.0945,10.8555,1.434]]){
     const a=face(0,0,z+side*d,0,side);
     for(let j=0;j<3;j++){
       const e=face(0,0,z+side*(d-j*.24),0,side);
       e.plate(0,y-.08-j*.12,w*2-j*.77,.147,[gold,red,light][j],.032,0,-.255,true)
     }
     for(let j=-6;j<=6;j++){
       const u=j*w/7;
       a.plate(u,y-.43,.16,.58,j%2?bronze:gold,.009,0,-3.5,true)
     }
   }
   const rail=face(0,0,z+side*2.85,0,side);
   for(let j=-8;j<=8;j++)rail.plate(j*1.36,33.13,.094,.855,light,.032,0,-.085,true);
   for(let j=0;j<2;j++)rail.plate(0,32.98+j*.53,21.94,.094,gold,.041,0,-.08,true)
 }
 // Each open silver leaf rests against a recess, outside x = ±4.5.
 for(const f of [-1,1])for(let i=0;i<3;i++){
   const z=199+6*i;
   const a=face(5.1*f,0,z,-f,0);
   for(const y of [.27,.52,5.08,9.99,11.95])a.plate(0,y,5.06,.107,light);
   for(const u of [-2.42,2.42])a.plate(u,6,.138,11.85,gold);
   if(i===1){
     a.arch(0,3.93,1.63,1.62,.109,light,high?24:10);
     for(const u of [-1.69,1.69])a.plate(u,2.296,.105,3.268,gold);
     if(high)for(const u of [-2.12,2.12])for(let j=0;j<10;j++)a.plate(u,.89+j*.46,.283,.283,j%2?jade:gold,.026,.785);
   }else{
     for(const s of [-1,1]){
       const u=s*1.146;
       a.plate(u,5.19,2.283,9.15,silver,.012);
       for(const d of [-1,1])a.plate(u+d*1.043,5.19,.143,9.15,gold,.026);
       for(let j=0;j<5;j++){
         const y=1.55+1.816*j;
         a.plate(u,y,1.823,1.558,j%2?0xd3c6af:0xe7ddc7,.021);
         for(let k=-1;k<=1;k++){
           if(high)a.collar(u+k*.612,y,.152);
           a.boss(u+k*.612,y,.103,.045,light,.022)
         }
         if(high)for(const d of [-1,1]){
           const cy=y+d*.421;
           for(let k=-3;k<=3;k++){
             const x=u+k*.191;
             const pt=(r,t,h)=>a.pt(x+r,cy+t,h);
             const pts=[pt(-.095,0,.022),pt(0,-.095,.022),pt(.095,0,.022),pt(0,.095,.022)];
             for(let t=0;t<4;t++)tri(t%2?0xbfb298:0xe8d9b9,pts[t],pts[(t+1)%4],pt(0,0,.037))
           }
           for(const t of [-1,1])a.plate(u,cy+t*.122,1.55,.018,gold,.03,0,.021)
         }
         if(high)for(const q of [-1,1]){
           a.plate(u,y+q*.679,1.68,.047,light,.032);
           a.plate(u+q*.814,y,.05,1.319,light,.032)
         }
       }
       a.flower(u,10.84,.592)
     }
   }
   if(high)for(let j=0;j<7;j++)a.boss((j-3)*.62,12.19,.082,.045)
 }
 // Gold inlay on the arch reveals. All relief goes along Z, never into the opening.
 for(const z of [196.45,202,208,213.55])for(const f of [-1,1])for(const side of [-1,1]){
   if((z===196.45&&side===-1)||(z===213.55&&side===1))continue;
   const a=face(4.8*f,0,z+.45*side,0,side);
   if(high)for(let i=0;i<9;i++){
     const y=.66+i*1.39;
     a.collar(0,y,.202,.001);
     for(const d of [-1,1])a.plate(0,y+d*.371,.14,.14,i%2?gold:silver,.03,.785)
   }
   for(const u of [-.22,.22])a.plate(u,6.3,.042,12.58,gold,.019);
   for(let j=0;j<9;j++)a.boss(0,.66+j*1.39,.138,.042,j%2?jade:light,.003)
 }
 const g=new T.BufferGeometry();
 for(const [key,data] of [['position',p],['color',c]])g.setAttribute(key,new T.Float32BufferAttribute(data,3));
 g.computeVertexNormals();g.computeBoundingBox();
 const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.34,roughness:.37,side:T.DoubleSide});
 const mesh=new T.Mesh(g,mat);mesh.name=high?'south-gate-carving':'south-gate-trim';root.add(mesh);
 root.userData.dispose=()=>{root.removeFromParent();g.dispose();mat.dispose()};
 return root
}
