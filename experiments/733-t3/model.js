import {kit,stone} from '../733-t1/kit.js';
import {light as setup} from '../733-t1/kit.js';
export function light(T,s,r){setup(T,s,r);const fill=s.children.find(o=>o.isPointLight);fill.position.set(0,4,8);fill.intensity=14}
export const views={front:[15,10,25,0,3,0,43],side:[-20,3.5,12,0,3.2,0,49],inside:[1.79,3.19,9.82,-1.43,3.36,5.3,69]};
export const offsets={sutra:7.5,treasure:-7.5};
export const walls=[];
function store(T,far,large,colliders){
 const k=large?1.13:1,x=3.52*k,z=3.04*k,y=1.86*k,h=3.46*k;
 const wood=large?0x8b5133:0x77503a,c=large?0xab6741:0x905b3e;
 const {post,box,line,add,roof,finish}=T?kit(T,far,0x90432c,wood):{};
 const block=(a,b,w,d,kind)=>colliders?.push({minX:a-w/2,maxX:a+w/2,minZ:b-d/2,maxZ:b+d/2,kind});
 for(let i=0;i<=3;i++)for(let j=0;j<=3;j++){
   const a=(2*i/3-1)*x,b=(2*j/3-1)*z;
   block(a,b,.45,.45,'pillar');
   if(!T)continue;
   if(!far)box(a,.107,b,.65,.214,.65,stone);
   post(a,far?0:.207,b,.195*k,y-(far?.24:.447),wood,far?4:10)
 }
 for(const f of [-1,1]){
   block(f*x,0,.32,z*2,'wall');
   block(f*(x+.81)/2,z,x-.81,.32,'wall')
 }
 block(0,-z,2*x,.32,'wall');
 if(!T)return;
 box(0,y-.158,0,2*x+.91,.316,2*z+.91,wood);
 if(!far)for(let i=0;i<4;i++){
   const u=2*i/3-1;
   box(u*x,y-.39,0,.25,.32,2*z+.87,wood);
   box(0,y-.35,u*z,2*x+.92,.26,.25,c)
 }
 // 三角形横木，平面朝内，尖角朝外。短边错半层露出井字搭接。
 function log(a,b,l,j,angle){
   const step=h/14;
   const g=()=>{
     const v=[[-.5,-.5,0],[-.5,.5,0],[-.5,0,1],[.5,-.5,0],[.5,.5,0],[.5,0,1]];
     const q=new T.BufferGeometry();
     q.setAttribute('position',new T.Float32BufferAttribute([0,1,2,3,5,4,0,3,4,4,1,0,0,2,3,2,5,3,1,4,2,2,4,5].flatMap(i=>v[i]),3));q.computeVertexNormals();return q
   };
   add('azekura',g,j%3?c:wood,a,y+(j+.5)*step,b,l,step,.27,angle)
 }
 if(far){
   for(const f of [-1,1]){
     box(f*x,y+h/2,0,.28,h,2*z,c);
     box(f*(x+.81)/2,y+h/2,z,x-.81,h,.23,c)
   }
   box(0,y+h/2,-z,2*x,h,.27,c);
   box(0,y+h-.58,z,1.62,1.16,.22,c)
 }else{
   for(let i=0;i<14;i++){
     for(const f of [-1,1]){
       log(f*x,0,2*z+.92,i+.5,f*Math.PI/2);
       if(i<10)log(f*(x+1.26)/2,z,x-.36,i,0)
     }
     if(i>=10)log(0,z,2*x+.92,i,0);
     log(0,-z,2*x+.92,i,Math.PI)
   }
   for(const f of [-1,1]){
     box(f*.904,y+h*.357,z,.204,h*.714,.53,wood);
     box(f*x,y+.066,0,.41,.132,2*z+.6,wood);
     box(f*.904,y+1.19,z-.42,.124,2.38,.83,c);
     for(const u of [.23,2.07])box(f*.828,y+u,z-.4,.074,.13,.8,wood);
     line([f*.69,.09,z+2.54],[f*.69,y,z+.36],.14,.14,wood)
   }
   for(let j=0;j<9;j++)box(0,y*(j+1)/9-.053,z+2.49-j*.245,1.52,.106,.26,c);
   for(let j=-3;j<=3;j++){
     box(j*x/3,y+h+.08,0,.164,.202,2*z+1.1,wood);
     box(0,y+h+.28,j*z/3,2*x+1.13,.22,.19,c)
   }
   for(let j=-7;j<=7;j++)box(0,y+.009,j*z/8,2*x,.02,z/8-.014,j%3?c:wood)
 }
 for(const f of [-1,1]){box(0,y+h+.204,z*f,2*x+.42,.43,.22,wood);box(x*f,y+h+.204,0,.22,.43,2*z+.42,wood)}
 box(0,y+h+.443,0,2*x+1.27,.23,2*z+1.25,wood);
 roof(x+1.29,z+1.24,y+h+.68,2.24*k,{density:.39,rows:2,rafters:!far});
 return finish()
}
export function buildStore(T,name,far=false){return store(T,far,name==='treasure')}
for(const [name,offset] of Object.entries(offsets)){
 const local=[];store(null,false,name==='treasure',local);
 for(const r of local)walls.push({...r,minZ:r.minZ+offset,maxZ:r.maxZ+offset})
}
export function build(T,far=false){
 const root=new T.Group();
 for(const [name,offset] of Object.entries(offsets)){
   const o=buildStore(T,name,far);
   for(const m of [...o.children]){m.position.z=offset;m.name=name+'-'+m.name;root.add(m)}
 }
 root.userData.dispose=()=>{root.removeFromParent();for(const m of root.children){m.material.dispose();m.geometry.dispose();m.dispose()}};
 return root
}
export const buildFar=T=>build(T,true);
