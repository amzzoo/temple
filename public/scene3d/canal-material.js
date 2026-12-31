// 静山寺 · 兜率天八色琉璃渠、涌水的宝花的材质（#783 第 13 件）。形体 canal-carve.js，装起来 canal-hero.js。天、光、远近的淡用兜率天自己的算式（AIRS.tushita），不下载图片。
// 琉璃看得进去；渠底铺满宝珠，隔着水看下去有深浅（照视线往下找到底和两壁，不另做几何）；水面轻轻往池里流，一处一处往上涌（「其水上湧」）。每条渠一种颜色，水里又有八色的细光（「八色具足」）。
import { DOTS, PEEK } from './near-far.js';
import { AIRS, SOFT } from './lotus-material.js';
import { BUMP, JEWEL, OUT, TREASURE } from './tree-material.js';
import { T as MARK } from './lotus-carve.js';
import { FLOW, HALF, LONG } from './canal-carve.js';
import { EIGHT, glsl } from './tushita-light.js';
import { CANAL as ROAD, TOWER } from '../shared/tushita.js';

export const DEEP = 1.15; // 隔着水看下去多深（米，设计）：场景的地是平的，这只是画出来的
const pick = (name, list) => `vec3 ${name}(float k){ int i=int(k+.5); ${list.map((h, i) => `${i < list.length - 1 ? `if(i==${i}) ` : ''}return ${glsl(h)};`).join(' ')} }\n`, f3 = (v) => (+v).toFixed(3);
const EIGHTS = pick('eight', EIGHT);
const HEADER = (fade) => `precision highp float; varying vec3 wpos,vN; varying vec2 vU; uniform vec4 peek; uniform float clock; ${fade?.frag.head ?? ''}${AIRS.tushita()}\n${JEWEL}${TREASURE}${SOFT}${EIGHTS}
const vec3 AU=vec3(.93,.60,.225);
vec3 gold(vec3 N,vec3 V,float ao){ return metalLight(AU,N,V,.23,ao,1.)+AU*.07*ao; }
// 琉璃、宝石：c 是透出来的颜色，deep 是厚的地方
vec3 beryl(vec3 c,vec3 deep,vec3 N,vec3 V,float ao,float cloud,float glow){ float k; vec3 f=within(N,V,k),R=reflect(-V,N); float nv=max(dot(N,V),0.),fr=.045+.75*pow(1.-nv,4.),nl=dot(N,LAMP);
  vec3 body=mix(deep,c,clamp(.25+.55*cloud+.45*pow(1.-nv,2.),0.,1.)),o=body*(around(N)*ao*.9+KEY*max(nl,0.)*.55); o+=c*(mirrored(f,.15)*(.10+1.1*k*k*k)+KEY*max(-nl,0.)*.35+glow)*ao;
  return o+mirrored(R,.07)*fr*ao+KEY*lobe(N,normalize(LAMP+V),.13)*.34*ao; }
vec3 pearly(vec3 N,vec3 V,float ao,vec3 tint){ float nv=max(dot(N,V),0.); vec3 c=vec3(.95,.92,.88)*(.95+.07*cos(vec3(0.,2.1,4.2)+nv*7.)); c=mix(c,tint,.16+.30*pow(1.-nv,2.)); return c*(around(N)*ao*.95+KEY*max(dot(N,LAMP),0.)*.55*ao+.10)+heaven(reflect(-V,N))*(.06+.45*pow(1.-nv,4.))*ao+KEY*lobe(N,normalize(LAMP+V),.12)*.35*ao; }
// 水波：几道顺着流的波叠起来，弯着的；返回坡度
vec2 rippled(vec2 p,float t){ vec2 g=vec2(0.); p+=.22*vec2(sin(p.y*1.3+t*.7),sin(p.x*1.9-t*.5)); float a=.10,f=2.1,r=.4; for(int i=0;i<5;i++){ vec2 d=vec2(cos(r),sin(r)); g+=d*a*cos(dot(p,d)*f-t*(1.1+.35*float(i))); a*=.80; f*=1.62; r+=2.1; } return g; }
// 水把光聚成一张网
float caustic(vec2 p,float t){ p=mod(p,6.28318)-250.; vec2 q=p; float c=1.; for(int i=0;i<4;i++){ float s=t*(1.-3.5/float(i+1)); q=p+vec2(cos(s-q.x)+sin(s+q.y),sin(s-q.y)+cos(s+q.x)); c+=1./length(vec2(p.x/(sin(q.x+s)/.005),p.y/(cos(q.y+s)/.005))); } c=1.17-pow(c/4.,1.4); return min(pow(abs(c),8.),1.); }
`;

