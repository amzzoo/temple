// 静山寺 · 极乐世界的光、材质、天、水、金地（#794，sukhavati-scene.js 用）。天、光、远近的淡只写一份（AIR），所有材质共用；不用阴影、不用环境贴图。
// 经：「池中蓮花大如車輪，青色青光，黃色黃光，赤色赤光，白色白光」「黃金為地」「池底純以金沙布地」（佛说阿弥陀经），「亦無四時」（佛说无量寿经卷上）：没有太阳，不分时辰；光从莲花、金地、宝座来。
// 天色、柔光从哪边来、地上的纹、珠网的样子是设计。依据见 docs/sutra/places/sukhavati.md。
import * as T from '../vendor/three.module.min.js';
import { X0, HALL, HOUSE, DAIS, POOL, THRONE, NET, SHORE } from '../shared/sukhavati.js';
import { PEEK, SWAP_VERT, SWAP_FRAG } from './near-far.js';
import { FIN_GLSL, FIN_UNPACK } from './finish.js';
import { glsl, OUT } from './tushita-light.js';
import { TAU, rnd, seedAt } from './yama-forms.js';

const f2 = (v) => (v < 0 ? `(${(+v).toFixed(2)})` : (+v).toFixed(2)), f4 = (v) => (+v).toFixed(4);
// 四色莲：青、黄、赤、白；后面几种给宝座、到达处的大莲
export const LOTUS = [0x4d88f2, 0xf8c02c, 0xf04a66, 0xfffaf0, 0xf7a2b4, 0xbfe2ee];
// 七种宝树照《无量寿经》卷上的次序：金（银叶）、银（金叶）、琉璃（颇梨叶）、水精（琉璃叶）、珊瑚（玛瑙叶）、玛瑙（琉璃叶）、车𤦲（众宝叶）
export const TREES7 = [[0xe6ab3c, 0xeef3f4], [0xdfe6ec, 0xf6c452], [0x3a70c0, 0x9fe0d4], [0xd6ecee, 0x6fa8e4], [0xdc5f4c, 0xf6a274], [0xc77b45, 0x7cc0e6], [0xf3e8d8, 0x7fd09c]];
export const GLOWMAP = { u0: 24, u1: 104, half: 56 };

export const AIR = `
const vec3 LAMP=vec3(.42,.80,.43);
const vec3 KEY=vec3(.86,.72,.50), EARTH=vec3(.62,.40,.16);
vec3 heaven(vec3 d){ float h=abs(d.y),w=.5-.5*d.x/max(length(d.xz),1e-3);
  vec3 c=mix(mix(${glsl(0xffe0cc)},${glsl(0xfff0c4)},w),mix(${glsl(0xf6cfd2)},${glsl(0xffd6c0)},w),smoothstep(.02,.15,h)); c=mix(c,${glsl(0xd6dff0)},smoothstep(.12,.27,h)); c=mix(c,${glsl(0x93c8ec)},smoothstep(.22,.48,h)); c=mix(c,${glsl(0x5aa3d8)},smoothstep(.45,1.,h));
  return c+${glsl(0xffd488)}*.26*pow(w,5.)*exp(-h*6.); }
vec3 around(vec3 n){ return mix(vec3(.60,.42,.22),vec3(.70,.70,.70),n.y*.5+.5); }
vec3 veil(vec3 c,vec3 p){ vec3 v=p-cameraPosition; float d=length(v); v/=d; return mix(c,heaven(vec3(v.x,clamp(abs(v.y),.02,.12),v.z)),(1.-exp(-pow(d*.00150,1.5)))*.84); }
`;
// 高精度的莲花（lotus-material.js）自己会补 KEY、EARTH，给它的不带
export const AIR_BARE = AIR.replace(/const vec3 KEY=.*\n/, '');
const HEAD = 'varying vec3 wpos,nrm; uniform float clock; uniform sampler2D grain;\n';
const PLACE = `vec4 w=vec4(p,1.);
#ifdef USE_INSTANCING
  mat3 im=mat3(instanceMatrix); vec3 sq=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])); w=instanceMatrix*w; n=im*(n/sq);
#endif
  w=modelMatrix*w; wpos=w.xyz; nrm=normalize(mat3(modelMatrix)*n);`;
