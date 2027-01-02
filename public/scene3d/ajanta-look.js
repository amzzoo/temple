// 静山寺 · 阿旃陀的光和材质。摆放见 ajanta-scene.js，天、水、水汽、光柱见 ajanta-air.js，依据见 docs/sutra/places/ajanta.md。
// 光：雨后的清晨，太阳从谷口低低地照进来，正对朝东的第 19 窟：一束光穿过马蹄形的大窗落在塔上。窟里其余的亮度在着色器里算：门窗的天光、谷里绿树的反光、照亮的塔反上来的暖光、小灯。
import { CLIFF_BEDS, BED_NORMAL, BED_LIGHT } from './cliff-beds.js';
import * as T from '../vendor/three.module.min.js';
import { photoPath } from './photo-textures.js';
import { PEEK } from './near-far.js';
import { FADED } from './ajanta-fade.js';
import { TABLE } from './samye-kit.js';
import { C16, C17, C19, WATER, TERRACE, inner } from '../shared/ajanta.js';
import { SPOTS, ATLAS, TILES, RELIEF } from './ajanta-paint.js';
import { LAMPS } from './ajanta-stone.js';
import { reseed, rnd, span } from './foguang-kit.js';

const AZ = .087, ALT = .262; // 东偏南 5 度、高 15 度（朝向是设计）
export const SUN = new T.Vector3(Math.cos(AZ) * Math.cos(ALT), Math.sin(ALT), Math.sin(AZ) * Math.cos(ALT)).normalize(), AIR = 0xb4c1b6;
export const f2 = (v) => v.toFixed(3), sunVec = `vec3(${SUN.toArray().map(f2).join()})`;
export const NOISE = 'uniform sampler2D specks; float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(specks,(i+f+.5)/256.,0.).r;} float fb(vec2 p){return ns(p)*.55+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.15;}\n';

