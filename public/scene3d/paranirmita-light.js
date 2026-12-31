// 静山寺 · 他化自在天的光、材质、天空、花地（paranirmita-scene.js 用）。天、光、远近的淡只写一份（AIR），近处和远景共用；不用阴影、不用环境贴图。
// 光：欲界六天里最亮，但不到全白（docs/sutra/light.md）。没有日月；这里的光从摩尼宝藏殿里出来（设计），朝着大殿的一面是暖的，背着的一面是淡紫的凉色，靠冷暖分出形体。
// 地：「處處遍有天花覆地」（正法念处经卷四十六）。花排成一圈圈的曼荼罗、白玉的宝路是设计。依据见 docs/sutra/places/paranirmita.md。
import * as T from '../vendor/three.module.min.js';
import { HALL, BOWL, LAKES, LAKE_R } from '../shared/paranirmita.js';
import { PEEK } from './near-far.js';
import { FIN_GLSL, FIN_UNPACK } from './finish.js';
import { rnd, seedAt, TAU } from './yama-forms.js';
import { glsl, OUT, HEAD, PLACE } from './tushita-light.js';

const f2 = (v) => (+v).toFixed(2), f4 = (v) => (+v).toFixed(4), at = (o) => `vec2(${f2(o[0] ?? o.x)},${f2(o[1] ?? o.z)})`;
export const CORE = [HALL.x, HALL.y + 26, HALL.z]; // 光从这里来
// 天：天边一线暖白，往上是晨光的淡青、琉璃蓝，天顶绀青；大殿的暖光衬在冷的天和冷的影子里。远景（backdrop.js）也用这一段
export const SKY = `vec3 heaven(vec3 d){ float h=d.y;
  vec3 c=mix(${glsl(0xf6f0e6)},${glsl(0xdbe3ee)},smoothstep(.0,.08,h)); c=mix(c,${glsl(0xaec6e2)},smoothstep(.05,.22,h)); c=mix(c,${glsl(0x6f95c9)},smoothstep(.16,.44,h)); c=mix(c,${glsl(0x2f4f94)},smoothstep(.40,1.,h));
  return mix(c,${glsl(0xf0e8de)},1.-smoothstep(-.10,.0,h)); }
`;
export const AIR = `const vec3 LAMP=vec3(-.44,.62,.65);
${SKY}
vec3 around(vec3 n){ return mix(${glsl(0xb9a8b4)}*.44,${glsl(0xcfdcf8)}*.62,n.y*.5+.5); }
// 殿里和门道里：光最亮的地方
float inside(vec3 p){ vec2 q=abs(p.xz-${at(HALL)}); return (1.-smoothstep(24.,43.,max(max(q.x,q.y),length(q)*.92)))*(1.-smoothstep(25.,31.,p.y-${f2(HALL.y)})); }
vec3 veil(vec3 c,vec3 p){ vec3 v=p-cameraPosition; float d=length(v); v/=d; return mix(c,heaven(vec3(v.x,clamp(v.y,.0,.14),v.z)),(1.-exp(-pow(d*.00112,1.7)))*.92); }
// 大殿的光照到这里有多少：xyz 方向，w 强弱。殿自己不算（光在它里面）
vec4 core(vec3 p){ vec3 v=vec3(${CORE.map(f2).join()})-p; float r=length(v.xz); return vec4(normalize(v),smoothstep(46.,66.,r)/(1.+pow(r/150.,2.))); }
vec3 mirror(vec3 r){ float h=r.y,t=atan(r.z,r.x),row=.5+.5*sin(t*8.+2.*sin(t*2.)); vec3 c=heaven(vec3(r.x,abs(h),r.z)); c=mix(c,dot(c,vec3(.3,.5,.2))*vec3(1.16,1.02,.84),.6);
  c=mix(c,${glsl(0x8a5c38)},smoothstep(-.03,.02,h)*(1.-smoothstep(.07+.10*row,.12+.10*row,h))*.6); c=mix(c,${glsl(0xd9a878)}*.8,1.-smoothstep(-.12,.0,h)); float k=dot(r,LAMP);
  return c+${glsl(0xfff0d4)}*(3.*smoothstep(.93,.985,k)+.5*smoothstep(.6,.95,k)); }
`;
const LINE = 'float line(float d,float w){ float f=fwidth(d)+1e-4; return (1.-smoothstep(w,w+f*1.5,abs(d)))*min(1.,w*3./f); }\n';
// 地面的高低：和 shared/paranirmita.js 的 heightAt 同一条式子
const e = .2, k1 = 1 / (1 - e);
const LAND = `float ease(float t){ return t<=0.?0.:t>=1.?1.:t<${f4(e)}?${f4(k1 / (2 * e))}*t*t:t>${f4(1 - e)}?1.-${f4(k1 / (2 * e))}*(1.-t)*(1.-t):${f4(k1)}*(t-${f4(e / 2)}); }
float landY(vec2 p){ float r=length(p-${at(HALL)}); return r<${f2(BOWL.low)}?${f2(HALL.y)}*ease((${f2(HALL.foot)}-r)/${f2(HALL.foot - HALL.flat)}):${f2(BOWL.y)}*ease((r-${f2(BOWL.low)})/${f2(BOWL.high - BOWL.low)}); }
`;
// 花地：在哪里是路（x：离路边多远，路里是负的），是什么颜色的花（band）
const CARPET = `${LAND}
float road(vec2 p){ vec2 q=p-${at(HALL)},a=abs(q); float r=length(q),d=min(q.y>0.?a.x-10.:max(a.x-7.,r-139.),max(a.y-7.,r-139.)); d=min(d,abs(r-112.)-4.); d=min(d,r-60.); ${LAKES.map((l) => `d=min(d,length(p-${at(l)})-${f2(LAKE_R + 3.4)});`).join(' ')} return d; }
const vec3 F0=${glsl(0xfaf0dc)},F1=${glsl(0xe9b765)},F2=${glsl(0xb84459)},F3=${glsl(0x5f74bb)},F4=${glsl(0xeeb3aa)},F5=${glsl(0x9fc3b4)};
vec3 hue(float i){ return i<.5?F0:i<1.5?F4:i<2.5?F1:i<3.5?F3:i<4.5?F5:F2; }
vec3 mate(float i){ return i<.5?F1:i>2.5&&i<4.5?F0:i<1.5?F0:F4; } // 一片花里零星夹着的另一种，同一个调子
// 曼荼罗：以宝藏殿为心，一重一重的莲瓣。每一重一圈瓣，瓣里还有一层小瓣；重和重之间一圈环道。xy：花的颜色编号（+.5）、离镶边多远
// 每一重：瓣脚的半径、瓣长、几瓣、（瓣、瓣心、底）三种颜色
vec2 mandala(vec2 p){ vec2 q=p-${at(HALL)}; float r=length(q),a=atan(q.x,q.y),k=r<116.?0.:r<152.?1.:floor((r-152.)/38.)+2.,m=mod(k,2.); // 从正南量，瓣尖对着四条大道之间
  float R=k<.5?65.:k<1.5?119.:155.+38.*(k-2.),h=k<.5?30.:k<1.5?25.:27.,n=k<.5?16.:k<1.5?24.:24.+8.*(k-1.); vec3 c=k<.5?vec3(1.,0.,3.):k<1.5?vec3(0.,2.,4.):m<.5?vec3(3.,0.,0.):vec3(5.,1.,4.);
  float x=fract(a*n/${f4(TAU)})*2.-1.,w=abs(x),s=1.-pow(w,2.4),e=R+h*s,g=h*2.4*pow(w,1.4)*n/${f4(TAU / 2)}/r,d=(r-e)/sqrt(1.+g*g); // d：离瓣边多远，瓣里是负的
  float H=h*.62+7.,e2=R-7.+H*(1.-pow(w*1.3,2.2)),g2=H*2.86*pow(w*1.3,1.2)*n/${f4(TAU / 2)}/r,d2=(r-e2)/sqrt(1.+g2*g2); // 里面的小瓣：瓣脚收进环道底下，不横着切断；镶边细一些
  float ring=k<1.5?1e3:abs(r-(152.+38.*(k-2.))); if(k>1.5) ring=min(ring,abs(r-(152.+38.*(k-1.)))); else if(k>.5) ring=152.-r;
  return vec2((r<e2?c.y:d<0.?c.x:c.z)+.5,min(min(abs(d),ring),d<0.?abs(d2)+.35:1e3)); }
float band(vec2 p){ return mandala(p).x; }
// 离花地的边多远：大道、环路、殿前的台，再加莲瓣的镶边（半宽 .7）
float edge(vec2 p,float w){ float r=length(p-${at(HALL)}); return min(road(p),mandala(p).y-w); }
`;

