// 静山寺 · 净琉璃世界的光、天、材质（vaidurya-scene.js 用）。
// 经（T450 第二大愿）：「身如琉璃，內外明徹，淨無瑕穢，光明廣大，功德巍巍，身善安住，焰網莊嚴，過於日月」——主光从中台的座上往外照，没有太阳、月亮；天清、地透、宝自己有光。颜色和地里看得到多深是设计。
import * as T from '../vendor/three.module.min.js';
import { HALO, SUN, MOON, AVENUE, RING, ROAD, FAR } from '../shared/vaidurya.js';
import { rgb } from './yama-forms.js';
import { AREA } from './vaidurya-ground.js';

const f2 = (v) => (+v).toFixed(2), col = (hex, k = 1) => `vec3(${rgb(hex, k).map((v) => v.toFixed(4)).join()})`;
export const AIR = `
const vec3 SEAT=vec3(${f2(HALO.x)},${f2(HALO.y)},0.), SUNP=vec3(${f2(SUN.x)},7.,${f2(SUN.z)}), MOONP=vec3(${f2(MOON.x)},7.,${f2(MOON.z)});
vec3 heaven(vec3 d){ float h=max(d.y,0.); vec3 c=mix(${col(0xecfaf8)},${col(0xa9e2ec)},smoothstep(.0,.14,h)); c=mix(c,${col(0x66bfe6)},smoothstep(.08,.45,h)); return mix(c,${col(0x3b93d2)},smoothstep(.35,1.,h)); }
vec3 veil(vec3 c,vec3 p){ vec3 v=p-cameraPosition; float d=length(v); v/=d; return mix(c,heaven(vec3(v.x,max(v.y,.012),v.z)),(1.-exp(-pow(d/1050.,1.4)))*.97); }
// 三处的光照到 p、朝 N 的面上
vec3 lamps(vec3 p,vec3 N){ vec3 a=SEAT-p,b=SUNP-p,c=MOONP-p; float x=length(a),y=length(b),z=length(c);
  return ${col(0xfff3dc)}*max(0.,dot(N,a/x)*.65+.35)*1.05/(1.+x*x/2600.)+${col(0xff9a38)}*max(0.,dot(N,b/y)*.7+.3)*2.1/(1.+y*y/120.)+${col(0x9cc4ff)}*max(0.,dot(N,c/z)*.7+.3)*1.7/(1.+z*z/120.); }
`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const PLACE = `vec4 w=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
  mat3 im=mat3(instanceMatrix); vec3 sq=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])); w=instanceMatrix*w; n=im*(n/sq);
#endif
  w=modelMatrix*w; wpos=w.xyz; nrm=normalize(n); gl_Position=projectionMatrix*viewMatrix*w;`;