const VERT = (fade) => `#define AT_VERTEX
// 离塔心 r 的地方，水有多宽（一半）：照 shared/tushita.js 的渠横着量，减去渠沿中线到水边的 .364
float widthAt(float r){ return ${f3(ROAD.half * 1.22 + .1)}/sqrt(1.+r*r*${(ROAD.swirl / (ROAD.to - ROAD.from)) ** 2})-.364; }
attribute vec4 aKind,aFrom,aTo,aRun; attribute vec3 color; uniform vec4 peek; uniform float clock; ${fade?.vert.head ?? ''}
varying vec3 wpos,vN,vCol,vSide; varying vec2 vU; varying float vAo,vWide; flat varying float vKind,vHue;
// aFrom、aTo：这一段两头的位置（离中间多远）和方向（长短是这一段多长）；aRun：哪一色、这一头已经流了几米、1 是半圆的外头
void main(){ vec3 p=position,n=normal; float t=p.z,u=1.-t; vec2 at,go;
  if(aRun.z>.5){ go=-normalize(aFrom.zw); at=aFrom.xy+go*p.z; } // 半圆：离开渠头往外
  else { at=aFrom.xy*(1.+2.*t)*u*u+aFrom.zw*t*u*u+aTo.xy*t*t*(3.-2.*t)-aTo.zw*t*t*u; go=6.*t*u*(aTo.xy-aFrom.xy)+aFrom.zw*u*(1.-3.*t)+aTo.zw*t*(3.*t-2.); }
  go=normalize(go); vec2 side=vec2(go.y,-go.x); bool bay=aRun.z>.5; vec2 o=(bay?aFrom.xy:at)+instanceMatrix[3].xz-vec2(${f3(TOWER.x)},${f3(TOWER.z)}); vWide=widthAt(length(o)); { float l=bay?length(p.xz):abs(p.x),k=l<${f3(HALF + .03)}&&aKind.x>5.5&&aKind.x<6.5?vWide/${f3(HALF)}:l>1e-4?(l-${f3(HALF)}+vWide)/l:1.; p.x*=k; if(bay) at+=go*p.z*(k-1.); }
  vec4 w=modelMatrix*(vec4(instanceMatrix[3].xyz,1.)+vec4(side.x*p.x+at.x,p.y,side.y*p.x+at.y,0.));
  vN=vec3(side.x*n.x+go.x*n.z,n.y,side.y*n.x+go.y*n.z); vSide=vec3(side.x,0.,side.y)*(bay?-1.:1.); vU=uv; if(aKind.x>5.5&&aKind.x<6.5){ vU.x=(bay?-1.:1.)*p.x; if(bay) vU.y*=vWide/${f3(HALF)}; } vCol=color*color; vKind=floor(aKind.x+.5); vAo=aKind.z/255.; vHue=aRun.x; if(vKind>5.5&&vKind<6.5) vU.y+=aRun.y;
  #ifdef FAR
  if(vKind>2.5&&vKind<4.5){ vN=normalize(cameraPosition-w.xyz); vSide=normalize(vec3(vN.z,0.,-vN.x)+vec3(1e-5,0.,0.)); w.xyz+=(vSide*uv.x+cross(vN,vSide)*uv.y)*.27; } // 大珠：朝着镜头撑开
  #endif
  wpos=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w; ${fade?.vert.body ?? ''} }`;