export function materials(uniforms, low) {
  const make = (name, vert, frag, { extra = {}, ...rest } = {}) => { const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...uniforms, ...extra }, vertexShader: vert, fragmentShader: (low ? '#define FIN_LOW\n' : '') + frag, ...rest }); m.name = name; return m; };
  // 宝石、金银、花瓣合用一个（shine 和兜率天一样：1 金银、.5 宝石、0 花瓣、.62 刻莲花；加 2 的照每一件自己的颜色染；颜色超过 1 的自己发光）
  // PLAIN 远处用的，没有刻纹；SWAY 垂着的会轻轻晃；FLAP 蜂的翅；GIFT 送过来的，刚到的时候边上一线金光
  const jewel = (name, ...defs) => { const d = defs.map((v) => `#define ${v}\n`).join(''); return make(name, `${d}attribute float shine; varying vec3 col,lp,ln; varying float fo,kd; ${HEAD}
    ${FIN_UNPACK}void main(){ vec3 p=position,n=normal; lp=position; ln=normal; col=color; float sh=shine; fo=finUnpack(sh,4.); kd=sh>1.5?sh-2.:sh; if(kd<.8&&max(color.r,max(color.g,color.b))<=1.) col*=pow(vec3(fo),vec3(.8,1.,1.1)); // 金银的凹处在像素里算，别的照旧乘进颜色
      #ifdef USE_INSTANCING_COLOR
        if(sh>1.5) col*=instanceColor;
      #endif
      #ifdef USE_INSTANCING
        float ph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.3;
        #ifdef SWAY
          p.z+=sin(clock*.7+ph+p.x*.25)*.05*(-p.y); p.y+=sin(clock*.5+ph+p.x*.4)*.012*(-p.y);
        #endif
        #ifdef FLAP
          p.y+=abs(p.x)*sin(clock*31.+ph*9.)*.9;
        #endif
      #endif
      ${PLACE}
      #if defined(USE_INSTANCING)&&!defined(GIFT)
        col*=.94+.12*fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43.7);
      #endif
    }`, `${d}#define FIN_CAST\n#define FIN_GILT vec3(1.2,.685,.21)\n#define FIN_EARTH vec3(.48,.31,.17)\nvarying vec3 col,lp,ln; varying float fo,kd; ${HEAD}${FIN_GLSL}${AIR}
    void main(){
      #ifndef WHOLE
        if(wpos.y>peek.y-1.7){ ${PEEK} }
      #endif
      vec3 V=normalize(cameraPosition-wpos),N=normalize(nrm); if(dot(N,V)<0.) N=-N; float dist=distance(cameraPosition,wpos);
      float lamp=max(0.,max(col.r,max(col.g,col.b))-1.02),metal=smoothstep(.75,.95,kd),soft=1.-smoothstep(.1,.4,kd),gem=1.-max(metal,soft); finOpen=mix(mix(fo,1.,.2*metal),1.,step(.001,lamp)); finFace=N; vec3 c0=col;
      { float tile=step(.55,kd)*step(kd,.57); if(tile>.0){ vec2 q=vec2(lp.z*.9,atan(lp.y-13.,lp.x)*11.); q.x+=.5*mod(floor(q.y),2.); float x=fract(q.x)*2.-1.,y=fract(q.y),e=y-(1.-pow(max(0.,1.-x*x),.5))*.8,w=fwidth(q.y)*1.4+.03; vec3 a=mix(${glsl(0xc48d78)},${glsl(0xf0cdb6)},smoothstep(.0,.8,e)); a=mix(a,${glsl(0xa87468)},1.-smoothstep(-w,w,e)); a=mix(a,${glsl(0xe2ab58)},(1.-smoothstep(.05,.05+w,abs(e-.07)))*min(1.,.2/w)); c0=mix(a,c0,smoothstep(.35,1.2,w)); } } // 拱顶铺莲瓣瓦
      { float jali=step(.515,kd)*step(kd,.545); if(jali>.0){ vec3 g=normalize(ln+1e-5); vec2 q=vec2(dot(lp.xz,normalize(vec2(g.z,-g.x)+1e-5)),lp.y)*.95; vec2 e=fract(q+.5)-.5,o=fract(q)-.5; float r=length(e),t=length(o),w=fwidth(q.x)+fwidth(q.y)+.012,a=atan(e.y,e.x),bar=max(1.-smoothstep(.035,.035+w,abs(r-.44)),max(1.-smoothstep(.035,.035+w,abs(t-.44)),1.-smoothstep(-w,w,r-.20*(.7+.3*cos(a*8.))))); bar*=min(1.,.22/w); c0=mix(c0*(1.-.12*smoothstep(.3,.9,w)),${glsl(0xe9cfae)}*.62,bar); lamp*=1.-bar; } } // 亮着的窗：莲花透格
      #ifdef PLAIN
        finSort(col); if(metal>.5) c0=finCast(col,.58,.5); // 远处的金银照近处的平均
      #else
        float pale=smoothstep(.5,.75,min(col.r,min(col.g,col.b))/max(max(col.r,col.g),max(col.b,.01)));
        c0=mix(finTone(c0,wpos),c0,min(1.,soft+step(.515,kd)*step(kd,.57)+step(.001,lamp)+pale*gem*.86+smoothstep(120.,340.,dist)*(1.-metal)));
        #ifndef FIN_LOW
          N=finTurn(N,(.05+.25*metal)*(1.-soft)*(1.-smoothstep(30.,120.,dist)));
          { float cut=step(.58,kd)*step(kd,.7)*(1.-smoothstep(26.,64.,dist)); if(cut>.0){ vec3 g=normalize(ln); vec2 q=vec2(dot(lp.xz,normalize(vec2(g.z,-g.x)+1e-5)),lp.y)/1.5,e=vec2(fract(q.x+.5),fract(q.y))-.5; float r=length(e),a=atan(e.y,e.x),pt=.36*(.76+.24*cos(a*8.)),w=.02+fwidth(q.y)*1.5;
            float hi=(1.-smoothstep(-w,w,r-pt))*(.45+1.6*r)*(1.-.5*smoothstep(.75,1.,abs(sin(a*4.))))+.7*(1.-smoothstep(.06,.06+w,r))+.6*(1.-smoothstep(.014,.014+w,abs(r-.43)))+.8*(1.-smoothstep(.10,.10+w,1.-abs(e.x)-abs(e.y)));
            N=mix(N,finCarve(N,wpos,hi*.04),cut); c0*=1.-cut*.32*(1.-clamp(hi,0.,1.)); } }
        #endif
      #endif
      vec3 R=reflect(-V,N); vec4 H=core(wpos); float nv=max(dot(N,V),0.),fr=pow(1.-nv,4.),nl=dot(N,LAMP),key=max(nl*.86+.14,0.),hot=pow(max(dot(R,LAMP),0.),mix(26.,60.,metal)),warm=max(dot(N,H.xyz)*.8+.2,0.)*H.w;
      vec3 c; if(metal>.5) c=finMetal(c0,N,V,finMirror(heaven(vec3(R.x,max(R.y,.02),R.z)),R,finRough),around(N),vec3(1.28,1.12,.86),LAMP)+c0*(${glsl(0xffcf8c)}*warm*.55+${glsl(0xffd9a2)}*inside(wpos)*.2+pow(max(dot(R,H.xyz),0.),10.)*H.w*1.1)*mix(.4,1.,finOpen); // 金银：和高精度件同一套（finish.js），再加大殿照过来的光
      else c=c0*(around(N)+${glsl(0xfff3e0)}*key*.84+${glsl(0xffcf8c)}*warm*.52+${glsl(0xffd9a2)}*inside(wpos)*.52);
      if(gem>0.) c+=gem*(c0*.09+(mirror(R)*(.035+.36*fr)+hot*.26)*mix(.35,1.,fo)); c+=soft*c0*(.10+.34*max(0.,-nl)+.24*pow(1.-nv,2.))+c0*lamp*1.5;
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`, { vertexColors: true }); };

  // 地：近看一朵一朵，远看一圈一圈；路是白玉，嵌金线和莲
  const flowers = `
    // 一层花：每格一朵，瓣数、转角、大小各不同。xyz 颜色，w 有没有
    vec4 heads(vec2 p,float s,float seed){ vec2 q=mat2(.8,.6,-.6,.8)*p/s,i=floor(q),f=q-i; vec4 h=texture2D(grain,(i+seed)*.03717+.5/256.); float e=band(mat2(.8,-.6,.6,.8)*(i+.5)*s)+0.; vec3 tint=mix(hue(floor(e)),mate(floor(e)),step(.82,fract(h.g*13.7+h.r*3.3))); vec2 j=vec2(h.r,fract(h.r*7.31+h.g*3.7)); vec2 o=f-(.40+.20*j); float a=atan(o.y,o.x)+j.x*6.28,n=j.y>.5?5.:8.,l=length(o)/(.38+.10*j.y),pt=.72+.28*cos(a*n),w=fwidth(l)*1.2+.03;
      float in1=1.-smoothstep(pt-w,pt+w,l),heart=1.-smoothstep(.2,.2+w,l); vec3 c=tint*(.62+.5*l)*(.86+.3*j.x); c=mix(c,${glsl(0xffd27a)},heart); return vec4(c*(.8+.35*smoothstep(-.5,.5,dot(o,vec2(-.6,-.7)))),in1); }
  `;
  const ground = make('ground', `${HEAD} void main(){ vec3 p=position,n=normal; ${PLACE} }`, `${HEAD}${LINE}${AIR}${CARPET} uniform sampler2D foot; ${flowers}
    vec3 jade(vec2 p,float d){ vec2 q=p-${at(HALL)}; float r=length(q),a=atan(q.x,q.y),ring=step(abs(r-112.),4.)+step(r,60.)*step(${f2(HALL.front + 2)},r); // 环路和殿前的台照圆铺，大道照直铺
      vec2 u=ring>.5?vec2(a*r,r):(abs(q.x)<abs(q.y)?q.xy:q.yx); vec2 cell=u/vec2(3.,3.); cell.x+=.5*mod(floor(cell.y),2.); vec2 i=floor(cell),f=cell-i; float n=texture2D(grain,i*.0731).r,v=texture2D(grain,p*.043).r;
      vec3 c=mix(${glsl(0xeaddc6)},${glsl(0xd3b9a2)},n)*(.64+.34*v); float g=min(min(f.x,1.-f.x),min(f.y,1.-f.y)); c=mix(c,${glsl(0xb98035)},line(g,.007)*.7); { vec2 k=min(f,1.-f); float z=k.x+k.y,w=fwidth(z)+.004; c=mix(c,${glsl(0x3b4a86)},(1.-smoothstep(.085,.085+w,z))*.85); c=mix(c,${glsl(0xe0b060)},(1.-smoothstep(.045,.045+w,z))); } c*=.90+.12*smoothstep(.0,.05,g);
      vec2 m=vec2(u.x,mod(u.y,16.)-8.); if(ring>.5) m=vec2(mod(a*r,${f2(112 * TAU / 44)})-${f2(112 * TAU / 88)},r-(r>90.?112.:53.)); float l=length(m),b=atan(m.y,m.x),pt=cos(b*8.); // 莲花：八瓣两重、一圈珠
      float big=(1.-smoothstep(2.9,2.96+fwidth(l),l)); vec3 k=mix(${glsl(0x3b4a86)},${glsl(0xf7ead2)},1.-smoothstep(-.06,.06,l-2.35-.35*pt)); k=mix(k,${glsl(0xb84a5e)},1.-smoothstep(-.05,.05,l-1.5-.28*cos(b*8.+3.14))); k=mix(k,${glsl(0xf3cf86)},1.-smoothstep(-.04,.04,l-.62)); k=mix(k,${glsl(0xc98d3c)},line(l-2.9,.09)+line(l-.66,.05)); c=mix(c,k,big*.92);
      float e=-d; c=mix(c,${glsl(0x3b4a86)},smoothstep(.3,.36,e)*(1.-smoothstep(1.1,1.16,e))*.9); c=mix(c,${glsl(0xcf9440)},line(e-.24,.1)+line(e-1.2,.07)); return c; }
    vec3 hallFloor(vec2 q){ float r=length(q),a=atan(q.x,q.y); vec3 c=mix(${glsl(0xf0dfc2)},${glsl(0xcfa988)},texture2D(grain,q*.05).r*.55); // 殿里：十方的「下」，嵌在地上的一朵大莲
      for(int i=0;i<4;i++){ float fi=float(i),R=21.5-fi*3.6,n=32.-fi*6.,x=abs(fract(a*n/${f4(TAU)}+.5*mod(fi,2.))-.5)*2.,edge=R-2.6*pow(x,2.2); float in1=1.-smoothstep(-.05,.05,r-edge); vec3 t=i==0?${glsl(0x3b4a86)}:i==1?${glsl(0xf7ead2)}:i==2?${glsl(0xb84a5e)}:${glsl(0xf6d9a0)}; t*=.72+.4*smoothstep(R-4.,R,r); c=mix(c,t,in1); c=mix(c,${glsl(0xcf9440)},line(r-edge,.07)*step(${f2(6)},r)); }
      vec2 w=abs(q); float gate=step(${f2(HALL.room - .6)},r); vec2 u=w.x<w.y?q.xy:q.yx; vec3 g=mix(${glsl(0xeaddc6)},${glsl(0xcf9440)},line(fract(u.y/3.2)-.5,.02)); g=mix(g,${glsl(0x3b4a86)},line(abs(u.x)-5.6,.35)); return mix(c,g,gate); }
    void main(){ vec2 p=wpos.xz,q=p-${at(HALL)}; float dist=distance(cameraPosition,wpos),d=road(p),r=length(q); vec3 N=normalize(nrm),V=normalize(cameraPosition-wpos),c; float glossy=0.;
      vec2 md=mandala(p); float i=floor(md.x),n=texture2D(grain,p*.021).r,n2=texture2D(grain,p*.11).r; vec3 tint=mix(hue(i),mate(i),.10+.14*smoothstep(.4,.7,n2)); float trim=md.y-max(.7,fwidth(p.x)+fwidth(p.y)); // 镶边：远看也不细到断
      if(d<0.){ // 路
        c=r<${f2(HALL.front + 2)}?hallFloor(q):jade(p,d); glossy=1.; }
      else { vec3 leaf=mix(${glsl(0x3a6a4c)},${glsl(0x6d9455)},n2); vec4 h=heads(p,.92,3.),h2=heads(p,.57,11.),h3=heads(p,2.3,23.); float far=max(smoothstep(.05,.30,fwidth(p.x)+fwidth(p.y)),smoothstep(12.,30.,dist)*.9);
        c=leaf*.8; c=mix(c,h2.rgb,h2.a*.95); c=mix(c,h.rgb,h.a); c=mix(c,mix(leaf,tint,.76)*(.90+.18*n),far); c=mix(c,h3.rgb,h3.a*.42*smoothstep(.03,.10,fwidth(p.x)+fwidth(p.y))*(1.-smoothstep(.35,.9,fwidth(p.x)+fwidth(p.y))));
        c*=.8+.2*smoothstep(0.,.7,min(d,trim));
        float t=fwidth(trim)+.01; vec3 rim=mix(${glsl(0xf0e2ca)},${glsl(0xd09a44)},smoothstep(-.34-t,-.34+t,trim)); c=mix(rim,c,smoothstep(-t,t,trim)); } // 莲瓣的镶边：中间白玉，两边一线金
      vec4 H=core(wpos); float lane=min(abs(q.x),abs(q.y)); // 门里出来的光，铺在四条路上
      float spill=exp(-lane*lane/90.)*smoothstep(20.,44.,r)*exp(-max(0.,r-48.)/34.);
      vec3 L=around(N)*.94+${glsl(0xffeed0)}*max(dot(N,LAMP),0.)*.52+${glsl(0xffcf8c)}*(max(dot(N,H.xyz)*.7+.3,0.)*H.w*.62+spill*.75)+inside(wpos)*${glsl(0xffd9a2)}*.62;
      vec2 dim=texture2D(foot,(p+vec2(256.))/512.).rg; float shut=dim.r; c*=L*mix(vec3(1.),vec3(.18,.155,.165),shut*.75)*mix(vec3(1.),${glsl(0xa294b0)},dim.g);
      vec3 R=reflect(-V,N); float fr=pow(1.-max(dot(N,V),0.),4.); R.xz+=(n2-.5)*.10; c+=glossy*(1.-shut*.8)*(1.-dim.g*.4)*mirror(normalize(R))*(.05+.36*fr)*(r<${f2(HALL.front)}?.5:1.);
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`, { extra: { foot: { value: null } } });

  // 身边的花：一片格子跟着访客走，落在哪一格就长哪一种颜色；路上没有
  const carpet = (cells, step) => make('flowers', `attribute float shine; attribute vec2 cell; varying vec3 col; varying float sh; ${HEAD}${CARPET}
    void main(){ float n=${f2(cells)},s=${f2(step)}; vec2 g=cell+n*floor((peek.xz/s-cell)/n+.5),h=fract(sin(vec2(dot(g,vec2(12.9898,78.233)),dot(g,vec2(39.346,11.135))))*43758.5453); vec2 c=(g+.15+.7*h)*s; float d=length(c-peek.xz),k=(.62+.5*h.x)*(1.-smoothstep(n*s*.36,n*s*.49,d))*smoothstep(.1,.5,edge(c,.7))*peek.w;
      float a=h.y*6.283,ca=cos(a),sa=sin(a); vec3 p=position*k; p.y*=.8+.7*h.y; p.x+=sin(clock*.9+c.x*.6+c.y*.4)*.05*p.y; p.xz=mat2(ca,sa,-sa,ca)*p.xz; vec2 near=c+p.xz-peek.xz; float push=1.-smoothstep(.25,.8,length(near)); p.y*=1.-.8*push; // 人站的地方花低下去
      wpos=vec3(c.x+p.x,landY(c)+p.y-.02,c.y+p.z); nrm=normalize(vec3(ca*normal.x-sa*normal.z,normal.y,sa*normal.x+ca*normal.z)); float i=floor(band(c));  vec3 t=mix(hue(i),mate(i),step(.82,fract(h.x*5.7))); sh=smoothstep(.0,.2,p.y); col=shine>1.5?mix(color*t,color*${glsl(0xfff4e2)},smoothstep(.10,.27,length(position.xz))*.42):color; gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`,
    `varying vec3 col; varying float sh; ${HEAD}${AIR} void main(){ vec3 V=normalize(cameraPosition-wpos),N=normalize(nrm); if(dot(N,V)<0.) N=-N; vec4 H=core(wpos); float nl=dot(N,LAMP); vec3 c=col*(.5+.5*sh)*(around(N)+${glsl(0xffeed0)}*max(nl*.6+.4,0.)*.6+${glsl(0xffcf8c)}*max(dot(N,H.xyz)*.6+.4,0.)*H.w*.6); c+=col*.18*pow(1.-max(dot(N,V),0.),2.);
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`, { vertexColors: true });

  const water = make('water', `${HEAD} void main(){ vec3 p=position,n=vec3(0.,1.,0.); ${PLACE} }`, `${HEAD}${AIR} void main(){ vec2 p=wpos.xz; vec2 g=texture2D(grain,p*.055+clock*.006).rg+texture2D(grain,p*.13-clock*.009).gr-1.; vec3 V=normalize(cameraPosition-wpos),N=normalize(vec3(g.x*.09,1.,g.y*.09)),R=reflect(-V,N); float fr=.06+.94*pow(1.-max(dot(N,V),0.),4.);
      vec3 to=normalize(vec3(${CORE.map(f2).join()})-wpos); vec3 deep=mix(${glsl(0x1f3f6a)},${glsl(0x4d8c9c)},.5+g.x); vec3 c=deep*.62+heaven(vec3(R.x,abs(R.y),R.z))*(fr*.72+.04)+${glsl(0xffd9a0)}*(1.6*pow(max(dot(R,to),0.),24.)+.25*pow(max(dot(R,to),0.),4.)); gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`);
  return { make, gem: jewel('jewel'), plain: jewel('jewel-far', 'PLAIN', 'WHOLE'), whole: jewel('jewel-whole', 'WHOLE'), // WHOLE：没有 discard。远处的不会挡在镜头和人之间，一直用；近处的没挡着时用（holes.js）
     sway: jewel('sway', 'PLAIN', 'SWAY'), bee: jewel('bee', 'PLAIN', 'FLAP'), gift: jewel('gift', 'PLAIN', 'GIFT'), ground, carpet, water };
}

