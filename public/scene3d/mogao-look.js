// 静山寺 · 莫高窟的光和材质。摆放见 mogao-scene.js，依据见 docs/sutra/places/mogao.md。
// 光：清晨，太阳刚从三危山上来，低低地照着朝东的崖面；一道光从窟门射进窟里。窟里的亮度在着色器里算：门口的天光、地上那片日光的反光、一盏小灯。
import { CLIFF_BEDS, BED_NORMAL, BED_LIGHT } from './cliff-beds.js';
import * as T from '../vendor/three.module.min.js';
import { photoPath } from './photo-textures.js';
import { PEEK } from './near-far.js';
import { TABLE } from './samye-kit.js';
import { C285, C45, WATER } from '../shared/mogao.js';
import { SPOTS, ATLAS } from './mogao-paint.js';
import { LAMPS } from './mogao-caves.js';
import { reseed, rnd, span } from './foguang-kit.js';

export const SUN = new T.Vector3(Math.cos(.122) * Math.cos(.262), Math.sin(.262), Math.sin(.122) * Math.cos(.262)).normalize(), AIR = 0xd8c09a;
const f2 = (v) => v.toFixed(3), sunVec = `vec3(${SUN.toArray().map(f2).join()})`, sunGlsl = `#define SUN ${sunVec}\n`;
const NOISE = 'uniform sampler2D specks; float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(specks,(i+f+.5)/256.,0.).r;} float fb(vec2 p){return ns(p)*.55+ns(p*2.1+7.)*.3+ns(p*4.3+3.)*.15;}\n';

// ---------- 窟里的光 ----------
// E：落在这一点上的光（和太阳同一个单位）。前室：崖面敞口的天光；主室：从甬道口进来的天光 + 地上那片日光反上来的暖光 + 一盏小灯 + 四壁来回反的一点点
const box = (c) => [c.z, c.y, c.hall, c.way, c.back, c.half, c.top, c.pass.half, c.pass.h, c.fore.h].map(f2).join();
const CAVE = `
uniform vec4 lamps[2];
bool cave(vec3 w,vec3 n,float cz,float cy,float hall,float way,float back,float hz,float top,float ph,float pt,float fh,out vec3 E){
  E=vec3(0.); vec3 q=w-vec3(0.,cy,cz); if(w.x>-50.06||w.x<back-1.4||abs(q.z)>hz+1.15||q.y<-.12||q.y>top+.25) return false;
  vec3 sky=vec3(1.,.93,.82);
  if(w.x>hall-.02){ vec3 d=vec3(-49.6-w.x,1.7-q.y,-q.z); float r=dot(d,d); E=sky*(.34+1.7*max(0.,dot(n,d)/sqrt(r)+.25)*9./(r*2.2+9.)); E*=1.-.3*smoothstep(1.6,fh,q.y); return true; }
  if(w.x>way-.02&&abs(q.z)<ph+.05){ float t=(hall-w.x)/(hall-way); E=sky*mix(.72,.42,t)*(.65+.35*max(0.,n.y)); return true; }
  vec3 d=vec3(way+.3-w.x,pt*.5-q.y,-q.z); float r=dot(d,d), a=ph*pt*2.; vec3 l=d/sqrt(r); E=sky*3.1*a*max(0.,dot(n,l)*.85+.15)*max(0.,l.x)/(3.14*r+a);
  vec3 p=vec3(way-2.1-w.x,.05-q.y,-.55-q.z); r=dot(p,p); l=p/sqrt(r); E+=vec3(1.,.70,.40)*2.6*3.*max(0.,dot(n,l)*.8+.2)*max(0.,-l.y)/(3.14*r+3.);
  E+=vec3(.19,.155,.115);
  vec3 b=max(vec3(min(w.x-back,way-w.x),min(q.y,top+.4-q.y),hz-abs(q.z)),0.), k=1.-.42*exp(-b*3.4)*(1.-abs(n)); E*=k.x*k.y*k.z;
  E*=mix(1.,.6,smoothstep(0.,.9,max(max(back-w.x,abs(q.z)-hz),0.)));
  return true;
}
vec3 lampAt(vec3 w,vec3 n){ vec3 e=vec3(0.); for(int i=0;i<2;i++){ vec3 d=lamps[i].xyz-w; float r=dot(d,d); if(r>40.) continue; e+=vec3(1.,.55,.21)*max(0.,.25+.75*dot(n,d)/sqrt(r))*(.9+.1*sin(clock*7.+float(i)*2.4)*sin(clock*3.1))/(.5+r)*.95; } return e; }
`;
const porch = (c) => `(abs(wpos.z-(${f2(c.z)}))<3.75&&wpos.y>${f2(c.y - .1)}&&wpos.y<${f2(c.y + 4.6)})`;
const INDOOR = `{ vec3 wn=inverseTransformDirection(normal,viewMatrix), E; bool in_=cave(wpos,wn,${box(C285)},E); if(!in_) in_=cave(wpos,wn,${box(C45)},E);
 if(in_){ E+=lampAt(wpos,wn); reflectedLight.indirectDiffuse=E*diffuseColor.rgb*.3183; reflectedLight.indirectSpecular=vec3(0.); reflectedLight.directSpecular*=.4; }
 else if(${porch(C285)}||${porch(C45)}) reflectedLight.indirectDiffuse*=1.-.5*smoothstep(-46.6,-49.6,wpos.x); }\n`;