const CANAL = (fade) => `${HEADER(fade)}
#ifdef FAR
uniform float rise;
#endif
varying vec3 vCol,vSide; varying float vAo,vWide; flat varying float vKind,vHue;
// 渠底、渠壁铺的宝珠：六角排着，一颗一个颜色，大半是这条渠的色；每四米一朵大莲花
vec3 bed(vec2 q,vec3 c,float px,float medal,vec3 V){
  float s=.17; vec2 a=q/s,r=vec2(1.,1.732),h=r*.5,A=mod(a,r)-h,B=mod(a-h,r)-h,d=dot(A,A)<dot(B,B)?A:B,id=a-d; float R=length(d),e=px/s,seen=1.-smoothstep(.35,.9,e),z=cell(floor(id*2.+.5));
  vec3 own=z>.55?eight(floor(z*97.)-floor(floor(z*97.)/8.)*8.):c; vec3 N=vec3(d*1.7,sqrt(max(.05,1.-R*R*2.9))); float lit=.55+.45*N.z+.55*pow(max(dot(normalize(N),normalize(vec3(-.35,.5,.8))),0.),14.); vec3 o=mix(own*own*.7+own*.32,vec3(1.),.10)*lit;
  o=mix(o,AU*.55,smoothstep(.40-e*.5,.47+e*.5,R)); o=mix(mix(c*.62,AU*.4,.14)*1.1,o,seen);
  if(medal>.5){ vec2 m=vec2(q.x,mod(q.y,4.)-2.)*${f3(HALF)}/vWide; float l=length(m),w=atan(m.y,m.x),k=abs(fract(w/6.2832*8.)-.5)*2.,edge=.55+.75*sqrt(max(0.,1.-k*k)),in1=.30+.42*sqrt(max(0.,1.-pow(abs(fract(w/6.2832*8.+.5)-.5)*2.,2.))); if(l<1.62){ float g=max(1.-smoothstep(.02,.02+px*1.5,abs(l-edge)),max(1.-smoothstep(.02,.02+px*1.5,abs(l-in1)),1.-smoothstep(.03,.03+px*1.5,abs(l-1.5)))); vec3 f=l<.26?vec3(.98,.80,.42):l<in1?mix(c,vec3(1.),.72):l<edge?mix(c*1.15,vec3(1.),.42)*(.72+.4*l):c*c*.9+.03; float in2=1.-smoothstep(1.5,1.56,l); o=mix(o,f,in2); o=mix(o,AU*1.05,g*step(l,1.56)); } } return o; }
void main(){ ${fade?.frag.body ?? ''}
  #ifdef FAR
  if(rise<1.&&${DOTS}>=rise) discard;
  #endif
  { ${PEEK} }
  vec3 V=normalize(cameraPosition-wpos),N=normalize(vN),c=eight(vHue),o; if(!gl_FrontFacing) N=-N; float t=clock,vAoN=vAo; vec3 hue=c*c*.72+c*.30; // 渠的本色，压深一点
  if(vKind>5.5&&vKind<6.5){ // 水
    vec3 X=normalize(vSide),Z=vec3(-X.z,0.,X.x); float far=distance(cameraPosition,wpos),calm=1./(1.+far*.05),px=max(length(dFdx(vU)),length(dFdy(vU))); vec2 q=vec2(vU.x,vU.y-t*.42),g=rippled(q*vec2(1.25,.9),t*.9)*calm;
    float swell=0.; for(int i=0;i<2;i++){ float row=floor(vU.y/2.6+float(i)*.5),id=cell(vec2(row,float(i)*7.+vHue)),life=fract(t*.13+id); vec2 d=vec2(vU.x-(id-.5)*vWide*1.1,vU.y-(row-float(i)*.5+.5)*2.6); float l=length(d)+1e-3,rise=smoothstep(0.,.25,life)*(1.-smoothstep(.55,1.,life)),dome=exp(-l*l*3.2)*rise; g+=d*dome*.85*calm+d/l*cos(l*13.-t*5.5)*exp(-l*2.1)*rise*.20*calm*(1.-smoothstep(.1,.4,px)); swell+=dome; } // 往上涌：一处鼓起来，波往外散
    N=normalize(vec3(0.,1.,0.)-X*g.x*.8-Z*g.y*.8); vec3 rd=refract(-V,normalize(vec3(0.,1.,0.)-(X*g.x+Z*g.y)*.62),.752),r=vec3(dot(rd,X),min(rd.y,-.05),dot(rd,Z)); if(abs(r.x)<1e-3) r.x=1e-3; float down=${f3(DEEP)}/-r.y,wall=(sign(r.x)*vWide-vU.x)/r.x; bool side=wall<down; float l=min(down,wall); vec3 h=vec3(vU.x,0.,vU.y)+r*l; px=px*(1.+l*.4)+.002; // 照这条视线碰到底还是碰到壁
    #ifdef FAR
    vec3 b=hue*.64+vec3(.12,.07,.035)*(1.1-c.b); float net=.2; // 宝珠、金线远看混成的平均色，照近的调
    #else
    vec3 b=bed(side?vec2(h.y,h.z):h.xz,hue,px*(side?1.:max(1.,.6/-r.y)),side?0.:1.,V); float net=caustic(h.xz*2.1+vec2(0.,-t*.25)+h.y,t*.8)*(1.-smoothstep(.10,.35,px));
    #endif
    float shade=mix(.55,1.,smoothstep(0.,1.,(h.x*dot(X,LAMP)>0.?1.-abs(h.x)/vWide:1.)+.35)); b*=(.50+2.3*net)*shade*(side?.75+.35*(1.+h.y/${f3(DEEP)}):1.);
    vec3 clear=exp(-(1.-min(c*1.04,vec3(1.)))*l*.80); o=b*clear+hue*(1.-exp(-l*.42))*(.62+.5*swell);
    float s=vU.x*1.7+.6*sin(vU.y*.8-t*.35)+.4*sin(vU.y*1.9+t*.2),bands=pow(.5+.5*cos(s*6.2832*.5+vU.y*.35-t*.3),10.); o=mix(o,eight(mod(floor(s*.5+vU.y*.056-t*.048+40.),8.))*1.15,bands*.20); // 八色的细光
    vec3 R=reflect(-V,N); R.y=abs(R.y)+.02; R=normalize(R); float fr=.05+.90*pow(1.-max(dot(N,V),0.),3.6); vec4 e=echo(wpos,R); vec3 up=mix(heaven(R),e.rgb,e.a*.8); o=mix(o,up,fr)+KEY*(1.5*smoothstep(.982,1.,dot(R,LAMP))+.30*pow(max(dot(R,LAMP),0.),24.))*calm+vec3(1.)*swell*.10; float shore=smoothstep(vWide-.22,vWide,abs(vU.x)+.05*sin(vU.y*5.-t*2.)); o=mix(o,mix(c,vec3(1.),.65)*(around(vec3(0.,1.,0.))+KEY*.3),shore*.45); }
  else if(vKind>6.5) o=gold(N,V,mix(.6,1.,vAo));
  else if(vKind>4.5) o=beryl(vCol,vCol*vCol*.5,N,V,vAo,.55,.22);
  else if(vKind>2.5){
    #ifdef FAR
    N=normalize(vN); vec3 X=normalize(vSide); N=normalize(X*vU.x+cross(N,X)*vU.y+N*sqrt(max(.02,1.-dot(vU,vU)))); vAoN=mix(.6,1.,smoothstep(-.9,.1,N.y)); // 平的一片，画成圆的
    #endif
    o=pearly(N,V,vAoN,c)*.95; }
  else if(vKind>1.5){ float u=vU.x,v=vU.y,w=fwidth(u),line=max(smoothstep(.86-w,.90,abs(u)*(v>.5?1./sqrt(max(.02,1.-pow((v-.5)*2.,2.6)))*.97:1.)),1.-smoothstep(.04,.04+w*1.5,abs(u))*1.); float rib=.5+.5*cos(u*25.); vec3 b=mix(hue,mix(c,vec3(1.),.5),.15+.65*v); b=mix(b,b*b,.30*rib*(1.-smoothstep(.2,.6,w*4.))*(1.-v)); o=thin(b,N,V,vAo,.45,.12,.5)+mirrored(reflect(-V,N),.12)*.06; o=mix(o,gold(N,V,vAo),clamp(line,0.,1.)*.92); }
  else { float m=.5+.25*sin(wpos.x*2.3+wpos.y*5.+1.3*sin(wpos.z*1.7))+.25*sin(wpos.z*2.9-wpos.y*4.+1.7*sin(wpos.x*1.3)); o=beryl(mix(hue,c,.35),hue*hue*.55,N,V,vAo,m,.08); float in1=step(wpos.y,.42)*step(.5,abs(N.x*vSide.x+N.z*vSide.z))*step(abs(vU.y),.42); o+=c*caustic(vec2(vU.x*2.2,wpos.y*4.-t*.2),t*.9)*.55*in1*step(dot(N,V),1.); }
  #ifdef FAR
  if(vKind<1.5){ // 渠沿上的珠、宝石、外壁的莲瓣、金线：画在面上，位置、疏密和细的一样；太远看不出一颗一颗的，就化成平均
    float b=floor(vU.y),v=fract(vU.y),s=vU.x,px=fwidth(s)*1.3+.003,k=0.,au=0.; vec3 g=gold(N,V,1.),q=o,sun=around(vec3(0.,1.,0.))+KEY*.45;
    if(b==0.) au=smoothstep(.72,.76,v); // 里壁：口上一道金
    else if(b==1.){ vec2 d=vec2((fract(s/.195)-.5)*.195,(v-.47)*.34); float n=length(d); k=mix(1.-smoothstep(.088-px*.5,.088+px*.5,n),.62*(1.-smoothstep(.07,.10,abs(d.y))),smoothstep(.07,.16,px)); q=vec3(.93,.89,.86)*sun*(.62+.5*smoothstep(.09,0.,length(d-vec2(-.02,.02)))); au=max(1.-smoothstep(.13,.17,v),smoothstep(.77,.81,v)*(1.-smoothstep(.93,.97,v))); }
    else if(b==2.){ float i=floor(s/.5); vec2 d=vec2((fract(s/.5)-.5)*.5,(v-.386)*.35)/(mod(i,2.)<.5?vec2(.135,.085):vec2(.06)); float n=length(d),e=px/.09; k=(1.-smoothstep(1.-e,1.+e,n))*(1.-.5*smoothstep(.1,.3,px)); q=eight(floor(cell(vec2(i,vHue))*7.99)); q=q*sun*(.55+.9*smoothstep(.8,0.,length(d-vec2(-.3,.3)))); au=max(smoothstep(.75,.79,v),(1.-smoothstep(1.2,1.2+e,n))*(1.-k)*(1.-smoothstep(.1,.3,px))); }
    else if(b==3.){ float y=(1.-v)*.47,t=(.398-y)/.30,x=abs(fract(s/${f3(LONG / 26)})-.5)*2.,h=.97*sqrt(max(0.,1.-pow(max(0.,t-.5)*2.,2.6))),e=px*7.,in1=step(0.,t)*step(t,1.); float edge=(h-x)/max(e,.03); k=in1*mix(clamp(edge,0.,1.),h,smoothstep(.6,1.6,e)); q=thin(mix(hue,mix(c,vec3(1.),.5),.15+.65*t),N,V,mix(1.,.75,t),.45,.12,.5); au=max(max(smoothstep(.40,.41,y),smoothstep(.035,.045,y)*(1.-smoothstep(.085,.095,y))),in1*clamp(1.-abs(x-h+.07)/(.06+e*.5),0.,1.)*mix(.9,.35,smoothstep(.4,1.2,e))); }
    o=mix(mix(o,q,k),g,clamp(au,0.,1.)); }
  o*=vec3(1.16,1.07,1.); // 和细的平均色对上（hero-tone.mjs）
  #endif
  gl_FragColor=vec4(veil(o,wpos),1.);${OUT}}`;

