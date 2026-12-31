// 静山寺 · 维摩诘宅的材质（设计）：砖、灰泥、木、瓦、石、布、叶照位置画，不下载贴图；净地映出座和窗；座是金和宝，花纹用 carve-kit.js 算好的那几张。
// 都从 MeshStandardMaterial 改，和访客、天人、比丘用同一套灯。共用的 uniform 由 vimalakirti-scene.js 每格写。
import * as T from '../vendor/three.module.min.js';
import { FLOOR, ROOM, SEATS } from '../shared/vimalakirti.js';
import { DISH_GLSL, FLIGHT, WINDOW } from './vimalakirti-grow.js';

export const STUFF = { plain: 0, brick: 1, plaster: 2, woodY: 3, woodX: 4, woodZ: 5, tile: 6, stone: 7, cloth: 8, leaf: 9, sand: 10, gold: 11, mat: 12, flame: 13 };
const f = (v) => (Number.isInteger(v) ? v + '.' : String(v));
const NOISE = `float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ns(vec2 p){ vec2 i=floor(p),u=p-i; u=u*u*(3.-2.*u); return mix(mix(hs(i),hs(i+vec2(1.,0.)),u.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),u.x),u.y); }
float fb(vec2 p){ return ns(p)*.55+ns(p*2.13+7.1)*.3+ns(p*4.31+3.7)*.15; }`;
// 高低 h 让法线跟着起伏（照屏幕上相邻两点算，任何面都能用）
const BUMP = `vec3 raise(vec3 n, vec3 P, float h){ vec3 dx=dFdx(P), dy=dFdy(P), a=cross(dy,n), b=cross(n,dx); float d=dot(dx,a); vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b); return normalize(abs(d)*n-g+1e-9*n); }`;
const PAINT = `float sH=0., sR=.9, sM=0., sG=0.;
void stuff(vec3 P, vec3 N, inout vec3 c, float far){ int k=int(vStuff.x+.5); vec3 a=abs(N); vec2 q=a.y>a.x&&a.y>a.z?P.xz:a.x>a.z?P.zy:P.xy; float fine=1.-smoothstep(6.,26.,far); sR=vStuff.y; sG=vStuff.z;
  if(k==1){ vec2 b=vec2(q.x/.42,q.y/.085); if(a.y>.7) b.y=q.y/.24; float row=floor(b.y); b.x+=.5*mod(row,2.); vec2 id=vec2(floor(b.x),row), e=fract(b); e=min(e,1.-e)*vec2(.42,a.y>.7?.24:.085); float px=length(fwidth(q)), gap=smoothstep(.003,.010+px,min(e.x,e.y)), r=hs(id), g=fb(q*1.3);
    c*=mix(1.,.72+.42*r,mix(.45,1.,fine))*(.80+.36*g); c=mix(c,c.gbr*vec3(1.05,1.25,1.2),.10*step(.86,r)); c=mix(vec3(.40,.31,.21)*(.75+.4*g),c,mix(.86,gap,fine)); c*=mix(.68,1.,smoothstep(-.05,.55,P.y+.35*g-.1)); sH=(gap*.006+.004*r+.004*ns(q*46.))*fine; }
  else if(k==2){ float g=fb(q*.9+3.), d=fb(vec2(q.x*2.3+g*2.,q.y*5.)), crack=abs(ns(q*1.7+11.)-.5); c*=.78+.26*g+.18*d; c=mix(c,c*vec3(.62,.50,.40),.42*smoothstep(.75,.05,P.y-${f(FLOOR)}+.5*g-.25)*vStuff.y); c*=1.-.10*fine*smoothstep(.012,.0,crack)*smoothstep(.45,.65,ns(q*.6)); c=mix(c,vec3(.44,.27,.17),.38*fine*smoothstep(.735,.77,fb(q*1.15+21.))); sH=(.010*d+.0025*ns(q*60.))*fine; }
  else if(k>=3&&k<=5){ vec3 w=k==3?P.yxz:k==4?P.xyz:P.zxy; float t=w.y*a.x+w.z+w.y, g=fb(vec2(w.x*.7,t*9.)), l=ns(vec2(w.x*1.6+g*2.,t*58.)), knot=smoothstep(.8,.9,ns(vec2(w.x*.9,t*3.))); c*=.66+.5*g; c*=1.-.32*l*mix(.4,1.,fine); c*=1.-.35*knot; sH=(.003*l+.006*g)*fine; sR=.72-.16*l; }
  else if(k==6){ vec2 b=q/vec2(.26,.34); float row=floor(b.y), r=hs(vec2(floor(b.x),row)), u=fract(b.x)-.5, v=fract(b.y); c*=.70+.42*r+.2*(fb(q*.7)-.5); c*=mix(1.,(.62+.38*smoothstep(.5,.2,abs(u)))*(.70+.30*smoothstep(0.,.16,v)),fine); sH=(.03*(1.-4.*u*u)+.02*v)*fine; }
  else if(k==7){ float g=fb(q*2.1), s=ns(q*34.); c*=.80+.30*g+.10*s; sH=.0022*s*fine; }
  else if(k==8){ float g=ns(q*vec2(210.,190.)); c*=.93+.09*g*fine; sR=.95; sG+=.0; }
  else if(k==9){ float g=ns(P.xz*9.+P.y*7.), s=ns(P.xy*17.+P.z*11.); c*=.55+.6*g+.35*s; c=mix(c,c*vec3(1.5,1.25,.7),.35*s); sH=.05*s; }
  else if(k==10){ float g=fb(P.xz*.32), d=fb(P.xz*2.2), s=ns(P.xz*31.), rut=smoothstep(.10,.0,abs(fract(P.z*.42+.06*sin(P.x*.4))-.5)); c*=.76+.30*g+.18*d; c*=1.-.10*s*fine; c=mix(c,c*vec3(.80,.74,.66),.5*smoothstep(.52,.7,g)); sH=(.010*d+.004*s)*fine; }
  else if(k==11){ sM=1.; sR=.30+.16*ns(q*7.); }
  else if(k==12){ vec2 b=q*vec2(26.,26.); float over=mod(floor(b.x)+floor(b.y),2.), u=over>.5?fract(b.x):fract(b.y); c*=mix(.95,.72+.4*sin(3.1416*u),fine)*(.9+.2*fb(q*3.)); sH=.004*sin(3.1416*u)*fine; }
}`;
const base = (u, more) => { const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, ...more }); m.userData.shared = u; return m; };
const SCALED = `vec3 transformed=vec3(position.x*uRoom.x/${f(ROOM.long)},${f(FLOOR)}+(position.y-${f(FLOOR)})*uHigh/${f(ROOM.high)},position.z*uRoom.y/${f(ROOM.half)});`;
const HEAD = `varying vec3 wpos; varying vec3 vStuff; uniform float uK;`;
const swap = (s, list) => list.reduce((q, [a, b]) => { if (!q.includes(a)) throw new Error('着色器里没有 ' + a); return q.replace(a, b); }, s);
const FRAGS = (pre, paint, post = '') => [
  ['void main() {', pre + 'void main() {'], ['#include <color_fragment>', '#include <color_fragment>\n' + paint],
  ['#include <roughnessmap_fragment>', 'float roughnessFactor=sR;'], ['#include <metalnessmap_fragment>', 'float metalnessFactor=sM;'],
  ['#include <aomap_fragment>', '#include <aomap_fragment>\n' + post]];

