// 静山寺 · 嵩岳寺塔（#763）。塔的形体是 Codex 作的样件 E2，搬自 experiments/733-e2/model.js，提交 fe7ab1094218bc062435c208b2fb1552f017802d；轮廓、尺寸没有改。
// 只加了一个选项：open 为真时不放门洞里封口的暗面，由 songyue-yard.js 接上门道和塔心室。材质由 songyue-look.js 换成本场景的（旧白灰皮、灰黄砖）。以下是原档。
// 北魏嵩岳寺塔外观。实测资料、异说与插值边界见 README。米，+Z 南。
export const views={
 front:[0,18,73,0,18.4,0,33],eye:[4,1.18,34,0,15,0,56],
 side:[30,14,40,0,18,0,47],detail:[1.7,3.7,12,0,5.55,5.21,54],
 eaves:[6,22,19,0,21.5,0,38]
};
export const H=37.045, R=5.29, base=.85, belt=H/7;
// 高度锚点取王南图30的比例分析。其余檐口和半宽是设计插值，待核。
export const courses=Array.from({length:15},(_,j)=>{
 const t=j/14;
 const lip=j<=6?(2+j/3)*belt:4*belt+(6*belt+.65-4*belt)*((j-6)/8)*(1+.18*(1-(j-6)/8));
 const wall=R-.47*t-2.39*t*t;
 return {lip,wall,edge:wall+1.03-.55*t};
});
export function build(T,{open=false}={}){
 const root=new T.Group(),P=[],C=[],U=[],{sin,cos,PI,tan}=Math;
 const tau=PI*2,h=tan(PI/12),clay=0xa8825d,stone=0x977b60,trim=0xc49a70,soot=0x281e1a;
 function put(g,c,x=0,y=0,z=0,a=0){
   g.rotateY(a);g.translate(x,y,z);
   const p=g.attributes.position,n=g.attributes.normal,tint=new T.Color(c);
   for(let j=0;j<(g.index?.count??p.count);j++){
     const i=g.index?g.index.getX(j):j,X=p.getX(i),Y=p.getY(i),Z=p.getZ(i);
     const k=.91+.09*n.getY(i)-.26*Math.exp(-Y*.86);
     P.push(X,Y,Z);C.push(k*tint.r,k*tint.g,k*tint.b);
     U.push(X*n.getZ(i)-Z*n.getX(i),Y);
   }g.dispose()
 }
 function batch(name,brick){
   const g=new T.BufferGeometry();
   for(const [key,ar,n] of [['position',P,3],['color',C,3],['uv',U,2]]){g.setAttribute(key,new T.Float32BufferAttribute(ar,n));ar.length=0}
   g.computeVertexNormals();
   const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,side:T.DoubleSide});
   if(brick)m.onBeforeCompile=s=>{
     s.vertexShader='varying vec2 tile; varying vec3 wp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntile=uv; wp=position;');
     s.fragmentShader=`varying vec2 tile; varying vec3 wp;
       float rnd(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
       float field(vec2 p){vec2 k=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(rnd(k),rnd(k+vec2(1,0)),u.x),mix(rnd(k+vec2(0,1)),rnd(k+1.),u.x),u.y);}
       `+s.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       vec2 q=tile/vec2(.32,.079);
       vec2 fw=fwidth(q);
       q.x+=mod(floor(q.y),2.)*.5;
       vec2 d=abs(fract(q)-.5);
       vec2 joint=smoothstep(vec2(.478,.44)-fw*.52,vec2(.48,.461)+fw*.52,d);
       float fade=1.-smoothstep(.47,1.3,fw.y);
       float crease=max(joint.x,joint.y);
       float n=field(wp.xz*1.2+vec2(.36,.68)*wp.y);
       diffuseColor.rgb*=(.80+.37*n)*mix(1.,.74+.54*rnd(floor(q))-.4*crease,fade);
       diffuseColor.rgb+=vec3(.083,.078,.064)*smoothstep(.56,.88,n)*field(tile*8.);
       `);
   };
   const mesh=new T.Mesh(g,m);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh)
 }
 // 以内切圆半径建立正十二边形，第一面朝 +Z。
 function strip(a,A,B,D,E,c){
   const xyz=(D.every((e,i)=>e===E[i])?[A,B,D]:[A,B,D,A,D,E]).flat(),g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.computeVertexNormals();put(g,c,0,0,0,a)
 }
 function band(r0,y0,r1,y1,c){
   for(let i=0;i<12;i++)strip(i*tau/12,[-r0*h,y0,r0],[r0*h,y0,r0],[r1*h,y1,r1],[-r1*h,y1,r1],c)
 }
 function block(a,x,y,z,w,u,d,c){
   put(new T.BoxGeometry(w,u,d),c,x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a),a)
 }
 function round(a,x,y,z,profile,c,n=10){
   put(new T.LatheGeometry(profile.map(([r,k])=>new T.Vector2(r,k)),n),c,x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a),a)
 }
 const W=R*h;
 band(6.28,0,6.28,.69,stone);band(6.28,.69,6.17,base,trim);band(6.17,base,0,base,stone);
 // 入口券内收至暗面，饰券外沿向火焰尖抬升。下段素壁。
 const Y=8.53;
 for(let j=0;j<12;j++){
   const a=j*tau/12,door=j%3===0;
   if(!door){
     strip(a,[-W,base,R],[W,base,R],[W,Y,R],[-W,Y,R],clay);
   }else{
     const r=.791,y=5.96;
     for(const s of [-1,1]){
       const x=s*r;
       strip(a,[x,base,R],[s*W,base,R],[s*W,Y,R],[x,Y,R],clay);
       strip(a,[x,base,R],[x,y,R],[x,y,R-2],[x,base,R-2],stone)
     }
     for(let i=0;i<20;i++){
       const arc=(k,d,f=0)=>[d*cos(k*PI/20),y+d*sin(k*PI/20)+f*sin(k*PI/20)**9,R];
       const b=arc(i,r),e=arc(i+1,r);
       strip(a,b,e,[e[0],Y,R],[b[0],Y,R],clay);
       strip(a,b,e,[e[0],e[1],R-2],[b[0],b[1],R-2],stone)
     }
     if(!open)block(a,0,3.84,R-2.03,1.67,6.13,.06,soot)
   }
   for(const [k,w]of [[0,.13],[.14,.2],[.25,.08]]){
     for(const s of [-1,1]){
       const inner=door?1.04:0;
       block(a,s*(inner+W)*.5,belt+k,R+.042,W-inner,w,.14,trim)
     }
   }
   if(!door){
     block(a,0,6.68,R+.07,1.66,2.22,.25,stone);
     for(let k=0;k<4;k++)block(a,0,7.67+k*.108,R+.13,1.69+.14*k,.105,.35+.042*k,trim);
     block(a,0,7.41,R+.222,.72,.21,.08,0x58473a);
     block(a,0,6.35,R+.21,.78,1.18,.09,soot);
     for(const s of [-1,1])block(a,s*.61,6.39,R+.25,.19,1.49,.17,trim)
   }
 }
 batch('brickwork',true);
 // 门楣双线和火焰尖，四正向大券与八座壁龛分开。
 for(let j=0;j<12;j++){
   const a=j*tau/12,door=j%3===0,k=door?1:.49,y=door?5.96:6.9,z=door?R+.052:R+.325;
   for(let l=0;l<(door?3:1);l++)for(let i=0;i<22;i++){
     const point=(m,r,d)=>{
       const t=PI*m/22;
       return [k*r*cos(t),y+k*(r*sin(t)+(door?.77:0)*sin(t)**8),z+d];
     };
     const r=.81+l*.152;
     strip(a,point(i,r,0),point(i+1,r,0),point(i+1,r+.132,.083),point(i,r+.132,.083),l===1?stone:trim);
   }
   if(door){
     for(const s of [-1,1]){
       block(a,s*1.05,7.45,R+.08,.46,.45,.15,stone);
       put(new T.TorusGeometry(.171,.052,5,14),trim,s*1.16*cos(a)+(R+.13)*sin(a),y,(R+.13)*cos(a)-s*1.16*sin(a),a);
     }
     round(a,0,7.94,R+.08,[[.06,0],[.18,.12],[0,.49]],trim)
   }
   round(a,W,5.52,R,[[.21,0],[.16,.2],[.091,.28],[.09,2.26],[.19,2.39],[.12,2.54],[.15,2.67],[0,2.94]],trim);
 }
 // 每重檐由独立砖层做台阶，暗带留在下皮。檐间门窗仅表现凹凸节奏。
 let prev=Y,pr=R;
 for(let i=0;i<courses.length;i++){
   const {wall,edge,lip}=courses[i],gap=lip-prev,rows=i===0?15:10-Math.floor(i/3);
   const top=prev+gap*(i===0?.11:.35);
   band(pr,prev,wall,top,0x745845);
   if(i)for(let j=0;j<12;j++){
     const a=j*tau/12,w=wall*h;
     for(const s of [-1,0,1]){
       const W=w*(s?.21:.41),x=w*.59*s;
       const pane=(dx,t,d=0)=>[x+W*dx,prev+(top-prev)*t,pr+(wall-pr)*t+.028+d];
       if(s){
         strip(a,pane(-.49,.055),pane(.49,.055),pane(.49,.87),pane(-.49,.87),0x352720);
         for(const dx of [-.18,.18])strip(a,pane(dx-.043,.06,.012),pane(dx+.043,.06,.012),pane(dx+.043,.87,.012),pane(dx-.043,.87,.012),clay);
       }else{
         strip(a,pane(-.5,.01),pane(.5,.01),pane(.5,.61),pane(-.5,.61),soot);
         for(let k=0;k<6;k++){
           const pt=(q,r)=>pane(r*cos(q*PI/6),.61+.67*r*sin(q*PI/6));
           strip(a,pt(k,.5),pt(k+1,.5),pane(0,.61),pane(0,.61),soot);
           strip(a,pt(k,.5),pt(k+1,.5),pt(k+1,.575),pt(k,.575),trim)
         }
         strip(a,pane(-.024,0,.012),pane(.024,0,.012),pane(.024,.79,.012),pane(-.024,.79,.012),clay)
       }
     }
   }
   for(let j=0;j<rows;j++){
     const f=j/rows,g=(j+1)/rows,r=wall+(edge-wall)*f**1.4,b=wall+(edge-wall)*g**1.4;
     const y=top+f*(lip-top);
     band(r,y,b,y,0x72543e);band(b,y,b,top+g*(lip-top),j%2?0xb9926a:0xb08963)
   }
   band(edge,lip,edge,lip+.113,trim);
   band(edge,lip+.113,wall-.036,lip+.23,0x796550);
   pr=wall-.036;prev=lip+.23
 }
 band(pr,prev,0,prev,stone);
 const scale=(H-prev)/4.3;
 const finial=(pts,c)=>round(0,0,prev,0,pts.map(([r,y])=>[r,y*scale]),c,20);
 finial([[1.54,0],[1.52,.21],[1.23,.32],[1.07,.72],[.73,.96],[.62,1.28],[.89,1.51],[.9,1.73],[.42,1.95],[.18,3.87]],stone);
 for(let i=0;i<7;i++){
   const r=1.04-.09*i,y=1.89+.256*i;
   finial([[.24,y],[r,y+.074],[r,y+.16],[.21,y+.21]],trim)
 }
 finial([[.21,3.55],[.38,3.93],[.29,4.12],[0,4.3]],stone);
 batch('cornices',false);
 root.userData.dispose=()=>{root.removeFromParent();for(const m of root.children){m.geometry.dispose();m.material.dispose()}};
 return root
}