// ---------- 贴图 ----------
const wrapped = (t) => Object.assign(t, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
function leaves(n) { // 两格：白杨的一簇簇圆三角叶
  const px = new Uint8Array(n * n * 4), h = n / 2; reseed(21); for (let i = 0; i < n * n; i++) px.set([128, 118, 52, 0], i * 4);
  const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < n && y < n) px.set([...c.map((v) => Math.max(0, Math.min(255, v))), 255], (y * n + x) * 4); };
  for (const o of [0, h]) {
    const put = (x, y, c) => { if (x > o + 1 && x < o + h - 2) set(x, y, c); };
    for (let k = 0; k < 7; k++) { const a = -1 + k * .33, l = n * span(.5, .86); for (let t = 0; t < 1; t += .006) { const x = o + h / 2 + Math.sin(a) * l * t * .48, y = 3 + Math.cos(a * .7) * l * t; put(x, y, [118, 98, 66]); put(x + 1, y, [98, 80, 54]); } }
    for (let k = 0; k < 118; k++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()), cx = o + h / 2 + Math.cos(a) * r * h * .4, cy = n * .52 + Math.sin(a) * r * n * .41, s = n * span(.034, .052), th = rnd() * 6.283, tone = span(.72, 1.25), col = rnd() < .42 ? [176, 148, 66] : rnd() < .5 ? [142, 142, 60] : [112, 124, 58];
      for (let v = -1; v <= 1; v += .8 / s) for (let u = -1; u <= 1; u += .8 / s) { if (Math.abs(u) > (1 - v) * .62 * Math.sqrt(Math.max(0, 1 - Math.max(0, -v - .45) * 1.7))) continue; const e = Math.abs(u) < .1 ? 1.16 : u > 0 ? .9 : 1.04; put(cx + (Math.cos(th) * u - Math.sin(th) * v) * s, cy + (Math.sin(th) * u + Math.cos(th) * v) * s, col.map((q) => q * tone * e)); }
    }
  }
  return Object.assign(new T.DataTexture(px, n, n), { colorSpace: T.SRGBColorSpace, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 2, needsUpdate: true });
}
export const wallTexture = ({ px, w, h }, low) => Object.assign(new T.DataTexture(px, w, h), { colorSpace: T.SRGBColorSpace, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: low ? 2 : 8, needsUpdate: true });

