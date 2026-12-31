// 静山寺 · 净琉璃世界的光、天、材质（vaidurya-scene.js 用）。
// 经（T450 第二大愿）：「身如琉璃，內外明徹，淨無瑕穢，光明廣大，功德巍巍，身善安住，焰網莊嚴，過於日月」——所以主光从中台的座上来，没有太阳、月亮。清晨的青色、地里看得到多深，是设计。
import * as T from '../vendor/three.module.min.js';
import { HALO, SUN, MOON, CELL, AVENUE } from '../shared/vaidurya.js';
import { rgb } from './yama-forms.js';
import { AREA } from './vaidurya-ground.js';

const f2 = (v) => (+v).toFixed(2), col = (hex, k = 1) => `vec3(${rgb(hex, k).map((v) => v.toFixed(4)).join()})`;
export const AIR = `
const vec3 SEAT=vec3(${f2(HALO.x)},${f2(HALO.y)},0.), SUNP=vec3(${f2(SUN.x)},6.,${f2(SUN.z)}), MOONP=vec3(${f2(MOON.x)},6.,${f2(MOON.z)});
vec3 heaven(vec3 d){ float h=max(d.y,0.); vec3 c=mix(${col(0xb4dcdb)},${col(0x6fb2c4)},smoothstep(.0,.16,h)); c=mix(c,${col(0x2f7597)},smoothstep(.1,.5,h)); c=mix(c,${col(0x123f66)},smoothstep(.4,1.,h));
  return c+${col(0xffd9b4)}*.22*exp(-h*9.)*pow(max(0.,d.x*.5+.5),3.); }
vec3 veil(vec3 c,vec3 p){ vec3 v=p-cameraPosition; float d=length(v); v/=d; return mix(c,heaven(vec3(v.x,max(v.y,.012),v.z)),1.-exp(-pow(d/1150.,1.5))); }
`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const PLACE = `vec4 w=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
  mat3 im=mat3(instanceMatrix); vec3 sq=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])); w=instanceMatrix*w; n=im*(n/sq);
#endif
  w=modelMatrix*w; wpos=w.xyz; nrm=normalize(n); gl_Position=projectionMatrix*viewMatrix*w;`;

