// 灵鹫山。共享路径同时生成斜接踏面和可行走多边形。出处见 docs/sutra/places/gijjhakuta.md。
import * as T from '../vendor/three.module.min.js';
import {path,steps,station,at,elevation} from '../shared/gijjhakuta.js';

const {sin,cos,abs,hypot,max,min,PI}=Math, TAU=PI*2;
const mix=(a,b,t)=>a+(b-a)*t;
function ground(x,z){
  const {d,y}=station(x,z), t=max(0,min(1,(d-4)/10));
  const hill=20-z*.37-.013*max(abs(x)-29,0)**2-.06*max(-z-53,0)**2;
  const cut=max(0,min(1,(-x-13)/27))*max(0,min(1,(d-4)/6));
  return mix(y-.7-.13*d,hill+2*sin(x*.19+z*.06)+sin(z*.34)+.36*cos(z*.79+x*.33),t*t*(3-2*t))-cut*19;
}
export const views={
  ascent:[-30.55,1.92,50.65,-17,7,38,60],
  cave:[-12,32.5,-21.2,0,34,-24,63],
  summit:[-6,42.65,-49,-18,44,-48,59],
  valley:[-12.3,42.65,-44.4,-132,4,26,39],
};

// 一口气要几百毫秒：做成一段一段的，每 yield 一次由 gijjhakuta-place.js 决定要不要让出主线程（warm.js 的 pacer）
export function* building({scene,lowPower=false}){
  let seed=730;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const range=(a,b)=>mix(a,b,rand());
  const root=new T.Group(), oldFog=scene.fog;
  scene.add(root);scene.fog=new T.FogExp2(0xf7d9ad,.0041);
  const sun=new T.Vector3(-.79,.56,.25).normalize();
  const sky=new T.Mesh(new T.SphereGeometry(565,32,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{sun:{value:sun}},
    vertexShader:'varying vec3 d;void main(){d=position-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 d;uniform vec3 sun;
    void main(){
      vec3 u=normalize(d);float r=max(dot(sun,u),0.);
      vec3 c=mix(vec3(1.,.725,.435),vec3(.105,.378,.62),smoothstep(-.17,.57,u.y));
      c+=vec3(.89,.61,.29)*(pow(r,10.)*.42+pow(r,128.)*.68+smoothstep(.9995,.99985,r));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`}));
  sky.renderOrder=-2;root.add(sky);

  // 逐面保存颜色和日照，裂隙、细矿点在片元中算，几何批次与路段数量无关。
  let pos=[],colors=[];
  const palette=new Map();
  function color(c){
    if(!palette.has(c))palette.set(c,new T.Color(c));return palette.get(c);
  }
  function tri(a,b,c,hex,gain=1){
    const tint=color(hex);
    for(const p of [a,b,c]){
      pos.push(p[0],p[1],p[2]);const k=(p[3]??1)*gain;
      colors.push(tint.r*k,tint.g*k,tint.b*k);
    }
  }
  function quad(a,b,c,d,h,k){tri(a,b,c,h,k);tri(c,d,a,h,k)}
  function batch(name,stone=false){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));pos=[];colors=[];
    const m=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    if(stone){
      m.onBeforeCompile=s=>{
        s.vertexShader='varying vec3 rockPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrockPos=position;');
        s.fragmentShader=`varying vec3 rockPos;
          float h(vec2 a){vec3 p=fract(a.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
          float noise2(vec2 a){vec2 i=floor(a),u=fract(a);u=u*u*(3.-2.*u);
            return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+1.),u.x),u.y);}
          `+s.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 q=rockPos.xz+rockPos.y*vec2(.43,2.7);
          float f=noise2(q*1.8),t=noise2(q*8.+f*2.);
          float v=abs(sin(rockPos.y*18.+q.x*1.85+q.y*.6+f*3.+t*.56));
          float grain=noise2(q*42.);
          float cloud=noise2(.4*q+vec2(f,t)*.18)+.25*t;
          float leaf=mix(.57,1.13,smoothstep(.36,.69,cloud));
          diffuseColor.rgb*=mix(leaf,1.,smoothstep(29.,41.,rockPos.y));
          float seam=abs(sin(dot(q,vec2(1.4,.91))+noise2(q*.85)*3.2+t*.33));
          float moss=smoothstep(.54,.83,noise2(q*.42)+grain*.2)*smoothstep(.32,.86,abs(normalize(cross(dFdx(rockPos),dFdy(rockPos))).x));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.47,.72,.38),moss)*(1.-.52*(1.-smoothstep(.0,.055,seam))*smoothstep(.28,.69,f));
          diffuseColor.rgb*=.71+.29*f+.19*t+.18*grain-.15*(1.-smoothstep(.0,.11,v));
          diffuseColor.rgb+=vec3(.045,.029,.018)*smoothstep(.76,1.,grain);
          `);
      };
    }
    const mesh=new T.Mesh(g,m);mesh.name=name;root.add(mesh);
  }
  // 山坡与远山。西南留山口。
  const n=lowPower?78:110, grid=[];
  for(let i=0;i<=n;i++){
    if(i%8===0)yield;
    const row=[];
    for(let j=0;j<=n;j++){
      const x=154*(j/n-.5),z=154*(i/n-.5);
      row.push([x,ground(x,z),z,range(.74,1.03)]);
    }
    grid.push(row);
  }
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    if(i%8===0)yield;
    const a=grid[i][j],b=grid[i+1][j],c=grid[i+1][j+1],d=grid[i][j+1];
    quad(a,b,c,d,abs(b[1]-a[1])>1.8?0x80664d:0x98804d,.88+.12*sin(i*.49+j*.38));
  }
  quad([-330,-9,-330],[330,-9,-330],[330,-9,330],[-330,-9,330],0xab995e);
  quad([-205,-1,-21],[-82,-1,-21],[-82,-1,79],[-205,-1,79],0x8c8445);
  for(let i=0;i<4;i++){
    if(i%8===0)yield;
    const point=(j,k)=>{
      const a=j*TAU/192,r=96+57*i+22*k+10*sin(6*a+i);
      const h=26+i*10+11*sin(5*a+3*i)+4*cos(13*a-i)+2*cos(41*a);
      return [sin(a)*r,k===1?h*(i<2&&sin(a)<-.35&&cos(a)>-.14 ? .015 : 1):-11,cos(a)*r,.93+.07*sin(11*a)];
    };
    for(let j=0;j<192;j++)for(let k=0;k<2;k++)
      quad(point(j,k),point(j+1,k),point(j+1,k+1),point(j,k+1),[0x817c51,0x687652,0x687668,0x586976][i]);
  }
  // 山口以外的王舍城，只有远景。低土墙围着成组院落，构形属设计。
  function house(x,z,w,d,y,h){
    x-=28;z-=79;y+=8;
    const a=[x-w,y,z-d],b=[x+w,y,z-d],c=[x+w,y,z+d],e=[x-w,y,z+d];
    const top=p=>[p[0],y+h,p[2]];
    for(const [p,q]of [[a,b],[b,c],[c,e],[e,a]])quad(p,q,top(q),top(p),0xd29a66,p===e?1.13:.63);
    const ridge=[x,y+h+.58*min(w,d),z];
    for(const [p,q]of [[a,b],[b,c],[c,e],[e,a]])tri(top(p),top(q),ridge,0xa86139,p===e?1.25:.83);
  }
  for(let i=0;i<210;i++){
    if(i%8===0)yield;
    const x=range(-145,-70),z=range(84,131),w=range(1.2,3),d=range(1,3),h=range(2,6);
    if(abs(x+109)>5&&abs(z-107)>3.8)house(x,z,w,d,-9,h);
  }
  house(-109,107,4.3,5,-9,7);
  house(-109,107,2.6,3,-2,2);
  for(let j=0;j<17;j++)for(let k=0;k<14;k++){
    if(j%8===0)yield;
    const x=-199+j*7,z=-20+k*7,y=-.93;
    quad([x,y,z],[x+6.8,y,z],[x+6.8,y,z+6.6],[x,y,z+6.6],[0xad9743,0x9a9737,0xae9a5a,0xb38a3f][(j*7+k*k+3*j*k)%4]);
  }
  for(let j=0;j<2;j++){house(-108,81+j*53,43,1,-9,5);house(-150+j*84,107,1,27,-9,5)}
  for(let j=0;j<=8;j++)house(-150+10.5*j,81,2,2,-9,8);
  for(let j=0;j<10;j++)house(-149+9*j,135,2,2,-9,7);
  yield;batch('ridge-and-valley');

  // 石阶与踏面外沿，边缘留倒角。每段沿路线横切成相同高度的条石。
  const stone=[0xb58356,0xcc9c65,0xc48f5a,0xb69070,0xc6986d];
  for(let i=0;i<steps.length;i++){
    if(i%8===0)yield;
    const n=steps[i]||Math.ceil((path[i][0]-path[i+1][0])/1.6);
    for(let j=0;j<n;j++){
      const t=j/n,u=(j+1)/n,y=mix(path[i][2],path[i+1][2],(j+.5)/n);
      const p=(f,s,h=y,k=1)=>{const [x,z]=at(i,f,s);return [x,h,z,k]};
      const a=range(-.28,.28),splits=[-1.08,-.54+a*.6,a,.54+a*.6,1.08];
      const shade=.94+.06*sin(j*.4)-.7*Math.exp(-100*(i+t-7.56)**2);
      for(let k=0;k<4;k++){
        const l=splits[k],r=splits[k+1],c=stone[Math.floor(rand()*stone.length)];
        const A=p(t,l,y-.028),B=p(t,r,y-.028),C=p(t+.04/n,r),D=p(t+.04/n,l);
        quad(A,B,C,D,c,1.27*shade);
        quad(D,C,p(u,r,y,.81),p(u,l,y,.81),c,shade);
        quad(A,B,p(t,r,y-.24,.52),p(t,l,y-.24,.52),c,.72*shade);
        quad(p(t,l),p(u,l),p(u,l+.01),p(t,l+.01),0x563e2c,.86*shade);
      }
      for(const s of [-1.08,1.08])quad(p(t,s),p(u,s),p(u,s,y-3,.31),p(t,s,y-3,.31),0x845d43);
    }
  }
  // 风化岩块。共用环顶点，混合面法向与椭球法向计算明暗，底圈压暗。
  function rock(x,y,z,w,h,d,tint,detail=1,tilt=.08){
    const N=detail?9:6,K=detail?4:2,angle=range(0,.4),rings=[];
    for(let k=0;k<=K;k++){
      const r=detail?[.69,1,1.04,.89,.55][k]:[.79,1,.58][k],a=[];
      for(let j=0;j<N;j++){
        const t=j*TAU/N+angle+.07*k,f=r*range(.87,1.1);
        const dx=cos(t)*f,dz=sin(t)*f,dy=2*k/K-1;
        a.push([x+w*dx,y+h*(dy+tilt*dx+range(-.095,.095)),z+d*dz,(.62+.26*dy+.12*(dz-dx))]);
      }rings.push(a);
    }
    for(let j=0;j<N;j++){
      const l=(j+1)%N;
      for(let k=0;k<K;k++){
        const a=rings[k][j],b=rings[k][l],c=rings[k+1][l],e=rings[k+1][j];
        const nx=a[2]-b[2],nz=b[0]-a[0],u=(nx*sun.x+nz*sun.z)/(hypot(nx,nz)||1);
        quad(a,b,c,e,tint,.86+.48*max(0,u)+range(-.09,.09));
      }
      tri(rings[K][j],rings[K][l],[x,y+h*1.05,z,1],tint,1.23);
      tri(rings[0][j],rings[0][l],[x,y-h,z,.25],tint,.61);
    }
  }
  const rocks=[0xa97853,0xa08369,0x895943,0xb38b63,0x956e56];
  const pick=()=>rocks[Math.floor(rand()*rocks.length)];
  for(let j=0;j<(lowPower?570:840);j++){
    if(j%8===0)yield;
    const x=range(-65,65),z=range(-64,64),d=station(x,z).d;
    const r=min(range(.5,4.8),(d-3.8)*.61);
    if(r<.4||z<-35&&abs(x)<26||x<-15&&z<-17)continue;
    rock(x,ground(x,z),z,r,range(.5,1.7)*r,r*.83,pick(),d<10&&j%3===0);
  }
  for(let j=0;j<(lowPower?460:710);j++){
    if(j%8===0)yield;
    const i=Math.floor(rand()*10),s=rand()>.5?1:-1,t=rand(),[x,z]=at(i,t,s*range(1.21,1.75));
    const r=min(.71,(station(x,z).d-2.35)*.63);
    if(r>.23&&rand()<.64)rock(x,mix(path[i][2],path[i+1][2],t)-range(.38,.72),z,r,range(.29,.81),r*.84,pick(),1,range(-.56,.56));
  }
  // 南崖石室。上方岩片跨过整幅步道，谷侧留采光缝。
  seed=73071;
  for(let j=-3;j<=3;j++){
    if(j%8===0)yield;
    const x=1.85*j,z=-23.465-x*8/43,y=32.35+x*.14;
    rock(x,y+1,z-5,2.55,4.65,2.08,pick(),1,.25);
    rock(x,y+4.95,z,2.3,1.39,5.62,pick(),1,.16);
    if(j===-2||j===2)rock(x,y+.8,z+4.55,1.49,3.51,1.55,pick());
  }
  // 山巅长石、天然岩台与形似鹫喙的挑石，留出向西南的视线。
  for(let j=0;j<17;j++){
    if(j%8===0)yield;
    rock(j*2-16,38,-55.9,2.2,range(2.8,4.1),1.4,pick());
    rock(j*2-16,37.6,-42.4,2.1,range(2.4,3.2),1.58,pick());
  }
  rock(-19,38,-50,3.2,5.4,4.1,0xae7f57);
  // 颈脊连续收窄，岩层向南伸出并在端部回钩。
  const crest=[[-50,41,3.4,3.2],[-49.6,43,2.75,2.68],[-49.8,45,1.96,1.73],[-49,46.4,2.2,2.24],[-47.5,47.5,2.48,2.13],[-45.8,47.55,1.78,1.38],[-44,47.16,1.1,.8],[-43.1,46.6,.63,.64],[-43.04,45.78,.1,.16]];
  const rim=(k,j)=>{
    const [z,y,w,h]=crest[k],a=TAU*j/14,tilt=k<3?0:k<5?.74:k<7?1.5:2.48;
    return [-19+w*cos(a),y+h*sin(a)*sin(tilt),z-h*sin(a)*cos(tilt),.86+.36*sin(a)-.22*cos(a)];
  };
  for(let k=0;k<crest.length-1;k++)for(let j=0;j<14;j++)
    quad(rim(k,j),rim(k+1,j),rim(k+1,j+1),rim(k,j+1),k<5?0xad7654:0xca9668);
  rock(-19.8,44,-51,2.16,2.84,1.39,0x976a50);
  rock(4,41,-55.8,4.5,.89,1.36,0xb69578);
  // 峰脊西端天然讲石，低枝与崖边草丛在行走面外。
  rock(-16.95,41.11,-49,1.56,.63,2.15,0xd0ac7e);
  rock(-18.35,41.83,-49.4,1.87,.92,2.1,0x9d7451);
  for(let j=0;j<130;j++){
    if(j%8===0)yield;
    const x=range(-15,11),z=-49+(j%2?1:-1)*range(5.85,7.2);
    rock(x,40.54,z,.42,range(.41,.86),.51,pick(),0);
  }
  yield;batch('steps-and-rock',true);

  function branch(p,q,r,t){
    for(let j=0;j<6;j++){
      const pt=(a,w,i)=>[a[0]+w*sin(i*TAU/6),a[1],a[2]+w*cos(i*TAU/6)];
      quad(pt(p,r,j),pt(p,r,j+1),pt(q,t,j+1),pt(q,t,j),0x533827,.9-.45*sin(j*TAU/6));
    }
  }
  const sprays=[];
  function tree(x,z,h){
    const y=z<-54&&abs(x)<18?40.4:ground(x,z)-.27,base=[x,y,z],fork=[x+h*.065,y+h*.5,z];
    branch(base,fork,h*.062,h*.035);
    const flower=rand()<.14;
    for(let j=0;j<5;j++){
      const a=j*TAU/5,dx=h*cos(a)*.32,dz=h*sin(a)*.32;
      const mid=[x+.68*dx,y+.66*h,z+.68*dz],tip=[x+dx,y+range(.78,1.07)*h,z+dz];
      branch(fork,mid,h*.034,.018*h);branch(mid,tip,.018*h,.006*h);
      const c=flower?0xe7a727:[0x657239,0x7e8f3b,0x84963e,0x647634,0x989847][j];
      for(let k=0;k<(lowPower?5:9);k++){
        const b=k*2.4, r=h*range(.07,.24);
        sprays.push([tip[0]+r*cos(b),tip[1]+h*range(-.1,.09),tip[2]+r*sin(b),b,h*range(.18,.29),c]);
      }
    }
  }
  tree(-8,-57.7,6.9);tree(2,-58.2,5.2);
  for(let j=0;j<370;j++){
    if(j%8===0)yield;
    const x=range(-16,12),z=-49+(j%2?1:-1)*range(5.8,7.28);
    if(x<-11&&z>-49)continue;
    for(let k=0;k<6;k++)tri([x,40.35,z,.44],[x+.12,40.51,z,.85],[x+range(-.6,.6),range(41.08,42.13),z+range(-.46,.46),1.32],j%3?0xb7923e:0x898038);
  }
  for(let j=0;j<(lowPower?380:590);j++){
    if(j%8===0)yield;
    const x=range(-65,65),z=range(-55,65),d=station(x,z).d;
    if(d<8.9||x<-10&&z<0||z<-32&&x<12||abs(x)<10&&abs(z+23)<10)continue;
    tree(x,z,range(3.6,8.1));
  }
  for(let j=0;j<(lowPower?1900:3700);j++){
    if(j%8===0)yield;
    const x=range(-64,64),z=range(-57,64),y=ground(x,z),d=station(x,z).d;
    if(d<3.7||z<-39&&abs(x)<24)continue;
    const c=rand()<.42?0x939145:0xd0a050;
    for(let k=0;k<5;k++){
      const dx=range(-.52,.52),dz=range(-.38,.38);
      tri([x+dx,y-.28,z+dz,.42],[x+dx+.095,y-.21,z+dz,.59],[x+dx*1.5,y+range(.27,1.1),z+dz*1.5,1.53],c);
    }
  }
  // 谷底林带衬出城墙，近景冠缘混入小簇复叶。
  for(let i=0;i<245;i++){
    if(i%8===0)yield;
    const a=i*2.4,r=i%4===0?.77:1.12;
    rock(-136+42*r*cos(a),0,28+26*r*sin(a),range(1,3),range(1,3),2,0x526532,0);
  }
  for(let i=0;i<290;i++){
    if(i%8===0)yield;
    const x=range(-192,-78),z=range(-20,75);
    if(abs(x+136)>39||abs(z-28)>23)rock(x,-.91,z,range(1,3),range(1,4),2,0x526531,0);
  }
  yield;batch('grove');
  // 每张叶簇有透空的分枝和明暗不同的叶片，共用一个程序生成的裁切图。
  const pixels=new Uint8Array(128*128*4);
  for(let j=0;j<270;j++){
    if(j%8===0)yield;
    const a=rand()*TAU,r=Math.sqrt(rand()),x=64+52*r*cos(a),y=64+52*r*sin(a);
    const l=range(4,11),v=range(135,255);
    for(let i=-11;i<=11;i++)for(let k=-11;k<=11;k++){
      if(((cos(a)*i+sin(a)*k)/l)**2+((cos(a)*k-sin(a)*i)/3.8)**2>1)continue;
      const q=4*(Math.floor(x+i)+128*Math.floor(y+k));pixels.set([v,v,v,255],q);
    }
  }
  const tex=new T.DataTexture(pixels,128,128);tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
  const uv=[];
  let turn=0;for(const [x,y,z,a,w,c] of sprays){
    if(!(turn++&255))yield;
    const pt=(u,v)=>[x+w*(u*cos(a)-.56*v*sin(a)),y+w*.63*v,z+w*(u*sin(a)+.56*v*cos(a)),v>0?1.65:.7];
    quad(pt(-1,-1),pt(1,-1),pt(1,1),pt(-1,1),c);uv.push(0,0,1,0,1,1,1,1,0,1,0,0);
  }
  yield;batch('leaves');
  const leaves=root.children.at(-1);leaves.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  leaves.material.map=tex;leaves.material.alphaTest=.44;
  yield* bake(root,sun,lowPower);
  return {root,update(){},dispose(){tex.dispose();root.removeFromParent();scene.fog=oldFog;root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}};
}

