// 静山寺 · 四色莲花、化乐天宝莲高精度件的材质（#783）。形体 lotus-carve.js，装起来 lotus-hero.js。
// 花瓣薄：背着光的透亮、脉一条条看得见，根和尖两种颜色；自己带一点本色的光（「青色青光、赤色赤光、白色白光」，起世一；「光明所照，至半由旬」，起世六）。
// 荷叶：放射的脉、一层白蜡、滚着的水珠，全在着色器里画。天、光、远近的淡用所在那个景自己的算式（AIRS），不下载图片。
import { PEEK } from './near-far.js';
import { SUN } from './sumeru-look.js';
import { BUMP, JEWEL, OUT, PLACES, TREASURE } from './tree-material.js';
import { T as MARK } from './lotus-carve.js';
import { PRESS } from './lotus-far.js';

const lin = (h) => [16, 8, 0].map((s) => { const c = (h >> s & 255) / 255; return +(c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).toFixed(4); }), rgb = (h) => `vec3(${lin(h).join()})`;
// 每个景的空气：heaven 天色、LAMP 光从哪边来、around 四面的光、veil 远近的淡；KEY 主光、EARTH 底下映上来的
// 夜摩天、化乐天、龙宫的算式由场景自己交进来（air：yama-light.js 的 AIR、nirmanarati-light.js 的 AIR、naga-water.js 的 WATER），这里不去载别处的档
export const AIRS = {
  ...Object.fromEntries(Object.entries(PLACES).map(([k, v]) => [k, () => v])),
  yama: (AIR) => `${AIR}\nconst vec3 KEY=vec3(.86,.76,.56), EARTH=vec3(.42,.33,.18);`,
  nirmana: (AIR) => `${AIR}\nconst vec3 KEY=vec3(.80,.70,.56), EARTH=vec3(.50,.42,.36);`,
  naga: (WATER) => `${WATER.replace('vec3 veil(vec3 c,vec3 p,float lamp)', 'vec3 sunk(vec3 c,vec3 p,float lamp)')}\nconst vec3 LAMP=SUN, KEY=vec3(.62,.86,.80), EARTH=vec3(.10,.20,.22);
vec3 heaven(vec3 d){ return seaTone(d,cameraPosition.y); } vec3 around(vec3 n){ return mix(vec3(.16,.30,.32),vec3(.34,.62,.62),n.y*.5+.5); } vec3 veil(vec3 c,vec3 p){ return sunk(c,p,.25); }`,
};
// 四种花，各两副颜色 [喉, 根, 中, 尖]。俱物头：「青黃赤白」四种配四色，它是黄（翻译名义集三「此云黃蓮華」）；第二副是白（起世一「竝皆白色，如拘牟陀華」）。其余第二副是设计：缥、粉红
export const TONES = {
  utpala: [[0xf2e6b8, 0x9fc4f2, 0x2f66d8, 0x2430a6], [0xf4eccb, 0xd8f0f2, 0x7cc4dc, 0x3f8fc0]],
  padma: [[0xf6d27a, 0xf7c9b0, 0xe03a55, 0xb0102c], [0xf8e09a, 0xfdeee0, 0xf29ab0, 0xe0527e]],
  kumuda: [[0xe07a1c, 0xee9a1c, 0xf5bd2a, 0xfbe07a], [0xd9e6a0, 0xe4efcc, 0xfaf8ea, 0xffffff]],
  pundarika: [[0xe9dc8e, 0xe6efd6, 0xf3f7fc, 0xffffff], [0xf0d9a0, 0xf6e6dc, 0xfdf6f4, 0xffffff]],
  great: [[0xf6d9a0, 0xf0c6bc, 0xfdf3ec, 0xffffff], [0xe8d8b0, 0xa8d2dc, 0xe8f4f6, 0xffffff]],
};
const VEIN = { kumuda: 0xc8660c, pundarika: 0xb4c49c }; // 瓣尖比瓣淡的两种，脉另给颜色
const is = (k) => `(kind>${MARK[k]}.-.5&&kind<${MARK[k]}.+.5)`;

