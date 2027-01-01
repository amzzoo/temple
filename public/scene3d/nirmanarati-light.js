// 静山寺 · 化乐天的光、材质、天空、像镜子的宝地（nirmanarati-scene.js 用）。天、光、远近的淡只写一份（AIR），所有材质共用；不用阴影、不用环境贴图。
// 经：「如是寶地清淨無垢，如鏡不異」（正法念处经卷四十六）、比兜率天亮（起世经卷七）。天色、光从哪边来、线纹是设计。依据见 docs/sutra/places/nirmanarati.md。
// 倒影不是另外拍一张贴图：同样的东西上下翻过来在地底下再画一次（FLIP），天也照翻过来的方向画，宝地最后薄薄盖上去（MIRROR）。地是平的，所以倒影是准的，而且只多一次几何，没有多画一屏。
import { JEWEL_DEPTH } from './jewel-depth.js';
import * as T from '../vendor/three.module.min.js';
import { HALL, GROVES, REACH, EDGE_S } from '../shared/nirmanarati.js';
import { PEEK } from './near-far.js';
import { FIN_GLSL, FIN_UNPACK } from './finish.js';
import { rgb, rnd, seedAt, TAU } from './yama-forms.js';
import { glsl, OUT, sprayTexture } from './tushita-light.js';

const f2 = (v) => (+v).toFixed(2), f4 = (v) => (+v).toFixed(4), at = (o) => `vec2(${f2(o.x)},${f2(o.z)})`;
export const STEPS = 6; // 同时看得见几圈涟漪

export const AIR = `
const vec3 LAMP=vec3(-.46,.55,.70);
vec3 heaven(vec3 d){ float h=abs(d.y); // 地底下的天就是翻过来的天
  vec3 c=mix(${glsl(0xffe9cd)},${glsl(0xf0dcd2)},smoothstep(.0,.10,h)); c=mix(c,${glsl(0xc3d9e6)},smoothstep(.05,.27,h)); c=mix(c,${glsl(0x74a9ca)},smoothstep(.2,.58,h)); c=mix(c,${glsl(0x427aac)},smoothstep(.5,1.,h));
  return c+${glsl(0xffd2a0)}*.20*pow(max(0.,dot(normalize(vec3(d.x,h*.6,d.z)),normalize(vec3(-.55,.05,-.83)))),7.); }
vec3 around(vec3 n){ return mix(${glsl(0xe9cdb4)}*.68,${glsl(0xe6eef2)}*.68,n.y*.5+.5); }
vec3 veil(vec3 c,vec3 p){ vec3 v=p-EYE; float d=length(v); v/=d; return mix(c,heaven(vec3(v.x,clamp(abs(v.y),.015,.14),v.z)),(1.-exp(-pow(d*.00125,1.6)))*.95); }
vec3 mirror(vec3 r){ float h=abs(r.y),t=atan(r.z,r.x),row=.5+.5*sin(t*7.+2.*sin(t*2.)); vec3 c=heaven(r)*1.04; c=mix(c,dot(c,vec3(.3,.5,.2))*vec3(1.12,1.02,.90),.62);
  c=mix(c,${glsl(0xa06a3a)},smoothstep(-.02,.03,h)*(1.-smoothstep(.07+.10*row,.12+.10*row,h))*.55); c*=r.y<0.?.82:1.; float k=dot(r,LAMP); // 天边一圈暗的，金才像金
  return c+${glsl(0xfff0d8)}*(3.2*smoothstep(.93,.985,k)+.5*smoothstep(.6,.95,k)); }
`;
// 翻过来画的时候，看的人在地底下
const EYES = '\n#ifdef FLIP\n#define EYE vec3(cameraPosition.x,-cameraPosition.y,cameraPosition.z)\n#else\n#define EYE cameraPosition\n#endif\n';
export const HEAD = `${EYES}varying vec3 wpos,nrm; uniform float clock; uniform vec4 peek; uniform sampler2D grain;\n`;
const PLACE = `vec4 w=vec4(p,1.);
#ifdef USE_INSTANCING
  mat3 im=mat3(instanceMatrix); vec3 sq=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])); w=instanceMatrix*w; n=im*(n/sq);
#endif
  w=modelMatrix*w; wpos=w.xyz; nrm=normalize(n);`;