// ---- 宅院、街、城、床、小件：花样照世界的位置 ----
// scaled：丈室的墙、梁、窗照小室的样子做一次，画的时候照现在多大放大；花样照小室里的位置，所以墙退多远都是同一面墙
export function building(u, { scaled = false } = {}) {
  const m = base(u); m.name = scaled ? 'vima-room' : 'vima-build';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = swap(s.vertexShader, [['void main() {', `attribute vec3 mat; varying vec3 vRest; uniform vec3 uRoom; uniform float uHigh; ${HEAD}\nvoid main() { vStuff=mat; vRest=position;`],
      ['#include <begin_vertex>', scaled ? SCALED : 'vec3 transformed=position;'], ['#include <project_vertex>', '#include <project_vertex>\nwpos=transformed;']]);
    s.fragmentShader = swap(s.fragmentShader, FRAGS(`varying vec3 vRest; ${HEAD}\n${NOISE}${BUMP}${PAINT}`, `vec3 pN=normalize(cross(dFdx(vRest),dFdy(vRest))); stuff(vRest,pN,diffuseColor.rgb,distance(cameraPosition,wpos)${scaled ? '*.4*(1.-.8*uK)' : ''});${scaled ? ' { float g=dot(diffuseColor.rgb,vec3(.3,.55,.15)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.83,.75)*(.55+.75*smoothstep(0.,.55,g)),.62*uK); }' : ''}`, `totalEmissiveRadiance+=diffuseColor.rgb*sG*${scaled ? 'mix(1.,3.2,uK)' : '1.'};${scaled ? `reflectedLight.indirectDiffuse*=mix(.55+.45*smoothstep(0.,.8,min(min(vRest.y-${f(FLOOR)},${f(FLOOR + ROOM.high)}-vRest.y),min(${f(ROOM.half)}-abs(vRest.z),${f(ROOM.long)}-vRest.x)+.25)),1.,uK);` : ''}`));
    s.fragmentShader = swap(s.fragmentShader, [['#include <normal_fragment_maps>', 'if(sH!=0.) normal=raise(normal,-vViewPosition,sH);']]);
  };
  m.customProgramCacheKey = () => 'vima' + scaled; return m;
}

