// 每格以 800×100 或 100×130 设计。灰度为浅浮雕高度，不依赖外部图像。
function sculpt(c){
 const ink=v=>'rgb('+[v,v,v].join(',')+')';
 c.lineCap=c.lineJoin='round';
 function path(d,v=160,w=0){
   const p=new Path2D(d);
   if(w){c.lineWidth=w;c.strokeStyle=ink(v);c.stroke(p)}
   else{c.fillStyle=ink(v);c.fill(p)}
 }
 function ell(x,y,a,b,v=185,angle=0){
   c.beginPath();c.ellipse(x,y,a,b,angle,0,Math.PI*2);c.fillStyle=ink(v);c.fill()
 }
 function at(x,y,s,fn,flip=1){
   c.save();c.translate(x,y);c.scale(s*flip,s);fn();c.restore()
 }
 function lotus(){
   for(let i=-3;i<=3;i++)ell(i*4,0,3,9,175+6*i,-i*.38);
   path('M-17 6 Q0 10 17 6',230,2)
 }
 function seat(){
   path('M-18 0H18L15 4H12V10H16V13H-16V10H-12V4H-15Z',185);
   path('M-16 3H16M-13 10H13',100,1.5);
   for(const x of [-8,0,8])ell(x,7,2,2,234)
 }
 function parasol(){
   path('M0 0V-46',161,2.6);
   path('M-23 -37Q0 -52 23 -37Z',218);
   path('M-23 -36H23M0 -45V-49',177,2);
   for(const x of [-20,-10,0,10,20])ell(x,-34,1,2,196)
 }
 function tree(){
   path('M-7 0Q-1 -12 -4 -41H4Q0 -16 7 0Z',180);
   for(let j=-2;j<=2;j++)path('M0 -15 Q'+j*8+' -26 '+j*10+' -40',148,3);
   for(let i=0;i<24;i++){
     const t=i*2.4,r=Math.sqrt(i/24);
     ell(25*r*Math.cos(t),-43+16*r*Math.sin(t),5.7,8.2,140+19*(i%5),t)
   }
   path('M-2 -2L0 -33',115,1.7)
 }
 function shrine(){
   path('M-29 0V-9Q-28 -35 0 -36Q28 -35 29 -9V0Z',165);
   path('M-33 0H33M-29 -8H29M-9 -37H9M-8 -42H8M0 -42V-60M-13 -51H13M-9 -56H9',222,3);
   for(let i=-4;i<=4;i++)path('M'+i*6+' -8v8',125,1.6)
 }
 function person(){
   ell(0,-37,5.7,6.6,208);ell(-2,-43,3.6,2.7,133);
   path('M-5 -30Q-8 -23 -4 -17L-7 -3H6L4 -16Q10 -32 -5 -30Z',180);
   path('M-4 -28L3 -19L13 -28M-4 -14L3 -9M-5 -6L3 -3',230,2.6);
   path('M-4 -1H8',150,3)
 }
 function elephant(){
   ell(-7,-24,24,16,165);ell(14,-26,12,13,203);
   for(const x of [-22,-13,2,10])path('M'+x+' -21v20',170,6);
   path('M21 -26 Q27 -19 27 -7 Q34 1 36 -12',199,5);
   path('M20 -20 Q29 -14 34 -17',232,2);
   path('M-26 -32Q-36 -26 -33 -9',134,2);
   ell(8,-28,7,9,142);ell(19,-29,1.5,1.5,67)
 }
 function deer(){
   ell(0,-16,15,6,182);ell(18,-29,7,3.6,201);
   path('M-11 -16L-15 -2M-6 -14L-3 -1M9 -14L6 -2M11 -14L16 -2M-11 -17L-18 -24',191,2.4);
   path('M10 -15L16 -28',182,5);
   path('M16 -30L9 -39L8 -46M12 -36L16 -44M19 -31L22 -43',166,1.8)
 }
 function horse(){
   path('M-24 -38Q-39 -34 -43 -11Q-39 -17 -33 -14L-23 -32Z',135);
   path('M-23 -27L-33 -13L-28 -2M-13 -26L-20 -12L-13 -3M15 -26L25 -21L20 -7M10 -26L8 -12L16 -2',173,4.4);
   ell(-4,-32,24,10,190);
   path('M8 -29Q9 -52 23 -54L34 -41L31 -37L21 -41L18 -27Z',199);
   path('M12 -34Q13 -48 23 -54L21 -59M26 -51L29 -57',136,3);
   path('M-10 -40V-26H7V-41M-7 -35H4M21 -43L26 -50',117,2.5);
   ell(24,-48,1,1,50);
   for(const x of [-28,16]){
     ell(x,6,4.3,4.3,179);
     path('M'+(x-6)+' 10l-3 -11 6 -2M'+(x+6)+' 10l3 -11 -6 -2',210,2.3)
   }
 }
 function wheel(){
   for(let j=0;j<16;j++){
     const a=j*Math.PI/8;path('M0 0L'+25*Math.sin(a)+' '+25*Math.cos(a),190,2.5)
   }
   path('M-26 0a26 26 0 1 0 52 0a26 26 0 1 0 -52 0',228,4);ell(0,0,5,5,218)
 }
 function foliage(){
   for(let j=0;j<12;j++)at(35+66*j,50,1,()=>{
     path('M-34 0Q-13 -37 7 -20C39 6 6 29 -4 11Q-8 -1 6 0',167,5);
     for(const k of [-1,1])ell(k*24,k*19,6,12,183,.8)
   },j%2?1:-1)
 }
 const both=(x,y,s,fn)=>{at(x,y,s,fn);at(800-x,y,s,fn,-1)};
 return {
   foliage,
   departure(){
     path('M15 86V27H77V86H59V47H33V86ZM9 23H83V15H9Z',175);
     for(let j=0;j<4;j++){
       const x=173+j*146;
       at(x-48,83,1.1,person);at(x,75,1,horse);
       path('M'+(x-37)+' 54l14 -36h23',205,2.4);
       at(x,56,1,parasol)
     }
     at(733,69,1.22,parasol);
     for(const s of [-1,1]){
       ell(733+s*10,75,6.1,12,209,s*.14);
       for(let j=-2;j<=2;j++)ell(733+s*10+j*2.7,59+Math.abs(j),1.22,2,219)
     }
   },
   dharma(){
     both(67,68,.93,tree);both(67,69,1.42,seat);
     for(let j=0;j<3;j++)both(149+j*76,83,1.23,j===1?()=>at(0,0,1,deer,-1):deer);
     at(400,43,1.09,wheel);at(400,74,1.36,seat)
   },
   seven(){
     for(let i=0;i<7;i++){
       at(70+110*i,72,1,i===1||i===5?tree:shrine);
       at(70+110*i,73,1.2,seat)
     }
   },
   offering(){
     at(400,85,1.25,shrine);
     for(let i=0;i<3;i++)both(71+i*106,82,1.39,elephant);
     both(344,75,.8,lotus);
     for(let j=0;j<4;j++)both(321+j*6,60+Math.sin(j)*4,1,()=>ell(0,0,3,3,227))
   },
   maya(){
     both(107,84,1,tree);both(213,80,1.14,person);
     at(400,82,1.55,lotus);at(400,68,1.29,person);
     both(304,82,1.57,elephant);
     both(304,82,1.57,()=>{
       path('M25 -22Q30 -52 47 -43',190,5);
       ell(48,-42,5,5,215);path('M51 -42L59 -36M51 -40L57 -32',211,1.4)
     })
   },
   bodhi(){
     at(50,95,1,tree);at(50,96,1.25,seat);at(50,56,1,parasol);
     for(const f of [-1,1])at(50-f*35,106,.76,person,f);
     path('M30 21Q17 26 18 48M70 21Q83 26 82 48',205,2)
   },
   grove(){
     for(const [x,y] of [[50,47],[24,88],[76,88]])at(x,y,.8,()=>{
       path('M-19 0V-27H19V0H8V-18H-8V0ZM-25 -27L0 -42L25 -27Z',193);
       path('M-22 -26H22M-18 -3H18',228,3);at(0,2,.85,seat)
     });
     for(let i=0;i<27;i++)ell(10+i%9*10,104+7*Math.floor(i/9),3.3,2.1,214)
   },
   descent(){
     for(const y of [31,109]){at(50,y,.39,tree);at(50,y,.66,seat)}
     for(const x of [36,64])path('M'+x+' 41V102',195,3);
     for(let j=0;j<10;j++)path('M36 '+(43+j*6)+'h28',173,2.5);
     for(const f of [-1,1])for(const y of [66,99])at(50-30*f,y,.58,person,f)
   }
 }
}

