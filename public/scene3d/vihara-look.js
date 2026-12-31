// 静山寺 · 那烂陀寺僧房院、大殿的材质（#788）。形体在 vihara-form.js，摆放在 vihara.js。
// 一种材质画完所有的面：info.x 是哪一种（砖、灰、木、磨光的红地、暗、石、砖地），info.y 是这一点看得到多少天（烘好的）。没有新的下载，砖缝、灰皮都在着色器里算。
// 依据：義淨「皆是塼室」；房内、廊下的地「用塼屑……赤土汁或丹朱之類，後以油塗，鮮澄若鏡」；Ghosh：墙面原来抹厚灰，处处有残留。
// 砖的大小、灰皮掉在哪里、红的墙裙是设计。
import * as T from '../vendor/three.module.min.js';
import { patchLampLight } from './lamp-light.js';

// 一张 256 格的云斑（四边接得上）：大片深浅、雨痕、灰皮都从它取
export function* cloudMap(n = 256) {
  const px = new Uint8Array(n * n * 4), at = (i, j, m, s) => { const q = Math.sin(((i % m) + m) % m * 127.1 + ((j % m) + m) % m * 311.7 + s * 74.7) * 43758.5453; return q - Math.floor(q); };
  const v = (x, y, m, s) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j, a = u * u * (3 - 2 * u), b = w * w * (3 - 2 * w); return (at(i, j, m, s) * (1 - a) + at(i + 1, j, m, s) * a) * (1 - b) + (at(i, j + 1, m, s) * (1 - a) + at(i + 1, j + 1, m, s) * a) * b; };
  for (let y = 0; y < n; y++) { for (let x = 0; x < n; x++) { const a = x / n, b = y / n, p = [v(a * 8, b * 8, 8, 1) * .5 + v(a * 16, b * 16, 16, 2) * .27 + v(a * 32, b * 32, 32, 3) * .15 + v(a * 64, b * 64, 64, 4) * .08, v(a * 64, b * 64, 64, 5) * .6 + v(a * 128, b * 128, 128, 6) * .4]; px.set([p[0] * 255, p[1] * 255, 0, 255], (y * n + x) * 4); } if (y % 16 === 15) yield; }
  const t = new T.DataTexture(px, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

const HEAD = `
uniform sampler2D vhCloud; uniform vec3 vhSky; uniform float vhBounce; varying vec3 vhW; varying vec3 vhN; varying vec3 vhI;
float vhHeight=0.,vhRough=.93,vhGloss=0.;
float vhc(vec2 p){ return texture2D(vhCloud,p).r; } float vhg(vec2 p){ return texture2D(vhCloud,p).g; }
float vh1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
// 砌砖：一皮 6.8 厘米（连缝），长 36 厘米，上下错半块；g 是（离缝多远, 这一块的乱数, 近看多清楚, 缝有多深）
vec4 vhCourse(vec2 q,vec2 size){
  float row=floor(q.y/size.y); q.x+=(mod(row,2.)*.5+(vh1(vec2(row,3.))-.5)*.16)*size.x; vec2 c=vec2(floor(q.x/size.x),row), f=(q-c*size), e=min(f,size-f); float w=max(length(fwidth(q)),1e-5), near=1.-smoothstep(size.y*.10,size.y*.42,w);
  float r=min(e.x*.9,e.y)+ (vhg(q*1.9)-.5)*.006, joint=1.-smoothstep(.0035,.0035+max(.005,w*1.2),r); return vec4(r,vh1(c+7.1),near,joint);
}
vec3 vhBrick(vec3 base,vec2 q,vec3 p,float stain,vec2 size){
  vec4 k=vhCourse(q,size); float big=vhc(p.xz*.047+p.y*.031), mid=vhc(q*.19), one=mix(.5,k.y,k.z);
  vec3 c=mix(base*vec3(.70,.60,.60),base*vec3(1.22,1.20,1.10),one); c=mix(c,base*vec3(.50,.45,.52),step(.93,k.y)*k.z*.8); c=mix(c,vec3(.56,.36,.21),step(k.y,.10)*k.z*.55); // 有的烧老了发紫，有的没烧透发黄
  c*=.62+.52*big+.30*mid; c*=.90+.22*vhg(q*1.3); vec3 mud=vec3(.40,.29,.195)*(.7+.5*mid); c=mix(c,mud,k.w*k.z*.72); c=mix(c,c*vec3(.93,.90,.86),1.-k.z);
  float worn=smoothstep(.60,.78,mid*.62+big*.42); vhHeight=(smoothstep(0.,.012,k.x)*.0052+(k.y-.5)*.0034+(vhg(q*2.6)-.5)*.0034-worn*.003*vhg(q*4.))*k.z;
  return mix(c,mud*1.12,worn*.30*k.z);
}
// 离上面那道线脚多远（楼层、殿的分层）；墙顶多高
vec2 vhLedge(vec3 p){ bool hall=abs(p.x)<22.&&p.z<-45.; vec3 y=hall?vec3(4.75,7.2,9.6):vec3(4.2,7.35,10.5); float d=p.y<y.x?y.x-p.y:p.y<y.y?y.y-p.y:p.y<y.z?y.z-p.y:9.; return vec2(d,y.z); }
void vhSurface(inout vec3 col){
  vec3 n=normalize(vhN), a=abs(n), p=vhW; float kind=floor(vhI.x+.5), h=p.y; vec2 q=a.y>.7?p.xz:vec2(a.x>a.z?p.z:p.x,h);
  float big=vhc(p.xz*.041+vec2(h*.027,.3)), mid=vhc(q*.23+.17), fine=vhg(q*1.7), side=1.-smoothstep(.4,.7,a.y), streak=vhc(vec2(q.x*.62,h*.022+.4)), foot=side*(1.-smoothstep(.08,.55+.75*vhc(vec2(q.x*.17,.6)),h));
  if(kind<.5||(kind>.5&&kind<1.5)){
    vec2 ledge=vhLedge(p); float under=exp(-max(0.,ledge.x-.28)*2.2)*side, high=side*smoothstep(ledge.y-2.6,ledge.y+.9,h+(streak-.5)*3.2);
    bool lime=kind>.5; vec3 brick=lime?vec3(.325,.132,.070):col*vec3(.93,1.10,1.04); vec3 b=vhBrick(brick,q,p,streak,vec2(.36,.068)); float bh=vhHeight;
    // 灰皮：内墙大半还在，外墙只剩背雨的地方
    // 整片整片地掉：大的云斑定哪里掉，小的只管边上参差
    float keep=vhc(vec2(q.x*.052+(lime?.31:0.),h*.061+.13))*.60+mid*.30+(fine-.5)*.018+under*.10*(lime?0.:1.), line=lime?.335+.075*(1.-smoothstep(.0,1.5,h))*side:.572; float on=smoothstep(line-.008,line+.008,keep), edge=smoothstep(line-.045,line-.006,keep)*(1.-on);
    vec3 skin=vec3(.665,.565,.405)*(.80+.26*mid+.14*fine); skin=mix(skin,vec3(.52,.37,.225),smoothstep(.46,.70,streak)*.45); if(lime&&side>.5&&h<1.02){ float top=smoothstep(1.02,.99,h); skin=mix(skin,vec3(.36,.105,.055)*(.72+.5*mid),top*.86); } // 红的墙裙
    col=mix(b*(1.-.34*edge),skin,on); vhHeight=mix(bh,.0085+(fine-.5)*.0016+(mid-.5)*.004,on); vhRough=mix(.95,.86,on);
    float run=smoothstep(.50,.74,streak)*side*(lime?.25:.5); col*=1.-.42*run; // 雨痕
    if(!lime||h>ledge.y){ col=mix(col,vec3(.075,.068,.055)*(.7+.7*mid),high*smoothstep(.38,.62,streak*.6+mid*.4)*.72); col=mix(col,vec3(.46,.33,.22),smoothstep(.62,.72,fine*.5+mid*.5)*smoothstep(ledge.y+.2,ledge.y+.7,h)*.5); } // 墙顶发黑的雨渍，边沿磨秃了露出砖心
    col*=1.-(lime?.26:.44)*under; // 线脚、廊下面的暗
    col=mix(col,col*vec3(.50,.47,.42),foot*.75); col=mix(col,vec3(.115,.135,.055),foot*smoothstep(.50,.66,vhc(q*.9))*.42); // 墙脚的潮、薄薄的苔
    col=mix(col,vec3(.62,.55,.46),smoothstep(.58,.72,vhc(q*.37+.8))*smoothstep(.2,.7,h)*(1.-smoothstep(.9,2.1,h))*side*.20*(1.-on)); // 泛白的碱
    col=mix(col,col*vec3(.55,.54,.50),smoothstep(.6,.95,n.y)*.45*(.5+mid)); }
  else if(kind<2.5){ vec2 g=a.y>.7?p.xz:vec2(q.x,h); float grain=vhg(g*vec2(1.1,.13))*.5+vhg(g.yx*vec2(1.1,.13))*.5; col*=.62+.42*mid+.42*grain; col=mix(col,vec3(dot(col,vec3(.4,.4,.2)))*vec3(1.35,1.12,.88),smoothstep(.48,.72,mid)*.38); vhHeight=grain*.004; vhRough=.80; }
  else if(kind<3.5){ float wear=smoothstep(.52,.74,vhc(p.xz*.13)*.6+mid*.4); col=mix(col*vec3(.90,1.06,.86)*(.70+.5*mid)*(.94+.12*fine),vec3(.29,.165,.095),wear*.45); vhGloss=(1.-.62*wear)*(h>6.?.25:1.); if(h>6.) col=mix(col,vec3(.23,.165,.12)*(.6+.9*mid),.35+.4*wear); vhRough=mix(.30,.62,wear); vhHeight=fine*.0006; }
  else if(kind<4.5){ col*=.8; }
  else if(kind<5.5){ col*=.66+.36*mid+.30*fine; vhHeight=fine*.004; vhRough=.85; col=mix(col,col*.55,foot*.6); }
  else { col=vhBrick(col,q,p,streak,vec2(.34,.17)); float dust=smoothstep(.42,.70,vhc(p.xz*.09+.2)*.62+mid*.38); col=mix(vec3(dot(col,vec3(.36,.44,.2)))*vec3(1.12,1.,.86),col,.62); col=mix(col,vec3(.40,.315,.215)*(.78+.34*fine),dust*.7); vhHeight*=1.-.6*dust; }
}
vec3 vhBend(vec3 nrm,vec3 view){ // 高低变成法线（近处才有）
  vec3 dx=dFdx(view), dy=dFdy(view), r1=cross(dy,nrm), r2=cross(nrm,dx); float det=dot(dx,r1)*(gl_FrontFacing?1.:-1.); vec3 g=sign(det)*(dFdx(vhHeight)*r1+dFdy(vhHeight)*r2); float k=1.-smoothstep(9.,26.,length(view)); return normalize(abs(det)*nrm-g*1.5*k);
}`;
export function viharaMaterial(U, lampLight = null) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .93, metalness: 0 }); m.name = 'vihara';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); const swap = (k, a, b) => { if (!s[k].includes(a)) throw new Error('vihara: missing ' + a); s[k] = s[k].replace(a, b); };
    swap('vertexShader', '#include <common>', '#include <common>\nattribute vec3 info; varying vec3 vhW; varying vec3 vhN; varying vec3 vhI;'); swap('vertexShader', '#include <project_vertex>', '#include <project_vertex>\nvhW=(modelMatrix*vec4(transformed,1.)).xyz; vhN=mat3(modelMatrix)*objectNormal; vhI=info;');
    swap('fragmentShader', '#include <common>', '#include <common>' + HEAD); swap('fragmentShader', '#include <color_fragment>', '#include <color_fragment>\nvhSurface(diffuseColor.rgb);');
    swap('fragmentShader', '#include <roughnessmap_fragment>', 'float roughnessFactor=vhRough;'); swap('fragmentShader', '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=vhBend(normal,-vViewPosition);');
    // 天光照烘好的份量收；凹处补一点地面、对面墙反上来的暖光；太阳照不进的深处，没有实时影子也不亮
    swap('fragmentShader', '#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float o=clamp(vhI.y,0.,1.); reflectedLight.indirectDiffuse*=mix(.08,1.06,pow(o,1.45)); reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.62,.36)*vhBounce*(1.-o)*(.35+.65*o)*.34; float in_=smoothstep(.16,.44,o); reflectedLight.directDiffuse*=in_; reflectedLight.directSpecular*=in_; reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.93,.80)*vhBounce*vhI.z*1.9; // 门口进来的光
        if(vhGloss>0.){ vec3 v=normalize(cameraPosition-vhW); float f=pow(1.-max(0.,v.y),4.); reflectedLight.indirectSpecular+=vhSky*vhGloss*(.03+.34*f)*(.10+.9*o)+vec3(1.,.93,.8)*vhBounce*vhGloss*vhI.z*f*.5; } }`);
    if (lampLight) patchLampLight(s, lampLight);
  };
  m.customProgramCacheKey = () => 'vihara' + (lampLight ? '-lamp' : ''); return m;
}

// ---------- 地：细沙土和草 ----------
// 哪里长草：画面（下面的着色器）和撒草（scatter.js）用同一条式子
export const meadow = (x, z) => (Math.sin(x * .21 + 1.3 * Math.sin(z * .13)) + Math.sin(z * .27 + 1.1 * Math.sin(x * .17))) * .25 + .5;
const SOIL = `
float vhBox(vec2 p,vec2 c,vec2 h){ return length(max(abs(p-c)-h,0.)); }
void vhSoil(inout vec3 col){
  vec3 p=vhW; vec2 q=p.xz; float big=vhc(q*.041), mid=vhc(q*.17+.3), fine=vhg(q*1.7), grit=vhg(q*5.3), ax=abs(q.x), rag=(mid-.5)*5.;
  vec3 sand=mix(vec3(.335,.235,.135),vec3(.52,.40,.255),clamp(mid*.7+big*.55-.12,0.,1.))*(.80+.26*fine+.16*grit);
  float road=smoothstep(3.4,7.6,ax+rag), g1=abs(q.y+35.), g2=abs(q.y+4.), way=ax<28.5?smoothstep(1.4,3.9,min(g1,g2)+rag*.45):1.; // 石路两边、往院门去的路：踩出来的，不长草
  float m=(sin(q.x*.21+1.3*sin(q.y*.13))+sin(q.y*.27+1.1*sin(q.x*.17)))*.25+.5, turf=smoothstep(.40,.60,m*.42+mid*.62+(fine-.5)*.10)*road*way;
  float blades=vhg(vec2(q.x*7.3+vhg(q*.9)*2.,q.y*2.1))*.55+vhg(vec2(q.x*2.3,q.y*6.9))*.45; vec3 grass=mix(vec3(.110,.128,.040),vec3(.275,.265,.095),clamp(big*.9+blades*.7-.45,0.,1.))*(.72+.6*blades);
  col=mix(sand,grass,turf*.88); col=mix(col,sand*vec3(.72,.66,.58),smoothstep(.02,.3,turf)*(1.-smoothstep(.3,.7,turf))*.5);
  col*=1.-.20*(1.-smoothstep(2.35,3.1,ax))*step(-46.,q.y); // 石路边上低一点，土色深
  vec2 a=vec2(ax,q.y); float d=min(min(vhBox(a,vec2(42.5,-35.),vec2(14.9,13.4)),vhBox(a,vec2(40.,-4.),vec2(12.4,13.4))),vhBox(a,vec2(0.,-60.),vec2(21.4,14.4))); col*=1.-.42*exp(-d*2.4)-.20*exp(-d*.45); // 墙脚的接触影
  vhHeight=(fine*.004+grit*.0035+blades*.012*turf); vhRough=.97;
}`;
// drift：石路两边吹上来的沙（一条半透明的带子，边上参差）
export function soilMaterial(U, lampLight = null, drift = false) {
  const m = new T.MeshStandardMaterial({ roughness: .97, metalness: 0, ...(drift ? { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } : {}) }); m.name = 'vihara-soil';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vhW; varying vec3 vhN; varying vec3 vhI;').replace('#include <project_vertex>', '#include <project_vertex>\nvhW=(modelMatrix*vec4(transformed,1.)).xyz; vhN=mat3(modelMatrix)*objectNormal; vhI=vec3(0.,1.,0.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + HEAD + SOIL).replace('#include <color_fragment>', '#include <color_fragment>\nvhSoil(diffuseColor.rgb);' + (drift ? 'diffuseColor.a=smoothstep(.46,.66,(abs(vhW.x)-1.55)*.62+(vhc(vhW.xz*.33)-.5)*1.5+(vhg(vhW.xz*2.3)-.5)*.35)*(1.-smoothstep(2.75,3.05,abs(vhW.x)));' : '')).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vhRough;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=vhBend(normal,-vViewPosition);');
    if (lampLight) patchLampLight(s, lampLight);
  };
  m.customProgramCacheKey = () => 'vihara-soil' + (drift ? '-drift' : '') + (lampLight ? '-lamp' : ''); return m;
}

// 殿里、讲堂里的木作、屏风、蒲团（别处建的，没有烘压暗）：越往里越暗，和墙、地接得上
export function roomShade(m) {
  if (!m || m.userData.roomShade) return m; m.userData.roomShade = true; const old = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    old.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vhRoom;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvhRoom=(modelMatrix*q).xyz; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vhRoom;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float ax=abs(vhRoom.x), deep=ax<20.9&&vhRoom.z<-46.1&&vhRoom.y<8.7?(-46.-vhRoom.z)/8.:ax>44.4&&vhRoom.z>-47.6&&vhRoom.y<3.95?(ax-44.4)/4.5:-1.; if(deep>=0.) reflectedLight.indirectDiffuse*=mix(.40,.95,exp(-deep)); }`);
  }; m.customProgramCacheKey = () => key + '-room'; m.needsUpdate = true; return m;
}
