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
uniform sampler2D vhCloud; uniform vec3 vhSky; uniform float vhBounce; varying vec3 vhW; varying vec3 vhN; varying vec2 vhI;
float vhHeight=0.,vhRough=.93,vhGloss=0.;
float vhc(vec2 p){ return texture2D(vhCloud,p).r; } float vhg(vec2 p){ return texture2D(vhCloud,p).g; }
float vh1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
// 砌砖：一皮 6.8 厘米（连缝），长 36 厘米，上下错半块；g 是（离缝多远, 这一块的乱数, 近看多清楚, 缝有多深）
vec4 vhCourse(vec2 q,vec2 size){
  float row=floor(q.y/size.y); q.x+=(mod(row,2.)*.5+(vh1(vec2(row,3.))-.5)*.16)*size.x; vec2 c=vec2(floor(q.x/size.x),row), f=(q-c*size), e=min(f,size-f); float w=max(length(fwidth(q)),1e-5), near=1.-smoothstep(size.y*.22,size.y*.75,w);
  float r=min(e.x*.9,e.y)+ (vhg(q*1.9)-.5)*.006, joint=1.-smoothstep(.0035,.0035+max(.005,w*1.2),r); return vec4(r,vh1(c+7.1),near,joint);
}
vec3 vhBrick(vec3 base,vec2 q,vec3 p,float stain,vec2 size){
  vec4 k=vhCourse(q,size); float big=vhc(p.xz*.047+p.y*.031), mid=vhc(q*.19), one=mix(.5,k.y,k.z);
  vec3 c=mix(base*vec3(.70,.60,.60),base*vec3(1.22,1.20,1.10),one); c=mix(c,base*vec3(.50,.45,.52),step(.93,k.y)*k.z*.8); c=mix(c,vec3(.56,.36,.21),step(k.y,.10)*k.z*.55); // 有的烧老了发紫，有的没烧透发黄
  c*=.62+.52*big+.30*mid; c*=.90+.22*vhg(q*1.3); vec3 mud=vec3(.40,.29,.195)*(.7+.5*mid); c=mix(c,mud,k.w*k.z*.72); c=mix(c,c*vec3(.93,.90,.86),1.-k.z);
  float worn=smoothstep(.60,.78,mid*.62+big*.42); vhHeight=(smoothstep(0.,.012,k.x)*.0052+(k.y-.5)*.0034+(vhg(q*2.6)-.5)*.0034-worn*.003*vhg(q*4.))*k.z;
  return mix(c,mud*1.12,worn*.30*k.z);
}
void vhSurface(inout vec3 col){
  vec3 n=normalize(vhN), a=abs(n), p=vhW; float kind=floor(vhI.x+.5), h=p.y; vec2 q=a.y>.7?p.xz:vec2(a.x>a.z?p.z:p.x,h);
  float big=vhc(p.xz*.041+vec2(h*.027,.3)), mid=vhc(q*.23+.17), fine=vhg(q*1.7), side=1.-smoothstep(.4,.7,a.y), streak=vhc(vec2(q.x*.62,h*.022+.4)), foot=side*(1.-smoothstep(.08,.55+.75*vhc(vec2(q.x*.17,.6)),h));
  if(kind<.5||(kind>.5&&kind<1.5)){
    bool lime=kind>.5; vec3 brick=lime?vec3(.385,.107,.046)*1.05:col; vec3 b=vhBrick(brick,q,p,streak,vec2(.36,.068)); float bh=vhHeight;
    // 灰皮：内墙大半还在，外墙只剩背雨的地方
    float keep=mid*.58+vhc(q*.71+.4)*.30+big*.26+(1.-vhI.y)*.12, line=lime?.40+.13*(1.-smoothstep(.0,.9,h))*side:.735; float on=smoothstep(line-.012,line+.012,keep+(fine-.5)*.03), edge=smoothstep(line-.05,line-.008,keep)*(1.-on);
    vec3 skin=vec3(.665,.565,.405)*(.80+.26*mid+.14*fine); skin=mix(skin,vec3(.52,.37,.225),smoothstep(.46,.70,streak)*.45); if(lime&&side>.5&&h<1.02){ float top=smoothstep(1.02,.99,h); skin=mix(skin,vec3(.36,.105,.055)*(.72+.5*mid),top*.86); } // 红的墙裙
    col=mix(b*(1.-.34*edge),skin,on); vhHeight=mix(bh,.0085+(fine-.5)*.0016+(mid-.5)*.004,on); vhRough=mix(.95,.86,on);
    float run=smoothstep(.50,.74,streak)*side*(lime?.25:.5); col*=1.-.42*run; // 雨痕
    col=mix(col,col*vec3(.50,.47,.42),foot*.75); col=mix(col,vec3(.115,.135,.055),foot*smoothstep(.50,.66,vhc(q*.9))*.42); // 墙脚的潮、薄薄的苔
    col=mix(col,vec3(.62,.55,.46),smoothstep(.58,.72,vhc(q*.37+.8))*smoothstep(.2,.7,h)*(1.-smoothstep(.9,2.1,h))*side*.20*(1.-on)); // 泛白的碱
    col=mix(col,col*vec3(.55,.54,.50),smoothstep(.6,.95,n.y)*.45*(.5+mid)); }
  else if(kind<2.5){ vec2 g=a.y>.7?p.xz:vec2(q.x,h); float grain=vhg(g*vec2(1.1,.13))*.5+vhg(g.yx*vec2(1.1,.13))*.5; col*=.62+.42*mid+.42*grain; col=mix(col,vec3(dot(col,vec3(.4,.4,.2)))*vec3(1.35,1.12,.88),smoothstep(.48,.72,mid)*.38); vhHeight=grain*.004; vhRough=.80; }
  else if(kind<3.5){ float wear=smoothstep(.52,.74,vhc(p.xz*.13)*.6+mid*.4); col=mix(col*(.70+.5*mid)*(.94+.12*fine),vec3(.30,.155,.095),wear*.45); vhGloss=1.-.62*wear; vhRough=mix(.30,.62,wear); vhHeight=fine*.0006; }
  else if(kind<4.5){ col*=.8; }
  else if(kind<5.5){ col*=.66+.36*mid+.30*fine; vhHeight=fine*.004; vhRough=.85; col=mix(col,col*.55,foot*.6); }
  else { col=vhBrick(col,q,p,streak,vec2(.36,.18)); float dust=smoothstep(.42,.70,vhc(p.xz*.09+.2)*.62+mid*.38); col=mix(col,vec3(.40,.305,.195)*(.78+.34*fine),dust*.62); vhHeight*=1.-.6*dust; }
}
vec3 vhBend(vec3 nrm,vec3 view){ // 高低变成法线（近处才有）
  vec3 dx=dFdx(view), dy=dFdy(view), r1=cross(dy,nrm), r2=cross(nrm,dx); float det=dot(dx,r1)*(gl_FrontFacing?1.:-1.); vec3 g=sign(det)*(dFdx(vhHeight)*r1+dFdy(vhHeight)*r2); float k=1.-smoothstep(9.,26.,length(view)); return normalize(abs(det)*nrm-g*1.5*k);
}`;
export function viharaMaterial(U, lampLight = null) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .93, metalness: 0 }); m.name = 'vihara';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U); const swap = (k, a, b) => { if (!s[k].includes(a)) throw new Error('vihara: missing ' + a); s[k] = s[k].replace(a, b); };
    swap('vertexShader', '#include <common>', '#include <common>\nattribute vec2 info; varying vec3 vhW; varying vec3 vhN; varying vec2 vhI;'); swap('vertexShader', '#include <project_vertex>', '#include <project_vertex>\nvhW=(modelMatrix*vec4(transformed,1.)).xyz; vhN=mat3(modelMatrix)*objectNormal; vhI=info;');
    swap('fragmentShader', '#include <common>', '#include <common>' + HEAD); swap('fragmentShader', '#include <color_fragment>', '#include <color_fragment>\nvhSurface(diffuseColor.rgb);');
    swap('fragmentShader', '#include <roughnessmap_fragment>', 'float roughnessFactor=vhRough;'); swap('fragmentShader', '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=vhBend(normal,-vViewPosition);');
    // 天光照烘好的份量收；凹处补一点地面、对面墙反上来的暖光；太阳照不进的深处，没有实时影子也不亮
    swap('fragmentShader', '#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float o=clamp(vhI.y,0.,1.); reflectedLight.indirectDiffuse*=mix(.16,1.06,pow(o,1.25)); reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.62,.36)*vhBounce*(1.-o)*(.35+.65*o)*.34; float in_=smoothstep(.16,.44,o); reflectedLight.directDiffuse*=in_; reflectedLight.directSpecular*=in_;
        if(vhGloss>0.){ vec3 v=normalize(cameraPosition-vhW); float f=pow(1.-max(0.,v.y),4.); reflectedLight.indirectSpecular+=vhSky*vhGloss*(.035+.55*f)*(.15+.85*o); } }`);
    if (lampLight) patchLampLight(s, lampLight);
  };
  m.customProgramCacheKey = () => 'vihara' + (lampLight ? '-lamp' : ''); return m;
}