// 天：殿后面散开一轮光芒（设计），一直正对着大殿。最先画，后面都盖在它上面
export function dome(make) {
  const m = new T.Mesh(new T.SphereGeometry(300, 24, 16), make('sky', 'varying vec3 ray; void main(){ ray=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position.z=0.; }', `varying vec3 ray; uniform sampler2D grain; uniform float clock; ${AIR}
    void main(){ vec3 d=normalize(ray),c=heaven(d),v=vec3(${f2(HALL.x)},${f2(HALL.y + 54)},${f2(HALL.z)})-cameraPosition; float t=clock*.0008,near=smoothstep(50.,130.,length(v)); v=normalize(v);
      if(d.y>.0){ vec2 q=d.xz/(d.y+.25); float a=texture2D(grain,q*vec2(.045,.13)+t).r*.62+texture2D(grain,q*vec2(.17,.41)-t).r*.38; c=mix(c,${glsl(0xfaf1ec)},smoothstep(.5,.86,a)*.5*smoothstep(.03,.22,d.y)*(1.-smoothstep(.5,.95,d.y))); }
      vec3 s=normalize(cross(v,vec3(0.,1.,0.))),u=cross(s,v); float x=dot(d,s),y=dot(d,u),r=length(vec2(x,y)),a=atan(y,x),front=step(0.,dot(d,v))*near; // 一轮：里面一圈亮，外面一道一道
      float rays=pow(.5+.5*cos(a*24.+.4*sin(clock*.05)),3.)*.6+.4*pow(.5+.5*cos(a*56.-clock*.03),2.),halo=exp(-r*r*9.)*.42+line2(r-.47,.010)*.30+line2(r-.52,.004)*.3; c+=front*${glsl(0xffdfa8)}*(halo+rays*exp(-pow(r*2.1,2.))*.34*smoothstep(.12,.3,r)*step(-.02,d.y));
      gl_FragColor=vec4(c,1.);${OUT}}`.replace('void main(){ vec3 d', 'float line2(float d,float w){ return exp(-d*d/(w*w)); }\n    void main(){ vec3 d'), { side: T.BackSide, depthWrite: false, depthTest: false }));
  m.name = 'sky'; m.renderOrder = -10; m.frustumCulled = false; return m;
}
const card = (n) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; return g; };
const mesh = (name, g, m, order) => { const o = new T.Mesh(g, m); o.name = name; o.frustumCulled = false; o.renderOrder = order; return o; };
// 光晕：rows = [x, y, z, 大小]。前面固定的一批（殿门、珠子），后面 extra 个每一格改位置（送过来的宝物拖着的光）
export function glows(rows, extra, make) {
  const g = card(rows.length + extra), a = new T.InstancedBufferAttribute(new Float32Array((rows.length + extra) * 4), 4).setUsage(T.DynamicDrawUsage); rows.forEach((r, i) => a.setXYZW(i, ...r)); g.setAttribute('at', a);
  const o = mesh('glows', g, make('glows', 'attribute vec4 at; varying vec2 u; uniform float clock; void main(){ u=position.xy; vec4 v=viewMatrix*vec4(at.xyz,1.); v.xy+=u*at.w*(1.+.05*sin(clock*.9+at.x)); v.xyz*=1.-min(.5,at.w*.25/length(v.xyz)); gl_Position=projectionMatrix*v; }',
    `varying vec2 u; void main(){ float r=length(u); if(r>1.) discard; gl_FragColor=vec4(${glsl(0xffdca4)}*pow(1.-r,2.4)*.42,1.); }`, { transparent: true, depthWrite: false, blending: T.AdditiveBlending }), 7); o.userData.fixed = rows.length; return o;
}
// 天花：绕着访客慢慢落
export function petals(n, make) {
  seedAt(71); const g = card(n); g.setAttribute('at', new T.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => rnd()), 4));
  return mesh('petals', g, make('petals', `attribute vec4 at; uniform float clock; uniform vec4 peek; varying vec3 col,wpos; varying vec2 u; void main(){ u=position.xy; float a=at.w*40.+clock*(.7+at.x),h=fract(at.y-clock*(.011+.010*at.w)); vec3 q=vec3(position.x*.62,position.y,0.)*.11*(1.+at.w); q.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xy; q.yz=mat2(cos(a*.7),sin(a*.7),-sin(a*.7),cos(a*.7))*q.yz;
      vec2 c=mod(vec2(at.x,at.z)*80.-peek.xz+40.,80.)-40.+peek.xz; wpos=vec3(c.x+sin(clock*.3+at.w*30.)*1.4,peek.y-3.+h*24.,c.y)+q; col=at.w<.4?${glsl(0xfff2dc)}:at.w<.65?${glsl(0xe59a3c)}:at.w<.85?${glsl(0xc2475c)}:${glsl(0xf0b8a8)}; gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`,
    `varying vec3 col,wpos; varying vec2 u; ${AIR} void main(){ if(length(u*vec2(1.+.4*u.y,1.))>.95) discard; gl_FragColor=vec4(veil(col*(.84+.22*u.y),wpos),1.);${OUT}}`), 0);
}