// 琉璃地。从面上往里折进去看：几层沉下去的金绳、绳底下垂着的淡金的幕、深处一团一团的光；面上照见城和人，没有波纹。
const FLOOR = `
uniform sampler2D grain,mirrorMap,lightMap; uniform mat4 mirrorMat; uniform float clock,mirrorOn; varying vec3 wpos;
${AIR}
float rib(float d,float f,float w){ return (1.-smoothstep(w,w+f*1.4,d))*min(1.,w*2.4/f); }
// 离最近的一道界：每 ${CELL} 米一道，中轴两边另有一对
float bound(float v){ return min(abs(mod(v,${f2(CELL)})-${f2(CELL / 2)}),abs(abs(v)-${f2(AVENUE)})); }
float cords(vec2 q,vec2 f,float w){ return max(rib(bound(q.x),f.x,w),rib(bound(q.y),f.y,w)); }
float cloud(vec2 q){ return texture2D(grain,q).r; }
void main(){
  vec3 d=wpos-cameraPosition; float dist=length(d); d/=dist; vec3 r=refract(d,vec3(0.,1.,0.),1./1.52); vec2 slip=r.xz/-r.y; float nv=-d.y;
  vec2 fw=fwidth(wpos.xz)+1e-4; float fmax=max(fw.x,fw.y), near=1.-smoothstep(260.,900.,dist);
  // 三处的光：座上的光往四面，日阁暖、月阁冷；挡住的地方暗下去
  vec2 lu=(wpos.xz-vec2(${f2(AREA.x0)},${f2(AREA.z0)}))/${f2(AREA.x1 - AREA.x0)}; vec4 lm=texture2D(lightMap,lu); vec2 in2=step(vec2(0.),lu)*step(lu,vec2(1.)); lm=mix(vec4(1.),lm,in2.x*in2.y);
  float rs=length(wpos.xz-SEAT.xz), ru=length(wpos.xz-SUNP.xz), rm=length(wpos.xz-MOONP.xz);
  float seat=lm.r/(1.+rs*rs/620.), sun=lm.g/(1.+ru*ru/150.), moon=lm.b/(1.+rm*rm/150.);
  vec3 lamp=${col(0xfff0d2)}*seat*1.15+${col(0xff9a3c)}*sun*1.35+${col(0xcfe2ff)}*moon*1.25;
  // 琉璃的本色：直着看进去深，斜着看过去浅；大片的浓淡
  float c0=cloud(wpos.xz*.0043+.31), c1=cloud((wpos.xz+slip*1.6)*.021);
  vec3 body=mix(${col(0x06294f)},${col(0x11587f)},c0*.75+.25*(1.-nv));
  // 深处的光：两层，离得越深移得越慢；下面的格心各有一团
  vec2 p1=wpos.xz+slip*5., p2=wpos.xz+slip*13.; float g1=smoothstep(.52,.86,cloud(p1*.0125+.17)), g2=smoothstep(.46,.84,cloud(p2*.0071+.63));
  vec2 k1=(fract(p2/${f2(CELL)}+.5)-.5)*${f2(CELL)}; float orb=exp(-dot(k1,k1)/26.);
  body+=(${col(0x2f9fc0)}*g1*.20+${col(0x1f78b8)}*g2*.34+${col(0x8fdcea)}*orb*.42)*near*(.35+.65*nv);
  body+=lamp*(${col(0x5fb7c4)}*.62+.10)*(.75+.5*c1);
  // 里面的金星：琉璃里天然的金屑，一粒一粒停在几个深浅，只在近处；没有波光那样的纹
  #ifndef LOW
  if(dist<40.) for(int i=0;i<3;i++){
    float k=float(i), h=.12+.5*k; vec2 q=(wpos.xz+slip*h)*(8.5-2.*k)+k*7.3, id=floor(q), g=fract(sin(vec2(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3))))*43758.5);
    float an=g.y*6.28, w=.018+.05*g.x*g.x*g.x, aa=fwidth(q.x)+.004; vec2 o=mat2(cos(an),sin(an),-sin(an),cos(an))*(fract(q)-.25-.5*g); float l=abs(o.x)+abs(o.y)*(1.6+1.6*g.x);
    float on=(1.-smoothstep(w,w+aa,l))*min(1.,w/aa)*step(.62,fract(g.x*7.+g.y*13.))*smoothstep(.52,.74,c1+.2*g.y)*(.9-.22*k)*(1.-smoothstep(14.,40.,dist));
    body=mix(body,${col(0xe2a640)}*(.6+.9*g.y),on); }
  #endif
  // 沉下去的金绳：四层，越深越淡、越青
  vec3 gold=${col(0xf2b04a)}; float D[4]; D[0]=.9; D[1]=2.8; D[2]=6.5; D[3]=13.; float lit=.5+.5*lm.r;
  // 绳底下的幕：视线往里走，先碰到哪一道界，在多深的地方。越深越淡，由金转青
  vec2 s=sign(slip+1e-6), cell=(wpos.xz-${f2(CELL / 2)})/${f2(CELL)}, hop=abs((mix(floor(cell),ceil(cell),step(0.,s))-cell)*${f2(CELL)}); hop=mix(hop,min(hop,abs(s*${f2(AVENUE)}-wpos.xz)),step(wpos.xz*s,vec2(${f2(AVENUE)}))); hop=mix(hop,min(hop,abs(-s*${f2(AVENUE)}-wpos.xz)),step(wpos.xz*s,vec2(-${f2(AVENUE)})));
  vec2 dep=hop/max(abs(slip),vec2(1e-3)), see=smoothstep(.02,.3,abs(slip)); for(int i=0;i<2;i++){ float h=i==0?max(dep.x,dep.y):min(dep.x,dep.y), k=(i==0?dep.x>dep.y:dep.x<=dep.y)?see.x:see.y; body=mix(body,mix(gold*.62,${col(0x2f8fb0)},smoothstep(.0,5.,h)),k*(.50*exp(-h*.62)+.10*exp(-h*.16))*near*lit); }
  for(int i=3;i>=0;i--){ float h=D[i], t=float(i)/3.; vec2 q=wpos.xz+slip*h; body=mix(body,mix(gold*(.92-.3*t),${col(0x3fa6c4)},t*t*t),cords(q,fwidth(q)+1e-4,.035+.03*t)*(.74-.56*t)*near*lit); }
  // 面上的绳（远处没有立体的绳，画成一条）
  float top=cords(wpos.xz,fw,.09); body=mix(body,gold*(.42+1.1*seat+.6*sun+.5*moon),top*.95);
  body*=mix(.42,1.,lm.a);
  // 映出来的：城和人；没有东西的地方是天
  vec3 R=reflect(d,vec3(0.,1.,0.)), sky=heaven(R); vec4 m=mirrorMat*vec4(wpos,1.); vec2 mu=m.xy/m.w; vec4 e=vec4(0.);
  if(mirrorOn>.5){ vec2 x=vec2(1.6)/vec2(textureSize(mirrorMap,0)); e=.4*texture2D(mirrorMap,mu)+.15*(texture2D(mirrorMap,mu+x*vec2(1.,.4))+texture2D(mirrorMap,mu+x*vec2(-.4,1.))+texture2D(mirrorMap,mu-x*vec2(1.,.4))+texture2D(mirrorMap,mu-x*vec2(-.4,1.))); }
  sky=sky*(1.-e.a)+e.rgb; float fr=.045+.70*pow(1.-nv,4.6);
  vec3 c=mix(body,sky*vec3(.86,.98,1.),fr*(1.-top*.7));
  gl_FragColor=vec4(veil(c,wpos),1.);${OUT}
}`;

