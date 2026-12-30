import {carving,stone as S} from './carving.js';
export {views,light} from './carving.js';
export const buildFar=T=>build(T,true);
export function build(T,far=false){return lions(T,false,far)}
export function lions(T,pillar,far){
 const {capital,rings,oval,bar,mesh,flush,finish}=carving(T);
 const fine=pillar&&!far;
 if(!pillar)capital(true);
 else{
   // 圆承盘独立放在原柱座上，底面与方柱接口同宽。
   rings(far?[[0,.345/Math.cos(Math.PI/(far?8:20))],[.124,.63],[.268,.63],[.27,0]]:
     [[0,.345/Math.cos(Math.PI/(far?8:20))],[.035,.45],[.061,.615],[.079,.635],[.093,.61],[.235,.61],[.246,.637],[.27,.637],[.27,0]],far?8:20);
   flush('abacus',1);
   if(fine){
     // 单只雁沿同一切向绕盘等距旋转，不镜像。
     oval(-.022,.157,.609,.106,.039,.023,S,5);
     bar([.045,.159,.609],[.079,.211,.608],.017,.013,S,4);
     oval(.091,.21,.604,.03,.017,.017,S,4,2);
     bar([.105,.209,.606],[.143,.201,.595],.012,.001,S,3);
     mesh([-.09,.167,.619,-.153,.196,.593,-.067,.144,.619,.033,.161,.634,-.061,.142,.634,-.095,.176,.632],[0,1,2,3,4,5],S);
     flush('geese',8)
   }
 }
 const bottom=pillar?.27:.182,scale=((pillar?1.37:1.23)-bottom)/1.048;
 const h=y=>bottom+scale*(y-.182);
 const body=(x,y,z,w,b,d,n,v)=>oval(x,h(y),z,w,b*scale,d,S,n,v);
 const shape=(rows,n)=>rings(rows.map(([y,...p])=>[h(y),...p]),n);
 if(far){
   shape([[.182,.21,.209,.226],[.43,.16,.208,.254],[.846,.245,.28,.326],[1.16,.224,.235,.401],[1.23,pillar?0:.14,pillar?0:.12,.357]],5);
   for(const f of [-1,1])bar([f*.128,h(.182),.462],[f*.105,h(.72),.386],.059,.074,S,4);
   bar([0,h(1),.471],[0,h(.937),.662],.115,.066,S,4)
 }else{
   shape([[.182,.203,.209,.223],[.382,.193,.221,.21],[.63,.171,.195,.25],[.91,.199,.18,.307]],fine?8:6);
   // 弧形颈面，随高度轻微偏转波峰。所有波峰均贴合截面。
   const p=[],tri=[],steps=fine?18:10,rows=fine?5:3;
   for(let j=0;j<=rows;j++){
     const t=j/rows,y=.558+.651*t;
     const r=.147+.136*Math.sin(t*Math.PI*.94);
     for(let i=0;i<steps;i++){
       const a=i*2*Math.PI/steps+.158*Math.sin(9*t),d=r+(i%2?.017:-.006);
       p.push(d*Math.sin(a),h(y),.31+.043*t+d*.88*Math.cos(a));
       if(j){
         const b=j*steps+i,c=j*steps+(i+1)%steps;
         tri.push(b-steps,c-steps,b,b,c-steps,c)
       }
     }
   }
   if(pillar){
     const center=p.length/3;
     p.push(0,h(1.214),.353);
     for(let i=0;i<steps;i++)tri.push(center,rows*steps+i,rows*steps+(i+1)%steps)
   }
   mesh(p,tri,S,.4);
   shape([[.835,.122,.132,.449],[.961,.204,.194,.45],[1.08,.21,.201,.45],[1.181,.15,.135,.436],[1.23,0,0,.42]],fine?8:6);
   for(const f of [-1,1]){
     body(.148*f,.343,.216,.109,.151,.19,fine?6:4,3);
     shape([[.21,.065,.065,.46,.136*f],[.47,.056,.059,.416,.134*f],[.754,.079,.09,.367,.13*f]],fine?6:5);
     body(.136*f,.235,.493,.093,.053,.109,fine?6:4,3);
     body(.171*f,1.138,.42,.062,.059,.052,5,2);
     body(.054*f,.937,.606,.081,.056,.077,fine?6:4,3);
     // 杏眼两端收尖，水平上睑，眼神由凹凸投影表现。
     const q=[],faces=[];
     for(let i=0;i<=4;i++){
       const t=i/4,x=f*(.024+.112*t),z=(fine?.634:.623)-Math.max(0,Math.abs(x)-(fine?.078:.104))*(fine?.94:1.62);
       const a=Math.sin(t*Math.PI),k=3*i;
       q.push(x,h(1.041+.017*a),z,x,h(1.041),z+.019*a,x,h(1.041-.011*a),z);
       if(i>1)faces.push(k-3,k-2,k,k-2,k-1,k+1);
       if(i&&i<4)faces.push(k,k-2,k+1,k+1,k-1,k+2)
     }
     mesh(q,faces,S,.55);
   }
   body(0,.983,.634,.064,.038,.052,5,3);
   body(0,.879,.603,.112,.044,.073,5,3);
 }
 const root=finish('seated-lions');
 // 整件共用砂岩色，鬃毛与爪、雁均随同一光照变化。
 const m=root.children[0].material;
 m.vertexColors=false;m.color.setHex(S);
 if(!far){
   // 只在颈面三角形上增加细绺的法线起伏，保持同一材质与石色。
   const g=root.getObjectByName('seated-lions').geometry;
   const mask=new Float32Array(g.attributes.position.count);
   const start=(fine?8:6)*6*3;
   mask.fill(1,start,start+(fine?18*5:10*3)*6);
   g.setAttribute('mane',new T.BufferAttribute(mask,1));
   for(const obj of root.children)if(obj.geometry!==g){
     obj.geometry.setAttribute('mane',new T.BufferAttribute(new Float32Array(obj.geometry.attributes.position.count),1))
   }
   m.onBeforeCompile=s=>{
     s.vertexShader='attribute float mane; varying vec4 furP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfurP=vec4(position,mane);');
     s.fragmentShader='varying vec4 furP;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       float t=(furP.y-${h(.558).toFixed(5)})/${(.651*scale).toFixed(5)};
       float angle=atan(furP.x,furP.z-.31-.043*t);
       float groove=cos(${fine?'26.':'14.'}*(angle+.077*sin(t*12.)));
       float relief=.004*groove*smoothstep(0.,.12,t)*(1.-smoothstep(.92,1.,t));
       vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
       vec3 u=cross(dy,normal),v=cross(normal,dx);
       float det=dot(dx,u);
       vec3 delta=sign(det)*(dFdx(relief)*u+dFdy(relief)*v);
       if(furP.w>.5)normal=normalize(max(abs(det),1e-12)*normal-delta);
     `)
   };
   m.customProgramCacheKey=()=>pillar?'ashoka-waves':'south-waves'
 }
 return root
}