// ---------- 宝花 ----------
export const TONES = [[0xf6dcae, 0xf0b9b2, 0xf6ddd6, 0xfff6f2], [0xf3e2b4, 0xd9e6ee, 0xf6f8fa, 0xffffff], [0xe8d0a0, 0xe4d2ae, 0xece4d2, 0xf6f1e8], [0xdcd6c8, 0xaebfe6, 0xd6def2, 0xf8faff]]; // 四朵，次序照场景里 FLOWER_AT：粉、白、淡金、淡青
const K = MARK, is = (k) => `(kind>${K[k]}.-.5&&kind<${K[k]}.+.5)`;
const TURN = 'float S=aLot.x; mat3 M=mat3(instanceMatrix); vec3 root=instanceMatrix[3].xyz;';
const FLOWER_VERT = (fade) => `#define AT_VERTEX
attribute vec4 aKind,aLot; uniform vec4 peek; uniform float clock; ${fade?.vert.head ?? ''} varying vec3 wpos,vN,vLocal; varying vec2 vU; varying vec4 vK; flat varying float vHue;
void main(){ ${TURN} vLocal=position; vec4 w=modelMatrix*(instanceMatrix*vec4(position,1.)); vN=M*normal; vU=uv; vK=aKind*vec4(1.,1./255.,1./255.,1./255.); vHue=S; wpos=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; ${fade?.vert.body ?? ''} }`;
const FLOWER_FRAG = (fade) => `${HEADER(fade)}varying vec3 vLocal; varying vec4 vK; flat varying float vHue;
${BUMP.replace('vK.w', '4.')}
Tone tone(float k){ int i=int(k+.5); ${TONES.map((q, i) => `${i < 3 ? `if(i==${i}) ` : ''}return Tone(${q.map(glsl).join()});`).join(' ')} }
void main(){ ${fade?.frag.body ?? ''}
  float kind=floor(vK.x+.5),ring=vK.y,ao=vK.z,id=vK.w,u=vU.x,v=vU.y,t=clock; vec3 V=normalize(cameraPosition-wpos),N=normalize(vN),o; bool inner=gl_FrontFacing; if(!inner) N=-N; Tone q=tone(vHue);
  if(${is('petal')}){ vec2 w=fwidth(vU); vec2 k=ribs(u,v,4.5,w.x),fine=ribs(u,v,18.,w.x); float mid=exp(-pow(u/(.05+w.x),2.))*smoothstep(1.,.6,v),edge=smoothstep(.91-w.x*1.5,1.-w.x*.5,abs(u)); vec3 c=blush(q,u,v,id); c=mix(c,c*c,.30+.25*fract(id*7.3)); c=mix(c,q.foot*q.foot,(k.x*.34+fine.x*.14)*smoothstep(.1,.4,v));
    float wet=0.; if(inner){ float a=u*3.+id*9.,s=sin(a*2.1+sin(v*7.-t*1.3+id*20.)*.7),run=pow(.5+.5*s,14.); wet=run*smoothstep(.02,.15,v)*smoothstep(1.,.86,v)*(.55+.45*sin(v*34.-t*5.+id*30.)); } // 顺着瓣淌下来的水
    N=bumped(N,vec2((-k.y*.018-fine.y*.004)*(inner?1.:-1.),wet*.05)); float lit=.16; o=thin(c,N,V,ao,.55*(1.-v)+.35*mid+.25*k.x-.3*edge,lit,.34); vec3 to=vec3(0.,2.4,0.)-vLocal; float d2=dot(to,to); o+=c*vec3(1.,.84,.58)*(6.5/(d2+6.))*breath(wpos)*(inner?.55:.30); // 花心的光
    o+=heaven(normalize(vec3(reflect(-V,N).x,.35,reflect(-V,N).z)))*wet*.45; o*=.95+.09*cos(vec3(0.,2.1,4.2)+dot(N,V)*5.+wpos.y*.5);
    float rim=max(max(smoothstep(.915-w.x,.935,abs(u)*(.9+.1*v)),smoothstep(.972,.985,v)),max((1.-smoothstep(.018,.018+w.x*1.5,abs(u)))*smoothstep(.9,.7,v),smoothstep(.80,.86+w.x*14.,k.x)*smoothstep(.75,.62,v)*(inner?.4:1.))); o=mix(o,gold(N,V,mix(.55,1.,ao)),clamp(rim,0.,1.)*.9); }
  else if(${is('sepal')}||${is('cone')}){ bool s=${is('sepal')}; float w=fwidth(u); vec3 c=mix(vec3(.10,.34,.22),vec3(.42,.68,.52),s?v:.25+.3*sin(u*75.4)); o=beryl(c,c*c*.5,N,V,mix(.45,1.,ao),.6,.10); if(s) o=mix(o,gold(N,V,1.),max(smoothstep(.88-w,.92,abs(u)),1.-smoothstep(.03,.03+w*1.5,abs(u)))*.9); }
  else if(${is('pearl')}) o=pearly(N,V,1.,q.foot)+.12;
  else if(${is('thread')}) o=thin(mix(vec3(.95,.70,.28),vec3(1.,.88,.55),v),N,V,ao,.2,.35,.1); else if(${is('anther')}) o=thin(vec3(1.,.70,.18),N,V,1.,.3,.45,.25); else o=gold(N,V,ao);
  gl_FragColor=vec4(veil(o,wpos),1.);${OUT}}`;