// 静态日照。沿太阳方向把三角形投到水平面，记录最高遮挡，写回顶点色。
// 一次性运算，释放深度数组，手机不增加每帧 shadow pass。
function* bake(root,sun,low){
  const size=low?512:1024,scale=size/240,dx=sun.x/sun.y,dz=sun.z/sun.y;
  const depth=new Float32Array(size*size).fill(-200);
  const meshes=root.children.filter(m=>m.geometry.attributes.color);
  for(const m of meshes){
    const p=m.geometry.attributes.position.array;
    yield;for(let k=0;k<p.length;k+=9){
      if(k%9216===0)yield;
      const y=p[k+1],u=p[k+4],v=p[k+7];
      const X=(i,h)=>(p[k+i]-dx*h+90)*scale,Z=(i,h)=>(p[k+i+2]-dz*h+120)*scale;
      const x=X(0,y),z=Z(0,y),b=X(3,u),d=Z(3,u),c=X(6,v),e=Z(6,v);
      const det=(b-x)*(e-z)-(d-z)*(c-x);
      if(abs(det)<.001)continue;
      const x1=min(size-1,Math.floor(max(x,b,c))),z1=min(size-1,Math.floor(max(z,d,e)));
      for(let j=max(0,Math.ceil(min(z,d,e)));j<=z1;j++)for(let i=max(0,Math.ceil(min(x,b,c)));i<=x1;i++){
        const a=((i-x)*(e-z)-(j-z)*(c-x))/det,f=((j-z)*(b-x)-(i-x)*(d-z))/det;
        if(a>=0&&f>=0&&a+f<=1)depth[j*size+i]=max(depth[j*size+i],y+a*(u-y)+f*(v-y));
      }
    }
  }
  for(const m of meshes){
    const p=m.geometry.attributes.position.array,c=m.geometry.attributes.color.array;
    yield;for(let i=0;i<p.length;i+=3){
      if(i%24576===0)yield;
      const y=p[i+1],x=Math.round((p[i]-dx*y+90)*scale),z=Math.round((p[i+2]-dz*y+120)*scale);
      if(x<1||z<1||x>=size-1||z>=size-1)continue;
      let n=0;
      for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)if(depth[(z+j)*size+x+k]>y+.25+.8/scale)n++;
      c[i]*=1-n*.085;c[i+1]*=1-n*.072;c[i+2]*=1-n*.044;
    }
  }
}