// ---------- 窟里的光 ----------
// E：落在这一点上的光（和太阳同一个单位）；q、n 换成窟自己的座标（x 右、y 上、z 往里）
const CAVE = `
uniform vec4 lamps[${LAMPS.length}];
float area(vec3 q,vec3 n,vec3 s,float a){ vec3 d=s-q; float r=dot(d,d); vec3 l=d/sqrt(r); return a*max(0.,dot(n,l)*.85+.15)*max(0.,-l.z)/(3.14*r+a); }
vec3 vihara(vec3 q,vec3 n,float hz,float deep,float top,float ph){
  const float P=${f2(C17.porch)}, I=${f2(inner(C17))}; vec3 day=vec3(.80,.92,.86), e;
  if(q.z<P+.03){ float g=ph/(ph+q.z*1.1); e=day*1.25*g*(.34+.66*max(0.,-n.z))+vec3(.5,.62,.4)*.45*g*max(0.,-n.y)+vec3(.9,.95,1.)*.5*g*max(0.,n.y); return e*(1.-.35*smoothstep(ph-1.,ph,q.y)*(1.-abs(n.y))); }
  if(q.z<I-.03){ float f=clamp((q.z-P)/(I-P),0.,1.); return mix(vec3(1.04,.90,.68),vec3(.30,.265,.205),pow(f,.62))*(1.+.18*n.x+.22*n.y); }
  e=day*2.3*(area(q,n,vec3(0.,1.35,I-.3),5.)+area(q,n,vec3(-5.6,1.4,I-.3),3.9)+area(q,n,vec3(5.6,1.4,I-.3),3.9));
  float k=clamp((q.z-I)/deep,0.,1.4); e+=vec3(.92,.86,.66)*.30*area(q,n,vec3(0.,-.4,I+1.6),7.)+vec3(.33,.30,.235)*(1.-.40*min(1.,k));
  float side=smoothstep(0.,1.2,abs(q.x)-hz)*step(q.z,I+deep+.05); e*=mix(1.,.42,side); if(q.z>I+deep) e*=mix(.9,.5,smoothstep(0.,3.,q.z-I-deep));
  vec3 b=max(vec3(side>.02?9.:hz-abs(q.x),min(q.y,top+.35-q.y),min(q.z-I,abs(I+deep-q.z))),0.), c=1.-.40*exp(-b*2.8)*(1.-abs(n)); return e*c.x*c.y*c.z;
}
vec3 chaitya(vec3 q,vec3 n){
  const float A=${f2(C19.apse)}; vec3 day=vec3(.95,.96,.88); if(q.z<${f2(C19.wall - .03)}) return mix(vec3(.98,.86,.66),vec3(.40,.35,.27),pow(clamp(q.z/${f2(C19.wall)},0.,1.),.62))*(1.+.2*n.y);
  float r=q.z>A?length(vec2(q.x,q.z-A)):abs(q.x), aisle=smoothstep(1.75,2.35,r)*(1.-smoothstep(3.3,3.45,q.y));
  vec3 e=day*4.2*area(q,n,vec3(0.,5.55,.75),6.4)*mix(1.,.34,aisle)+day*2.*area(q,n,vec3(0.,1.35,.7),3.8)*mix(1.,.6,aisle);
  vec3 d=vec3(.55,2.9,A-1.7)-q; float s=dot(d,d); vec3 l=d/sqrt(s); e+=vec3(1.,.74,.44)*1.15*max(0.,dot(n,l)*.8+.2)*smoothstep(-.2,.5,l.z+.15)*2.6/(3.14*s+3.)*mix(1.,.5,aisle);
  e+=vec3(.17,.145,.105)*mix(1.,.62,aisle)*(1.-.25*smoothstep(4.9,7.4,q.y)); vec2 b=max(vec2(3.66-r,min(q.y,q.y<3.4&&r>1.8?3.4-q.y:9.)),0.); return e*(1.-.4*exp(-b.x*3.)*(1.-abs(n.y)))*(1.-.38*exp(-b.y*2.6)*(1.-abs(n.y)));
}
vec3 lampAt(vec3 w,vec3 n,int a,int b){ vec3 e=vec3(0.); for(int i=a;i<b;i++){ vec3 d=lamps[i].xyz-w; float r=dot(d,d); if(r>30.) continue; e+=vec3(1.,.56,.22)*max(0.,.22+.78*dot(n,d)/sqrt(r))*(.9+.1*sin(clock*7.+float(i)*2.4)*sin(clock*3.1))/(.45+r)*(1.-r/30.); } return e*.95; }
bool cave(vec3 w,vec3 n,out vec3 E){
  E=vec3(0.); vec3 q=w-vec3(0.,${f2(TERRACE)},0.); if(q.y<-.2||q.y>8.) return false; float z=${f2(C17.z)}-w.z;
  if(z>0.&&z<34.&&w.x>-36.&&w.x<21.){ vec3 m=vec3(n.x,n.y,-n.z); if(w.x<${f2((C16.x - C16.half + C17.x + C17.half) / 2)}){ E=vihara(vec3(w.x-(${f2(C17.x)}),q.y,z),m,${f2(C17.half)},${f2(C17.deep)},${f2(C17.h)},${f2(C17.ph)})+lampAt(w,n,0,${LAMPS.findIndex((p) => p.key === '16')}); return true; } E=vihara(vec3(w.x-(${f2(C16.x)}),q.y,z),m,${f2(C16.half)},${f2(C16.deep)},${f2(C16.h)},${f2(C16.ph)}); E+=lampAt(w,n,${LAMPS.findIndex((p) => p.key === '16')},${LAMPS.findIndex((p) => p.key === '19')}); return true; }
  float d=${f2(C19.x)}-w.x; if(d>.02&&d<15.4&&abs(w.z-(${f2(C19.z)}))<4.){ E=chaitya(vec3(${f2(C19.z)}-w.z,q.y,d),vec3(-n.z,n.y,-n.x))+lampAt(w,n,${LAMPS.findIndex((p) => p.key === '19')},${LAMPS.length}); return true; }
  return false; }
`;
const INDOOR = `{ vec3 wn=inverseTransformDirection(normal,viewMatrix), E; if(cave(wpos,wn,E)){ reflectedLight.indirectDiffuse=E*diffuseColor.rgb*.3183; reflectedLight.indirectSpecular=vec3(0.); reflectedLight.directSpecular*=.3; reflectedLight.directDiffuse*=.5; }
 else if(wpos.x<-51.&&wpos.x>-60.2&&abs(wpos.z-6.)<5.1&&wpos.y<24.) reflectedLight.indirectDiffuse*=vec3(1.22,1.06,.88)*mix(1.12,.80,smoothstep(-51.,-58.,wpos.x)); }\n`;
const BUMP = 'vec3 dent(vec3 n,float h){ vec3 p=-vViewPosition, sx=dFdx(p), sy=dFdy(p), a=cross(sy,n), b=cross(n,sx); float k=dot(sx,a); return normalize(abs(k)*n-sign(k)*(dFdx(h)*a+dFdy(h)*b)); }\n';