// 墙退开的时候，影子里的墙也要跟着大
export function wallShade(u) { const m = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('void main() {', 'uniform vec3 uRoom; uniform float uHigh;\nvoid main() {').replace('#include <begin_vertex>', SCALED); }; return m; }
// ---- 师子座 ----
// kind：0 石 1 金 2 嵌金花的琉璃 3 珠 4 绢 5 宝；layer：花纹是第几张
const THRONE = `uniform highp sampler2DArray uCarve; varying vec2 vU; varying vec4 vKind; varying vec3 wpos; varying float vHigh; float sR=.5, sM=0., sG=0.; vec3 sN=vec3(0.,0.,1.);
void rich(inout vec3 c){ c*=c; int k=int(vKind.x+.5); vec4 t=texture(uCarve,vec3(vU,floor(vKind.y+.5))); vec3 au=vec3(.95,.62,.20); sN=vec3((t.xy*2.-1.)*1.1,1.);
  if(k==1||k==7||k==8||k==9){ sM=1.; c=au*mix(vec3(1.),c*1.35,.45)*mix(.50,1.12,t.z); sR=mix(.42,.24,t.z); }
  else if(k==2){ float g=smoothstep(.35,.65,t.w); c=mix(c*1.25,au,g); sM=g; sR=mix(.14,.30,g); }
  else if(k==4){ float g=smoothstep(.35,.65,t.w); c=mix(c,au*.8,g*.8); sM=.6*g; sR=.62; }
  else if(k==3){ sR=.16; } else if(k==5){ sR=.07; sG=.35; c*=1.2; } else sR=.6; c*=mix(.42,1.,vKind.z); }`;