const WATER_VERT = (fade) => `#define AT_VERTEX
attribute vec4 aKind,aLot; uniform vec4 peek; uniform float clock; ${fade?.vert.head ?? ''} varying vec3 wpos,vN; varying vec2 vU; varying vec4 vK; flat varying float vHue;
void main(){ ${TURN} vec3 p=position; vK=aKind*vec4(1.,1./255.,1./255.,1./255.); float k=floor(aKind.x+.5),t=clock,id=vK.w*40.; if(k==${FLOW.fall}.){ p.y-=(aLot.y+p.y)*uv.y*uv.y; p.xz*=1.+.02*sin(uv.y*9.-t*2.2+id)*uv.y; } if(k==${FLOW.pond}.) p.y=.10-aLot.y; if(k==${FLOW.cup}.) p.y+=.06*sin(length(p.xz)*5.-t*3.5)*smoothstep(2.3,1.,length(p.xz));
  vec4 w=modelMatrix*(instanceMatrix*vec4(p,1.)); vN=M*(k==${FLOW.pond}.?vec3(0.,1.,0.):k==${FLOW.fall}.?normalize(vec3(p.x,1.5*(1.-uv.y),p.z)):normal); vU=uv; vHue=S; wpos=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; ${fade?.vert.body ?? ''} }`;