export function materials(uniforms, low) {
  const make = (name, vertexShader, fragmentShader, rest = {}) => { const { extra = {}, ...o } = rest, m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...uniforms, ...extra }, vertexShader, fragmentShader: (low ? '#define LOW\n' : '') + fragmentShader, ...o }); m.name = name; return m; };
  const floor = make('floor', 'varying vec3 wpos; void main(){ vec4 w=modelMatrix*vec4(position,1.); wpos=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', FLOOR);
  const sky = make('sky', 'varying vec3 r; void main(){ r=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }', `varying vec3 r; ${AIR} void main(){ gl_FragColor=vec4(heaven(normalize(r)),1.);${OUT} }`, { side: T.BackSide, depthWrite: false });
  // 白模：先只看形体，材质下一步
  const plain = make('plain', `attribute float shine; varying vec3 wpos,nrm; varying float ao,kd; void main(){ ${PLACE} float k=floor(shine/8.+.001); kd=shine-k*8.; ao=1.-k/127.; }`, `varying vec3 wpos,nrm; varying float ao,kd; ${AIR}
    void main(){ vec3 V=normalize(cameraPosition-wpos), N=normalize(nrm); if(dot(N,V)<0.) N=-N; vec3 L=SEAT-wpos; float r=length(L); L/=r;
      float pane=step(1.5,kd)*step(kd,2.5), lit=step(3.5,kd)*step(kd,4.5); vec3 c=vec3(.62)*mix(1.,.72,step(.5,kd)*step(kd,1.5));
      c*=(heaven(vec3(N.x,abs(N.y)*.6+.1,N.z))*(.55+.25*N.y)+${col(0xfff0d2)}*max(0.,dot(N,L)*.7+.3)/(1.+r*r/900.))*ao; c=mix(c,${col(0xffc987)}*1.05,max(pane,lit)); gl_FragColor=vec4(veil(c,wpos),1.);${OUT} }`);
  const rope = make('rope', `varying vec3 wpos,nrm; varying float along; void main(){ along=position.x; ${PLACE} }`, `varying vec3 wpos,nrm; varying float along; uniform sampler2D lightMap; ${AIR}
    void main(){ vec3 V=normalize(cameraPosition-wpos),N=normalize(nrm); float dist=distance(cameraPosition,wpos), t=along*26.+acos(clamp(N.y,-1.,1.))*2., s=sin(t), far=smoothstep(6.,26.,dist); vec3 ax=normalize(cross(N,vec3(0.,1.,0.))+1e-4);
      N=normalize(N+ax*cos(t)*.55*(1.-far)); vec3 R=reflect(-V,N),L=SEAT-wpos; float r=length(L.xz); L=normalize(L); vec2 lu=(wpos.xz-vec2(${f2(AREA.x0)},${f2(AREA.z0)}))/${f2(AREA.x1 - AREA.x0)}; float in2=step(0.,min(min(lu.x,lu.y),min(1.-lu.x,1.-lu.y))), vis=mix(1.,texture2D(lightMap,lu).r,in2)/(1.+r*r/900.);
      vec3 c=${col(0xf0a83c)}*(mix(heaven(vec3(R.x,abs(R.y),R.z)),vec3(.72,.70,.64),.7)*.8+${col(0xfff0d2)}*vis*(.45+1.6*pow(max(dot(R,L),0.),14.)))*mix(.5+.6*smoothstep(-1.,.5,s),.9,far)+${col(0xf0a83c)}*.10; gl_FragColor=vec4(veil(c,wpos),1.);${OUT} }`);
  // 金线、火焰的线：朝镜头撑开，再细也有一个多像素，细到不够时改成淡
  const thread = (name, w, hex, glow) => make(name, `attribute vec3 way; attribute vec2 edge; uniform vec2 view; varying vec3 wpos; varying float fade,e; void main(){ vec4 p=modelMatrix*vec4(position,1.); wpos=p.xyz; vec3 V=cameraPosition-wpos; float d=length(V), px=d/view.y*1.04, w=max(${w.toFixed(3)},px*.75); fade=${w.toFixed(3)}/w; e=edge.x; vec3 s=cross(mat3(modelMatrix)*way,V); p.xyz+=normalize(s+1e-6)*edge.x*w; gl_Position=projectionMatrix*viewMatrix*p; }`,
    `varying vec3 wpos; varying float fade,e; ${AIR} void main(){ vec3 c=${col(hex)}*${glow}; gl_FragColor=vec4(veil(c,wpos),fade*(1.-.35*e*e));${OUT} }`, { transparent: true, depthWrite: false });
  const bead = make('bead', `attribute vec4 spot; uniform vec2 view; varying vec2 q; varying vec3 wpos; varying float fade,id; void main(){ q=position.xy; id=fract(spot.x*3.7+spot.z*1.9+spot.y); vec4 v=viewMatrix*vec4(spot.xyz,1.); float px=-v.z/view.y*1.04, r=max(spot.w*3.2,px*2.2); fade=min(1.,spot.w*3.2/r); wpos=spot.xyz; v.xy+=position.xy*r; gl_Position=projectionMatrix*v; }`,
    `varying vec2 q; varying vec3 wpos; varying float fade,id; uniform float clock; void main(){ float r=length(q); if(r>1.) discard; float core=1.-smoothstep(.22,.32,r), halo=pow(1.-r,3.); vec3 c=mix(${col(0xffdca0)},${col(0xcfeaff)},step(.72,id)); gl_FragColor=vec4(c*(core*1.1+halo*.5)*fade*(.85+.15*sin(clock*.7+id*40.)),1.);${OUT} }`, { transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  return { floor, sky, plain, rope, net: thread('net', .018, 0xe9b75c, 1.05), flame: thread('flame', .032, 0xffe2a8, 1.35), bead };
}
