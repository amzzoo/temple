// 静山寺 · 夜摩天的光、材质、天空、云气（yama-scene.js 用）。天、光、雾的算式只写一份（AIR），所有材质共用，反光也照它算。
import * as T from '../vendor/three.module.min.js';
import { LANDS, PONDS, PEAK, POOL, STUPA } from '../shared/yama.js';
import { PEEK, SWAP_FRAG, SWAP_VERT } from './near-far.js';
import { FIN_GLSL } from './finish.js';
import { Mould, TAU, rgb, rnd, seedAt, span } from './yama-forms.js';

const glsl = (hex) => `vec3(${rgb(hex).map((v) => v.toFixed(4)).join()})`;
const f2 = (v) => v.toFixed(2);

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
  vec3 c=mix(${glsl(0xf4d596)},${glsl(0xc9d3c8)},smoothstep(.0,.13,h)); c=mix(c,${glsl(0x5f97b8)},smoothstep(.08,.32,h)); c=mix(c,${glsl(0x1d4a86)},smoothstep(.24,.62,h)); c=mix(c,${glsl(0x0f2a5e)},smoothstep(.55,1.,h));
  c=mix(c,${glsl(0xa9bcc4)},1.-smoothstep(-.1,.0,h)); return mix(c,${glsl(0x24507f)},1.-smoothstep(-.6,-.08,h)); }
const vec3 LAMP=vec3(-.52,.62,.587);
vec3 around(vec3 n){ return mix(${glsl(0x3f6790)}*.62,${glsl(0xdfe9ee)}*.6,n.y*.5+.5); }
vec3 veil(vec3 c,vec3 p){ vec3 v=p-cameraPosition; float d=length(v); v/=d; return mix(c,heaven(vec3(v.x,clamp(v.y,-.1,.22),v.z)),(1.-exp(-pow(d*.00235,1.7)))*.9); }
`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const PLACE = `vec4 w=vec4(p,1.);
#ifdef USE_INSTANCING
  w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