const WATER_FRAG = (fade) => `${HEADER(fade)}varying vec4 vK; flat varying float vHue;
float wisp(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(cell(i),cell(i+vec2(1.,0.)),f.x),mix(cell(i+vec2(0.,1.)),cell(i+1.),f.x),f.y); }
void main(){ ${fade?.frag.body ?? ''}
  float k=floor(vK.x+.5),t=clock,id=floor(vK.w*255.+.5),u=vU.x,v=vU.y,a; vec3 V=normalize(cameraPosition-wpos),N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 tint=eight(mod(id,8.)),c;
  if(k==${FLOW.pond}.){ float ring=0.; for(int i=0;i<5;i++){ float w=(float(i)+.5)/5.*6.2832+vHue; vec2 d=vec2(cos(vU.x*6.2832),sin(vU.x*6.2832))*v-vec2(cos(w),sin(w))*4.9; float l=length(d); ring+=cos(l*7.-t*5.+w*3.)*exp(-l*.9); } a=smoothstep(.35,.9,ring)*.55*smoothstep(1.5,2.4,v)*smoothstep(5.72,5.4,v); float foam=smoothstep(.55,.8,wisp(vec2(vU.x*70.,v*3.-t*1.5)))*smoothstep(.9,.2,abs(v-5.05)); a=max(a,foam*.75); c=vec3(1.)*(around(vec3(0.,1.,0.))+KEY*.4); }
  else { float flow=v*(k==${FLOW.fall}.?9.:7.)-t*(k==${FLOW.cup}.?.8:2.0),s=wisp(vec2(u*(k==${FLOW.cup}.?18.:3.2)+id,flow*.55)),b=wisp(vec2(u*(k==${FLOW.cup}.?40.:9.)+id*3.,flow*1.4)),x=abs(u); N=normalize(N+vec3(s-.5,b-.5,.5-s)*.7); float fr=.06+.7*pow(1.-abs(dot(N,V)),3.),core=smoothstep(.55,.85,s*.6+b*.5); vec3 R=reflect(-V,N); R.y=abs(R.y);
    c=mix(mix(tint,vec3(.72,.90,1.),.45)*(around(N)*.8+KEY*.35),vec3(1.)*(around(N)+KEY*.5),core*.8)+heaven(R)*fr+KEY*smoothstep(.95,.99,dot(R,LAMP));
    if(k==${FLOW.cup}.) a=.62+.3*core; else { float open=k==${FLOW.fall}.?smoothstep(.0,.8,v):0.,ed=1.-smoothstep(.62,1.,x+(s-.5)*mix(.35,.9,open)); a=ed*mix(.86,.20+.75*smoothstep(.40,.72,s*.6+b*.45),open)*(k==${FLOW.runnel}.?smoothstep(-.34,-.26,v):smoothstep(.0,.10,v)); } }
  gl_FragColor=vec4(veil(c,wpos),clamp(a,0.,1.));${OUT}}`;
