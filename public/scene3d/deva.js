// 静山寺 · 忉利天天人在画面里怎么出来（#785）。主景先出来，过一会儿、走得近了才下载；手机不下载近看的那两份。做什么、站哪里由每一处自己写（traya-devas.js）。
// 天子（lord）、龙宫的几位（naga）各是另一份档，只有放了他们的地方才下载；一处的人多高、多远换粗的由 tall、reach 给。
// 不挂名字、不算人数、点不到、不挡路；看不到大家的时候由 realm.js 整组藏起来（npcs）。「有形無影」（起世7）：不画影子，只在裙边贴地的地方压一点接触的暗，免得像浮着（设计）。
// 材质的写法和 art/figures/deva/view.py 的 shade 相同，动作和飘动和 deva-acts.js 的 flow、front 是同一条式子，要一起改。颜色、纹样在 deva-looks.js。
import * as T from '../vendor/three.module.min.js';
import { KIND, person, readDevas } from './deva-data.js';
import { LAG, devaRig, trailing } from './deva-acts.js';
import { ALSO, BAND, LOOKS, WEAVE } from './deva-looks.js';
import { createShadows } from './ground-shadow.js';

export const TALL = 6.5 / 1.75;                   // 模型的米 → 场景的米：「忉利天身長一由旬」（长20），这里一由旬 6.5 米（shared/trayastrimsa.js）
export const NEAR = 15, MID = 62, FAR = 130, CLOSE = 2; // 多近用细的、多远以外用七八百面的（场景的米）；细的同时最多几位
const WIDE = 128, MORE = 33 * 3;                  // 贴图一行多宽；骨头后面两格：[时刻, 拖后 x, z, 步子多大]、[正弦, 余弦, 脚下多高, 现出几成]
const K = KIND, LAST = MORE + 1;
const f = (v) => (Number.isInteger(v) ? v + '.' : String(v)), vec = (c) => `vec3(${c.map(f).join(',')})`;
const TABLE = `uniform highp sampler2D pal; uniform float who; vec4 row(int i){ return texelFetch(pal,ivec2(i,int(who+.5)),0); }`;

const VERT = `attribute vec4 mark, bone, weight; attribute vec3 rest; uniform vec2 lift; ${TABLE} uniform highp sampler2D parts;
varying vec3 vP, vRest, vR0, vR1, vR2, wpos; flat varying vec3 vCol, vB; flat varying vec4 vPar, vRect; flat varying float vKind; varying float vHem;
vec4 part(int i){ return texelFetch(parts,ivec2(i,int(mark.x+.5)),0); }`;
const POSE = `vec4 k0=vec4(0.), k1=vec4(0.), k2=vec4(0.); float drape=0., skirtly=0.;
for(int i=0;i<4;i++){ float w=weight[i]/63.; if(w>0.){ int b=int(bone[i]+.5)*3; k0+=row(b)*w; k1+=row(b+1)*w; k2+=row(b+2)*w; if(bone[i]>30.5) drape+=w; else if(bone[i]>26.5) skirtly+=w; } }
vec4 what=part(0); vKind=what.x; vCol=what.yzw; vB=part(1).xyz; vPar=part(2); vRect=part(3); vRest=rest; vP=position; vR0=k0.xyz; vR1=k1.xyz; vR2=k2.xyz;
vec3 own=dot(normal.xyz,normal.xyz)<.01?normalize(vec3(position.x,.1,position.z)):normal.xyz, objectNormal=vec3(dot(k0.xyz,own),dot(k1.xyz,own),dot(k2.xyz,own));`;
const PLACE = `vec4 still=vec4(position,1.), now=row(${MORE}), here=row(${LAST}); vec3 transformed=vec3(dot(k0,still),dot(k1,still),dot(k2,still)); bool cloth=vKind>${K.cloth - .5}&&vKind<${K.cloth + .5};
{ float loose=vKind>${K.ribbon - .5}&&vKind<${K.ribbon + .5}?rest.x*.8:cloth?drape*clamp((1.05-position.y)/.7,0.,1.):0., a=loose*loose, s=now.x-${f(LAG)}*a, seed=position.x>0.?1.3:4.1, y=position.y; // 飘：和 deva-acts.js 的 flow 同一条
  if(loose>0.) transformed.xz+=a*vec2(.060*sin(s*.62+y*3.1+seed)+.024*sin(s*1.17+y*6.3+seed*1.7),.055*sin(s*.53+y*2.7+seed*2.3+1.)+.022*sin(s*1.31+y*5.2+seed))+now.yz*a*loose;
  if(!cloth&&skirtly>.02&&vKind>1.5&&abs(vKind-${K.shoe}.)>.5) transformed.xz+=here.xy*(.030+.115*max(0.,now.w))*clamp((1.05-y)/.8,0.,1.)*skirtly; // front
  if(cloth&&skirtly+drape>0.){ float lie=here.z+.022-transformed.y; if(lie>0.){ transformed.y=here.z+.004+.018*exp(-lie*40.); transformed.xz+=normalize(objectNormal.xz+vec2(1e-4))*lie*.8; } } } // 裙边扫着地，多出来的摊开一点
vHem=transformed.y-here.z;`;
const WORLD = `#include <project_vertex>
wpos=(modelMatrix*vec4(transformed,1.)).xyz;
if(cloth&&vPar.z>.5&&position.y>1.02){ vec4 q=projectionMatrix*vec4(mvPosition.xyz*(1.-(vPar.z>.9?lift.x:lift.y)/length(mvPosition.xyz)),1.); gl_Position.z=q.z/q.w*gl_Position.w; } // 披帛搭在衣外面：往镜头让两厘米多（光着臂的天子六厘米），不和袖子抢`;