#endif
  w=modelMatrix*w; wpos=w.xyz; nrm=normalize(n); gl_Position=projectionMatrix*viewMatrix*w;`;
const HEAD = 'varying vec3 wpos,nrm; uniform float clock; uniform vec4 peek; uniform sampler2D grain;\n';
// 林和树的光「或攝或放，如眼開合」（卷三十九）：五秒上下一次（设计），每棵错开
const BREATH = (at) => `(.5+.5*sin(clock*1.25+dot(${at},vec2(.13,.21))))`;

export function materials(uniforms, lowPower = false) {
  const BODY = FIN_GLSL.slice(FIN_GLSL.indexOf('vec4 finBody'), FIN_GLSL.indexOf('vec3 finTurn')).replace('finBody', 'body'); // finish.js 的倒影：宝地、池水照见访客
  const make = (name, vert, frag, { extra = {}, ...rest } = {}) => { const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...uniforms, ...extra }, vertexShader: vert, fragmentShader: frag, ...rest }); m.name = name; return m; };
  // 宝石和金属：shine 1 是金银，0 是花叶，中间是宝石；颜色超过 1 的自己发光
  const jewel = (kind) => make('jewel', `attribute float shine; attribute vec2 swap; varying vec2 vSwap; varying vec3 col; varying float sh,lit0; ${HEAD}
    void main(){ vec3 p=position,n=normal; col=color; sh=shine;
      lit0=0.; ${kind === 'leaf' ? `float at=instanceMatrix[3].x*.7+instanceMatrix[3].z, dr=max(0.,14.-p.y)*.16+.2; p+=vec3(sin(clock*.8+at+p.y*.3),0.,cos(clock*.63+at+p.x*.2))*.11*dr; lit0=${BREATH('instanceMatrix[3].xz')};` : ''}
      #ifdef USE_INSTANCING_COLOR
      if(sh<.9) col*=instanceColor;
      #endif
      #ifdef USE_INSTANCING
        col*=.88+.2*fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43.7); // 一件和一件不同
      #endif
      ${SWAP_VERT.body} ${PLACE} }`, `${lowPower ? '#define FIN_LOW\n' : ''}varying vec2 vSwap; varying vec3 col; varying float sh,lit0; ${HEAD}${AIR}${FIN_GLSL}
    void main(){ ${SWAP_FRAG.body} if(wpos.y>peek.y-1.9){ ${PEEK} } // 脚下的地不打网点
      vec3 V=normalize(cameraPosition-wpos), N=normalize(nrm); if(dot(N,V)<0.) N=-N;
      ${kind === 'leaf' ? `if(sh<.2){ float e=texture2D(grain,wpos.xz*.17+wpos.y*vec2(.13,.21)).r, f=texture2D(grain,wpos.zy*.43+wpos.x*.31).r; if(abs(dot(normalize(nrm),V))+(e-.5)*.7+(f-.5)*.9<${lowPower ? '.12' : '.2'}) discard; } // 叶云的边上散成一片片的叶` : ''}
      float lamp=max(0.,max(col.r,max(col.g,col.b))-1.02), nv=max(dot(N,V),0.), fr=pow(1.-nv,4.), metal=step(.9,sh), g=texture2D(grain,wpos.xz*.19+wpos.y*vec2(.31,.23)).r, jewel=smoothstep(.2,.45,sh);
      vec3 c0=mix(col,finTone(col,wpos),jewel);
      ${kind === 'rock' ? `{ float a=texture2D(grain,wpos.xz*.013+wpos.y*vec2(.021,.017)).r, b=texture2D(grain,wpos.xz*.06+wpos.y*vec2(.012,.02)).r, up=N.y, y=wpos.y+(b-.5)*7.+a*6., far=1.-smoothstep(90.,260.,distance(wpos,cameraPosition));
        vec2 fl=vec2(texture2D(grain,vec2(wpos.x*.085+wpos.z*.03,wpos.y*.009)).r,texture2D(grain,vec2(wpos.z*.085-wpos.x*.03,wpos.y*.009+.4)).r)-.5; float side=1.-smoothstep(.45,.85,up); // 石壁上直下来的皴
        N=normalize(N+vec3(fl.x,(b-.5)*.5,fl.y)*1.5*side); c0*=(.55+.85*a*b*2.)*(1.-side*.55*smoothstep(.05,-.28,fl.x+fl.y)); c0=mix(c0,mix(${glsl(0x2f8f78)},${glsl(0x8fc9a4)},b)*(.55+.6*a),smoothstep(.42,.8,up+(b-.5)*.5)*.72);        // 石阶上是石绿
        float f=abs(fract(y*.085)-.5), w=fwidth(y*.085); c0=mix(c0,${glsl(0xe0a436)}*(.7+.6*b),(1.-smoothstep(.016+w*.5,.03+w*1.5,f))*.75*smoothstep(.35,.6,b+a*.4)*far*(1.-smoothstep(.5,.8,up)));  // 石里一层层的金线
        } ` : ''} N=finTurn(N,jewel*(.06+.1*metal)); nv=max(dot(N,V),0.); fr=pow(1.-nv,4.); // 宝石的纹脉、金银的细磨（finish.js）
      vec3 R=reflect(-V,N), sky=heaven(R); float key=max(dot(N,LAMP)*.62+.38,0.), hot=pow(max(dot(R,LAMP),0.),mix(18.,46.,sh));
      key*=key*(1.55-.55*key); vec3 c=c0*(around(N)+${glsl(0xfff0d0)}*key*1.02)*(.84+.3*g);
      vec3 lit=mix(sky,vec3(1.08,1.,.86)*dot(sky,vec3(.35,.45,.2)),.94); // 金映出来的天只留明暗，不然发绿
      c=mix(c,c0*(lit*1.35+.42)+c0*hot*(2.2-2.6*finRough)+c*.24,metal*.8);
      float gem=(1.-metal)*smoothstep(.2,.45,sh); c+=gem*(sky*(.1+.55*fr)*(1.25-1.4*finRough)+hot*.34+c0*(.1+.2*fr)+finRim*pow(1.-nv,2.6)*.34);
      c+=(1.-metal)*(1.-gem)*col*.08+col*lamp*1.5;
      ${kind === 'leaf' ? 'if(sh<.2){ float s=texture2D(grain,wpos.xz*.61+wpos.y*vec2(.47,.53)).r; c*=.72+.62*s; c+=col*(.1+.3*lit0)*(.4+s)+col*pow(max(dot(-V,LAMP),0.),3.)*.35; }' : ''}
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`, { vertexColors: true });

  const { roam, peak, stupa } = LANDS;
  const cloud = make('cloud', `${HEAD} void main(){ vec3 p=position,n=normal; ${PLACE} }`, `${HEAD}${AIR}
    void main(){ ${PEEK}
      vec3 V=normalize(cameraPosition-wpos), q=wpos*.03; float t=clock*.004;
      float a=texture2D(grain,q.xz*1.3+q.y+t).r, b=texture2D(grain,q.zy*1.7+vec2(.3,t)).r, e=texture2D(grain,q.xy*4.+q.z*2.6).r;
      vec3 N=normalize(nrm+vec3(a-.5,(b-.5)*.6,e-.5)*1.05); float nv=dot(normalize(nrm),V);
      if(nv+(e-.5)*.5+(b-.5)*.3<.1) discard; // 边上化开
      float top=smoothstep(-.6,.8,N.y+(a-.5)*.5), key=dot(N,LAMP)*.55+.45+(a-.5)*.5+(e-.5)*.22;
      vec3 c=mix(${glsl(0x4c749c)},${glsl(0xa9c0cc)},top); c=mix(c,${glsl(0xfff6e2)},smoothstep(.4,1.1,key)); c+=${glsl(0xffd59a)}*pow(1.-max(nv,0.),2.)*.14;
      float gold=1.-smoothstep(.75,1.5,length((wpos.xz-vec2(${f2(roam.x)},${f2(roam.z)}))/vec2(${f2(roam.rx + 12)},${f2(roam.rz + 12)})));
      c=mix(c,c*${glsl(0xffd084)}*1.15,gold*.6*smoothstep(-14.,1.,wpos.y)); // 金地的光映在云边上
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`);

  // 地：每片云只用那一处的地色。云路是白云（设计）
  const E = (l) => `length((p-vec2(${f2(l.x)},${f2(l.z)}))/vec2(${f2(l.rx)},${f2(l.rz)}))`, from = (o) => `p-vec2(${f2(o.x)},${f2(o.z)})`;
  const hole = [...PONDS, { x: POOL.x, z: POOL.z, rx: POOL.r, rz: POOL.r }].map((o) => `length((${from(o)})/vec2(${f2(o.rx - .4)},${f2(o.rz - .4)}))<1.`).join('||');
  const shore = [...PONDS, { x: POOL.x, z: POOL.z, rx: POOL.r, rz: POOL.r }].map((o) => `(length((${from(o)})/vec2(${f2(o.rx)},${f2(o.rz)}))-1.)*${f2(Math.min(o.rx, o.rz))}`).reduce((a, b) => `min(${a},${b})`); // 离最近的池边几米
  const ground = make('ground', `attribute float rim,dark; varying float vr,vd; ${HEAD} void main(){ vec3 p=position,n=normal; vr=rim; vd=dark; ${PLACE} }`, `varying float vr,vd; ${HEAD}${AIR}${BODY}
    float line(float d,float w){ float f=fwidth(d)+.001; return 1.-smoothstep(w-f,w+f,abs(d)); }
    void main(){ vec2 p=wpos.xz; if(${hole}) discard;
      float n1=texture2D(grain,p*.017).r, n2=texture2D(grain,p*.075+.4).r, n3=texture2D(grain,p*.41).r, k=0., glow=0., mirror=0.;
      float vd2=vd, near=${shore}; vec3 V=normalize(cameraPosition-wpos), N=normalize(nrm+vec3(n2-.5,0.,n3-.5)*.14);
      vec3 white=mix(${glsl(0x93aebb)},${glsl(0xeadcc2)},smoothstep(.25,.75,n1*.45+n2*.4+n3*.15)), c=white;
      float ea=${E(roam)}, eb=${E(peak)}, ec=${E(stupa)}, ed=(n2-.5)*.16+(n3-.5)*.08;
      if(ea<1.25){ // 「地色猶如火洋真金，地處有如銀玻璃色」：金在流动，银、玻璃各在一处
        float t=clock*.004; vec2 q=p*.02+vec2(texture2D(grain,p*.012+t).r,texture2D(grain,p*.011-t+.5).r)*.55; float a=texture2D(grain,q+t*.6).r, b=texture2D(grain,q*2.7-t).r, vein=pow(1.-abs(a*2.-1.),4.)*.75+pow(1.-abs(b*2.-1.),7.)*.4;
        vec3 m=mix(${glsl(0x9c5f12)},${glsl(0xe2a437)},smoothstep(.2,.7,a*.6+b*.4)); m=mix(m,${glsl(0xffdf94)},vein*.75); m*=.8+.4*n3; glow=.1+vein*.42; k=.5;
        float sil=1.-smoothstep(27.,32.,length((${from(PONDS[0])})*vec2(1.,1.25))+(n2-.5)*16.), cry=1.-smoothstep(20.,25.,length(p-vec2(58.,140.))+(n2-.5)*14.);
        m=mix(m,mix(${glsl(0x6f879c)},${glsl(0xdde8ee)},smoothstep(.3,.75,b*.6+n3*.4)),sil); m=mix(m,mix(${glsl(0x1f7f86)},${glsl(0x9fdcd6)},smoothstep(.25,.75,a*.5+n3*.5)),cry); glow*=1.-.85*max(sil,cry); k+=.25*max(sil,cry);
        float on=1.-smoothstep(.86,1.,ea+ed); c=mix(c,m,on); glow*=on; k*=on; }
      if(eb<1.25){ // 经文没有写这里的地色（设计）：淡青的玉，绕池一圈水纹
        float r=length(${from(POOL)}), a=atan(p.y-(${f2(POOL.z)}),p.x-(${f2(POOL.x)})); vec3 m=mix(${glsl(0x2c7a70)},${glsl(0x9fcfb8)},smoothstep(.2,.8,n1*.5+n2*.5)); m*=.72+.5*n3;
        float pet=r-46.-1.6*abs(sin(a*18.)); m=mix(m,${glsl(0x155a6a)},max(line(pet,.12),line(r-42.6,.14))*.8); m=mix(m,${glsl(0xe8c070)},max(line(pet-.9,.06),line(r-43.3,.05))*.85); mirror=.35;
        float on=1.-smoothstep(.86,1.,eb+ed); c=mix(c,m,on); k=mix(k,.34,on); mirror*=on; }
      if(ec<1.25){ // 经文没有写这里的地色（设计）：绀琉璃，里面有金星，衬出金塔
        float r=length(${from(STUPA)}), a=atan(p.y-(${f2(STUPA.z)}),p.x-(${f2(STUPA.x)})); vec3 m=mix(${glsl(0x10306e)},${glsl(0x3f78b8)},smoothstep(.2,.85,n1*.55+n2*.45)); m*=.75+.45*n3;
        float shade=1.-smoothstep(-6.,12.,p.x+(n2-.5)*12.), clear=smoothstep(38.,54.,p.x+(n2-.5)*12.);
        m=mix(m,m*vec3(.42,.6,.72),shade);                                                                                  // 常影林：毗琉璃的地，常在影里
        m=mix(m,mix(${glsl(0x9fb4bd)},${glsl(0xf2f3ea)},smoothstep(.25,.8,n2*.5+n3*.5))*(1.+.05*cos(vec3(0.,2.1,4.2)+n1*22.)),clear); // 無影林：银林、云母琉璃，没有暗处
        m=mix(m,${glsl(0xe8bf62)},smoothstep(.76,.88,texture2D(grain,p*.7).r)*.7*(1.-clear)); float pet=r-15.-1.4*pow(abs(cos(a*9.)),1.5); m=mix(m,${glsl(0xf0c05a)},max(line(pet,.08),line(r-12.4,.08)));
        mirror=max(clear,.3); glow=max(glow,clear*.16);
        float on=1.-smoothstep(.86,1.,ec+ed); c=mix(c,m,on); k=mix(k,.5+.2*clear,on); mirror*=on; vd2*=1.-clear; }
      float edge=smoothstep(-7.,.2,vr+(n2-.5)*7.+(n3-.5)*2.); c=mix(c,white,edge); k*=1.-edge; glow*=1.-edge;
      vec3 R=reflect(-V,N); float fr=pow(1.-max(dot(N,V),0.),3.);
      vec3 o=c*(around(N)+${glsl(0xfff1da)}*.62)*(1.-.62*vd2)+c*glow; o=mix(o,heaven(R)*mix(vec3(1.),c,.35),k*(.1+.62*fr));
      if(peek.w>.5){ vec4 me=body(wpos,peek.xyz); mirror=max(mirror,1.-smoothstep(1.,5.,near)); o=mix(o,me.rgb,me.a*mirror*.62*(1.-edge)); } // 池边、無影林「皆見自身」（卷四十）
      gl_FragColor=vec4(veil(o,wpos),1.);${OUT}}`);

  const water = make('water', `${HEAD} void main(){ vec3 p=position,n=vec3(0.,1.,0.); ${PLACE} }`, `${HEAD}${AIR}${BODY}
    void main(){ vec2 e=wpos.xz*.05; float t=clock*.011; vec2 d=vec2(texture2D(grain,e+t).r-texture2D(grain,e+vec2(.03,0.)+t).r,texture2D(grain,e*1.6-t).r-texture2D(grain,e*1.6+vec2(0.,.03)-t).r);
      vec3 V=normalize(cameraPosition-wpos), N=normalize(vec3(d.x*1.5,1.,d.y*1.5)), R=reflect(-V,N); float fr=.2+.75*pow(1.-max(dot(N,V),0.),3.), s=texture2D(grain,wpos.xz*.31+d*3.).r;
      vec3 c=mix(${glsl(0x0d4a6c)},${glsl(0x2f9c9c)},smoothstep(.25,.8,s)); c=mix(c,heaven(R),fr*.85)+pow(max(0.,1.-abs(s-.52)*16.),2.)*.05; if(peek.w>.5){ vec4 me=body(wpos+N*vec3(.8,0.,.8),peek.xyz); c=mix(c,me.rgb,me.a*.6); }
      gl_FragColor=vec4(veil(c,wpos),1.);${OUT}}`);
  const fall = make('fall', `varying vec2 u; ${HEAD} void main(){ vec3 p=position,n=normal; u=uv; ${PLACE} }`, `varying vec2 u; ${HEAD}${AIR}
    void main(){ float s=texture2D(grain,vec2(u.x*.5+wpos.x*.01,u.y*.22+clock*.09)).r*.6+texture2D(grain,vec2(u.x*1.4,u.y*.5+clock*.16)).r*.4, a=smoothstep(.0,.3,u.x)*(1.-smoothstep(.7,1.,u.x))*smoothstep(.0,.1,u.y);
      gl_FragColor=vec4(veil(mix(${glsl(0x8fdbe8)},vec3(1.),smoothstep(.3,.65,s)),wpos),a*(.35+.65*smoothstep(.25,.6,s)));${OUT}}`, { transparent: true, depthWrite: false });
  // 五道的画面：「如鏡相似，彼色明了」，画上有一层镜子的反光，两幅之间金框
  const mural = (picture) => make('mural', `varying vec2 u; ${HEAD} void main(){ vec3 p=position,n=normal; u=uv; ${PLACE} }`, `varying vec2 u; uniform sampler2D picture; ${HEAD}${AIR}
    void main(){ ${PEEK} vec3 V=normalize(cameraPosition-wpos), N=normalize(nrm); if(dot(N,V)<0.) discard; vec3 c=texture2D(picture,u).rgb, R=reflect(-V,N); float cell=abs(fract(u.x*5.+.5)-.5);
      c=c*1.06+heaven(R)*(.05+.4*pow(1.-max(dot(N,V),0.),4.)); c=mix(${glsl(0xf3b944)},c,smoothstep(.012,.018,cell)); gl_FragColor=vec4(c,1.);${OUT}}`, { extra: { picture: { value: picture } } });
  return { gem: jewel(''), leaf: jewel('leaf'), rock: jewel('rock'), cloud, ground, water, fall, mural, make };
}

export function dome(make) {
  const m = new T.Mesh(new T.SphereGeometry(300, 32, 24), make('sky', 'varying vec3 ray; void main(){ ray=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }', `varying vec3 ray; uniform sampler2D grain; uniform float clock; ${AIR}
    void main(){ vec3 d=normalize(ray), c=heaven(d); float t=clock*.0011;
      if(d.y>.0){ vec2 q=d.xz/(d.y+.3); float f=texture2D(grain,q*vec2(.13,.3)+t).r*.6+texture2D(grain,q*vec2(.35,.75)-t).r*.4; c=mix(c,${glsl(0xffe9c4)},smoothstep(.5,.85,f)*.38*smoothstep(.03,.25,d.y)*(1.-smoothstep(.5,.95,d.y))); }
      else { vec2 q=d.xz/(.16-d.y); float f=texture2D(grain,q*.11+t).r*.6+texture2D(grain,q*.33-t).r*.4, h=texture2D(grain,q*.33+vec2(.02,.03)-t).r; c=mix(c,mix(${glsl(0x6f9cba)},${glsl(0xffeccb)},smoothstep(-.12,.16,f-h*.5-.22)),smoothstep(.34,.7,f)*.85*(1.-smoothstep(-.1,.0,d.y))); } // 下面很远的地方还有云，云下是空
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
        vec3 c=mix(${glsl(0x86a9bf)},${glsl(0xfff3dc)},smoothstep(-.7,.4,u.y+n-.5)); gl_FragColor=vec4(veil(c,wpos),a*.75*smoothstep(12.,46.,distance(wpos,cameraPosition)));${OUT}`}
    }`, { transparent: true, depthWrite: false, ...(light ? { blending: T.AdditiveBlending } : {}) }), light ? 4 : 5);
}
// 天花从空中落下（卷三十七「於虛空中。雨諸天花」）
export function petals(n, make) { // 只在云处游行地下：花跟着访客所在的一片天空，离开这片云就没有了
  seedAt(71); const { roam: l } = LANDS;
  return mesh('petals', card([0, -1, 0, .62, .1, .2, 0, 1, 0, -.62, .1, .2], Array.from({ length: n * 4 }, rnd)), make('petals', `attribute vec4 at; varying vec3 col,wpos; uniform float clock; uniform vec4 peek; void main(){ float h=fract(at.y-clock*(.012+.01*at.w)), a=at.w*40.+clock*(.8+at.x); vec2 mid=peek.w>.5?peek.xz:vec2(${f2(l.x)},${f2(l.z)});
      vec3 q=position*.11*(1.+at.w)*(1.-smoothstep(1.,1.25,length((mid-vec2(${f2(l.x)},${f2(l.z)}))/vec2(${f2(l.rx)},${f2(l.rz)})))); q.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xy; q.yz=mat2(cos(a*.7),sin(a*.7),-sin(a*.7),cos(a*.7))*q.yz;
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