// 小宝花：从花心随水漂到瓣边，再跟着水落下去；aLot：哪一色、落多高、哪一股、先后
const DROP_VERT = (fade, lip, foot) => `#define AT_VERTEX
attribute vec4 aLot; attribute float aSeed; uniform vec4 peek; uniform float clock; ${fade?.vert.head ?? ''} varying vec3 wpos,vN; varying vec2 vU; flat varying float vHue; varying float vGold;
mat3 spin(vec3 a){ vec3 c=cos(a),s=sin(a); return mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y)*mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x); }
void main(){ mat3 M=mat3(instanceMatrix); float t=fract(clock/9.+aLot.w),q=clamp((t-.42)/.58,0.,1.),r=mix(2.1,${f3(lip)},smoothstep(0.,.42,t)),a=aLot.z+(aSeed-.5)*.16; vec3 at; float roll=clock*(.5+aSeed);
  if(t<.42) at=vec3(cos(a)*r,mix(2.0,1.75,t/.42)+.05*sin(clock*3.+aSeed*9.),sin(a)*r); else { r=mix(${f3(lip)},${f3(foot)},q)+.34*sin(3.1416*q)+.25; at=vec3(cos(a)*r,1.75-(aLot.y+1.55)*q*q,sin(a)*r); }
  float size=(.20+.13*aSeed)*smoothstep(0.,.06,t)*(1.-smoothstep(.97,1.,t)); mat3 K=spin(vec3(q*(4.+3.*aSeed)*1.6+.25*sin(roll),roll+aSeed*6.,0.)); vec4 w=modelMatrix*(instanceMatrix*vec4(at+K*position*size,1.)); vN=M*(K*normal); vU=uv; vHue=aLot.x; vGold=step(8.5,aKind.x); wpos=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; ${fade?.vert.body ?? ''} }`;