const VERT = (fade) => `#define AT_VERTEX
attribute vec3 aHalf,aBud,aHalfN,aBudN; attribute vec4 aKind,aLot,aSide; uniform vec4 peek; uniform float clock,uStem; ${fade?.vert.head ?? ''}
varying vec3 wpos,vN,vAxis; varying vec2 vU; varying vec4 vK; flat varying vec4 vL,vS; flat varying vec2 vT;
// aLot：开了几分、茎多长（米）、哪一副颜色、种子；aSide：最近那朵花在哪边、映过来多少、什么颜色（荷叶用）
void main(){
  float t=clamp(aLot.x,0.,1.02),a=2.*t*(t-.5),b=-4.*t*(t-1.),c=2.*(t-.5)*(t-1.); vec3 p=position,n=normal;
  #ifdef OPENS
    p=position*a+aHalf*b+aBud*c; n=normal*a+aHalfN*b+aBudN*c;
  #endif
  mat4 I=modelMatrix*instanceMatrix; float s=length(I[1].xyz),tall=aLot.y; vec3 root=I[3].xyz,axis=I[1].xyz/s; vec4 w;
  if(${`aKind.x>${MARK.stalk}.-.5&&aKind.x<${MARK.stalk}.+.5`}){ // 茎：从花托底弯下去，直直插进水里；越往下越粗一点
    float q=-p.y,r=uStem*s*(.82+.30*q); vec3 k=root-axis*tall*.55,f=vec3(k.x,root.y-tall,k.z),o=mix(mix(root,k,q),mix(k,f,q),q),d=normalize(mix(k-root,f-k,q)+vec3(1e-4,-1e-4,0.)),x=normalize(cross(d,vec3(0.,0.,1.))),z=cross(x,d);
    vec3 e=x*p.x+z*p.z; w=vec4(o+e*r,1.); n=e; vN=e; p=vec3(0.); }
  else { w=I*vec4(p,1.); vN=mat3(I)*n; }
  float sway=.020*tall*sin(clock*.9+root.x*.7+aLot.w*6.3)*(uv.y*step(${MARK.stalk}.-.5,aKind.x)*step(aKind.x,${MARK.stalk}.+.5)<.5?1.:.25); w.xz+=vec2(sway,sway*.6);
  vU=uv; vK=vec4(aKind.z/255.,aKind.w/255.,aLot.w,s); vL=aLot; vS=aSide; vT=vec2(aKind.x,aKind.y/255.); vAxis=axis; wpos=w.xyz;
  #ifdef FLIP
    w.y=-w.y;
  #endif
  gl_Position=projectionMatrix*viewMatrix*w;
  ${fade?.vert.body ?? ''} }`;