const HAIRLINE = [[-.12, .010], [-.050, .016], [-.022, .034], [-.006, .062], [-.002, .098], [.008, .118], [.026, .121], [.034, .110], [.037, .086], [.043, .086], [.050, .110], [.060, .134], [.074, .152], [.088, .168], [.135, .176]]; // 发际从侧面看的 [前后, 高低]：后颈、耳后、鬓角、太阳穴、额（draft.py 的 LINE）
const round = (l) => [l[0], ...l.slice(1).flatMap((b, i) => [.25, .75].map((t) => [0, 1].map((k) => +(l[i][k] * (1 - t) + b[k] * t).toFixed(5)))), l.at(-1)], EDGE = round(HAIRLINE);
const LOOK = `${TABLE} uniform sampler2D folds; uniform vec4 faceAt, look; uniform vec2 mouth; uniform vec3 ball, bend, band[4]; uniform float up[8], dn[8], weave[5], lady; uniform vec4 peek;
varying vec3 vP, vRest, vR0, vR1, vR2, wpos; flat varying vec3 vCol, vB; flat varying vec4 vPar, vRect; flat varying float vKind; varying float vHem;
const vec3 GOLD=vec3(.86,.62,.27); vec3 dN=vec3(0.,0.,1.), dCol=vec3(0.); float dMetal=0., dRough=.8, dGlow=0., dAO=1.; int dMode=0; float bendK=0.; // dMode：0 用网格的法线，1 dN 是站姿里的，2 是镜头里的，3 照网格偏一点，4 脸：照贴图几成（bendK）
float ss(float a,float b,float v){ float t=clamp((v-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
float hash(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float noise(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); vec2 e=vec2(0.,1.); return mix(mix(mix(hash(i),hash(i+e.yxx),f.x),mix(hash(i+e.xyx),hash(i+e.yyx),f.x),f.y),mix(mix(hash(i+e.xxy),hash(i+e.yxy),f.x),mix(hash(i+e.xyy),hash(i+e.yyy),f.x),f.y),f.z); }
vec3 tile(vec4 at, vec2 q){ vec2 u=at.xy+clamp(q,0.,1.)*at.zw, s=vec2(textureSize(folds,0)), a=dFdx(u)*s, b=dFdy(u)*s; return textureLod(folds,u,clamp(.5*log2(max(dot(a,a),dot(b,b))+1e-9),0.,2.)).xyz; }
float line(float d,float h,float s){ return ss(h+s,max(h-s,0.),abs(d)); }
float ring(float a,float b,float e,float s){ return ss(a-s,a+s,e)*ss(b+s,b-s,e); }
vec3 turn(vec3 n){ return (viewMatrix*vec4(dot(vR0,n),dot(vR1,n),dot(vR2,n),0.)).xyz; }
float along(float list[8], float a){ float t=clamp((a-look.x)/(look.y-look.x),0.,1.)*7.; int i=int(min(floor(t),6.)); return mix(list[i],list[i+1],t-float(i)); }
const vec2 EDGE[${EDGE.length}]=vec2[${EDGE.length}](${EDGE.map((p) => `vec2(${p.map(f).join(',')})`).join(',')});
float inside(float z, float y){ int i=0; for(int j=1;j<${EDGE.length - 1};j++) if(z>EDGE[j].x) i=j; vec2 a=EDGE[i], d=EDGE[i+1]-a; float m=d.y/max(d.x,1e-4); return clamp((y-a.y-m*clamp(z-a.x,0.,d.x))/sqrt(1.+m*m),-.05,.05); }
vec3 hair(vec3 h, float px, inout vec3 bend_){ float a=atan(h.x,h.z+.004), g=.5*sin(a*130.+3.*noise(h*30.))+.5*sin(a*61.+2.), fade=clamp(1.6-px/.0012,.25,1.); bend_=vec3(.16*cos(a*61.+2.)*fade,0.,0.); return vec3(.052,.054,.066)*(1.+.34*g*fade); }
vec2 scales(vec2 p, float k){ float r=floor(p.y/(k*.5)); vec2 o=vec2(0.); for(int d=1;d>=0;d--){ float j=r+float(d)-1., s=p.x/k+.5*mod(j,2.), y=p.y/k-j*.5, q=length(vec2((fract(s)-.5)*1.9,max(y,0.)*1.05)); if(q<1.) o=vec2(q,sin(j*12.9+floor(s)*78.2)*.5+.5); } return o; } // 一片压一片的鳞：离鳞边多近（1 是边）、这一片深浅
void skin(vec3 h, float px){
  float x=h.x, y=h.y, z=h.z, a=abs(x); vec3 c=vCol; dRough=.62; dGlow=.10; dMode=0; if(y<-.03||z<-.12||vP.y<1.40){ dCol=c*(vP.y>1.3?mix(.72,1.,ss(-.03,-.10,y)):1.); return; }
  float eye=0.; vec3 n=vec3(0.,0.,1.); float k=0.;
  if(z>.02&&a<.068&&y>-.008&&y<.168){ vec3 q=tile(faceAt,vec2((x+.07)/.14,(y+.01)/.18)); n=vec3(q.xy*2.-1.,0.); n.z=sqrt(max(0.,1.-dot(n.xy,n.xy))); k=ss(.30,.55,n.z)*ss(.068,.060,a)*ss(-.008,.002,y); eye=q.z*k; dN=n; dMode=k>.02?4:0; dGlow=.10; }
  dAO=mix(.62,1.,ss(-.030,.004,y+.10*max(0.,.05-z)));
  float soft=px*.7, x0=look.x, x1=look.y, s=a-ball.x; if(z>.045){
    float U=along(up,a), D=along(dn,a), t=clamp((a-(x0-.001))/(x1+.011-x0),0.,1.), by=ball.y+mix(.0168,.0182,lady)+mix(.0050,.0062,lady)*sin(3.1416*(.17+.68*t))*1.25+.0008*t-.0040, th=mix(.0030,.0015,lady)*(1.-.75*pow(t,1.6))*ss(-.02,.20,t);
    c*=1.-.74*line(y-by,th,soft)*step(x0-.003,a)*ss(x1+.011,x1+.007,a)*ss(0.,.07,t);
    float tw=clamp((a-x0)/(x1-x0),0.,1.15), lash=line(y-U-.0003+.0036*max(0.,tw-.9),.0006+.0008*ss(0.,.6,tw),soft)*ss(x0-.0004,x0+.0016,a)*ss(x1+.0026,x1+.0010,a), low=line(y-D+.0002,.0004,soft)*ss(x0+.003,x0+.008,a)*step(a,x1), fold=line(y-U-.0034-.0008*sin(3.1416*min(tw,1.)),.0004,soft)*ss(x0+.001,x0+.005,a)*ss(x1+.001,x1-.003,a);
    float r=length(vec2(s,y-ball.y+.0012)); vec3 e=r<.0060?(r<.0025?vec3(.03):vec3(.115,.066,.040)):vec3(.70,.68,.64)*(1.-.35*ss(.003,0.,U-y)); if(length(vec2(x-sign(x)*ball.x+.0016,y-ball.y-.0004))<.0008) e=vec3(1.1); c=mix(c,e,step(.5,eye)); c*=1.-.90*lash-.30*low-.34*fold;
    float m=mouth.x+.0006, q=min(a/m,1.), am=min(a,m), mid=(bend.x*am+bend.y)*am+bend.z, top=mid+mix(.0052,.0062,lady)*(1.-pow(q,1.7))-.0010*exp(-a*a/9e-6), bot=mid-mix(.0066,.0074,lady)*(1.-q*q), in_=step(a,m)*step(.05,z);
    float lip=ss(-.0003-soft,.0004+soft,top-y)*ss(-.0004-soft,.0005+soft,y-bot)*in_; c*=1.-lip*vec3(.16,.52,.44); c*=1.-.62*line(y-mid,.0007,soft)*in_; dRough=mix(.62,.42,lip);
    if(look.z>.01){ float e=clamp(a/(m+.006),0.,1.), th=.0021*ss(0.,.20,e)*(1.-.85*pow(e,2.4)), bar=ss(th+.0006+soft,max(th-.0005-soft,0.),abs(y-mid-.0084+.0046*pow(e,1.6)))*step(a,m+.007), dn_=bend.z-y, tuft=ss(1.15,.35,length(vec2(a/(.0050+.25*max(0.,dn_-.0145)),(dn_-.0205)/.0080)))*.8; c*=1.-look.z*max(bar*.80,tuft*.62)*vec3(.94,.92,.88); } // 「髭鬚短細」（draft.py 的 bearded）
    c*=1.-exp(-pow((a-.040)/.016,2.)-pow((y-.072)/.015,2.))*.10*vec3(0.,.5,.5);
  }
  c*=1.+exp(-pow((a-.043)/.018,2.)-pow((y-.068)/.018,2.))*step(.04,z)*vec3(.10,-.06,-.06);
  float amt=ss(-.0060,.0035,inside(z,y-.004*ss(.004,.030,a)*step(.05,z))+.0045*ss(.125,.145,y)*(noise(vec3(atan(x,z+.004)*90.,y*40.,0.))-.5))*step(-.02,y); vec3 b; c=mix(c,hair(h,px,b),amt); dRough=mix(dRough,.5,amt); dGlow=mix(.10,.02,amt);
  if(eye>.5){ dN=normalize(n*.25+vec3(0.,.075,.75)); dRough=.14; dGlow=.05; } dAO=max(dAO,step(.5,eye)); dCol=c; bendK=k; }
`;
const KINDS = `
void frame3(vec3 n, vec2 q, out vec3 t, out vec3 s){ vec3 a=dFdx(vViewPosition), b=dFdy(vViewPosition); vec2 u=dFdx(q), v=dFdy(q); t=-(a*v.y-b*u.y)*sign(u.x*v.y-v.x*u.y); t-=n*dot(t,n); t=normalize(t+1e-9); s=cross(n,t); }
void weaveCloth(float px){
  float u=vRest.x*vPar.x, v=vRest.y*vPar.y, both=step(.5,vPar.z), e=vPar.y-v; if(both>.5) e=min(e,min(v,min(u,vPar.x-u))); float w=mix(weave[0],weave[1],both), s=px*.7, band_=ring(0.,w,e,s), pe=weave[2], cu=(fract(u/pe)-.5)*pe, cv=e-w*.5, r=length(vec2(cu,cv)), a=atan(cv,cu), clear=ss(.006,.0025,px);
  float fl=ss(.0012,-.0004,r-w*.30*(.72+.28*cos(a*6.)))*ss(.0010,.0026,abs(r-w*.13))*band_, vine=ss(.0011,.0002,abs(cv-.0045*sin(u/pe*6.2832+1.5708)))*step(w*.34,r)*band_, m=max(mix(.28*band_,max(fl,vine*.8),clear),max(ring(.0010,.0046,e,s),ring(w-.0004,w+.0028,e,s)));
  float k=weave[3], n=floor(v/k), a0=(fract(u/k+.5*mod(n,2.))-.5)*k, b0=(fract(v/k)-.5)*k, q=length(vec2(a0,b0)), star=ss(.0010+s,-.0006-s,q-weave[4]*(.55+.45*cos(4.*atan(b0,a0))))*(1.-band_)*step(w+.01,e)*.55*(1.-both);
  vec3 base=vCol*(1.-.50*band_); if(vPar.w>.5){ vec2 q_=scales(vec2(u,v),.046); float on=1.-band_; base*=1.+on*(.45*ss(.2,1.,q_.x)-.25+.16*q_.y); star=.8*ss(.88,.95,q_.x)*on*step(w+.004,e)*clear; } // 龙宫的外裙：鳞纹
  m=max(m,star); dCol=mix(base,GOLD*.92,m); dMetal=m; dRough=mix(.78,.36,m); dGlow=.07; dN=tile(vRect,vRest.xy)*2.-1.; dMode=1; dAO=mix(.62,1.,clamp(dN.z*dN.z+dN.x*dN.x+.25,0.,1.));
}
void collar(float px){ vec3 W=vRest; float L=.12530, l=((1.476-W.y)*.078+(W.x-.078)*.098)/L, r=((1.476-W.y)*.078+(-W.x-.078)*.098)/L, back=(length(vec2(W.x/.080,(W.y-1.482)/.050))-1.)*.06, k=ss(-.015,.015,W.z); bool left=l>0.; float d=mix(back,left?l:r,k), s=px*.7;
  float w1=ring(-1.,.0100,d,s), r1=ring(.0100,.029,d,s), w2=ring(.029,.045,d,s); vec3 q=vCol*(1.-w1-r1-w2)+w1*vec3(.80,.75,.64)+r1*vec3(.495,.117,.054)+w2*vCol*.45; float m=max(ring(.0090,.0112,d,s),max(ring(.0278,.0302,d,s),ring(.0438,.0466,d,s))), al=(left?1.:-1.)*W.x*.78-W.y*.62;
  m=max(m,ss(.0032+s,.0032-s,length(vec2((fract(al/.017)-.5)*.017,d-.0370)))); dCol=mix(q,GOLD,m); dMetal=m; dRough=mix(.8,.36,m); dGlow=.07; }
void deva(){
  vec4 here=row(${LAST}); float g=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))); if(here.w<.999&&g>=here.w) discard;
  if(peek.w>.5){ vec3 ab=peek.xyz-cameraPosition, ap=wpos-cameraPosition; float t=dot(ap,ab)/dot(ab,ab); if(t>0.&&t<.9&&length(ap-ab*t)<.9+g) discard; }
  float px=length(fwidth(vP))*.7; int k=int(vKind+.5); vec3 c=vCol, n0=normalize(vNormal), t, s, b;
  if(k==${K.skin}) skin(vRest,px);
  else if(k==${K.cloth}) weaveCloth(px);
  else if(k==${K.top}) collar(px);
  else if(k==${K.hair}){ c=hair(vRest,px,b); dN=b; dMode=3; dRough=.5; dGlow=.02; dCol=c; }
  else if(k==${K.coil}){ float q=clamp(1.6-px/.0012,0.,1.); c*=1.+.38*q*(sin(vRest.x*11.+vRest.y*260.)*.5+.5*sin(vRest.x*23.+vRest.y*180.)); dRough=.5; dGlow=.02; dCol=c; }
  else if(k==${K.gold}){ dMetal=1.; dRough=.34; dCol=c; }
  else if(k==${K.gem}){ dRough=.12; dGlow=.30; dCol=c; }
  else if(k==${K.belt}){ bool tail=vPar.w>.5; float v=(tail?.06+.88*vRest.y:vRest.y)*4.-.5, e=tail?vRest.x:vRest.y; int j=int(clamp(floor(v),0.,2.)); c=mix(band[j],band[j+1],ss(0.,1.,clamp(v-float(j),0.,1.)))*.88+vec3(.045,.035,.022); float m=max(ss(.055,.035,e),ss(.945,.965,e)); dCol=mix(c,GOLD,m); dMetal=m; dRough=mix(.62,.36,m); dGlow=.05; if(tail){ dN=tile(vRect,vRest.xy)*2.-1.; dMode=1; } }
  else if(k==${K.shoe}){ float m=clamp(ss(.0075,.0055,vRest.y)+ss(.0125,.0145,vRest.x)*ss(.0185,.0165,vRest.x),0.,1.); c=vRest.x<.013?vec3(.75,.70,.60):mix(band[0],band[2],lady)*.8+.03; dCol=mix(c,GOLD,m); dMetal=m; dAO=.55; }
  else if(k==${K.ribbon}){ float m=max(ss(.74,.84,abs(vRest.y))*ss(1.,.97,abs(vRest.y)),ss(.955,.965,vRest.x)*ss(.99,.98,vRest.x)); dCol=mix(c,GOLD,m); dMetal=m; dRough=mix(.6,.36,m); dGlow=.08; }
  else if(k==${K.bead}){ float e=vPar.y, every=vPar.x, q=floor(vRest.x+.5), m=floor(every*.5), near=floor((vRest.x-m)/every+.5)*every+m; vec2 o=vec2((vRest.x-near)*e,vRest.y); bool big=every<900.&&length(o)<1.45; if(big) q=near; else o=vec2((vRest.x-q)*e,vRest.y); float rr=big?1.45:1.; o/=rr; float d=dot(o,o); if(d>1.) discard;
    bool gilt=every<900.&&abs(mod(q,every)-m)==1.; frame3(n0,vRest.xy,t,s); dN=t*o.x+s*o.y+n0*sqrt(1.-d); dMode=2; dCol=big?vB:gilt?GOLD:c; dMetal=gilt&&!big?1.:0.; dRough=gilt?.34:.16; dGlow=.22; }
  else if(k==${K.bloom}){ vec2 h=vRest.xy; float r=length(h), a=atan(h.y,h.x); frame3(n0,h,t,s); dN=n0; bool on=false; for(int i=0;i<2;i++){ float w=i==0?.7854:1.0472, ph=i==0?0.:.3, c0=i==0?.60:.33, l=i==0?.50:.36, wd=i==0?.34:.245, j=floor((a-ph)/w+.5)*w+ph, u=(h.x*cos(j)+h.y*sin(j)-c0)/l, v=(-h.x*sin(j)+h.y*cos(j))/wd; if(u*u+v*v<1.){ on=true; dN=.62*u*(t*cos(j)+s*sin(j))+.75*v*(-t*sin(j)+s*cos(j))+n0*sqrt(max(.05,1.-u*u-v*v)); } }
    if(r<.27){ dN=t*h.x/.27+s*h.y/.27+n0*sqrt(max(0.,1.-r*r/.0729)); c=vB; } else if(!on) discard; dMode=2; dCol=c; dRough=.2; dGlow=.24; }
  else if(k==${K.crown}){ vec3 q=tile(vRect,vec2(abs(vRest.x)/vPar.x,(vRest.y+.001)/vPar.y)); if(q.z<.5) discard; frame3(n0,vRest.xy,t,s); vec3 upw=turn(vec3(0.,1.,0.)); s*=dot(s,upw)<0.?-1.:1.; vec2 o=(q.xy*2.-1.)*vec2(sign(vRest.x),1.); dN=t*o.x+s*o.y+n0*sqrt(max(.05,1.-dot(o,o))); dMode=2; dCol=GOLD*(.62+.38*clamp((q.z-.5)*3.5,0.,1.)); dMetal=1.; dRough=.34; }
  else if(k==${K.scale}){ vec2 q=scales(vec2(vRest.x+9.,vRest.y),.017); float belly=ss(-.1,.2,vRest.z), far_=clamp(1.6-px/.004,0.,1.), plate=ss(.0022,.0008,abs((fract(vRest.y/.011)-.5)*.011))*far_; dCol=mix(c*mix(1.,.62+.75*ss(.95,.3,q.x)+.25*q.y,far_),vB*(1.-.45*plate),belly); dRough=.38; dGlow=.06; }
  dAO*=mix(.52,1.,ss(0.,.16,vHem)); if(k==${K.cloth}&&vPar.z<.5&&vHem<.62) dAO*=mix(1.,.72,ss(.36,.50,vHem)*step(vP.y,.60)*step(1.5,vPar.x)); // 裙边贴地处、外裙底下
}
`;
const NORMAL = `if(dMode==1){ vec3 see=normalize(vViewPosition); normal=normalize(turn(dN))*(dot(vNormal,see)<0.?-1.:1.); normal=normalize(normal+see*max(0.,.06-dot(normal,see))); } else if(dMode==4){ normal=normalize(mix(normalize(vNormal),normalize(turn(dN)),bendK)); } else if(dMode==2) normal=normalize(dN); else { normal=normalize(vNormal); if(dMode==3) normal=normalize(normal+turn(dN)); if(vKind>${K.cloth - .5}&&dot(normal,vViewPosition)<0.) normal=-normal; } nonPerturbedNormal=normal;`;
const LIGHT = `reflectedLight.directDiffuse*=.35+.65*dAO; reflectedLight.indirectDiffuse*=dAO; reflectedLight.indirectSpecular*=mix(.45,1.,dMetal)*(.4+.6*dAO); reflectedLight.directSpecular*=vKind<1.5?.6:1.;
{ float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6); totalEmissiveRadiance+=diffuseColor.rgb*dGlow+rim*.13*(diffuseColor.rgb*.7+.3)*vec3(1.,.93,.78)*dAO; } // 「身有光明」：自己微亮，边上淡淡一圈
`;

