import {kit,stone,wall,light as setup} from '../733-t1/kit.js';
export function light(T,s,r){
 setup(T,s,r);
 s.children.find(o=>o.isPointLight).intensity=0
}
export const views={front:[0,3,38,0,12,0,41],side:[26,12,30,0,12,0,41],eaves:[7,2.32,8,2.72,5.8,2.86,55]};
export const walls=[{minX:-3.32,maxX:3.32,minZ:-3.32,maxZ:3.32,kind:'tower'}];
export const buildFar=T=>build(T,true);
export function build(T,far=false){
 const red=0xb15031,wood=0x82432a;
 const {box,line,post,roof,add,finish}=kit(T,far,red,wood);
 box(0,.29,0,9.94,.58,9.94,stone);
 box(0,.688,0,9.59,.216,9.59,stone);
 for(let j=0;j<5;j++)box(0,.08*(5-j),5+j*.33,3.7,.16*(5-j),.35,stone);
 for(let i=0;i<5;i++){
   const w=3.15-.328*i,over=1.93-.119*i,e=[5.01,8.42,11.64,14.7,17.54][i];
   const bottom=i?[0,5.41,8.82,12.04,15.1][i]:.796,h=e-bottom,top=e-.99;
   box(0,bottom+h/2,0,2*w,h,2*w,far?red:wall);
   box(0,top,0,2*w+.59,.31,2*w+.59,wood);
   if(far){
     box(0,(bottom+top)/2,0,2*w+.02,top-bottom-.22,2*w+.02,wall);
     for(let j=0;j<4;j++){
       const a=j*Math.PI/2;
       box(Math.sin(a)*w,(bottom+top)/2,Math.cos(a)*w,w*.68,top-bottom,.14,wood,a);
       for(const f of [-1,1])box(Math.sin(a)*w+Math.cos(a)*f*w*.67,(bottom+top)/2,Math.cos(a)*w-Math.sin(a)*f*w*.67,w*.35,(top-bottom)*.46,.14,wood,a)
     }
   }
   if(!far){
     box(0,e-.268,0,2*w+1.03,.26,2*w+1.03,wood);
     for(const f of [-1,1])for(const t of [-1,1]){
       const p=w+over;
       line([f*w,top+.06,t*w],[f*p,e+.01,t*p],.216,.249,wood);
       box(f*w,top+.174,t*w,.55,.27,.55,red)
     }
     for(let side=0;side<4;side++){
       const a=side*Math.PI/2,u=Math.cos(a),v=Math.sin(a);
       function beam(x,y,z,b,H,d,c){
         box(x*u+v*z,y,z*u-x*v,b,H,d,c,a)
       }
       for(const j of [-1,-1/3,1/3,1]){
         const x=w*j;
         if(j!==1)post(x*u+w*v,bottom,w*u-x*v,.167-i*.013,h-.83,red,10);
         beam(x,top+.13,w,.46,.228,.46,red);
         for(let k=0;k<2;k++){
           const d=(k+1)*over*.333,y=top+.17+k*.342;
           beam(x,y,w+d*.5,.18,.152,d+.21,red);
           beam(x,y+.102,w+d,.78+.35*k,.159,.16,wood);
           for(const f of [-1,1])beam(x+f*(.27+.14*k),y+.209,w+d,.162,.124,.208,red)
         }
       }
       beam(0,e-.145,w+over*.69,w*2+over*1.38,.194,.192,wood);
       beam(0,bottom+.19,w+.023,w*2,.27,.16,red);
       // 底层各面为闭门；上层设小扇与竖棂。
       const height=top-bottom-.22;
       beam(0,bottom+.17+height*.5,w+.036,2*w/3,height,.12,wood);
       for(let j=-3;j<=3;j++)beam(j*w/10,bottom+.17+height*.5,w+.12,.064,height,.06,red);
       for(const f of [-1,1]){
         const x=f*w*.671;
         beam(x,bottom+.46*height+.33,w+.042,.364*w,height*.43,.109,wood);
         for(let j=-2;j<=2;j++)beam(x+j*.062*w,bottom+.46*height+.33,w+.113,.055,height*.43,.073,red)
       }
     }
   }
   roof(w+over,w+over,e,i===4?2.54:2.18-i*.081,{density:.41,rows:2,rafters:i<=1})
 }
 // 相轮为设计，九轮向上收小。最高处 25.54 米。
 const bronze=0x856035;
 const profile=[[.63,19.86],[.63,20.19],[.34,20.39],[.28,20.84],[.14,21]];
 if(far)profile.push([.46,21.16],[.29,23.83],[.102,24]);
 else for(let j=0;j<9;j++){
   const r=.527-.028*j,y=21.09+j*.33;
   profile.push([.119,y],[r,y+.055],[r,y+.127],[.119,y+.171])
 }
 profile.push([.092,24.86],[.211,25.12],[.19,25.31],[0,25.54]);
 add('finial',()=>new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),far?8:24),bronze,0,0,0);
 if(!far)for(let i=0;i<4;i++){
   box(0,24.461,0,.61,.78,.065,bronze,i*Math.PI/4)
 }
 return finish()
}