// 薄的东西怎么受光；花瓣的脉。落花树（nirmana-material.js）也用
export const SOFT = `
float cell(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float breath(vec3 p){ return .85+.15*sin(clock*.5+p.x*.31+p.z*.23); }
struct Tone { vec3 throat,foot,body,tip; };
// 一瓣的颜色：u 横着 −1…1，v 从根到尖
vec3 blush(Tone q,float u,float v,float id){ vec3 c=mix(q.throat,q.foot,smoothstep(.02,.16,v)); c=mix(c,q.body,smoothstep(.12,.55+.12*id,v)); return mix(c,q.tip,smoothstep(.55,1.,v+.18*u*u)*.85); }
// 脉：从根散出去、到尖又收拢；px 是一点有多宽，太细就淡掉，不闪
vec2 ribs(float u,float v,float n,float px){ float k=u*n,f=1.-smoothstep(.25,.9,px*n),m=.5+.5*cos(k*6.2832); return vec2(pow(m,5.)*f*smoothstep(.02,.15,v)*smoothstep(1.,.75,v),-sin(k*6.2832)*f*smoothstep(.02,.2,v)); }
// 薄的东西：照得到的一面、从背面透过来的光、天光；wet 有多亮滑
vec3 thin(vec3 c,vec3 N,vec3 V,float ao,float dense,float lit,float wet){
  float nl=dot(N,LAMP),sun=mix(.35,1.,smoothstep(.35,.95,ao)),fr=pow(1.-max(dot(N,V),0.),4.); vec3 pass=pow(min(c*1.05+.015,vec3(1.)),vec3(.75+dense*.9)),R=reflect(-V,N);
  vec3 o=c*(around(N)*ao*.92+KEY*sun*max(nl*.9+.1,0.)*.78)+pass*(KEY*sun*(max(-nl,0.)*.80+pow(max(dot(-V,LAMP),0.),3.)*.8)+around(-N)*.22)*mix(.6,1.,ao);
  o+=pass*lit*breath(wpos)*mix(1.25,.85,ao)+heaven(normalize(vec3(R.x,abs(R.y)+.15,R.z)))*fr*wet*ao+KEY*sun*lobe(N,normalize(LAMP+V),.38)*wet*.28; return o; }
`;
const COMMON = `${SOFT}
// 茎、莲蓬、花托、莲子、蕊：四种花和莲蓬都有
vec3 rest(float kind,vec3 N,vec3 V,float ao,Tone q){
  float u=vU.x,v=vU.y,id=vK.y; vec3 green=vec3(.150,.260,.060),c;
  if(${is('thread')}) return thin(mix(vec3(.95,.72,.30),vec3(1.,.86,.52),v),N,V,ao,.2,.30,.1);
  if(${is('anther')}) return thin(mix(vec3(.95,.52,.07),vec3(1.,.74,.20),id),N,V,1.,.3,.42,.25);
  if(${is('stalk')}){ vec2 g=vec2(u*10.,v*vL.y*22.),h=fract(g)-.5; float prick=step(.72,cell(floor(g)))*smoothstep(.30,.12,length(h))*(1.-smoothstep(.2,.6,fwidth(g.y))); c=mix(green*vec3(.9,1.,.9),vec3(.20,.115,.05),.30*smoothstep(.3,1.,v))*(.86+.22*cos(u*37.7))*(1.-.45*prick); return thin(c,N,V,mix(1.,.55,smoothstep(.0,.10,.10-v)),.9,.02,.30); }
  if(${is('cone')}){ c=mix(vec3(.62,.60,.16),vec3(.36,.46,.12),smoothstep(0.,1.,v)); c*=.84+.18*cos(u*81.68)*(1.-smoothstep(.02,.06,fwidth(u))); return thin(c,N,V,ao,.7,.06,.25); }
  if(${is('crown')}){ float r=1.-v,g=0.; for(int k=0;k<3;k++){ float R=float(k)*.36,m=k==0?1.:k==1?6.:11.,a=(floor(u*m)+.5)/m,d=length(vec2(cos(u*6.2832),sin(u*6.2832))*r-vec2(cos(a*6.2832),sin(a*6.2832))*R)/.13; g=max(g,1.-smoothstep(.55,1.,d)); if(d<1.2) ao*=mix(.55,1.,smoothstep(.0,.5,abs(d-.95))); } // 一个个小窝，窝里的子
    return thin(mix(vec3(.70,.70,.22),vec3(.30,.42,.10),g),N,V,ao,.7,.10,.2); }
  if(${is('seed')}) return thin(mix(vec3(.24,.36,.09),vec3(.10,.17,.05),smoothstep(.6,1.,v)),N,V,mix(.45,1.,smoothstep(0.,.5,v)),1.,.03,.6);
  return metalLight(vec3(.93,.60,.225),N,V,.22,ao,1.)+vec3(.93,.60,.225)*.08; }
`;
// 花瓣。TREASURE：化乐天的宝莲，颇梨磨成的瓣，金线嵌的边和脉，花心一颗宝珠把里面照亮
const FLOWER = (tones, great, vein, sepals) => `
Tone tone(float k){ if(k<.5) return Tone(${tones[0].map(rgb).join()}); return Tone(${tones[1].map(rgb).join()}); }
void main(){ FADE
  float kind=floor(vT.x+.5),u=vU.x,v=vU.y,ring=vT.y,id=vK.y,ao=vK.x; vec3 V=normalize(cameraPosition-wpos),N=normalize(vN),o; bool inner=gl_FrontFacing;
  #ifdef FLIP
    inner=!inner;
  #endif
  ${great ? `Tone q=tone(mod(floor(ring*3.+.5),2.));` : `Tone q=tone(vL.z);`} if(!inner) N=-N;
  if(${is('petal')}||${is('sepal')}){
    vec2 w=fwidth(vU); vec2 k=ribs(u,v,${great ? '4.5' : '7.'},w.x),fine=ribs(u,v,${great ? '18.' : '21.'},w.x); float mid=exp(-pow(u/(.05+w.x),2.))*smoothstep(1.,.6,v),edge=smoothstep(1.-.09-w.x*1.5,1.-w.x*.5,abs(u)),tipped=smoothstep(.90,1.,v);
    vec3 c=blush(q,u,v,id); c=mix(c,c*c*1.05,.35*fract(id*7.3)); c=mix(c,${vein ? rgb(vein) : 'q.tip*mix(q.body,vec3(1.),.35)'},(k.x*.30+fine.x*.12)*smoothstep(.1,.4,v)*${vein ? 'smoothstep(1.,.45,v)' : '1.'}); // 脉的颜色深一点
    ${!sepals ? '' : `if(!inner){ float g=(1.-smoothstep(.02,mix(.42,.80,step(.5,kind)),v+.16*u*u*v))*mix(.38*(1.-ring),.80,step(.5,kind)); c=mix(c,mix(vec3(.085,.235,.085),vec3(.07,.24,.30),smoothstep(.10,.70,v)),g); } // 萼：根是青绿的，往上、往边上慢慢化成瓣的颜色；里面几圈的根也带一点，一层接一层看不出界线`}
    if(!inner) c=mix(c,q.foot*.92+.03,.22*(1.-v)); N=bumped(N,vec2(-k.y*.018-fine.y*.004,0.)*(inner?1.:-1.));
    float dense=.55*(1.-v)+.5*mid+.25*k.x-.35*edge,open=clamp(vL.x,0.,1.),lit=${great ? '.20' : '.20'}*(1.-.3*ring); vec3 warm=mix(q.throat,vec3(1.,.74,.34),.5)*exp(-v*4.5)*(inner?.42:.12)*open; // 花心的光映在瓣根
    o=thin(c,N,V,ao,dense,lit,.30)+warm*breath(wpos); o+=c*edge*.14;
    ${great ? `vec3 to=vec3(0.,4.15,0.)-(wpos-vec3(uHeart.x,uHeart.y,uHeart.z)); float far2=dot(to,to); to*=inversesqrt(far2); float shine=max(dot(N,to),0.)*.8+max(-dot(N,to),0.)*.45; o+=c*vec3(1.,.80,.56)*shine*(7.5/(far2+5.))*breath(wpos)*mix(.35,1.,open);
    o*=.95+.09*cos(vec3(0.,2.1,4.2)+dot(N,V)*5.+wpos.y*.5+clock*.12); // 珠光
    float gold=max(max(smoothstep(.915-w.x,.93,abs(u)*(.9+.1*v)),smoothstep(.955,.97,v)),max((1.-smoothstep(.020*(1.1-v),.020*(1.1-v)+w.x*1.5,abs(u)))*smoothstep(1.,.9,v),smoothstep(.80,.86+w.x*14.,k.x)*smoothstep(.75,.62,v))); vec3 g=metalLight(vec3(.93,.60,.225),N,V,.24,mix(.5,1.,ao),1.); o=mix(o,g+vec3(.93,.60,.225)*.10,clamp(gold,0.,1.)*.9);` : ''}
  }
  ${great ? `else if(${is('pearl')}){ float nv=max(dot(N,V),0.); o=vec3(1.,.90,.72)*(.95+.55*nv*nv)*breath(wpos)*(.94+.06*cos(vec3(0.,2.1,4.2)+nv*6.))+heaven(reflect(-V,N))*(.10+.5*pow(1.-nv,4.)); }
  else if(${is('stone')}){ float nv=max(dot(N,V),0.),r=length(wpos.xz-uHeart.xz),a=atan(wpos.z-uHeart.z,wpos.x-uHeart.x),f=abs(fract(a/6.2832*28.)-.5)*2.,e=5.1+1.7*pow(1.-f,.55),px=fwidth(r)+.01; vec3 c=mix(${rgb(0xe9dfd8)},${rgb(0xa9cdd6)},smoothstep(-px,px,e-r)*.8); c*=.93+.09*cos(vec3(0.,2.1,4.2)+nv*4.5+r); float g=1.-smoothstep(.035,.035+px*1.5,min(abs(r-e),abs(r-4.7)));
    o=c*(around(N)*ao*mix(.70,1.,smoothstep(2.,6.8,r))+KEY*max(dot(N,LAMP),0.)*.7*mix(.4,1.,smoothstep(3.,7.,r)))+heaven(reflect(-V,N))*(.05+.45*pow(1.-nv,4.)); o+=vec3(1.,.72,.40)*.55*exp(-max(0.,r-1.6)*.9)*breath(wpos); o=mix(o,metalLight(vec3(.93,.60,.225),N,V,.22,ao,1.),g*step(.5,N.y)); }` : ''}
  else o=rest(kind,N,V,ao,q);
  gl_FragColor=vec4(veil(o,wpos),1.);${OUT}}`;
const LEAF = `
Tone tone(float k){ return Tone(vec3(1.),vec3(1.),vec3(1.),vec3(1.)); }
// 一颗水珠：p 离珠心多远（以半径计）；底下的叶被放大、亮的一边在背光那面，尖尖一点高光
vec4 bead(vec2 p,float r,vec3 X,vec3 Z,vec3 N,vec3 V,vec3 c){ float d=dot(p,p); if(d>1.) return vec4(0.); float h=sqrt(1.-d); vec3 M=normalize(X*p.x+Z*p.y+N*h*1.1); vec2 l=vec2(dot(LAMP,X),dot(LAMP,Z)); float cup=smoothstep(-.2,.9,-dot(p,l)); vec3 R=reflect(-V,M);
  vec3 o=c*(.45+1.5*cup)*KEY+c*around(N)*.5; o+=heaven(normalize(vec3(R.x,abs(R.y)+.05,R.z)))*(.10+.75*pow(1.-max(dot(M,V),0.),3.))+KEY*4.*smoothstep(.985,.997,dot(R,LAMP)); return vec4(o,1.); }