const CAST = `
#ifdef FLIP
  gl_Position=projectionMatrix*viewMatrix*vec4(wpos.x,-wpos.y,wpos.z,1.);
#else
  gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.);
#endif
`;
const LINE = 'float line(float d,float w){ float f=fwidth(d)+1e-4; return (1.-smoothstep(w,w+f*1.5,abs(d)))*min(1.,w*3./f); }\n';
// 自己变化出来的（SPROUT）：grow 0 到 1，先从地上升起来、再开；边上一线金光。人走进去，身边让开一圈，不会穿过柱子
// SPROUT：照 grow 一点一点现出来；RISE：同时从地上升起来；BUD：从合着的样子（bud）开到开着的样子
const GROW = { head: `
#if defined(SPROUT)||defined(BUD)
  attribute float grow; attribute vec3 bud;
#endif
`, vert: `
#ifdef SPROUT
  vG=grow;
#endif
#ifdef RISE
  float up=smoothstep(0.,.55,grow),op=smoothstep(.28,1.,grow);
#else
  float up=1.,op=1.;
  #ifdef BUD
    op=grow;
  #endif
#endif
#ifdef BUD
  p=mix(bud,p,op);
#endif
  p*=vec3(mix(.35,1.,up),up,mix(.35,1.,up));
`, frag: `float fresh=0.;
#ifdef SPROUT
  { float q=texture2D(grain,wpos.xz*.21+wpos.y*.17).r*.75+texture2D(grain,wpos.zx*.63+wpos.y*.4).r*.25,e=min(vG*1.5-q-.1,(peek.w>.5&&wpos.y<peek.y+1.2)?(length(wpos.xz-peek.xz)-.55-q*.5)*1.4:9.); if(e<0.) discard; fresh=1.-smoothstep(0.,.14,e); }
#endif
` };