export function carve(T,root,gate,levels,heights){
 const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=1024;
 const c=canvas.getContext('2d'),draw=sculpt(c);
 const P=[],U=[],idx=[];
 const names={north:['foliage','foliage','seven'],south:['foliage','foliage','maya'],
   east:['foliage','departure','foliage','offering'],west:['foliage','dharma']}[gate];
 function panel(name,x,y,w,h,cols,point,pillar=false){
   c.save();c.translate(x,y);c.scale(w/(pillar?100:800),h/(pillar?130:100));
   c.fillStyle='#444';c.fillRect(0,0,pillar?100:800,pillar?130:100);
   draw[name]();c.restore();
   const start=P.length/3;
   for(let j=0;j<=cols;j++)for(const t of [0,1]){
     const u=j/cols;
     P.push(...point(u,t));U.push((x+u*w)/2048,1-(y+t*h)/1024);
     const i=start+j*2;
     if(j&&t===1)idx.push(i-2,i-1,i,i-1,i+1,i)
   }
 }
 // 同一卷草带复用纹理区域。法线方向由两侧各自的横向坐标决定。
 let row=1;
 for(let f=0;f<6;f++){
   const i=f%3,w=3.01-.08*i,side=f<3?1:-1,name=names[f]||'foliage';
   panel(name,4,4+256*(name==='foliage'?0:row++),2040,246,32,(u,t)=>{
     const x=(u*2-1)*(w-.565);
     return [x*side,levels[i]+.1*(1-(x/w)**2)+.041+(heights[i]-.082)*(1-t),side*.284]
   })
 }
 for(const f of [-1,1]){
   const x=1.315*f;
   panel('bodhi',6,770,185,244,1,(u,t)=>[x+(u-.5)*.549,2.1+(.5-t)*.729,.35],true);
   if(gate==='north')panel(f===-1?'grove':'descent',f===-1?208:410,770,185,244,1,
     (u,t)=>[x+(u-.5)*.549,2.91+(.5-t)*.729,.35],true)
 }
 const g=new T.BufferGeometry();g.setIndex(idx);
 g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.computeVertexNormals();
 const texture=new T.CanvasTexture(canvas);texture.anisotropy=4;
 const m=new T.MeshStandardMaterial({color:0xd9b894,roughness:.94,map:texture,bumpMap:texture,bumpScale:.036});
 m.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
     float h=texture2D(map,vMapUv).r;
     vec2 delta=vec2(.0013,-.0026);
     float slope=texture2D(map,vMapUv+delta).r-texture2D(map,vMapUv-delta).r;
     float patina=fract(52.982*fract(dot(floor(vMapUv*vec2(2048.,1024.)),vec2(.06711,.005837))));
     diffuseColor.rgb*=max(vec3(.21),mix(vec3(.55,.45,.41),vec3(1.22),h)+1.36*slope+.11*(patina-.5));
   `)
 };
 const mesh=new T.Mesh(g,m);mesh.name='relief-'+gate;root.add(mesh);
 const dispose=root.userData.dispose;
 root.userData.dispose=()=>{root.remove(mesh);texture.dispose();g.dispose();m.dispose();dispose()}
}
