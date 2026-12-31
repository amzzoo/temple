// 静山寺 · 忉利天的材质、天空、水和光（#710）。花样（瓦、尖拱窗、莲瓣带、藻井……）在着色器里画，记号由 traya-mould.js 写在顶点上。
// 光的依据见 docs/sutra/light.md：日月只到须弥山半腰，天上没有太阳盘；光从宫殿、树、花自己出来；同一层的宫殿有明有暗。
import * as T from '../vendor/three.module.min.js';
import { FIN_GLSL } from './finish.js';
import { CONTACT } from './ground-shadow.js';
import { CITY, GARDENS, GARDEN_HALF, STAIRS, TREE } from '../shared/trayastrimsa.js';
import { MIST } from './jeweled-stairs.js';
import { HERO_FRAG, HERO_VERT } from './near-far.js';
import { C, DYE, rgb, rnd, seedAt } from './traya-mould.js';

export const BAND = 7; // 细、粗两种在这几米里照同一张网点换
const DOTS = 'fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))';
export const glsl = (hex, k = 1) => { const [r, g, b] = rgb(hex, k); return `vec3(${r.toFixed(4)},${g.toFixed(4)},${b.toFixed(4)})`; };
// 天色：下面是暖的光（日月在云下），上面是琉璃的蓝
export const SKY = `vec3 heaven(vec3 d){ float h=d.y; vec3 c=mix(${glsl(0xe3e2dc)},${glsl(0xfbe6c0)},smoothstep(-.04,.06,h)); c=mix(c,${glsl(0xc3d6e2)},smoothstep(.05,.2,h)); c=mix(c,${glsl(0x6ba0d2)},smoothstep(.13,.5,h)); c=mix(c,${glsl(0x3563ab)},smoothstep(.42,.95,h));
  float s=dot(normalize(d.xz+vec2(1e-4)),vec2(-.53,.85)); return c*(1.+.1*s*(1.-smoothstep(.0,.5,h)))+vec3(.10,.065,.02)*smoothstep(.2,1.,s)*(1.-smoothstep(.0,.35,abs(h))); }`;
export const HAZE = `{ vec3 to=wpos-cameraPosition; float fd=length(to); to/=fd; float fa=(1.-exp(-pow(fd*.0028*mix(1.,.52,smoothstep(12.,80.,cameraPosition.y)),1.55)))*mix(1.,.6,smoothstep(0.,90.,wpos.y))*.94; gl_FragColor.rgb=mix(gl_FragColor.rgb,heaven(vec3(to.x,clamp(to.y*.6+.015,.0,.3),to.z)),fa); }`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
// 镜头和访客之间的东西打成网点
const PEEK = `if(peek.w>.5){ vec3 ab=peek.xyz-cameraPosition, ap=wpos-cameraPosition; float t=dot(ap,ab)/dot(ab,ab); if(t>.0&&t<.9){ float d=length(ap-ab*t); if(d<.9+${DOTS}) discard; } }\n`;
const SWAP = `if(vSwap.x>-900.){ float g=${DOTS}; if(g>=vSwap.x||g<vSwap.y) discard; }\n`;