export function materials(uniforms, low) {
  const make = (name, defs, vert, frag, { extra = {}, ...rest } = {}) => { const d = (low ? '#define FIN_LOW\n' : '') + defs.map((k) => `#define ${k}\n`).join(''), m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...uniforms, ...extra }, vertexShader: d + vert, fragmentShader: d + frag, ...rest }); m.name = name; return m; };
  // 宝石、金银、花瓣合用一个（kind 和兜率天一样：1 金银、.5 宝石、0 花瓣、.62 刻莲花；加 2 的照每一件自己的颜色染；颜色超过 1 的自己发光）
  // 白玉、颇梨上有一层慢慢流动的珠光：看的方向、高低不同，淡淡的粉、金、水色在变（设计：「變化」）
  const jewel = (name, ...defs) => make(name, defs, `attribute float shine; varying vec3 col,lp,ln; varying float fo,kd,vG; ${HEAD}
    ${GROW.head}
    ${FIN_UNPACK}void main(){ vec3 p=position,n=normal; vG=1.; lp=position; ln=normal; col=color; float sh=shine; fo=finUnpack(sh,4.); kd=sh>1.5?sh-2.:sh; if(kd<.8&&max(color.r,max(color.g,color.b))<=1.) col*=pow(vec3(fo),vec3(.6,.74,.82)); // 金银的凹处在像素里算，别的照旧乘进颜色
      #ifdef USE_INSTANCING_COLOR
        if(sh>1.5) col*=instanceColor;
      #endif
      ${GROW.vert}${PLACE}${CAST}}`, `#define FIN_CAST\n#define FIN_GILT vec3(1.2,.685,.21)\n#define FIN_EARTH vec3(.46,.31,.17)\nvarying vec3 col,lp,ln; varying float fo,kd,vG; ${HEAD}${FIN_GLSL}${AIR}
    void main(){
      #ifdef FLIP
        if(wpos.y<-.02) discard;
      #else
        if(wpos.y<-.02) discard; if(wpos.y>peek.y-1.7){ ${PEEK} }
      #endif
      ${GROW.frag}
      vec3 V=normalize(EYE-wpos),N=normalize(nrm); if(dot(N,V)<0.) N=-N; float dist=distance(EYE,wpos);
      float lamp=max(0.,max(col.r,max(col.g,col.b))-1.02),metal=smoothstep(.75,.95,kd),soft=1.-smoothstep(.1,.4,kd),gem=1.-max(metal,soft); finOpen=mix(mix(fo,1.,.2*metal),1.,step(.001,lamp)); finFace=N;
      #ifdef PLAIN
        finSort(col); vec3 c0=metal>.5?finCast(col,.58,.5):col; // 远处的金银照近处的平均
      #else
        float pale=smoothstep(.5,.75,min(col.r,min(col.g,col.b))/max(max(col.r,col.g),max(col.b,.01)));
        vec3 c0=mix(finTone(col,wpos),col,min(1.,soft+step(.001,lamp)+pale*gem*.72+smoothstep(120.,360.,dist)*(1.-metal)));
        #ifndef FIN_LOW
          N=finTurn(N,(.05+.25*metal)*(1.-soft)*(1.-smoothstep(30.,120.,dist)));
          { float cut=step(.58,kd)*step(kd,.7)*(1.-smoothstep(18.,46.,dist)); if(cut>.0){ vec3 g=normalize(ln); vec2 q=vec2(dot(lp.xz,normalize(vec2(g.z,-g.x)+1e-5)),lp.y)/1.1,e=vec2(fract(q.x+.5),fract(q.y))-.5; float r=length(e),a=atan(e.y,e.x),pt=.35*(.76+.24*cos(a*8.)),w=.02+fwidth(q.y)*1.5;
            float hi=(1.-smoothstep(-w,w,r-pt))*(.45+1.6*r)*(1.-.5*smoothstep(.75,1.,abs(sin(a*4.))))+.7*(1.-smoothstep(.06,.06+w,r))+.6*(1.-smoothstep(.014,.014+w,abs(r-.43)));
            N=mix(N,finCarve(N,wpos,hi*.03),cut); c0*=1.-cut*.34*(1.-clamp(hi,0.,1.)); } }
        #endif
      #endif
      vec3 R=reflect(-V,N); float nv=max(dot(N,V),0.),fr=pow(1.-nv,4.),nl=dot(N,LAMP),key=max(nl*.72+.28,0.),hot=pow(max(dot(R,LAMP),0.),mix(26.,60.,metal));
      c0*=mix(vec3(1.),.94+.075*cos(vec3(0.,2.1,4.2)+nv*4.5+wpos.y*.10+N.x*2.2+clock*.07),gem*(1.-lamp)); // 珠光
      vec3 c=c0*(around(N)+${glsl(0xffeed4)}*key*.74); if(metal>.5) c=finMetal(c0,N,V,finMirror(heaven(vec3(R.x,max(R.y,.02),R.z)),R,finRough),around(N),vec3(1.2,1.07,.84),LAMP); // 金银：和高精度件同一套（finish.js）
      if(gem>0.) c+=gem*(c0*.10+(mirror(R)*(.045+.42*fr)+hot*.32)*mix(.35,1.,fo)); c+=soft*c0*(.12+.34*max(0.,-nl)+.24*pow(1.-nv,2.))+c0*lamp*1.4;
      c=mix(c,${glsl(0xffe2a0)}*1.25,fresh*.85);
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`, { vertexColors: true });

  // 宝树：开白花的。叶丛的图样和兜率天共用；红 = 明暗，绿 = 花，蓝 = 花里偏白
  const spray = { value: sprayTexture() };
  const leaf = (name, ...defs) => make(name, defs, `attribute float shade; varying float bark,vG; varying vec3 col; varying vec2 u; ${HEAD}
    ${GROW.head}
    void main(){ vec3 p=position,n=normal; u=uv; bark=shade; col=color; vG=1.;
      #ifdef USE_INSTANCING_COLOR
        col=mix(col*instanceColor,col,shade);
      #endif
      ${GROW.vert}${PLACE}
      #ifdef USE_INSTANCING
        float ph=instanceMatrix[3].x*.7+instanceMatrix[3].z; wpos+=vec3(sin(clock*.8+ph+p.y*.4+p.x),.35*sin(clock*1.5+ph+p.x*2.),cos(clock*.6+ph+p.z*.6))*.012*max(0.,p.y-2.)*im[1].y;
      #endif
      ${CAST}}`, `uniform sampler2D spray; varying float bark,vG; varying vec3 col; varying vec2 u; ${HEAD}${LINE}${AIR}
    void main(){ if(wpos.y<0.) discard; // 树根在地底下的一截不画，那里是倒影
      #ifndef FLIP
        ${PEEK}
      #endif
      vec4 s=texture2D(spray,u); if(bark>.5) s=vec4(.62,0.,0.,1.); if(s.a<.42) discard; ${GROW.frag}
      vec3 N=normalize(nrm),V=normalize(EYE-wpos); float key=max(dot(N,LAMP)*.7+.3,0.),back=pow(max(dot(-V,LAMP),0.),3.);
      vec3 c=mix(mix(col,vec3(.94,.88,.82),bark*.72)*mix(vec3(.72,.65,.62),vec3(1.24),s.r),mix(${glsl(0xf3d79a)},vec3(1.,.97,.92),s.b),s.g*.9);
      if(bark>.5){ float g=texture2D(grain,vec2(u.x*.9,u.y*.05)).r,far=1.-smoothstep(40.,110.,distance(wpos,EYE)); c*=.74+.55*g; float w=fract(u.x+u.y*.16)-.5; c=mix(c,${glsl(0xe9c27a)}*1.1,line(w,.03)*far); } // 白的干，一条金藤绞着上去
      c=c*(around(N)*.98+${glsl(0xffeed4)}*key*.80)+c*(.05+.42*back); c=mix(c,${glsl(0xffe2a0)}*1.25,fresh*.85);
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`, { vertexColors: true, extra: { spray } });

  // ---------- 宝地：盖在倒影上面的一层 ----------
  // 越平着看越像镜子；往下看才看见地：淡淡的颇梨色、七宝纹（圆和圆相扣）的金线。不取大贴图、不算倒影，省时间
  const ground = make('ground', [], `${HEAD} void main(){ vec3 p=position,n=vec3(0.,1.,0.); ${PLACE}${CAST}}`, `${HEAD}${LINE}${AIR}${JEWEL_DEPTH} uniform sampler2D foot; uniform vec4 steps[${STEPS}];
    vec2 petal(float r,float a,float r0,float r1,float n,float turn){ float u=fract(a/${f4(TAU)}*n+turn)*2.-1.,v=(r-r0)/(r1-r0); return vec2((pow(max(0.,1.-u*u),.42)-v)*(r1-r0),v); }
    void main(){ vec2 p=wpos.xz; vec3 v=cameraPosition-wpos; float D=length(v); v/=D; float n1=texture2D(grain,p*.0085).r;
      float k=mix(.94,.40,smoothstep(.04,.75,v.y)); // 照得出多少
      vec3 c=mix(${glsl(0x86aebd)},${glsl(0xe6dcd6)},smoothstep(.15,.85,n1)); c*=.97+.05*cos(vec3(0.,2.1,4.2)+n1*14.+v.y*3.);
      vec3 q3=abs(vec3(p,0.)); float e=pow(pow(q3.x/${f2(REACH)},3.)+pow(q3.y/${f2(REACH)},3.),1./3.); if(p.y>0.) e=max(e,p.y/${f2(EDGE_S)}*step(q3.x,130.)); float d=(e-1.)*${f2(REACH)}; // d：离走得到的边多远，外面是正的
      float gold=0.,far=1.-smoothstep(90.,300.,D);
      if(d<0.&&far>0.){ vec2 q=abs(fract(p/18.+.5)-.5); float a=length(q-.5)-.7071,b=min(abs(length(q-vec2(-.5,.5))-.7071),abs(length(q-vec2(.5,-.5))-.7071)),m=min(abs(a),b)*18.; // 七宝纹：四个圆相扣
        gold=max(line(m,.042),.6*line(m-.26,.014)); float eye=length(q)*18.; gold=max(gold,max(line(eye-1.5,.04),1.-smoothstep(.34,.4,eye))); vec2 s=petal(eye,atan(p.y-floor(p.y/18.+.5)*18.,p.x-floor(p.x/18.+.5)*18.),.4,1.42,8.,0.); if(eye<1.5){ c=mix(c,mix(${glsl(0xfffaf4)},${glsl(0xe4b9b0)},s.y),smoothstep(0.,.05,s.x)*step(0.,s.y)); k*=.8; }
        c=mix(c,${glsl(0xdcebf0)},smoothstep(0.,1.5,m-.4)*.22); gold*=.3+.7*smoothstep(.36,.6,n1); } // 花纹有疏有密，不是一样的格子铺到底（#787）
      { float rim=max(line(d+1.6,.12),line(d+4.4,.07)),u=fract(atan(p.y,p.x)/${f4(TAU)}*180.)*2.-1.; gold=max(gold,max(rim,line((d+4.1)/2.2-pow(max(0.,1.-u*u),.5),.03)*step(-4.4,d))); } // 边上一圈莲瓣
      { vec2 q=p-${at(HALL)}; float r=length(q); if(r<34.){ float a=atan(q.y,q.x); vec2 s=petal(r,a,15.,25.,32.,0.),t=petal(r,a,8.,17.5,16.,.5); c=mix(c,${glsl(0xeee3d8)},.75); c=mix(c,mix(${glsl(0xfaf2e8)},${glsl(0xa9c9d2)},s.y),smoothstep(0.,.1,s.x)*step(0.,s.y)); c=mix(c,mix(${glsl(0xfffaf4)},${glsl(0xe2b8ae)},t.y),smoothstep(0.,.1,t.x)*step(0.,t.y));
          gold=max(line(r-33.4,.14),max(line(r-30.6,.06),max(line(s.x-.08,.05)*step(0.,s.y)*step(t.x,0.),line(t.x-.08,.05)*step(0.,t.y)))); k*=.72; } } // 圆殿里的地：两圈大莲瓣
      ${GROVES.map((g) => `{ float r=length(p-${at(g)}); gold=max(gold*step(9.3,r),max(line(r-8.6,.10),line(r-9.2,.04))); }`).join('\n')}
      { float r=length(p-vec2(0.,178.)); if(r<10.){ vec2 q=p-vec2(0.,178.); float a=atan(q.y,q.x); vec2 s=petal(r,a,4.,9.4,16.,0.),t=petal(r,a,1.6,6.,12.,.5); c=mix(c,mix(${glsl(0xfffaf4)},${glsl(0xa9c9d2)},s.y),smoothstep(0.,.1,s.x)*step(0.,s.y)); c=mix(c,mix(${glsl(0xfffaf4)},${glsl(0xe2b8ae)},t.y),smoothstep(0.,.1,t.x)*step(0.,t.y)); gold=max(line(r-9.7,.07),max(line(s.x-.05,.04)*step(0.,s.y)*step(t.x,0.),max(line(t.x-.05,.04)*step(0.,t.y),line(r-1.6,.06)))); k*=.75; } } // 落脚处一朵嵌的莲
      gold*=.86; c=mix(c,${glsl(0xc79a52)},gold); k*=1.-.5*gold;
      c=jewelDepth(c,v.y,n1);
      vec3 o=c*(.68+${glsl(0xffeed4)}*.42);
      float shut=texture2D(foot,(p+vec2(256.))/512.).r; o*=mix(vec3(1.),vec3(.18,.165,.18),shut*.75); k*=1.-.62*shut;
      // 踩下去是软的：脚边陷下去一点，一圈涟漪慢慢散开（经「足踏則下，舉則還起」）
      float near=distance(p,peek.xz)*step(.5,peek.w); if(peek.w>.5&&near<15.){ float h=0.,dip=0.; for(int i=0;i<${low ? 3 : STEPS};i++){ vec4 s=steps[i]; float t=clock-s.z; if(s.w<=0.||t<0.||t>4.5) continue; float r=length(p-s.xy),x=r-.25-t*1.5; h+=cos(x*7.)*exp(-x*x*3.5)*exp(-t*1.05)*s.w; dip+=exp(-r*r*5.)*exp(-t*2.2)*s.w; }
        o+=h*vec3(.21,.19,.17); k=clamp(k*(1.-h*.45)-dip*.18,0.,1.); o*=1.-.30*dip; }
      float mist=1.-exp(-pow(D*.00125,1.6)); k=mix(k,1.,mist*.95); // 远处全是天，看不出地在哪里完
      gl_FragColor=vec4(o,1.);${OUT} gl_FragColor.a=1.-k; }`, { extra: { foot: { value: null } }, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, blendEquation: T.AddEquation });

  return { gem: jewel('jewel'), plain: jewel('jewel-plain', 'PLAIN'), under: jewel('jewel-under', 'PLAIN', 'FLIP'), lotus: jewel('lotus', 'BUD'), lotusUnder: jewel('lotus-under', 'PLAIN', 'BUD', 'FLIP'),
    sprout: jewel('sprout', 'PLAIN', 'SPROUT', 'RISE', 'BUD'), sproutUnder: jewel('sprout-under', 'PLAIN', 'SPROUT', 'RISE', 'BUD', 'FLIP'), house: jewel('house', 'PLAIN', 'SPROUT', 'RISE'), houseUnder: jewel('house-under', 'PLAIN', 'SPROUT', 'RISE', 'FLIP'),
    fade: jewel('fade', 'PLAIN', 'SPROUT'), fadeUnder: jewel('fade-under', 'PLAIN', 'SPROUT', 'FLIP'), leaf: leaf('leaf'), leafUnder: leaf('leaf-under', 'FLIP'), leafSprout: leaf('leaf-sprout', 'SPROUT', 'RISE'), leafSproutUnder: leaf('leaf-sprout-under', 'SPROUT', 'RISE', 'FLIP'), ground, make };
}

