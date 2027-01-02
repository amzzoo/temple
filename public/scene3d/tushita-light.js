// 静山寺 · 兜率天的光、材质、天空、水（tushita-scene.js 用）。天、光、远近的淡只写一份（AIR），所有材质共用，反光也照它算；不用阴影、不用环境贴图。
// 经：摩尼「表裏暎徹」、光「右旋婉轉」、渠「八色具足」、水「上湧游梁棟間」。没有写的（天色、光从哪边来）是设计。依据见 docs/sutra/places/tushita.md、docs/sutra/light.md。
import { JEWEL_DEPTH } from './jewel-depth.js';
import * as T from '../vendor/three.module.min.js';
import { UP, HILL, PALACE, WALL_OUT, TOWER, GARDEN, BASIN, CANAL, FLOWERS, THRONE, MANI } from '../shared/tushita.js';
import { PEARL_Y, PEARL_R } from './tushita-forms.js';
import { PEEK } from './near-far.js';
import { FIN_GLSL, FIN_UNPACK } from './finish.js';
import { rgb, rnd, seedAt, span, TAU } from './yama-forms.js';

export const glsl = (hex) => `vec3(${rgb(hex).map((v) => v.toFixed(4)).join()})`;
const f2 = (v) => (+v).toFixed(2), f4 = (v) => (+v).toFixed(4), at = (o) => `vec2(${f2(o.x)},${f2(o.z)})`;
// 八色：青黄赤白红紫碧绿。经文没有列名字，照窥基《赞》卷下「八色渠者，青、黃、赤、白、紅、紫、碧、綠」（注疏）；每一色的深浅是设计。红比赤浅，像红莲
export const EIGHT = [0x5688c6, 0xe8d468, 0xc65a4e, 0xe6eef4, 0xdc8c9e, 0xa08fc9, 0x5fb0ba, 0x7ab598];

export const AIR = `
const vec3 LAMP=vec3(-.40,.60,.69);
vec3 heaven(vec3 d){ float h=d.y;
  vec3 c=mix(${glsl(0xffeed8)},${glsl(0xc9e6f3)},smoothstep(.0,.13,h)); c=mix(c,${glsl(0x7cb0dc)},smoothstep(.07,.36,h)); c=mix(c,${glsl(0x2f5fa4)},smoothstep(.3,.95,h));
  c=mix(c,${glsl(0xd3e6f6)},1.-smoothstep(-.14,.0,h)); c=mix(c,${glsl(0x8db2dc)},1.-smoothstep(-.8,-.12,h));
  return c+${glsl(0xffd9b8)}*.16*pow(max(0.,dot(d,normalize(vec3(-.5,.12,-.75)))),6.); }
vec3 around(vec3 n){ return mix(${glsl(0xf3d3ae)}*.66,${glsl(0xeaeef2)}*.66,n.y*.5+.5); }
vec3 veil(vec3 c,vec3 p){ vec3 v=p-cameraPosition; float d=length(v); v/=d; return mix(c,heaven(vec3(v.x,clamp(v.y,-.06,.16),v.z)),(1.-exp(-pow(d*.00098,1.55)))*.96); }
// 金银映出来的四周：有亮的一片、暗的一圈，金才像金
vec3 mirror(vec3 r){ float h=r.y,t=atan(r.z,r.x),row=.5+.5*sin(t*9.+2.*sin(t*2.)); vec3 c=heaven(r)*1.08; c=mix(c,dot(c,vec3(.3,.5,.2))*vec3(1.12,1.02,.90),.62); // 天的蓝照在金上会发绿，收掉一半
  c=mix(c,${glsl(0xa9713c)},smoothstep(-.05,.0,h)*(1.-smoothstep(.08+.09*row,.12+.09*row,h))*.5);
  c=mix(c,${glsl(0xe8cda4)}*(.80+.25*smoothstep(-1.,-.1,h)),1.-smoothstep(-.06,.0,h)); float k=dot(r,LAMP);
  return c+${glsl(0xfff2dc)}*(3.4*smoothstep(.93,.985,k)+.55*smoothstep(.6,.95,k)); }
// 光亮的地和水里照见的四十九重宝宫、宝垣：从 p 往 r 的方向看，碰到什么颜色。a = 0 是没碰到
vec4 echo(vec3 p,vec3 r){
  vec2 o=${at(TOWER)}-p.xz; float l=dot(r.xz,r.xz)+1e-5,t=dot(o,r.xz)/l; vec4 c=vec4(0.);
  if(t>0.){ float y=p.y+t*r.y,k=clamp((y-${f2(TOWER.y)})/${f2(TOWER.top - TOWER.y)},0.,1.),q=length(o-r.xz*t),w=${f2(TOWER.r)}*pow(1.-k,1.35)+2.4;
    c=vec4(mix(mix(${glsl(0x8c99cd)},${glsl(0xe3ecf2)},k),${glsl(0xffe2b0)},.24+.24*sin(y*2.6)),(1.-smoothstep(w*.86,w*1.06,q))*smoothstep(${f2(TOWER.y - 12)},${f2(TOWER.y - 4)},y)*(1.-smoothstep(${f2(TOWER.top)},${f2(TOWER.tip)},y))); }
  o=${at(PALACE)}-p.xz; float b=dot(o,r.xz)/l,e=b*b-(dot(o,o)-${f2(WALL_OUT ** 2)})/l;
  if(e>0.&&b>0.){ float s=b-sqrt(e),y=p.y+s*r.y; if(s>0.){ float a=1.-smoothstep(24.,46.,y); c=mix(c,vec4(mix(${glsl(0xf0e6d2)},${glsl(0xdcb566)},.5+.5*sin(y*1.3)),1.),a*step(0.,y)); } }
  return c; }
`;
export const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
export const HEAD = 'varying vec3 wpos,nrm; uniform float clock; uniform vec4 peek; uniform sampler2D grain;\n';
// 放大缩小不一样时，法线要除回去
export const PLACE = `vec4 w=vec4(p,1.);
#ifdef USE_INSTANCING
  mat3 im=mat3(instanceMatrix); vec3 sq=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])); w=instanceMatrix*w; n=im*(n/sq);
#endif
  w=modelMatrix*w; wpos=w.xyz; nrm=normalize(n); gl_Position=projectionMatrix*viewMatrix*w;`;
const LINE = 'float line(float d,float w){ float f=fwidth(d)+1e-4; return (1.-smoothstep(w,w+f*1.5,abs(d)))*min(1.,w*3./f); }\n';