const DROP_FRAG = (fade) => `${HEADER(fade)}flat varying float vHue; varying float vGold;
void main(){ ${fade?.frag.body ?? ''} vec3 V=normalize(cameraPosition-wpos),N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 c=eight(vHue),o=vGold>.5?gold(N,V,1.):beryl(mix(c,vec3(1.),.35*vU.y),c*c*.6,N,V,1.,.7,.24); gl_FragColor=vec4(veil(o,wpos),1.);${OUT}}`;

// far：远处的渠，换档时淡出的那一边。part：canal（渠和半圆的外头）、flower、water、drops
export function canalMaterial(Tn, { part = 'canal', uniforms = {}, fade = null, lip = 0, foot = 0, far = false }) {
  const mine = { ...uniforms }; mine.peek ??= { value: new Tn.Vector4(0, 0, 0, 0) }; mine.clock ??= { value: 0 }; Object.assign(mine, fade?.uniforms); const clear = part === 'water';
  const [vertexShader, fragmentShader] = { canal: [VERT(fade), CANAL(fade)], flower: [FLOWER_VERT(fade), FLOWER_FRAG(fade)], water: [WATER_VERT(fade), WATER_FRAG(fade)], drops: [DROP_VERT(fade, lip, foot).replace('attribute vec4 aLot;', 'attribute vec4 aLot,aKind;'), DROP_FRAG(fade)] }[part];
  const m = new Tn.ShaderMaterial({ uniforms: mine, side: Tn.DoubleSide, defines: { ...(far && { FAR: '' }), ...(fade && !far && { HERO: '' }), ...fade?.defines }, transparent: clear, depthWrite: !clear, vertexShader, fragmentShader }); m.name = `canal-${part}`; return m;
}