const LINE = 'float line(float d,float w){ float f=fwidth(d)+1e-4; return (1.-smoothstep(w,w+f*1.5,abs(d)))*min(1.,w*3./f); }\n';
const GLOW = `uniform sampler2D glowMap; vec3 petalLight(vec2 p){ vec2 q=vec2((${f2(X0 - GLOWMAP.u0)}-p.x)/${f2(GLOWMAP.u1 - GLOWMAP.u0)},(p.y+${f2(GLOWMAP.half)})/${f2(GLOWMAP.half * 2)}); return texture2D(glowMap,q).rgb*step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.); }\n`;
const hues = LOTUS.map((h, i) => `if(k<${i}.5) return ${glsl(h)};`).join(' ');

// 种类（shine）：1 金银；.85 屋瓦；.7 檐底的椽；.5 宝石；.35 窗；.1 花瓣、叶、布。加 2 的照每一件自己的颜色染。颜色超过 1 的自己发光
export function materials(uniforms, low) {
  const make = (name, defs, vert, frag, { extra = {}, ...rest } = {}) => { const d = (low ? '#define FIN_LOW\n' : '') + defs.map((k) => `#define ${k}\n`).join(''), m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...uniforms, ...extra }, vertexShader: d + vert, fragmentShader: d + frag, ...rest }); m.name = name; return m; };
  const pairs = { uTree: { value: TREES7.flat().map((h) => new T.Color(h)) } };
  const jewel = (name, ...defs) => make(name, defs, `attribute float shine; varying vec3 col,lp,ln; varying float fo,kd; ${HEAD}${defs.includes('SWAP') ? SWAP_VERT.head : 'uniform vec4 peek;\n'}
    #ifdef PAIRED
      attribute float pair; uniform vec3 uTree[14];
    #endif
    ${FIN_UNPACK}void main(){ vec3 p=position,n=normal; lp=position; ln=normal; col=color; float sh=shine; fo=finUnpack(sh,4.); kd=sh>1.5?sh-2.:sh;
      #ifdef PAIRED
        int q=int(pair+.5)*2; if(sh>1.5) col*=uTree[q+1]; else { col*=uTree[q]; kd=(q<4)?1.:.5; }
      #elif defined(USE_INSTANCING_COLOR)
        if(sh>1.5) col*=instanceColor;
      #endif
      ${PLACE}
      #if defined(PAIRED)&&!defined(FAR)
        float ph=instanceMatrix[3].x*.7+instanceMatrix[3].z; wpos+=vec3(sin(clock*.8+ph+p.y*.5+p.x*1.7),.6*sin(clock*1.4+ph+p.x*2.+p.z),cos(clock*.65+ph+p.z*1.5))*.022*max(0.,p.y-2.4)*step(kd,.3);
      #endif
      #ifdef FLOAT
        float fh=instanceMatrix[3].x*.31+instanceMatrix[3].z*.17; wpos.y+=sin(clock*.5+fh)*.35; if(kd<.3){ float tail=max(0.,-p.y-.2); wpos.xz+=vec2(sin(clock*.9+fh+p.y*1.1),cos(clock*.7+fh+p.y*.9))*.16*tail; }
      #endif
      gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.);
      ${defs.includes('SWAP') ? SWAP_VERT.body : ''} }`, `#define FIN_CAST\n#define FIN_GILT vec3(1.24,.76,.25)\n#define FIN_EARTH vec3(.62,.40,.16)\nvarying vec3 col,lp,ln; varying float fo,kd; ${HEAD}${defs.includes('SWAP') ? SWAP_FRAG.head : 'uniform vec4 peek;\n'}${FIN_GLSL}${LINE}${AIR}
    void main(){ ${defs.includes('SWAP') ? SWAP_FRAG.body : ''}
      #ifndef FAR
        if(wpos.y>peek.y-1.7){ ${PEEK} }
      #endif
      vec3 V=normalize(cameraPosition-wpos),N=normalize(nrm); if(dot(N,V)<0.) N=-N; float dist=distance(cameraPosition,wpos);
      float lamp=max(0.,max(col.r,max(col.g,col.b))-1.02),tile=step(.8,kd)*step(kd,.9),raft=step(.65,kd)*step(kd,.75),pane=step(.3,kd)*step(kd,.4),soft=1.-smoothstep(.1,.28,kd),gilt=step(col.b,col.r*.55)*step(col.r*.45,col.g),metal=max(smoothstep(.92,.98,kd),tile*gilt),gem=1.-max(metal,soft);
      finOpen=mix(mix(fo,1.,.35*metal),1.,step(.001,lamp)); finFace=N; vec3 base=col; float roll=0.;
      // 瓦：一垄一垄顺着坡往下；远了自己淡掉
      if(tile>.5){ vec2 g=normalize(ln.xz+1e-5); float q=dot(lp.xz,vec2(g.y,-g.x))/.62,e=fract(q)-.5,fw=fwidth(q),k=1.-smoothstep(.18,.6,fw); roll=sqrt(max(0.,.25-e*e))*2.; base*=mix(1.,.66+.46*roll,k); N=normalize(N+vec3(g.y,0.,-g.x)*e*1.1*k*step(.2,abs(ln.y))); }
      if(raft>.5){ vec2 g=normalize(abs(lp.x)>abs(lp.z)?vec2(1.,0.):vec2(0.,1.)); float q=(abs(ln.x)>abs(ln.z)?lp.z:lp.x)/.55,k=1.-smoothstep(.2,.7,fwidth(q)); base*=mix(.8,.55+.6*smoothstep(.12,.2,abs(fract(q)-.5)),k); }
      vec3 c0;
      #ifdef FAR
        finSort(base); c0=metal>.5?finCast(base,.6,.55):base;
        #ifdef PAIRED
          if(kd<.3){ float q=texture2D(grain,wpos.xz*.19+wpos.y*.13).r*.55+texture2D(grain,wpos.zy*.43+wpos.x*.21).r*.45; c0*=mix(1.,.62+.85*smoothstep(.34,.66,q),1.-smoothstep(120.,420.,dist)); c0=mix(c0,vec3(1.,.86,.58)*dot(c0,vec3(.36,.52,.12)),.42*smoothstep(80.,260.,dist)); }
        #endif
      #else
        float pale=smoothstep(.5,.75,min(base.r,min(base.g,base.b))/max(max(base.r,base.g),max(base.b,.01)));
        c0=mix(finTone(base,wpos),base,min(1.,max(soft,pane)+step(.001,lamp)+gem*(.55+.3*pale)+smoothstep(90.,260.,dist)*(1.-metal)));
        #ifndef FIN_LOW
          N=finTurn(N,(.05+.2*metal)*(1.-soft)*(1.-smoothstep(25.,90.,dist)));
        #endif
      #endif
      vec3 R=reflect(-V,N); float nv=max(dot(N,V),0.),fr=pow(1.-nv,4.),nl=dot(N,LAMP),key=max(nl*.62+.38,0.),hot=pow(max(dot(R,LAMP),0.),mix(22.,48.,metal)),shut=mix(.42,1.,fo);
      vec3 c=c0*(around(N)*shut+KEY*key*.80*mix(.7,1.,fo)); if(metal>.5) c=finMetal(c0,N,V,finMirror(heaven(vec3(R.x,max(R.y,.02),R.z)),R,finRough),around(N)*1.25,vec3(1.2,1.04,.76),LAMP)+c0*.12;
      if(gem>0.) c+=gem*(1.-pane)*(c0*.10+(heaven(vec3(R.x,abs(R.y)*.8+.1,R.z))*(.05+.40*fr)+hot*.22)*mix(.35,1.,fo));
      if(pane>.5){ vec2 q=(abs(ln.x)>.5?lp.zy:lp.xy)/vec2(.42,.42); vec2 a=vec2(q.x+q.y,q.x-q.y); float k=1.-smoothstep(.25,.8,fwidth(q.y)*2.),l=max(smoothstep(.36,.42,abs(fract(a.x)-.5)),smoothstep(.36,.42,abs(fract(a.y)-.5))); // 颇梨的窗：斜格，里面是暖光
        vec3 warm=${glsl(0xffdc98)}*(1.05+.25*sin(lp.y*1.7)); c=mix(mix(base*.45+warm*.42,warm*.80,1.-l),mix(warm*.70,base,.25),1.-k); c=mix(c,${glsl(0xb9782c)}*.8,l*k*.8); c+=heaven(vec3(R.x,abs(R.y),R.z))*fr*.3; }
      c+=soft*c0*(.14+.42*max(0.,-nl)+.26*pow(1.-nv,2.))+c0*lamp*1.3;
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`, { vertexColors: true, extra: defs.includes('PAIRED') ? pairs : {} });

  // 花瓣：顶点颜色是（从根到尖，横着多偏，第几色：0 照每一朵自己的颜色）；花心照 shine 走金
  const lotus = (name, ...defs) => make(name, defs, `attribute float shine; varying vec3 col,hue; varying float sh; ${HEAD}${defs.includes('SWAP') ? SWAP_VERT.head : 'uniform vec4 peek;\n'}
    vec3 dye(float k){ ${hues} return vec3(1.); }
    void main(){ vec3 p=position,n=normal; col=color; sh=shine; hue=col.b<.05?vec3(1.):dye(floor(col.b*10.+.5)-1.);
      #ifdef USE_INSTANCING_COLOR
        if(col.b<.05) hue=instanceColor;
      #endif
      ${PLACE} gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.);
      ${defs.includes('SWAP') ? SWAP_VERT.body : ''} }`, `varying vec3 col,hue; varying float sh; ${HEAD}${defs.includes('SWAP') ? SWAP_FRAG.head : 'uniform vec4 peek;\n'}${AIR}
    void main(){ ${defs.includes('SWAP') ? SWAP_FRAG.body : ''} if(wpos.y>peek.y-1.7){ ${PEEK} }
      vec3 V=normalize(cameraPosition-wpos),N=normalize(nrm); if(dot(N,V)<0.) N=-N; float nl=dot(N,LAMP),nv=max(dot(N,V),0.),t=col.r,q=col.g,breath=.88+.12*sin(clock*.5+wpos.x*.31+wpos.z*.23);
      if(sh>.5){ vec3 c=mix(vec3(1.,.66,.20),vec3(1.,.82,.45),smoothstep(.8,.9,col.g))*(around(N)+KEY*max(nl*.6+.4,0.))+vec3(1.,.72,.3)*.22; gl_FragColor=vec4(veil(c,wpos),1.); }
      else { float white=smoothstep(.8,.95,min(hue.r,min(hue.g,hue.b))); vec3 root=mix(mix(hue,vec3(1.,.97,.86),.72),vec3(.93,.96,.78),white*.6),tip=hue*mix(vec3(.86,.80,.84),vec3(1.),white),c0=mix(root,hue,smoothstep(.10,.62,t)); c0=mix(c0,tip,smoothstep(.68,1.,t)*.7);
        #ifndef FAR
          float px=fwidth(q),v=pow(.5+.5*cos(q*34.),5.)*(1.-smoothstep(.02,.09,px))*smoothstep(.08,.3,t)*smoothstep(1.,.75,t); c0=mix(c0,c0*c0*1.02,v*.45); // 脉
        #endif
        vec3 pass=pow(min(c0*1.04+.01,vec3(1.)),vec3(1.15)); float inn=mix(.70,1.,smoothstep(0.,.5,t));
        vec3 c=c0*(around(N)*inn+KEY*max(nl*.6+.4,0.)*.72)+pass*(max(-nl,0.)*.55*KEY+.10+.24*pow(1.-nv,2.5)+.20*breath*inn);
        gl_FragColor=vec4(veil(c,wpos),1.); } ${OUT}}`, { vertexColors: true });

  // ---------- 地：金地、台阶、池底的金沙 ----------
  const ground = make('ground', [], `attribute float shine; varying vec3 col; varying float kd; ${HEAD} void main(){ vec3 p=position,n=normal; col=color; kd=shine; ${PLACE} gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`, `varying vec3 col; varying float kd; ${HEAD}${LINE}${AIR}${GLOW} uniform sampler2D foot; uniform vec4 peek;
    void main(){ vec3 V=cameraPosition-wpos; float D=length(V); V/=D; vec3 N=normalize(nrm); vec2 p=wpos.xz; float n1=texture2D(grain,p*.021).r,n2=texture2D(grain,p*.17+.3).r,near=1.-smoothstep(28.,90.,D),nv=max(dot(N,V),0.); vec3 c=col; vec3 o;
      if(kd<.3){ // 金沙：细细的沙纹；水里晃动的光
        float deep=clamp((${f2(POOL.water)}-wpos.y)/1.5,0.,1.),rip=.5+.5*sin(p.x*3.1+p.y*1.7+n1*16.); c=mix(${glsl(0xe9b85c)},${glsl(0xffe0a0)},n1*.6+n2*.25+rip*.15*near);
        vec2 q=p*.55; float a=texture2D(grain,q*.11+clock*.006).r,b=texture2D(grain,q*.13-clock*.007+.4).r,web=pow(1.-abs(a-b)*2.6,7.); c*=.90+.62*max(0.,web)*near; float glint=step(.985,fract(sin(dot(floor(p*22.),vec2(127.1,311.7)))*43758.5))*near*(1.-smoothstep(6.,18.,D)); c+=glint*.5*vec3(1.,.85,.5);
        o=c*(vec3(1.02,.95,.80)+petalLight(p)*.9); o=mix(o,o*vec3(.95,1.,1.04)+vec3(.0,.04,.07),deep*.7); }
      else if(N.y>.5){ float gold=step(col.b,col.r*.45); vec3 g0=c*mix(.88,1.10,n1)*mix(vec3(1.),vec3(1.06,1.02,.80),gold); float seam=0.,in2=0.,blue=0.;
        if(gold>.5&&near>0.){ vec2 q=abs(fract(p/4.+.5)-.5)*4.,r=p/4.+.5; float m=min(2.-q.x,2.-q.y),e=length(q),a=atan(q.y,q.x),leaf=.62+.30*abs(cos(a*2.)); seam=line(m,.030); in2=max(line(e-leaf,.022),line(m-.22,.012)); blue=(1.-smoothstep(.15,.17+fwidth(e),e)); vec2 d2=abs(fract(p+.5)-.5); float fine=(1.-smoothstep(12.,34.,D))*step(.24,m)*smoothstep(0.,.05,e-leaf); in2=max(in2,fine*.42*max(line(d2.x+d2.y-.5,.010),line(length(d2)-.13,.012))); float alt=mod(floor(r.x)+floor(r.y),2.);
          g0*=1.+.045*(alt-.5); g0=mix(g0,${glsl(0xfff2cf)},(max(seam*.8,in2*.62))*near); g0=mix(g0,${glsl(0x3f7fd0)},blue*near*.85*alt); g0=mix(g0,${glsl(0xe05a52)},blue*near*.85*(1.-alt)); }
        vec3 R=reflect(-V,normalize(N+vec3(n2-.5,0.,n1-.5)*.10)); float fr=.08+.46*pow(1.-nv,3.2),sheen=pow(max(dot(normalize(R*vec3(1.,1.,1.)),LAMP),0.),7.); float shut=texture2D(foot,(p+vec2(256.))/512.).r*step(abs(p.x),250.)*step(abs(p.y),250.);
        o=g0*(vec3(.74,.72,.68)+KEY*.42); o=mix(o,heaven(R)*mix(vec3(1.),c*1.25,.35),min(.62,fr*1.25)*(1.-.6*shut)); o+=petalLight(p)*.16*c+g0*sheen*.22; o*=mix(vec3(1.),vec3(.40,.34,.32),shut*.8);
        float th=length(p-vec2(${f2(X0 - THRONE.u)},0.)); o+=${glsl(0xffe3ac)}*.20*exp(-th*th/260.); }
      else { // 立面：台阶是白玉镶金；池壁、台壁一格一格嵌宝，金框，格里一朵花
        float s=abs(N.x)>.5?p.y:p.x,h=wpos.y; vec3 g=mix(${glsl(0xf7ecd6)},c,.35);
        if(kd>.6){ float L=1.6,q=(fract(s/L)-.5)*L,id=mod(floor(s/L),4.),y=h-(h<-.02?-1.05:0.),k=1.-smoothstep(.10,.45,fwidth(s)/L); y=h<0.?h+.52:fract(h/.55)*.55-.28; float hy=h<0.?.36:.17,w=fwidth(s)+.004; float in1=smoothstep(0.,w,.62-abs(q))*smoothstep(0.,w,hy-abs(y)); vec3 t=id<.5?${glsl(0x4a86c8)}:id<1.5?${glsl(0xf3ead9)}:id<2.5?${glsl(0xdb7a66)}:${glsl(0x9fd4d0)}; float e=length(vec2(q,y)*vec2(1.,1.3)),a=atan(y*1.3,q),leaf=hy*(.62+.30*abs(cos(a*2.))),fl=smoothstep(w,-w,abs(e-leaf)-.012)+smoothstep(w,-w,e-hy*.22);
          vec3 gold=${glsl(0xe8b450)}*mix(.92,1.06,n2); t=mix(t*mix(.88,1.06,n1),${glsl(0xffe3a0)},min(1.,fl)*.8); g=mix(mix(gold,${glsl(0xe6c48c)},.5),mix(gold,t,in1),k); }
        o=g*(around(N)*.98+KEY*max(dot(N,LAMP)*.6+.4,0.)*.80); if(h<${f2(POOL.water)}) o*=vec3(.80,.97,.96); o+=petalLight(p)*.22*c; }
      gl_FragColor=vec4(veil(o,wpos),1.);${OUT}}`, { vertexColors: true, extra: { foot: { value: null } } });

  // ---------- 水：低头看得见金沙，平着看映着天、重阁、花光 ----------
  const hx = X0 - HALL.u + HALL.hu, sx = X0 - HOUSE.u + HOUSE.hu, sz = HOUSE.v - HOUSE.hv;
  const water = make('water', [], `${HEAD} void main(){ vec3 p=position,n=vec3(0.,1.,0.); ${PLACE} gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`, `${HEAD}${AIR}${GLOW}
    // 倒影：反射的光碰到后殿、宝台、两座侧阁的正面，就回传它们的颜色（算出来的，不多画一遍）
    vec4 tiers(float y,float a,float w1,float w2,float w3,vec3 roof,vec3 wall){ float s=y<8.6?w1:y<11.8?mix(w1+3.4,w2,(y-8.6)/3.2):y<17.4?w2:y<20.4?mix(w2+3.,w3,(y-17.4)/3.):y<25.2?w3:mix(w3+3.,w3*.55,(y-25.2)/9.); float r=(y>8.6&&y<11.8||y>17.4&&y<20.4||y>25.2)?1.:0.; vec3 c=mix(wall*(.75+.25*step(.5,fract(a*.26))),roof,r); return vec4(c,(1.-smoothstep(s-.4,s+.4,a))*step(y,34.)); }
    vec4 city(vec3 p,vec3 R){ vec4 o=vec4(0.); if(R.x<-.02){ float t=(${f2(hx)}-p.x)/R.x; if(t>0.){ vec3 q=p+R*t; float y=q.y-${f2(DAIS.y)}; if(y<0.&&abs(q.z)<${f2(DAIS.half)}) o=vec4(${glsl(0xe2b457)},1.); else if(y>=0.) o=tiers(y,abs(q.z),27.,21.,15.,${glsl(0xeab347)},${glsl(0xe9b79a)}); }
        t=(${f2(sx)}-p.x)/R.x; if(t>0.){ vec3 q=p+R*t; vec4 h=tiers(q.y*1.3,abs(abs(q.z)-${f2(HOUSE.v)}),6.,4.6,3.3,q.z<0.?${glsl(0x3f86b8)}:${glsl(0xd9764f)},${glsl(0xf2dcc0)}); if(q.y<33.) o=mix(o,h,h.a); } }
      if(abs(R.z)>.02){ float t=(sign(R.z)*${f2(sz)}-p.z)/R.z; if(t>0.){ vec3 q=p+R*t; vec4 h=tiers(q.y*1.3,abs(q.x-${f2(X0 - HOUSE.u)}),9.,7.2,5.6,q.z<0.?${glsl(0x3f86b8)}:${glsl(0xd9764f)},${glsl(0xf2dcc0)}); o=mix(o,h,h.a); } } return o; }
    void main(){ vec3 V=cameraPosition-wpos; float D=length(V); V/=D; vec2 p=wpos.xz; float calm=1.-smoothstep(30.,220.,D);
      vec2 a=texture2D(grain,p*.045+vec2(clock*.010,clock*.006)).rr,b=texture2D(grain,p*.045+vec2(clock*.010+.02,clock*.006)).rr,e=texture2D(grain,p*.045+vec2(clock*.010,clock*.006+.02)).rr,f=texture2D(grain,p.yx*.16-vec2(clock*.02,clock*.013)).rr,g=texture2D(grain,p.yx*.16-vec2(clock*.02+.02,clock*.013)).rr; vec3 N=normalize(vec3((a.x-b.x)*.55+(f.x-g.x)*.22*calm,1.,(a.x-e.x)*.55+(f.x-g.x)*.18*calm)*vec3(mix(.35,1.,calm),1.,mix(.35,1.,calm)));
      vec3 R=reflect(-V,N); R.y=max(R.y,.012); float nv=max(dot(N,V),0.),F=.04+.90*pow(1.-nv,4.2); vec3 sky=heaven(R); if(wpos.x>-150.&&wpos.x<90.&&abs(p.y)<110.){ vec4 h=city(wpos,R); sky=mix(sky,h.rgb*(vec3(.86,.80,.72)),h.a*.88); }
      vec3 lit=petalLight(p); vec3 tint=${glsl(0x9fe2ee)}*1.02+lit*.4; float body=mix(.09,.36,smoothstep(20.,140.,D)); vec3 c=mix(tint,sky+lit*.22,F); float al=F+(1.-F)*body; c+=pow(max(dot(R,LAMP),0.),90.)*.8;
      float mist=1.-exp(-pow(D*.0015,1.5)); gl_FragColor=vec4(veil(c,wpos),mix(al,1.,mist*.6));${OUT}}`, { transparent: true, depthWrite: false, side: T.FrontSide });

  // ---------- 天网：一张张得匀匀的菱格珠网；近处看得清，远了化掉 ----------
  const net = make('net', [], `varying vec2 u; ${HEAD} void main(){ vec3 p=position,n=vec3(0.,1.,0.); u=uv; ${PLACE} gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`, `varying vec2 u; ${HEAD}${LINE}${AIR}
    void main(){ float D=distance(cameraPosition,wpos),keep=1.-smoothstep(34.,92.,D); if(keep<=0.) discard; vec2 e=fract(u)-.5,q=.5-abs(e); float cord=max(line(q.x*6.,.030),line(q.y*6.,.030)); vec2 k=(.5-abs(e))*6.; float d=length(k),fw=fwidth(d); float pearl=1.-smoothstep(.30,.30+fw*1.5,d),halo=exp(-d*d*2.6)*.35; float seed=min(k.x,k.y),along=abs(e.x)>abs(e.y)?u.y:u.x,small=(1.-smoothstep(.07,.07+fw,length(vec2(seed,(fract(along*6.)-.5)))))*(1.-smoothstep(20.,42.,D));
      vec3 c=mix(${glsl(0xfff0c4)},vec3(1.,.99,.95),pearl); float tw=.8+.2*sin(clock*.8+floor(u.x+.5)*2.1+floor(u.y+.5)*3.7); gl_FragColor=vec4(c*tw,clamp(max(max(cord*.55,pearl*.95),max(small*.8,halo*tw)),0.,1.)*keep);${OUT}}`, { transparent: true, depthWrite: false });
  return { jewel: jewel('jewel'), far: jewel('jewel-far', 'FAR'), rail: jewel('rail', 'SWAP'), tree: jewel('tree', 'PAIRED', 'SWAP'), treeFar: jewel('tree-far', 'PAIRED', 'SWAP', 'FAR'), music: jewel('music', 'FLOAT'), lotus: lotus('lotus', 'SWAP'), lotusFar: lotus('lotus-far', 'SWAP', 'FAR'), petal: lotus('petal'), ground, water, net, make };
}