// 《上生经》牢度跋提额上出珠一段。只用于宫底现有额珠，不推及宝宫、树果或顶珠。
// 把现有旋转体近似为球。折射率、吸收和散射是视觉参数，不指认矿物。
const ORB = `
vec3 orbLight(vec3 p, vec3 d) {
  vec3 sky=heaven(d);
  vec3 pool=mix(vec3(.17,.37,.55),vec3(.68,.87,.98),smoothstep(-.95,-.32,d.y));
  vec3 env=mix(pool,sky,smoothstep(-.36,-.24,d.y));
  vec4 wall=echo(p,d);
  env=mix(env,wall.rgb,wall.a);
  // 八道上涌的水带在珠面附近绕成一圈（tushita-nature.js risers 的下段）。
  // 在半径约 11 米的圆柱上求交，按交点高度近似水带位置，不另画一遍场景。
  vec2 o=p.xz-${at(TOWER)};
  float a=max(dot(d.xz,d.xz),.001), b=dot(d.xz,o);
  float t=(sqrt(max(0.,b*b+a*(121.-dot(o,o))))-b)/a;
  float y=p.y+t*d.y, u=pow(clamp(y/26.,0.,1.),1./1.15);
  vec2 hit=o+d.xz*t;
  float phase=atan(hit.y,hit.x+1e-6)-1.3*u;
  float band=abs(sin(4.*phase));
  float mask=smoothstep(0.,3.,y)*(1.-smoothstep(14.,19.,y));
  vec3 water=.78+.22*cos(phase+vec3(0.,2.1,4.2));
  return mix(env*.49,water*(1.55+1.8*smoothstep(.34,.58,band)),mask*(1.-smoothstep(.49,.73,band)));
}
vec3 throughOrb(vec3 q, vec3 eye, float spin) {
  vec3 n=normalize(q);
  float nv=clamp(dot(n,eye),0.,1.), f=.04+.96*pow(1.-nv,5.);
  // 球面入射，沿弦走到背面。第二次折射的法线朝向内部。
  vec3 inside=refract(-eye,n,1./1.5);
  float chord=-2.*dot(n,inside);
  vec3 back=normalize(n+chord*inside);
  vec3 ray=refract(inside,-back,1.4999); // 掠射时略留精度余量
  vec3 reflection=reflect(-eye,n);
  vec3 reflected=orbLight(wpos,reflection);
  float highlight=max(0.,dot(reflection,normalize(LAMP)));
  reflected*=2.;
  reflected+=vec3(1.,.96,.89)*(14.*pow(highlight,36.)+60.*pow(highlight,240.));
  vec3 transmitted=orbLight(wpos+inside*(${f2(PEARL_R)}*chord),ray);
  vec3 tint=exp(-vec3(.84,1.02,.27)*chord);
  vec3 core=transmitted*tint*1.3+vec3(.045,.014,.105)*chord*(.45+spin);
  return mix(core,reflected,f);
}
`;