// ---------- 贴图 ----------
const wrapped = (t) => Object.assign(t, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
function leaves(n) { // 四格横排：芒果（长叶一簇簇垂着）、榕（宽圆的叶）、竹（细长的叶）、草（从下往上长）
  const W = n * 4, px = new Uint8Array(W * n * 4), base = [[58, 84, 36], [62, 86, 40], [84, 100, 44], [74, 92, 40]]; reseed(21); for (let i = 0; i < W * n; i++) px.set([...base[Math.floor(i % W / n)], 0], i * 4);
  const blade = (cell, x, y, th, l, w, col, tip = .5) => { const cx = cell * n; for (let t = 0; t <= 1; t += .7 / l) { const h = w * Math.sin(Math.PI * t ** tip) ** .85; for (let s = -h; s <= h; s += .6) { const u = Math.round(cx + x + Math.cos(th) * t * l - Math.sin(th) * s), v = Math.round(y + Math.sin(th) * t * l + Math.cos(th) * s); if (u < cx + 1 || u > cx + n - 2 || v < 1 || v > n - 2) continue; const e = Math.abs(s) < .8 ? 1.3 : s > 0 ? .86 : 1.08; px.set([...col.map((q) => Math.max(0, Math.min(255, q * e))), 255], (v * W + u) * 4); } } };
  const tone = (c, a = .7, b = 1.3) => { const k = span(a, b); return c.map((v) => v * k); };
  for (let k = 0; k < 34; k++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * n * .34, x = n / 2 + Math.cos(a) * r, y = n * .56 + Math.sin(a) * r; for (let i = 0; i < 6; i++) blade(0, x, y, -1.57 + (i - 2.5) * .48 + span(-.15, .15), n * span(.13, .2), n * .021, tone(rnd() < .04 ? [112, 92, 46] : [62, 88, 40])); }
  for (let k = 0; k < 120; k++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * n * .41; blade(1, n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r, rnd() * 6.283, n * span(.1, .15), n * span(.032, .042), tone([72, 100, 46]), .8); }
  for (let k = 0; k < 46; k++) { const x = n * span(.12, .88), y = n * span(.2, .95); for (let i = 0; i < 4; i++) blade(2, x, y, -1.57 + (i - 1.5) * .5 + span(-.2, .2), n * span(.14, .24), n * .011, tone([76, 100, 46])); }
  for (let k = 0; k < 40; k++) { const x = n * span(.06, .94), l = n * span(.45, .97), b = span(-.35, .35); for (let i = 0; i < 5; i++) blade(3, x + b * l * (i / 5) ** 1.8 * .9, l * i / 5, 1.57 - b * i * .28, l * .27, n * .013 * (1.25 - i * .2), tone([80, 98, 42], .65, 1.35), .3); }
  return Object.assign(new T.DataTexture(px, W, n), { colorSpace: T.SRGBColorSpace, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 2, needsUpdate: true });
}
export const wallTexture = ({ px, w, h }, low) => Object.assign(new T.DataTexture(px, w, h), { colorSpace: T.SRGBColorSpace, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: low ? 2 : 8, needsUpdate: true });

// ---------- 材质 ----------
export function materials(low) {
  const all = [], own = [], specks = new T.DataTexture(Uint8Array.from(TABLE, (v) => v * 255), 256, 256, T.RedFormat); Object.assign(specks, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: T.LinearFilter, needsUpdate: true });
  const blank = new T.DataTexture(new Uint8Array([150, 118, 84, 255]), 1, 1), leafMap = leaves(low ? 128 : 256); blank.needsUpdate = true; own.push(specks, blank, leafMap);
  const U = { clock: { value: 0 }, day: { value: 1 }, peek: { value: new T.Vector4() }, specks: { value: specks }, walls: { value: blank }, done: { value: 0 }, lamps: { value: LAMPS.map((p) => new T.Vector4(p.x, p.y + .1, p.z, 1)) } };
  const photo = (m, kind, sx, k) => { if (typeof document === 'undefined') return; const load = new T.TextureLoader(); for (const [slot, ch] of low ? [['map', 'color']] : [['map', 'color'], ['normalMap', 'normal']]) load.loadAsync(photoPath(kind, ch)).then((t) => { if (m.userData.gone) return t.dispose(); wrapped(t); t.repeat.set(sx, sx); t.anisotropy = low ? 2 : 4; if (slot === 'map') t.colorSpace = T.SRGBColorSpace; else m.normalScale.setScalar(k); own.push(t); m[slot] = t; m.needsUpdate = true; }, () => {}); };
  const shade = (m, key, { peek = PEEK, body = '', vhead = '', vert = '', inside = false, head = '', bump = '', after = '', glow = '' } = {}) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 wpos; varying vec2 uv0; uniform float clock; uniform vec4 peek;\n' + vhead + s.vertexShader.replace('#include <project_vertex>', `${vert}\n#include <project_vertex>\nvec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nwpos=(modelMatrix*wp).xyz; uv0=uv;`);
      s.fragmentShader = 'varying vec3 wpos; varying vec2 uv0; uniform vec4 peek; uniform float clock; float dint_=0.;\n' + NOISE + head + s.fragmentShader.replace('#include <common>', `#include <common>\n${inside ? CAVE : ''}`).replace('void main() {', `${BUMP}void main() {`).replace('#include <map_fragment>', `${peek}\n#include <map_fragment>`).replace('#include <color_fragment>', `#include <color_fragment>\n${body}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bump}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glow}`).replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${inside ? INDOOR : ''}${after}`);
    }; m.customProgramCacheKey = () => 'ajanta' + key; all.push(m); return m;
  };
  const solid = (o) => new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0, shadowSide: T.DoubleSide, ...o });

  // 玄武岩：一层层熔岩流，灰黑里带褐；气孔、白色的杏仁、雨水的黑道子和浅道子；岩台上是土、苔、草。颜色：r 岩台、g 离窟口多近、b 瀑布打湿
  const rock = shade(solid({ roughness: .94 }), 'r', { peek: '', head: CLIFF_BEDS + `
float relief(vec2 p){ float w=p.y+(fb(vec2(p.x*.04,5.))-.5)*4.; return ns(vec2(p.x*.62,w*.18))*.7+ns(vec2(w*2.2,p.x*.10))*.4+ns(p*vec2(1.7,2.1))*.42+ns(p*4.7)*.24+ns(p*12.)*.12-smoothstep(.70,.90,ns(p*7.3+31.))*.07; }\n`, body: `
vec3 age=vColor.rgb; vec2 p=vec2(uv0.x,wpos.y); float dist=distance(cameraPosition,wpos), near_=1.-smoothstep(12.,55.,dist), w=p.y+(fb(vec2(p.x*.04,5.))-.5)*4., bed=ns(vec2(w*.55,p.x*.02));
vec3 c=mix(vec3(.118,.110,.100),vec3(.235,.205,.170),smoothstep(.22,.8,fb(p*.33)*.7+bed*.3)); c=mix(c,vec3(.29,.215,.150),smoothstep(.58,.8,ns(vec2(w*.9+60.,p.x*.05))*.6+fb(p*.7)*.4)*.6); c*=.72+.56*fb(p*1.15);
float gr=ns(p*11.), sp=ns(p*27.); c*=1.+(sp-.5)*.42*near_; c=mix(c,vec3(.40,.375,.33),smoothstep(.80,.95,gr)*.30*near_); c*=1.-.30*smoothstep(.70,.92,ns(p*8.3+17.))*near_; c*=vec3(.88,.86,.85);
float close_=1.-smoothstep(5.,26.,dist); vec2 pr=p; if(close_>0.) pr.x+=((ns(vec2(p.x*4.7,p.y*1.7))-.5)*.42+(ns(p*15.)-.5)*.10)*close_; // 走近了，水痕的边是一粒一粒渗开的，不是一条糊的带子
float run=ns(vec2(pr.x*1.1,p.y*.05))*.6+ns(vec2(pr.x*3.9,p.y*.09+9.))*.4; c*=mix(1.,.50,smoothstep(.56,.74,run)); c=mix(c,vec3(.36,.33,.28),smoothstep(.66,.84,ns(vec2(pr.x*2.3+50.,p.y*.07)))*.28);
if(close_>0.){ float pit=ns(p*31.), grit=ns(p*73.), seam=1.-smoothstep(.006,.03,abs(ns(vec2(p.x*.95+ns(p*1.7)*.5+ns(p*7.)*.14,p.y*.27+7.))-.5)), bedd=1.-smoothstep(.01,.05,abs(ns(vec2(p.x*.21,w*1.35+3.))-.46)); // 气孔、砂粒、细的节理和层缝
 c*=1.+close_*((pit-.5)*.42+(grit-.5)*.36); c*=1.-.24*close_*smoothstep(.5,.78,ns(vec2(pr.x*12.,p.y*.31+3.)))*(.35+.65*smoothstep(.48,.66,run)); c=mix(c,vec3(.42,.385,.32),.34*close_*smoothstep(.62,.82,ns(vec2(pr.x*7.+20.,p.y*.8)))*smoothstep(.45,.7,fb(p*1.3+9.))); c*=1.-close_*(.32*seam+.2*bedd); c*=1.+close_*(pit-ns(p*31.+vec2(.42,.5)))*.42; }
float g=age.r*1.15+.5*(fb(p*.75)-.5)+.25*smoothstep(.5,.85,age.r), moss=smoothstep(.42,.75,g); vec3 green=mix(vec3(.105,.145,.050),vec3(.205,.225,.085),fb(p*1.9+3.))*(.7+.6*ns(p*6.)); c=mix(c,green,moss*.92); c=mix(c,vec3(.085,.115,.055),.42*smoothstep(.55,.75,fb(pr*vec2(.8,.35)+30.))*(1.-moss));
c=mix(c,c*vec3(.86,.80,.72)+vec3(.035,.026,.016),smoothstep(.2,.9,age.g)); c*=1.-.5*smoothstep(.55,1.,age.g)*smoothstep(.35,.7,ns(vec2(p.x*.9,p.y*.4))); c*=mix(1.,.55,age.b*.8);
rockBeds(p,bed,(1.-moss)*(1.-.86*age.g)*(1.-.7*age.b),true);
diffuseColor.rgb=c; dint_=moss;`,
    bump: `{ vec2 q=vec2(uv0.x,wpos.y); float e=.07, a=relief(q), k=mix(.4,1.,smoothstep(0.,.32,dot(normal,(viewMatrix*vec4(${sunVec},0.)).xyz)))*(1.-.6*dint_)*(1.-.5*smoothstep(30.,120.,distance(cameraPosition,wpos))); vec2 g=vec2(relief(q+vec2(e,0.))-a,relief(q+vec2(0.,e))-a)/e*.24; vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz, side=normalize(cross(normal,up)+vec3(1e-4)); normal=normalize(normal-side*g.x*k-up*g.y*k); ${BED_NORMAL} }`,
    after: BED_LIGHT + 'reflectedLight.indirectDiffuse*=1.-.15*smoothstep(.70,.90,ns(vec2(uv0.x,wpos.y)*1.9+31.));' });

  // 窟里的面：灰泥上的壁画（新画不久、上面一层灯烟）、凿平的石头、浮雕。uv.x：≥0 大图，-1 灰泥，-2 黑，-3 石地，-4 凿面，≤-100 可以接着铺的图（减去整百是沿墙几米）
  const rects = TILES.map((k) => SPOTS[k]), n = rects.length, V4 = (l) => `vec4[${n}](${l.map((r) => `vec4(${r.map(f2).join()})`).join()})`;
  const mural = shade(solid({ roughness: .94 }), 'm', { peek: '', inside: true, head: `uniform sampler2D walls; uniform float done;
vec3 atlas(vec2 u,out float carved){ vec2 S=vec2(${f2(ATLAS.w)},${f2(ATLAS.h)}); if(u.x>=0.){ carved=step(${f2(RELIEF)},u.y*S.y); return texture2D(walls,u).rgb; }
 int k=clamp(int(floor(-u.x/100.))-1,0,${n - 1}); vec4 r[${n}]=${V4(rects.map(([a, b, w, h]) => [a + 1, b + 1, w - 2, h - 2]))}; vec2 m[${n}]=vec2[${n}](${rects.map((q) => `vec2(${f2(q[4])},${f2(q[5])})`).join()}); vec4 a=r[k]; vec2 b=vec2(-u.x-100.*float(k+1)-1.,u.y)/m[k], s=a.zw/S; carved=step(${f2(RELIEF)},a.y); return textureGrad(walls,(a.xy+fract(b)*a.zw)/S,dFdx(b)*s,dFdy(b)*s).rgb; }\n`, body: `
vec3 gn=abs(normalize(cross(dFdx(wpos),dFdy(wpos)))); vec2 q=gn.y>.72?wpos.xz:vec2(wpos.x+wpos.z,wpos.y); float n1=fb(q*.9+11.), n2=fb(q*4.1+5.), n3=ns(q*21.), up=wpos.y-${f2(TERRACE)}, foot=smoothstep(.5,0.,up), near_=1.-smoothstep(4.,16.,distance(cameraPosition,wpos)); vec3 c;
float chisel=ns(vec2(q.x*9.+q.y*7.,q.y*19.-q.x*12.)); vec3 stone=mix(vec3(.225,.200,.170),vec3(.315,.280,.235),n1)*(.80+.26*n2+.18*n3), lime=vec3(.50,.415,.300)*(.80+.34*n2); dint_=chisel*.012*near_;
if(uv0.x<-1.5&&uv0.x>-2.5) c=vec3(.012);
else if(uv0.x<-2.5&&uv0.x>-3.5){ c=stone*(.86+.2*n1); c=mix(c,vec3(.40,.35,.28),.28*smoothstep(.4,.7,fb(wpos.xz*.7))); c*=1.-.12*smoothstep(.60,.92,ns(wpos.xz*4.3)); dint_*=.5; }
else if(uv0.x<-3.5&&uv0.x>-99.){ c=stone*(.80+.3*chisel*near_)*(.72+.6*fb(vec2(q.x*.35,q.y*1.3))); c*=1.-.35*smoothstep(.55,.72,ns(vec2(q.x*1.7,q.y*.12)))*step(-60.05,wpos.x); }
else if(uv0.x<-.5&&uv0.x>-1.5) c=mix(lime,stone,smoothstep(.55,.70,n1*.55+n2*.45)*.8);
else { float carved; vec3 t=atlas(uv0,carved);
  if(carved>.5){ float h=dot(t,vec3(.3333)); h=mix(.25,h,done); c=stone*1.25*(.42+.95*h); dint_=0.; c=mix(c,vec3(.50,.39,.25)*(.5+.8*h),.38); }
  else { t=mix(t,vec3(dot(t,vec3(.32,.5,.18)))*vec3(1.12,1.,.80),.14+.16*n1); c=t*(.80+.26*n2+.14*n3); c=mix(c,lime*.95,.10+.16*smoothstep(.45,.75,n1*.5+n2*.5)); c=mix(lime*.8,c,done);
   float loss=n1*.55+n2*.45+.06*foot, bare=smoothstep(.640,.652,loss); c=mix(c,lime*1.1,.5*smoothstep(.62,.64,loss)); c=mix(c,stone*.95,bare); dint_-=bare*.004;
   float cv=ns(q*.83+40.)+.16*ns(q*5.3)+.07*ns(q*17.), cr=abs(cv-.6)/max(fwidth(cv),.0016); c*=1.-.35*(1.-smoothstep(.5,1.5,cr))*smoothstep(.58,.68,ns(q*.7+3.))*near_; }
  float roof=wpos.x<-60.?7.4:4.; c*=mix(vec3(1.),vec3(.50,.43,.35),.62*smoothstep(.30,.85,fb(vec2(q.x*.6,q.y*.3)+20.)*.62+.42*smoothstep(1.2,roof,up))); }
c=mix(c,vec3(.24,.19,.14),foot*.28); diffuseColor.rgb=c;`, bump: 'normal=dent(normal,dint_);', after: 'reflectedLight.indirectDiffuse*=vColor.r; reflectedLight.directDiffuse*=.35+.65*smoothstep(0.,.35,vColor.r);' });

  // 雕饰：石头上薄薄一层灰和颜色，磨出边来；外面的带水痕、苔
  const carved = { inside: true, body: `
vec2 q=vec2(wpos.x+wpos.z,wpos.y); float n1=fb(q*1.7+3.), n2=fb(vec2(q.x*5.,q.y*4.)+9.), n3=ns(uv0*31.), near_=1.-smoothstep(4.,16.,distance(cameraPosition,wpos)); vec3 up=normalize(cross(dFdx(wpos),dFdy(wpos))), c=diffuseColor.rgb; bool out_=wpos.x>-60.05&&wpos.z>-30.2;
vec3 stone=vec3(.27,.245,.21)*(.75+.5*n1); c=mix(c,stone,(out_?.55:.22)+.45*smoothstep(.55,.72,n1*.5+n2*.5)); c*=.74+.34*n2+.2*n3; if(out_){ c*=1.-.5*smoothstep(.55,.72,ns(vec2(q.x*1.6,q.y*.1))*.6+ns(vec2(q.x*4.3,q.y*.16+9.))*.4); c=mix(c,vec3(.13,.16,.07),.55*smoothstep(.4,.95,up.y)*smoothstep(.4,.62,n1)); }
diffuseColor.rgb=c; dint_=ns(vec2(uv0.x*11.+uv0.y*8.,uv0.y*17.-uv0.x*9.))*.010*near_;`, bump: 'normal=dent(normal,dint_);' }, carve = shade(solid({ roughness: .9 }), 'c', { ...carved, peek: '' }), carveCut = shade(solid({ roughness: .9 }), 'cx', { ...carved, ...FADED });
  const stone = shade(solid({ roughness: .88 }), 's', { peek: '', body: `float n1=fb(wpos.xz*.9+wpos.y*.6), sp=ns((wpos.xz+wpos.y*.7)*23.); vec3 up=normalize(cross(dFdx(wpos),dFdy(wpos))); diffuseColor.rgb*=.72+.5*n1+.3*(sp-.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.135,.045)*(.7+.6*sp),smoothstep(.45,.9,up.y)*smoothstep(.44,.66,fb(wpos.xz*1.4+4.))*.7); diffuseColor.rgb*=mix(.42,1.,smoothstep(${f2(WATER + .05)},${f2(WATER + .4)},wpos.y));` });
  const wood = { body: 'float fu=ns(vec2(uv0.x*34.,wpos.y*1.3))*.65+ns(vec2(uv0.x*71.,wpos.y*2.9))*.35; diffuseColor.rgb*=(.22+.85*smoothstep(.2,.8,fu))*(.6+.5*fb(wpos.xz*2.+wpos.y)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.15,.07),.5*smoothstep(.5,.7,fb(vec2(uv0.x*3.,uv0.y)+8.)));' }, bark = shade(solid({ roughness: 1 }), 'k', { ...wood, peek: '' }), barkCut = shade(solid({ roughness: 1 }), 'kx', { ...wood, ...FADED });
  const leafy = (key, sway, peek) => shade(new T.MeshStandardMaterial({ map: leafMap, vertexColors: true, alphaTest: .42, side: T.DoubleSide, roughness: .72 }), key, { peek, vert: `vec3 at_=(instanceMatrix*vec4(transformed,1.)).xyz; float sway=${sway}; transformed.x+=sin(clock*1.2+at_.x*.7+at_.z*.5+at_.y*.4)*sway; transformed.z+=cos(clock*.95+at_.z*.8+at_.y*.3)*sway;`, body: 'diffuseColor.a*=1.+.45*max(0.,log2(max(1.,length(fwidth(vMapUv)*vec2(4.,1.))*256.)));', bump: 'normal=normalize(vNormal);', glow: `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.05,1.,.4)*(.01+.42*pow(max(0.,dot(normalize(wpos-cameraPosition),${sunVec})),2.5));` });
  const leaf = leafy('f', 'max(0.,position.y-1.5)*.009', PEEK), wild = leafy('h', 'max(0.,position.y)*.05', ''); // wild：矮草、藤、远树，不会挡镜头，不为镜头挖洞
  // 地：草、湿泥、落叶，河滩的卵石和潮边，踩出来的路。颜色：r 路、g 河滩、b 暗
  const soil = shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), 'o', { peek: '', head: 'float clod(vec2 p){ return ns(p*3.)*.6+ns(p*8.)*.3+ns(p*21.)*.1; }\n', body: `
