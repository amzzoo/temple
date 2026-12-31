// 灵鹫山。共享路径同时生成斜接踏面和可行走多边形。出处见 docs/sutra/places/gijjhakuta.md。
// 近处：山坡、石阶和岩石、草木、叶簇四批；远处两批在 gijjhakuta-far.js；光、空气、材质在 gijjhakuta-light.js。
import * as T from '../vendor/three.module.min.js';
import {path,steps,station,at} from '../shared/gijjhakuta.js';
import {materials,skyMesh,castShadows,holes,touching} from './gijjhakuta-light.js';
import {farView} from './gijjhakuta-far.js';
import {ground} from './gijjhakuta-ground.js';
import {beak} from './gijjhakuta-beak.js';

const {sin,cos,abs,hypot,max,min,PI,floor}=Math, TAU=PI*2;
const mix=(a,b,t)=>a+(b-a)*t;
export const views={
  ascent:[-30.55,1.92,50.65,-17,7,38,60],
  cave:[-12,32.5,-21.2,0,34,-24,63],
  summit:[-6,42.65,-49,-18,44,-48,59],
  valley:[-12.3,42.65,-44.4,-132,4,26,39],
};
export const GRID={size:154,n:low=>low?78:110};

// 一口气要几百毫秒：做成一段一段的，每 yield 一次由 gijjhakuta-place.js 决定要不要让出主线程（warm.js 的 pacer）
export function* building({scene,lowPower=false}){
  let seed=730;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const range=(a,b)=>mix(a,b,rand()), pickOf=a=>a[floor(rand()*a.length)];
  const root=new T.Group(), oldFog=scene.fog, mats=materials(lowPower), sheets=[], peeks=[];
  scene.add(root);scene.fog=new T.FogExp2(0xe9d9c0,.0016);
  root.add(skyMesh());

  // 一批：位置、颜色（开方存，a = 凹处的暗）、法线（w = 1 圆的面，0 平的面，着色器翻到朝镜头）、挡不挡光
  let pos=[],colors=[],norms=[],casts=[],shade=1,seam=0; // seam：板缝，远了淡进石色
  const palette=new Map();
  function color(c){
    if(!palette.has(c)){const t=new T.Color(c);palette.set(c,[t.r,t.g,t.b].map(v=>Math.sqrt(min(1,v))*255));}return palette.get(c);
  }
  function put(p,tint,gain,n){
    pos.push(p[0],p[1],p[2]);colors.push(tint[0],tint[1],tint[2],max(0,min(255,(p[3]??1)*gain*159)));
    norms.push(n[0]*127,n[1]*127,n[2]*127,n[3]*127);
  }
  function tri(a,b,c,hex,gain=1,n=null){ // n：每个角的法线 [[x,y,z],…]；没有就用这一面自己的
    const tint=color(hex);casts.push(shade);
    if(n){put(a,tint,gain,[...n[0],1]);put(b,tint,gain,[...n[1],1]);put(c,tint,gain,[...n[2],1]);return}
    const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],m=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=hypot(...m)||1,q=[m[0]/l,m[1]/l,m[2]/l,seam];
    put(a,tint,gain,q);put(b,tint,gain,q);put(c,tint,gain,q);
  }
  function quad(a,b,c,d,h,k,n){tri(a,b,c,h,k,n&&[n[0],n[1],n[2]]);tri(c,d,a,h,k,n&&[n[2],n[3],n[0]])}
  const attr=(g,name,A,size)=>g.setAttribute(name,new T.BufferAttribute(A,size,!(A instanceof Float32Array)));
  function batch(name,material,uv){
    const g=new T.BufferGeometry(), p=new Float32Array(pos);
    attr(g,'position',p,3);attr(g,'color',new Uint8Array(colors),4);attr(g,'normal4',new Int8Array(norms),4);if(uv)attr(g,'uv',new Float32Array(uv),2);
    sheets.push({p,casts,uv});pos=[];colors=[];norms=[];casts=[];
    const mesh=new T.Mesh(g,material);mesh.name=name;mesh.renderOrder={'steps-and-rock':0,leaves:1,grove:1}[name]??2; /* 近的先画，被挡住的不用算 */root.add(mesh);if(Array.isArray(material))peeks.push(holes(mesh));
  }
  // 山坡。颜色三格：离路多近、多干、（没有用）；a = 凹处的暗
  const n=GRID.n(lowPower), S=GRID.size, grid=[], tall=[], w=2*S/n, wide=Math.round(4*n/S), hold=v=>max(0,min(n,v));
  for(let i=0;i<=n;i++){
    if(i%8===0)yield;
    tall.push([]);for(let j=0;j<=n;j++)tall[i].push(ground(S*(j/n-.5),S*(i/n-.5)));
  }
  const Y=(i,j)=>tall[hold(i)][hold(j)];
  for(let i=0;i<=n;i++){
    if(i%8===0)yield;
    const row=[];
    for(let j=0;j<=n;j++){
      const x=S*(j/n-.5),z=S*(i/n-.5),y=tall[i][j],gx=(Y(i,j+1)-Y(i,j-1))/w,gz=(Y(i+1,j)-Y(i-1,j))/w,l=hypot(gx,1,gz);
      const dip=(Y(i,j+wide)+Y(i,j-wide)+Y(i+wide,j)+Y(i-wide,j))/4-y;
      row.push([[x,y,z,max(.45,min(1.1,1-.16*dip))],[-gx/l,1/l,-gz/l],station(x,z).d]);
    }
    grid.push(row);
  }
  const near=d=>max(0,min(1,1.15-(d-2.2)/3.4)), hillTint=(p,d)=>[Math.sqrt(near(d))*255,Math.sqrt(max(0,min(1,.40+.32*sin(p[0]*.07+1)*cos(p[2]*.09)+.005*p[1])))*255,0];
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    if(j===0&&i%8===0)yield;
    const a=grid[i][j],b=grid[i+1][j],c=grid[i+1][j+1],d=grid[i][j+1];
    for(const t of [[a,b,c],[c,d,a]]){casts.push(1);for(const v of t)put(v[0],hillTint(v[0],v[2]),1,[...v[1],1])}
  }
  yield;batch('ridge-and-valley',mats.hill);
  // 画出来的山坡在这一点多高（照那两个三角形）。种东西用这个：ground() 在两段路中间会突变，网格是斜着连过去的，照公式种会悬空或埋掉
  const land=(x,z)=>{const u=(x/S+.5)*n,v=(z/S+.5)*n,j=floor(u),i=floor(v);if(i<0||j<0||i>=n||j>=n)return ground(x,z);const f=u-j,g=v-i,a=tall[i][j],b=tall[i+1][j],c=tall[i+1][j+1],d=tall[i][j+1];return g>=f?a+g*(b-a)+f*(c-b):a+f*(d-a)+g*(c-d)};

  // 石阶与踏面外沿，边缘留倒角。每段沿路线横切成相同高度的条石。
  let other=4177;const jog=(a,b)=>mix(a,b,(other=Math.imul(1664525,other)+1013904223>>>0)/4294967296); // 后加的细节用另一串随机数，原来的布置不动
  const stone=[0xb59f82,0xbda688,0xb8a184,0xb09f87,0xbaa58a,0xad997e];
  // 平台：大小不一的天然石面。石心随意撒，每块是离它最近的那一片（斜着拉长一点），边照同一串数弯，两边的石和中间的缝用同一条；缝时宽时窄、时断时续，bare 高的地方是整块岩床，没有缝
  let third=90210;const flag=(a,b)=>mix(a,b,(third=Math.imul(1664525,third)+1013904223>>>0)/4294967296);
  const bare=(x,z)=>.5+.27*sin(x*.33+1.4+sin(z*.41))+.23*sin(z*.52-x*.21+.8), LX=cos(.31),LZ=sin(.31), lay=(x,z)=>[(x*LX+z*LZ)*.72,z*LX-x*LZ], back2=(u,v)=>[u/.72*LX-v*LZ,u/.72*LZ+v*LX];
  function* pave(list){
    const seeds=[],rows=[];
    for(let j=0;j<2600;j++){if(j%256===0)yield;const x=flag(-18,21),z=flag(-57,-41),b=bare(x,z),[u,v]=lay(x,z),r=mix(.30,1.35,flag(0,1)**1.8);if(seeds.every(s=>hypot(s.u-u,s.v-v)>(s.r+r)*.62)){const m=flag(.95,1.05),w=flag(-.018,.018);seeds.push({u,v,r,x,z,bed:b>.56,hex:new T.Color(b>.56?0xae9a7f:pickFlag()).multiplyScalar(b>.56?1:m).offsetHSL(b>.56?0:w*.4,0,0).getHex(),y:b>.56?0:flag(-.005,.004)})}}
    const wavy=new Map(),between=(i,k,a,b)=>{ // 两块之间那条边，中间加几点弯
      if(k<0)return [a,b]; // 平台的边是直的
      const id=min(i,k)+','+max(i,k),fwd=i<k;if(!wavy.has(id)){const [p,q]=fwd?[a,b]:[b,a],l=hypot(q[0]-p[0],q[1]-p[1]),n=min(4,floor(l/.32)),out=[p];for(let j=1;j<=n;j++){const t=(j+flag(-.25,.25))/(n+1),o=flag(-.055,.055);out.push([mix(p[0],q[0],t)-(q[1]-p[1])/l*o,mix(p[1],q[1],t)+(q[0]-p[0])/l*o])}out.push(q);wavy.set(id,out)}
      const e=wavy.get(id);return fwd?e:[...e].reverse()};
    for(const i of list){
      const y=path[i][2],corners=[at(i,0,-1.08),at(i,1,-1.08),at(i,1,1.08),at(i,0,1.08)].map(([x,z])=>lay(x,z)),turn=(corners[1][0]-corners[0][0])*(corners[2][1]-corners[0][1])-(corners[1][1]-corners[0][1])*(corners[2][0]-corners[0][0])<0?-1:1,mid=(path[i][1]+path[i+1][1])/2;wavy.clear();
      for(const [n,s] of seeds.entries()){
        if(n%8===0)yield;
        let poly=[[s.u-3.5,s.v-3.5,-1],[s.u+3.5,s.v-3.5,-1],[s.u+3.5,s.v+3.5,-1],[s.u-3.5,s.v+3.5,-1]]; // 每个角带着它后面那条边是和谁分的
        const cut=(nx,nz,d,who)=>{const out=[];for(let a=0;a<poly.length;a++){const p=poly[a],q=poly[(a+1)%poly.length],e=p[0]*nx+p[1]*nz-d,f=q[0]*nx+q[1]*nz-d;if(e<=0)out.push(p);if(e<=0!==f<=0){const t=e/(e-f);out.push([mix(p[0],q[0],t),mix(p[1],q[1],t),e<=0?who:p[2]])}}poly=out};
        for(let a=0;a<4;a++){const p=corners[a],q=corners[(a+1)%4],nx=(q[1]-p[1])*turn,nz=-(q[0]-p[0])*turn;cut(nx,nz,p[0]*nx+p[1]*nz,-2)}
        if(!poly.length)continue;
        for(const [k,o] of seeds.entries()){if(k===n||hypot(o.u-s.u,o.v-s.v)>5)continue;const nx=o.u-s.u,nz=o.v-s.v;cut(nx,nz,(o.u*o.u+o.v*o.v-s.u*s.u-s.v*s.v)/2,k);if(!poly.length)break}
        if(poly.length<3)continue;
        const ring=[],edge=[];for(let a=0;a<poly.length;a++){const p=poly[a],q=poly[(a+1)%poly.length];if(hypot(p[0]-q[0],p[1]-q[1])<1e-4)continue;const e=between(n,p[2],p,q).map(r=>back2(r[0],r[1]));ring.push(...e.slice(0,-1));if(p[2]>n)edge.push([p[2],e])}
        const c=ring.reduce((a,p)=>[a[0]+p[0]/ring.length,a[1]+p[1]/ring.length],[0,0]),dark=(x,z)=>i===11?1-.26*max(0,min(1,(abs(z-mid)-4.3)/1.05)):1,at3=([x,z],k)=>[x,y+s.y,z,k*dark(x,z)];
        for(let a=0;a<ring.length;a++)tri(at3(c,1.07),at3(ring[(a+1)%ring.length],1.0),at3(ring[a],1.0),s.hex);
        for(const [k,e] of edge){const o=seeds[k];if(s.bed&&o.bed)continue;rows.push([y,e,(s.bed||o.bed?.55:1)])}
      }
    }
    for(const [y,e,k] of rows){ // 缝：填着土，宽窄一路变，有的断掉
      if(flag(0,1)>k*.92)continue;const wide=flag(0,1)<.2?.017:.0075,side=e.map(()=>wide*flag(.25,1.35)),from=flag(0,1)<.3?1:0,to=e.length-1-(flag(0,1)<.3&&e.length>3?1:0);seam=.3;
      for(let j=from;j<to;j++){const [a,b]=[e[j],e[j+1]],l=hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l,q=(p,w)=>[p[0]+nx*w,y+.007,p[1]+nz*w];quad(q(a,-side[j]),q(b,-side[j+1]),q(b,side[j+1]),q(a,side[j]),0x6a4d38,.7)}
      seam=0;
    }
  }
  const pickFlag=()=>stone[floor(flag(0,5.99))];
  for(let i=0;i<steps.length;i++){
    if(i%8===0)yield;
    const n=steps[i]||Math.ceil((path[i][0]-path[i+1][0])/1.6);
    if(!steps[i])yield* pave([i]);
    for(let j=0;j<n;j++){
      const t=j/n,u=(j+1)/n,y=mix(path[i][2],path[i+1][2],(j+.5)/n);
      const p=(f,s,h=y,k=1)=>{const [x,z]=at(i,f,s);return [x,h,z,k]};
      const a=range(-.28,.28),splits=[-1.08,-.54+a*.6,a,.54+a*.6,1.08],pieces=[4,3,3,2,4][floor(flag(0,4.99))]; // 一级用两到四块条石，长短不一
      if(pieces<4){splits.splice(1,3,...(pieces===3?[flag(-.62,-.22),flag(.18,.62)]:[flag(-.45,.45)]))}else for(let k=1;k<4;k++)splits[k]+=flag(-.12,.12);
      const cave=1-.45*Math.exp(-100*(i+t-7.56)**2),lip=steps[i]?1:.5,drop=steps[i]?.028:0; // 石阶的前沿磨圆、磨亮；平台上只是一道石缝
      const L=hypot(path[i+1][0]-path[i][0],path[i+1][1]-path[i][1]),free=steps[i]&&j?1:0,E=free?lowPower?2:3:1,back=min(1,u+(steps[i]?.1/L:0)),half=mix(path[i][3],path[i+1][3],t); // E：前沿分几截
      if(free)quad(p(t+.1/L,-1.08,y-.03,.4),p(t+.1/L,1.08,y-.03,.4),p(t+.1/L,1.08,y-.24,.3),p(t+.1/L,-1.08,y-.24,.3),0x5b4331,.8*cave); // 石板错开露出的里面
      for(let k=0;k<4;k++){
        const l=splits[k],r=splits[k+1],c=pickOf(stone),worn=range(.93,1.05),e=k===0?.72:1,f=k===pieces-1?.72:1;if(!steps[i]||k>=pieces)continue; // 两边靠土的暗一点
        const push=free*jog(0,.03),h=y+jog(-.008,.006),front=[],face=jog(.74,1.08); // 每块前后错开 0–3 厘米；缺角、磨掉的小口。只是画面，走的高低不变
        for(let q=0;q<=E;q++){const end=q===0||q===E,chip=free&&jog(0,1)<(end?.34:.2),cut=push+free*jog(0,.012)+(chip?jog(.012,.03):0),v=mix(l,r,q/E+(end?0:jog(-.1,.1)));front.push([v,t+cut/L,t+(cut+.03)/L,h-drop-(chip?jog(.01,.035):0),mix(e,f,q/E)])}
        for(let q=0;q<E;q++){
          const [v,a0,a1,ya,ka]=front[q],[w,b0,b1,yb,kb]=front[q+1],D=p(a1,v,h,1.1*ka),C=p(b1,w,h,1.1*kb);
          quad(p(a0,v,ya,ka),p(b0,w,yb,kb),C,D,c,1.12*cave*lip);quad(D,C,p(t+.62/n,w,h,kb),p(t+.62/n,v,h,ka),c,worn*cave);
          if(steps[i])quad(p(a0,v,ya,.95*ka),p(b0,w,yb,.95*kb),p(b0,w,y-.24,.42*kb),p(a0,v,y-.24,.42*ka),c,face*cave);
        }
        quad(p(t+.62/n,l,h,e),p(t+.62/n,r,h,f),p(back,r,h,.56*f),p(back,l,h,.56*e),c,worn*cave); // 踏面里侧、石缝边上积土，暗
        if(k<pieces-1){const g=()=>jog(.004,.009)/half,q=t+(push+.02)/L,m=jog(-.004,.004)/half;seam=.3;quad(p(q,r-g(),h+.008),p(q,r+g(),h+.008),p(u,r+m+g(),h+.008),p(u,r+m-g(),h+.008),0x6a4d38,.62*cave);seam=0} // 板缝：一两厘米宽，填着土
      }
      for(const s of [-1.08,1.08])quad(p(t,s),p(u,s),p(u,s,y-3,.31),p(t,s,y-3,.31),0x8c7761);
    }
  }
  // 风化岩块：一颗球被几个平面削过，棱磨圆。detail：1 近处细的，0 远处的，2 大石
  // seat：true = 从土里长出来（最宽的一圈以下直着埋进地里，贴地的地方暗），数字 = 坐在这么高的平地上，false = 整块看得到
  const pits=[],skirts=[];
  function rock(x,y,z,w,h,d,tint,detail=1,tilt=.08,seat=false){
    const g0=seat===true?land(x,z):seat,gx=seat===true&&!detail?(land(x+w*.7,z)-land(x-w*.7,z))/w/1.4:0,gz=seat===true&&!detail?(land(x,z+d*.7)-land(x,z-d*.7))/d/1.4:0,floorAt=(u,v)=>seat===true&&detail?land(u,v):g0+(u-x)*gx+(v-z)*gz;
    if(seat===true)pits.push([x,z,w,d]);
    const N=[8,11,16][detail],K=[4,6,10][detail],angle=range(0,TAU),faces=[],lean=range(-.1,.1);
    for(let i=0;i<9;i++){const t=i*2.4+angle,e=range(-.35,.75),c=Math.sqrt(1-e*e);faces.push([cos(t)*c,e,sin(t)*c,range(.70,.94)])}
    faces.push([lean,.98,-lean,range(.80,.95)]);
    const point=(k,j)=>{
      const a=PI*(k/K),t=j/N*TAU+angle+.1*k,q=[sin(a)*cos(t),-cos(a),sin(a)*sin(t)];
      let r=1.12;for(const f of faces){const c=q[0]*f[0]+q[1]*f[1]+q[2]*f[2];if(c>.05)r=min(r,f[3]/c)}
      r*=1+.035*sin(q[0]*7+angle)*cos(q[2]*6+q[1]*5);
      return [x+w*r*q[0],y+h*(r*q[1]+tilt*q[0]),z+d*r*q[2],1];
    };
    const P=[],V=[];
    for(let k=0;k<=K;k++){P.push([]);V.push([]);for(let j=0;j<N;j++){const p=point(k,j);p[3]=max(.36,min(1.08,.72+.42*(p[1]-y)/h));P[k].push(p);V[k].push([0,0,0])}}
    if(seat!==false)for(let j=0;j<N;j++)for(let m=K/2,k=m,last=1/0;k>=0;k--){ // 贴地：最宽的一圈往下，一圈在地面上一点，一圈在土里
      const e=P[m][j],q=k<m?[mix(x,e[0],1+.03*(m-k)),0,mix(z,e[2],1+.03*(m-k)),.7]:e,g=floorAt(q[0],q[2]),up=(k-1)/(m-1); // up：1 = 刚好在最宽的一圈
      if(k<m)q[1]=min(last-.04,k<2?g-.3-.4*(1-k):g+.55*min(1,h)*up);last=q[1];const o=max(0,min(1,(q[1]-g)/(.6*min(1,h)+.05)));q[3]*=mix(.42,1,o*(2-o));P[k][j]=q;
    }
    for(let k=0;k<K;k++)for(let j=0;j<N;j++){ // 平均相邻的面，棱上就圆
      const l=(j+1)%N,a=P[k][j],b=P[k+1][j],c=P[k+1][l],e=P[k][l],u=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],v=[e[0]-b[0],e[1]-b[1],e[2]-b[2]];
      let m=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const s=hypot(...m)||1,o=m[0]*(a[0]+c[0]-2*x)+m[1]*(a[1]+c[1]-2*y)+m[2]*(a[2]+c[2]-2*z)<0?-1/s:1/s;
      for(const q of [V[k][j],V[k+1][j],V[k+1][l],V[k][l]])for(let i=0;i<3;i++)q[i]+=m[i]*o;
    }
    for(const row of V){const pole=row===V[0]||row===V[K];if(pole){const s=[0,1,2].map(i=>row.reduce((t,q)=>t+q[i],0));row.forEach(q=>{for(let i=0;i<3;i++)q[i]=s[i]})}for(const q of row){const l=hypot(...q)||1;for(let i=0;i<3;i++)q[i]/=l}}
    const from=seat!==false||detail===1&&K>4?1:0; // 埋在土里的最底一圈不画
    const face=(a,b,c,n)=>{if(seat!==true||[a,b,c].some(p=>p[1]>land(p[0],p[2])-.08))tri(a,b,c,tint,1,n)}; // 整片在山坡底下的看不见，不画（省下的给草房）
    for(let k=from;k<K;k++)for(let j=0;j<N;j++){
      const l=(j+1)%N;
      if(k>0)face(P[k][j],P[k+1][l],P[k][l],[V[k][j],V[k+1][l],V[k][l]]);
      if(k<K-1)face(P[k][j],P[k+1][j],P[k+1][l],[V[k][j],V[k+1][j],V[k+1][l]]);
    }
  }
  const rocks=[0xa68c74,0xa0917f,0x957663,0xb0957a,0x9c8474,0x9a938a];
  const pick=()=>pickOf(rocks),pick0=v=>rocks[floor(v)];
  for(let j=0;j<(lowPower?430:760);j++){
    if(j%8===0)yield;
    const x=range(-65,65),z=range(-64,64),d=station(x,z).d;
    const r=min(range(.5,4.8),(d-3.8)*.61);
    if(r<.4||z<-35&&abs(x)<26||x<-15&&z<-17)continue;
    const h=range(.5,1.7)*r;rock(x,land(x,z)-.24*h,z,r,h,r*.83,pick(),d<14&&r>.8?1:0,.08,true); // 埋掉四分之一
    if(d<17&&r>.5)skirts.push([x,z,r*1.05,r*.87]);
  }
  for(let j=0;j<(lowPower?460:710);j++){
    if(j%8===0)yield;
    const i=floor(rand()*10),s=rand()>.5?1:-1,t=rand(),[x,z]=at(i,t,s*range(1.21,1.75));
    const r=min(.71,(station(x,z).d-2.35)*.63);
    if(r>.23&&rand()<.64)rock(x,mix(path[i][2],path[i+1][2],t)-range(.42,.76),z,r,range(.29,.81),r*.84,pick(),r>.42?1:0,range(-.5,.5),true);
  }
  // 石头脚下的碎石；草在后面和草丛一起种
  const skirt=(x,z,w,d)=>{const a=jog(0,TAU);return [x+w*cos(a)*jog(1,1.16),z+d*sin(a)*jog(1,1.16)]};
  const pebble=(u,g,v,r)=>{
    const top=[u+jog(-.3,.3)*r,g+r*jog(.5,.9),v+jog(-.3,.3)*r,1.05],a=jog(0,TAU),c=pick0(jog(0,5.99)),q=[0,1,2,3,4].map(j=>[u+r*cos(a+j*1.2566),g-.04,v+r*sin(a+j*1.2566),.5]),o=[0,1,2,3,4].map(j=>[.8*cos(a+j*1.2566),.6,.8*sin(a+j*1.2566)]);
    for(let j=0;j<5;j++)tri(q[j],top,q[(j+1)%5],c,1,[o[j],[0,1,0],o[(j+1)%5]]);
  };
  for(const [x,z,w,d] of skirts)for(let k=0;k<(lowPower?2:5);k++){
    const [u,v]=skirt(x,z,w,d);if(station(u,v).d>=2.75)pebble(u,land(u,v),v,jog(.05,.17));
  }
  // 南崖石室。上方岩片跨过整幅步道，谷侧留采光缝。
  seed=73071;const big=lowPower?1:2;
  for(let j=-3;j<=3;j++){
    yield;
    const x=1.85*j,z=-23.465-x*8/43,y=32.35+x*.14;
    rock(x,y+1,z-5,2.55,4.65,2.08,pick(),big,.25,true);
    rock(x,y+4.95,z,2.3,1.39,5.62,pick(),big,.16);
    if(j===-2||j===2)rock(x,y+.8,z+4.55,1.49,3.51,1.55,pick(),big,.08,true);
  }
  // 山巅长石、天然岩台与形似鹫喙的挑石，留出向西南的视线。
  for(let j=0;j<17;j++){
    if(j%8===0)yield;
    rock(j*2-16,38,-55.9,2.2,range(2.8,4.1),1.4,pick(),1,.08,true);
    rock(j*2-16,37.6,-42.4,2.1,range(2.4,3.2),1.58,pick(),1,.08,true);
  }
  rock(-19,38,-50,3.2,5.4,4.1,0xa38a74,big);
  for(let j=0;j<21;j++)rand(); // 颈后那块大石原来用掉的随机数，后面的布置不动
  rock(4,41,-55.8,4.5,.89,1.36,0xbda287,big);
  // 峰脊西端天然讲石，低枝与崖边草丛在行走面外。
  const pad=pos.length;rock(-17.6,40.42,-49.2,3.1,.64,6,0xa08a74,big,0,40.2); // 讲石和鹫头石脚下的岩盘，接住平台的西沿