export function materials(uniforms, low) {
  const make = (name, vert, frag, { extra = {}, ...rest } = {}) => { const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...uniforms, ...extra }, vertexShader: vert, fragmentShader: (low ? '#define FIN_LOW\n' : '') + frag, ...rest }); m.name = name; return m; };
  // 宝石、金银、花瓣合用一个。kind：1 金银、.5 宝石、0 花瓣（薄，透光）；加 2 的照每一件自己的颜色染。颜色超过 1 的自己发光
  // mani：四十九重宝宫的紫绀摩尼：里外透亮，一道光往右旋着上去
  // plain：远处用的，不取贴图、没有刻纹。kd .62 是刻着莲花的面（CARVED），照构件自己的座标 1.1 米一朵
  const jewel = (mani, plain = false) => make((mani ? 'mani' : 'jewel') + (plain ? '-far' : ''), `${plain ? '#define PLAIN\n' : ''}attribute float shine; varying vec3 col,lp,ln; varying float fo,kd; ${HEAD}
    ${FIN_UNPACK}void main(){ vec3 p=position,n=normal; lp=position; ln=normal; col=color; float sh=shine; fo=finUnpack(sh,4.); kd=sh>1.5?sh-2.:sh; if(kd<.8&&max(color.r,max(color.g,color.b))<=1.) col*=pow(vec3(fo),vec3(.8,1.,1.1)); // 金银的凹处在像素里算，别的照旧乘进颜色
      #ifdef USE_INSTANCING_COLOR
        if(sh>1.5) col*=instanceColor;
      #endif
      ${PLACE}
      #ifdef USE_INSTANCING
        col*=.92+.16*fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9,4.1,78.2)))*43.7);
      #endif
    }`, `${plain ? '#define PLAIN\n' : ''}#define FIN_CAST\n#define FIN_GILT vec3(1.2,.685,.21)\n#define FIN_EARTH vec3(.42,.27,.13)\nvarying vec3 col,lp,ln; varying float fo,kd; ${HEAD}${FIN_GLSL}${AIR}${mani ? ORB : ''}
    void main(){ if(wpos.y>peek.y-1.7){ ${PEEK} }
      vec3 V=normalize(cameraPosition-wpos), N=normalize(nrm); if(dot(N,V)<0.) N=-N; float dist=distance(cameraPosition,wpos);
      float lamp=max(0.,max(col.r,max(col.g,col.b))-1.02), metal=smoothstep(.75,.95,kd), soft=1.-smoothstep(.1,.4,kd), gem=1.-max(metal,soft); finOpen=mix(mix(fo,1.,.2*metal),1.,step(.001,lamp)); finFace=N;
      #ifdef PLAIN
      finSort(col); vec3 c0=metal>.5?finCast(col,.58,.5):col,inner=col*.5; // 远处的金银照近处的平均
      #else
      float pale=smoothstep(.5,.75,min(col.r,min(col.g,col.b))/max(max(col.r,col.g),max(col.b,.01))); // 白的宝石只留很淡的纹
      vec3 c0=mix(finTone(col,wpos),col,min(1.,soft+step(.001,lamp)+pale*gem*.72+smoothstep(120.,360.,dist)*(1.-metal)));
      #ifndef FIN_LOW
        N=finTurn(N,(.05+.25*metal)*(1.-soft)*(1.-smoothstep(30.,120.,dist)));
        { float cut=step(.58,kd)*step(kd,.7)*(1.-smoothstep(18.,46.,dist)); vec3 g=normalize(ln); vec2 q=vec2(dot(lp.xz,normalize(vec2(g.z,-g.x)+1e-5)),lp.y)/1.1,e=vec2(fract(q.x+.5),fract(q.y))-.5; float r=length(e),a=atan(e.y,e.x),pt=.35*(.76+.24*cos(a*8.)),w=.02+fwidth(q.y)*1.5; // 刻的莲：八瓣、花心、一圈线、四角的小菱花
          float hi=(1.-smoothstep(-w,w,r-pt))*(.45+1.6*r)*(1.-.5*smoothstep(.75,1.,abs(sin(a*4.))))+.7*(1.-smoothstep(.06,.06+w,r))+.6*(1.-smoothstep(.014,.014+w,abs(r-.43)))+.8*(1.-smoothstep(.10,.10+w,1.-abs(e.x)-abs(e.y)));
          N=mix(N,finCarve(N,wpos,hi*.03),cut); c0*=1.-cut*.34*(1.-clamp(hi,0.,1.)); }
      #endif
      #endif
      ${mani ? `{ vec2 q=wpos.xz-${at(TOWER)}; float r=length(q),an=atan(q.y,q.x)/${f4(TAU)},up=smoothstep(.12,.3,normalize(nrm).y*sign(dot(normalize(nrm),V)))*(1.-metal)*(1.-smoothstep(70.,190.,dist)); // 檐面铺莲瓣瓦，边上一线金；一片大约 1.2 米
        float n=pow(2.,floor(log2(max(r,2.)*2.6)))*2.,v=wpos.y*2.2+r*.55,row=floor(v),u=fract(an*n+row*.5)*2.-1.,b=fract(v),e=b-(1.-pow(max(0.,1.-u*u),.5)); float f=fwidth(v)*1.5+.02,rim=(1.-smoothstep(.05,.05+f,abs(e-.05)))*min(1.,.25/f);
        c0*=mix(1.,.72+.5*b,up); c0=mix(c0,c0*vec3(1.06,1.0,.93),up*step(.5,fract(row*.5))*.5); c0=mix(c0,${glsl(0xffdf9a)}*1.05,rim*up*.75); }` : ''}
      vec3 R=reflect(-V,N); float nv=max(dot(N,V),0.),fr=pow(1.-nv,4.),nl=dot(N,LAMP),key=max(nl*.72+.28,0.),hot=pow(max(dot(R,LAMP),0.),mix(26.,60.,metal));
      vec3 c=c0*(around(N)+${glsl(0xfff0d8)}*key*.74);
      if(metal>.5) c=finMetal(c0,N,V,finMirror(heaven(vec3(R.x,max(R.y,.02),R.z)),R,finRough),around(N),vec3(1.18,1.05,.82),LAMP); // 金银：和高精度件同一套（finish.js）
      #ifndef PLAIN
      vec3 inner=c0*(.26+.5*texture2D(finTex,finUV(wpos-V*1.4)*.21).r),rimc=finRim; // 从面上看进里面一层
      #else
      vec3 rimc=c0;
      #endif
      if(gem>0.) c+=gem*(inner*.36+(mirror(R)*(.04+.42*fr)+hot*.34+rimc*fr*.5)*mix(.35,1.,fo));
      c+=soft*c0*(.12+.34*max(0.,-nl)+.24*pow(1.-nv,2.)); // 花瓣透光
      ${mani ? `vec2 q=wpos.xz-${at(TOWER)}; float a=atan(q.y,q.x)/${f4(TAU)},h=(wpos.y-${f2(TOWER.y)})/${f2(TOWER.top - TOWER.y)};
      float run=pow(.5+.5*cos(${f4(TAU)}*(a*2.-h*2.2+clock*.035)),7.)+.5*pow(.5+.5*cos(${f4(TAU)}*(a*3.-h*3.4+clock*.022+.3)),12.);
      c+=(1.-metal)*c0*(.10+.62*run)+metal*mix(c0,${glsl(0xffe9c4)},.5)*(.14+.42*run)*(.75+.25*smoothstep(40.,160.,dist))+${glsl(0x9fc4ff)}*run*(.05+.12*fr);` : ''}
      c+=c0*lamp*1.5;
      ${mani ? `vec3 offset=wpos-vec3(${f2(TOWER.x)},${f2(PEARL_Y)},${f2(TOWER.z)});
      if(dot(offset,offset)<${f4((PEARL_R+.1)**2)}) c=throughOrb(offset,V,run);` : ''}
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`, { vertexColors: true });

  // 树叶、花：小片贴着叶丛的图样；法线照整个树冠算，受光是一团一团的
  const leaf = make('leaf', `attribute float shade; attribute vec3 stem; varying float bark; varying vec3 col; varying vec2 u; ${HEAD} void main(){ vec3 p=position,n=normal; u=uv; bark=shade; col=color;
      #ifdef USE_INSTANCING_COLOR
        col=mix(col*instanceColor,stem.r+stem.g+stem.b>0.?stem*min(1.25,dot(col,vec3(.7))):col,shade); // stem：这一棵的干是哪一种宝
      #endif
      ${PLACE}
      #ifdef USE_INSTANCING
        float ph=instanceMatrix[3].x*.7+instanceMatrix[3].z; vec3 off=vec3(sin(clock*.9+ph+p.y*.4+p.x),.35*sin(clock*1.7+ph+p.x*2.),cos(clock*.7+ph+p.z*.6))*.012*max(0.,p.y-2.)*im[1].y; wpos+=off; gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.);
        col*=.9+.2*fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43.7);
      #endif
    }`, `uniform sampler2D spray; varying float bark; varying vec3 col; varying vec2 u; ${HEAD}${LINE}${AIR}
    void main(){ ${PEEK} vec4 s=texture2D(spray,u); if(bark>.5) s=vec4(.62,0.,0.,1.); if(s.a<.42) discard; vec3 N=normalize(nrm),V=normalize(cameraPosition-wpos); float key=max(dot(N,LAMP)*.7+.3,0.),back=pow(max(dot(-V,LAMP),0.),3.);
      vec3 c=mix(col*(.55+.75*s.r),mix(${glsl(0xf2c070)},vec3(1.,.97,.9),s.b),s.g); // 叶脉、花心是金的
      if(bark>.5){ float g=texture2D(grain,vec2(u.x*.9,u.y*.05)).r,h=texture2D(grain,vec2(u.x*2.7,u.y*.11+.3)).r,far=1.-smoothstep(40.,110.,distance(wpos,cameraPosition)); c*=mix(1.,.70+.62*g,1.)*mix(1.,.84+.3*h,far); // 宝树的干：竖着的纹，一条金藤绞着上去，藤上一颗颗珠
        float w=fract(u.x+u.y*.16)-.5,k=fract(u.y*.8)-.5; c=mix(c,${glsl(0xe8b058)}*1.1,line(w,.035)*far); float d=length(vec2(w*5.2,k*1.15)); c=mix(c,mix(vec3(1.),mix(${glsl(0xb5584a)},${glsl(0x4f74b4)},step(.5,fract(floor(u.y*.8)*.5))),smoothstep(.02,.16,d)),(1.-smoothstep(.2,.22+fwidth(d),d))*far); }
      c=c*(around(N)*.95+${glsl(0xfff0d8)}*key*.80)+c*(.04+.42*back)+s.g*c*.28+mirror(reflect(-V,normalize(N+(s.rgb-.5)*.7)))*.06;
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`, { vertexColors: true, extra: { spray: { value: sprayTexture() } } });

  // ---------- 地 ----------
  // 路：一段一段的线，边上一道绀琉璃、两道金线。园子是绀琉璃地，莲花坡是花瓣，其余是淡琉璃的宝地，金线分格，交点嵌一朵莲（设计）
  const PATHS = [[9, 150, THRONE.x, THRONE.z], [10, 142, -42, 134], [22, 32, 88, 2], [-66, -148, UP.x, UP.z - 1]];
  const ground = make('ground', `${HEAD} void main(){ vec3 p=position,n=normal; ${PLACE} }`, `${HEAD}${LINE}${AIR}${JEWEL_DEPTH} uniform sampler2D foot;
    vec2 seg(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,d=b-a; float l=length(d),t=clamp(dot(q,d)/l,0.,l); return vec2(length(q-d/l*t),t); }
    vec2 nearer(vec2 a,vec2 b){ return a.x<b.x?a:b; } // (离多远, 顺着走了几米)
    // 一圈莲瓣：在这一圈里回传（离瓣边多近, 瓣里从根到尖）
    float pu; // 在这一瓣里横着多远，-1 到 1（花瓣的脉用）
    vec2 petal(float r,float a,float r0,float r1,float n,float turn){ float s=a/${f4(TAU)}*n+turn,u=fract(s)*2.-1.,v=(r-r0)/(r1-r0),w=pow(max(0.,1.-u*u),.42); pu=u; return vec2((w-v)*(r1-r0),v); }
    void main(){ vec2 p=wpos.xz; vec2 e2=abs(p)/vec2(236.,246.); float e=pow(pow(e2.x,2.6)+pow(e2.y,2.6),1./2.6);
      float n1=texture2D(grain,p*.0053).r,n2=texture2D(grain,p*.023+.4).r,n3=texture2D(grain,p*.13).r,n4=texture2D(grain,p*.61+.2).r; if(e+(n2-.5)*.05>1.075) discard;
      vec3 V=normalize(cameraPosition-wpos); float D=distance(cameraPosition,wpos),near=1.-smoothstep(40.,150.,D);
      // 宝地：淡琉璃，里面有云一样的深浅；金线斜着分成 24 米的格，一格白玉一格淡琉璃相间；格里再分 3 米的砖
      vec3 c=mix(${glsl(0x7f9bae)},${glsl(0xd3dad8)},smoothstep(.05,.9,n1*.5+n2*.32+n3*.18));
      // 莲花坡、渠园、摩尼殿、宝宫里面，后面会整个盖过去：格子和路不用算（留一米多的边，看不出接缝）
      bool open=length(p-${at(HILL)})>84.&&length(p-${at(TOWER)})>${f2(GARDEN - 1.5)}&&length(p-${at(MANI)})>54.5&&length(p-${at(PALACE)})>${f2(WALL_OUT + 1.5)};
      if(open){ vec2 q=mat2(.7071,.7071,-.7071,.7071)*p/24.,f=fract(q)-.5,g=.5-abs(f); vec2 i=floor(q); float m=min(g.x,g.y)*24.,odd=fract((i.x+i.y)*.5)*2.; c=mix(c,mix(${glsl(0x90abbd)},${glsl(0xe9e0d0)},odd)*(.84+.26*n2),.34);
        c=mix(c,${glsl(0x5f7fae)},smoothstep(.9,.95,m)*(1.-smoothstep(1.35,1.4,m))*.55); c=mix(c,${glsl(0xdcae55)}*(.9+.25*n4),max(line(m-.12,.1),line(m-1.75,.05)));
        if(near>.0){ vec2 t=abs(fract(q*8.)-.5); c*=1.-.32*max(line(t.x-.5,.009),line(t.y-.5,.009))*near*step(1.8,m); c*=1.+(n4-.5)*.12*near; }
        vec2 o=(q-floor(q+.5))*24.; float R=length(o); if(R<5.){ float A=atan(o.y,o.x); c=mix(c,${glsl(0xb4cbd8)},1.-smoothstep(4.3,4.35,R)); vec2 s=petal(R,A,1.4,4.2,8.,0.); c=mix(c,mix(${glsl(0xfffaf2)},${glsl(0xecc9bd)},s.y*s.y),smoothstep(0.,.06,s.x)*step(0.,s.y)); s=petal(R,A,.8,2.7,8.,.5); c=mix(c,mix(${glsl(0xf0d9b0)},${glsl(0xfffaf2)},s.y),smoothstep(0.,.06,s.x)*step(0.,s.y)); c=mix(c,${glsl(0xdcae55)},max(line(R-4.32,.07),max(line(s.x-.05,.04)*step(0.,s.y),1.-smoothstep(.75,.8,R)))); } }
      float gloss=.0,k=.30; vec3 N=normalize(nrm+vec3(n4-.5,0.,n3-.5)*.10);
      vec3 pearl=mix(${glsl(0xc4ccd0)},${glsl(0xf4ecde)},smoothstep(.15,.8,n2*.4+n3*.6)); pearl*=mix(vec3(1.),.93+.07*cos(vec3(0.,2.1,4.2)+n2*16.+n3*5.),.8);
      // 白玉的路
      if(open){ vec2 du=vec2(1e3,0.); ${PATHS.map(([a, b, x, y]) => `du=nearer(du,seg(p,vec2(${f2(a)},${f2(b)}),vec2(${f2(x)},${f2(y)})));`).join(' ')} du.x-=7.; { vec2 q=p-${at(THRONE)}; du=nearer(du,vec2(length(q)-${f2(THRONE.court)},atan(q.y,q.x)*${f2(THRONE.court - 1.4)})); q=p-${at(TOWER)}; du=nearer(du,vec2(abs(length(q)-${f2(GARDEN + 5)})-4.,atan(q.y,q.x)*${f2(GARDEN + 5)})); } float d=du.x;
      { float on=1.-smoothstep(0.,.12+fwidth(d),d); vec2 q=p*.25; vec2 cell=abs(fract(q)-.5),dia=fract(q*.5+.25)-.5; float j=max(line(cell.x-.5,.012),line(cell.y-.5,.012)); vec3 m=pearl*(1.-.30*j*near); { float R=length(dia)*8.,A=atan(dia.y,dia.x); vec3 hue=mix(${glsl(0xa9c0d4)},${glsl(0xe4c4b8)},step(.5,fract((floor(q.x*.5+.25)+floor(q.y*.5+.25))*.5))); vec2 s=petal(R,A,.5,1.75,8.,0.),s2=petal(R,A,.3,1.15,8.,.5); // 路心一朵一朵嵌的八瓣莲
          m=mix(m,mix(${glsl(0xfffaf4)},hue,s.y),smoothstep(0.,.08,s.x)*step(0.,s.y)*near); m=mix(m,mix(hue,${glsl(0xfffaf4)},s2.y),smoothstep(0.,.08,s2.x)*near); m=mix(m,${glsl(0xdcae55)},max(max(line(s.x-.05,.03)*step(0.,s.y),line(s2.x-.05,.03)*step(0.,s2.y)),1.-smoothstep(.26,.3,R))*near); }
        m=mix(m,${glsl(0x34558f)}*(.8+.5*n3),smoothstep(-2.3,-2.2,d)*(1.-smoothstep(-.5,-.4,d))); m=mix(m,${glsl(0xdcae55)}*(.9+.5*n4),max(line(d+2.4,.11),line(d+.45,.13)));
        { float U=du.y/2.6,v=(d+1.4)/.9,wv=sin(U*3.14159),band=step(-2.2,d)*step(d,-.5)*near; vec2 b=vec2(fract(U)-.5,v+.52*(mod(floor(U),2.)*2.-1.)*-1.); float A=atan(b.y*.9,b.x*2.6),R=length(vec2(b.x*2.6,b.y*.9)); // 绀琉璃边上一条缠枝，弯里一朵小花
          m=mix(m,${glsl(0xe3bd74)},line(v+.62*wv,.05)*band); m=mix(m,mix(${glsl(0xffe08a)},${glsl(0xfff4ec)},smoothstep(.06,.12,R)),(1.-smoothstep(.0,.03,R-.27*(.72+.28*cos(A*5.))))*band); }
        c=mix(c,m,on); k=mix(k,.42,on); } }
      { float r=length(p-${at(HILL)}); if(r<${f2(HILL.foot)}){ vec2 q=p-${at(HILL)}; float a=atan(q.y,q.x); vec3 m=${glsl(0xffe9ea)}; float edge=0.,wide=1.+3.*fwidth(r); // 莲花坡：一层压一层的花瓣
          ${[[62, 92, 22, 0], [44, 74, 18, .5], [28, 55, 14, 0], [12, 36, 10, .5]].map(([r0, r1, n, t]) => `if(r>${f2(r0 - .65 * (r1 - r0))}&&r<${f2(r1)}+wide){ vec2 s=petal(r,a,${f2(r0)},${f2(r1)},${f2(n)},${f2(t)}); float in_=smoothstep(0.,.25,s.x)*step(-.6,s.y); vec3 q2=mix(${glsl(0xd99a92)},${glsl(0xfbf0e6)},smoothstep(-.1,.95,1.-s.y)); { float kv=pu/max(.10,sqrt(max(0.,1.-pow(clamp(s.y,0.,1.),2.38)))),vn=abs(fract(kv*5.+(n2-.5)*.7+.5)-.5),vf=1.-smoothstep(60.,190.,D); q2*=(.84+.18*sqrt(max(0.,1.-pu*pu)))*mix(.80,1.,smoothstep(-.15,.5,s.y))*(.95+.1*n3); q2=mix(q2,q2*vec3(.86,.70,.68),(1.-smoothstep(.0,.05+fwidth(kv)*4.,vn))*smoothstep(1.05,.45,s.y)*vf*.7); { float v2=abs(fract(kv*20.+n2*2.2+n3*.5)-.5); q2*=1.-.06*(1.-smoothstep(.0,.2+fwidth(kv)*10.,v2))*near*smoothstep(1.,.5,s.y); } q2*=.90+.2*smoothstep(.2,.8,n2); q2=mix(q2,${glsl(0xfffaf4)},line(pu,.03)*vf*.7); q2*=1.+.10*(n4-.5)*near; } m=mix(m,q2,in_); edge=mix(edge,line(s.x-.35,.12)*step(-.4,s.y),max(in_,line(s.x-.2,.4))); }`).join('\n')}
          m=mix(m,${glsl(0xdcae55)},edge*.9); if(r<13.2){ float hub=1.-smoothstep(12.8,13.,r); vec3 pod=mix(${glsl(0xffe9ec)},${glsl(0xfffaf2)},n3); float gl=0.; // 花心：三圈莲瓣往里收，正中一圈金的莲蓬
          ${[[7.2, 12.5, 24, 0, 0xbdd0de], [4.6, 9.4, 16, .5, 0xe9bfb6], [2.2, 6.2, 12, 0, 0xf0d59c]].map(([r0, r1, n, t, hex]) => `{ vec2 s=petal(r,a,${f2(r0)},${f2(r1)},${f2(n)},${f2(t)}); float on=smoothstep(0.,.06+fwidth(r),s.x)*step(-.3,s.y); vec3 q=mix(${glsl(0xfffdf8)},${glsl(hex)},smoothstep(.1,1.05,s.y)); q=mix(q,${glsl(0xfffdf6)},line(fract(a*${f2(n / TAU)}+${f2(t)})-.5,.012)*.6*step(s.y,.72)); pod=mix(pod,q*(.94+.1*n4),on); gl=mix(gl,line(s.x-.07,.045)*step(-.3,s.y),max(on,line(s.x-.05,.2))); }`).join('\n')}
          pod=mix(pod,${glsl(0xd9aa52)},gl); { float cr=1.-smoothstep(2.05,2.1,r); pod=mix(pod,${glsl(0xf5cc74)}*(.92+.16*n4),cr); for(int i=0;i<2;i++){ float f=float(i),rr=.75+f*.75,cn=6.+f*6.,t=fract(a*cn/6.28319+f*.5)-.5; float d=length(vec2(t*rr*6.28319/cn,r-rr)); pod=mix(pod,mix(${glsl(0xffffff)},${glsl(0x86ad98)},smoothstep(.0,.16,d)),(1.-smoothstep(.17,.18+fwidth(d),d))*cr); } pod=mix(pod,${glsl(0xdb9a30)},max(line(r-2.1,.06),line(r-12.75,.12))); }
          m=mix(m,pod,hub); } float on=1.-smoothstep(86.,90.,r+(n3-.5)*3.); c=mix(c,m*(.95+.1*n4),on); k=mix(k,.22,on); } }
      { vec2 q=p-${at(TOWER)}; float r=length(q),a=atan(q.y,q.x); if(r<${f2(GARDEN + 1)}){ // 八色渠的园：绀琉璃地，金线照着渠的方向旋进去
          vec3 m=mix(${glsl(0x2c4a80)},${glsl(0x86a5cc)},smoothstep(.1,.9,n1*.3+n2*.35+n3*.35)); m=mix(m,${glsl(0xffdc94)},smoothstep(.70,.84,n4)*.55*near);
          float sw=a-${f4(CANAL.swirl / (CANAL.to - CANAL.from))}*(r-${f2(FLOWERS)}),x=fract(sw/${f4(TAU)}*8.)-.5,w=r*${f4(TAU / 8)}; // x = ±.5 是两条渠正中间，0 是渠
          m=mix(m,pearl*vec3(.92,.96,1.),(1.-smoothstep(5.2,5.3,abs(abs(x)-.5)*w))*step(26.,r)); m=mix(m,${glsl(0xdcae55)},max(line(abs(abs(x)-.5)*w-5.6,.13),line(abs(abs(x)-.5)*w-6.1,.05))*step(26.,r));
          float ring=1.-smoothstep(3.5,3.7,abs(r-42.5)); m=mix(m,pearl,ring); m=mix(m,${glsl(0xdcae55)},max(line(abs(r-42.5)-3.75,.14),line(r-89.5,.2)));
          vec2 s=petal(r,a,46.6,56.,40.,0.); m=mix(m,mix(${glsl(0x8fa6cc)},${glsl(0xe2e9ee)},s.y),smoothstep(0.,.2,s.x)*step(0.,s.y)*step(5.6,abs(abs(x)-.5)*w)*.8); m=mix(m,${glsl(0xe3bd74)},line(s.x-.15,.09)*step(0.,s.y)*step(5.6,abs(abs(x)-.5)*w));
          float on=1.-smoothstep(${f2(GARDEN - .4)},${f2(GARDEN)},r); c=mix(c,m,on); k=mix(k,.75,on); gloss=on*.10*(1.-smoothstep(20.,80.,r)); } }
      { vec2 q=p-${at(MANI)}; float r=length(q),a=atan(q.y,q.x); if(r<${f2(MANI.foot + 1)}){ vec3 m=pearl; vec2 s=petal(r,a,33.,56.,24.,0.),s2=petal(r,a,20.,36.,24.,.5); m=mix(${glsl(0xb4cbd8)},${glsl(0xe2eaed)},n3); m=mix(m,mix(${glsl(0xfdf4e8)},${glsl(0xa9c0d4)},s.y),smoothstep(0.,.2,s.x)*step(0.,s.y)); m=mix(m,mix(${glsl(0xfff8f1)},${glsl(0xe7c0b6)},s2.y),smoothstep(0.,.2,s2.x));
          { float v=r/6.4,n=r>25.6?48.:24.,w=a*n/${f4(TAU)}+.5*mod(floor(v),2.),one=fract(sin(dot(vec2(floor(v),mod(floor(w),n)),vec2(12.9898,78.233)))*43758.5453),far=1.-smoothstep(60.,150.,D); // 坡上是一环一环的大石板，环与环错开半块；缝是一线淡金
            m*=mix(vec3(1.),mix(vec3(1.02,1.,.97),vec3(.95,.985,1.01),one)*(.97+.05*n2),far); m=mix(m,${glsl(0xcfab6c)},max(line((abs(fract(v)-.5)-.5)*6.4,.022),line((abs(fract(w)-.5)-.5)*r*${f4(TAU)}/n,.022))*far*.55); }
          m=mix(m,${glsl(0xdcae55)},max(line(s.x-.2,.12)*step(0.,s.y),max(line(s2.x-.2,.12)*step(0.,s2.y),max(line(r-14.,.16),line(r-18.6,.1))))); float on=1.-smoothstep(55.6,56.6,r); c=mix(c,m,on); k=mix(k,.45,on); } }
      { vec2 q=p-${at(PALACE)}; float r=length(q),a=atan(q.y,q.x); if(r<${f2(WALL_OUT + 6)}){ // 门道和院子：淡琉璃、白玉、金相间
          float u=dot(q,vec2(${f4(Math.cos(PALACE.gate))},${f4(Math.sin(PALACE.gate))})),v=dot(q,vec2(${f4(-Math.sin(PALACE.gate))},${f4(Math.cos(PALACE.gate))})),court=1.-smoothstep(26.9,27.1,r); vec3 m=mix(pearl,${glsl(0x9fb9cc)}*(.8+.4*n3),(1.-smoothstep(2.1,2.2,abs(v)))*(1.-court)); m=mix(m,${glsl(0xdcae55)},max(line(abs(v)-2.3,.12),line(fract(u/2.65)*2.65-1.3,.05)*step(abs(v),2.1))*(1.-court));
          vec2 s=petal(r,a,16.5,26.4,28.,0.); vec3 t=mix(${glsl(0xfff6e8)},${glsl(0xe6c9b0)},s.y); m=mix(m,mix(${glsl(0xe6b65a)},t,smoothstep(0.,.25,s.x)),court*step(0.,s.y)); float on=1.-smoothstep(${f2(WALL_OUT + 2.6)},${f2(WALL_OUT + 3)},r); c=mix(c,m,on); k=mix(k,.4,on); } }
      float rim=smoothstep(.955,1.03,e+(n2-.5)*.05+(n3-.5)*.02); c=mix(c,mix(${glsl(0xe3eef8)},${glsl(0xffffff)},n3),rim); k*=1.-rim; // 岛的边化进云里
      // 地要比墙、柱沉一点，不是一大片平色（#787）：一块块砖深浅不同，云一样的明暗慢慢变；白玉、花瓣压得少
      { float lean=smoothstep(.42,.6,min(c.r,min(c.g,c.b))),far=1.-smoothstep(60.,190.,D); vec2 q=mat2(.7071,.7071,-.7071,.7071)*p/3.; float one=fract(sin(dot(floor(q),vec2(12.9898,78.233)))*43758.5453);
        c*=mix(.80,.88,lean)*(.84+.32*mix(n1,n2,.5))*(1.+(open?.16:.07)*(one-.5)*far*(1.-lean)); }
      c=jewelDepth(c,dot(N,V),n2);
      vec2 dim=texture2D(foot,(p+vec2(256.))/512.).rg; float shut=dim.r; float under=exp(-pow(length(p-${at(TOWER)})/40.,4.));
      vec3 R=reflect(-V,N); float fr=pow(1.-max(dot(N,V),0.),3.),nl=max(dot(N,LAMP)*.75+.25,0.);
      vec3 o=c*(around(N)+${glsl(0xfff0d8)}*nl*.60)*mix(vec3(1.),vec3(.16,.16,.185),shut*.72)*mix(vec3(1.),${glsl(0x8f9cc4)},dim.g)*mix(vec3(1.),${glsl(0xc2c4f4)},under*.6)+c*gloss;
      float kk=k*(.10+.62*fr)*(1.-shut*.8)*(1.-dim.g*.4); if(kk>.012){ vec4 s=echo(wpos,R); o=mix(o,mix(heaven(R),s.rgb,s.a*.85)*mix(vec3(1.),c,.45),kk); }
      #ifndef FIN_LOW
        { vec3 d=normalize(wpos-cameraPosition); d.y=abs(d.y); vec2 q=peek.xz-p; float l=dot(d.xz,d.xz)+1e-5,t=max(0.,dot(q,d.xz)/l),y=t*d.y,w=length(q-d.xz*t); o=mix(o,o*vec3(.72,.42,.30),peek.w*k*(1.-smoothstep(.16,.34,w))*(1.-smoothstep(1.2,1.7,y))*.55); } // 宝地照见访客淡淡的身影
      #endif
      gl_FragColor=vec4(veil(o,wpos),1.);${OUT}}`, { extra: { foot: { value: null } } });

  // ---------- 水 ----------
  // 渠和池：col 是这一条的颜色，flow = (横着 0–1, 顺着流的米数)
  const RIPPLE = `vec2 rip(vec2 e,float t){ return vec2(texture2D(grain,e+vec2(0.,-t)).r-texture2D(grain,e+vec2(.03,-t)).r,texture2D(grain,e*1.7+vec2(.2,-t*1.6)).r-texture2D(grain,e*1.7+vec2(.2,.03-t*1.6)).r); }\n`;
  const water = make('water', `attribute vec2 flow; varying vec3 col; varying vec2 u; ${HEAD} void main(){ vec3 p=position,n=normal; col=color; u=flow; ${PLACE} }`, `varying vec3 col; varying vec2 u; ${HEAD}${AIR}${RIPPLE}
    void main(){ float t=clock*.05; vec2 e=vec2(u.x*.22,u.y*.045),d=rip(e,t); vec3 V=normalize(cameraPosition-wpos),N=normalize(vec3(d.x*2.,1.,d.y*2.)),R=reflect(-V,N); float fr=.05+.8*pow(1.-max(dot(N,V),0.),3.5);
      float s=texture2D(grain,vec2(u.x*.55,u.y*.035-t*1.2)+d).r,b=texture2D(grain,vec2(u.x*1.5,u.y*.10-t*2.2)+d).r,edge=smoothstep(.36,.5,abs(u.x-.5)),caus=pow(max(0.,1.-abs(s-.5)*9.),2.)+.6*pow(max(0.,1.-abs(b-.52)*12.),2.);
      vec3 c=mix(col*col*.55+col*.16,col*1.08+.06,smoothstep(.2,.85,s*.7+b*.4)); c+=mix(col,vec3(1.),.6)*caus*.42; c=mix(c,mix(col,vec3(1.),.75),edge*.45*(.5+b));
      vec4 q=echo(wpos,R); c=mix(c,mix(heaven(R),q.rgb,q.a*.8),fr)+pow(max(dot(R,LAMP),0.),90.)*.9; gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`, { vertexColors: true });
  // 往上涌的水：一条一条的彩带，从池里升起来，游过梁栋，绕着宝宫往上旋
  const rise = make('rise', `attribute vec2 flow; varying vec3 col; varying vec2 u; ${HEAD} void main(){ vec3 p=position,n=normal; col=color; u=flow; p+=n*sin(u.y*.22-clock*1.1)*.35*smoothstep(4.,20.,u.y); ${PLACE} }`, `varying vec3 col; varying vec2 u; ${HEAD}${AIR}
    void main(){ float t=clock*.11,s=texture2D(grain,vec2(u.x*.45+col.r,u.y*.012-t)).r,b=texture2D(grain,vec2(u.x*1.3+col.g,u.y*.035-t*2.1)).r,x=abs(u.x-.5)*2.,ed=1.-smoothstep(.55,1.,x+(s-.5)*.7);
      vec3 V=normalize(cameraPosition-wpos),N=normalize(nrm+vec3(s-.5,b-.5,.5-s)*.9); float fr=pow(1.-abs(dot(N,V)),2.),core=pow(max(0.,1.-abs(b-.5)*7.),2.);
      vec3 c=mix(col*.75+.04,mix(col,vec3(1.),.65),smoothstep(.35,.8,s*.6+b*.5))+core*.5+fr*mix(col,vec3(1.),.5)*.4+pow(max(dot(reflect(-V,N),LAMP),0.),24.)*.5;
      gl_FragColor=vec4(veil(c,wpos),ed*(.42+.5*smoothstep(.3,.7,s)+.3*core)*smoothstep(0.,3.,u.y)*(1.-smoothstep(.0,1.,(u.y-150.)/60.)));${OUT}}`, { vertexColors: true, transparent: true, depthWrite: false });
  // 花里流出来的水：往下落的帘
  const fall = make('fall', `attribute vec2 flow; varying vec3 col; varying vec2 u; ${HEAD} void main(){ vec3 p=position,n=normal; col=color; u=flow; ${PLACE} }`, `varying vec3 col; varying vec2 u; ${HEAD}${AIR}
    void main(){ float t=clock*.35,k=u.y,s=texture2D(grain,vec2(u.x*.75,k*.022-t*.6+k*k*.0004)).r,b=texture2D(grain,vec2(u.x*2.6,k*.03-t)).r; float a=smoothstep(.34,.66,s*.62+b*.42);
      vec3 hue=.5+.5*cos(vec3(0.,2.1,4.2)+u.x*6.283*2.+k*.05); vec3 c=mix(mix(${glsl(0x9fd4f2)},hue,.35),vec3(1.),smoothstep(.45,.75,s*.5+b*.5)*.85);
      gl_FragColor=vec4(veil(c,wpos),(.16+.74*a)*smoothstep(0.,2.,k)*(1.-.35*smoothstep(12.,26.,k)));${OUT}}`, { vertexColors: true, transparent: true, depthWrite: false });
  // 宝帐：一张网，结上有珠；帐身是薄的天衣，透光
  const net = make('net', `attribute vec2 flow; varying vec2 u; ${HEAD} void main(){ vec3 p=position,n=normal; u=flow; ${PLACE} }`, `varying vec2 u; ${HEAD}${LINE}${AIR}
    void main(){ ${PEEK} vec2 q=vec2(u.x+u.y,u.x-u.y),f=fract(q)-.5; float far=smoothstep(.2,.9,length(fwidth(q))),g=max(max(line(f.x,.05),line(f.y,.05)),1.-smoothstep(.13,.17,length(f))),band=smoothstep(.86,.88,u.y/11.)+1.-smoothstep(.02,.05,u.y/11.); g=mix(g,.34,far);
      vec3 V=normalize(cameraPosition-wpos),N=normalize(nrm); if(dot(N,V)<0.) N=-N; float silk=.30+.30*pow(1.-abs(dot(N,V)),1.5); vec3 gold=${glsl(0xf5bf55)}*mirror(reflect(-V,N))*1.1+${glsl(0xf5bf55)}*.25, cloth=mix(${glsl(0xf3e2d2)},${glsl(0xfff8ee)},smoothstep(0.,11.,u.y))*(around(N)+.55);
      float jew=(1.-smoothstep(.10,.14,length(f)))*(1.-far); gold=mix(gold,mix(${glsl(0xc9786a)},${glsl(0x86a8d0)},step(.5,fract((floor(q.x)+floor(q.y))*.5)))*1.3,jew);
      g=max(g,clamp(band,0.,1.)); gl_FragColor=vec4(veil(mix(cloth,gold,g),wpos),max(silk,g));${OUT}}`, { transparent: true, depthWrite: false });
  return { gem: jewel(false), plain: jewel(false, true), mani: jewel(true), maniFar: jewel(true, true), leaf, ground, water, rise, fall, net, make };
}

