// 静山寺 · 夜摩天的光、材质、天空、云气（yama-scene.js 用）。天、光、雾的算式只写一份（AIR），所有材质共用，反光也照它算。
import * as T from '../vendor/three.module.min.js';
import { LANDS, PONDS, PEAK, POOL, STUPA, PATH } from '../shared/yama.js';
import { PEEK, SWAP_FRAG, SWAP_VERT } from './near-far.js';
import { FIN_GLSL, FIN_UNPACK } from './finish.js';
import { Mould, TAU, rgb, rnd, seedAt, span } from './yama-forms.js';

const glsl = (hex) => `vec3(${rgb(hex).map((v) => v.toFixed(4)).join()})`;
const f2 = (v) => v.toFixed(2), f4 = (v) => v.toFixed(4);

export function noiseTexture(n = 256) {
  seedAt(77); const v = new Float32Array(n * n), px = new Uint8Array(n * n), s = (t) => t * t * (3 - 2 * t);
  for (let cell = 64, amp = .5; cell >= 2; cell /= 2, amp *= .55) {
    const m = n / cell, grid = Float32Array.from({ length: m * m }, rnd), q = (i, j) => grid[(i % m) + (j % m) * m];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = Math.floor(x / cell), b = Math.floor(y / cell), fx = s(x / cell - a), fy = s(y / cell - b); v[x + y * n] += amp * ((q(a, b) * (1 - fx) + q(a + 1, b) * fx) * (1 - fy) + (q(a, b + 1) * (1 - fx) + q(a + 1, b + 1) * fx) * fy); }
  }
  for (let i = 0; i < px.length; i++) px[i] = Math.max(0, Math.min(255, (v[i] - .2) * 330));
  const t = new T.DataTexture(px, n, n, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// 没有日月，光从地上、树上、山上来（卷三十九「天無晝夜，以自光明」）。颜色是设计：顶上深青，天边是金地映上来的暖光，脚下是深青的虚空
const AIR = `
vec3 heaven(vec3 d){ float h=d.y;
  vec3 c=mix(${glsl(0xffe9bd)},${glsl(0xe6e6cf)},smoothstep(.0,.12,h)); c=mix(c,${glsl(0xa6cfdc)},smoothstep(.07,.3,h)); c=mix(c,${glsl(0x68add2)},smoothstep(.22,.6,h)); c=mix(c,${glsl(0x4388bf)},smoothstep(.55,1.,h));
  c=mix(c,${glsl(0xdfe2d2)},1.-smoothstep(-.1,.0,h)); return mix(c,${glsl(0x5f9cba)},1.-smoothstep(-.6,-.08,h)); }
const vec3 LAMP=vec3(-.52,.62,.587);
vec3 around(vec3 n){ return mix(${glsl(0xd8c39a)}*.52,${glsl(0xe6eef0)}*.68,n.y*.5+.5); } // 地上的宝光从下面照上来，暗处是暖的
vec3 veil(vec3 c,vec3 p){ vec3 v=p-cameraPosition; float d=length(v); v/=d; return mix(c,heaven(vec3(v.x,clamp(v.y,-.1,.22),v.z)),(1.-exp(-pow(d*.0021,1.7)))*.9); }
`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const PLACE = `vec4 w=vec4(p,1.);
#ifdef USE_INSTANCING
  w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
#endif
  w=modelMatrix*w; wpos=w.xyz; nrm=normalize(n); gl_Position=projectionMatrix*viewMatrix*w;`;
const HEAD = 'varying vec3 wpos,nrm; uniform float clock; uniform vec4 peek; uniform sampler2D grain;\n';
// 林和树的光「或攝或放，如眼開合」（卷三十九，写的是积负地的树，借来用）：五秒上下一次（设计），每棵错开
const BREATH = (at) => `(.5+.5*sin(clock*1.25+dot(${at},vec2(.13,.21))))`;

export function materials(uniforms, lowPower = false) {
  const BODY = FIN_GLSL.slice(FIN_GLSL.indexOf('vec4 finBody'), FIN_GLSL.indexOf('vec3 finTurn')).replace('finBody', 'body'); // finish.js 的倒影：宝地、池水照见访客
  const make = (name, vert, frag, { extra = {}, ...rest } = {}) => { const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...uniforms, ...extra }, vertexShader: vert, fragmentShader: frag, ...rest }); m.name = name; return m; };
  // 宝石和金属：shine 1 是金银，0 是花叶，中间是宝石；颜色超过 1 的自己发光
  const jewel = (kind) => make('jewel', `attribute float shine; attribute vec2 swap; varying vec2 vSwap; varying vec3 col; varying float sh,lit0; ${HEAD}${FIN_UNPACK}
    void main(){ vec3 p=position,n=normal; col=color; sh=shine; lit0=finUnpack(sh,2.); // 凹处有多空旷
      #ifdef USE_INSTANCING_COLOR
      if(sh<.9) col*=instanceColor;
      #endif
      #ifdef USE_INSTANCING
        col*=.88+.2*fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43.7); // 一件和一件不同
      #endif
      ${SWAP_VERT.body} ${PLACE} }`, `${lowPower ? '#define FIN_LOW\n' : ''}#define FIN_CAST\nvarying vec2 vSwap; varying vec3 col; varying float sh,lit0; ${HEAD}${AIR}${FIN_GLSL}
    void main(){ ${SWAP_FRAG.body} if(wpos.y>peek.y-1.9){ ${PEEK} } // 脚下的地不打网点
      vec3 V=normalize(cameraPosition-wpos), N=normalize(nrm); if(dot(N,V)<0.) N=-N;
      float lamp=max(0.,max(col.r,max(col.g,col.b))-1.02), nv=max(dot(N,V),0.), fr=pow(1.-nv,4.), metal=step(.9,sh), g=texture2D(grain,wpos.xz*.19+wpos.y*vec2(.31,.23)).r, jewel=smoothstep(.2,.45,sh);
      finOpen=mix(mix(lit0,1.,.4*metal),1.,step(.001,lamp)); // 金银凹处也映得到旁边的金，不会黑
      ${kind ? '' : `if(N.y>.7&&abs(wpos.y-${f2(LANDS.stupa.y + .035)})<.12){ vec2 q=wpos.xz-vec2(${f2(STUPA.x)},${f2(STUPA.z)}); float r=length(q); if(r<10.8){ float a=${f4(TAU / 14)}, d=length(vec2((fract((atan(q.y,q.x)-${f4(TAU / 4)})/a)-.5)*a*r,r-${f2(STUPA.posts)}))-.52; finOpen*=1.-.72*exp(-max(d,0.)*3.6); } } // 佛塔七宝柱的柱脚：地上一圈暗`}
      finFace=N; vec3 c0=mix(col,finTone(col,wpos),jewel);
      ${kind === 'bark' ? `{ vec2 b=vec2(texture2D(grain,vec2(wpos.x*.31+wpos.z*.12,wpos.y*.035)).r,texture2D(grain,vec2(wpos.z*.31-wpos.x*.12,wpos.y*.035+.4)).r)-.5; float e=texture2D(grain,vec2(wpos.x+wpos.z,wpos.y*.3)*.5).r; N=normalize(N+vec3(b.x,(e-.5)*.3,b.y)*1.7); c0*=.72+.5*smoothstep(-.3,.3,b.x+b.y)+.2*(e-.5); c0=mix(c0,${glsl(0xe9b850)},smoothstep(.16,.3,b.x+b.y)*.6); } // 树皮：直下来的纹，凸的地方描金` : ''}${kind === 'rock' ? `{ float a=texture2D(grain,wpos.xz*.013+wpos.y*vec2(.021,.017)).r, b=texture2D(grain,wpos.xz*.06+wpos.y*vec2(.012,.02)).r, up=N.y, y=wpos.y+(b-.5)*7.+a*6., far=1.-smoothstep(90.,260.,distance(wpos,cameraPosition));
        vec2 fl=vec2(texture2D(grain,vec2(wpos.x*.085+wpos.z*.03,wpos.y*.009)).r,texture2D(grain,vec2(wpos.z*.085-wpos.x*.03,wpos.y*.009+.4)).r)-.5; float side=1.-smoothstep(.45,.85,up); // 石壁上直下来的皴
        N=normalize(N+vec3(fl.x,(b-.5)*.5,fl.y)*1.5*side); c0*=(.55+.85*a*b*2.)*(1.-side*.55*smoothstep(.05,-.28,fl.x+fl.y)); c0=mix(c0,mix(${glsl(0x2f8f78)},${glsl(0x8fc9a4)},b)*(.55+.6*a),smoothstep(.42,.8,up+(b-.5)*.5)*.72);        // 石阶上是石绿
        float f=abs(fract(y*.085)-.5), w=fwidth(y*.085); c0=mix(c0,${glsl(0xe0a436)}*(.7+.6*b),(1.-smoothstep(.016+w*.5,.03+w*1.5,f))*.75*smoothstep(.35,.6,b+a*.4)*far*(1.-smoothstep(.5,.8,up)));  // 石里一层层的金线
        } ` : ''} N=finTurn(N,jewel*(.06+.24*metal)); nv=max(dot(N,V),0.); fr=pow(1.-nv,4.); // 宝石的纹脉、金银的细磨（finish.js）
      vec3 R=reflect(-V,N), sky=finMirror(heaven(vec3(R.x,max(R.y,.02),R.z)),R,finRough), amb=around(N); float key=max(dot(N,LAMP)*.62+.38,0.), hot=pow(max(dot(R,LAMP),0.),18.), open=mix(finOpen,1.,.12); key*=key*(1.55-.55*key);
      vec3 c=c0*(amb*open+${glsl(0xfff0d0)}*key*1.02*smoothstep(-.1,.85,finOpen))*(.84+.3*g); float gem=(1.-metal)*smoothstep(.2,.45,sh);
      if(metal>.5) c=finMetal(c0,N,V,sky,amb,vec3(1.25,1.12,.86),LAMP); // 金银：和高精度件同一套（finish.js）
      else c+=gem*(sky*(.1+.55*fr)*(1.25-1.4*finRough)+hot*.34+c0*(.1+.2*fr)+finRim*pow(1.-nv,2.6)*.34)*open;
      c+=(1.-metal)*(1.-gem)*col*.08*open+col*lamp*1.5;
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`, { vertexColors: true });

  // 枝叶、璎珞、幡：画册上的片。红是叶（用这一棵的叶色）、绿是金、蓝是花（每棵一种花色）
  const leaf = make('leaf', `attribute float shade; attribute vec2 swap; varying vec2 vSwap,vu; varying vec3 col,petal; varying float sh,lit0; ${HEAD}
    void main(){ vec3 p=position,n=normal; vu=uv; sh=shade; col=${glsl(0xb5483f)}; float id=0.; lit0=.5; vec3 ax=vec3(1.);
      #ifdef USE_INSTANCING_COLOR
      col=instanceColor;
      #endif
      #ifdef USE_INSTANCING
      id=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43.7); col*=.9+.2*id; float at=instanceMatrix[3].x*.7+instanceMatrix[3].z, dr=.03+.02*max(0.,12.-p.y)*step(uv.y,.5); p+=vec3(sin(clock*.8+at+p.y*.3+p.x),.3*sin(clock*1.1+p.x*.7+at),cos(clock*.63+at+p.x*.2))*dr; lit0=${BREATH('instanceMatrix[3].xz')};
      #endif
      petal=id<.34?${glsl(0xf3b9ae)}:id<.67?${glsl(0xfff1d6)}:${glsl(0xe98d86)};
      ${SWAP_VERT.body} ${PLACE} }`, `uniform sampler2D leaves; varying vec2 vSwap,vu; varying vec3 col,petal; varying float sh,lit0; ${HEAD}${AIR}
    void main(){ ${SWAP_FRAG.body} if(wpos.y>peek.y-1.2){ ${PEEK} }
      vec4 t=texture2D(leaves,vu); vec2 dx=dFdx(vu)*vec2(1536.,1024.), dy=dFdy(vu)*vec2(1536.,1024.); float lv=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))), a=t.a*(1.+lv*.22); if(a<.42) discard; vec3 q=t.rgb/max(t.a,.01);
      vec3 V=normalize(cameraPosition-wpos), N=normalize(nrm); float key=dot(N,LAMP)*.5+.5, thru=pow(max(dot(-V,LAMP),0.),3.), g=texture2D(grain,wpos.xz*.11+wpos.y*vec2(.07,.09)).r;
      vec3 light=around(N)*1.25+${glsl(0xfff0cf)}*(.18+key*key*.75), k=col*q.r*1.25+col*col*q.r*.2; k*=light*(.8+.4*g); k+=col*q.r*q.r*(.16+.24*lit0)+col*q.r*thru*.5+vec3(1.,.96,.84)*pow(q.r,6.)*.14*key; // 叶薄，光透得过；叶脉边上亮
      vec3 gold=${glsl(0xe3a552)}*q.g*(light*.9+.08)+${glsl(0xfff0c0)}*pow(q.g,5.)*.18, rose=petal*q.b*(light*.85+.18);
      gl_FragColor=vec4(veil(k*sh*(.6+.4*sh)+gold+rose,wpos),clamp((a-.42)*2.4+.3,0.,1.));${OUT}}`, { extra: { leaves: uniforms.leaves }, alphaToCoverage: true });

  const { roam, peak, stupa } = LANDS;
  const cloud = make('cloud', `${HEAD} void main(){ vec3 p=position,n=normal; ${PLACE} }`, `${HEAD}${AIR}
    void main(){ ${PEEK}
      vec3 V=normalize(cameraPosition-wpos), q=wpos*.03; float t=clock*.004;
      float a=texture2D(grain,q.xz*1.3+q.y+t).r, b=texture2D(grain,q.zy*1.7+vec2(.3,t)).r, e=texture2D(grain,q.xy*4.+q.z*2.6).r;
      vec3 N=normalize(nrm+vec3(a-.5,(b-.5)*.6,e-.5)*1.05); float nv=dot(normalize(nrm),V);
      if(nv+(e-.5)*.5+(b-.5)*.3<.1) discard; // 边上化开
      float top=smoothstep(-.6,.8,N.y+(a-.5)*.5), key=dot(N,LAMP)*.55+.45+(a-.5)*.5+(e-.5)*.22;
      vec3 c=mix(${glsl(0x8fb0bf)},${glsl(0xd3dcd9)},top); c=mix(c,${glsl(0xfff6e2)},smoothstep(.4,1.1,key)); c+=${glsl(0xffd59a)}*pow(1.-max(nv,0.),2.)*.14;
      float gold=1.-smoothstep(.75,1.5,length((wpos.xz-vec2(${f2(roam.x)},${f2(roam.z)}))/vec2(${f2(roam.rx + 12)},${f2(roam.rz + 12)})));
      c=mix(c,c*${glsl(0xffd084)}*1.15,gold*.6*smoothstep(-14.,1.,wpos.y)); // 金地的光映在云边上
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`);

  // 地：每片云只用那一处的地色。云路是白云（设计）
  const E = (l) => `length((p-vec2(${f2(l.x)},${f2(l.z)}))/vec2(${f2(l.rx)},${f2(l.rz)}))`, from = (o) => `p-vec2(${f2(o.x)},${f2(o.z)})`;
  const hole = [...PONDS, { x: POOL.x, z: POOL.z, rx: POOL.r, rz: POOL.r }].map((o) => `length((${from(o)})/vec2(${f2(o.rx - .4)},${f2(o.rz - .4)}))<1.`).join('||');
  const shore = [...PONDS, { x: POOL.x, z: POOL.z, rx: POOL.r, rz: POOL.r }].map((o) => `(length((${from(o)})/vec2(${f2(o.rx)},${f2(o.rz)}))-1.)*${f2(Math.min(o.rx, o.rz))}`).reduce((a, b) => `min(${a},${b})`); // 离最近的池边几米
  const line = PATH.line, px = line.slice(1).reduceRight((rest, [b, q], i) => { const [a, p] = line[i]; return p === q ? `(z>=${f2(b)}?${f2(p)}:${rest})` : `(z>=${f2(b)}?mix(${f2(p)},${f2(q)},smoothstep(0.,1.,(${f2(a)}-z)/${f2(a - b)})):${rest})`; }, f2(line.at(-1)[1]));
  const X = PATH.cross, [silver, crystal] = [PONDS[0], { x: 60, z: 140 }];
  const ground = make('ground', `attribute float rim,dark; varying float vr,vd; ${HEAD} void main(){ vec3 p=position,n=normal; vr=rim; vd=dark; ${PLACE} }`, `varying float vr,vd; uniform sampler2D clouds,lotus,foot; ${HEAD}${AIR}${BODY}
    float pw; vec3 gems(float i){ i=mod(floor(i),4.); return i<1.?${glsl(0xb03f3a)}:i<2.?${glsl(0x1f8f80)}:i<3.?${glsl(0xfff1d8)}:${glsl(0x2f68b8)}; }
    float stroke(float d,float w){ return (1.-smoothstep(w-pw,w+pw,abs(d)))*min(1.,w/pw); }
    float within(float d){ return 1.-smoothstep(-pw,pw,d); }
    // 镶边：d 是离边几米（正的在边外），s 是沿着边的米数。金线、珐琅、一颗颗宝石
    vec3 band(vec3 c,float d,float s,float w,vec3 enamel){ float k=within(abs(d)-w); vec3 e=enamel; s/=w*1.9; float q=fract(s)-.5, L=w*1.9, r=length(vec2(q*L,d)), far=1.-smoothstep(.1,.35,pw);
      e=mix(e,${glsl(0xf0c566)},within(r-w*.62)*far); e=mix(e,gems(s)*(1.12-.55*r/w),within(r-w*.44)*far); e=mix(e,${glsl(0xf0c566)},within(length(vec2((.5-abs(q))*L,d))-w*.17)*far);
      e=mix(e,${glsl(0xf3cb70)},max(stroke(d-w*.88,w*.12),stroke(d+w*.88,w*.12))); return mix(c,e,k); }
    // 描金：m 是地纹（红线、绿底、蓝宝石）
    vec3 inlay(vec3 c,vec3 m,vec3 ink,vec3 fill,float id){ c=mix(c,fill,m.g*.55); c=mix(c,gems(id)*1.02,smoothstep(.25,.7,m.b)*.8); return mix(c,ink,smoothstep(.22,.6,m.r)); }
    float pathX(float z){ return ${px}; }
    void main(){ vec2 p=wpos.xz; if(${hole}) discard; pw=length(fwidth(p))*.6+.004;
      float n1=texture2D(grain,p*.013).r, n2=texture2D(grain,p*.075+.4).r, n3=texture2D(grain,p*.43).r, sand=texture2D(grain,p*2.3).r, k=.1, glow=.06, mirror=0., vd2=vd, near=${shore};
      vec3 V=normalize(cameraPosition-wpos), N=normalize(nrm+vec3(n3-.5,0.,sand-.5)*.05), cl=texture2D(clouds,p/7.).rgb, lo=texture2D(lotus,p/3.4).rgb; float cell=floor(p.x/1.7)+floor(p.y/1.7)*3., fade=1.-smoothstep(60.,150.,distance(wpos,cameraPosition));
      vec3 white=mix(${glsl(0xe3ebe8)},${glsl(0xfff6e2)},smoothstep(.2,.8,n1*.5+n2*.35+n3*.15)); white=mix(white,${glsl(0xe3bd70)},smoothstep(.22,.6,cl.r)*.55*fade); vec3 c=white;
      float ea=${E(roam)}, eb=${E(peak)}, ec=${E(stupa)}, land=0.; { float some=.5+.5*smoothstep(.3,.6,n1*.6+n2*.4); cl*=some; lo*=some; } vec2 dim=texture2D(foot,(p+vec2(256.))/512.).rg; vec3 trim=${glsl(0x1f5fa8)};
      if(ea<1.02&&p.y>62.){ // 「地色猶如火洋真金，地處有如銀玻璃色」：明净的浅金，细金沙；银、玻璃色各在一处，镶边隔开
        land=(1.-ea)*50.; vec3 m=mix(${glsl(0xf3cf82)},${glsl(0xfdebba)},smoothstep(.15,.85,n1*.55+n2*.45)); m*=.93+.14*sand; m+=${glsl(0xffe9b0)}*smoothstep(.8,.93,sand)*.3*(1.-smoothstep(20.,50.,distance(wpos,cameraPosition)));
        m=inlay(m,cl,${glsl(0xcb963c)},${glsl(0xfffae0)},cell); glow=.16; k=.2; mirror=.12;
        vec2 a=${from(silver)}, b=p-vec2(${f2(crystal.x)},${f2(crystal.z)}); float ta=atan(a.y,a.x), tb=atan(b.y,b.x), da=length(a*vec2(1.,1.3))-27.-1.1*abs(sin(ta*7.)), db=length(b)-21.-1.1*abs(sin(tb*7.));
        m=mix(m,inlay(${glsl(0xc3d2de)}*(.92+.16*sand),lo,${glsl(0xd9a548)},${glsl(0xf4f8f8)},cell),within(da)); m=mix(m,inlay(${glsl(0x84cbc6)}*(.9+.2*n2),lo,${glsl(0xe8bb5c)},${glsl(0xc9f0e6)},cell),within(db)); m*=.78+.20*n1+.10*n2; k+=.18*max(within(da),within(db));
        m=band(m,da,ta*28.,.55,${glsl(0x1f5fa8)}); m=band(m,db,tb*22.,.55,${glsl(0x14786e)}); c=m; }
      if(eb<1.02){ // 经文没有写这里的地色（设计）：淡青的玉，绕池三圈镶边
        land=(1.-eb)*62.; float r=length(${from(POOL)}), a=atan(p.y-(${f2(POOL.z)}),p.x-(${f2(POOL.x)})); vec3 m=mix(${glsl(0x7fbfa6)},${glsl(0xcfe8d2)},smoothstep(.15,.85,n1*.5+n2*.5))*(.95+.1*sand);
        m=inlay(m,cl,${glsl(0xc99a3e)},${glsl(0xe9f5e2)},cell)*(.78+.20*n1+.10*n2); vec3 ringed=inlay(${glsl(0xf2e6cc)}*(.95+.1*n3),vec3(stroke(mod(r-42.,2.4)-1.2-.7*sin(a*60.),.05),smoothstep(.0,.9,sin(a*60.)*.5+.5)*.3,0.),${glsl(0xc99a3e)},${glsl(0xf4cdbc)},cell); m=mix(m,ringed,within(r-46.8)); m=band(m,r-46.8,a*47.,.5,${glsl(0x14786e)});
        c=m; k=.24; mirror=.3; trim=${glsl(0x14786e)}; }
      if(ec<1.02){ // 经文没有写这里的地色（设计）：西边琉璃、东边云母，中间衬出金塔
        land=(1.-ec)*52.; float d=p.x-41.-2.4*sin(p.y*.16), clear=within(-d), r=length(${from(STUPA)}), a=atan(p.y-(${f2(STUPA.z)}),p.x-(${f2(STUPA.x)}));
        vec3 m=mix(${glsl(0x639fc8)},${glsl(0xa2d2de)},smoothstep(.15,.85,n1*.5+n2*.5))*(.95+.1*sand); m=mix(m,${glsl(0xf2cf7c)},smoothstep(.8,.92,texture2D(grain,p*1.1).r)*.7); m=inlay(m,lo,${glsl(0xf0cb74)},${glsl(0xb9e2ea)},cell); trim=${glsl(0x1f5fa8)};
        vec3 mica=mix(${glsl(0xcadadd)},${glsl(0xf3efe2)},smoothstep(.2,.8,n2*.6+n3*.4))*(1.+.06*cos(vec3(0.,2.1,4.2)+n1*22.+dot(V,vec3(6.,3.,5.)))); mica=inlay(mica,lo,${glsl(0xb8965a)},${glsl(0xffffff)},cell+2.); // 無影林：云母、银
        float shade=1.-smoothstep(4.,14.,p.x), t=clock*.02, dap=smoothstep(.5,.72,texture2D(grain,p*.09+vec2(t*.11,t*.07)).r*.55+texture2D(grain,p*.21-vec2(t*.09,0.)).r*.45); m=mix(m,m*vec3(.72,.8,.86)+${glsl(0xffe2a0)}*dap*.42,shade); // 常影林：影里有光斑
        m=mix(m,mica,clear); m=band(m,d,p.y,.55,${glsl(0x1f5fa8)});
        if(r<16.6){ float pet=r-14.6-1.2*abs(sin(a*8.)); vec3 q=mix(${glsl(0xf6ead0)},${glsl(0xeab9a6)},smoothstep(11.,15.,r)*.8); q=mix(q,${glsl(0xc99a3e)},max(stroke(pet,.07),stroke(sin(a*8.)*r*.12,.03)*step(11.2,r))); m=mix(m,q,within(pet)); } m=band(m,r-11.2,a*11.2,.36,${glsl(0x1f5fa8)});
        c=m; mirror=mix(.25,1.,clear); glow=.05+.1*clear+shade*.05; k=.22+.12*clear; vd2*=1.-clear; dim*=1.-clear; } // 無影林「有名無影」：脚下也不压暗
      { vec2 o=ea<1.02&&p.y>62.?(p-vec2(${f2(roam.x)},${f2(roam.z)}))/vec2(${f2(roam.rx)},${f2(roam.rz)}):eb<1.02?(p-vec2(${f2(peak.x)},${f2(peak.z)}))/vec2(${f2(peak.rx)},${f2(peak.rz)}):(p-vec2(${f2(stupa.x)},${f2(stupa.z)}))/vec2(${f2(stupa.rx)},${f2(stupa.rz)}); float s=atan(o.y,o.x)*62.; if(land>.0&&vr<-3.) c=band(c,land-1.2,s,.36,trim); c=band(c,vr+1.2,land>0.?s:p.y,.36,trim); } // 每片地、每条路自己的边
      // 主线：象牙色的宝砖，两边宝石镶边，每九米一朵大莲花
      { float d=abs(p.x-pathX(p.y))-${f2(PATH.half)}, s=p.y, u=p.x-pathX(p.y); if(p.y<${f2(X.z + X.half)}+12.&&p.y>${f2(X.z)}-${f2(X.half)}&&length(${from(STUPA)})<16.) d=1.;
        float e=max(abs(p.y-(${f2(X.z)}))-${f2(X.half)},max(${f2(X.x0)}-p.x,p.x-${f2(X.x1)})); if(e<d&&length(${from(STUPA)})>14.){ d=e; s=p.x; u=p.y-(${f2(X.z)}); } if(length(${from(STUPA)})<14.) d=1.; d=max(d,vr+.8);
        if(d<.6){ vec2 q=vec2(u,mod(s,9.)-4.5); float r=length(q), a=atan(q.y,q.x), R=2.2; vec3 m=${glsl(0xf7ecd2)}*(.93+.1*n3+.06*sand); vec2 t=abs(fract(vec2(u,s)/1.5)-.5)*1.5; m=mix(m,${glsl(0xd9b26a)},stroke(min(.75-t.x,.75-t.y),.02)*.7); m=mix(m,${glsl(0xe6b06a)},within(t.x+t.y-.16));
          m=mix(m,${glsl(0xcf9f4c)},max(stroke(r-2.62,.035),stroke(r-2.5,.015))); // 莲花四重：外两重粉白、里两重青白，瓣上有脉
          for(int j=0;j<4;j++){ float J=float(j), h=J*.5, u=abs(fract(a*1.27324*1.5+h)-.5)*2., top=R*(1.-J*.21), e=r-top*(.74+.26*sqrt(max(0.,1.-u*u))); vec3 lo=j<2?${glsl(0xe3a595)}:${glsl(0x6fb0c0)}, hi=j<2?${glsl(0xfdf0e0)}:${glsl(0xe6f5ef)};
            vec3 w=mix(lo,hi,smoothstep(top*.55,top,r)); w=mix(w,lo*.9,stroke(mod(u*top*.55,.13)-.065,.008)*.5*smoothstep(top,top*.7,r)); m=mix(m,w,within(e)); m=mix(m,${glsl(0xb98a3a)},max(stroke(e,.022),stroke((1.-u)*r*.33,.014)*within(e))); }
          m=mix(m,${glsl(0xe9bd5c)},within(r-.46)); m=mix(m,${glsl(0x9a6f24)},stroke(length(vec2((fract(a*1.27324)-.5)*.27,r-.33))-.05,.012)); m=mix(m,gems(floor(s/9.)),within(r-.2));
          c=mix(c,m,within(d)); c=band(c,d,s,.3,${glsl(0x2a6aa6)}); c=mix(c,${glsl(0xd2a04a)},stroke(d+.62,.035)); k=.2; mirror=max(mirror,.2); vd2*=.7; } }
      float edge=smoothstep(-.3,1.4,vr+(n2-.5)*1.4); c=mix(c,white,edge); k*=1.-edge; glow*=1.-edge;
      vec3 R=reflect(-V,N); float fr=pow(1.-max(dot(N,V),0.),4.);
      vec3 o=c*(around(vec3(0.,1.,0.))*.72+${glsl(0xfff1da)}*.5)*(1.-.6*vd2)*mix(vec3(1.),vec3(.18,.165,.17),dim.r*.76)*mix(vec3(1.),${glsl(0x98a0bc)},dim.g)+c*glow*(1.-dim.r*.8); o=mix(o,heaven(R)*mix(vec3(1.),c,.5),k*(.06+.6*fr)*(1.-dim.r*.8));
      if(peek.w>.5){ vec4 me=body(wpos,peek.xyz); mirror=max(mirror,1.-smoothstep(1.,5.,near)); o=mix(o,me.rgb,me.a*mirror*.62*(1.-edge)); } // 池边、無影林「皆見自身」（卷四十）
      gl_FragColor=vec4(veil(o,wpos),1.);${OUT}}`, { extra: { clouds: uniforms.clouds, lotus: uniforms.lotus, foot: { value: null } } });

  const water = make('water', `${HEAD} void main(){ vec3 p=position,n=vec3(0.,1.,0.); ${PLACE} }`, `${HEAD}${AIR}${BODY}
    void main(){ vec2 e=wpos.xz*.05; float t=clock*.011; vec2 d=vec2(texture2D(grain,e+t).r-texture2D(grain,e+vec2(.03,0.)+t).r,texture2D(grain,e*1.6-t).r-texture2D(grain,e*1.6+vec2(0.,.03)-t).r);
      vec3 V=normalize(cameraPosition-wpos), N=normalize(vec3(d.x*1.5,1.,d.y*1.5)), R=reflect(-V,N); float fr=.2+.75*pow(1.-max(dot(N,V),0.),3.), s=texture2D(grain,wpos.xz*.31+d*3.).r;
      vec3 c=mix(${glsl(0x1f7f9c)},${glsl(0x6cc9c0)},smoothstep(.25,.8,s)); c=mix(c,heaven(R),fr*.85)+pow(max(0.,1.-abs(s-.52)*16.),2.)*.05; if(peek.w>.5){ vec4 me=body(wpos+N*vec3(.8,0.,.8),peek.xyz); c=mix(c,me.rgb,me.a*.6); }
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`);
  const fall = make('fall', `varying vec2 u; ${HEAD} void main(){ vec3 p=position,n=normal; u=uv; ${PLACE} }`, `varying vec2 u; ${HEAD}${AIR}
    void main(){ float s=texture2D(grain,vec2(u.x*.5+wpos.x*.01,u.y*.22+clock*.09)).r*.6+texture2D(grain,vec2(u.x*1.4,u.y*.5+clock*.16)).r*.4, a=smoothstep(.0,.3,u.x)*(1.-smoothstep(.7,1.,u.x))*smoothstep(.0,.1,u.y);
      gl_FragColor=vec4(veil(mix(${glsl(0x8fdbe8)},vec3(1.),smoothstep(.3,.65,s)),wpos),a*(.35+.65*smoothstep(.25,.6,s)));${OUT}}`, { transparent: true, depthWrite: false });
  // 五道的画面（yama-mural.js）：「五道差別各各化現佛塔壁中，如鏡相似，彼色明了」。墙像磨亮的镜面：很淡地映着门口的天光，人走动时跟着移；画上的金线照塔心的灯微微发亮
  const mural = (extra) => make('mural', `varying vec2 u; ${HEAD} void main(){ vec3 p=position,n=normal; u=uv; ${PLACE} }`, `varying vec2 u; uniform sampler2D picture; uniform float shown; ${HEAD}${AIR}
    void main(){ ${PEEK} vec3 V=normalize(cameraPosition-wpos), N=normalize(nrm); if(dot(N,V)<0.) discard;
      float x=u.x*5., k=min(floor(x),4.), e=abs(fract(x+.5)-.5), nv=max(dot(N,V),0.); vec2 q=clamp(vec2(x-k,1.-u.y),.002,.998); vec4 t=texture2D(picture,(vec2(mod(k,2.),floor(k*.5))+q)/vec2(2.,3.));
      vec3 c=mix(${glsl(0x604a3e)},t.rgb*1.12,shown); float gold=smoothstep(.56,.95,t.a)*shown; gold=mix(1.,gold,smoothstep(.004,.007,e)); c=mix(${glsl(0xc8933f)},c,smoothstep(.004,.007,e));
      vec3 P=wpos-vec3(${f2(STUPA.x)},${f2(LANDS.stupa.y)},${f2(STUPA.z)}), rough=vec3(texture2D(grain,u*vec2(37.,4.1)).r-.5,texture2D(grain,u*vec2(29.,3.3)+.37).r-.5,texture2D(grain,u*vec2(41.,4.7)+.71).r-.5);
      float glint=pow(max(dot(normalize(N+rough*.55),normalize(V+normalize(vec3(0.,4.6,0.)-P))),0.),40.); c+=gold*${glsl(0xffd98a)}*(.05+.62*glint);
      vec3 R=reflect(-V,N); float far=-2.*dot(P.xz,R.xz)/max(dot(R.xz,R.xz),.02); vec3 h=P+R*max(far,0.); // 从墙上反射出去，到对面的墙：落在门洞里就是外面的天光
      float door=(1.-smoothstep(${f2(STUPA.door - .7)},${f2(STUPA.door + .3)},abs(h.x)))*step(0.,h.z)*smoothstep(-.6,.5,h.y)*(1.-smoothstep(3.6,4.6,h.y));
      c+=mix(vec3(.10,.075,.05),${glsl(0xfff0cc)},door)*(.035+.3*pow(1.-nv,4.))*(1.+door*.9); gl_FragColor=vec4(c,1.);${OUT}}`, { extra });
  return { gem: jewel(''), leaf, rock: jewel('rock'), bark: jewel('bark'), cloud, ground, water, fall, mural, make };
}

export function dome(make) {
  const m = new T.Mesh(new T.SphereGeometry(300, 32, 24), make('sky', 'varying vec3 ray; void main(){ ray=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }', `varying vec3 ray; uniform sampler2D grain; uniform float clock; ${AIR}
    void main(){ vec3 d=normalize(ray), c=heaven(d); float t=clock*.0011;
      if(d.y>.0){ vec2 q=d.xz/(d.y+.3); float f=texture2D(grain,q*vec2(.13,.3)+t).r*.6+texture2D(grain,q*vec2(.35,.75)-t).r*.4; c=mix(c,${glsl(0xffe9c4)},smoothstep(.5,.85,f)*.38*smoothstep(.03,.25,d.y)*(1.-smoothstep(.5,.95,d.y))); }
      else { vec2 q=d.xz/(.16-d.y); float f=texture2D(grain,q*.11+t).r*.6+texture2D(grain,q*.33-t).r*.4, h=texture2D(grain,q*.33+vec2(.02,.03)-t).r; c=mix(c,mix(${glsl(0xa9c6cf)},${glsl(0xfff1d4)},smoothstep(-.12,.16,f-h*.5-.22)),smoothstep(.34,.7,f)*.85*(1.-smoothstep(-.1,.0,d.y))); } // 下面很远的地方还有云，云下是空
      gl_FragColor=vec4(c,1.);${OUT}}`, { side: T.BackSide, depthWrite: false, depthTest: false }));
  m.name = 'sky'; m.renderOrder = -10; m.frustumCulled = false; return m;
}
const card = (P, rows, size = 4) => { // 同一片小几何画很多份，位置在着色器里算
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('at', new T.InstancedBufferAttribute(Float32Array.from(rows), size)); g.instanceCount = rows.length / size; return g;
};
const mesh = (name, g, m, order = 0) => { const o = new T.Mesh(g, m); o.name = name; o.frustumCulled = false; o.renderOrder = order; return o; };
// 永远面向镜头的软片：云气，或者塔的光（light）
export function sprites(name, list, make, light) {
  return mesh(name, card([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], list.flat()), make(name, `attribute vec4 at; varying vec2 u; varying vec3 wpos; varying float id; void main(){ u=position.xy; id=at.x*.13+at.z*.07; wpos=at.xyz; vec4 v=viewMatrix*vec4(at.xyz,1.); v.xy+=u*at.w*vec2(1.,${light ? '1.' : '.42'}); ${light ? 'v.xyz*=1.+at.w*.6/length(v.xyz);' : ''} gl_Position=projectionMatrix*v; }`,
    `uniform sampler2D grain; uniform float clock; varying vec2 u; varying vec3 wpos; varying float id; ${AIR}
    void main(){ float r=length(u); if(r>1.) discard; ${light
      // 一圈金光，外面淡淡的几圈颜色
      ? `float a=pow(1.-r,2.4)*.5+.06*pow(max(0.,1.-abs(r-.62)*6.),2.)+.04*pow(max(0.,1.-abs(r-.86)*7.),2.); vec3 c=mix(${glsl(0xffe2a0)},.62+.38*cos(vec3(.2,2.1,4.)+r*9.),smoothstep(.45,.8,r)); gl_FragColor=vec4(c*a*.8*smoothstep(24.,70.,distance(wpos.xz,cameraPosition.xz)),1.);` // 走到塔前光就淡掉，不切进塔里
      : `float t=clock*.004, n=texture2D(grain,u*vec2(.2,.13)+id+t).r*.65+texture2D(grain,u*vec2(.5,.33)-id-t).r*.35, a=1.-smoothstep(.2,1.,r+(.5-n)*1.1); if(a<.01) discard;
        vec3 c=mix(${glsl(0xb9ced0)},${glsl(0xfff3dc)},smoothstep(-.7,.4,u.y+n-.5)); gl_FragColor=vec4(veil(c,wpos),a*.75*smoothstep(12.,46.,distance(wpos,cameraPosition)));${OUT}`}
    }`, { transparent: true, depthWrite: false, ...(light ? { blending: T.AdditiveBlending } : {}) }), light ? 4 : 5);
}
// 天花从空中落下（卷三十七「於虛空中。雨諸天花」）
export function petals(n, make) { // 只在云处游行地下：花跟着访客所在的一片天空，离开这片云就没有了
  seedAt(71); const { roam: l } = LANDS;
  return mesh('petals', card([0, -1, 0, .62, .1, .2, 0, 1, 0, -.62, .1, .2], Array.from({ length: n * 4 }, rnd)), make('petals', `attribute vec4 at; varying vec3 col,wpos; uniform float clock; uniform vec4 peek; void main(){ float h=fract(at.y-clock*(.012+.01*at.w)), a=at.w*40.+clock*(.8+at.x); vec2 mid=peek.w>.5?peek.xz:vec2(${f2(l.x)},${f2(l.z)});
      vec3 q=position*.065*(1.+at.w)*(1.-smoothstep(1.,1.25,length((mid-vec2(${f2(l.x)},${f2(l.z)}))/vec2(${f2(l.rx)},${f2(l.rz)})))); q.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xy; q.yz=mat2(cos(a*.7),sin(a*.7),-sin(a*.7),cos(a*.7))*q.yz;
      wpos=vec3(mid.x+(fract(at.x-mid.x/70.)-.5)*70.+sin(clock*.3+at.w*30.)*1.6,h*24.,mid.y+(fract(at.z-mid.y/70.)-.5)*70.)+q; col=mix(mix(${glsl(0xd98a86)},${glsl(0xfff0d8)},step(.35,at.w)),${glsl(0xe8bd62)},step(.75,at.w)); gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`,
    `varying vec3 col,wpos; ${AIR} void main(){ gl_FragColor=vec4(veil(col*.96,wpos),1.);${OUT}}`));
}
// 飞鸟绕着一切观察山峰（卷四十「多饒諸鳥」）
export function birds(n, make) {
  seedAt(83); const m = new Mould(), c = rgb(0xffffff), d = rgb(0xffffff, .7), t = (a, b, e, ca = c, cb = c, ce = c) => m.tri(a, b, e, ca, cb, ce, 0);
  t([0, 0, -.5], [.09, 0, .1], [0, .09, .1]); t([0, 0, -.5], [-.09, 0, .1], [0, .09, .1]); t([.09, 0, .1], [-.09, 0, .1], [0, .02, 1.1], c, c, d); t([.12, 0, .3], [0, .02, .2], [.22, -.02, 1.25], d, c, d); t([-.12, 0, .3], [0, .02, .2], [-.22, -.02, 1.25], d, c, d);
  for (const s of [-1, 1]) { t([s * .05, .04, -.2], [s * .05, .04, .16], [s * .6, .04, .02]); t([s * .05, .04, -.2], [s * .6, .04, -.22], [s * .6, .04, .02]); t([s * .6, .04, -.22], [s * .6, .04, .02], [s * 1.25, .04, .2], c, c, d); }
  const g = new T.InstancedBufferGeometry(); Object.assign(g.attributes, m.done().attributes);
  g.setAttribute('at', new T.InstancedBufferAttribute(Float32Array.from(Array.from({ length: n }, (_, i) => [rnd() * TAU, span(30, 50), span(20, 46), i % 7]).flat()), 4)); g.instanceCount = n;
  return mesh('birds', g, make('birds', `attribute vec4 at; varying vec3 col,wpos; uniform float clock; void main(){ float a=at.x+clock*3.4/at.y, f=sin(clock*3.6+at.x*9.)*.55+.12; vec3 p=position*2.4; float w=abs(p.x)-.12; if(w>0.){ p.y+=w*f; p.x*=1.-.12*abs(f); }
      wpos=vec3(${f2(PEAK.x)}+cos(a)*(at.y-p.x)+p.z*sin(a),${f2(LANDS.peak.y)}+at.z+sin(clock*.4+at.x*5.)*.6+p.y,${f2(PEAK.z)}+sin(a)*(at.y-p.x)-p.z*cos(a));
      vec3 t=.62+.38*cos(vec3(0.,2.1,4.2)+at.w*.9); col=color*mix(t,vec3(1.),step(3.5,at.w)); gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`,
    `varying vec3 col,wpos; ${AIR} void main(){ gl_FragColor=vec4(veil(col*.92,wpos),1.);${OUT}}`, { vertexColors: true }));
}
export { AIR };