// ---------- 材质 ----------
export function materials(low) {
  const all = [], own = [], specks = new T.DataTexture(Uint8Array.from(TABLE, (v) => v * 255), 256, 256, T.RedFormat); Object.assign(specks, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, magFilter: T.LinearFilter, minFilter: T.LinearFilter, needsUpdate: true });
  const blank = new T.DataTexture(new Uint8Array([226, 214, 188, 255]), 1, 1), leafMap = leaves(low ? 128 : 256); blank.needsUpdate = true; own.push(specks, blank, leafMap);
  const U = { clock: { value: 0 }, day: { value: 1 }, peek: { value: new T.Vector4() }, specks: { value: specks }, walls: { value: blank }, done: { value: 0 }, lamps: { value: LAMPS.map((p) => new T.Vector4(p.x, p.y + .12, p.z, 1)) } };
  const photo = (m, kind, sx, k) => { if (typeof document === 'undefined') return; const load = new T.TextureLoader(); for (const [slot, ch] of low ? [['map', 'color']] : [['map', 'color'], ['normalMap', 'normal']]) load.loadAsync(photoPath(kind, ch)).then((t) => { if (m.userData.gone) return t.dispose(); wrapped(t); t.repeat.set(sx, sx); t.anisotropy = low ? 2 : 4; if (slot === 'map') t.colorSpace = T.SRGBColorSpace; else m.normalScale.setScalar(k); own.push(t); m[slot] = t; m.needsUpdate = true; }, () => {}); };
  const shade = (m, key, { peek = PEEK, body = '', vert = '', inside = false, head = '', bump = '', after = '', glow = '' } = {}) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 wpos; varying vec2 uv0; uniform float clock; uniform vec4 peek;\n' + s.vertexShader.replace('#include <project_vertex>', `${vert}\n#include <project_vertex>\nvec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nwpos=(modelMatrix*wp).xyz; uv0=uv;`);
      s.fragmentShader = 'varying vec3 wpos; varying vec2 uv0; uniform vec4 peek; uniform float clock;\n' + NOISE + head + s.fragmentShader.replace('#include <common>', `#include <common>\n${inside ? CAVE : ''}`).replace('#include <map_fragment>', `${peek}\n#include <map_fragment>`).replace('#include <color_fragment>', `#include <color_fragment>\n${body}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bump}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glow}`).replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${inside ? INDOOR : ''}${after}`);
    }; m.customProgramCacheKey = () => 'mogao' + key; all.push(m); return m;
  };
  const solid = (o) => new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0, shadowSide: T.DoubleSide, ...o });

  // 砂砾岩：一层砂、一层砾石；大大小小的坑；雨水道子；窟口边残着灰泥，上沿熏黑；缓的地方积着沙。颜色：r 沙、g 离窟口多近
  const rock = shade(solid({ roughness: 1 }), 'r', { peek: '', head: CLIFF_BEDS + `
float relief(vec2 p){ float w=p.y+(fb(vec2(p.x*.035,5.))-.5)*5.; return ns(vec2(w*2.6,p.x*.09))*.55+ns(p*vec2(1.3,2.1))*.4+ns(p*5.1)*.26+ns(p*13.)*.13-smoothstep(.72,.86,ns(p*1.9+31.))*.55; }\n`, body: `
vec3 age=vColor.rgb; vec2 p=vec2(wpos.z+wpos.x*.6,wpos.y); float near_=1.-smoothstep(14.,60.,distance(cameraPosition,wpos)), w=p.y+(fb(vec2(p.x*.035,5.))-.5)*5., bed=ns(vec2(w*.9,p.x*.018)), lam=ns(vec2(w*4.6,p.x*.05));
vec3 c=mix(vec3(.50,.355,.215),vec3(.63,.475,.305),smoothstep(.25,.75,bed*.6+lam*.4)); c=mix(c,vec3(.40,.285,.185),smoothstep(.62,.8,ns(vec2(w*2.1+60.,p.x*.03)))*.6); c*=.74+.5*fb(p*.42);
float gr=ns(p*8.5), grit=ns(p*23.); c*=1.+(gr-.5)*.34*near_; c=mix(c,vec3(.66,.58,.46),smoothstep(.80,.88,gr)*.55*near_); c=mix(c,c*.55,smoothstep(.80,.88,ns(p*6.1+17.))*.5*near_); c*=1.+(grit-.5)*.3*near_;
float pit=smoothstep(.72,.86,ns(p*1.9+31.))+.7*smoothstep(.74,.86,ns(p*4.7+3.)); c*=1.-.45*min(1.,pit); c*=mix(1.,.74,smoothstep(.55,.8,ns(vec2(p.x*1.25,p.y*.07))*.6+ns(vec2(p.x*3.7,p.y*.11+9.))*.4));
float lime=smoothstep(.66,.74,age.g*.62+fb(p*1.35+4.)*.55); c=mix(c,vec3(.66,.565,.43)*(.8+.35*fb(p*2.2)),lime*.8); c*=1.-.4*smoothstep(.45,.95,age.g*.6+ns(vec2(p.x*.9,p.y*.4))*.55)*smoothstep(.2,.8,age.g);
float sand=smoothstep(.25,.75,age.r+.3*(fb(p*.9)-.5)); c=mix(c,vec3(.70,.52,.315)*(.9+.2*fb(wpos.xz*.12))*(1.+(grit-.5)*.12*near_),sand); rockBeds(p,bed,(1.-sand)*(1.-.9*age.g),false);
diffuseColor.rgb=c;`,
    bump: `{ vec2 q=vec2(wpos.z+wpos.x*.6,wpos.y); float e=.07, a=relief(q), sand=smoothstep(.25,.75,vColor.r), k=1.05*(1.-.88*sand)*(1.-.55*smoothstep(30.,110.,distance(cameraPosition,wpos))); vec2 g=vec2(relief(q+vec2(e,0.))-a,relief(q+vec2(0.,e))-a)/e*.26; float rip=cos(wpos.y*9.+wpos.x*7.+fb(wpos.xz*.5)*5.)*.1*sand; normal=normalize(normal-(viewMatrix*vec4(0.,g.y*k+rip,g.x*k,0.)).xyz); ${BED_NORMAL} }`,
    after: BED_LIGHT + 'reflectedLight.indirectDiffuse*=1.-.22*smoothstep(.72,.86,ns(vec2(wpos.z+wpos.x*.6,wpos.y)*1.9+31.));' });

  // 窟里的壁面：画褪了、剥了、熏了；没有画的地方是旧灰泥；地上是花砖或踩实的土。uv.x：≥0 大图，-1 灰泥，-2 岩洞，-3 花砖，-4 土地
  const s = SPOTS.brick, brick = [s[0] + 2, s[1] + 2, s[2] - 4, s[3] - 4].map((v, i) => f2(v / (i % 2 ? ATLAS.h : ATLAS.w) + 0)).join();
  const mural = shade(solid({ roughness: .96 }), 'm', { peek: '', inside: true, head: 'uniform sampler2D walls; uniform float done;\n', body: `