// 一丛叶：红 = 明暗，绿 = 金（脉、花心），蓝 = 金里偏白，alpha = 有没有
export function sprayTexture(n = 128) {
  seedAt(5); const px = new Uint8Array(n * n * 4), leaves = Array.from({ length: 34 }, (_, i) => { const a = i * 2.39996, r = Math.sqrt((i + .5) / 34) * .37; return [.5 + Math.cos(a) * r, .5 + Math.sin(a) * r, a + span(-.5, .5), span(.085, .125), span(.35, 1)]; }), lean = leaves.map((l) => [...l, Math.cos(l[2]), Math.sin(l[2])]), hearts = leaves.filter((l) => l[4] > .9);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = (x + y * n) * 4, u = (x + .5) / n, v = (y + .5) / n; let c = [0, 0, 0, 0];
    for (let q = 0; q < lean.length; q++) { const m = lean[q], cx = m[0], cy = m[1], l = m[3], t = m[4], C = m[5], S = m[6];
      const dx = u - cx, dy = v - cy, s = dx * C + dy * S, w = Math.abs(-dx * S + dy * C), k = s / l; if (k < -1 || k > 1) continue; const half = l * .52 * (1 - k * k) ** .8 * (1 - .25 * k);
      if (w < half) c = [80 + 150 * t * (.65 + .35 * w / half), w < .0045 ? 90 : 0, 0, 255]; else if (w < half + .007 && c[3] < 200) c = [c[0], c[1], c[2], Math.max(c[3], 90)];
    }
    for (const [cx, cy] of hearts) { const r = Math.hypot(u - cx, v - cy); if (r < .028) c = [230, 255, r < .014 ? 230 : 60, 255]; }
    px.set(c, o);
  }
  const t = new T.DataTexture(px, n, n, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export function dome(make) {
  const m = new T.Mesh(new T.SphereGeometry(300, 24, 16), make('sky', 'varying vec3 ray; void main(){ ray=position; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww; }', `varying vec3 ray; uniform sampler2D grain; uniform float clock; ${AIR}
    void main(){ vec3 d=normalize(ray),c=heaven(d); float t=clock*.0009;
      if(d.y>.0){ vec2 q=d.xz/(d.y+.22); float a=texture2D(grain,q*vec2(.05,.16)+t).r*.62+texture2D(grain,q*vec2(.19,.46)-t).r*.38; c=mix(c,${glsl(0xfffaf2)},smoothstep(.52,.86,a)*.55*smoothstep(.02,.2,d.y)*(1.-smoothstep(.5,.95,d.y))); } // 很高的丝云
      else { vec2 q=d.xz/(.1-d.y); float f=texture2D(grain,q*.06+t).r*.6+texture2D(grain,q*.21-t).r*.4,g=texture2D(grain,q*.06+t+vec2(.012,-.02)).r*.6+texture2D(grain,q*.21-t+vec2(.012,-.02)).r*.4; c=mix(c,mix(${glsl(0xa9c8ec)},${glsl(0xffffff)},smoothstep(-.03,.07,f-g+.02)),smoothstep(.34,.7,f)*.85*(1.-smoothstep(-.07,.0,d.y))); } // 底下是云海：宝地在虚空里，风托着
      gl_FragColor=vec4(c,1.);${OUT}}`, { side: T.BackSide, depthWrite: false }));
  m.name = 'sky'; m.renderOrder = 10; // 天最后画：挡住的地方不用算 m.frustumCulled = false;
  // 远处的宝宫在 330 米以外：把镜头看得到的最远处推开（realm.js 的镜头每个场景自己一个，离开就没了）
  m.onBeforeRender = (r, s, camera) => { if (camera.far < 1500) { camera.far = 1500; camera.updateProjectionMatrix(); } }; return m;
}
const cards = (rows, size = 4, eight = false) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(eight ? [-.45, -1, 0, .45, -1, 0, 1, -.45, 0, 1, .45, 0, .45, 1, 0, -.45, 1, 0, -1, .45, 0, -1, -.45, 0] : [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex(eight ? [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7] : [0, 1, 2, 0, 2, 3]); g.setAttribute('at', new T.InstancedBufferAttribute(Float32Array.from(rows.flat()), size)); g.instanceCount = rows.length; return g; };
const mesh = (name, g, m, order = 0) => { const o = new T.Mesh(g, m); o.name = name; o.frustumCulled = false; o.renderOrder = order; return o; };
// 云：一片片朝着镜头，照浓淡的斜度受光，边上化开。rows = [x, y, z, 大小]；近了自己淡掉。hue = 1 是香云（五大神的「其香如雲，作百寶色」）
export function clouds(rows, make) {
  return mesh('clouds', cards(rows, 4, true), make('clouds', `attribute vec4 at; varying vec2 u; varying vec3 wpos; varying float id; void main(){ u=position.xy; id=fract(at.x*.137+at.z*.071); wpos=at.xyz; vec4 v=viewMatrix*vec4(at.xyz,1.); v.xy+=u*at.w*vec2(1.5,.8); wpos.y+=u.y*at.w*.8; gl_Position=projectionMatrix*v; }`,
    `uniform sampler2D grain; uniform float clock; varying vec2 u; varying vec3 wpos; varying float id; ${AIR}
    float puff(vec2 q){ float n=texture2D(grain,q*.16+id*7.+clock*.0012).r*.62+texture2D(grain,q*.47+id*3.).r*.38; return n*1.25-length(q*vec2(.86,q.y<0.?1.25:1.))*.95+.18; }
    void main(){ float a=puff(u); if(a<.02) discard; float b=puff(u+vec2(-.10,.16)); vec3 c=mix(${glsl(0xa8bfe2)},${glsl(0xffffff)},smoothstep(-.28,.30,a-b+u.y*.22+.03)); c=mix(c,${glsl(0xffe9d6)},smoothstep(.0,.5,b)*.25*(1.-u.y));
      gl_FragColor=vec4(veil(c,wpos),smoothstep(.02,.34,a)*.96*smoothstep(10.,34.,distance(wpos,cameraPosition)));${OUT}}`, { transparent: true, depthWrite: false }), 5);
}
// 光：珠子的光晕（rows 第五个数是颜色的编号）；大的一圈是四十九重宝宫顶上的光，往右旋
const GLOW = [0xffe6b4, 0xc6d6f4, 0xf6d6c8, 0xcfeae0, 0xffffff];
export function glows(rows, make) {
  const g = cards(rows.map((r) => r.slice(0, 4)), 4, true); g.setAttribute('tint', new T.InstancedBufferAttribute(Float32Array.from(rows.flatMap((r) => rgb(GLOW[r[4] ?? 0]))), 3));
  return mesh('glows', g, make('glows', `attribute vec4 at; attribute vec3 tint; varying vec2 u; varying vec3 c; varying float big; uniform float clock; void main(){ u=position.xy; c=tint; big=step(30.,at.w); vec4 v=viewMatrix*vec4(at.xyz,1.); v.xy+=u*at.w*(1.+.06*sin(clock*1.1+at.x+at.z)); v.xyz*=1.-min(.5,at.w*.25/length(v.xyz))*(1.-big); gl_Position=projectionMatrix*v; }`,
    `varying vec2 u; varying vec3 c; varying float big; uniform float clock; uniform sampler2D grain; void main(){ float r=length(u); if(r>1.) discard; float a=pow(1.-r,2.4)*.50; vec3 q=c;
      if(big>.5){ float t=atan(u.y,u.x)/6.2832; float ray=texture2D(grain,vec2(t*2.+r*.12-clock*.004,.3)).r; a=pow(1.-r,1.6)*.24*(.35+1.1*ray)+.055*pow(max(0.,1.-abs(r-.56)*7.),2.)+.035*pow(max(0.,1.-abs(r-.8)*7.),2.); q=mix(c,.86+.14*cos(vec3(.3,2.2,4.1)+r*10.),smoothstep(.35,.7,r)); }
      gl_FragColor=vec4(q*a,1.); }`, { transparent: true, depthWrite: false, blending: T.AdditiveBlending }), 6);
}
// 天花：绕着访客这一带慢慢落（花德「身雨眾花」；龙王雨七宝树也落花）
export function petals(n, make) {
  seedAt(71); return mesh('petals', cards(Array.from({ length: n }, () => [rnd(), rnd(), rnd(), rnd()])), make('petals', `attribute vec4 at; uniform float clock; uniform vec4 peek; varying vec3 col,wpos; varying vec2 u; void main(){ u=position.xy; float a=at.w*40.+clock*(.7+at.x),h=fract(at.y-clock*(.012+.010*at.w)); vec3 q=vec3(position.x*.62,position.y,0.)*.10*(1.+at.w); q.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xy; q.yz=mat2(cos(a*.7),sin(a*.7),-sin(a*.7),cos(a*.7))*q.yz;
      vec2 c=mod(vec2(at.x,at.z)*90.-peek.xz+45.,90.)-45.+peek.xz; wpos=vec3(c.x+sin(clock*.3+at.w*30.)*1.4,peek.y-3.+h*26.,c.y)+q; col=mix(mix(${glsl(0xf0c6bf)},${glsl(0xffffff)},step(.35,at.w)),${glsl(0xffd980)},step(.8,at.w)); gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`,
    `varying vec3 col,wpos; varying vec2 u; ${AIR} void main(){ if(length(u*vec2(1.+.4*u.y,1.))>.95) discard; gl_FragColor=vec4(veil(col*(.86+.2*u.y),wpos),1.);${OUT}}`));
}
// 香云：绕着宝宫七圈，一圈比一圈高（香音「其香如雲，作百寶色遶宮七匝」）
export function incense(make, low) {
  const P = [], F = [], idx = [], turns = 7, n = low ? 150 : 260;
  for (let i = 0; i <= n; i++) for (let j = 0; j < 2; j++) { P.push(i / n, j, 0); F.push(i / n * turns, j); }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('flow', new T.Float32BufferAttribute(F, 2)); g.setIndex(idx);
  return mesh('incense', g, make('incense', `attribute vec2 flow; varying vec2 u; varying vec3 wpos; uniform float clock; void main(){ u=flow; float k=position.x,a=k*${f4(TAU * turns)}+clock*.02,r=mix(${f2(WALL_OUT - 14)},20.,k)+3.*sin(a*3.+clock*.2),y=mix(40.,96.,k)+2.4*sin(a*2.+clock*.3); wpos=vec3(${f2(PALACE.x)}+cos(a)*r,y+(position.y-.5)*mix(7.,3.4,k),${f2(PALACE.z)}+sin(a)*r); gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`,
    `varying vec2 u; varying vec3 wpos; uniform float clock; uniform sampler2D grain; ${AIR} void main(){ float s=texture2D(grain,vec2(u.x*1.6-clock*.006,u.y*.22)).r*.6+texture2D(grain,vec2(u.x*4.3-clock*.011,u.y*.5+.3)).r*.4,x=abs(u.y-.5)*2.,a=smoothstep(.36,.72,s)*(1.-smoothstep(.2,1.,x+(s-.5)*.6));
      vec3 c=mix(.62+.38*cos(vec3(0.,2.1,4.2)+u.x*5.2+s*3.),vec3(1.),.42); gl_FragColor=vec4(veil(c,wpos),a*.62*smoothstep(0.,.3,u.x)*(1.-smoothstep(6.6,7.,u.x)));${OUT}}`, { transparent: true, depthWrite: false }), 4);
}