// 天：上下一样，地平线底下是翻过来的。大朵的云慢慢变样子
export function dome(make) {
  const m = new T.Mesh(new T.SphereGeometry(300, 24, 16), make('sky', [], 'varying vec3 ray; void main(){ ray=position; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww; }', `
#define EYE cameraPosition
    varying vec3 ray; uniform sampler2D grain; uniform float clock; ${AIR}
    void main(){ vec3 d=normalize(ray); float h=abs(d.y); vec3 c=heaven(d); float t=clock*.0007;
      vec2 q=d.xz/(h+.32); float a=texture2D(grain,q*.135+t).r*.6+texture2D(grain,q*.41-t*1.6).r*.4,b=texture2D(grain,q*.135+t+vec2(-.012,.018)).r*.6+texture2D(grain,q*.41-t*1.6+vec2(-.012,.018)).r*.4;
      float m=smoothstep(.50,.74,a)*smoothstep(.015,.16,h)*(1.-smoothstep(.62,1.,h)*.6); vec3 lit=mix(${glsl(0xd9bfc6)},${glsl(0xfffaf2)},smoothstep(-.06,.07,a-b+.012)); c=mix(c,lit,m*.86);
      gl_FragColor=vec4(c,1.);${OUT}}`, { side: T.BackSide, depthWrite: false }));
  m.name = 'sky'; m.renderOrder = 3; m.frustumCulled = false;
  m.onBeforeRender = (r, s, camera) => { if (camera.far < 1800) { camera.far = 1800; camera.updateProjectionMatrix(); } }; return m; // 远处的宫殿在 330 米以外
}
const cards = (rows, n = 4) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', new T.InstancedBufferAttribute(Float32Array.from(rows.flat()), n)); g.instanceCount = rows.length; return g; };
const mesh = (name, g, m, order) => { const o = new T.Mesh(g, m); o.name = name; o.frustumCulled = false; o.renderOrder = order; return o; };
// 树下的花雨：shower = (x, z, 多大一圈, 多少)。每一瓣落到地上，躺一会儿，再化掉（经「樹則雨花…此花遍在遊戲處地」）
export function rain(n, make, uniforms) {
  seedAt(43); return mesh('rain', cards(Array.from({ length: n }, () => [rnd(), rnd(), rnd(), rnd()])), make('rain', [], `attribute vec4 at; uniform float clock; uniform vec4 shower; varying vec3 col,wpos; varying vec2 u;
    void main(){ u=position.xy; float t=fract(clock/(13.+5.*at.y)+at.z),f=min(1.,t/.42),lie=smoothstep(.93,1.,f),a=at.w*40.+min(t,.42)*(9.+at.x*6.),s=(.11+.09*at.y)*step(at.w,shower.w)*(1.-smoothstep(.93,1.,t)); vec3 q=vec3(position.x*.68,position.y,0.)*s;
      q.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xy; float k=mix(a*.8,1.5708,lie); q.yz=mat2(cos(k),sin(k),-sin(k),cos(k))*q.yz; float r=sqrt(at.x)*shower.z,g=at.y*6.2832*7.;
      wpos=vec3(shower.x+cos(g)*r+sin(t*30.+a)*.7*(1.-f),.035+at.w*.02+(1.-f)*(9.+4.*at.y),shower.y+sin(g)*r+cos(t*23.+a)*.6*(1.-f))+q; col=mix(mix(${glsl(0xeec6be)},${glsl(0xfffdf8)},step(.3,at.w)),${glsl(0xf6dca0)},step(.86,at.y)); gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`,
    `
#define EYE cameraPosition
    varying vec3 col,wpos; varying vec2 u; ${AIR} void main(){ if(length(u*vec2(1.+.4*u.y,1.))>.95) discard; gl_FragColor=vec4(veil(col*(.84+.2*u.y),wpos),1.);${OUT}}`, { extra: uniforms }), 6);
}
// 珠子的光晕。rows = [x, y, z, 大小]；倒影里也有
export function glows(rows, make) {
  return mesh('glows', cards(rows.flatMap(([x, y, z, s]) => [[x, y, z, s], [x, -y, z, s * .8]])), make('glows', [], `attribute vec4 at; varying vec2 u; varying float dim; uniform float clock; void main(){ u=position.xy; dim=at.y<0.?.45:1.; vec4 v=viewMatrix*vec4(at.xyz,1.); v.xy+=u*at.w*(1.+.06*sin(clock*.9+at.x)); gl_Position=projectionMatrix*v; }`,
    `varying vec2 u; varying float dim; void main(){ float r=length(u); if(r>1.) discard; gl_FragColor=vec4(${glsl(0xffe9c0)}*pow(1.-r,2.4)*.42*dim,1.); }`, { transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending }), 7);
}