vec3 mk=vColor.rgb, fine=vec3(1.); float near_=1.-smoothstep(8.,42.,distance(cameraPosition,wpos));
#ifdef USE_MAP
 fine=texture2D(map,vMapUv).rgb*texture2D(map,vMapUv*.27+.31).rgb; float lum=dot(fine,vec3(.33)); fine=mix(vec3(1.),mix(vec3(lum),fine,.3)*6.2,.34);
#endif
float m=fb(wpos.xz*.55), g1=ns(wpos.xz*7.)*.5+ns(wpos.xz*19.)*.5; vec3 grass=mix(vec3(.115,.150,.045),vec3(.215,.235,.080),fb(wpos.xz*.17+3.))*(.72+.6*g1)*(.80+.40*ns(wpos.xz*1.7+5.)), mud=mix(vec3(.205,.150,.095),vec3(.30,.225,.145),m)*(.85+.3*g1), c=mix(grass,mud,smoothstep(.55,.68,fb(wpos.xz*.33+20.)*.7+m*.3)*.75);
c*=1.+(ns(wpos.xz*vec2(47.,61.))-.5)*.5*near_; float way_=mk.r+(ns(wpos.xz*2.3+9.)-.5)*.42*(1.-abs(mk.r*2.-1.))+(g1-.5)*.35; c=mix(c,mix(vec3(.235,.215,.105),vec3(.29,.245,.13),g1),smoothstep(.04,.30,way_)*.6*(1.-smoothstep(.45,.8,way_))); c=mix(c,mix(vec3(.30,.225,.145),vec3(.39,.30,.20),m)*(.85+.3*g1),smoothstep(.25,.72,way_)*.92); float bed=smoothstep(.2,.8,mk.g); c=mix(c,mix(vec3(.17,.155,.13),vec3(.36,.33,.28),smoothstep(.3,.75,ns(wpos.xz*5.5)*.6+ns(wpos.xz*13.)*.4)),bed*.88); c*=mix(vec3(1.),vec3(.48,.46,.44),smoothstep(${f2(WATER + .4)},${f2(WATER + .04)},wpos.y));
diffuseColor.rgb=c*fine*mk.b;`, bump: '{ float a=clod(wpos.xz), k=1.1*(1.-smoothstep(6.,34.,distance(cameraPosition,wpos))); vec2 g=vec2(clod(wpos.xz+vec2(.04,0.))-a,clod(wpos.xz+vec2(0.,.04))-a); normal=normalize(normal-(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz*k); }' });
  photo(soil, 'ground', .85, .5);
  // 平台：凿平的玄武岩，不是土。颜色：r 离崖脚几米（(d+1)/10）、g 离外沿几米（/10）。一层层颜色不一样的熔岩、细裂缝；沿崖脚一道排水的浅沟和渗出来的水渍；人走的一条磨得浅、滑；外沿积了土，长一点苔（沟和走道的位置是设计）
  const ledge = shade(solid({ roughness: .93 }), 'l', { peek: '', head: 'float rough_=.93;\n', body: `