const nearest = (data, w, h) => { const t = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; };
export const lookOf = (name) => { const a = ALSO[name]; return a ? { ...a, who: a.from } : { ...LOOKS[name], who: name }; };
export function partTable(parts, look) { // 件表：什么料、颜色（格子的名字换成这一位的颜色）、参数、贴图在哪里
  const o = new Float32Array(parts.length * 16), of = (c) => (typeof c === 'string' ? look[c] : Array.isArray(c) ? c : [0, 0, 0]);
  parts.forEach(([kind, c, b, par, rect], i) => o.set([kind, ...of(c), ...of(b), 0, ...par, ...rect], i * 16)); return o;
}
const DULL = '\n#ifndef USE_ENVMAP\nmetalnessFactor*=.28; roughnessFactor=mix(roughnessFactor,.46,step(.05,metalnessFactor));\n#endif\n'; // 场景没有环境反光（兜率天、龙宫）：金属没有东西可照会发黑，改成金漆那样
function material(shared, own, air) {
  const m = new T.MeshStandardMaterial({ side: T.DoubleSide }); m.name = 'deva';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, own);
    s.vertexShader = VERT + '\n' + s.vertexShader.replace('#include <beginnormal_vertex>', POSE).replace('#include <begin_vertex>', PLACE).replace('#include <project_vertex>', WORLD);
    s.fragmentShader = (air?.head ?? '') + '\n' + s.fragmentShader.replace('void main() {', LOOK + KINDS + 'void main() {').replace('#include <map_fragment>', 'deva(); diffuseColor.rgb=dCol;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=dRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=dMetal;' + DULL)
      .replace('#include <normal_fragment_maps>', NORMAL).replace('#include <aomap_fragment>', LIGHT).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + (air?.body ?? '')).replace(air ? '#include <fog_fragment>' : '@', '');
  };
  m.customProgramCacheKey = () => 'deva' + (air ? '-air' + (air.name ?? '') : ''); return m;
}
function heldMaterial(shared, at, air) {
  const m = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true }); m.name = 'deva-things';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { pal: shared.pal, who: { value: at } }); s.vertexShader = `attribute vec2 which; varying vec3 wpos; varying float vMetal; ${TABLE}\n` + s.vertexShader.replace('#include <beginnormal_vertex>', 'int b=int(which.x+.5)*3; vMetal=which.y; vec4 k0=row(b), k1=row(b+1), k2=row(b+2); vec3 objectNormal=vec3(dot(k0.xyz,normal),dot(k1.xyz,normal),dot(k2.xyz,normal));').replace('#include <begin_vertex>', 'vec4 still=vec4(position,1.); vec3 transformed=vec3(dot(k0,still),dot(k1,still),dot(k2,still));').replace('#include <project_vertex>', '#include <project_vertex>\nwpos=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = (air?.head ?? '') + '\n' + 'varying vec3 wpos; varying float vMetal;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.62,.34,vMetal);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMetal;' + DULL).replace('#include <aomap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*.06;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + (air?.body ?? '')).replace(air ? '#include <fog_fragment>' : '@', '');
  };
  m.customProgramCacheKey = () => 'deva-things' + (air ? '-air' + (air.name ?? '') : ''); return m;
}

