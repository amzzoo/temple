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
// 取云斑一律带着座标的变化量（textureGrad）：不同材料的分支里才真的只取自己要的；直接 texture2D，显卡会把每一种都算一遍
vec2 vhA,vhB,vhC,vhD; float vhE,vhF; // q、p.xz、高度在隔壁一点差多少
void vhSlope(vec2 q){ vec3 x=dFdx(vhW), y=dFdy(vhW); vhC=x.xz; vhD=y.xz; vhE=x.y; vhF=y.y; vhA=dFdx(q); vhB=dFdy(q); }
float qc(vec2 p,vec2 k){ return textureGrad(vhCloud,p,vhA*k,vhB*k).r; } float qg(vec2 p,vec2 k){ return textureGrad(vhCloud,p,vhA*k,vhB*k).g; }
float pc(vec2 p,float k){ return textureGrad(vhCloud,p,vhC*k,vhD*k).r; } float pg(vec2 p,float k){ return textureGrad(vhCloud,p,vhC*k,vhD*k).g; }
float vh1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
// 砌砖：一皮 6.8 厘米（连缝），长 36 厘米，上下错半块；g 是（离缝多远, 这一块的乱数, 近看多清楚, 缝有多深）
vec4 vhCourse(vec2 q,vec2 size){
  float row=floor(q.y/size.y); q.x+=(mod(row,2.)*.5+(vh1(vec2(row,3.))-.5)*.16)*size.x; vec2 c=vec2(floor(q.x/size.x),row), f=(q-c*size), e=min(f,size-f); float w=max(length(abs(vhA)+abs(vhB)),1e-5), near=1.-smoothstep(size.y*.10,size.y*.42,w);
  if(near<=0.) return vec4(1.,.5,0.,0.); float r=min(e.x*.9,e.y)+ (qg(q*1.9,vec2(1.9))-.5)*.006, joint=1.-smoothstep(.0035,.0035+max(.005,w*1.2),r); return vec4(r,vh1(c+7.1),near,joint);
}
vec3 vhBrick(vec3 base,vec2 q,vec3 p,vec2 size){
  vec4 k=vhCourse(q,size); float big=textureGrad(vhCloud,p.xz*.047+p.y*.031,vhC*.047+vhE*.031,vhD*.047+vhF*.031).r, mid=qc(q*.19,vec2(.19)), one=mix(.5,k.y,k.z);
  vec3 c=mix(base*vec3(.70,.60,.60),base*vec3(1.22,1.20,1.10),one); c=mix(c,base*vec3(.50,.45,.52),step(.93,k.y)*k.z*.8); c=mix(c,vec3(.56,.36,.21),step(k.y,.10)*k.z*.55); // 有的烧老了发紫，有的没烧透发黄
  c*=.62+.52*big+.30*mid; c*=.90+.22*qg(q*1.3,vec2(1.3)); if(k.z<=0.){ vhHeight=0.; return c*vec3(.93,.90,.86); } vec3 mud=vec3(.40,.29,.195)*(.7+.5*mid); c=mix(c,mud,k.w*k.z*.72); c=mix(c,c*vec3(.93,.90,.86),1.-k.z);
  float worn=smoothstep(.60,.78,mid*.62+big*.42); vhHeight=(smoothstep(0.,.012,k.x)*.0052+(k.y-.5)*.0034+(qg(q*2.6,vec2(2.6))-.5)*.0034-worn*.003*qg(q*4.,vec2(4.)))*k.z;
  return mix(c,mud*1.12,worn*.30*k.z);
}
// 离上面那道线脚多远（楼层、殿的分层）；墙顶多高
vec2 vhLedge(vec3 p){ bool hall=abs(p.x)<22.&&p.z<-45.; vec3 y=hall?vec3(4.75,7.2,9.6):vec3(4.2,7.35,10.5); float d=p.y<y.x?y.x-p.y:p.y<y.y?y.y-p.y:p.y<y.z?y.z-p.y:9.; return vec2(d,y.z); }
void vhSurface(inout vec3 col){
  vec3 n=normalize(vhN), a=abs(n), p=vhW; float kind=floor(vhI.x+.5), h=p.y; vec2 q=a.y>.7?p.xz:vec2(a.x>a.z?p.z:p.x,h);
  vhSlope(q); float mid=qc(q*.23+.17,vec2(.23)), fine=qg(q*1.7,vec2(1.7)), side=1.-smoothstep(.4,.7,a.y), foot=0.; if(side>0.&&h<1.3) foot=side*(1.-smoothstep(.08,.55+.75*qc(vec2(q.x*.17,.6),vec2(.17,0.)),h));
  if(kind<1.5||(kind>6.5&&kind<7.5)){
    // 外墙分清楚：要么整面砖（0），要么整面灰（7）；1 是里面的灰墙。旧痕只在墙脚、檐下，一小片一小片
    vec2 ledge=vhLedge(p); float under=exp(-max(0.,ledge.x-.28)*2.2)*side; bool nave=abs(p.x)<20.8&&p.z<-46.2; if(nave) under=0.; bool lime=kind>.5, room=lime&&kind<1.5&&(abs(p.x)>28.4||nave);
    float zone=max(under*.8,side*(1.-smoothstep(.15,1.25,h))), blob=textureLod(vhCloud,vec2(q.x*.09+(lime?.31:0.),h*.11+.13),1.5).r+(mid-.5)*.09, gone=smoothstep(-.006,.006,blob-(.92-.27*zone)), on=lime?1.-gone:gone, edge=smoothstep(-.05,0.,blob-(.92-.27*zone))*(1.-gone);
    vec3 b=vec3(0.); float bh=0.; if(on<1.){ b=vhBrick(lime?vec3(.36,.185,.110):col,q,p,vec2(.36,.068)); bh=vhHeight; } // 整面灰的地方不算底下的砖
    vec3 skin=vec3(.735,.665,.540)*(.88+.18*mid+.06*fine); if(room&&side>.5&&h<1.02){ float top=smoothstep(1.02,.99,h); skin=mix(skin,vec3(.33,.125,.075)*(.78+.4*mid),top*.86); } // 红的墙裙
    skin*=lime?1.-.08*edge:.74; col=mix(b*(1.-.25*edge*(lime?0.:1.)),skin,on);
    vhHeight=bh; if(on>0.) vhHeight=mix(bh,.0085+(qc(q*.37+.4,vec2(.37))-.5)*.013+(qg(q*.55,vec2(.55))-.5)*.0022,on); vhRough=mix(.95,.88,on); // 手抹的灰：一手一手的起伏，没有竖纹
    if(!lime){ float high=smoothstep(ledge.y-1.8,ledge.y+.9,h+(mid-.5)*2.)*side; col=mix(col,vec3(.115,.10,.082)*(.7+.7*mid),high*smoothstep(.42,.66,mid)*.5); } else if(!room) col*=1.-.16*smoothstep(.48,.72,mid)*under;
    col*=1.-(lime?.24:.40)*under; // 线脚、廊下面的暗
    col=mix(col,col*vec3(.60,.57,.52),foot*(lime?.55:.7)); if(foot>0.) col=mix(col,vec3(.115,.135,.055),foot*smoothstep(.52,.68,qc(q*.9,vec2(.9)))*.30); // 墙脚的潮、薄薄的苔
    col=mix(col,col*vec3(.62,.61,.57),smoothstep(.6,.95,n.y)*.35*(.5+mid)); }
  else if(kind<2.5){ float grain=qg(q*vec2(1.1,.13),vec2(1.1,.13))*.5+textureGrad(vhCloud,q.yx*vec2(1.1,.13),vhA.yx*vec2(1.1,.13),vhB.yx*vec2(1.1,.13)).g*.5; col*=.62+.42*mid+.42*grain; col=mix(col,vec3(dot(col,vec3(.4,.4,.2)))*vec3(1.35,1.12,.88),smoothstep(.48,.72,mid)*.38); vhHeight=grain*.004; vhRough=.80; }
  else if(kind<3.5){ float wear=smoothstep(.52,.74,pc(p.xz*.13,.13)*.6+mid*.4); col=mix(col*vec3(.74,.98,.80)*(.70+.5*mid)*(.94+.12*fine),vec3(.29,.165,.095),wear*.45); if(abs(p.x)>44.4&&h<1.&&p.z>-47.6) col*=1.28; vhGloss=(1.-.62*wear)*(h>6.?.25:1.); if(h>6.) col=mix(col,vec3(.23,.165,.12)*(.6+.9*mid),.35+.4*wear); vhRough=mix(.30,.62,wear); vhHeight=fine*.0006; }
  else if(kind<4.5){ col*=.8; }
  else if(kind<5.5){ col*=.66+.36*mid+.30*fine; vhHeight=fine*.004; vhRough=.85; col=mix(col,col*.55,foot*.6); }
  else if(kind>7.5){ float weave=qg(q*5.1,vec2(5.1)); col*=.78+.30*mid+.20*weave; vhHeight=(weave-.5)*.0012; vhRough=.96; }
  else { col=vhBrick(col,q,p,vec2(.34,.17)); float dust=smoothstep(.42,.70,pc(p.xz*.09+.2,.09)*.62+mid*.38); col=mix(vec3(dot(col,vec3(.36,.44,.2)))*vec3(1.12,1.,.86),col,.62); col=mix(col,vec3(.40,.315,.215)*(.78+.34*fine),dust*.7); vhHeight*=1.-.6*dust; }
}
vec3 vhBend(vec3 nrm,vec3 view){ // 高低变成法线（近处才有）
  vec3 dx=dFdx(view), dy=dFdy(view), r1=cross(dy,nrm), r2=cross(nrm,dx); float det=dot(dx,r1)*(gl_FrontFacing?1.:-1.); vec3 g=sign(det)*(dFdx(vhHeight)*r1+dFdy(vhHeight)*r2); float k=1.-smoothstep(9.,26.,length(view)); return normalize(abs(det)*nrm-g*1.5*k);
}`;
// 灯照不到的地方（白天的灯、灯照不到的远处、影子里）那一盏不算高光漫射：加上去本来就是零
// 背着太阳的面不去查影子（本来就照不到，结果一样）；查影子用 textureLod，不然显卡会把 if 摊平、两边都算
const LIGHTS = T.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight', 'if ( directLight.color != vec3( 0.0 ) ) RE_Direct( directLight').replace('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap', 'if ( dot( geometryNormal, directLight.direction ) <= 0.0 ) directLight.color = vec3( 0.0 ); else directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap');
const SHADOW = T.ShaderChunk.shadowmap_pars_fragment.replace(/texture\( shadowMap, (vec3\( shadowCoord\.xy \+ vogelDiskSample\( \d, 5, phi \) \* radius, shadowCoord\.z \)) \)/g, 'textureLod( shadowMap, $1, 0.0 )');
if (!LIGHTS.includes('geometryNormal, directLight.direction ) <=') || SHADOW.split('textureLod( shadowMap').length !== 6) throw new Error('vihara: three 的光照片段改了');
export function viharaMaterial(U, lampLight = null) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .93, metalness: 0 }); m.name = 'vihara';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); const swap = (k, a, b) => { if (!s[k].includes(a)) throw new Error('vihara: missing ' + a); s[k] = s[k].replace(a, b); };
    swap('vertexShader', '#include <common>', '#include <common>\nattribute vec3 info; varying vec3 vhW; varying vec3 vhN; varying vec3 vhI;'); swap('vertexShader', '#include <project_vertex>', '#include <project_vertex>\nvhW=(modelMatrix*vec4(transformed,1.)).xyz; vhN=mat3(modelMatrix)*objectNormal; vhI=info;');
    swap('fragmentShader', '#include <common>', '#include <common>' + HEAD); swap('fragmentShader', '#include <color_fragment>', '#include <color_fragment>\nvhSurface(diffuseColor.rgb);');
    swap('fragmentShader', '#include <roughnessmap_fragment>', 'float roughnessFactor=vhRough;'); swap('fragmentShader', '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=vhBend(normal,-vViewPosition);');
    // 天光照烘好的份量收；凹处补一点地面、对面墙反上来的暖光；太阳照不进的深处，没有实时影子也不亮
    swap('fragmentShader', '#include <lights_fragment_begin>', LIGHTS); swap('fragmentShader', '#include <shadowmap_pars_fragment>', SHADOW); swap('fragmentShader', '#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float o=clamp(vhI.y,0.,1.); reflectedLight.indirectDiffuse*=mix(.08,1.06,pow(o,1.45)); reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.80,.60)*vhBounce*(1.-o)*(.35+.65*o)*.28; float in_=smoothstep(.16,.44,o); reflectedLight.directDiffuse*=in_; reflectedLight.directSpecular*=in_; reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.93,.80)*vhBounce*vhI.z*(vhGloss>0.?.70:1.9); // 门口进来的光
        if(vhGloss>0.){ vec3 v=normalize(cameraPosition-vhW); float f=pow(1.-max(0.,v.y),4.); reflectedLight.indirectSpecular+=vhSky*vhGloss*(.02+.15*f)*(.10+.9*o)+vec3(1.,.93,.8)*vhBounce*vhGloss*vhI.z*f*.22; } }`);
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
  vec3 p=vhW; vec2 q=p.xz; vhSlope(q); float big=pc(q*.041,.041), mid=pc(q*.17+.3,.17), fine=pg(q*1.7,1.7), grit=pg(q*5.3,5.3), ax=abs(q.x), rag=(mid-.5)*5.;
  vec3 sand=mix(vec3(.36,.275,.175),vec3(.56,.455,.315),clamp(mid*.7+big*.55-.12,0.,1.))*(.80+.26*fine+.16*grit);
  float road=smoothstep(3.4,7.6,ax+rag), g1=abs(q.y+35.), g2=abs(q.y+4.), way=ax<28.5?smoothstep(1.4,3.9,min(g1,g2)+rag*.45):1.; // 石路两边、往院门去的路：踩出来的，不长草
  float m=(sin(q.x*.21+1.3*sin(q.y*.13))+sin(q.y*.27+1.1*sin(q.x*.17)))*.25+.5, turf=smoothstep(.40,.60,m*.42+mid*.62+(fine-.5)*.10)*road*way;
  float blades=0.; if(turf>0.){ blades=qg(vec2(q.x*7.3+pg(q*.9,.9)*2.,q.y*2.1),vec2(7.3,2.1))*.55+qg(vec2(q.x*2.3,q.y*6.9),vec2(2.3,6.9))*.45; vec3 grass=mix(vec3(.092,.142,.036),vec3(.235,.292,.088),clamp(big*.9+blades*.7-.45,0.,1.))*(.72+.6*blades);
  col=mix(sand,grass,turf*.88); col=mix(col,sand*vec3(.72,.66,.58),smoothstep(.02,.3,turf)*(1.-smoothstep(.3,.7,turf))*.5); } else col=sand;
  col*=1.-.20*(1.-smoothstep(2.35,3.1,ax))*step(-46.,q.y); // 石路边上低一点，土色深
  vec2 a=vec2(ax,q.y); float d=min(min(vhBox(a,vec2(42.5,-35.),vec2(14.9,13.4)),vhBox(a,vec2(40.,-4.),vec2(12.4,13.4))),vhBox(a,vec2(0.,-60.),vec2(21.4,14.4))); col*=1.-.42*exp(-d*2.4)-.20*exp(-d*.45); // 墙脚的接触影
  vhHeight=(fine*.004+grit*.0035+blades*.012*turf); vhRough=.97;
}`;
// drift：石路两边吹上来的沙（一条半透明的带子，边上参差）
export function soilMaterial(U, lampLight = null, drift = false) {
  const m = new T.MeshStandardMaterial({ roughness: .97, metalness: 0, ...(drift ? { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } : {}) }); m.name = 'vihara-soil';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vhW; varying vec3 vhN; varying vec3 vhI;').replace('#include <project_vertex>', '#include <project_vertex>\nvhW=(modelMatrix*vec4(transformed,1.)).xyz; vhN=mat3(modelMatrix)*objectNormal; vhI=vec3(0.,1.,0.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + HEAD + SOIL).replace('#include <color_fragment>', '#include <color_fragment>\nvhSoil(diffuseColor.rgb);' + (drift ? 'diffuseColor.a=smoothstep(.46,.66,(abs(vhW.x)-1.55)*.62+(pc(vhW.xz*.33,.33)-.5)*1.5+(pg(vhW.xz*2.3,2.3)-.5)*.35)*(1.-smoothstep(2.75,3.05,abs(vhW.x)));' : '')).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vhRough;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=vhBend(normal,-vViewPosition);').replace('#include <lights_fragment_begin>', LIGHTS).replace('#include <shadowmap_pars_fragment>', SHADOW);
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