vec2 p=wpos.xz; float d=vColor.r*10.-1., e=vColor.g*10., dist=distance(cameraPosition,wpos), near_=1.-smoothstep(9.,46.,dist), close_=1.-smoothstep(3.,16.,dist), along=p.x-p.y;
float m=fb(p*.55), g1=ns(p*7.)*.5+ns(p*19.)*.5, big=fb(p*.17+40.), flow=ns(vec2(p.x*.23+p.y*.11,p.y*.37-p.x*.06)+70.);
vec3 c=mix(vec3(.128,.120,.110),vec3(.252,.226,.188),smoothstep(.28,.72,big*.55+m*.45)); c=mix(c,vec3(.262,.190,.138),smoothstep(.52,.74,flow+(m-.5)*.25)*.6); c=mix(c,vec3(.098,.097,.096),smoothstep(.56,.70,fb(p*.31+11.))*.62);
c*=.78+.44*g1; c=mix(c,vec3(.40,.375,.33),smoothstep(.78,.92,ns(p*12.))*.38*near_); if(close_>0.) c*=1.+((ns(p*33.)-.5)*.40+(ns(p*77.)-.5)*.34)*close_;
float worn=1.-smoothstep(.45,1.45,abs(d-3.05+(ns(p*.21+5.)-.5)*1.3)); worn=max(worn,(1.-smoothstep(.5,1.3,min(min(abs(p.x-(${f2(C17.x)})),abs(p.x-(${f2(C16.x)}))),abs(p.y-(${f2(C19.z)}))+step(-46.,p.x)*99.)+(m-.5)*.8))*(1.-smoothstep(2.4,3.6,d))); worn*=.45+.55*smoothstep(.3,.6,m+.25*g1);
vec2 pc=p*.46+60.+vec2(ns(p*1.9),ns(p*1.9+30.))*.16; float cr=abs(ns(pc)-.5), crack=(1.-smoothstep(.003,.014,cr))*near_*(1.-.7*worn)*smoothstep(.36,.60,ns(p*.9+14.)); c*=1.-.42*crack;
c=mix(c,mix(vec3(.300,.255,.195),vec3(.385,.330,.250),m)*(.90+.2*g1),worn*.74);
float dust=1.-smoothstep(.15,1.5,e+(m-.5)*1.5+(g1-.5)*.5); c=mix(c,vec3(.225,.172,.112)*(.75+.5*g1),dust*.85); c=mix(c,vec3(.120,.150,.052)*(.7+.6*g1),smoothstep(.45,.75,fb(p*1.3+3.)+.25*dust)*dust*.8);
float gd=abs(d-.86-(ns(p*.6+9.)-.5)*.24), groove=1.-smoothstep(.050,.105,gd), lip=(1.-smoothstep(.10,.19,gd))*(1.-groove);
float seep=smoothstep(.50,.66,ns(vec2(along*.31+2.,.5))*.7+ns(vec2(along*1.1,7.))*.3), reach=mix(.35,2.9,seep)+(m-.5)*1.5+(g1-.5)*.35, wet=smoothstep(0.,.30,reach-d), tide=wet*(1.-smoothstep(.0,.16,abs(reach-d-.14)));
c=mix(c,c*vec3(.50,.50,.52),wet*.85); c=mix(c,vec3(.40,.37,.31),tide*.22*near_); c=mix(c,vec3(.105,.135,.055)*(.7+.6*g1),smoothstep(.50,.72,ns(p*1.9+21.))*wet*.34); c*=1.-.66*groove; c*=1.+.28*lip; wet=max(wet*.8,groove);
rough_=mix(mix(.93,.80,worn),.40,wet); diffuseColor.rgb=c*vColor.b; dint_=near_*(g1*.010*(1.-.6*worn)+m*.03-.012*crack)-.05*groove*near_+(close_>0.?ns(p*33.)*.005*close_:0.);`, bump: 'normal=dent(normal,dint_); roughnessFactor=rough_;' });
  return { U, own, rock, mural, carve, carveCut, stone, bark, barkCut, leaf, wild, soil, ledge, dispose() { for (const m of all) { m.userData.gone = true; m.dispose(); } for (const t of own) t.dispose(); } };
}
