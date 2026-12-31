// 静山寺 · 善财童子（maitreya-scene.js 用）：合掌立着的孩子，读 models/figure-sudhana.bin。CC0 人体白模做的头和手，衣、披帛是垂出来的布，见 art/figures/sudhana/README.md。
// 经（T279 卷七十七）：「從地而起，一心瞻仰，目不暫捨」「合掌」；卷六十二说他「形體肢分端正具足」，没有写衣服和发式。双髻、天衣、裙、璎珞照敦煌、宋元画和日本镰仓的善财像，是设计。
// 眉、眼、唇、发丝、衣边、领、腰带的花样在着色器里画，写法和天人一样（art/figures/deva/view.py 的 shade），要一起改。
import * as T from '../vendor/three.module.min.js';

const SKIN = 1, HAIR = 2, COIL = 3, CLOTH = 4, GOLD = 5, GEM = 6, BELT = 7, TOP = 9, SHAWL = 10, RIBBON = 11; // 和 build.py 的数一样
export const URL_ = '../models/figure-sudhana.bin';
export async function loadChild(signal) { const r = await fetch(new URL(URL_, import.meta.url).href, { signal }); if (!r.ok) throw new Error('Figure HTTP ' + r.status); return readChild(await r.arrayBuffer()); }
export function readChild(buffer, high = 1.17) { // → { head, near, far }；高 high 米（连髻）
  const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))); let at = 4 + n; const k = high / head.high / 20000;
  const [near, far] = head.lods.map(([v, f]) => {
    const g = new T.BufferGeometry(), take = (Type, count) => { const a = new Type(buffer, at, count); at = (at + count * Type.BYTES_PER_ELEMENT + 3) & ~3; return a; }; const pos = take(Int16Array, v * 3); g.setAttribute('position', new T.BufferAttribute(Float32Array.from(pos, (q) => q * k), 3)); g.setAttribute('rest', new T.BufferAttribute(take(Int16Array, v * 4), 4, true)); g.setAttribute('mark', new T.BufferAttribute(take(Int8Array, v * 4), 4)); g.setAttribute('ink', new T.BufferAttribute(take(Uint8Array, v * 4), 4, true)); g.setIndex(new T.BufferAttribute(take(Uint16Array, f * 3), 1)); g.computeBoundingSphere(); return g; });
  return { head, near, far };
}
const f = (v) => { const s = (+v).toFixed(5); return v < 0 ? `(${s})` : s; }, list = (a) => `float[${a.length}](${a.map(f).join()})`;
// air 是这一边的光（maitreya-light.js）
export function childMaterial(uniforms, air, head) {
  const [ex, ey] = head.eye, [mw, b2, b1, b0] = head.mouth, [x0, x1] = head.x;
  const m = new T.ShaderMaterial({ uniforms, side: T.DoubleSide, vertexShader: `attribute vec4 rest,mark,ink; uniform float clock; varying vec3 wpos,nrm,tint; varying vec4 h; varying float ao; flat varying int kd;
void main(){ int k=int(mark.w+.5); kd=k; bool head=k==${SKIN}||k==${HAIR}; h=vec4(rest.xyz*(head?${f(.30 * 32767 / 32000)}:${f(6.5 * 32767 / 32000)}),head?rest.w*${f(32767 / 32000)}:rest.w*${f(6.5 * 32767 / 32000)}); tint=ink.rgb*ink.rgb; ao=ink.a; vec3 p=position, n=mark.xyz/127.;
  float seed=0.;
#ifdef USE_INSTANCING
  seed=instanceMatrix[3].x*.7+instanceMatrix[3].z;
#endif
  float t=clock+seed, in1=sin(t*1.35)*smoothstep(.55,.74,p.y)*smoothstep(.95,.80,p.y); p.z+=in1*.0022; p.y+=sin(t*1.35)*.0012*smoothstep(.6,.8,p.y); // 呼吸
  if(k==${SHAWL}){ float e=abs(h.x/max(h.w,.01)-.5)*2., a=smoothstep(.66,1.,e); a*=a; p.x+=a*(.020*sin(t*.9+p.y*5.+sign(p.x))+.008*sin(t*2.1+p.y*9.)); p.z+=a*(.024*sin(t*.77+p.y*4.+1.7*sign(p.x))+.010*sin(t*1.7+p.y*8.)); }
  if(k==${RIBBON}){ float a=h.x*h.x*step(abs(p.x),.2); p.x+=a*.007*sin(t*1.3+p.x*30.); p.z+=a*.009*sin(t*1.1+1.+p.x*20.); }
  if(k==${CLOTH}){ float a=smoothstep(.35,0.,p.y); p.x+=a*.005*sin(t*.8+p.z*7.); p.z+=a*.005*sin(t*.67+p.x*8.); }
  vec4 w=vec4(p,1.);
#ifdef USE_INSTANCING
  w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
#endif
  w=modelMatrix*w; wpos=w.xyz; nrm=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `varying vec3 wpos,nrm,tint; varying vec4 h; varying float ao; flat varying int kd; uniform float clock; uniform sampler2D grain; ${air}
const vec3 AU=vec3(.86,.62,.27); const float UP[9]=${list(head.lids[0])}, DN[9]=${list(head.lids[1])};
float ln(float d,float w,float s){ return smoothstep(w+s,max(w-s,0.),abs(d)); }
float bandf(float v,float a,float b,float s){ return smoothstep(a-s,a+s,v)*smoothstep(b+s,b-s,v); }
float lid(float x,bool up){ float t=clamp((x-${f(x0)})/${f(x1 - x0)},0.,1.)*8.; int i=min(int(t),7); return up?mix(UP[i],UP[i+1],t-float(i)):mix(DN[i],DN[i+1],t-float(i)); }
vec3 strands(vec3 p,float px,out float g){ float s=p.x<0.?-1.:1.; vec3 D=p-vec3(s*.052,.236,-.014); float a=atan(D.x*s,D.z), fade=clamp(1.6-px/.0011,.15,1.); g=(.5*sin(a*96.+3.*sin(p.y*40.))+.5*sin(a*47.+2.))*fade; return vec3(.048,.044,.052)*(1.+.42*g); }
void main(){ vec3 way=wpos-cameraPosition; float dist=length(way); vec3 V=-way/dist,N=normalize(nrm),c=tint; if(dot(N,V)<0.) N=-N; float px=length(fwidth(h.xyz))*.6+1e-5, s=px*.7, metal=0., gloss=0., soft=0., eyeOn=0.;
  if(kd==${SKIN}){ soft=1.; c=vec3(.800,.560,.425); float x=h.x,y=h.y,a=abs(x),fr=smoothstep(.040,.052,h.z), d=(tint.r==0.?-1.:sqrt(tint.r)-.5)*.04; c*=.97+.06*texture2D(grain,h.xy*3.).r;
    vec2 e=vec2(a-${f(ex)},y-${f(ey)}); float up=lid(a,true), dn=lid(a,false), on=smoothstep(.35,.65,h.w), blink=smoothstep(.985,1.,sin(clock*.83+1.)*.5+.5), lidY=mix(up,dn+.0006,blink);
    c=mix(c,vec3(.80,.40,.30),exp(-pow((a-.043)/.017,2.)-pow((y-.074)/.015,2.))*fr*.30); c=mix(c,vec3(.78,.42,.32),exp(-pow(a/.010,2.)-pow((y-.072)/.010,2.))*fr*.18);
    // 眼：黑眼珠大、有神，上缘压一点影子，两点反光
    float r=length(vec2(e.x*1.,e.y+.0004)), iris=smoothstep(.0074+s,.0074-s,r), pupil=smoothstep(.0036+s,.0036-s,r); vec3 ball=vec3(.84,.82,.79)*(1.-.40*smoothstep(.0042,0.,up-y)); vec3 ir=mix(vec3(.115,.055,.030),vec3(.030,.016,.012),smoothstep(.0048,.0074,r)); ir=mix(ir,vec3(.20,.10,.05),smoothstep(.0010,-.0050,e.y)*smoothstep(.0070,.0050,r)*.7); ball=mix(ball,mix(ir,vec3(.010),pupil),iris);
    if(on>.01){ float open=smoothstep(lidY+s*.5,lidY-s*.5,y); c=mix(c,mix(c*.92,ball,open),on); eyeOn=on*open; }
    float tw=clamp((a-${f(x0)})/${f(x1 - x0)},0.,1.15), inx=smoothstep(${f(x0 - .0004)},${f(x0 + .0016)},a); float lash=ln(y-lidY-.0003-.0032*max(0.,tw-.9),.0008+.0010*smoothstep(0.,.6,tw),s)*inx*smoothstep(${f(x1 + .0030)},${f(x1 + .0010)},a)*fr; float low=ln(y-dn+.0002,.0004,s)*smoothstep(${f(x0 + .003)},${f(x0 + .008)},a)*step(a,${f(x1)})*fr, fold=ln(y-up-.0036-.0008*sin(3.14159*min(tw,1.)),.0004,s)*smoothstep(${f(x0 + .001)},${f(x0 + .005)},a)*smoothstep(${f(x1 + .001)},${f(x1 - .003)},a)*fr; c*=1.-.92*lash-.22*low*(1.-lash)-.24*fold*(1.-lash);
    float t=clamp((a-${f(x0 - .001)})/${f(x1 + .011 - x0)},0.,1.), by=${f(ey + .0150)}+.0056*sin(3.14159*(.17+.68*t))*1.25, th=.0021*(1.-.72*pow(t,1.6))*smoothstep(-.02,.2,t); float brow=ln(y-by,th,s)*step(${f(x0 - .003)},a)*smoothstep(${f(x1 + .012)},${f(x1 + .007)},a)*fr*smoothstep(0.,.09,t); c*=1.-.70*brow;
    float q=min(a/${f(mw + .0006)},1.), cy=(${f(b2)}*a+${f(b1)})*a+${f(b0)}, top=cy+.0050*(1.-pow(q,1.7))-.0011*exp(-a*a/.000009), bot=cy-.0062*(1.-q*q), zf=step(.05,h.z)*step(a,${f(mw + .0006)}), lip=smoothstep(-.0004-s,.0005+s,top-y)*smoothstep(-.0005-s,.0006+s,y-bot)*zf; c=mix(c,vec3(.66,.215,.185),lip*.72); c*=1.-.62*ln(y-cy,.0006,s)*zf;
    float dot1=smoothstep(.0030+s,.0030-s,length(vec2(x,y-${f(ey + .030)})))*fr; c=mix(c,vec3(.62,.05,.035),dot1); // 眉间一点朱
    float g; vec3 hc=strands(h.xyz,px,g); float am=smoothstep(-.0050,.0030,d+.0036*(texture2D(grain,vec2(x*9.,.3)).r-.5))*step(-.02,y); c=mix(c,hc,am); soft*=1.-am; gloss=am*.22; }
  else if(kd==${HAIR}){ float g; c=strands(h.xyz,px,g); gloss=.24*(1.+.5*g); }
  else if(kd==${COIL}){ float g=sin(h.x*11.+h.y*260.)*.5+.5*sin(h.x*23.+h.y*180.); float fd=clamp(1.6-fwidth(h.y)*60.,.1,1.); c=vec3(.048,.044,.052)*(1.+.42*g*fd); gloss=.24; }
  else if(kd==${CLOTH}||kd==${SHAWL}){ bool sh=kd==${SHAWL}; float u=h.x,v=h.y,e=h.z,w=sh?.022:.034; if(sh) e=min(e,min(v,min(u,h.w-u))); float pu=fwidth(v)+1e-5; s=min(pu,.02)*.7; if(fwidth(u)>.2) u=0.;
    float bd=bandf(e,0.,w,s), pe=.040, cu=(fract(u/pe)-.5)*pe, cv=e-w*.5, r=length(vec2(cu,cv)), a=atan(cv,cu), fl=smoothstep(.0012,-.0004,r-w*.30*(.72+.28*cos(a*6.)))*smoothstep(.001,.0026,abs(r-w*.13))*bd, vine=smoothstep(.0011,.0002,abs(cv-.0045*sin(u/pe*6.2832+1.5708)))*step(w*.34,r)*bd; float me=max(max(fl,vine*.8),max(bandf(e,.0010,.0046,s),bandf(e,w-.0004,w+.0028,s)));
    float k=.105,row=floor(v/k); vec2 b=vec2(fract(u/k+.5*mod(row,2.))-.5,fract(v/k)-.5)*k; r=length(b); a=atan(b.y,b.x); float star=smoothstep(.0010,-.0006,r-.0100*(.55+.45*cos(4.*a)))*(1.-bd)*step(w+.01,e)*(sh?0.:.65); c*=1.-.45*bd; metal=max(me,star)*clamp(1.7-pu/.0035,0.,1.); c=mix(c,AU*.92,metal); c*=.94+.12*texture2D(grain,vec2(u,v)*1.7).r; }
  else if(kd==${TOP}){ vec3 p=h.xyz; float l=((1.476-p.y)*.078+(p.x-.078)*.098)/.12525, r=((1.476-p.y)*.078+(-p.x-.078)*.098)/.12525, bk=(length(vec2(p.x/.080,(p.y-1.482)/.050))-1.)*.06, k=smoothstep(-.015,.015,p.z), fl=mix(bk,l,k), fr=mix(bk,r,k), d=l>0.?fl:fr; float w1=bandf(d,-1.,.0100,s),r1=bandf(d,.0100,.029,s),w2=bandf(d,.029,.045,s); vec3 q=c*(1.-w1-r1-w2)+w1*vec3(.82,.78,.68)+r1*vec3(.50,.105,.055)+w2*vec3(.045,.20,.215); metal=max(max(bandf(d,.0090,.0112,s),bandf(d,.0278,.0302,s)),bandf(d,.0438,.0466,s)); float al=(l>0.?1.:-1.)*p.x*.78-p.y*.62; metal=max(metal,smoothstep(.0032+s,.0032-s,length(vec2((fract(al/.017)-.5)*.017,d-.0370)))); c=mix(q,AU,metal); }
  else if(kd==${BELT}){ bool tail=h.z>.5; float v=(tail?.06+.88*h.x:h.y)*4.-.5; vec3 A=vec3(.42,.12,.075),B=vec3(.56,.42,.20),C=vec3(.13,.26,.23),D=vec3(.09,.14,.28); c=mix(A,B,smoothstep(0.,1.,v)); c=mix(c,C,smoothstep(1.,2.,v)); c=mix(c,D,smoothstep(2.,3.,v)); float y=h.y,w=fwidth(y); metal=max(smoothstep(.055+w,.055-w,y),smoothstep(.945-w,.945+w,y)); c=mix(c,AU,metal); }
  else if(kd==${RIBBON}){ float a=abs(h.y),w=fwidth(h.y); metal=smoothstep(.74-w,.74+w,a)*step(.001,h.x*h.x); c=mix(c,AU,metal); }
  else if(kd==${GOLD}){ metal=1.; c=AU; }
  vec3 L=sun(wpos),R=reflect(-V,N),amb=dim(N),lit=lamps(wpos,N); amb=mix(amb,dot(amb,vec3(.3,.5,.2))*vec3(1.16,1.,.88)*1.15,.35+.45*soft); vec3 fill=vec3(1.,.86,.72)*(.20+.26*soft)*max(0.,dot(N,normalize(V+vec3(0.,.55,0.)))); float nv=max(dot(N,V),0.),rim=pow(1.-nv,3.),nh=max(dot(N,normalize(L+V)),0.);
  vec3 wrap=lamps(wpos,normalize(N+L*.45+vec3(0.,.12,0.))); vec3 o=c*(amb*1.08*mix(vec3(.50,.40,.36),vec3(1.),ao)+mix(lit,mix(lit,wrap*vec3(1.04,.94,.88),.6),soft)*.66*mix(vec3(.55,.42,.36),vec3(1.),ao));
  o+=c*vec3(1.,.52,.38)*rim*.20*soft+vec3(1.,.95,.90)*pow(nh,18.)*.05*soft*ao; o+=vec3(.62,.68,.80)*pow(max(dot(normalize(N+vec3(0.,.2,0.)),normalize(L+V)),0.),24.)*gloss*ao; if(kd==${CLOTH}||kd==${SHAWL}||kd==${TOP}||kd==${RIBBON}) o+=c*max(0.,dot(-N,L))*(kd==${SHAWL}?.7:.12)+mix(c,vec3(1.),.4)*rim*.12*ao;
  vec3 env=seen(R,2.5); env=mix(env,dot(env,vec3(.3,.5,.2))*vec3(1.12,1.,.80),.75); vec3 g=c*(env*(.35+.8*ao)+lit*.40*ao+amb*.2)+vec3(1.,.93,.75)*pow(max(dot(R,L),0.),36.)*.8*ao; o+=c*fill*(.4+.6*ao); o=mix(o,g,metal);
  if(kd==${GEM}) o=c*(amb+lit*.8)*(.5+.5*ao)+seen(R,2.)*(.06+.4*rim)+vec3(pow(max(dot(R,L),0.),60.))*.8;
  if(eyeOn>0.){ vec2 e=vec2(abs(h.x)-${f(ex)},h.y-${f(ey)}); float si=h.x<0.?-1.:1.; float hi=smoothstep(.00145+s*.6,.00145-s*.6,length(e-vec2(-.0022*si,.0024)))+.5*smoothstep(.0009+s*.6,.0009-s*.6,length(e-vec2(.0024*si,-.0020))); o=mix(o,c*(amb*1.2+vec3(.45))+hi*1.1,eyeOn); }
  gl_FragColor=vec4(veil(o,way),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }); m.name = 'child'; return m;
}