// 琉璃地：一大块一大块实心的琉璃拼的。往里折进去看，青色越深越浓，有天然的冰裂、晶面、金沙和光团；拼缝看得到厚薄，金绳嵌在槽里。面上照见城和人，每一块映得略差一点，没有波纹
const FLOOR = `
uniform sampler2D grain,mirrorMap,lightMap,crystal; uniform mat4 mirrorMat; uniform float mirrorOn; varying vec3 wpos;
${AIR}
// 离最近的一道金绳多远：和 CORDS 同一张图，外加通往远城的主道
float cord(vec2 p){
  vec2 m=abs(mod(p+${f2(FAR / 2)},${f2(FAR)})-${f2(FAR / 2)}); float r=length(p), a=abs(m.y-${f2(AVENUE)}), b=abs(m.x-${f2(AVENUE)}); vec2 q=abs(p);
  if(q.x<20.&&q.y>39.&&q.y<61.) b=1e3; if(r<${f2(RING)}) a=b=1e3;
  float d=min(min(a,b),abs(r-${f2(RING)})); if(p.x<-68.&&q.y<60.) d=min(d,abs(q.y-${f2(ROAD)}));
  if(q.y<${f2(ROAD)}) d=min(d,min(abs(p.x+84.),abs(p.x+132.))); if(q.y<52.) d=min(d,abs(q.x-38.)); return d; }
float cloud(vec2 q){ return texture2D(grain,q).r; }
vec2 hash2(vec2 i){ return fract(sin(vec2(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3))))*43758.5); }
vec4 orbs(vec2 p,float cell,float seed){ vec2 q=p/cell+seed, i=floor(q), g=hash2(i); vec2 o=fract(q)-.32-.36*g; float s=.10+.10*g.x, e=dot(o,o)/(s*s); return vec4(mix(${col(0xc8fbff)},${col(0xfff0c0)},step(.66,g.y)),(exp(-e)+.5*exp(-e*9.))*step(.35,fract(g.x*5.+g.y*3.))); }
void main(){
  vec3 d=wpos-cameraPosition; float dist=length(d); d/=dist; vec3 r=refract(d,vec3(0.,1.,0.),1./1.52); vec2 slip=r.xz/-r.y; float nv=-d.y;
  vec2 fw=fwidth(wpos.xz)+1e-4; float fmax=max(fw.x,fw.y), near=1.-smoothstep(120.,420.,dist);
  vec2 lu=(wpos.xz-vec2(${f2(AREA.x0)},${f2(AREA.z0)}))/${f2(AREA.x1 - AREA.x0)}; vec4 lm=texture2D(lightMap,lu); vec2 in2=step(vec2(0.),lu)*step(lu,vec2(1.)); vec2 rim=smoothstep(vec2(0.),vec2(.08),min(lu,1.-lu)); lm=mix(vec4(1.),lm,in2.x*in2.y*rim.x*rim.y);
  float rs=length(wpos.xz-SEAT.xz), ru=length(wpos.xz-SUNP.xz), rm=length(wpos.xz-MOONP.xz);
  float seat=lm.r/(1.+rs*rs/900.), sun=lm.g/(1.+ru*ru/190.), moon=lm.b/(1.+rm*rm/190.);
  vec3 lamp=${col(0xfff3dc)}*seat*.75+${col(0xff9126)}*sun*1.5+${col(0xd5e6ff)}*moon*1.1;
  float c0=cloud(wpos.xz*.0043+.31), c1=cloud((wpos.xz+slip*3.)*.017);
  // 本色：斜着看浅青，低头看深青
  vec3 body=mix(${col(0x2f9fd0)},${col(0x0a4c9c)},smoothstep(.0,.8,nv)); body*=.86+.28*mix(c0,c1,.5);
  // 大块：横向 12 米、纵向 8 米，隔行错开；主道、道边正好落在缝上。sj 到缝多远（带正负）
  vec2 b=vec2(wpos.x/12.,(wpos.z-4.)/8.); b.x+=.5*mod(floor(b.y),2.); vec2 id=floor(b), h2=hash2(id+vec2(37.,11.)), sj=(fract(b+.5)-.5)*vec2(12.,8.), sk=sj+slip*.34, ja=fw*.9+.004;
  body*=mix(1.,.80+.38*h2.x,1.-smoothstep(3.,12.,fmax)); // 每一块深浅不同，远处也看得出是一块块拼的
  float nearer=1.-smoothstep(26.,80.,dist); vec2 c1u=(wpos.xz+slip*.22)*.13, c2u=mat2(.8,.6,-.6,.8)*(wpos.xz+slip*.9)*.075; vec4 v1=textureGrad(crystal,c1u+h2*.7,dFdx(c1u),dFdy(c1u)), v2=textureGrad(crystal,c2u+h2.yx,dFdx(c2u),dFdy(c2u)); // 每块错开取，斜率照没错开的算，缝上才不会出一串点
  body*=1.+((v1.g-.5)*.17+(v2.g-.5)*.12)*nearer; body+=${col(0xa8ecf4)}*(v1.r*.17+v2.r*.10+v1.b*.035*(1.-smoothstep(6.,24.,dist)))*nearer*(.55+.45*nv);
  vec4 o1=orbs(wpos.xz+slip*4.,7.,.3), o2=orbs(wpos.xz+slip*10.,13.,.7), o3=orbs(wpos.xz+slip*22.,27.,.1);
  body+=(o1.rgb*o1.a*.17+o2.rgb*o2.a*.20+o3.rgb*o3.a*.20)*(1.-smoothstep(35.,110.,dist))*(.3+.7*nv);
  // 座上的光穿过城门，在大道上铺出一条，把人往里引
  float lane=exp(-wpos.z*wpos.z/11.)*smoothstep(-150.,-62.,wpos.x)*(1.-smoothstep(-24.,-10.,wpos.x)); lamp+=${col(0xffefcc)}*lane*.42;
  body+=lamp*(${col(0x8fd8ee)}*.55+.14);
  #ifndef LOW
  // 金沙：细碎的金屑，成片地停在三个深浅
  if(dist<46.) for(int i=0;i<3;i++){
    float k=float(i), h=.15+1.1*k; vec2 at=wpos.xz+slip*h, q=mat2(cos(k+.5),sin(k+.5),-sin(k+.5),cos(k+.5))*at*(6.-1.5*k)+k*7.3, id=floor(q), g=hash2(id); float an=g.y*6.28, aa=fwidth(q.x)+.004, w0=.036+.10*g.x*g.x*g.x, w=max(w0,aa*.7);
    vec2 o=mat2(cos(an),sin(an),-sin(an),cos(an))*(fract(q)-.12-.76*g); float l=abs(o.x)+abs(o.y)*(1.4+1.6*g.x), band=smoothstep(.40,.66,cloud(at*.045+k*.37));
    float on=(1.-smoothstep(w,w+aa,l))*step(.45,fract(g.x*7.+g.y*13.))*band*min(1.,w0*w0/(w*w)*2.6)*(1.-.22*k)*(1.-smoothstep(18.,46.,dist)); body=mix(body,${col(0xffd573)}*(.65+.6*g.y),on); }
  #endif
  vec3 gold=${col(0xf6bb50)}; float deep=cord(wpos.xz+slip*2.6); body=mix(body,mix(gold,${col(0x8fe0ea)},.35),exp(-deep*deep*60.)*.07*near);
  // 拼缝：看得到缝里这一块的侧边（浅青的一条，宽窄跟着看的斜度），缝口一道细暗线、一道细亮边
  vec2 lap=abs(smoothstep(-ja,ja,sj)-smoothstep(-ja,ja,sk)), cut=(1.-smoothstep(vec2(.010),.010+ja,abs(sj)))*min(vec2(1.),.10/ja), rim2=(1.-smoothstep(vec2(.012),.012+ja,abs(sj-.03)))*min(vec2(1.),.10/ja); float seen=1.-smoothstep(70.,260.,dist);
  body=mix(body,body*.72+${col(0x7fe0dc)}*.24,max(lap.x,lap.y)*.55*seen); body*=1.-.55*max(cut.x,cut.y)*seen; body+=${col(0xd8fbff)}*max(rim2.x,rim2.y)*.22*seen;
  float cd=cord(wpos.xz), cf=min(fwidth(cd),fmax)+1e-4, top=(1.-smoothstep(.05,.05+cf*1.4,cd))*min(1.,.13/cf)*smoothstep(14.,34.,dist); body=mix(body,gold*(.62+.6*seat+.4*sun),top);
  // 金绳的槽：两边一道暗的槽壁，槽口磨过的亮边
  float ga=fmax*.8+.003, slot=smoothstep(.052-ga,.052,cd)*(1.-smoothstep(.105,.105+ga,cd)), lip=smoothstep(.105-ga,.108,cd)*(1.-smoothstep(.128,.128+ga,cd)), gn=1.-smoothstep(14.,34.,dist); body=mix(body,${col(0x06264c)},slot*.78*gn); body=mix(body,${col(0xc9f2f6)},lip*.42*gn);
  body*=mix(.42,1.,lm.a);
  vec3 R=reflect(d,vec3(0.,1.,0.)), sky=heaven(R); vec4 m=mirrorMat*vec4(wpos,1.); vec2 mu=m.xy/m.w+(h2-.5)*vec2(.0045,.003)*(1.-smoothstep(1.5,5.,fmax)); vec4 e=vec4(0.);
  if(mirrorOn>.5){ vec2 x=vec2(.7)/vec2(textureSize(mirrorMap,0)); e=.4*texture2D(mirrorMap,mu)+.15*(texture2D(mirrorMap,mu+x*vec2(1.,.4))+texture2D(mirrorMap,mu+x*vec2(-.4,1.))+texture2D(mirrorMap,mu-x*vec2(1.,.4))+texture2D(mirrorMap,mu-x*vec2(-.4,1.))); }
  sky=sky*(1.-e.a)+e.rgb; float fr=(.085+.56*pow(1.-nv,4.4))*mix(1.,.84+.32*h2.y,1.-smoothstep(3.,12.,fmax))*(1.-.75*slot*gn)*(1.-.5*max(cut.x,cut.y)*seen)*(1.-.10*v1.r*nearer);
  // 倒影也落在一块块石面上：每块明暗略不同，拼缝压在倒影上面，斜着看也是铺出来的地
  vec3 face=mix(body,sky*vec3(.90,.98,1.),fr*(1.-top*.7)); float jn=max(cut.x,cut.y)*seen*(1.-top);
  face*=1.+(h2.x-.5)*.20*(1.-smoothstep(3.,12.,fmax))+((v1.g-.5)*.07+(v2.g-.5)*.06)*nearer; face*=1.-.42*jn; face+=${col(0xe6ffff)}*max(rim2.x,rim2.y)*seen*.13*(1.-top);
  gl_FragColor=vec4(veil(face,wpos),1.);${OUT}
}`;

