// 静山寺 · 极乐世界的光、材质、天、水、金地（#794，sukhavati-scene.js 用）。天、光、远近的淡只写一份（AIR），所有材质共用；不用阴影、不用环境贴图。
// 经：「池中蓮花大如車輪，青色青光，黃色黃光，赤色赤光，白色白光」「黃金為地」「池底純以金沙布地」（佛说阿弥陀经），「亦無四時」（佛说无量寿经卷上）：没有太阳，不分时辰；光从莲花、金地、宝座来。
// 天色、柔光从哪边来、地上的纹、珠网的样子是设计。依据见 docs/sutra/places/sukhavati.md。
import * as T from '../vendor/three.module.min.js';
import { X0, HALL, HOUSE, DAIS, POOL, THRONE, NET, SHORE } from '../shared/sukhavati.js';
import { PEEK, SWAP_VERT, SWAP_FRAG } from './near-far.js';
import { FIN_GLSL, FIN_UNPACK } from './finish.js';
import { glsl, OUT as TONE } from './tushita-light.js';
import { TAU, rnd, seedAt } from './yama-forms.js';

const f2 = (v) => (v < 0 ? `(${(+v).toFixed(2)})` : (+v).toFixed(2)), f4 = (v) => (+v).toFixed(4);
// 四色莲：青、黄、赤、白；后面几种给宝座、到达处的大莲
export const LOTUS = [0x4d88f2, 0xf8c02c, 0xf04a66, 0xfffaf0, 0xf7a2b4, 0xbfe2ee];
// 七种宝树照《无量寿经》卷上的次序：金（银叶）、银（金叶）、琉璃（颇梨叶）、水精（琉璃叶）、珊瑚（玛瑙叶）、玛瑙（琉璃叶）、车𤦲（众宝叶）
export const TREES7 = [[0xe6ab3c, 0xeef3f4], [0xdfe6ec, 0xf6c452], [0x3a70c0, 0x9fe0d4], [0xd6ecee, 0x6fa8e4], [0xdc5f4c, 0xf6a274], [0xc77b45, 0x7cc0e6], [0xf3e8d8, 0x7fd09c]];
// 收色：暗的压深、颜色提一点，不发白（所有材质最后都过这一道）
const OUT = `{ vec3 g=gl_FragColor.rgb; float l=dot(g,vec3(.2126,.7152,.0722)); g=max(mix(vec3(l),g,1.20),0.); gl_FragColor.rgb=g*mix(.60,1.03,smoothstep(.02,.62,l)); }` + TONE;
export const GLOWMAP = { u0: 24, u1: 104, half: 56 };