// devas：[{ who（deva-looks.js 的名字）, loop（deva-acts.js 的一轮）, from（错开几秒）, thing: 'tray' | 'lute' }]，地点、路线都是模型的米（场景的米 ÷ TALL）
// tall：模型的米 → 场景的米；reach：[近, 中, 远] 多远换粗的（场景的米）
// air：{ name, head, body } 场景自己的雾；peek：挡在镜头和访客之间的打成网点；things：{ 名字: (细不细) => 几何 }
export function createDevas({ devas, things = {}, lowPower = false, renderer = null, scene = null, now = () => Date.now() / 1000, get = null, air = null, peek = { value: new T.Vector4() }, tall = TALL, reach = [NEAR, MID, FAR] }) {
  const TALL = tall, [NEAR, MID, FAR] = reach;
  const group = new T.Group(), big = new T.Group(), shadows = createShadows(); group.name = 'devas'; big.scale.setScalar(TALL); big.updateMatrix(); big.matrixAutoUpdate = false; group.add(big);
  const life = new AbortController(), stop = life.signal, held = devas.filter((d) => d.thing), rows = devas.length + 1, data = new Float32Array(WIDE * rows * 4), pal = nearest(data, WIDE, rows), shared = { pal: { value: pal }, peek };
  const all = devas.map((d, i) => ({ ...d, i, look: lookOf(d.who), sets: [null, null, null], fade: 0, lod: 1, spot: null, showing: 0 })), cloths = new Map(), clothOf = (sex) => { const n = sex === 'man' || sex === 'woman' ? 'figure-deva.webp' : `figure-deva${sex}.webp`; if (!cloths.has(n)) cloths.set(n, { n, value: null }); return cloths.get(n); }, sexes = [...new Set(all.map((d) => d.look.who.replace(/\d/, '')))].map((sex) => ({ sex, folds: clothOf(sex), who: all.filter((d) => d.look.who.replace(/\d/, '') === sex), rig: null, near: false }));
  const eye = new T.Vector3(), lens = new T.Matrix4(), view = new T.Frustum(), ball = new T.Sphere(new T.Vector3(), 1.25 * TALL), spent = []; let seeing = false, seen = null, kit = null, busy = false, retry = 0, fails = 0, since = null, last = null;
  const load = get ?? (async (n) => { const r = await fetch(new URL('../models/' + n, import.meta.url).href, { signal: stop }); if (!r.ok) throw new Error('Deva HTTP ' + r.status); return n.endsWith('.webp') ? r.blob() : r.arrayBuffer(); }), rest = () => new Promise((r) => setTimeout(r));
  shadows.mesh.onBeforeRender = (_, __, camera) => look(camera);
  const look = (camera) => { seen = camera; eye.setFromMatrixPosition(camera.matrixWorld); lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); view.setFromProjectionMatrix(lens); seeing = true; };
  async function warm(mesh) { mesh.visible = false; big.add(mesh); mesh.updateMatrixWorld(true); if (renderer?.compileAsync && seen && scene) await renderer.compileAsync(mesh, seen, scene).catch(() => {}); stop.throwIfAborted(); return mesh; } // 先编好着色器，出来那一格才不顿
  async function dressUp(k, deck, d, lod, level) {
    const g = person(deck, d.look.who, level), o = new T.BufferGeometry(), at = deck.head, mark = at.marks[d.look.who], table = nearest(partTable(g.parts, d.look), 4, g.parts.length); spent.push(table);
    o.setIndex(new T.BufferAttribute(g.index, 1)); o.setAttribute('position', new T.BufferAttribute(g.position, 3)); o.setAttribute('normal', new T.BufferAttribute(g.normal, 4, true)); o.setAttribute('rest', new T.BufferAttribute(g.rest, 3)); for (const n of ['mark', 'bone', 'weight']) o.setAttribute(n, new T.BufferAttribute(g[n], 4));
    const v = (value) => ({ value }), own = { folds: k.folds, lift: { value: new T.Vector2(k.sex === 'lord' ? .065 : .0229, .0054).multiplyScalar(TALL) }, parts: v(table), who: v(d.i), faceAt: v(new T.Vector4(...at.faces[d.look.who])), look: v(new T.Vector4(...mark.x, d.look.beard ?? 0, 0)), mouth: v(new T.Vector2(mark.m, 0)), ball: v(new T.Vector3(...mark.ball)), bend: v(new T.Vector3(...mark.bend)), up: v(mark.up), dn: v(mark.dn), band: v((d.look.band ?? BAND).map((c) => new T.Vector3(...c))), weave: v(d.look.weave ?? WEAVE), lady: v(/^(woman|naga)/.test(d.look.who) ? 1 : 0) };
    const mesh = new T.Mesh(o, material(shared, own, air)); Object.assign(mesh, { name: `deva-${d.who}-${lod}`, frustumCulled: false, castShadow: false, receiveShadow: false }); mesh.raycast = () => {}; await rest(); d.sets[lod] = await warm(mesh);
  }
  async function fetchSex(k) { // 中、远两档和贴图
    const [b, p] = await Promise.all([load(`figure-deva${k.sex}.bin`), k.folds.value ?? load(k.folds.n)]), deck = readDevas(b); await rest(); stop.throwIfAborted();
    if (!k.folds.value) { const image = get ? p : await createImageBitmap(p, { colorSpaceConversion: 'none' }); if (stop.aborted) { image.close?.(); stop.throwIfAborted(); } const folds = k.folds.value = new T.Texture(image); Object.assign(folds, { flipY: false, colorSpace: T.NoColorSpace, minFilter: T.LinearMipmapLinearFilter, needsUpdate: true }); folds.addEventListener('dispose', () => image.close?.()); }
    for (const d of k.who) for (const lod of [1, 2]) if (!d.sets[lod]) { await dressUp(k, deck, d, lod, lod - 1); await rest(); stop.throwIfAborted(); } group.add(shadows.mesh); k.rig = devaRig(deck.head); // 贴地的暗这时才挂上：进场那一批编译里不多它一个（着色器和访客脚下的是同一个）
  }
  async function fetchNear(k) { const deck = readDevas(await load(`figure-deva${k.sex}near.bin`)); for (const d of k.who) if (!d.sets[0]) { await rest(); stop.throwIfAborted(); await dressUp(k, deck, d, 0, 0); } k.near = true; }
  async function holding() { // 手里的几样合起来画一次
    const made = held.map((d) => things[d.thing](!lowPower)), n = made.reduce((s, g) => s + g.position.length / 3, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), W = new Float32Array(n * 2), I = []; let at = 0;
    made.forEach((g, i) => { P.set(g.position, at * 3); N.set(g.normal, at * 3); for (let v = 0; v < g.position.length / 3; v++) { C.set(g.color.subarray(v * 4, v * 4 + 3), (at + v) * 3); W.set([i, g.color[v * 4 + 3]], (at + v) * 2); } for (const v of g.index) I.push(v + at); at += g.position.length / 3; });
    const o = new T.BufferGeometry(); o.setIndex(I); for (const [k, a, w] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['which', W, 2]]) o.setAttribute(k, new T.BufferAttribute(a, w)); const mesh = new T.Mesh(o, heldMaterial(shared, devas.length, air)); Object.assign(mesh, { name: 'deva-things', frustumCulled: false }); mesh.raycast = () => {}; kit = await warm(mesh);
  }
  async function run(job) { busy = true; try { await job(); fails = 0; } catch (e) { if (!stop.aborted) { retry = (last ?? 0) + Math.min(60, 5 * 2 ** fails++) * 1000; console.warn('[deva]', e.message); } } finally { busy = false; } }

  function update(tms, focus, camera = null) {
    if (stop.aborted || !focus) return; const dt = last === null ? 0 : Math.min(100, Math.max(0, tms - last)); last = tms; since ??= tms; if (!group.visible) return; if (camera?.isPerspectiveCamera) look(camera); const t = now();
    for (const d of all) { d.t = t + (d.from ?? 0); d.pose = d.loop.at(d.t); const x = d.pose.x * TALL, z = d.pose.z * TALL; d.off = Math.min(Math.hypot(x - focus.x, z - focus.z), seeing ? Math.hypot(x - eye.x, z - eye.z) : 1e9); }
    if (!busy && tms - since > 1500 && tms >= retry) { // 主景出来一会儿以后；近的先
      const want = sexes.map((k) => [Math.min(...k.who.map((d) => d.off)), k]).sort((a, b) => a[0] - b[0]), next = want.find(([d, k]) => !k.rig && d < FAR + 30);
      if (next) run(() => fetchSex(next[1])); else if (held.length && !kit && sexes.some((k) => k.rig)) run(holding); else if (!lowPower) { const close = want.find(([d, k]) => k.rig && !k.near && d < NEAR + 10); if (close) run(() => fetchNear(close[1])); }
    }
    shadows.begin(tms); const order = [...all].sort((a, b) => a.off - b.off); let fine = 0;
    for (const d of order) {
      const k = sexes.find((s) => s.who.includes(d)); for (const m of d.sets) if (m) m.visible = false; d.showing = 0; if (!k.rig) continue; d.fade = Math.min(1, d.fade + dt / 900);
      const show = d.fade * Math.min(1, Math.max(0, (FAR - d.off) / 12)), p = d.pose, at = d.i * WIDE * 4; if (show <= 0) continue; ball.center.set(p.x * TALL, (p.y ?? 0) * TALL + 1.0 * TALL, p.z * TALL); if (seeing && !view.intersectsSphere(ball)) continue;
      const near = lowPower || fine >= CLOSE || !d.sets[0] ? 0 : NEAR + (d.lod === 0 ? 2 : 0), mid = MID * (lowPower ? .55 : 1) + (d.lod === 2 ? 0 : 4), lod = d.off < near ? 0 : d.off < mid ? 1 : 2; if (lod === 0) fine++; d.lod = lod; d.sets[lod].visible = true; d.showing = show;
      k.rig.solve(p, data, at); const [tx, tz] = trailing(d.loop, d.t), s = Math.sin(p.yaw), c = Math.cos(p.yaw), W = k.rig.wide; data.set([d.t % 36000, tx, tz, W, s, c, p.y ?? 0, show], at + MORE * 4);
      const foot = (f) => { const x = (f.world[0] - p.x) * TALL, z = (f.world[2] - p.z) * TALL; return [x * c - z * s, x * s + z * c, 0]; }, L = foot(p.footL), R = foot(p.footR), fore = (L[1] + R[1]) / 2; shadows.add(p.x * TALL, p.z * TALL, p.yaw, { feet: [.16, -.16].map((k) => k * TALL).map((x) => [(L[0] + R[0]) / 2 + x, fore, 0]), size: 2.37 * TALL, fade: show, press: true }); // 只有裙边一圈贴地的暗，没有斜影
    }
    shadows.end();
    if (kit) { let any = false; const base = devas.length * WIDE * 4; held.forEach((h, i) => { const d = all[devas.indexOf(h)], p = d.pose, m = p.hold, on = d.showing > .5 && m && d.off < FAR * .6, c = Math.cos(p.yaw), s = Math.sin(p.yaw), at = base + i * 12; any ||= on; for (let j = 0; j < 4; j++) { const x = m?.[j] ?? 0, y = m?.[4 + j] ?? 0, z = m?.[8 + j] ?? 0, w = j === 3 ? 1 : 0; data[at + j] = on ? x * c + z * s + p.x * w : 0; data[at + 4 + j] = on ? y + (p.y ?? 0) * w : 0; data[at + 8 + j] = on ? z * c - x * s + p.z * w : 0; } }); kit.visible = any; }
    pal.needsUpdate = true;
  }
  return {
    group, update, state: () => ({ lods: all.map((d) => (d.showing ? d.lod : null)), draws: big.children.filter((o) => o.visible).length + (shadows.mesh.visible ? 1 : 0), faces: big.children.reduce((n, o) => n + (o.visible ? o.geometry.index.count / 3 : 0), 0), ready: sexes.every((k) => k.rig) && (!held.length || !!kit), near: sexes.map((k) => k.near) }),
    dispose() { life.abort(); group.removeFromParent(); shadows.dispose(); for (const o of big.children) { o.geometry.dispose(); o.material.dispose(); } for (const t of spent) t.dispose(); for (const c of cloths.values()) c.value?.dispose(); pal.dispose(); },
  };
}