// 七宝合用一个。kd：0 宝石、1 金银、2 窗、3 瓦、4 自己发光、5 椽、6 檐口的瓦当、7 刻宝相花的版。ROUND：圆的阁，花纹绕着走；PLAIN：倒影、远城用，没有细纹
const JEWEL = `varying vec3 wpos,nrm,lp,ln,tint; varying float ao,kd; uniform sampler2D grain; ${AIR}
vec3 bump(vec3 n,vec3 p,float h){ vec3 x=dFdx(p),y=dFdy(p),a=cross(y,n),b=cross(n,x); float d=dot(x,a); return normalize(abs(d)*n-sign(d)*(dFdx(h)*a+dFdy(h)*b)); }
float shiny(vec3 R){ float h=R.y,t=atan(R.z,R.x); return mix(.36,1.36,smoothstep(-.40,.62,h))*(1.-.46*smoothstep(-.12,.02,h)*(1.-smoothstep(.10,.22+.05*sin(t*5.),h))); }
void main(){
  vec3 V=normalize(cameraPosition-wpos), N=normalize(nrm), c=tint; if(dot(N,V)<0.) N=-N; int k=int(kd+.5); float dist=distance(cameraPosition,wpos);
  vec3 n3=normalize(ln); bool side=abs(n3.x)>abs(n3.z);
  #ifdef ROUND
    float t=atan(lp.z,lp.x)*5.;
  #else
    float t=side?lp.z:lp.x;
  #endif
  float v=lp.y, ft=fwidth(t)+1e-4; if(ft>1.) ft=length(fwidth(wpos)); float nv0=max(dot(N,V),0.);
  if(k==4){ gl_FragColor=vec4(veil(c*(.78+.3*nv0),wpos),1.);${OUT} return; }
  if(k==2){ // 窗：里面是宝光，银的菱花格
    vec2 lean=vec2(dot(V,normalize(cross(vec3(0.,1.,0.),N)+1e-5)),V.y); vec3 g=c*.96;
    #ifndef PLAIN
      float a=texture2D(grain,(vec2(t,v)+lean*1.1)*.043+.2).r, b=texture2D(grain,(vec2(t,v)-lean*2.)*.021+.6).r; g=mix(g,${col(0xfff3cf)}*1.04,smoothstep(.5,.75,a)*.55); g=mix(g,c*${col(0xc4ecf4)}*1.05,smoothstep(.5,.75,b)*.5);
      vec2 q=vec2(t,v)/.46; float l=min(abs(fract(q.x+q.y)-.5),abs(fract(q.x-q.y)-.5)), f=ft/.46*1.4, w=.055, bar=(1.-smoothstep(w,w+f,l))*min(1.,w*2./f); g=mix(g,${col(0xc7d3de)}*(.55+.35*N.y+.25*shiny(reflect(-V,N))),bar*.85);
    #else
      g*=.94;
    #endif
    gl_FragColor=vec4(veil(g*(.72+.28*ao),wpos),1.);${OUT} return; }
  bool metal=k==1||k==6||k==5; float cut=0.;
  #ifndef PLAIN
  if(k==3){ float f=1.-smoothstep(.15,.5,ft/.38), x=abs(fract(t/.38)-.5)*2.; float row=fract(v*2.1); N=bump(N,wpos,(1.-x*x)*.075*f+row*.012*f); c*=mix(1.,.62+.5*(1.-x*x),f)*mix(1.,.86+.2*row,f); }
  if(k==5){ float f=1.-smoothstep(.15,.5,ft/.5), x=smoothstep(.22,.30,abs(fract(t/.5)-.5)); c=mix(c*.8,mix(c*1.05,${col(0x2a6cba)}*.8,x),f); if(x>.5) metal=false; }
  if(k==6){ float f=1.-smoothstep(.15,.5,ft/.38), x=abs(fract(t/.38+.5)-.5)*2.; c=mix(c,mix(${col(0xd8584c)}*.9,c*1.1,smoothstep(.62,.5,x)),f); }
  if(k==7){ // 宝相花：八瓣、花心、一圈金线，四角小菱花；错开着排满
    vec2 q=vec2(t,v)/1.5; q.x+=.5*mod(floor(q.y),2.); vec2 e=fract(q)-.5; float r=length(e),a=atan(e.y,e.x),pt=.36*(.74+.26*cos(a*8.)),w=.012+ft/1.5*1.2,f=1.-smoothstep(.02,.10,ft/1.5);
    float hi=(1.-smoothstep(-w,w,r-pt))*(.4+1.5*r)+.8*(1.-smoothstep(.07,.07+w,r)), line=(1.-smoothstep(.012,.012+w,abs(r-.43)))+(1.-smoothstep(.075,.075+w,1.-abs(e.x)-abs(e.y))); N=bump(N,wpos,hi*.035*f); cut=f; c*=mix(1.,.80+.34*clamp(hi,0.,1.),f); if(line>.5&&f>.3){ c=mix(c,${col(0xe8b04a)},f); metal=true; } }
  if(k==1&&tint.r-tint.b>.12){ // 金上细刻：一格一朵卷草，刻线凹进去
    float s=ft/.42, f=1.-smoothstep(.03,.13,s); if(f>.01){ vec2 q=vec2(t,v)/.42; q.x+=.5*mod(floor(q.y),2.); vec2 e=fract(q)-.5; float r=length(e), a=atan(e.y,e.x), h=.5+.5*cos(r*26.-a*1.0)*smoothstep(.5,.40,r); h=mix(h,.15,smoothstep(.43,.47,max(abs(e.x),abs(e.y)))); N=bump(N,wpos,h*.006*f); cut=f*(1.-h); } }
  #endif
  vec3 R=reflect(-V,N), L=SEAT-wpos; float r=length(L); L/=r; vec3 lit=lamps(wpos,N), amb=mix(${col(0x86c6dc)},${col(0xf0fbfb)},N.y*.5+.5)*(.60+.18*max(0.,dot(N,vec3(-.55,.55,.35)))); float rim=pow(1.-max(dot(N,V),0.),3.);
  vec3 o;
  if(metal){ // 金：凹处金光互照，深而偏赤；朝天的映天光，掠着看的边缘亮
    float q=clamp(ao*(1.-.30*cut),0.,1.), warm=dot(tint,vec3(.4,.4,-.8)); vec3 deep=pow(c,vec3(1.35))*.62, g=mix(deep,c,smoothstep(.12,.92,q));
    float az=atan(R.z,R.x), strip=pow(.5+.5*sin(az*3.+.9),5.)*(1.-abs(R.y)*.8)*q; // 柱身上一道一道的亮，像映着一扇扇宝窗
    o=g*(shiny(R)*(.34+.66*q)*.92+lit*.40*q)+mix(g,vec3(1.,.90,.66),.5)*strip*.42+mix(g,vec3(1.,.93,.80),.35)*(pow(max(dot(R,L),0.),24.)*.85+pow(max(dot(R,normalize(vec3(-.5,.62,.4))),0.),60.)*.7)*q;
    o=mix(o,mix(heaven(vec3(R.x,abs(R.y),R.z)),vec3(1.,.90,.70),.45*step(0.,warm))*1.02,rim*.55*q); }
  else {
    float a=texture2D(grain,(k==3?vec2(t,v):vec2(t,v)-vec2(dot(V.xz,vec2(1.)),V.y)*.9)*.031+.37).r; // 往里错开一点的浓淡：看得进宝石里面
    o=c*(.80+.40*a)*(amb+lit*.72)*ao+c*c*(max(0.,dot(-N,L))*.55*exp(-r/150.)+.12)*(.6+.8*a); // 后面的光透过来
    o=mix(o,heaven(vec3(R.x,abs(R.y),R.z)),(.05+.42*rim)*(.5+.5*ao))+vec3(.9,.95,1.)*pow(max(dot(R,L),0.),40.)*.5*ao; }
  gl_FragColor=vec4(veil(o,wpos),1.);${OUT} }`;