// 座自己有光（经：「嚴飾第一」）：金面映着整间室的亮，凹处深；离地的时候底下亮一点
const AGLOW = `{ float e=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.); totalEmissiveRadiance+=diffuseColor.rgb*(.10+.22*sM+sG+.35*e)*uGold; reflectedLight.indirectSpecular*=mix(1.,.35+.65*AO,sM); }`;
const PLACE = `{ vec4 at=flight(); float c=cos(seat.w), n=sin(seat.w); vec3 q=transformed; transformed=vec3(q.x*c+q.z*n,q.y,-q.x*n+q.z*c)+at.xyz; if(at.w<.5||skip>.5) transformed=vec3(0.,-1e5,0.); }`;
const TURN = 'float tc=cos(seat.w), tn=sin(seat.w); objectNormal=vec3(objectNormal.x*tc+objectNormal.z*tn,objectNormal.y,-objectNormal.x*tn+objectNormal.z*tc);';
// placed：在着色器里摆（中、远）；不然用普通的 instanceMatrix（近）
export function throne(u, placed) {
  const m = base(u); m.name = 'vima-throne';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = swap(s.vertexShader, [['void main() {', `attribute vec2 carve; attribute vec4 kind; varying vec2 vU; varying vec4 vKind; varying vec3 wpos; varying float vHigh; ${placed ? 'attribute float skip; ' + FLIGHT : ''}\nvoid main() { vU=carve; vKind=vec4(floor(kind.x*255.+.5),floor(kind.y*255.+.5),kind.zw); vHigh=position.y;`],
      ...(placed ? [['#include <defaultnormal_vertex>', TURN + '\n#include <defaultnormal_vertex>'], ['#include <begin_vertex>', '#include <begin_vertex>\n' + PLACE]] : []),
      ['#include <project_vertex>', `#include <project_vertex>\nwpos=(${placed ? '' : 'instanceMatrix*'}vec4(transformed,1.)).xyz;`]]);
    s.fragmentShader = swap(s.fragmentShader, [...FRAGS(`uniform float uGold; ${THRONE}\n`, 'rich(diffuseColor.rgb);', AGLOW.replace('AO', 'vKind.z')), ['#include <normal_fragment_maps>', `{ vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition); vec2 p=dFdx(vU),q=dFdy(vU); vec3 A=a*q.y-b*p.y,B=b*p.x-a*q.x; float w=sign(p.x*q.y-q.x*p.y)*inversesqrt(max(dot(A,A),dot(B,B))+1e-20); normal=normalize(normal+(A*sN.x+B*sN.y)*w*.8); }`]]);
  };
  m.customProgramCacheKey = () => 'vima-throne' + placed; return m;
}
// 远的一张卡：照近处的座当场拍两张（颜色和盖住几成；法线、凹处、是不是金），灯照上去和近处同一套算法
export const CARD = { w: 7.4, h: 13.2 };
const CARD_TEX = `uniform sampler2D uFace, uForm;`;
export function card(u) {
  const m = base(u, { vertexColors: false, side: T.FrontSide }); m.name = 'vima-card';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = swap(s.vertexShader, [['void main() {', `varying vec2 vU; varying vec3 wpos; varying vec2 vTurn; attribute float skip; ${FLIGHT}\nvoid main() { vU=uv; vTurn=vec2(cos(seat.w),sin(seat.w));`], ['#include <defaultnormal_vertex>', TURN + '\n#include <defaultnormal_vertex>'], ['#include <begin_vertex>', '#include <begin_vertex>\n' + PLACE], ['#include <project_vertex>', '#include <project_vertex>\nwpos=transformed;']]);
    s.fragmentShader = swap(s.fragmentShader, [...FRAGS(`uniform float uGold; uniform vec3 uWin; varying vec2 vU; varying vec3 wpos; varying vec2 vTurn; ${CARD_TEX} float sR=.35, sM=0., sG=0., sA=1.;\n`,
      `{ vec4 t=texture2D(uFace,vU); vec2 d=fwidth(vU)*vec2(256.,512.); float far=smoothstep(1.,14.,max(d.x,d.y)); if(t.a<mix(.5,.16,far)) discard; diffuseColor.rgb=t.rgb/max(t.a,.05); vec4 g=texture2D(uForm,vU)/max(t.a,.05); sM=g.a; sA=g.b; sR=mix(.55,.30,sM)+.12*far; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.58,.16)*(.35+.9*dot(diffuseColor.rgb,vec3(.4,.5,.1))),.75*smoothstep(80.,520.,distance(cameraPosition,wpos))); }`, AGLOW.replace('AO', 'sA') + ` { float d=length(vViewPosition), go=smoothstep(90.,700.,d); vec2 cell=floor(wpos.xz/2.5)+floor(wpos.y/1.5)*7.; float h=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453), tw=pow(.5+.5*sin(uWin.z*(.5+h)+h*40.),12.); totalEmissiveRadiance+=vec3(1.,.66,.24)*uGold*(go*(.10+.34*diffuseColor.g)+tw*h*1.3*smoothstep(30.,120.,d)*(1.-.6*go)); }`),
      ['#include <normal_fragment_maps>', `{ vec4 g=texture2D(uForm,vU)/max(texture2D(uFace,vU).a,.05); vec3 q=vec3(g.xy*2.-1.,0.); q.z=sqrt(max(.04,1.-dot(q.xy,q.xy))); normal=normalize((viewMatrix*vec4(q.x*vTurn.x+q.z*vTurn.y,q.y,-q.x*vTurn.y+q.z*vTurn.x,0.)).xyz); }`]]);
  };
  m.customProgramCacheKey = () => 'vima-card'; return m;
}
export function photograph(renderer, geometry, carve) { // 拍座的正面，回传两张
  const size = [256, 512], made = [], cam = new T.OrthographicCamera(-CARD.w / 2, CARD.w / 2, CARD.h, 0, .1, 20), scene = new T.Scene(), was = { target: renderer.getRenderTarget(), color: renderer.getClearColor(new T.Color()), alpha: renderer.getClearAlpha(), tone: renderer.toneMapping, shadow: renderer.shadowMap.needsUpdate }; cam.position.z = 10;
  renderer.toneMapping = T.NoToneMapping; renderer.setClearColor(0, 0);
  for (const pass of [0, 1]) {
    const target = new T.WebGLRenderTarget(...size, { type: pass ? T.UnsignedByteType : T.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, anisotropy: 4 });
    const mat = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uCarve: { value: carve } }, blending: T.NoBlending, vertexShader: `attribute vec3 color; attribute vec2 carve; attribute vec4 kind; varying vec3 vC, vN, wpos; varying vec2 vU; varying vec4 vKind; varying float vHigh; void main(){ vC=color; vN=normal; vU=carve; vKind=vec4(floor(kind.x*255.+.5),floor(kind.y*255.+.5),kind.zw); wpos=position; vHigh=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `precision highp sampler2DArray; varying vec3 vC, vN; ${THRONE}\nvoid main(){ vec3 c=vC; rich(c); ${pass ? 'vec3 n=normalize(vN); if(n.z<0.) n=-n; gl_FragColor=vec4(n.xy*.5+.5,vKind.z,sM);' : 'gl_FragColor=vec4(c,1.);'} }` });
    const mesh = new T.Mesh(geometry, mat); mesh.frustumCulled = false; scene.add(mesh); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam); scene.remove(mesh); mat.dispose(); made.push(target);
  }
  renderer.setRenderTarget(was.target); renderer.setClearColor(was.color, was.alpha); renderer.toneMapping = was.tone; return made;
}

// ---- 室里的地：小的时候是旧砖地；墙退开以后是一整片琉璃净地，映出一排排的座、窗和人脚下的光（净地的样子是设计） ----
export function ground(u, low) {
  const m = base(u, { vertexColors: false, side: T.FrontSide }); m.name = 'vima-ground'; const P = SEATS.pitch;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = swap(s.vertexShader, [['void main() {', 'varying vec3 wpos;\nvoid main() {'], ['#include <project_vertex>', '#include <project_vertex>\nwpos=transformed;']]);
    s.fragmentShader = swap(s.fragmentShader, [...FRAGS(`varying vec3 wpos; uniform float uK, uGold; uniform vec3 uRoom, uWin; uniform float uHigh; ${CARD_TEX} ${NOISE}${BUMP}${DISH_GLSL} float sH=0., sR=.9, sM=0.;
vec4 rowAt(vec3 A, vec3 R, float r, float blur){ // 映出第几排的座：射线碰到那一排的竖面，看落在哪一座的哪里
  float x=${f(SEATS.x0)}+r*${f(P)}, t=(x-A.x)/R.x; if(t<=0.) return vec4(0.); vec3 h=A+R*t; float az=abs(h.z), c=floor((az-${f(SEATS.z0 - P / 2)})/${f(P)}); if(c<0.||c>124.||r<0.||r>127.) return vec4(0.);
  float z=${f(SEATS.z0)}+c*${f(P)}, y=h.y-dish(vec2(x,z)), land=13.6-3.4*sqrt(clamp((length(vec2(x,z))-26.)/1820.,0.,1.)); if(c<1.5&&r<.5) land=17.; vec2 q=vec2((az-z)*sign(h.z)/${f(CARD.w)}+.5,y/${f(CARD.h)}); if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return vec4(0.);
  vec4 k=textureLod(uFace,vec2(1.-q.x,q.y),clamp(blur+log2(1.+t*.03),0.,6.)); return vec4(k.rgb*(1.1+1.2*k.g),k.a)*smoothstep(land-.2,land+.6,uWin.z); }
vec3 seen(vec3 A, vec3 R, float blur){ vec3 sky=mix(vec3(.50,.55,.52),vec3(1.,.98,.88),smoothstep(0.,.5,R.y)); vec3 o=sky*uGold*.55; float t=(uRoom.x-A.x)/max(R.x,1e-3); vec2 w=vec2(A.z+R.z*t,A.y+R.y*t-${f(FLOOR)}-uRoom.z)/uWin.xy; float soft=.25+blur*.15; if(R.x>0.) o+=vec3(2.6,2.1,1.35)*uGold*smoothstep(1.+soft,1.-soft,abs(w.x))*smoothstep(1.+soft*3.,1.-soft,abs(w.y));
  if(R.x>.02){ float r0=max(0.,ceil((A.x-${f(SEATS.x0)})/${f(P)})), a=1.; vec3 g=vec3(0.); for(int i=0;i<${low ? 3 : 7};i++){ vec4 k=rowAt(A,R,r0+float(i),blur); g+=k.rgb*a; a*=1.-clamp(k.a,0.,1.); if(a<.05) break; } o=o*a+g*uGold; } return o; }\n`, `
  float away=distance(cameraPosition,wpos), fine=1.-smoothstep(5.,22.,away), old=(1.-smoothstep(.0,.9,uK*1.6-min(.55,.25*length(wpos.xz)/6.)));
  { vec2 q=wpos.xz, b=q/vec2(.44,.29); float row=floor(b.y); b.x+=.5*mod(row,2.); vec2 e=fract(b); e=min(e,1.-e)*vec2(.44,.29); float gap=smoothstep(.002,.011+length(fwidth(q)),min(e.x,e.y)), r=hs(vec2(floor(b.x),row)), g=fb(q*1.7); vec3 brick=vec3(.33,.170,.098)*(.62+.5*r)*(.7+.5*g); brick=mix(vec3(.17,.12,.08),brick,mix(.85,gap,fine)); brick=mix(brick,vec3(.30,.22,.14),.45*smoothstep(.5,.72,fb(q*.9+5.)));
    vec2 c=abs(fract(q/${f(P)}+vec2(.4,.5))-.5)*${f(P)}; float px=length(fwidth(q))*.8, line=smoothstep(.035+px,.02,min(c.x,c.y))*min(1.,.05/px+.12), deep=fb(q*.045+2.), vein=smoothstep(.06,.0,abs(fb(q*.21+deep)-.5))*fine; vec3 pure=mix(vec3(.010,.085,.105),vec3(.018,.165,.165),deep)*(1.+.5*vein); pure=mix(pure,vec3(.78,.52,.20),line*.8);
    diffuseColor.rgb=mix(pure,brick,old); sR=mix(.16,.86+.1*r,old); sM=(1.-old)*line*.8; sH=(gap*.004+.003*r+.003*ns(q*40.))*fine*old; }`,
      `{ vec3 V=normalize(cameraPosition-wpos), N=normalize(inverseTransformDirection(normal,viewMatrix)), R=reflect(-V,N); R.y=max(R.y,.004); float F=.05+.50*pow(1.-clamp(dot(N,V),0.,1.),3.); float near=1.-smoothstep(140.,420.,away); vec3 mirror=mix(vec3(.70,.74,.66)*uGold*.75,seen(wpos,normalize(R),2.1),near); float lit=1.-old; reflectedLight.indirectSpecular*=old; reflectedLight.indirectDiffuse*=mix(1.,.55,lit); float key=directionalLights[0].color.g, sh=clamp(reflectedLight.directDiffuse.g/max(1e-4,diffuseColor.g*RECIPROCAL_PI*key*max(.05,dot(normal,directionalLights[0].direction))),0.,1.); mirror*=mix(1.,mix(.30,1.,sh),smoothstep(.2,1.2,key)); /* 影子里的倒影也暗：座从头上掠过，地上看得见 */ totalEmissiveRadiance+=mirror*F*lit*smoothstep(0.,.25,uK); }`),
      ['#include <normal_fragment_maps>', 'if(sH!=0.) normal=raise(normal,-vViewPosition,sH);']]);
  };
  m.customProgramCacheKey = () => 'vima-ground' + low; return m;
}
// ---- 从窗里涌进来的光：几片薄光，叠在一起；越往下越淡 ----
export function shafts(u) {
  return new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, name: 'vima-shafts',
    vertexShader: `uniform vec3 uRoom, uWin; uniform float uHigh; attribute vec3 beam; varying vec2 vQ; varying float vS; void main(){ float u=beam.x, d=beam.y, s=beam.z; vQ=vec2(u,d); vS=s; float x=uRoom.x*(1.-d*1.02), y=${f(FLOOR)}+uRoom.z+(s*.9)*uWin.y-d*(uRoom.z+(s*.9)*uWin.y)*(.72+.2*s), z=u*uWin.x*(1.+d*1.5); if(s>.99){ vS=2.; x=uRoom.x*.97; y=${f(FLOOR)}+uRoom.z+(d*2.-1.)*uWin.y*7.; z=u*uWin.x*6.; } gl_Position=projectionMatrix*viewMatrix*vec4(x,y,z,1.); }`,
    fragmentShader: `uniform float uBeam; uniform vec3 uWin; varying vec2 vQ; varying float vS; ${NOISE} void main(){ if(vS>1.5){ vec2 p=vec2(vQ.x*6.,(vQ.y*2.-1.)*7.), o=max(abs(p)-1.,0.)*vec2(1.2,1.); float r=length(o), a=atan(p.y,p.x*1.2), ray=.55+.45*ns(vec2(a*5.,uWin.z*.06))+.35*ns(vec2(a*17.,3.-uWin.z*.04)); float g=exp(-r*.75)*ray*smoothstep(6.,3.5,abs(p.x))*smoothstep(7.,4.5,abs(p.y)); gl_FragColor=vec4(vec3(1.,.88,.64)*g*uBeam*2.5*smoothstep(0.,.35,r+.1),1.); return; } float e=smoothstep(1.,.35,abs(vQ.x)), l=smoothstep(0.,.04,vQ.y)*pow(1.-vQ.y,1.25), n=.62+.38*ns(vec2(vQ.x*7.+vS*5.,vQ.y*1.5-uWin.z*.02)); gl_FragColor=vec4(vec3(1.,.90,.70)*e*l*n*uBeam,1.); }` });
}
// ---- 花 ----
export const windowOf = () => WINDOW;
