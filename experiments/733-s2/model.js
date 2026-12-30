import {stone,lighting} from './stone.js';
export const light=(T,s,r)=>lighting(T,s,r,34);
export const views={front:[14,6.4,58,0,10,0,39],stairs:[-13,5.9,30,-1,4.4,19,47],far:[48,41,68,0,8,0,32]};
export const buildFar=T=>build(T,true);
export function build(T,far=false){
 const {box,rod,lathe,finish}=stone(T),A=Math.PI*2,C=0xd5b08a,H=0xdec4a5,D=0xae8060;
 const R=18.3,Y=4.72,n=far?44:112;
 lathe(0,0,0,[[R,0],[R,.28],[18.14,.39],[18.14,4.35],[R,4.46],[R,Y],[0,Y]],C,n);
 const p=[[16.32,Y],[16.32,Y+.22]];
 const rows=far?10:34;
 for(let j=1;j<=rows;j++){
   const a=Math.PI*j/(2*rows);
   p.push([16.32*Math.cos(a),Y+.22+(16.5-Y-.22)*Math.sin(a)])
 }
 lathe(0,0,0,p,C,n);
 function rail(a,b,h,r=.095){
   const start=[a[0],a[1]+h,a[2]],end=[b[0],b[1]+h,b[2]];
   rod(start,end,r,r,H,far?4:8)
 }
 function fence(a,b,w=.29){
   box(a[0],a[1]+.615,a[2],w,1.23,w,C,Math.atan2(a[0],a[2]));
   if(!far)for(const h of [.28,.57,.86])rail(a,b,h);
   rail(a,b,1.16,.138)
 }
 const N=far?54:96,pt=i=>[17.99*Math.sin(i*A/N),Y,17.99*Math.cos(i*A/N)];
 for(let i=1;i<N-1;i++)fence(pt(i),pt(i+1));
 const end=pt(N-1);box(end[0],Y+.615,end[2],.29,1.23,.29,C);
 // 南面二梯相向登临，末端共用连续的上平台。每侧首级半高。
 const u=Y/25.5;
 box(0,Y/2,19.01,2.62,Y,2.46,C);
 for(const s of [-1,1]){
   for(let j=0;j<26;j++){
     const top=(25.5-j)*u,x=s*(1.31+(j+.5)*.34);
     box(x,top/2,19.26,.34,top,1.96,C)
   }
   for(const z of [18.38,20.14]){
     const path=j=>[s*(1.31+j*.34),Y-Math.min(j,25.5)*u,z];
     for(let j=0;j<26;j+=5){
       const a=path(j),b=path(Math.min(j+5,26));
       fence(a,b,.23)
     }
     box(s*10.15,.6,z,.23,1.2,.23,C)
   }
   const entry=pt(1);
   const a=[s*entry[0],Y,entry[2]],b=[s*1.31,Y,18.38];
   rail(a,b,1.16,.138)
 }
 fence([-1.31,Y,20.14],[0,Y,20.14]);fence([0,Y,20.14],[1.31,Y,20.14]);
 // 平头方栏、刹杆与三伞
 box(0,16.55,0,6,.98,6,D);
 box(0,17.09,0,6.23,.22,6.23,H);
 for(let j=0;j<4;j++){
   const a=j*A/4;
   const point=i=>[(i-3)*Math.cos(a)+2.999*Math.sin(a),17.2,3*Math.cos(a)-(i-3)*Math.sin(a)];
   for(let i=0;i<6;i++)fence(point(i),point(i+1),.24)
 }
 lathe(0,17.2,0,[[.42,0],[.42,.43],[.229,.56],[.16,6.14],[0,6.33]],H,far?10:24);
 for(let i=0;i<3;i++){
   const r=2.13-.43*i;
   lathe(0,19.26+i*1.59,0,[[.18,0],[r,-.24],[r,-.05],[.47,.32],[.38,.48],[.18,.48]],H,far?16:48)
 }
 const root=finish();
 // 球面包石：每道灰缝按当前周长取整，交错竖缝在背面也连续。
 if(!far){
   const m=root.children[0].material,base=m.onBeforeCompile;
   m.onBeforeCompile=s=>{
     base(s);
     s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
       #include <roughnessmap_fragment>
       float radius=length(rockP.xz);
       if(rockP.z>20.215 && rockP.y<4.72){
         float row=rockP.y/.36;vec2 joint=abs(fract(vec2(rockP.x/.87+floor(row)*.5,row)+.5)-.5);
         diffuseColor.rgb*=.68+.32*smoothstep(.0,.044,min(joint.x,joint.y));
       }
       if(rockP.y<16.5 && radius<18.32 && (radius>18.08 || (rockP.y>4.76 && radius>3.))){
         float band=rockP.y<4.73?rockP.y/.36:14.+asin(clamp((rockP.y-4.94)/11.56,0.,1.))*42.;
         float row=floor(band);
         float count=band<14.?128.:max(18.,floor(110.*cos((row-13.5)/42.)));
         float cell=atan(rockP.x,rockP.z)/6.2831853*count+mod(row,2.)*.5;
         vec2 uv=vec2(cell,band),dist=abs(fract(uv+.5)-.5);
         vec2 aa=min(vec2(.35),fwidth(uv));
         vec2 seam=1.-smoothstep(vec2(.004),vec2(.018,.033)+aa*.52,dist);
         diffuseColor.rgb*=(.89+.18*speck(vec3(floor(cell),row,1.)))*(1.-.34*max(seam.x,seam.y));
       }`)
   }
 }
 return root
}