export function materials(uniforms, low) {
  const make = (name, vertexShader, fragmentShader, rest = {}) => { const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms, vertexShader, fragmentShader: (low ? '#define LOW\n' : '') + fragmentShader, ...rest }); m.name = name; return m; };
  const over = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }; // 颜色先乘好：芯子盖得住天，光晕只加亮
  const floor = make('floor', 'varying vec3 wpos; void main(){ vec4 w=modelMatrix*vec4(position,1.); wpos=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', FLOOR);
  const sky = make('sky', 'varying vec3 r; void main(){ r=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }', `varying vec3 r; uniform sampler2D grain; uniform float clock; ${AIR}
    // 极淡的光气：一道一道宝光从中台高处往外散，再有几缕薄薄的光气横着。不是云，也没有太阳
    void main(){ vec3 d=normalize(r), c=heaven(d), s=normalize(vec3(0.,34.,0.)-cameraPosition), u=normalize(cross(s,vec3(0.,1.,0.)+s.zxy*.02)), w=cross(u,s); float k=dot(d,s), up=smoothstep(.02,.22,d.y); vec2 a=normalize(vec2(dot(d,u),dot(d,w))+1e-5); float ang=acos(clamp(k,-1.,1.));
      float n=texture2D(grain,a*.43+vec2(.3,clock*.0006)).r*.6+texture2D(grain,a*.92+vec2(.71-clock*.0009,.13)).r*.4, ray=smoothstep(.44,.68,n)*exp(-ang*1.05)*smoothstep(.04,.22,ang);
      vec2 q=d.xz/(d.y+.28); float m=texture2D(grain,q*vec2(.045,.16)+vec2(clock*.0005,.4)).r*.62+texture2D(grain,q*vec2(.11,.37)+.2).r*.38, wisp=smoothstep(.46,.72,m)*(1.-smoothstep(.55,.95,d.y));
      c+=(${col(0xfff6dc)}-c)*clamp(ray*.25*up+exp(-ang*ang*9.)*.30,0.,.6); c+=(${col(0xf4fdff)}-c)*wisp*.5*up; gl_FragColor=vec4(c,1.);${OUT} }`, { side: T.BackSide, depthWrite: false });
  const jewel = (name, def = '', rest = {}) => make(name, `attribute float shine; varying vec3 wpos,nrm,lp,ln,tint; varying float ao,kd; void main(){ ${PLACE} lp=position; ln=normal; tint=color; float k=floor(shine/8.+.001); kd=shine-k*8.; ao=1.-k/127.; }`, def + JEWEL, { vertexColors: true, ...rest });
  const rope = make('rope', `varying vec3 wpos,nrm; varying float along; void main(){ along=position.x*length(instanceMatrix[0].xyz); ${PLACE} }`, `varying vec3 wpos,nrm; varying float along; ${AIR}
    void main(){ vec3 V=normalize(cameraPosition-wpos),N=normalize(nrm); float dist=distance(cameraPosition,wpos), t=along*44.+acos(clamp(N.y,-1.,1.))*2., s=sin(t), far=smoothstep(4.,16.,dist); N=normalize(N+normalize(cross(N,vec3(0.,1.,0.))+1e-4)*cos(t)*.55*(1.-far)); vec3 R=reflect(-V,N);
      gl_FragColor=vec4(veil(${col(0xf0b548)}*(.55+.5*smoothstep(-.2,.9,R.y)+lamps(wpos,N)*.5)*mix(.6+.5*smoothstep(-1.,.5,s),.95,far),wpos),1.);${OUT} }`);
  // 金线、火焰的线：朝镜头撑开，再细也有一个多像素，细到不够时改成淡
  const thread = (name, w, hex, glow, add) => make(name, `attribute vec3 way; attribute vec2 edge; uniform vec2 view; varying vec3 wpos; varying float fade,e; void main(){ vec4 p=modelMatrix*vec4(position,1.); wpos=p.xyz; vec3 V=cameraPosition-wpos; float d=length(V), px=d/view.y*1.04, w=max(${w.toFixed(3)},px*.75); fade=${w.toFixed(3)}/w; e=edge.x; vec3 s=cross(mat3(modelMatrix)*way,V); p.xyz+=normalize(s+1e-6)*edge.x*w; gl_Position=projectionMatrix*viewMatrix*p; }`,
    `varying vec3 wpos; varying float fade,e; ${AIR} void main(){ float a=fade*(1.-.35*e*e); gl_FragColor=vec4(veil(${col(hex)}*${glow},wpos),1.);${OUT} gl_FragColor.rgb*=a; gl_FragColor.a=a*${add}; }`, over);
  const spot = (name, body, big, near = '1.') => make(name, `attribute vec4 spot; attribute vec3 hue; uniform vec2 view; varying vec2 q; varying vec3 h; varying float fade,id; void main(){ q=position.xy; h=hue; id=fract(spot.x*3.7+spot.z*1.9+spot.y); vec4 v=viewMatrix*vec4(spot.xyz,1.); float r0=spot.w*${big}, r=max(r0,-v.z/view.y*1.04*2.); fade=min(1.,r0/r)*${near}; v.xy+=position.xy*r; gl_Position=projectionMatrix*v; }`, `varying vec2 q; varying vec3 h; varying float fade,id; uniform float clock; void main(){ float r=length(q); if(r>1.) discard; ${body} }`, over);
  // 悬珠：圆圆的一颗，中间白亮、边上是自己的宝色，外面一圈自己的光
  const bead = spot('bead', `float s=r/.36, in1=1.-smoothstep(.92,1.04,s), z=sqrt(max(0.,1.-s*s)), glow=pow(1.-r,2.6)*(.8+.2*sin(clock*.6+id*40.)); vec3 c=mix(h*.9,vec3(1.),smoothstep(.35,.95,z)*.85)+.3*pow(max(0.,dot(vec3(q/.36,z),normalize(vec3(-.5,.6,.62)))),20.); gl_FragColor=vec4(c,1.);${OUT} gl_FragColor=vec4(gl_FragColor.rgb*in1+h*glow*.55*(1.-in1),in1+glow*.18*(1.-in1))*fade;`, '3.0');
  const glow = spot('glow', `float g=pow(1.-r,2.2)*(.94+.06*sin(clock*.5+id*20.)); gl_FragColor=vec4(h*g*.8,g*.62);`, '1.', '(.30+.70*smoothstep(30.,110.,-v.z))');
  // 圆光：中间一片白金的光，往外一道一道
  const aura = make('aura', 'varying vec2 q; varying vec3 wpos; void main(){ q=position.zy; vec4 w=modelMatrix*vec4(position,1.); wpos=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', `varying vec2 q; varying vec3 wpos; uniform float clock; uniform sampler2D grain; void main(){ float r=length(q)/${f2(HALO.r)}, a=atan(q.y,q.x), ray=texture2D(grain,vec2(a*.35+clock*.002,.31)).r*.6+texture2D(grain,vec2(-a*.7,.77+clock*.0015)).r*.4;
    float disc=(1.-smoothstep(.80,.92,r))*(.50+.30*exp(-r*r*5.)), out1=exp(-max(0.,r-.82)*1.9)*(.35+.95*smoothstep(.35,.7,ray))*(1.-smoothstep(1.6,2.5,r))*smoothstep(.76,.9,r); float g=(disc+out1*.72)*mix(.52,1.,smoothstep(16.,70.,distance(cameraPosition,wpos))); /* 走近了收一点，看得清网 */ vec3 c=mix(${col(0xffe3a0)},${col(0xffffff)},clamp(1.1-r*.75,0.,1.)); gl_FragColor=vec4(c*g*1.05,g*.8); }`, over);
  return { floor, sky, jewel: jewel('jewel'), deck: jewel('jewel', '', { side: T.FrontSide }) /* 中台：实心，只画朝外的面 */, round: jewel('round', '#define ROUND\n'), plain: jewel('plain', '#define PLAIN\n'), rope, net: thread('net', .017, 0xe2a43e, '1.0', '1.0'), flame: thread('flame', .034, 0xffe9b4, '1.25', '.8'), bead, glow, aura };
}