export const AIR = `
const vec3 LAMP=vec3(.42,.80,.43);
const vec3 KEY=vec3(.86,.72,.50), EARTH=vec3(.62,.40,.16);
vec3 heaven(vec3 d){ float h=abs(d.y),w=.5-.5*d.x/max(length(d.xz),1e-3);
  vec3 c=mix(mix(${glsl(0xffd9a8)},${glsl(0xffe3a0)},w),mix(${glsl(0xf8d3b0)},${glsl(0xffd29a)},w),smoothstep(.02,.10,h)); c=mix(c,${glsl(0xd9e4ea)},smoothstep(.08,.19,h)); c=mix(c,${glsl(0x86c4ec)},smoothstep(.15,.36,h)); c=mix(c,${glsl(0x3f93d6)},smoothstep(.34,.95,h));
  return c+${glsl(0xffd488)}*.26*pow(w,5.)*exp(-h*6.); }
vec3 around(vec3 n){ return mix(vec3(.46,.29,.13),vec3(.62,.66,.70),n.y*.5+.5); }
// 宝座放出来的光：近的亮、远的暗，照得到的那一面亮
const vec3 SEAT=vec3(${f2(X0 - THRONE.u + 1)},${f2(DAIS.y + 7.4)},0.);
vec3 glory(vec3 p,vec3 n){ vec3 v=SEAT-p; float d=dot(v,v); return vec3(1.,.80,.50)*.95*(max(dot(n,v)/sqrt(d),0.)*.8+.2)/(1.+d/70.); }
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
  const calmer = { uTree: { value: TREES7.flat().map((h, i) => { const c = new T.Color(h); return i % 2 ? c.lerp(new T.Color(0xa9cfae), .30) : c.lerp(new T.Color(0xc9963e), .25); }) } }; // 叶色往青绿收一点、干色往金收一点，七种还分得出，成片不花
  const jewel = (name, ...defs) => make(name, defs.map((d) => (d === 'CARVED' ? 'CARVED 2.75' : d)), `attribute float shine; varying vec3 col,lp,ln; varying float fo,kd; ${HEAD}${defs.includes('SWAP') ? SWAP_VERT.head : 'uniform vec4 peek;\n'}
    #ifdef PAIRED
      attribute float pair; uniform vec3 uTree[14];
    #endif
    #ifdef BIRD
      attribute float flex;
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
      #ifdef BIRD
        float bh=instanceMatrix[3].x*1.7+instanceMatrix[3].z*2.3; if(flex>0.) wpos+=vec3(sin(clock*.7+bh),.35*sin(clock*1.4+bh),cos(clock*.5+bh))*.055*flex; else if(flex<0.) wpos.y+=(sin(clock*3.1+float(gl_InstanceID)*2.1+flex*1.1)*.62+.10)*-flex*length(im[0]);
      #endif
      #ifdef FLOAT
        float fh=instanceMatrix[3].x*.31+instanceMatrix[3].z*.17; wpos.y+=sin(clock*.5+fh)*.35; if(kd<.3){ float tail=max(0.,-p.y-.2); wpos.xz+=vec2(sin(clock*.9+fh+p.y*1.1),cos(clock*.7+fh+p.y*.9))*.16*tail; }
      #endif
      gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.);
      ${defs.includes('SWAP') ? SWAP_VERT.body : ''} }`, `#define FIN_CAST\n#define FIN_GILT vec3(1.24,.76,.25)\n#define FIN_EARTH vec3(.62,.40,.16)\nvarying vec3 col,lp,ln; varying float fo,kd; ${HEAD}${defs.includes('SWAP') ? SWAP_FRAG.head : 'uniform vec4 peek;\n'}${FIN_GLSL}${LINE}${AIR}
    void main(){ ${defs.includes('SWAP') ? SWAP_FRAG.body : ''}
      #if !defined(FAR)&&!defined(CALM)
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
          if(kd<.3){ float q=texture2D(grain,wpos.xz*.19+wpos.y*.13).r; c0*=mix(.50,1.12,smoothstep(2.6,8.2,lp.y))*mix(1.,.80+.42*smoothstep(.34,.66,q),1.-smoothstep(90.,260.,dist)); }
        #endif
      #else
        float pale=smoothstep(.5,.75,min(base.r,min(base.g,base.b))/max(max(base.r,base.g),max(base.b,.01)));
        c0=mix(finTone(base,wpos),base,min(1.,max(soft,pane)+step(.001,lamp)+gem*(.55+.3*pale)+smoothstep(90.,260.,dist)*(1.-metal)));
        #ifndef FIN_LOW
          N=finTurn(N,(.05+.2*metal)*(1.-soft)*(1.-smoothstep(25.,90.,dist)));
        #endif
      #endif
      #ifdef CARVED
        // 金上细刻：一格一朵卷草，刻线凹进去、发暗，棱上磨亮（宝座的座身、四根宝柱）
        float cut=0.; if(metal>.5&&lp.y<CARVED){ vec2 rel=lp.xz; float n=60.; if(length(max(abs(lp.xz)-${f2(THRONE.post * .71)},0.)+min(abs(lp.xz)-${f2(THRONE.post * .71)},0.))<.75){ rel=lp.xz-sign(lp.xz)*${f2(THRONE.post * .71)}; n=5.; }
          float r=length(rel),g=6.2832*r/n,ta=atan(rel.y,rel.x)/6.2832; vec2 q=vec2(ta*n,(lp.y-r*.9)/(n<9.?.27:.36)); q.x+=.5*mod(floor(q.y),2.); vec2 e=fract(q)-.5; float d=length(e),a=atan(e.y,e.x),px=max(length(dFdx(lp)),length(dFdy(lp)))/g,k=1.-smoothstep(.05,.20,px); if(k>.01&&abs(ln.y)<.93){ float h=.5+.5*cos(d*25.-a)*smoothstep(.5,.40,d); h=mix(h,.12,smoothstep(.42,.47,max(abs(e.x),abs(e.y)))); cut=k*(1.-h);
            vec3 X=dFdx(wpos),Y=dFdy(wpos),r1=cross(Y,N),r2=cross(N,X); float det=dot(X,r1); vec3 bent=normalize(abs(det)*N-sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*.010*k); N=normalize(mix(N,bent,.8)); c0*=mix(1.12,.42,cut); } else c0*=mix(1.,.80,step(abs(ln.y),.93)); }
      #endif
      #ifdef PAIRED
        if(kd>.11&&kd<.14){ // 树冠：一片压一片的叶，尖朝下；每片深浅不同，远了自己化掉
          vec2 g=vec2(atan(lp.z,lp.x)*3.6+lp.y*.35,lp.y*2.6); float row=floor(g.y),x=fract(g.x+.5*mod(row,2.))-.5,y=fract(g.y),tone=fract(sin(dot(vec2(floor(g.x+.5*mod(row,2.)),row),vec2(127.1,311.7)))*43758.5),k=1.-smoothstep(.12,.45,fwidth(lp.y)*2.6);
          float edge=y-abs(x)*abs(x)*2.6,leafy=smoothstep(.0,.16,edge); c0*=mix(1.,mix(.58,mix(1.14,.80,y)*(.90+.20*tone),leafy)*(1.-.18*(1.-smoothstep(.0,.05,abs(x)))),k); }
      #endif
      vec3 R=reflect(-V,N); float nv=max(dot(N,V),0.),fr=pow(1.-nv,4.),nl=dot(N,LAMP),key=max(nl*.62+.38,0.),hot=pow(max(dot(R,LAMP),0.),mix(22.,48.,metal)),shut=mix(.26,1.,fo);
      vec3 c=c0*(around(N)*shut+KEY*key*.80*mix(.42,1.,fo)+glory(wpos,N)*mix(.6,1.,fo)); if(metal>.5) c=finMetal(c0,N,V,finMirror(heaven(vec3(R.x,max(R.y,.02),R.z)),R,finRough),around(N)*1.1*mix(.6,1.,fo),vec3(1.2,1.04,.76),LAMP)+c0*(.05+glory(wpos,N)*.8);
      if(gem>0.) c+=gem*(1.-pane)*(c0*.10+(heaven(vec3(R.x,abs(R.y)*.8+.1,R.z))*(.05+.40*fr)+hot*.22)*mix(.35,1.,fo));
      if(pane>.5){ vec2 q=(abs(ln.x)>.5?lp.zy:lp.xy)/vec2(.42,.42); vec2 a=vec2(q.x+q.y,q.x-q.y); float k=1.-smoothstep(.25,.8,fwidth(q.y)*2.),l=max(smoothstep(.36,.42,abs(fract(a.x)-.5)),smoothstep(.36,.42,abs(fract(a.y)-.5))); // 颇梨的窗：斜格，里面是暖光
        vec3 warm=${glsl(0xffdc98)}*(1.05+.25*sin(lp.y*1.7)); c=mix(mix(base*.45+warm*.42,warm*.80,1.-l),mix(warm*.70,base,.25),1.-k); c=mix(c,${glsl(0xb9782c)}*.8,l*k*.8); c+=heaven(vec3(R.x,abs(R.y),R.z))*fr*.3; }
      c+=soft*c0*(.14+.42*max(0.,-nl)+.26*pow(1.-nv,2.))+c0*lamp*1.3;
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`, { vertexColors: true, side: defs.includes('ONE') ? T.FrontSide : T.DoubleSide, extra: defs.includes('PAIRED') ? calmer : {} });

  // 花瓣：顶点颜色是（从根到尖，横着多偏，第几色：0 照每一朵自己的颜色）；花心照 shine 走金
  const lotus = (name, ...defs) => make(name, defs, `attribute float shine; varying vec3 col,hue; varying float sh; ${HEAD}${defs.includes('SWAP') ? SWAP_VERT.head : 'uniform vec4 peek;\n'}
    vec3 dye(float k){ ${hues} return vec3(1.); }
    void main(){ vec3 p=position,n=normal; col=color; sh=shine; hue=col.b<.05?vec3(1.):dye(floor(col.b*10.+.5)-1.);
      #ifdef USE_INSTANCING_COLOR
        if(col.b<.05) hue=instanceColor;
      #endif
      ${PLACE} gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.);
      ${defs.includes('SWAP') ? SWAP_VERT.body : ''} }`, `varying vec3 col,hue; varying float sh; ${HEAD}${defs.includes('SWAP') ? SWAP_FRAG.head : 'uniform vec4 peek;\n'}${AIR}
    void main(){ ${defs.includes('SWAP') ? SWAP_FRAG.body : ''}
      #ifndef CALM
        if(wpos.y>peek.y-1.7){ ${PEEK} }
      #endif
      vec3 V=normalize(cameraPosition-wpos),N=normalize(nrm); if(dot(N,V)<0.) N=-N; float nl=dot(N,LAMP),nv=max(dot(N,V),0.),t=col.r,q=col.g,breath=.88+.12*sin(clock*.5+wpos.x*.31+wpos.z*.23);
      if(sh>.5){ vec3 c=mix(vec3(.86,.50,.13),vec3(1.,.74,.34),smoothstep(.8,.9,col.g))*(around(N)+KEY*max(nl*.6+.4,0.))+vec3(1.,.72,.3)*.22; gl_FragColor=vec4(veil(c,wpos),1.); }
      else { float white=smoothstep(.8,.95,min(hue.r,min(hue.g,hue.b))); vec3 root=mix(mix(hue,vec3(1.,.97,.86),.72),vec3(.93,.96,.78),white*.6),tip=hue*mix(vec3(.86,.80,.84),vec3(1.),white),c0=mix(root,hue,smoothstep(.10,.62,t)); c0=mix(c0,tip,smoothstep(.68,1.,t)*.7);
        #ifndef FAR
          float px=fwidth(q),v=pow(.5+.5*cos(q*34.),5.)*(1.-smoothstep(.02,.09,px))*smoothstep(.08,.3,t)*smoothstep(1.,.75,t); c0=mix(c0,c0*c0*1.02,v*.45); // 脉
        #endif
        vec3 pass=pow(min(c0*1.04+.01,vec3(1.)),vec3(1.15)); float inn=mix(.70,1.,smoothstep(0.,.5,t));
        vec3 c=c0*(around(N)*inn+KEY*max(nl*.6+.4,0.)*.72)+pass*(max(-nl,0.)*.55*KEY+.10+.24*pow(1.-nv,2.5)+.20*breath*inn);
        gl_FragColor=vec4(veil(c,wpos),1.); } ${OUT}}`, { vertexColors: true });

  const hx = X0 - HALL.u + HALL.hu, sx = X0 - HOUSE.u + HOUSE.hu, sz = HOUSE.v - HOUSE.hv;
  const CITY = `
    // 倒影：反射的光碰到后殿、宝台、两座侧阁的正面，就回传它们的颜色（算出来的，不多画一遍）
    vec4 tiers(float y,float a,float w1,float w2,float w3,vec3 roof,vec3 wall){ float s=y<8.6?w1:y<11.8?mix(w1+3.4,w2,(y-8.6)/3.2):y<17.4?w2:y<20.4?mix(w2+3.,w3,(y-17.4)/3.):y<25.2?w3:mix(w3+3.,w3*.55,(y-25.2)/9.); float r=(y>8.6&&y<11.8||y>17.4&&y<20.4||y>25.2)?1.:0.; float f=fract(a/3.4),e=fwidth(a)/3.4+.02,k=1.-smoothstep(.12,.5,e); vec3 bay=mix(wall,${glsl(0x24508c)},smoothstep(.36-e,.36+e,abs(f-.5))); bay=mix(bay,${glsl(0xa8382a)},smoothstep(.43-e,.43+e,abs(f-.5))); vec3 c=mix(mix(wall*.72,bay,k),roof*(.82+.18*smoothstep(.0,3.,mod(y,8.8))),r); return vec4(c,(1.-smoothstep(s-.4,s+.4,a))*step(y,34.)); }
    vec4 city(vec3 p,vec3 R){ vec4 o=vec4(0.); if(R.x<-.02){ float t=(${f2(hx)}-p.x)/R.x; if(t>0.){ vec3 q=p+R*t; float y=q.y-${f2(DAIS.y)}; if(y<0.&&abs(q.z)<${f2(DAIS.half)}) o=vec4(${glsl(0xf0dcb0)},.55); else if(y>=0.) o=tiers(y,abs(q.z),27.,21.,15.,${glsl(0xe6ae44)},${glsl(0xf2cd86)}); }
        t=(${f2(X0 - THRONE.u + 2)}-p.x)/R.x; if(t>0.){ vec3 q=p+R*t; float y=q.y-${f2(DAIS.y)},z=abs(q.z); if(y>0.){ float w=y<2.2?3.6:y<5.2?3.+(y-2.2)*.9:0.; float a=1.-smoothstep(w-.3,w+.3,z); if(y>${f2(THRONE.tent - 2.6)}&&y<${f2(THRONE.tent)}) a=1.-smoothstep(7.2,7.8,z); vec3 k=y<2.2?${glsl(0xd9a03a)}:y<5.2?${glsl(0xf6b8b4)}:${glsl(0xe0714e)}; float m=1.-smoothstep(.22,.42,abs(z-4.7)); if(y<12.4) { a=max(a,m); k=mix(k,${glsl(0xd9a03a)},m); } o=mix(o,vec4(k,1.),a); o.rgb+=vec3(1.,.80,.46)*.8*exp(-(z*z+(y-7.2)*(y-7.2))/16.); o.a=max(o.a,exp(-(z*z+(y-7.2)*(y-7.2))/16.)); } }
        t=(${f2(sx)}-p.x)/R.x; if(t>0.){ vec3 q=p+R*t; vec4 h=tiers(q.y*1.3,abs(abs(q.z)-${f2(HOUSE.v)}),6.,4.6,3.3,q.z<0.?${glsl(0x3f86b8)}:${glsl(0xd9764f)},${glsl(0xf2dcc0)}); if(q.y<33.) o=mix(o,h,h.a); } }
      if(abs(R.z)>.02){ float t=(sign(R.z)*${f2(sz)}-p.z)/R.z; if(t>0.){ vec3 q=p+R*t; vec4 h=tiers(q.y*1.3,abs(q.x-${f2(X0 - HOUSE.u)}),9.,7.2,5.6,q.z<0.?${glsl(0x3f86b8)}:${glsl(0xd9764f)},${glsl(0xf2dcc0)}); o=mix(o,h,h.a); } } return o; }`;
  // ---------- 地：金地、台阶、池底的金沙 ----------
  const ground = make('ground', [], `attribute float shine; varying vec3 col; varying float kd; ${HEAD} void main(){ vec3 p=position,n=normal; col=color; kd=shine; ${PLACE} gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`, `varying vec3 col; varying float kd; ${HEAD}${LINE}${AIR}${GLOW} uniform sampler2D foot; uniform vec4 peek; ${CITY}
    void main(){ vec3 V=cameraPosition-wpos; float D=length(V); V/=D; vec3 N=normalize(nrm); vec2 p=wpos.xz; float n1=texture2D(grain,p*.021).r,n2=texture2D(grain,p*.17+.3).r,near=1.-smoothstep(28.,90.,D),nv=max(dot(N,V),0.); vec3 c=col; vec3 o;
      if(kd<.3){ // 金沙：细细的沙纹；水里晃动的光
        float deep=clamp((${f2(POOL.water)}-wpos.y)/1.4,0.,1.),rip=.5+.5*sin(p.x*3.1+p.y*1.7+n1*16.); c=mix(${glsl(0xe0a544)},${glsl(0xffe2a6)},clamp(n1*.7+n2*.3+rip*.22*near,0.,1.));
        vec2 q=p*.62; float a=texture2D(grain,q*.11+clock*.006).r,b=texture2D(grain,q*.13-clock*.007+.4).r,e=texture2D(grain,q*.23+clock*.009+.7).r,web=pow(max(0.,1.-abs(a-b)*3.),6.)+.6*pow(max(0.,1.-abs(b-e)*3.4),8.); c*=.86+.70*web*near;
        // 一粒粒的金沙：三种大小，会闪
        float fine=1.-smoothstep(7.,24.,D); for(float s=9.;s<40.;s*=2.1){ vec2 g=p*s,id=floor(g); float h=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5),r=length(fract(g)-.5-.28*(vec2(h,fract(h*7.))-.5)); float dot1=(1.-smoothstep(.16,.16+fwidth(g.x)*1.4,r))*step(.80,h); c=mix(c,h>.93?vec3(1.35,1.02,.46):vec3(.80,.45,.11),dot1*fine*(h>.93?.55+.45*sin(clock*1.6+h*90.):.55)); }
        o=c*(vec3(1.16,1.06,.92)+petalLight(p)*.8); }
      else if(N.y>.5){ float gold=step(col.b,col.r*.45),shut=texture2D(foot,(p+vec2(256.))/512.).r*step(abs(p.x),250.)*step(abs(p.y),250.); vec3 g0=c*mix(.84,1.12,n1),gem=vec3(0.); float H=0.,cut=0.,isGem=0.;
        if(gold>.5){ g0=mix(${glsl(0xb07b32)},${glsl(0xd8a54e)},.20+.65*n1); if(near>0.){
          // 每 12 米一道七宝的嵌边，把大块地分开；中间每 4 米一格宝相花，花瓣是浮起来的，底子细细刻满卷草一样的回纹
          vec2 b2=abs(fract(p/12.)-.5)*12.; float b=min(b2.x,b2.y),along=b2.x<b2.y?p.y:p.x,wide=.46,w=fwidth(p.x)+fwidth(p.y)+.002; vec2 r=p/4.+.5,q=abs(fract(r)-.5)*4.; float m=min(2.-q.x,2.-q.y),e=length(q),a=atan(q.y,q.x),alt=mod(floor(r.x)+floor(r.y),2.),leaf=.78+.26*abs(cos(a*2.)),leaf2=.42+.13*abs(sin(a*2.));
          if(b<wide){ float s=along/.74,id=mod(floor(s),7.); vec2 f=vec2((fract(s)-.5)*.74,b); float d=(abs(f.x)+abs(f.y)*.86)-.29; isGem=(1.-smoothstep(-w,w,d))*near; gem=id<.5?${glsl(0x2a5cb4)}:id<1.5?${glsl(0xf3ead8)}:id<2.5?${glsl(0xc8382c)}:id<3.5?${glsl(0x8fdcd8)}:id<4.5?${glsl(0xe07f4a)}:id<5.5?${glsl(0xdfe8ee)}:${glsl(0x3f9f78)}; gem*=mix(.72,1.12,n2)+.35*max(0.,-d*3.); H=max(H,isGem*.6); cut=max(line(b-wide+.03,.018),line(d-.04,.012)); }
          else { float edge=line(m-.10,.014)+line(m-.20,.010)*step(.5,b-wide); H=smoothstep(leaf+.05,leaf-.15,e)*.55+smoothstep(leaf2+.04,leaf2-.12,e)*.5; H*=1.-.35*smoothstep(.0,.06,abs(fract(a/1.5708)-.5)*e)*0.; cut=max(max(line(e-leaf,.016),line(e-leaf2,.013)),edge*.8);
            float vein=line(fract(a*8./6.2832*2.)-.5,.045)*step(leaf2,e)*step(e,leaf)*.5,fineK=1.-smoothstep(9.,26.,D); vec2 g=abs(fract(p*2.5)-.5); float weave=max(line(abs(g.x-g.y),.030),line(max(g.x,g.y)-.30,.024))*step(leaf+.05,e)*step(.24,m); cut=max(cut,max(vein*.8,weave*.42)*fineK); isGem=(1.-smoothstep(.15,.15+w,e))*near; gem=alt>.5?${glsl(0x2a5cb4)}:${glsl(0xc8382c)}; }
          vec3 X=dFdx(wpos),Y=dFdy(wpos),r1=cross(Y,N),r2=cross(N,X); float det=dot(X,r1),hx=dFdx(H),hy=dFdy(H); vec3 bent=normalize(abs(det)*N-sign(det)*(hx*r1+hy*r2)*.048); N=normalize(mix(N,bent,near*(1.-smoothstep(.35,1.2,length(vec2(hx,hy)))*.6))); g0*=1.-cut*.55*near; g0+=g0*.55*near*line(m-.055,.012); g0=mix(g0,g0*1.22,clamp(H,0.,1.)*near); } }
        vec3 R=reflect(-V,normalize(N+vec3(n2-.5,0.,n1-.5)*.05)); R.y=max(R.y,.02); nv=max(dot(N,V),0.); float fr=pow(1.-nv,2.2),sheen=pow(max(dot(R,LAMP),0.),10.); vec3 env=heaven(vec3(R.x,R.y*.8+.03,R.z)); vec3 flat0=reflect(-V,normalize(vec3((n2-.5)*.05,1.,(n1-.5)*.05))); flat0.y=max(flat0.y,.02); vec4 h=city(wpos,flat0); env=mix(mix(env,dot(env,vec3(.3,.5,.2))*vec3(1.12,.98,.80),.62),h.rgb*.80,h.a*.92);
        vec3 lit=around(N)*mix(1.,.30,shut)+KEY*(.62*max(dot(N,LAMP),0.)+.12)*mix(1.,.45,shut); if(gold>.5) lit=mix(lit,vec3(dot(lit,vec3(.33))),.6);
        vec3 metal=g0*(lit*.50+env*(.40+.75*fr)*mix(1.,.55,shut)+sheen*vec3(1.,.90,.70)*.9*(1.-shut))+env*fr*.26*mix(1.,.6,shut); vec3 stone=gem*(lit*1.1)+env*(.06+.40*fr); o=gold>.5?mix(metal,stone,isGem):g0*lit*1.05+env*fr*.25;
        if(D<26.){ vec2 g=p/1.15,id=floor(g); vec3 h=fract(sin(vec3(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3)),dot(id,vec2(419.2,371.9))))*43758.5); vec2 q=(fract(g)-.5-(h.xy-.5)*.6)*1.15; float a=h.z*6.28; q=mat2(cos(a),sin(a),-sin(a),cos(a))*q; float d=length(vec2(q.x*(1.5+q.y*5.),q.y))-.085,w=fwidth(g.x)*.7; float on=step(.52,h.z)*(1.-smoothstep(17.,26.,D)); vec3 leaf=mix(${glsl(0xfff6ea)},${glsl(0xf6a9b6)},step(.78,h.x))*(.86+1.8*max(0.,q.y)); o=mix(o,o*.62,(1.-smoothstep(0.,.05,length(vec2(q.x*(1.5+q.y*5.)-.02,q.y+.025))-.085))*on*.6); o=mix(o,leaf*(lit*.95+.1),(1.-smoothstep(-w,w,d))*on); }
        o+=petalLight(p)*.16*g0+g0*glory(wpos,N)*vec3(.90,1.06,1.7)*.24; }
      else { // 立面：台阶是白玉镶金；池壁、台壁一格一格嵌宝，金框，格里一朵花
        float s=abs(N.x)>.5?p.y:p.x,h=wpos.y; vec3 g=mix(${glsl(0xf7ecd6)},c,.35);
        if(kd>.6){ float L=1.6,q=(fract(s/L)-.5)*L,id=mod(floor(s/L),4.),y=h-(h<-.02?-1.05:0.),k=1.-smoothstep(.10,.45,fwidth(s)/L); y=h<0.?h+.52:fract(h/.55)*.55-.28; float hy=h<0.?.36:.17,w=fwidth(s)+.004; float in1=smoothstep(0.,w,.62-abs(q))*smoothstep(0.,w,hy-abs(y)); vec3 t=id<.5?${glsl(0x4a86c8)}:id<1.5?${glsl(0xf3ead9)}:id<2.5?${glsl(0xdb7a66)}:${glsl(0x9fd4d0)}; float e=length(vec2(q,y)*vec2(1.,1.3)),a=atan(y*1.3,q),leaf=hy*(.62+.30*abs(cos(a*2.))),fl=smoothstep(w,-w,abs(e-leaf)-.012)+smoothstep(w,-w,e-hy*.22);
          vec3 gold=${glsl(0xe8b450)}*mix(.92,1.06,n2); t=mix(t*mix(.88,1.06,n1),${glsl(0xffe3a0)},min(1.,fl)*.8); g=mix(mix(gold,${glsl(0xe6c48c)},.5),mix(gold,t,in1),k); }
        else if(p.x>38.){ float r=fract(h/.25714),q=(fract(s/1.2)-.5)*1.2,k=1.-smoothstep(.04,.16,fwidth(h)/.257),w=fwidth(s)+.003; g=mix(g,${glsl(0xe2a63a)},step(.74,r)*k*.85); g=mix(g,fract(s/2.4)>.5?${glsl(0x3f7fc8)}:${glsl(0xd8604c)},(1.-smoothstep(.0,w,abs(q)*.5+abs(r-.37)*.2571-.055))*k); g*=1.22; } // 进门的七段阶：每一级金边，立面一颗颗嵌宝
        o=g*(around(N)*.92+KEY*max(dot(N,LAMP)*.6+.4,0.)*.80+glory(wpos,N)); o+=petalLight(p)*.22*c; }
      gl_FragColor=vec4(veil(o,wpos),1.);${OUT}}`, { vertexColors: true, extra: { foot: { value: null } } });

  // ---------- 水：低头看得见金沙，平着看映着天、重阁、花光 ----------
  const water = make('water', [], `${HEAD} void main(){ vec3 p=position,n=vec3(0.,1.,0.); ${PLACE} gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`, `${HEAD}${AIR}${GLOW}
    ${CITY}
    void main(){ vec3 V=cameraPosition-wpos; float D=length(V); V/=D; vec2 p=wpos.xz; float calm=1.-smoothstep(30.,220.,D);
      vec2 a=texture2D(grain,p*.045+vec2(clock*.010,clock*.006)).rr,b=texture2D(grain,p*.045+vec2(clock*.010+.05,clock*.006)).rr,e=texture2D(grain,p*.045+vec2(clock*.010,clock*.006+.05)).rr,f=texture2D(grain,p.yx*.16-vec2(clock*.02,clock*.013)).rr,g=texture2D(grain,p.yx*.16-vec2(clock*.02+.05,clock*.013)).rr; vec3 N=normalize(vec3((a.x-b.x)*.20+(f.x-g.x)*.09*calm,1.,(a.x-e.x)*.20+(f.x-g.x)*.07*calm)*vec3(mix(.35,1.,calm),1.,mix(.35,1.,calm)));
      N=normalize(mix(vec3(0.,1.,0.),N,mix(.45,.75,calm))); vec3 R=reflect(-V,N); R.y=max(R.y,.012); float nv=max(dot(vec3(0.,1.,0.),V),.02),F=.03+.94*pow(1.-max(dot(N,V),0.),3.4);
      // 照见的天取高一点的青（清凉），楼阁照样映在里面
      vec3 sky=heaven(vec3(R.x*.8,R.y*.9+.34,R.z*.8)); if(wpos.x>-150.&&wpos.x<90.&&abs(p.y)<110.){ vec4 h=city(wpos,R); sky=mix(sky,h.rgb*vec3(.80,.86,.92),h.a*.80); }
      // 水自己几乎没有颜色：低头看直透到底；看得越平、水路越长，越转成清亮的青碧
      vec3 lit=petalLight(p); float path=1.4/nv,body=.93*smoothstep(2.3,7.8,path)+.02; vec3 tint=mix(${glsl(0x5ed4ea)},${glsl(0x1c9ad6)},smoothstep(5.,18.,path))*(.86+.16*(a.x-.5)*4.*calm)+lit*.20; float al=1.-(1.-F)*(1.-body); vec3 c=(tint*body*(1.-F)+(sky+lit*.18)*F)/al;
      float spark=pow(max(dot(R,LAMP),0.),220.); c+=spark*1.4; al=max(al,spark); float mist=1.-exp(-pow(D*.0015,1.5)); gl_FragColor=vec4(mix(c,veil(c,wpos),.7),mix(al,1.,mist*.6));${OUT}}`, { transparent: true, depthWrite: false, side: T.FrontSide });

  // ---------- 天网：一张张得匀匀的菱格珠网；近处看得清，远了化掉 ----------
  const net = make('net', [], `varying vec2 u; ${HEAD} void main(){ vec3 p=position,n=vec3(0.,1.,0.); u=uv; ${PLACE} gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`, `varying vec2 u; ${HEAD}${LINE}${AIR}
    void main(){ float D=distance(cameraPosition,wpos),keep=1.-smoothstep(34.,92.,D); if(keep<=0.) discard; vec2 e=fract(u)-.5,q=.5-abs(e); float cord=max(line(q.x*6.,.030),line(q.y*6.,.030)); vec2 k=(.5-abs(e))*6.; float d=length(k),fw=fwidth(d); float pearl=1.-smoothstep(.30,.30+fw*1.5,d),halo=exp(-d*d*2.6)*.35; float seed=min(k.x,k.y),along=abs(e.x)>abs(e.y)?u.y:u.x,small=(1.-smoothstep(.07,.07+fw,length(vec2(seed,(fract(along*6.)-.5)))))*(1.-smoothstep(20.,42.,D));
      vec3 c=mix(${glsl(0xfff0c4)},vec3(1.,.99,.95),pearl); float tw=.8+.2*sin(clock*.8+floor(u.x+.5)*2.1+floor(u.y+.5)*3.7); gl_FragColor=vec4(c*tw,clamp(max(max(cord*.55,pearl*.95),max(small*.8,halo*tw)),0.,1.)*keep);${OUT}}`, { transparent: true, depthWrite: false });
  // CALM：离访客远的，不会挡在镜头前面，不用挖洞，显卡可以先比深度再上色（#794 压毫秒）；ONE：封起来的形体，只画朝外的一面
  return { jewel: jewel('jewel'), calm: jewel('jewel-calm', 'CALM'), wall: jewel('wall', 'ONE'), wallCalm: jewel('wall-calm', 'CALM', 'ONE'), gild: low ? null : jewel('gild', 'CARVED'), far: jewel('jewel-far', 'FAR', 'ONE'), pad: jewel('pad', 'SWAP'), rail: jewel('rail', 'SWAP', 'ONE'), railCalm: jewel('rail-calm', 'CALM', 'ONE'), railFar: jewel('rail-far', 'CALM', 'SWAP'), railFarCalm: jewel('rail-far-calm', 'CALM'), tree: jewel('tree', 'PAIRED', 'SWAP'), treeCalm: jewel('tree-calm', 'PAIRED', 'CALM'), treeFar: jewel('tree-far', 'PAIRED', 'FAR'), music: jewel('music', 'FLOAT'), bird: jewel('bird', 'BIRD'), lotus: lotus('lotus', 'SWAP'), lotusCalm: lotus('lotus-calm', 'CALM'), lotusFar: lotus('lotus-far', 'CALM', 'FAR'), petal: lotus('petal'), ground, water, net, make };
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
// 天雨曼陀罗华（经「晝夜六時，天雨曼陀羅華」）：访客四周 30 米里慢慢飘下来，走到哪里都有；落到地上、水上就不见了。白的多，淡红的少（设计）
export function rain(n, make, uniforms) {
  const g = new T.InstancedBufferGeometry(), p = [], ix = []; for (let i = 0; i <= 4; i++) for (const s of [-1, 0, 1]) { const y = i / 4; p.push(s * Math.sin(Math.PI * Math.min(.94, .10 + y * .82)) * .52, y - .5, Math.abs(s) * .16 + (y - .5) ** 2 * .7); if (i && s < 1) { const a = i * 3 + s + 1; ix.push(a - 3, a - 2, a + 1, a - 3, a + 1, a); } }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); seedAt(43); g.setAttribute('at', new T.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => rnd()), 4)); g.instanceCount = n;
  const m = new T.Mesh(g, make('rain', [], `attribute vec4 at; uniform float clock; uniform vec4 peek; varying vec3 wpos,tone; varying float up;
    void main(){ float t=fract(at.y+clock/(26.+10.*at.w)),a=clock*(.5+at.w*.6)+at.x*40.; vec2 home=at.xz*60.+vec2(sin(t*21.+at.w*9.),cos(t*17.+at.x*9.))*1.3; vec2 c=peek.xz+mod(home-peek.xz,60.)-30.; float s=.15+.13*at.w; vec3 q=position*s*(smoothstep(0.,.08,t))*(1.-smoothstep(24.,30.,length(c-peek.xz)));
      q.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xy; float k=a*.7+at.z*6.; q.yz=mat2(cos(k),sin(k),-sin(k),cos(k))*q.yz; wpos=vec3(c.x,peek.y-3.5+(1.-t)*22.,c.y)+q; up=position.y+.5; tone=mix(${glsl(0xfffaf0)},${glsl(0xf7a8b8)},step(.76,at.x)); gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`,
    `varying vec3 wpos,tone; varying float up; ${AIR} void main(){ vec3 n=normalize(cross(dFdx(wpos),dFdy(wpos))); gl_FragColor=vec4(veil(tone*(.72+.30*abs(dot(n,LAMP))+.14*up),wpos),1.);${OUT}}`, { extra: uniforms }));
  m.name = 'rain'; m.frustumCulled = false; return m;
}
// 无量光：宝座后面一片柔光，从中间往外化开，几道极淡的晕和慢慢转的光芒；没有硬的圈
export function aureole(r, make) {
  const m = new T.Mesh(new T.PlaneGeometry(r * 2, r * 2), make('aureole', [], 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', `varying vec2 u; uniform float clock; uniform sampler2D grain;
    void main(){ float r=length(u); if(r>1.) discard; float a=atan(u.y,u.x),k=1.-r,ray=.5+.5*sin(a*24.+clock*.05)*.6+.2*sin(a*9.-clock*.03),ring=exp(-pow((r-.44)/.09,2.))*.40+exp(-pow((r-.66)/.11,2.))*.22; float l=exp(-r*r*7.)*.75+ring*(.75+.25*ray)+k*k*.30*(.6+.4*ray); l*=smoothstep(0.,.35,k); vec3 c=mix(vec3(1.,.93,.76),vec3(1.,.76,.40),smoothstep(.05,.6,r)); c=mix(c,vec3(.97,.90,1.),ring*.5); gl_FragColor=vec4(c,min(.80,l*.85)*(.95+.05*sin(clock*.4)));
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