vec3 gn=abs(normalize(cross(dFdx(wpos),dFdy(wpos)))); vec2 q=gn.y>.72?wpos.xz:vec2(wpos.x+wpos.z,wpos.y+(gn.y>.3?wpos.x*.5:0.)); float n1=fb(q*.95+wpos.y*.07+11.), n2=fb(q*4.1+5.), n3=ns(q*21.), up=wpos.y>7.9?wpos.y-8.:wpos.y-.5, foot=smoothstep(.6,0.,up); vec3 c;
if(uv0.x<-3.5){ vec2 b=wpos.xz/.36; b.x+=.5*mod(floor(b.y),2.); vec2 e=min(fract(b),1.-fract(b)); c=mix(vec3(.36,.27,.18),vec3(.47,.37,.255),fb(wpos.xz*1.4))*(.84+.28*n3)*(.88+.22*h21(floor(b))); c*=1.-.3*(1.-smoothstep(.015,.05,min(e.x,e.y)))*smoothstep(.35,.6,n1); }
else if(uv0.x<-2.5){ vec2 b=wpos.xz/.34; vec4 r=vec4(${brick}); vec3 t=textureGrad(walls,r.xy+fract(b)*r.zw,dFdx(b)*r.zw,dFdy(b)*r.zw).rgb; t=mix(vec3(.38,.31,.225),t,done); c=mix(t,vec3(.36,.285,.20),smoothstep(.35,.62,fb(wpos.xz*.8+3.))*.7)*(.72+.45*h21(floor(b)+3.))*(.84+.3*n3); c=mix(c,vec3(.52,.40,.26),smoothstep(.56,.72,n1)*.5); }
else if(uv0.x<-1.5) c=vec3(.42,.31,.20)*(.7+.5*n2);
else {
  vec3 lime=vec3(.60,.505,.365)*(.80+.34*n2), clay=mix(vec3(.335,.235,.145),vec3(.44,.325,.21),n2)*(.72+.3*ns(q*31.)+.22*ns(q*67.+4.))*(1.+.28*smoothstep(.8,.9,ns(vec2(q.x*24.+q.y*17.,q.y*70.-q.x*52.)))); c=lime; float paint=0.;
  if(uv0.x>=0.){ vec3 t=texture2D(walls,uv0).rgb; t=mix(t,vec3(dot(t,vec3(.3,.5,.2)))*vec3(1.08,1.,.84),.22+.2*n1); c=mix(t*(.84+.26*n2),lime,clamp(.14+.55*smoothstep(.42,.74,n1*.6+n2*.4),0.,.7))*(.93+.14*n3); c=mix(lime,c,done); paint=1.; }
  float loss=n1*.58+n2*.42+.10*foot-.05*paint, bare=smoothstep(.588,.602,loss); c=mix(c,vec3(.68,.60,.46),.5*smoothstep(.565,.588,loss)); c=mix(c,clay*(.7+.3*smoothstep(.602,.625,loss)),bare);
  float cv=ns(q*.83+40.)+.16*ns(q*5.3)+.07*ns(q*17.), cr=abs(cv-.6)/max(fwidth(cv),.0016); c*=1.-.42*(1.-smoothstep(.5,1.5,cr))*smoothstep(.58,.68,ns(q*.7+3.))*(1.-smoothstep(4.,11.,distance(cameraPosition,wpos)));
  if(wpos.x<-50.05) c*=mix(vec3(1.),vec3(.40,.35,.30),.7*smoothstep(.35,.85,fb(vec2(q.x*.75,q.y*.3)+20.)*.72+.15*max(0.,up-1.4))); c=mix(c,vec3(.40,.30,.20),foot*.3);
}
diffuseColor.rgb=c;`, bump: 'normal=normalize(normal+(viewMatrix*vec4(vec3(ns(wpos.zy*6.+wpos.x*6.),ns(wpos.xz*6.+wpos.y*3.),ns(wpos.xy*6.+wpos.z*6.))-.5,0.)).xyz*.16);', after: 'reflectedLight.indirectDiffuse*=vColor.r; reflectedLight.directDiffuse*=.35+.65*smoothstep(0.,.35,vColor.r);' });

  const worn = 'float n1=fb(wpos.xz*.7+wpos.y*.5), n2=fb(vec2((wpos.x+wpos.z)*2.2,wpos.y*2.)); diffuseColor.rgb*=.78+.42*n1; vec3 up=normalize(cross(dFdx(wpos),dFdy(wpos)));';
  // 旧木：红漆褪了露出灰木，朝上的面落着沙；没漆的晒成灰褐
  const wood = shade(solid({ roughness: .86 }), 'w', { inside: true, body: `${worn} float red=smoothstep(.06,.2,diffuseColor.r-diffuseColor.b*1.7), grain=ns(vec2(uv0.x*38.,uv0.y*2.2))*.6+ns(vec2(uv0.x*90.,uv0.y*5.))*.4; diffuseColor.rgb*=.72+.52*grain; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.27,.19)*(.7+.6*grain),red*smoothstep(.46,.72,n2*.6+n1*.4)*.8); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.43,.28),smoothstep(.6,.95,abs(up.y))*smoothstep(.42,.7,fb(wpos.xz*1.3))*.6);` });
  const stone = shade(solid({ roughness: .96 }), 's', { body: `${worn} diffuseColor.rgb*=.84+.3*ns(wpos.xz*17.+wpos.y*13.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.46,.29),smoothstep(.55,.95,abs(up.y))*smoothstep(.34,.66,fb(wpos.xz*1.1+4.))*.62*step(-.5,wpos.y)); if(wpos.y<-.84&&wpos.x>-20.) diffuseColor.rgb*=.55;` });
  const bark = shade(solid({ roughness: 1 }), 'k', { body: `${worn} diffuseColor.rgb*=.66+.6*ns(vec2(uv0.x*14.,uv0.y*3.)); diffuseColor.rgb*=1.-.55*smoothstep(.76,.84,ns(vec2(uv0.x*5.,uv0.y*2.4)+9.));` });
  const leafy = (key, sway) => shade(new T.MeshStandardMaterial({ map: leafMap, vertexColors: true, alphaTest: .42, side: T.DoubleSide, roughness: .8 }), key, { vert: `vec3 at_=(instanceMatrix*vec4(transformed,1.)).xyz; float sway=${sway}; transformed.x+=sin(clock*1.3+at_.x*.7+at_.z*.5+at_.y*.4)*sway; transformed.z+=cos(clock*1.05+at_.z*.8+at_.y*.3)*sway;`, body: 'diffuseColor.a*=1.+.45*max(0.,log2(max(1.,length(fwidth(vMapUv))*256.)));', bump: 'normal=normalize(vNormal);', glow: `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.1,.95,.5)*(.03+.5*pow(max(0.,dot(normalize(wpos-cameraPosition),${sunVec})),2.5));` });
  const leaf = leafy('f', 'max(0.,position.y-2.)*.007'), shrub = leafy('h', 'position.y*.05');
  const tuft = shade(solid({ side: T.DoubleSide }), 'g', { peek: '', vert: 'if(peek.w>.5) transformed*=1.-smoothstep(28.,40.,distance(instanceMatrix[3].xz,peek.xz));' });
  // 地：沙、戈壁的细石、河滩的卵石和潮边、踩出来的路；沙上的细浪。颜色：r 路、g 河滩、b 暗
  const soil = shade(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 'o', { peek: '', head: 'float wavy_=0.;\n', body: `