// 鹫峰岩：颈脊向南伸出、端部回钩，一层层的岩层（gijjhakuta-beak.js）；脚边的落石坐在岩盘上
  yield;const base=pos.slice(pad),topAt=(x,z)=>{let y=0;for(let k=0;k<base.length;k+=9){const [a,p,b,c,q,d,e,r,g]=base.slice(k,k+9),m=(c-a)*(g-b)-(d-b)*(e-a),X=x-a,Z=z-b,u=(X*(g-b)-Z*(e-a))/m,v=((c-a)*Z-(d-b)*X)/m;if(u>=0&&v>=0&&u+v<=1)y=max(y,p*(1-u-v)+q*u+r*v)}return y};
  let fourth=5150;const crag=beak(lowPower,()=>((fourth=Math.imul(1664525,fourth)+1013904223>>>0)/4294967296),ps=>T.ShapeUtils.triangulateShape(ps.map(p=>new T.Vector2(...p)),[]));yield;
  for(const b of crag.blocks){const y=topAt(b.x,b.z);if([[1,0],[-1,0],[0,1],[0,-1]].every(([u,v])=>topAt(b.x+u*b.g*1.5,b.z+v*b.g*1.5)>y-b.g*.6)&&y>40)crag.chunk(b,y)} // 有一角探出岩盘就不放
  for(const {p,n,k,c} of crag.faces)tri(...p.map((q,i)=>[...q,k[i]]),c,1,n);
  const low=[0,1,2,3,4,5,6,7,8,9].map(()=>jog(40.88,40.95));for(let j=0;j<9;j++){ // 台面西沿到岩盘：一条压实的土石，上面撒碎石，俯视看不到缝
    const z=-54.6+j*1.25,u=z+1.25,up=[0,1,0];quad([-14.97,40.985,z,.75],[-14.97,40.985,u,.75],[-16.5,low[j+1],u,1],[-16.5,low[j],z,1],0xa38d76,1,[up,up,up,up]);
    for(let k=0;k<(lowPower?2:4);k++)pebble(jog(-15.75,-15.08),40.94,jog(z,u),jog(.07,.2));
  }
  rock(-16.95,41.11,-49,1.56,.63,2.15,0x9d8a74,big,.08,41);
  rock(-18.35,41.83,-49.4,1.87,.92,2.1,0xa5826a,big,.08,41);
  for(let j=0;j<130;j++){
    if(j%8===0)yield;
    const x=range(-15,11),z=-49+(j%2?1:-1)*range(5.85,7.2);
    rock(x,40.54,z,.42,range(.41,.86),.51,pick(),0);
  }
  yield;batch('steps-and-rock',mats.stone);

  // ---------- 草木 ----------
  // 山顶平台两侧：坡面和石头里高的那个，每格 0.15 米。种在这里的照它落地，不会悬空
  const X0=-19,Z0=-60,CELL=.15,NX=220,NZ=130,crown=new Float32Array(NX*NZ).fill(-99),solid=sheets.at(-1).p;
  for(let k=0,f=0;k<solid.length;k+=9){
    if(!(f++&8191))yield;
    const [a,,b,c,,d,e,,g]=solid.subarray(k,k+9),x0=max(0,floor((min(a,c,e)-X0)/CELL)),x1=min(NX-1,floor((max(a,c,e)-X0)/CELL)),z0=max(0,floor((min(b,d,g)-Z0)/CELL)),z1=min(NZ-1,floor((max(b,d,g)-Z0)/CELL)),q=(c-a)*(g-b)-(d-b)*(e-a);
    if(x0>x1||z0>z1||abs(q)<1e-6)continue;
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){const x=X0+(i+.5)*CELL-a,z=Z0+(j+.5)*CELL-b,u=(x*(g-b)-z*(e-a))/q,v=((c-a)*z-(d-b)*x)/q;if(u>=0&&v>=0&&u+v<=1)crown[j*NX+i]=max(crown[j*NX+i],solid[k+1]*(1-u-v)+solid[k+4]*u+solid[k+7]*v)}
  }
  const rest=(x,z,y)=>{for(const a of [-.15,0,.15])for(const b of [-.15,0,.15])y=min(y,max(land(x+a,z+b),crown[floor((z+b-Z0)/CELL)*NX+floor((x+a-X0)/CELL)]??-99)-.03);return y}; // 一丛的根散开十几厘米，照最低的一处
  const barked=0x6d5340;
  function branch(p,q,r,t,k0=1,k1=1){
    const d=(j)=>[sin(j*TAU/6),0,cos(j*TAU/6)];
    for(let j=0;j<6;j++){
      const pt=(a,w,i,k)=>[a[0]+w*sin(i*TAU/6),a[1],a[2]+w*cos(i*TAU/6),k];
      quad(pt(p,r,j,k0),pt(p,r,j+1,k0),pt(q,t,j+1,k1),pt(q,t,j,k1),barked,1,[d(j),d(j+1),d(j+1),d(j)]);
    }
  }
  const sprays=[],greens=[0x6a7446,0x747c49,0x7e804c,0x657246,0x848450],unit=(x,y,z)=>{const l=hypot(x,y,z)||1;return [x/l,y/l,z/l]};
  function tree(x,z,h){
    const y=z<-54&&abs(x)<18?rest(x,z,40.4)-.15:land(x,z)-.27,base=[x,y,z],fork=[x+h*.065,y+h*.5,z],heart=[x,y+h*.72,z];
    branch(base,fork,h*.062,h*.035,.45,.8);
    const flower=rand()<.09,hue=floor(rand()*3);
    for(let j=0;j<5;j++){
      const a=j*TAU/5,dx=h*cos(a)*.32,dz=h*sin(a)*.32;
      const mid=[x+.68*dx,y+.66*h,z+.68*dz],tip=[x+dx,y+range(.78,1.07)*h,z+dz];
      branch(fork,mid,h*.034,.018*h,.8,.7);branch(mid,tip,.018*h,.006*h,.7,.7);
      const c=flower?0xbd9440:greens[(j+hue)%5];
      for(let k=0;k<(lowPower?6:11);k++){ // 单数的是外圈的小叶团，双数的大、靠里
        const odd=k%2,b=k*2.4, r=h*range(.05,.24)*(odd?1.1:.8),q=[tip[0]+r*cos(b),tip[1]+h*range(-.11,.10),tip[2]+r*sin(b)],o=unit(q[0]-heart[0],1.25*(q[1]-heart[1]),q[2]-heart[2]);
        sprays.push([...q,b+range(-1.6,1.6),h*range(.15,.25)*(odd?.68:1),c,o,max(.36,min(1.1,.74+.46*o[1]))]);
      }
    }
  }
  function shrub(x,y,z,h,c){ // 灌木：几枝细条，上面一团叶
    const m=[x,y+h*.35,z];
    for(let j=0;j<3;j++){const a=j*2.1+rand();quad([x,y-.1,z,.5],[x+.05,y-.1,z,.5],[x+.03+cos(a)*h*.4,y+h*.7,z+sin(a)*h*.4],[x+cos(a)*h*.4,y+h*.7,z+sin(a)*h*.4],barked)}
    for(let k=0;k<(lowPower?5:8);k++){const a=k*2.4,r=h*range(.12,.52),q=[x+r*cos(a),y+h*range(.3,.92),z+r*sin(a)],o=unit(q[0]-m[0],q[1]-m[1]+h*.12,q[2]-m[2]);const s=range(.34,.52);if(k<7)sprays.push([...q,a,h*s,c,o,max(.4,min(1.1,.62+.5*(q[1]-y)/h))])}
  }
  tree(-8,-57.7,6.9);tree(2,-58.2,5.2);
  // 近处的草房：圆的泥墙（下深上浅、有裂缝和草筋）、有深度的门洞、又厚又圆的草顶、檐口和坡上垂着长短不齐的草梢。
  // 样子照参考图（Gadaba 的圆草房，颜色取素的），和竹林精舍的草顶一个做法；尺寸是设计
  function nearHut(x,z,R,foot,top,r){
    const seg=30,turn=r(0,TAU),eave=top+1.46,rise=R*r(.8,.95),W=R*.84,dirt=[0xc29a72,0xb8906a,0xcaa47c][floor(r(0,2.99))],upper=0xd9c4a0,straw=[0xb59a60,0xa9905a,0xbba46c][floor(r(0,2.99))],dry=[0xd8c48c,0x8a7447,0xc7ae72,0x9d8f68];
    const on=(a,rad,h,ao=1)=>[x+rad*cos(a),h,z+rad*sin(a),ao],nor=(a,u=0)=>{const l=hypot(1,u);return [cos(a)/l,u/l,sin(a)/l]};
    // 门朝最近的一段路
    let face=0,best=1/0;for(let k=0;k<12;k++){const a=k*TAU/12,d=station(x+4*cos(a),z+4*sin(a)).d;if(d<best){best=d;face=a}}
    const half=.38/W,lintel=top+1.12,step=(TAU-2*half)/22,mid=top+.6;
    for(let k=0;k<22;k++){ // 泥墙：下面土红，上面刷一道白泥
      const a=face+half+k*step,b=a+step,g=r(.93,1.07),n4=[nor(a),nor(b),nor(b),nor(a)];
      quad(on(a,W*1.04,foot-.25,.7),on(b,W*1.04,foot-.25,.7),on(b,W,mid),on(a,W,mid),dirt,g,n4);
      quad(on(a,W,mid),on(b,W,mid),on(b,W*.98,eave+.1,.8),on(a,W*.98,eave+.1,.8),upper,g,n4);
    }
    // 门洞：门框往里缩，里面是暗的
    const inner=W-.36,l=face-half,h=face+half;
    quad(on(h,W,lintel),on(l,W,lintel),on(l,W*.98,eave+.1,.8),on(h,W*.98,eave+.1,.8),upper,1);
    for(const [a,s] of [[l,1],[h,-1]])quad(on(a,W*1.04,top-.1,.9),on(a+s*.07,inner,top-.1,.45),on(a+s*.07,inner,lintel,.4),on(a,W,lintel,.8),dirt,.9);
    quad(on(l,W,lintel,.7),on(h,W,lintel,.7),on(h-.07,inner,lintel,.3),on(l+.07,inner,lintel,.3),0x5c4632);
    quad(on(l+.07,inner,top-.1,.3),on(h-.07,inner,top-.1,.3),on(h-.07,inner,lintel,.3),on(l+.07,inner,lintel,.3),0x2b2018);
    for(const a of [l,h])quad(on(a-.05,W*1.07,top-.08),on(a+.05,W*1.07,top-.08),on(a+.05,W*1.04,lintel+.1),on(a-.05,W*1.04,lintel+.1),0x6f5a42);
    quad(on(l,W*1.06,lintel),on(h,W*1.06,lintel),on(h,W*1.06,lintel+.1),on(l,W*1.06,lintel+.1),0x6f5a42);
    // 裂缝和草筋
    const mark=(a,y,da,dy,wide,hex)=>{const out=W*(y<mid?1.04-.04*(y-foot)/(mid-foot):1)+.012;tri(on(a,out,y),on(a+wide,out,y),on(a+da,out,y+dy),hex,1)};
    for(let c=0;c<5;c++){let a=face+r(half+.3,TAU-half-.3),y=eave-r(0,.3);for(let j=0;j<4;j++){const da=r(-.07,.07),dy=-r(.1,.24);mark(a,y,da,dy,.016,0x6a5139);a+=da;y+=dy}}
    for(let c=0;c<24;c++)mark(face+r(half+.1,TAU-half-.1),r(top,eave-.1),r(-.09,.09),r(-.05,.08),.01,0xe2c78e);
    // 草顶：圆而厚
    const prof=[[R*1.0,eave-.02],[R*1.15,eave-.1],[R*1.22,eave+.07],[R*1.17,eave+.24],[R*.94,eave+rise*.55],[R*.62,eave+rise*.9],[R*.28,eave+rise*1.08],[.04,eave+rise*1.14]];
    const lump=[...Array(seg)].map(()=>r(.97,1.035));
    const rad=(t,i)=>{const k=floor(t)%seg,f=t-floor(t);return prof[i][0]*(lump[k]*(1-f)+lump[(k+1)%seg]*f)};
    const P=(k,i)=>on(turn+k*TAU/seg,rad(k,i),prof[i][1],i<1?.55:i<2?.8:1),N=(k,i)=>{const p=prof[max(0,i-1)],q=prof[min(prof.length-1,i+1)],dr=q[0]-p[0],dh=q[1]-p[1],l=hypot(dr,dh)||1,a=turn+k*TAU/seg;return [dh/l*cos(a),-dr/l,dh/l*sin(a)]};
    for(let k=0;k<seg;k++)for(let i=0;i+1<prof.length;i++)quad(P(k,i),P(k+1,i),P(k+1,i+1),P(k,i+1),straw,r(.93,1.07),[N(k,i),N(k+1,i),N(k+1,i+1),N(k,i+1)]);
    for(let k=0;k<seg;k++)quad(on(turn+k*TAU/seg,W*.9,eave+.06,.5),on(turn+(k+1)*TAU/seg,W*.9,eave+.06,.5),P(k+1,1),P(k,1),0x6a552f);
    // 顺坡的一根根草（深浅不一），不是一瓣一瓣
    for(let c=0;c<150;c++){const i=2+floor(r(0,4.99)),t=r(0,seg),a=turn+t*TAU/seg,f=r(0,.45),g=min(1,f+r(.45,.9)),at=(q,da)=>on(a+da,rad(t,i)*(1-q)+rad(t,i+1)*q+.018,prof[i][1]*(1-q)+prof[i+1][1]*q+.008),w=.018/max(.3,prof[i][0]);
      tri(at(g,r(-.04,.04)),at(f,-w),at(f,w),dry[floor(r(0,3.99))],1,[nor(a,.8),nor(a,.8),nor(a,.8)]);}
    // 垂下来的草梢：细、密、长短不一
    for(const [i,count,hang,out] of [[2,96,.28,.03],[1,64,.2,0],[4,48,.16,.05]])for(let t=0;t<count;t++){
      const u=(t+r(0,.8))*seg/count,a=turn+u*TAU/seg,d=rad(u,i),h=prof[i][1]+.02,w=.55*PI/count;
      tri(on(a-w,d+.02,h),on(a+w,d+.02,h),on(a+r(-w,w),d+out+.02,h-hang*r(.35,1.3),.85),r(0,1)<.6?straw:dry[floor(r(0,3.99))],r(.85,1.12),[nor(a,.5),nor(a,.5),nor(a,.5)]);
    }
  }
  // 小草房：《四分律》卷50「於耆闍崛山作六十別房」。散在坡上石间，只做几间看得出是房的；样子、位置、间数是设计（docs/sutra/places/gijjhakuta.md）
  const huts=[];
  {
    let own=50060;const r=(a,b)=>mix(a,b,(own=Math.imul(1664525,own)+1013904223>>>0)/4294967296);
    for(const [near,count,d0,d1] of [[true,9,6.2,13],[false,15,17,46]])for(let tries=0,made=0;made<count&&tries<6000;tries++){
      const x=r(-60,60),z=r(-52,56),q=station(x,z),y=land(x,z),R=near?r(1.15,1.4):r(1.3,1.7);
      if(q.d<d0||q.d>d1||z<-35&&abs(x)<28||x<-10&&z<-20||abs(x)<11&&abs(z+23)<11||near&&(y-q.y>3||y-q.y<-2.5))continue;
      const around=[[R,0],[-R,0],[0,R],[0,-R]].map(([u,v])=>land(x+u,z+v)),foot=min(y,...around);
      if(max(y,...around)-foot>1.3||pits.some(([u,v,w,d])=>hypot((x-u)/(w+R),(z-v)/(d+R))<1)||huts.some(h=>hypot(x-h[0],z-h[1])<(near?5:4)))continue;
      made++;huts.push([x,z,R]);pits.push([x,z,R,R]);
      if(!near){const sides=5,turn=r(0,TAU),top=max(y,...around),eave=top+1.25,peak=eave+R*r(.95,1.15);
        const ring=(k,rad,h,ao)=>{const a=turn+k*TAU/sides;return [x+rad*cos(a),h,z+rad*sin(a),ao]};
        const wall=[0x9b7b55,0x8f714f,0xa4845c][floor(r(0,2.99))],thatch=[0xc2a260,0xb39455,0xa98c52][floor(r(0,2.99))];
        for(let k=0;k<sides;k++){const shade=r(.82,1.14);
          quad(ring(k,R*.82,foot-.25,.55),ring(k+1,R*.82,foot-.25,.55),ring(k+1,R*.82,eave,.8),ring(k,R*.82,eave,.8),wall);
          quad(ring(k,R*1.2,eave-.2,.7),ring(k+1,R*1.2,eave-.2,.7),ring(k+1,R*.8,eave+(peak-eave)*.6,1),ring(k,R*.8,eave+(peak-eave)*.6,1),thatch,shade);
          tri(ring(k,R*.8,eave+(peak-eave)*.6,1),ring(k+1,R*.8,eave+(peak-eave)*.6,1),[x,peak,z,1.1],thatch,shade*1.05);
        }
        continue;
      }
      nearHut(x,z,R,foot,max(y,...around),r);
    }
  }
  // 房子周围不长树和灌木：照常算（后面的布置不动），画出来的丢掉
  const clear=(x,z,w,grow)=>{const n=pos.length,c=casts.length,m=sprays.length;grow();if(huts.some(([u,v,R])=>hypot(x-u,z-v)<R+w)){pos.length=n;colors.length=n/3*4;norms.length=n/3*4;casts.length=c;sprays.length=m}};
  // 草：一丛几片弯叶，根暗尖亮
  const blade=(x,y,z,a,l,h,w,c)=>{const dx=cos(a),dz=sin(a),k=[dx*.25,.95,dz*.25],m=[x+dx*l*.42,y+h*.68,z+dz*l*.42],s=[-dz*w,dx*w];tri([x-s[0],y,z-s[1],.38],[x+s[0],y,z+s[1],.38],[m[0]+s[0]*.7,m[1],m[2]+s[1]*.7,.95],c,1,[k,k,k]);tri([m[0]+s[0]*.7,m[1],m[2]+s[1]*.7,.95],[x-s[0],y,z-s[1],.38],[x+dx*l,y+h*.92,z+dz*l,1.25],c,1,[k,k,k])};
  const straw=[0xa58f58,0x98884e,0x7f8648,0x6c7a40,0xb29c66];
  const tuft=(x,y,z,h,count,c)=>{shade=0;for(let k=0;k<count;k++)blade(x+range(-.1,.1),y-.06,z+range(-.1,.1),k*2.4+range(-.4,.4),h*range(.15,.6),h*range(.65,1.2),range(.007,.015)*(1+h),c);shade=1};
  for(let j=0;j<370;j++){
    if(j%8===0)yield;
    const x=range(-16,12),z=-49+(j%2?1:-1)*range(5.35,7.28);
    if(x<-11&&z>-49)continue;
    tuft(x,rest(x,z,40.42),z,range(.5,1.25),lowPower?5:7,pickOf(straw));
  }
  for(let j=0;j<(lowPower?330:560);j++){
    if(j%8===0)yield;
    const x=range(-65,65),z=range(-55,65),d=station(x,z).d;
    if(d<8.9||x<-10&&z<0||z<-32&&x<12||abs(x)<10&&abs(z+23)<10)continue;
    const h=range(3.6,8.1);clear(x,z,h*.36,()=>tree(x,z,h));
  }
  // 路边近处：草丛密、灌木、落叶；远一点草疏
  for(let j=0;j<(lowPower?1200:2100);j++){
    if(j%16===0)yield;
    const close=j%3>0,i=floor(rand()*11),t=rand(),[x,z]=close?at(i,t,(rand()>.5?1:-1)*(1.16+2.2*rand()**1.7)):[range(-64,64),range(-57,64)],d=station(x,z).d;
    if(d<path[close?i:0][3]+.12&&close||d<2.7||z<-39&&abs(x)<24||abs(x)<8&&abs(z+23)<8)continue;
    const y=land(x,z);tuft(x,y,z,range(.25,close?.62:.95),lowPower?4:6,pickOf(straw));
  }
  for(const [x,z,w,d] of skirts)for(let k=0;k<(lowPower?2:4);k++){const [u,v]=skirt(x,z,w,d);if(station(u,v).d>2.75)tuft(u,land(u,v),v,jog(.28,.62),lowPower?3:4,straw[floor(jog(0,4.99))])}
  yield;
  for(let j=0;j<(lowPower?170:330);j++){
    if(j%8===0)yield;
    const i=floor(rand()*11),[x,z]=at(i,rand(),(rand()>.5?1:-1)*range(1.7,4.2)),d=station(x,z).d;
    if(d<4||z<-39&&abs(x)<24||abs(x)<9&&abs(z+23)<9)continue;
    const h=range(.7,1.5),c=rand()<.1?0xb99244:pickOf(greens);clear(x,z,1,()=>shrub(x,land(x,z),z,h,c));
  }
  for(let j=0;j<(lowPower?150:320);j++){ // 坡上的灌木，和路离得远，只留往王舍城看的一面空着
    if(j%8===0)yield;
    const x=range(-66,66),z=range(-60,64),d=station(x,z).d;
    if(d<5||x<-14&&z<-36&&z>-56||abs(x)<9&&abs(z+23)<9||z<-39&&abs(x)<24)continue;
    const h=range(.9,2.1),c=rand()<.06?0xb99244:pickOf(greens);clear(x,z,1.2,()=>shrub(x,land(x,z),z,h,c));
  }
  for(let j=0;j<26;j++){const x=range(-14,11),s=j%2?1:-1;if(x<-8&&s>0)continue;const z=-49+s*range(6.3,7.4);shrub(x,rest(x,z,40.35),z,range(.6,1.05),pickOf(greens))}
  // 落叶：石阶上、路边。多半被脚步扫到两边
  const fallen=[0xb5622c,0xc98a3a,0x9a5a32,0xd2a64c,0x8a7038];shade=0;
  for(let j=0;j<(lowPower?700:1700);j++){
    if(j%16===0)yield;
    const i=floor(rand()*12),q=steps[i]||16,o=floor(rand()*q),f=(o+range(.12,.9))/q,s=(rand()>.5?1:-1)*(1-rand()**2.2*.9)*.99,[x,z]=at(i,f,s),y=mix(path[i][2],path[i+1][2],(o+.5)/q)+.02,a=rand()*TAU,l=range(.05,.10),w=l*.5,u=[cos(a),sin(a)],up=[0,1,0],lift=range(0,.03);
    quad([x-u[0]*l,y,z-u[1]*l],[x+u[1]*w,y+lift,z-u[0]*w],[x+u[0]*l,y,z+u[1]*l],[x-u[1]*w,y+lift,z+u[0]*w],pickOf(fallen),1,[up,up,up,up]);
  }
  shade=1;
  yield;batch('grove',mats.grove);
  // 每张叶簇有透空的分枝和明暗不同的叶片，共用一个程序生成的裁切图。
  const M=256,pixels=new Uint8Array(M*M*4);for(let i=0;i<M*M;i++)pixels.set([120,120,120,0],i*4);
  for(let j=0;j<620;j++){
    if(j%8===0)yield;
    const a=rand()*TAU,r=Math.sqrt(rand()),x=M/2+M*.41*r*cos(a),y=M/2+M*.41*r*sin(a),t=a+range(-.7,.7);
    const l=range(7,13.5),v=range(95,255)*(1-.25*(1-r)),w=l*range(.30,.44),B=14;
    for(let i=-B;i<=B;i++)for(let k=-B;k<=B;k++){
      const e=(cos(t)*i+sin(t)*k)/l,o=(cos(t)*k-sin(t)*i)/w;if(abs(e)>1||abs(o)>(1-e*e)*(1-.25*e))continue;
      const X=floor(x+i),Y=floor(y+k);if(X<0||Y<0||X>=M||Y>=M)continue;const g=min(255,v*(abs(o)<.13?.72:1)*(.9+.12*o));pixels.set([g,g,g,255],4*(X+M*Y));
    }
  }
  const tex=new T.DataTexture(pixels,M,M);tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.anisotropy=2;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;mats.share.leaf.value=tex;
  const uv=[];
  let count=0;for(const [x,y,z,a,w,c,o,k] of sprays){
    if(!(count++&255))yield;
    const b=range(.42,1.3),e=cos(b),f=sin(b),t=range(-.55,.55),own=jog(.84,1.14),pt=(u,v)=>{const s=v+t*u;return [x+w*(u*cos(a)-e*s*sin(a)),y+w*f*s,z+w*(u*sin(a)+e*s*cos(a)),k*(v>0?1.08:.86)]},m=(u,v)=>unit(o[0]+.35*u*cos(a),o[1]+.3*v+.15,o[2]+.35*u*sin(a));
    quad(pt(-1,-1),pt(1,-1),pt(1,1),pt(-1,1),c,own,[m(-1,-1),m(1,-1),m(1,1),m(-1,1)]);uv.push(0,0,1,0,1,1,1,1,0,1,0,0);
  }
  yield;batch('leaves',mats.leaves,uv);
  yield;mats.share.contact.value=yield* touching(pits,S);
  yield;mats.share.high.value=yield* castShadows(sheets,lowPower,{data:pixels,n:M});
  const far=yield* farView(root,lowPower,tex);
  const before=scene.onBeforeRender,{peek}=mats.share;scene.onBeforeRender=(_r,_s,camera)=>{if(camera.isPerspectiveCamera)for(const f of peeks)f(camera.position,peek.value,peek.value.w>.5)};
  return {root,share:mats.share,far,update(){},dispose(){root.removeFromParent();scene.onBeforeRender=before;scene.fog=oldFog;for(const u of Object.values(mats.share))u.value?.isTexture&&u.value.dispose();root.traverse(o=>{o.material?.uniforms?.map?.value?.dispose();o.geometry?.dispose();for(const m of [o.material].flat())m?.dispose()})}};
}