const ORNAMENT = `
flat varying vec3 vMark; varying vec2 vPat; float ornH=0.;
const vec3 GOLD=${glsl(C.gold)}, SHELL=${glsl(C.shell)}, LAPIS=${glsl(C.deep, 1.3)}, RUBY=${glsl(C.ruby)}, TEAL=${glsl(C.teal)};
float bar(float d,float w,float px){ return 1.-smoothstep(w-px*.7,w+px*.7,abs(d)); }
float rose(vec2 q,float n){ float a=atan(q.y,q.x); return length(q)/(.6+.4*abs(cos(a*n*.5))); }
float ogee(vec2 p,float a,float top){ float y=p.y-(top-a*1.16), x=abs(p.x), d=length(vec2(x,y))-a; return y>0.?min(d,x*.77+(y-a*1.16)*.64):min(d,x-a*.94); } // 圆拱，正顶一瓣莲尖（支提窗）
vec3 lotus(vec3 c,vec2 q,float r,float px,bool gold){ // 一朵宝相花
  float o=rose(q,12.)/r, i=rose(q*mat2(.924,.383,-.383,.924),8.)/(r*.62), w=px/r; vec3 a=gold?SHELL:GOLD, b=gold?RUBY:SHELL;
  float O=1.-smoothstep(1.-w,1.+w,o), I=1.-smoothstep(1.-w,1.+w,i), Z=1.-smoothstep(.2,.24+w,length(q)/r); ornH+=.05*r*(O*(1.-o*.6)+I*(1.-i)); 
  c=mix(c,a*(.5+.55*o),O); c=mix(c,b*(.55+.5*i),I); return mix(c,gold?GOLD*1.1:mix(RUBY,GOLD,.25),Z); }
vec3 glowing(vec2 p,float a,float px){ // 窗里的光，前面一层金的窗棂
  float s=a*.42; vec2 q=fract(p/s)-.5, r=fract(vec2(p.x+p.y,p.x-p.y)/(s*1.414))-.5; float vis=1.-smoothstep(.12*s,.5*s,px), g=max(max(bar(q.x*s,.055*s,px),bar(q.y*s,.055*s,px)),max(bar(r.x*s,.03*s,px),bar(r.y*s,.03*s,px)))*vis;
  vec3 l=mix(vec3(1.75,1.12,.5),vec3(1.5,1.18,.8),smoothstep(-1.5*a,2.*a,p.y)); ornH+=.04*g; return mix(l*mix(.8,1.,vis),GOLD*.62,g); }
vec3 ornament(vec3 c){
  float k=mod(vMark.x+.25,${DYE}.)-.25; if(k<.5) return c; vec2 p=vPat, b=vMark.yz; float px=max(length(dFdx(p)),length(dFdy(p)))+1e-4; bool gold=c.r>c.g*1.35&&c.g>c.b*2.2&&c.g>c.r*.45;
  if(k<1.5){ float x=fract(p.x/.96)-.5, r=cos(x*3.1416), vis=1.-smoothstep(.16,.55,px), row=fract(p.y/1.3); c*=mix(.83,.42+.72*r,vis)*(1.-.3*vis*smoothstep(.84,1.,row)); ornH=.17*r*vis+.03*row*vis;
    float e=length(vec2(x*.96,p.y-.42)); c=mix(c,GOLD*(.7+.6*step(.17,e)),(1.-smoothstep(.34,.36+px,e))*step(p.y,.95)); c=mix(c,GOLD*.95,smoothstep(b.x*.9,b.x*.93,p.y)); }
  else if(k<2.5){ float s=b.x; vec2 q=fract(p/s)-.5; float vis=1.-smoothstep(.04*s,.15*s,px), l=bar((abs(q.x)+abs(q.y)-.5)*s,max(.055*s,px*.8),px*1.5)*vis, f=(1.-smoothstep(.95,1.05+px/s*4.,rose(q,8.)/.27))*vis, z=(1.-smoothstep(.07,.09,length(q)))*vis;
    vec2 q2=fract(p/s+.5)-.5; float n=(1.-smoothstep(.09,.11,length(q2)))*vis; ornH=.035*s*(l+f*.9+n)*(1.-smoothstep(.015*s,.05*s,px));
    if(gold){ vec3 o=c; c*=mix(1.,.6,vis); c=mix(c,o*1.12,max(l,f*.85)); c=mix(c,RUBY,z); c=mix(c,LAPIS,n); } else { c=mix(c,GOLD,max(l*.9,f*.75)); c=mix(c,RUBY,z); c=mix(c,SHELL,n); } }
  else if(k<4.5){ float a=b.x*.93, d=max(ogee(p,a,b.y*.97),-p.y-b.y*.97), vis=1.-smoothstep(.06*a,.3*a,px); vec3 w=c, i=k<3.5?lotus(c*(.5+.6*smoothstep(b.y,-b.y,p.y)),p-vec2(0.,b.y*.05),a*.6,px,gold):glowing(p,a,px);
    if(k<3.5){ i=mix(i,GOLD,bar(d+.27*a,.018*a,px)*vis); float st=abs(p.x)-.05*a*(1.+.6*sin(p.y*6./a)); i=mix(i,GOLD*.9,(1.-smoothstep(0.,px*1.5,st))*step(p.y,-b.y*.22-a*.1)*vis); }
    vec3 sp=GOLD*.62; vec2 q=fract(p/(a*.36))-.5; sp=mix(sp,GOLD*1.15,(1.-smoothstep(.3,.36,rose(q,4.)))*vis); c=d>0.?sp:d>-.05*a?SHELL:d>-.19*a?GOLD*(.8+.35*sin((d/a+.19)*22.)):i*mix(.55,1.,smoothstep(-.19*a,-.34*a,d)); ornH+=d>-.19*a&&d<0.?.05*a:0.; }
  else if(k<5.5){ float w=b.x, x=(fract(p.x/(2.*w))-.5)*2., x2=(fract(p.x/(2.*w)+.5)-.5)*2., y=clamp(p.y/b.y*.5+.5,0.,1.), vis=1.-smoothstep(.3*w,1.1*w,px), e=sqrt(max(0.,1.-pow(y,2.6)))*.95, in1=1.-smoothstep(-px/w,px/w,abs(x)-e), in2=(1.-smoothstep(-px/w,px/w,abs(x2)-e))*(1.-in1);
    vec3 r=gold?SHELL:GOLD; vec3 t=c*.38; t=mix(t,c*(.45+.35*y),in2); t=mix(t,c*(.72+.6*(1.-x*x)*(.4+.6*y)),in1); t=mix(t,r,in1*smoothstep(e-.24,e-.1,abs(x))); t=mix(t,r,in1*(1.-smoothstep(.1,.16,length(vec2(x*.8,y-.42)*vec2(1.,b.y/w))))); c=mix(c*.8,t,vis); ornH=.09*w*vis*(in1*(1.-x*x)+in2*.4); }
  else if(k<6.5){ float s=b.x; vec2 q=fract(p/s)-.5; float vis=1.-smoothstep(.1*s,.4*s,px), e=max(abs(q.x),abs(q.y)), fr=smoothstep(.4,.42+px/s,e); c=lotus(c*(.7+.5*(1.-2.*e)),q*s,s*.33,px,false); c=mix(c,GOLD*(.8+.4*step(.45,e)),fr); c=mix(c,vec3(1.7,1.35,.85),(1.-smoothstep(.05,.07,length(q)))*vis); ornH=.06*s*fr*vis; }
  else if(k<8.5){ float h=b.y, y=p.y/h, s=h*1.25, x=(fract(p.x/s+.5)-.5)*s/h, w=.075; vec2 q=vec2(x,y+.25); float r=length(q), v=px/h*.6;
    float solid=max(max(step(y,-.84),step(abs(y-.42),.07)),max(step(abs(abs(x)-s/h*.5),.045)*step(.42,y),max(1.-smoothstep(w-v,w+v,abs(r-.46)),1.-smoothstep(w*.8-v,w*.8+v,abs(abs(q.x)-abs(q.y))/1.414)*step(r,.62)))); solid=max(solid,1.-smoothstep(.15,.17+v,r)); solid=max(solid,step(.86,y));
    if(mix(solid,.62,smoothstep(.12,.4,px/h))<.5+.35*smoothstep(.12,.4,px/h)*(${DOTS}-.3)) discard; c=mix(c,GOLD,max(step(y,-.84),max(step(abs(y-.42),.07),step(r,.17)))); }
  else if(k<11.5){ float a=min(b.x,b.y); c*=.5+.6*smoothstep(b.y,-b.y,p.y); float vis=1.-smoothstep(.05*a,.3*a,px); vec2 s=vec2(abs(p.x),p.y); // 中间一朵宝相花，上下缠枝
    float v=abs(s.x-a*.34*sin((s.y)/a*3.1)*step(a*.62,abs(s.y)))-.035*a; c=mix(c,GOLD,(1.-smoothstep(0.,px*1.4,v))*vis*step(a*.6,abs(s.y))); for(float i=-1.;i<2.;i+=2.) c=mix(c,SHELL,(1.-smoothstep(.95,1.05,rose(vec2(p.x,p.y-i*a*1.25),6.)/(a*.24)))*vis); c=lotus(c,p,a*.66,px,gold);
    float e=min(b.x-abs(p.x),b.y+p.y); c=mix(c,GOLD,bar(e-.12*a,.02*a,px)*vis); }
  else if(k<12.5) c=glowing(p,min(b.x,b.y),px);
  else if(k<13.5){ float n=max(1.,floor(b.x/(b.y*.62)+.5)), w=b.x*2./n, x=mod(p.x+b.x,w)-w*.5, a=w*.33, d=ogee(vec2(x,p.y),a,b.y*.72); vec2 q=vec2(x,p.y); vec3 g=glowing(vec2(x,p.y),a,px);
    vec3 f=c; float pil=smoothstep(w*.42-px,w*.42+px,abs(x)); f=mix(f,GOLD,pil); f=mix(f,GOLD*.8,step(b.y*.8,p.y)); f=mix(f,SHELL,bar(p.y-b.y*.84,b.y*.03,px)); c=d>.0?(d<a*.2?GOLD*1.05:f):g*mix(.5,1.,smoothstep(0.,-.25*a,d)); if(p.y<-b.y*.84) c=GOLD*.7; ornH=.06*a*(step(0.,d)*step(d,a*.2)+pil); }
  else if(k>16.5){ float r=length(p), v=1.-smoothstep(.012,.05,px), rib=bar(abs(fract(atan(p.y,p.x)*3.3423)-.5)*.2992*r,.013*(1.3-r),px)*v*smoothstep(.04,.14,r); // 荷叶：二十一条放射的脉，边上一圈褐；p 以叶的半径为 1
    c*=.72+.4*r; c=mix(c,c*1.7+vec3(.05,.08,.02),rib*.8); c=mix(c,vec3(.55,.70,.36),1.-smoothstep(.05,.07+px,r)); c=mix(c,vec3(.30,.24,.09),smoothstep(.93,1.,r)*.5); ornH=.03*rib; }
  else if(k>15.5){ float x=p.x, y=p.y, w=.98*pow(max(0.,1.-y*y),.62)*(1.-.3*y)*.86, v=1.-smoothstep(.05,.22,px); if(abs(x)>w) discard; // 叶：下圆上尖，中脉、侧脉，两半一明一暗
    float rib=bar(x,.045*(1.-.6*y),px)*v, side=bar(fract((y*.9-abs(x)*.55)*3.2)-.5,.07,px*3.2)*v; c*=mix(1.,.8+.32*step(0.,x)+.18*abs(x),v); c=mix(c,c*1.55+.04,max(rib,side*.5)); c*=mix(1.,.72,smoothstep(w-.12,w,abs(x))*v); }
  else if(k<14.5){ float s=max(b.x*2.6,.02), x=(fract(p.x/s)-.5)*s, vis=1.-smoothstep(.2*s,.6*s,px); if(b.y>.5){ c=mix(c*.55,c*1.25,smoothstep(-.1,.1,cos(x/s*6.2832))*vis+(1.-vis)*.5); c=mix(c,GOLD,(1.-smoothstep(.1*s,.14*s,abs(length(vec2(x,p.y))-.0)))*vis); }
    else { float r=length(vec2(x,p.y))/b.x, id=mod(floor(p.x/s),4.), big=step(mod(id,2.),.5), R=mix(.2,.46,big), e=px/b.x; vec3 gem=(big<.5?SHELL:id<.5?RUBY*.85:LAPIS)*(.7+.6*smoothstep(R,0.,length(vec2(x,p.y-.16*b.x))/b.x)); // 大的红宝、青宝，中间夹小珍珠，嵌在金座里
      c=mix(c,GOLD*.55,(1.-smoothstep(R+.13,R+.15+e*1.5,r))*vis); c=mix(c,GOLD*1.1,(1.-smoothstep(R+.07,R+.09+e*1.5,r))*vis); c=mix(c,gem,(1.-smoothstep(R,R+e*1.5,r))*vis); ornH=.3*max(0.,R-r)*b.x*vis; } }
  else { float a=min(b.x,b.y), vis=1.-smoothstep(.04*a,.3*a,px); vec2 e=b-abs(p); float m=min(e.x,e.y); vec2 q=fract((p+b)/(a*.5))-.5; vec3 i=mix(c*.62,GOLD,(1.-smoothstep(.2,.26,length(q)))*vis); ornH=.05*a*(1.-smoothstep(.0,.3,length(q)))*vis; // 门扇：钉一排排金的门钉
    i=lotus(i,vec2(p.x,p.y-b.y*.1),a*.62,px,false); c=m<.1*a?GOLD:m<.16*a?LAPIS:i; }
  ornH*=1.-smoothstep(.006,.04,px); return c; // 远了就不雕：一格里装不下的凹凸只会闪
}
`;
const PLACE = `#include <begin_vertex>
wpos=(modelMatrix*(
#ifdef USE_INSTANCING
  instanceMatrix*
#endif
  vec4(transformed,1.))).xyz;`;