vec3 mk=vColor.rgb, fine=vec3(1.); float near_=1.-smoothstep(8.,40.,distance(cameraPosition,wpos));
#ifdef USE_MAP
 fine=texture2D(map,vMapUv).rgb*texture2D(map,vMapUv*.27+.31).rgb; float lum=dot(fine,vec3(.33)); fine=mix(vec3(1.),mix(vec3(lum),fine,.3)*6.2,.42);
#endif
float m=fb(wpos.xz*.55), gob=smoothstep(.45,.62,fb(wpos.xz*.16+20.)+.1*(m-.5)); vec3 c=mix(vec3(.60,.445,.27),vec3(.70,.535,.335),fb(wpos.xz*.09+3.)); c=mix(c,vec3(.44,.345,.24)*(.8+.5*ns(wpos.xz*9.)),gob*.5);
c=mix(c,vec3(.52,.39,.25),mk.r*.6); float bed=smoothstep(.2,.8,mk.g); c=mix(c,mix(vec3(.36,.30,.23),vec3(.54,.46,.35),smoothstep(.3,.75,ns(wpos.xz*5.5)*.6+ns(wpos.xz*13.)*.4)),bed*.85); c*=mix(vec3(1.),vec3(.50,.47,.45),smoothstep(${f2(WATER + .34)},${f2(WATER + .02)},wpos.y));
float gr=ns(wpos.xz*31.)*.6+ns(wpos.xz*13.)*.4; c*=fine*(.84+.3*m)*(1.+(gr-.5)*.36*near_)*(1.-.34*near_*smoothstep(.77,.85,ns(wpos.xz*12.)*.7+.3*ns(wpos.xz*27.))); wavy_=(1.-bed)*(1.-mk.r*.8)*(1.-gob*.7); diffuseColor.rgb=c*mk.b*vec3(1.2,1.13,1.04);`,
    bump: '{ float s=distance(cameraPosition,wpos); vec2 w=wpos.xz+vec2(fb(wpos.xz*.3),fb(wpos.zx*.27))*3.; float r=cos(w.x*7.2+w.y*2.6)*wavy_*smoothstep(.35,.62,fb(wpos.xz*.11))*.24*(1.-smoothstep(12.,70.,s)); vec2 g=(vec2(ns(wpos.xz*9.),ns(wpos.zx*9.+4.))-.5)*.34*(1.-smoothstep(6.,34.,s)); normal=normalize(normal+(viewMatrix*vec4(r+g.x,0.,r*.35+g.y,0.)).xyz); }' });
  photo(soil, 'ground', .85, .5);
  return { U, own, rock, mural, wood, tile: stone, stone, bark, leaf, shrub, tuft, soil, dispose() { for (const m of all) { m.userData.gone = true; m.dispose(); } for (const t of own) t.dispose(); } };
}

// ---------- 天、河 ----------
const SKY = 'vec3 skyTone(vec3 d){ float h=clamp(d.y,0.,1.), s=max(0.,dot(d,SUN)), e=dot(normalize(d.xz),normalize(SUN.xz))*.5+.5; vec3 low=mix(vec3(.60,.52,.46),vec3(1.05,.74,.42),pow(e,2.5)), c=mix(low,vec3(.42,.55,.68),smoothstep(0.,.26,h)); c=mix(c,vec3(.12,.27,.52),smoothstep(.18,.9,h)); return c+vec3(1.,.72,.38)*(.30*pow(s,7.)+1.6*pow(s,260.)); }\n';
export function sky(U) { // 清晨：东边一片暖光，三危山一层层的剪影；头顶蓝，几丝高云
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { clock: U.clock, specks: U.specks, day: U.day }, vertexShader: 'varying vec3 dir; void main(){ dir=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: sunGlsl + 'varying vec3 dir; uniform float clock, day;\n' + NOISE + SKY + `void main(){ vec3 d=normalize(dir), c=skyTone(d); vec2 q=d.xz/(max(d.y,.02)+.16); float k=fb(q*vec2(.55,1.9)+vec2(clock*.002,3.))*.65+fb(q*vec2(1.4,5.)+9.)*.35, m=smoothstep(.50,.78,k)*smoothstep(.03,.16,d.y)*.62; c=mix(c,mix(vec3(.86,.78,.74),vec3(1.25,.92,.62),pow(max(0.,dot(d,SUN)),2.)),m);
float az=atan(d.z,d.x); if(d.y<.2) for(int i=0;i<4;i++){ float f=float(i), a=az*(3.2+f*1.3)+f*7.3, r=1.-abs(ns(vec2(a*1.2,f+2.))*2.-1.), s=1.-abs(ns(vec2(a*3.7,f+12.))*2.-1.), t=ns(vec2(a*13.,f+22.)), top=(.082-.017*f)*(.42+.62*r+.24*s+.09*t)*mix(.38,1.,smoothstep(1.9,.5,abs(az)))+.002, in_=smoothstep(.0016,-.0012,d.y-top); if(in_>0.){ float fold=ns(vec2(a*9.,d.y*46.))*.6+ns(vec2(a*21.,d.y*90.))*.4; vec3 g=mix(vec3(.36,.225,.215),vec3(.80,.56,.42),1.-(f+1.)/4.6)*(.80+.4*fold); g=mix(g,skyTone(normalize(vec3(d.x,.01,d.z))),.42*(1.-f*.22)+.25*smoothstep(top,0.,d.y)); c=mix(c,g,in_); } }
gl_FragColor=vec4(c*day,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const o = new T.Mesh(new T.SphereGeometry(1, 24, 16), m); o.name = 'sky'; o.frustumCulled = false; return o;
}
export function river(U, geometry) { // 宕泉河：浅，清，看得见底下的卵石；映着天和照亮的崖
  const m = new T.ShaderMaterial({ fog: true, transparent: true, uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { clock: { value: 0 } }]), vertexShader: 'varying vec3 wpos;\n#include <fog_pars_vertex>\nvoid main(){ vec4 w=modelMatrix*vec4(position,1.); wpos=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: sunGlsl + 'varying vec3 wpos; uniform float clock, day;\n#include <fog_pars_fragment>\n' + NOISE + SKY + `void main(){ vec2 p=wpos.xz*vec2(2.1,.75), e=vec2(.07,0.), f=vec2(0.,clock*.55); float a=fb(p+f), b=fb(p+e+f), c=fb(p+e.yx+f); vec3 n=normalize(vec3((a-b)*.62,1.,(a-c)*.62)), v=normalize(cameraPosition-wpos), r=normalize(reflect(-v,n)); r.y=abs(r.y); float k=.05+.95*pow(1.-max(0.,dot(n,v)),4.);
vec3 s=skyTone(r); if(r.x<0.){ float up=(wpos.x+50.)*r.y/max(.05,-r.x); s=mix(vec3(.62,.41,.22)*(.8+.4*ns(vec2(up*.8,1.))),s,smoothstep(22.,34.,up)); } vec3 q=mix(vec3(.13,.12,.075),s,clamp(k+.08,0.,1.)); q+=vec3(1.,.8,.5)*pow(max(0.,dot(r,SUN)),240.)*1.5; gl_FragColor=vec4(q*day,.62+.38*k);
#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}` });
  Object.assign(m.uniforms, { clock: U.clock, specks: U.specks, day: U.day }); const o = new T.Mesh(geometry, m); o.name = 'river'; return o;
}

// ---------- 从窟门射进来的光柱、光里的尘、小灯的火 ----------
const add = (vertexShader, fragmentShader, uniforms, o = {}) => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms, vertexShader, fragmentShader, ...o });
export function shafts(U) { // 一片片叠起来的；靠近自己的人就淡掉，不在身上切出一条边
  const p = [], q = [], ix = []; for (const c of [C285, C45]) {
    const x0 = c.hall, len = (x0 - c.back + .3) / SUN.x, w = c.pass.half - .08, sheet = (a, b) => { const k = p.length / 3; for (const [e, t, s] of [[a, 0, 0], [b, 0, 1], [b, 1, 1], [a, 1, 0]]) { p.push(x0 - SUN.x * len * t, c.y + e[1] - SUN.y * len * t, c.z + e[0] - SUN.z * len * t); q.push(s, t); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    for (let i = 0; i < 9; i++) { const z = -w + 2 * w * (i + .5) / 9; sheet([z, .7], [z, 2.45]); } for (let i = 0; i < 4; i++) { const y = .95 + i * .42; sheet([-w, y], [w, y]); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(q, 2)); g.setIndex(ix);
  const o = new T.Mesh(g, add('varying vec2 q; varying vec3 w; void main(){ q=uv; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', 'varying vec2 q; varying vec3 w; uniform float clock; uniform vec4 peek;\n' + NOISE + 'void main(){ float e=smoothstep(0.,.35,q.x)*smoothstep(1.,.65,q.x), d=fb(w.xy*1.4+vec2(clock*.03,-clock*.02)+w.z), k=.0095*e*(.45+1.1*d)*smoothstep(0.,.12,q.y)*(1.-.55*q.y)*smoothstep(.4,2.,distance(cameraPosition,w))*mix(1.,smoothstep(.3,1.2,distance(peek.xz,w.xz)),peek.w); gl_FragColor=vec4(vec3(1.,.83,.56)*k,1.);\n#include <colorspace_fragment>\n}', { clock: U.clock, specks: U.specks, peek: U.peek }, { side: T.DoubleSide })); o.name = 'shafts'; o.frustumCulled = false; return o;
}
export function motes(U, low) { // 光柱里浮着的尘
  const n = low ? 90 : 170, p = []; reseed(77); for (const c of [C285, C45]) for (let i = 0; i < n; i++) { const t = rnd() * (c.hall - c.back) / SUN.x; p.push(c.hall - SUN.x * t, c.y + span(.4, 2.5) - SUN.y * t, c.z + span(-.9, .9) * c.pass.half - SUN.z * t); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  const o = new T.Points(g, add('uniform float clock; varying float k; void main(){ vec3 p=position+vec3(sin(clock*.21+position.z*9.),sin(clock*.17+position.x*7.)*.7,cos(clock*.19+position.y*8.))*.14; vec4 v=viewMatrix*vec4(p,1.); k=.35+.65*pow(.5+.5*sin(clock*1.3+position.x*40.),3.); gl_PointSize=clamp(9./max(.3,-v.z),1.,4.); gl_Position=projectionMatrix*v; }', 'varying float k; void main(){ vec2 q=gl_PointCoord-.5; gl_FragColor=vec4(vec3(1.,.86,.6)*k*.34*smoothstep(.5,.1,length(q)),1.);\n#include <colorspace_fragment>\n}', { clock: U.clock })); o.name = 'motes'; o.frustumCulled = false; return o;
}
export function flames(U) {
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(LAMPS.flatMap((p) => [p.x, p.y, p.z])), 3)); g.instanceCount = LAMPS.length;
  const o = new T.Mesh(g, add('attribute vec3 at; varying vec2 q; uniform float clock; void main(){ vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); float w=sin(clock*5.+at.x*3.); q=position.xy; vec3 p=at+r*(position.x*.09+w*.007*position.y)+vec3(0.,position.y*.24-.07,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    'varying vec2 q; void main(){ float y=(q.y-.29)/.42, w=.26*sqrt(max(0.,y))*(1.-y)*2.2, f=y>0.&&y<1.?smoothstep(w,w*.3,abs(q.x)):0.; float halo=exp(-dot(vec2(q.x,(q.y-.42)*2.),vec2(q.x,(q.y-.42)*2.))*7.)*.2; gl_FragColor=vec4(vec3(1.,.72,.3)*f*1.2+vec3(1.,.5,.16)*halo,1.);\n#include <colorspace_fragment>\n}', { clock: U.clock })); o.name = 'flames'; o.frustumCulled = false; return o;
}