void main(){ FADE
  float kind=floor(vT.x+.5); vec3 V=normalize(cameraPosition-wpos),N=normalize(vN),o; bool top=gl_FrontFacing;
  #ifdef FLIP
    top=!top;
  #endif
  if(!top) N=-N;
  if(${is('leaf')}){ float r=length(vU),a=atan(vU.y,vU.x),id=vK.z,px=max(length(dFdx(vU)),length(dFdy(vU))),lift=smoothstep(.55,.9,vL.x),furl=1.-smoothstep(.1,.35,vL.x);
    float n=21.,k=a/6.2832*n,f=abs(fract(k)-.5)*2./n*3.1416*r*2.,fork=abs(fract(k+.5+.0*r)-.5); float main=exp(-pow(f/(.010*(1.25-r)+px*.7),2.))*smoothstep(.03,.10,r)*smoothstep(1.02,.86,r); // 放射的主脉
    float kk=fract(k)-.5,net=abs(abs(kk)-.5*smoothstep(.45,1.1,r)*.62)/n*6.2832*r,side=exp(-pow(net/(.006+px*.7),2.))*smoothstep(.5,.62,r)*smoothstep(1.,.9,r)*(1.-smoothstep(.006,.02,px)); // 近边上分叉
    float fibre=.5+.5*sin(r*150.+sin(a*21.)*3.); fibre*=1.-smoothstep(.004,.016,px);
    float patchy=.5+.25*sin(vU.x*4.3+id*20.)+.25*sin(vU.y*5.1+id*31.); vec3 c=mix(vec3(.018,.135,.050),vec3(.045,.235,.070),patchy); c=mix(c,vec3(.17,.33,.09),smoothstep(.55,1.,r)*.45*fract(id*3.1)); c=mix(c,vec3(.13,.36,.10),furl*.8); c=mix(c,vec3(.42,.56,.26),max(main,side*.6)*.62); c=mix(c,vec3(.50,.62,.32),smoothstep(.075,.055,r)); c*=.95+.10*fibre;
    float rim=smoothstep(.965-px,.995,r); c=mix(c,vec3(.36,.24,.10),rim*.55); if(!top) c=mix(c,mix(vec3(.18,.36,.15),vec3(.34,.20,.20),(1.-lift)*(1.-furl)*.6),.65);
    vec3 X=normalize(cross(N,vec3(0.,0.,1.))+1e-4),Z=cross(X,N); X=cross(N,Z); vec2 e=vec2(cos(a),sin(a)); float slope=main*sign(fract(k)-.5)*.9; if(top) N=normalize(N+(X*-e.y+Z*e.x)*slope*.18*(1.-smoothstep(.01,.05,px)));
    float ao=mix(.72,1.,smoothstep(0.,.35,r)); o=thin(c,N,V,ao,.55+.5*main,.03,.34); float bloomy=(1.-pow(max(dot(N,V),0.),.7))*.5; if(top) o=mix(o,vec3(.42,.58,.56)*(around(N)+KEY*max(dot(N,LAMP),0.)*.4),bloomy*.20*(1.-furl)); // 叶面那一层白蜡
    float toward=max(dot(normalize(vU+1e-4),vS.xy),0.); vec3 kin=vS.w<.5?vec3(.18,.38,1.):vS.w<1.5?vec3(1.,.20,.26):vS.w<2.5?vec3(1.,.72,.22):vec3(.46,.50,.56); o+=kin*vS.z*(.06+.30*toward*toward*smoothstep(.2,1.,r))*breath(wpos)*(top?1.:.5); // 花的光映在叶上（「光明所照」）
    if(top&&furl<.5&&px<.05){ vec4 b=vec4(0.); float dark=1.; for(int i=0;i<6;i++){ float g=fract(id*7.7+float(i)*.618),h=fract(id*13.1+float(i)*.377); vec2 q=vec2(cos(g*6.2832),sin(g*6.2832))*(i==0?.10+.10*h:.18+.62*sqrt(h)); q+=.012*vec2(sin(clock*.7+g*9.),cos(clock*.6+h*9.)); float R=i==0?.085:.020+.034*fract(g*5.3); vec2 p=(vU-q)/R; if(dot(p,p)<2.6){ vec4 d=bead(p,R,X,Z,N,V,c); if(d.a>0.) b=d; else dark*=mix(.62,1.,smoothstep(1.,1.6,length(p-vec2(dot(LAMP,X),dot(LAMP,Z))*-.25))); } }
      vec2 g=vU*24.,i=floor(g); float h=cell(i+floor(id*50.)); if(h>.90){ vec2 q=fract(g)-.5-(vec2(cell(i+3.),cell(i+9.))-.5)*.4,p=q/(.09+.16*fract(h*37.)); vec4 d=bead(p,.01,X,Z,N,V,c); d.a*=smoothstep(.95,.85,r)*(1.-smoothstep(.008,.02,px)); if(d.a>b.a) b=d; } // 边上细细的露
      o=mix(o*dark,b.rgb,b.a); } }
  else o=rest(kind,N,V,vK.x,tone(0.));
  gl_FragColor=vec4(veil(o,wpos),1.);${OUT}}`;
const POD = `Tone tone(float k){ return Tone(vec3(1.),vec3(1.),vec3(1.),vec3(1.)); }
void main(){ FADE
  float kind=floor(vT.x+.5),ripe=vL.x; vec3 V=normalize(cameraPosition-wpos),N=normalize(vN); bool f=gl_FrontFacing;
  #ifdef FLIP
    f=!f;
  #endif
  if(!f) N=-N; vec3 o; float u=vU.x,v=vU.y;
  if(${is('crown')}){ vec3 c=mix(vec3(.44,.50,.16),vec3(.40,.27,.10),ripe*.6); o=thin(c*(.9+.1*cos(v*40.)),N,V,mix(1.,.8,v),.8,.03,.25); }
  else if(${is('cone')}){ vec3 c=mix(vec3(.24,.36,.10),vec3(.46,.44,.15),v); c=mix(c,vec3(.32,.20,.08),ripe*.45); c*=.86+.14*cos(u*81.68)*(1.-smoothstep(.02,.06,fwidth(u))); o=thin(c,N,V,vK.x*mix(.7,1.,v),.8,.03,.3); }
  else if(${is('thread')}) o=thin(mix(vec3(.62,.44,.16),vec3(.42,.26,.10),v),N,V,.8,.4,.03,.1);
  else o=rest(kind,N,V,vK.x,tone(0.));
  gl_FragColor=vec4(veil(o,wpos),1.);${OUT}}`;

// part：四种花的名字、pod、leaf、great；place：AIRS 里的哪一个；air：那个景的算式（夜摩天、化乐天、龙宫要给）；flip：化乐天的倒影（同一个位置翻到地底下画）
export function lotusMaterial(Tn, { part, place = 'traya', air = '', uniforms = {}, fade = null, flip = false, heart = null, tones = TONES[part] }) {
  const great = part === 'great', mine = { ...uniforms, uStem: { value: part === 'leaf' ? .024 : .032 }, uHeart: heart ?? { value: new Tn.Vector3() } };
  mine.peek ??= { value: new Tn.Vector4(0, 0, 0, 0) }; mine.clock ??= { value: 0 }; if (place === 'sumeru') { mine.sunDir ??= { value: SUN }; mine.grainMap ??= { value: null }; } Object.assign(mine, fade?.uniforms);
  const clocked = place === 'sumeru' ? '' : 'uniform float clock;', body = (part === 'leaf' ? LEAF : part === 'pod' ? POD : FLOWER(tones, great, VEIN[part], part === 'utpala')).replace('FADE', `${fade?.frag.body ?? ''}\n  ${flip ? 'if(wpos.y<-.02) discard;' : `{ ${PEEK} }`}`);
  const m = new Tn.ShaderMaterial({ uniforms: mine, side: Tn.DoubleSide, defines: { ...(part !== 'pod' && { OPENS: '' }), ...(flip && { FLIP: '' }), ...(fade && { HERO: '', ...fade.defines }) }, vertexShader: VERT(fade),
    fragmentShader: `#ifdef FLIP\n#define EYE vec3(cameraPosition.x,-cameraPosition.y,cameraPosition.z)\n#else\n#define EYE cameraPosition\n#endif\nvarying vec3 wpos,vN,vAxis; varying vec2 vU; varying vec4 vK; flat varying vec4 vL,vS; flat varying vec2 vT; uniform vec4 peek; uniform vec3 uHeart; ${fade?.frag.head ?? ''}${clocked}` + `${AIRS[place](air)}\n${JEWEL}${TREASURE}${BUMP}${COMMON}${PRESS[place] ? body.replace('veil(o,wpos)', `veil(o*vec3(${PRESS[place].map((v) => v.toFixed(3)).join()}),wpos)`) : body}`.replaceAll('cameraPosition', 'EYE') });
  m.name = `lotus-${part}${flip ? '-under' : ''}`; return m;
}