const SWAP_VERTEX = `
vSwap=vec2(-999.);
#ifdef USE_INSTANCING
  if(swap.y>0.){ float sd=distance(instanceMatrix[3].xyz,cameraPosition); vSwap=vec2(swap.x<=0.?2.:(sd-swap.x)/${BAND.toFixed(1)},(sd-swap.y)/${BAND.toFixed(1)}); }
#endif\n`; // swap：从多远开始画、画到多远；x 是进来多少（网点小于它才画），y 是出去多少

export function materials({ fin, tex, peek, clock, area, haze = HAZE, heroes: shared = null }) { // heroes：走近时有高精度的可以换（hero.js）；haze：别处借用（须弥山顶的宫城）时换成那里的空气
  const near = { near: { value: tex.near }, nearArea: { value: area }, grain: { value: tex.noise } };
  const wrap = (m, key, vary, change, heroes = shared) => { // 每一种都要：位置、换细粗、雾
    const swapped = heroes && ['stone', 'leaf'].includes(key), whole = key === 'ground'; // 地面从来不挖洞：一句 discard 都不留
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { peek, clock }, near);
      s.vertexShader = 'attribute vec2 swap; varying vec2 vSwap; varying vec3 wpos; uniform float clock; uniform vec4 peek;\n' + vary[0] + s.vertexShader.replace('#include <begin_vertex>', (vary[1] ? '#include <begin_vertex>\n' + vary[1] + PLACE.replace('#include <begin_vertex>', '') : PLACE) + (m.userData.plain ? '\nvSwap=vec2(-999.);' : SWAP_VERTEX));
      s.fragmentShader = SKY + 'varying vec2 vSwap; varying vec3 wpos; uniform float clock; uniform vec4 peek, nearArea; uniform sampler2D grain, near;\n' + s.fragmentShader
        .replace('#include <clipping_planes_fragment>', whole ? '' : SWAP + PEEK).replace('#include <fog_fragment>', '').replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + haze);
      if (swapped) { Object.assign(s.uniforms, heroes); s.vertexShader = HERO_VERT.head + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + HERO_VERT.body); s.fragmentShader = HERO_FRAG.head + s.fragmentShader.replace(SWAP, SWAP + HERO_FRAG.body); }
      change?.(s);
    };
    m.customProgramCacheKey = () => 'traya-' + key + (swapped ? '-hero' : ''); m.userData.fades = !!swapped; return m;
  };
  const jewel = (key, sway, sheer, own) => { // sheer：自己亮多少（红绿蓝）、当成金属的几成
    const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide });
    wrap(m, key, ['attribute vec2 pat; attribute vec3 mark; flat varying vec3 vMark; varying vec2 vPat;\n', sway], (s) => {
      s.vertexShader = s.vertexShader.replace('#include <color_vertex>', `vColor=vec4(color.rgb,1.); vMark=mark; vPat=pat;
#ifdef USE_INSTANCING_COLOR
  if(mark.x>${DYE - .5}) vColor.rgb*=instanceColor.rgb;
#endif`);
      s.fragmentShader = CONTACT + ORNAMENT + s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.rgb=ornament(diffuseColor.rgb); if(wpos.y<.7&&wpos.y>-.01) diffuseColor.rgb*=grounded(near,nearArea,wpos.xz,1.-smoothstep(.06,.7,wpos.y));`)
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${sway ? 'normal=normalize(vNormal);' : 'normal=finCarve(normal,-vViewPosition,ornH);'}`);
    }, own);
    fin.dress(m, sway ? { bump: 0, glow: .22, tag: key } : { tag: 'traya', warm: true });
    if (sway) { // 金叶、银叶、花瓣都薄，光透得过来：自己亮一点，和走近时换上的（#783）一样亮，只加明暗、不改颜色。bloom 是昼度树的花云：是花，不当成金（不然黄的发橄榄绿），自己带光（「花色遍照」）
      const was = m.onBeforeCompile, uSheer = { value: new T.Vector4(...sheer) }; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.uniforms.uSheer = uSheer; // 叶和花云同一个着色器，差别在 uniform 里，不多编一次
        s.fragmentShader = 'uniform vec4 uSheer;\n' + s.fragmentShader.replace('float metalnessFactor=', 'float metalnessFactor=uSheer.w*').replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*uSheer.rgb;\n#include <opaque_fragment>'); };
    }
    return m;
  };
  const ground = wrap(new T.MeshStandardMaterial(), 'ground', ['', ''], (s) => {
    Object.assign(s.uniforms, { plan: { value: tex.plan }, finTex: { value: fin.texture } });
    s.fragmentShader = FIN_GLSL + CONTACT + 'uniform sampler2D plan; float gilt=0., soft=0., n3=0., cut=0., veins=0.;\nfloat line(float d,float w){float f=fwidth(d)+.001;return 1.-smoothstep(w-f,w+f,abs(d));}\nfloat rose(vec2 q,float n){ float a=atan(q.y,q.x); return length(q)/(.6+.4*abs(cos(a*n*.5))); }\n' + s.fragmentShader
      .replace('#include <color_fragment>', `
        vec2 p=wpos.xz, a=abs(p); vec4 pl=texture2D(plan,p/${(2 * PLAN).toFixed(1)}+.5); float road=(pl.r-.5)*16., px=length(fwidth(p));
        float n1=texture2D(grain,p*.013).r, n2=texture2D(grain,p*.09+.4).r, near2=1.-smoothstep(.02,.14,px), near8=1.-smoothstep(.1,.6,px); n3=texture2D(grain,p*.9).r;
        vec4 fa=texture2D(finTex,p*.041), fb=texture2D(finTex,p*.61+.3); veins=clamp(fa.g*.7+fb.g*.6*near2,0.,1.); finBend=vec3(fb.b-.5,0.,fb.a-.5)*2.;
        // 城外：柔软的青玉地，深浅成片；草花近处看得到，远了自己淡掉
        vec3 c=mix(${glsl(0x4d8f7e)},${glsl(0x9cc8a6)},smoothstep(.3,.72,n1*.75+n2*.3)); c*=(.66+.5*fa.r)*(.88+.26*n3); c=mix(c,c*vec3(1.45,1.35,1.2)+.02,veins*.35); soft=1.;
        vec2 fc=p*2.3, fi=floor(fc); float fh=fract(sin(dot(fi,vec2(41.3,289.1)))*4375.5), fd=rose(fract(fc)-.5-.22*vec2(sin(fh*40.),cos(fh*70.)),5.), fk=step(.6+.3*n1,fh)*(1.-smoothstep(.13,.17,fd))*near2; vec3 petal=.72+.28*cos(vec3(0.,1.2,2.4)+fh*60.);
        c=mix(c,petal,fk); c=mix(c,mix(c,vec3(.95,.86,.78),.5),smoothstep(.62,.8,n2)*(1.-near2)*.5);
        float hi=max(a.x,a.y), lo=min(a.x,a.y);
        if(hi<${CITY.half.toFixed(1)}){ // 城里：金地，嵌着各色的宝（「其地平坦亦真金所成，俱用百一雜寶嚴飾」，俱舍十一）
          vec2 g=p/6., id=floor(g), q=fract(g)-.5; float h=fract(sin(dot(id,vec2(12.9,78.2)))*43.7), dia=abs(q.x)+abs(q.y), e=max(abs(q.x),abs(q.y));
          c=mix(${glsl(0xd9ae62)},${glsl(0xf0d9a4)},.25+.6*fa.r)*(.86+.16*n2); gilt=.55;
          vec3 gem=h<.2?${glsl(0x2e62a8)}:h<.4?${glsl(0x2f8f8c)}:h<.55?${glsl(0xb8493f)}:h<.75?${glsl(0xcfe2ea)}:${glsl(0xf4ebe0)}; float in1=1.-smoothstep(.36-px*.1,.36+px*.1,dia);
          c=mix(c,gem*(.75+.45*fa.r),in1*near8); gilt=mix(gilt,0.,in1*near8); float r=rose(q*6.,8.); float bl=(1.-smoothstep(1.05,1.05+px*2.,r))*near8; c=mix(c,h<.55?${glsl(C.shell)}:${glsl(C.gold)},bl); gilt=mix(gilt,h<.55?0.:.8,bl); c=mix(c,h<.55?${glsl(C.gold)}:${glsl(C.ruby)},(1.-smoothstep(.34,.34+px,length(q*6.)))*near8);
          float seam=line((.5-e)*6.,.05); c=mix(c,${glsl(0x7a5524)},seam*.8*near8); float bd=line((.41-dia)*6.,.07)*near8; c=mix(c,${glsl(C.shell)},bd); soft=.1; cut=(-.02*(1.-smoothstep(.0,.09,(.5-e)*6.))+.012*bl)*near8; }
        float plot=max(abs(hi-${GARDENS.east.x.toFixed(1)}),lo)-${GARDEN_HALF.toFixed(1)};
        if(plot<1.){ vec3 k; float swirl=n1*9.+n2*2.+dot(p,vec2(.03,.05)); // 四园各有自己的地色
          if(a.x>a.y) k=p.x>0.?mix(${glsl(0xc98a5c)},${glsl(0xecd199)},smoothstep(.25,.7,n1)):mix(${glsl(0x6d97c6)},${glsl(0xa9d6cf)},smoothstep(.3,.62,n1));
          else k=p.y>0.?mix(${glsl(0xd9e6d2)},.5+.3*cos(vec3(0.,2.1,4.2)+floor(swirl*1.4)*1.7),.3+.25*smoothstep(.3,.7,n2)):mix(${glsl(0xecb2bd)},${glsl(0xf7ede4)},smoothstep(.3,.65,n1));
          vec2 q=fract(p/7.)-.5; float r=rose(q*7.,8.)/2.3, m=1.-smoothstep(1.,1.+px,r); k*=.7+.42*fa.r+.1*n3; k=mix(k,k*1.35+.05,m*near8*.8); k=mix(k,${glsl(C.gold)},line(r-1.,.03)*near8*.8); k=mix(k,petal,fk);
          float on=1.-smoothstep(-.8,.0,plot); c=mix(c,k,on*.92); soft=mix(soft,.6,on); float e=max(line(plot+.3,.3),line(plot+1.8,.09)); c=mix(c,mix(${glsl(C.gold)},${glsl(C.lapis)},line(plot+.3,.13)),e); gilt=max(gilt*(1.-on),e*.8); }
        // 昼度树的花光照在周围的地上：「花色遍照」（立世三）
        float tr=length(p-vec2(${TREE.x.toFixed(1)},${TREE.z.toFixed(1)})); c=mix(c,vec3(1.,.55,.42)*(.7+.4*n2),.62*(1.-smoothstep(8.,34.,tr))*(.55+.45*smoothstep(.3,.6,n2))); c=mix(c,${glsl(C.gold)},line(tr-30.,.25)*.9+line(tr-14.,.15)*.8);
        // 阶道：象牙白，两边金、青两道线，中间一格一朵莲
        float on=1.-smoothstep(-.05,.05,road); vec2 cell=(fract(p/2.4)-.5)*2.4; float pet=rose(cell,8.)-.62;
        vec3 r=mix(${glsl(0xf3e6c8)},${glsl(0xdcc292)},n2*.6+fa.r*.45); r=mix(r,r*vec3(.8,.72,.6),veins*.4); r=mix(r,${glsl(0x86b9c0)},max(line(pet,.03),line(length(cell)-.2,.03))*.85*step(road,-1.)*near8); r=mix(r,${glsl(0x2f6aa8)},line(road+.85,.09));
        cut=mix(cut,(.012*smoothstep(.0,.05,-pet))*near2,on); c=mix(c,r,on); float rim=line(road+.32,.3); c=mix(c,${glsl(C.gold)},rim); gilt=max(gilt*(1.-on),rim); soft*=1.-on; cut=mix(cut,.04*(1.-smoothstep(.18,.32,abs(road+.32))),smoothstep(-.7,-.6,road)*near8);
        vec4 me=peek.w>.5?finBody(wpos,peek.xyz):vec4(0.); c=mix(c,me.rgb,me.a*.3*(1.-soft));
        diffuseColor.rgb=c*(1.-.55*pl.g)*grounded(near,nearArea,p,1.)*.8;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.2,.85,soft)+.12*n3+.1*veins,.24+.12*n3,gilt);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gilt*.8;')
      .replace('#include <normal_fragment_maps>', 'normal=finCarve(normalize(normal-(viewMatrix*vec4(finBend,0.)).xyz*mix(.04,.25,soft)*near2),-vViewPosition,cut);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*(.05+gilt*.2);');
  });
  const water = wrap(new T.MeshStandardMaterial({ color: 0x1d7f92, roughness: .07 }), 'water', ['', ''], (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_maps>', `vec2 e=wpos.xz*.09; float t=clock*.012; float a=texture2D(grain,e+t).r-texture2D(grain,e+vec2(.02,0.)+t).r, b=texture2D(grain,e*1.7-t).r-texture2D(grain,e*1.7+vec2(0.,.02)-t).r;
        normal=normalize(normal+(viewMatrix*vec4(a,0.,b,0.)).xyz*.8);`)
      .replace('#include <emissivemap_fragment>', `vec3 vw=normalize(cameraPosition-wpos); float fr=pow(1.-clamp(dot(vw,vec3(0.,1.,0.)),0.,1.),3.); // 金的宫殿映在水里：一条条竖的光
        float gl=texture2D(grain,vec2(dot(wpos.xz,normalize(vec2(vw.z,-vw.x)+1e-4))*.05,clock*.004)).r; totalEmissiveRadiance+=vec3(.0,.06,.075)+vec3(.55,.36,.12)*smoothstep(.45,.75,gl)*fr*.5+heaven(vec3(vw.x,.2,vw.z))*fr*.25;`);
  });
  const flower = wrap(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .7, emissive: 0xffffff, emissiveIntensity: .12 }), 'flower', ['', ''], (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=diffuseColor.rgb;'); });
  const net = new T.MeshStandardMaterial({ map: tex.net, alphaTest: .35, side: T.DoubleSide, roughness: .35, metalness: .3, emissive: 0x6b4c18, emissiveIntensity: .6 }); net.userData.plain = true; wrap(net, 'net', ['', '']);
  ground.userData.plain = water.userData.plain = true;
  const sway = 'float sw=clock*.7+position.x*3.+position.z*2.; transformed+=vec3(sin(sw),.4*sin(sw*1.7),cos(sw*.8))*.012*step(.4,position.y);\n';
  return { ground, water, flower, net, stoneOf: (own) => jewel('stone', '', null, own), /* 同一个石头、同一个着色器，但走近时照另一份 uniforms 换（池里的莲花） */ stone: jewel('stone', ''), leaf: jewel('leaf', sway, [.36, .36, .36, 1]), get bloom() { return this.petals ??= jewel('leaf', sway, [.56, .46, .44, 0]); } }; // bloom：只有忉利天用，要到才做
}
export const PLAN = 224; // 地面图从正中往四边各盖多少米

// ---------- 贴图：都在程序里算，不下载 ----------
export const texture = (px, w, h, format, repeat, mips) => {
  const t = new T.DataTexture(px, w, h, format); t.magFilter = T.LinearFilter; t.minFilter = mips ? T.LinearMipmapLinearFilter : T.LinearFilter; t.generateMipmaps = !!mips; t.unpackAlignment = 1;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; return t;
};
export function noiseTexture(n = 256) {
  seedAt(91); const v = new Float32Array(n * n), px = new Uint8Array(n * n), s = (t) => t * t * (3 - 2 * t);
  for (let cell = 64, amp = .5; cell >= 2; cell /= 2, amp *= .56) {
    const m = n / cell, grid = Float32Array.from({ length: m * m }, rnd), q = (i, j) => grid[(i % m) + (j % m) * m];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const a = Math.floor(x / cell), b = Math.floor(y / cell), fx = s(x / cell - a), fy = s(y / cell - b);
      v[x + y * n] += amp * ((q(a, b) * (1 - fx) + q(a + 1, b) * fx) * (1 - fy) + (q(a, b + 1) * (1 - fx) + q(a + 1, b + 1) * fx) * fy);
    }
  }
  for (let i = 0; i < px.length; i++) px[i] = Math.min(255, v[i] * 225);
  return texture(px, n, n, T.RedFormat, true, true);
}
export function softDot(n = 64) {
  const px = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { const r = Math.hypot(i % n + .5 - n / 2, Math.floor(i / n) + .5 - n / 2) / (n / 2); px.fill(255, i * 4, i * 4 + 3); px[i * 4 + 3] = 255 * Math.max(0, 1 - r) ** 2.2; }
  return texture(px, n, n, T.RGBAFormat);
}
export function netTexture(n = 64) { // 罗网：菱格，交点有珠
  const px = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, a = Math.abs(((u + v) % 1) - .5), b = Math.abs(((u - v + 1) % 1) - .5), line = Math.max(1 - a / .07, 1 - b / .07), bead = Math.max(1 - Math.hypot(a, b) / .17, 0), k = (x + y * n) * 4;
    px.set(bead > .1 ? [200, 236, 245] : [240, 196, 96], k); px[k + 3] = 255 * Math.min(1, Math.max(line * 1.6, bead * 4, 0));
  }
  const t = texture(px, n, n, T.RGBAFormat, true, true); t.colorSpace = T.SRGBColorSpace; return t;
}

// ---------- 天空、云海、云团 ----------
export function heavens(tex, clock, cloudY) {
  const sun = { value: new T.Vector3(1, 0, 0) }, grain = { value: tex.noise };
  const dome = new T.Mesh(new T.SphereGeometry(300, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { grain, clock },
    vertexShader: 'varying vec3 ray; void main(){ ray=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position.z=0.; }',
    fragmentShader: `varying vec3 ray; uniform sampler2D grain; uniform float clock; ${SKY}
      void main(){ vec3 d=normalize(ray), c=heaven(d);
        if(d.y>.0){ vec2 q=d.xz/(d.y+.2); float f=texture2D(grain,q*vec2(.07,.17)+clock*.0006).r*.6+texture2D(grain,q*vec2(.19,.42)-clock*.0009).r*.28+texture2D(grain,q*vec2(.6,1.1)).r*.12, e=texture2D(grain,(q+vec2(-.12,.2))*vec2(.07,.17)+clock*.0006).r;
          float a=smoothstep(.44,.74,f)*smoothstep(.02,.16,d.y); c=mix(c,mix(${glsl(0xe9eef6)},${glsl(0xfff1d8)},clamp(.5+(f-e)*3.,0.,1.)),a*.72); }
        float w=atan(d.z,d.x); // 从地下日月来的光，一道道往上
        c+=vec3(.16,.11,.05)*pow(max(0.,sin(w*7.+sin(w*3.)*2.)),6.)*smoothstep(.0,.05,d.y)*(1.-smoothstep(.08,.42,d.y));
        gl_FragColor=vec4(c,1.);${OUT}`,
  }));
  dome.name = 'sky'; dome.renderOrder = -10; dome.frustumCulled = false;
  const sea = new T.Mesh(new T.RingGeometry(1, 1500, 64, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: { grain, clock, sun },
    vertexShader: 'varying vec3 p; void main(){ vec4 w=modelMatrix*vec4(position,1.); p=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 p; uniform sampler2D grain; uniform float clock; uniform vec3 sun; ${SKY}
      float puff(vec2 q){ return texture2D(grain,q*.0021+clock*.0003).r*.62+texture2D(grain,q*.0072-clock*.0005).r*.26+texture2D(grain,q*.026).r*.12; }
      void main(){ float h=puff(p.xz), k=puff(p.xz+vec2(7.,5.)); float lit=clamp(.5+(h-k)*7.,0.,1.), deep=1.-smoothstep(.3,.62,h);
        vec3 c=mix(${glsl(0x8fafd2)},${glsl(0xfff4e2)},lit*.7+.3*smoothstep(.35,.7,h));
        float s=exp(-distance(p.xz,sun.xz*420.)/170.), m=exp(-distance(p.xz,-sun.xz*420.)/130.);
        c+=(${glsl(0xffb347)}*(.35+1.5*deep)*s)+(${glsl(0x9fb8ff)}*(.1+.8*deep)*m);
        vec3 v=normalize(p-cameraPosition); float far=1.-exp(-pow(length(p-cameraPosition)*.0016,2.)); c=mix(c,heaven(vec3(v.x,0.,v.z)),far);
        vec2 g=(p.xz-vec2(${(STAIRS.x1 + 9).toFixed(1)},${STAIRS.lanes[1].z.toFixed(1)}))/vec2(12.,19.); c=mix(c,vec3(${MIST.join()}),exp(-dot(g,g)*dot(g,g))); // 宝阶没进去的地方：和阶道化成同一种光
        gl_FragColor=vec4(c,1.);${OUT}`,
  }));
  sea.name = 'cloud-sea'; sea.position.y = cloudY; sea.renderOrder = -9.8; Object.assign(sea.material, { depthTest: false, depthWrite: false }); // 在天边以后、远景以前：远景的城站在云上，不会被它盖住
  const W = 74, H = 40, cx = STAIRS.x1 + 6, cz = STAIRS.lanes[1].z, dip = new T.Mesh(new T.PlaneGeometry(2 * W, 2 * H).rotateX(-Math.PI / 2).translate(cx, 0, cz), sea.material.clone()); // 宝阶没进云里的那一片
  dip.material.uniforms = sea.material.uniforms; dip.material.fragmentShader = sea.material.fragmentShader.replace('gl_FragColor=vec4(c,1.);', `vec2 rim=abs(p.xz-vec2(${cx.toFixed(1)},${cz.toFixed(1)}))/vec2(${W}.,${H}.); gl_FragColor=vec4(c,1.-smoothstep(.72,1.,max(rim.x,rim.y)));`);
  Object.assign(dip.material, { transparent: true, depthTest: true, depthWrite: false }); dip.name = 'cloud-dip'; dip.position.y = cloudY; dip.renderOrder = 3;
  return { dome, sea, dip, sun };
}
// 云团：永远面向镜头的软片。[x, y, z, 多大]
export function billows(list, tex, cloudY) {
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); g.instanceCount = list.length;
  const m = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { grain: { value: tex.noise } },
    vertexShader: 'attribute vec4 at; varying vec2 u; varying vec3 w; varying float id, up; void main(){ u=position.xy; id=at.x*.13+at.z*.07; vec4 v=viewMatrix*vec4(at.xyz,1.); v.xy+=position.xy*at.w*vec2(1.,.46); w=at.xyz; up=(cameraPosition+(vec4(v.xyz,0.)*viewMatrix).xyz).y; gl_Position=projectionMatrix*v; }',
    fragmentShader: `uniform sampler2D grain; varying vec2 u; varying vec3 w; varying float id, up; ${SKY}
      void main(){ float n=texture2D(grain,u*.17+id).r*.7+texture2D(grain,u*.45-id).r*.3; float a=1.-smoothstep(.3,1.,length(u)+(.5-n)*.9); if(a<.01) discard;
        vec3 c=mix(${glsl(0x9fbbda)},${glsl(0xfff6e6)},smoothstep(-.7,.5,u.y+n*.8-.4)), v=normalize(w-cameraPosition); float d=distance(w,cameraPosition); c=mix(c,heaven(vec3(v.x,.02,v.z)),1.-exp(-pow(d*.0021,1.65)));
        gl_FragColor=vec4(c,a*.88*smoothstep(6.,26.,d)*smoothstep(${(cloudY + .2).toFixed(1)},${(cloudY + 5).toFixed(1)},up));${OUT}`,
  }));
  m.name = 'billows'; m.frustumCulled = false; m.renderOrder = 5; return m;
}
// 流下去的水、门里透出来的光：竖着的软片。kind：0 水、1 光
export function veils(list, tex, clock) { // list：[四个角, kind]
  const P = [], U = [], ix = []; for (const [q, kind] of list) { const o = P.length / 3; q.forEach((v, i) => { P.push(...v); U.push([0, 1, 1, 0][i] * (kind ? 1 : Math.hypot(q[1][0] - q[0][0], q[1][2] - q[0][2])), [0, 0, 1, 1][i], kind); }); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('st', new T.Float32BufferAttribute(U, 3)); g.setIndex(ix);
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { grain: { value: tex.noise }, clock },
    vertexShader: 'attribute vec3 st; varying vec3 s, w; void main(){ s=st; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D grain; uniform float clock; varying vec3 s, w; ${SKY}
      void main(){ vec4 c; if(s.z<.5){ float f=texture2D(grain,vec2(s.x*.06,s.y*.35+clock*.09)).r*.65+texture2D(grain,vec2(s.x*.21,s.y*1.1+clock*.2)).r*.35; c=vec4(mix(${glsl(0x5fb4c8)},vec3(1.),smoothstep(.35,.7,f)),(.55+.45*f)*smoothstep(.0,.35,s.y)); }
        else { float b=texture2D(grain,vec2(s.x*.35,.2+clock*.002)).r; c=vec4(1.,.9,.66,.26*smoothstep(.0,.25,s.x)*smoothstep(1.,.75,s.x)*smoothstep(.0,.7,s.y)*(.4+b)*smoothstep(3.,14.,distance(w,cameraPosition))); }
        vec3 v=normalize(w-cameraPosition); c.rgb=mix(c.rgb,heaven(vec3(v.x,.03,v.z)),(1.-exp(-pow(distance(w,cameraPosition)*.0021,1.65)))*(1.-s.z)); gl_FragColor=c;${OUT}` }));
  m.name = 'veils'; m.renderOrder = 4; m.frustumCulled = false; return m;
}