export function dome(make) {
  const m = new T.Mesh(new T.SphereGeometry(300, 32, 20), make('sky', [], 'varying vec3 ray; void main(){ ray=position; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww; }', `
    varying vec3 ray; uniform sampler2D grain; uniform float clock; ${AIR}
    void main(){ vec3 d=normalize(ray); float h=abs(d.y); vec3 c=heaven(d); float t=clock*.0006;
      vec2 q=d.xz/(h+.30); float a=texture2D(grain,q*.12+t).r*.6+texture2D(grain,q*.37-t*1.6).r*.4,b=texture2D(grain,q*.12+t+vec2(.016,.010)).r*.6+texture2D(grain,q*.37-t*1.6+vec2(.016,.010)).r*.4,m=smoothstep(.46,.74,a)*smoothstep(.03,.20,h);
      vec3 lit=mix(${glsl(0xf6c9b4)},${glsl(0xfffaf0)},smoothstep(-.05,.07,a-b+.02)); c=mix(c,lit,m*.62);
      gl_FragColor=vec4(c,1.);${OUT}}`, { side: T.BackSide, depthWrite: false }));
  m.name = 'sky'; m.renderOrder = 3; m.frustumCulled = false;
  m.onBeforeRender = (r, s, camera) => { if (camera.far < 1500) { camera.far = 1500; camera.updateProjectionMatrix(); } }; return m;
}
// 一批朝着镜头的软光：rows = [x, y, z, 大小, r, g, b, 几分亮]。莲花各放自己颜色的光、宝座上的无量光、珠光都用它，一次画完
export function glows(rows, make) {
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('at', new T.InstancedBufferAttribute(Float32Array.from(rows.flatMap((r) => r.slice(0, 4))), 4)); g.setAttribute('tint', new T.InstancedBufferAttribute(Float32Array.from(rows.flatMap((r) => r.slice(4, 8))), 4)); g.instanceCount = rows.length;
  const m = new T.Mesh(g, make('glows', [], `attribute vec4 at,tint; varying vec2 u; varying vec4 c; uniform float clock; void main(){ u=position.xy; c=tint; vec4 v=viewMatrix*vec4(at.xyz,1.); float d=-v.z; c.a*=.86+.14*sin(clock*.5+at.x*.31+at.z*.23); c.a*=at.w<4.?smoothstep(1.5,5.,d)*(1.-smoothstep(70.,150.,d)):1.; v.xy+=u*at.w; v.z+=at.w<4.?at.w*.5:0.; gl_Position=projectionMatrix*v; }`,
    'varying vec2 u; varying vec4 c; void main(){ float r=length(u); if(r>1.) discard; float k=1.-r; gl_FragColor=vec4(c.rgb*c.a*k*k*(.35+.65*k),1.); }', { transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  m.name = 'glows'; m.frustumCulled = false; m.renderOrder = 7; return m;
}
// 无量光：宝座后面一片柔光，从中间往外化开，几道极淡的晕和慢慢转的光芒；没有硬的圈
export function aureole(r, make) {
  const m = new T.Mesh(new T.PlaneGeometry(r * 2, r * 2), make('aureole', [], 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `varying vec2 u; uniform float clock; uniform sampler2D grain;
    void main(){ float r=length(u); if(r>1.) discard; float a=atan(u.y,u.x),k=1.-r,ray=.5+.5*sin(a*24.+clock*.05)*.6+.2*sin(a*9.-clock*.03),ring=exp(-pow((r-.44)/.09,2.))*.40+exp(-pow((r-.66)/.11,2.))*.22; float l=exp(-r*r*7.)*.75+ring*(.75+.25*ray)+k*k*.30*(.6+.4*ray); l*=smoothstep(0.,.35,k); vec3 c=mix(vec3(1.,.95,.84),vec3(1.,.86,.62),smoothstep(.1,.7,r)); c=mix(c,vec3(.97,.90,1.),ring*.5); gl_FragColor=vec4(c,min(.92,l*.95)*(.95+.05*sin(clock*.4)));
      #include <colorspace_fragment>
    }`, { transparent: true, depthWrite: false }));
  m.name = 'aureole'; m.rotation.y = Math.PI / 2; m.renderOrder = 6; return m;
}
// 天网的几何：一格 6 米，每个结往下垂一点点
export function netSheet() {
  const N = NET, step = 6, nu = Math.round((N.u1 - N.u0) / step), nv = Math.round(N.half * 2 / step), p = [], uv = [], ix = [], q = Math.SQRT1_2;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = N.u0 + i * step, v = -N.half + j * step; p.push(X0 - u, N.y + 5 * Math.cos(v / N.half * 1.4) - 5 + 1.2 * Math.cos(i * .9), -v); uv.push((u + v) * q / step, (u - v) * q / step); if (i < nu && j < nv) { const a = i * (nv + 1) + j; ix.push(a, a + 1, a + nv + 2, a, a + nv + 2, a + nv + 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeBoundingSphere(); return g;
}
// 莲花的光落在水面、金沙、池边：一张小图，每朵花在自己的位置点一团自己的颜色
export function glowTexture(list, w = 160, h = 224) {
  const L = GLOWMAP, d = new Float32Array(w * h * 4), px = new Uint8Array(w * h * 4), c = new T.Color(), du = (L.u1 - L.u0) / w, dv = L.half * 2 / h;
  for (const f of list) { c.setHex(LOTUS[f.hue]); const x = (X0 - f.x - L.u0) / du, y = (f.z + L.half) / dv, r = f.size * 2.3; for (let j = Math.max(0, Math.floor(y - r / dv)); j <= Math.min(h - 1, y + r / dv); j++) for (let i = Math.max(0, Math.floor(x - r / du)); i <= Math.min(w - 1, x + r / du); i++) { const t = 1 - Math.hypot((i + .5 - x) * du, (j + .5 - y) * dv) / r; if (t > 0) { const o = (i + j * w) * 4, k = t * t * .8; d[o] += c.r * k; d[o + 1] += c.g * k; d[o + 2] += c.b * k; } } }
  for (let i = 0; i < d.length; i++) px[i] = i % 4 === 3 ? 255 : Math.round(255 * (1 - Math.exp(-d[i])));
  const t = new T.DataTexture(px, w, h, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
