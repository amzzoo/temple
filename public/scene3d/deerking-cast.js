// 静山寺 · 九色鹿本生的鹿、人、马、乌（#794）：一副骨架、三档远近，动作由四元数一格格接起来。模型档怎么来看 scripts/deerking/，经文依据看 docs/sutra/places/deerking.md。
// 鹿的毛色是一张烤好的图（deerking-coat.webp），照站立时的位置贴，哪个姿势斑都长在同一处；近看再加一根根毛的明暗和随光转的淡彩。
import * as T from '../vendor/three.module.min.js';
import { KIND, readModel } from './deerking-data.js';
import { dress } from './deerking-look.js';
import { RIVER } from '../shared/deerking.js';

export const SEEN = { near: 9, mid: 24 }; // 多近用细的、多远以外用粗的（米）
const K = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [k, v.toFixed(1)])), is = (k) => `abs(vKind-${K[k]})<.5`;
const ATLAS = { w: 1408, h: 1280, px: 496, x0: -.92, y0: -.01 }; // 和 scripts/deerking/paint.mjs 一样
const HEAD = 'attribute float kind; varying float vKind; varying vec3 vRest, vRestN, vHairT;';
const REST = `vKind=kind; vRest=position; vRestN=normal; {
  vec3 w=mix(mix(vec3(-.958,-.287,0.),vec3(-.301,-.954,0.),smoothstep(.42,.60,position.x)*smoothstep(1.05,1.28,position.y)),vec3(-.08,-1.,0.),smoothstep(.80,.62,position.y)); vHairT=normalMatrix*mat3(skinMatrix)*w; }`;
const COAT = `uniform sampler2D coatMap; uniform float shut; /* 1：睡着，眼睛合上 */
vec2 cell(vec2 q,vec4 r){ return (r.xy+clamp(q*${ATLAS.px.toFixed(1)},vec2(1.),r.zw-1.))/vec2(${ATLAS.w}.,${ATLAS.h}.); }
vec3 coatAt(vec3 p,vec3 n){ p.z=abs(p.z); vec3 a=pow(abs(n),vec3(5.)); a.x*=1.-smoothstep(1.56,1.62,p.y)*smoothstep(.99,.95,p.x); /* 喉咙从前面看被鼻子挡住，不取前面那一格 */ float t=n.y>0.?a.y:0., s=a.z+(n.y<0.?a.y:0.)+.02, k=a.x+t+s; vec3 c=texture2D(coatMap,cell(p.xy-vec2(${ATLAS.x0},${ATLAS.y0}),vec4(0.,0.,1040.,1104.))).rgb*s, f=texture2D(coatMap,cell(vec2(p.z,p.y-(${ATLAS.y0})),n.x>0.?vec4(1040.,0.,176.,1104.):vec4(1216.,0.,176.,1104.))).rgb, u=texture2D(coatMap,cell(vec2(p.x-(${ATLAS.x0}),p.z),vec4(0.,1104.,1040.,176.))).rgb; return (c+f*a.x+u*t)/k; }
float strand(vec3 p,vec2 g){ float u=dot(p.xy,g), v=p.x*g.y-p.y*g.x; return texture2D(cloudMap,vec2(u*2.6,(v+p.z*.8)*7.)).r*.6+texture2D(cloudMap,vec2(u*4.3+.3,(v-p.z*.8)*19.)).r*.4; }
float furAt(vec3 p){ float leg=smoothstep(.80,.62,p.y), neck=smoothstep(.42,.60,p.x)*smoothstep(1.05,1.28,p.y); return mix(mix(strand(p,vec2(-.958,-.287)),strand(p,vec2(-.301,-.954)),neck),strand(p,vec2(-.08,-1.)),leg); }`;
const PEOPLE = `uniform vec3 who, dye; /* dye：上衣染什么颜色 */ uniform vec4 brow; // brow：两眼之间的中点（前、高）、半个眼距、头多大
 float browAt(vec3 p){ if(brow.w<=0.||p.x<brow.x-.055) return 0.; float a=(abs(p.z)-brow.z)/.023/brow.w, y=(p.y-brow.y)/brow.w-(.0205-.0045*a*a-.001*a), hair=.75+.5*cloudAt(vec2(p.z*9.+p.y*14.,p.y*3.)); return clamp(smoothstep(1.35,.75,abs(a+.05))*exp(-pow(y/(.0040-.0012*max(0.,a)),2.))*hair,0.,1.); } float eyeR(){ float r=vCol.r; return r*r*1.6; }`; // who：[脸上生癞, 身上湿, 衣色偏多少]
// 颜色：鹿
const DEER = `vec3 own=diffuseColor.rgb; float near=1.-smoothstep(2.,9.,distance(vW,cameraPosition)), fur=.5; vec3 N0=normalize(vRestN);
if(${is('coat')}){ if(near>0.) fur=mix(.5,furAt(vRest),near); own=coatAt(vRest,N0); float lum=dot(own,vec3(.3,.55,.15)); vec3 dev=(own-lum)*mix(1.12,1.30,near); vec3 rich=max(vec3(0.),lum+dev/(1.+1.25*length(dev))); own=rich*vec3(.855,.87,.885)*(1.+(fur-.5)*1.3*near); }
else if(${is('hoof')}) own=vec3(.045,.040,.040)*(.8+.5*cloudAt(vRest.xy*vec2(3.,17.)));
else if(${is('horn')}) own=vec3(.80,.79,.765)*(.62+.52*cloudAt(vec2(vRest.x*7.+vRest.z*9.,vRest.y*1.3)))*(.80+.34*cloudAt(vRest.xy*vec2(23.,5.)));
else if(${is('eye')}) own=mix(vec3(.020,.011,.007),mix(vec3(.62,.50,.42),vec3(.03,.018,.014),smoothstep(.16,.06,abs(N0.y+.42))),shut);
else own=vec3(.012,.009,.009); diffuseColor.rgb=own;`;
const DEER_ROUGH = `if(${is('eye')}) roughnessFactor=mix(.07,.9,shut); else if(${is('horn')}) roughnessFactor=.46; else if(${is('hoof')}) roughnessFactor=.42; else roughnessFactor=.86;`;
const DEER_N = `if(${is('coat')}&&near>0.){ vec3 side=normalize(cross(normal,normalize(vHairT)+1e-4)); normal=normalize(normal+side*(fur-.5)*.75*near); }`;
const DEER_L = `{ vec3 V=normalize(vViewPosition), S=normalize((viewMatrix*vec4(sunWay,0.)).xyz); float nv=clamp(dot(normal,V),0.,1.), rim=pow(1.-nv,3.);
if(${is('coat')}){ // 毛尖的光：顺着毛的一道亮，颜色随光和人的角度慢慢换；底子还是白的
  vec3 Tn=normalize(vHairT), H=normalize(S+V); float th=dot(Tn,H), band=pow(max(0.,1.-th*th),22.)*(.35+.9*fur), hue=th*1.5+nv*.9+vRest.x*.32+vRest.y*.18; vec3 iris=.62+.38*cos(6.2832*(hue+vec3(0.,.33,.67))); float lit=max(0.,dot(normal,S)*.6+.4);
  totalEmissiveRadiance+=iris*band*lit*(.05+.17*near)*diffuseColor.rgb+mix(vec3(1.,.93,.82),iris,.35)*rim*.30*lit+vec3(1.,.88,.68)*pow(1.-nv,2.2)*(.16+.95*pow(max(0.,dot(-V,S)),1.5))*(.55+.9*fur)+diffuseColor.rgb*vec3(1.,.97,.93)*.03; }
else if(${is('horn')}){ float tip=vCol.b; float back=pow(max(0.,dot(-V,S)),2.)*.8+.3; totalEmissiveRadiance+=vec3(1.,.90,.76)*(tip*(.10+.34*back)+rim*.12)+diffuseColor.rgb*.05; }
else if(${is('eye')}&&shut<.5){ vec3 n=normalize(vWN), v=normalize(vW-cameraPosition), R=reflect(v,n); float sky=smoothstep(-.1,.75,R.y); totalEmissiveRadiance+=vec3(.30,.36,.40)*sky*.30*(.25+rim)+vec3(1.15,1.12,1.05)*smoothstep(.930,.965,dot(normal,normalize(V+vec3(.30,.44,0.))))+vec3(.20,.23,.25)*smoothstep(.955,.985,dot(normal,normalize(V+vec3(-.34,-.30,0.))))+vec3(.30,.18,.09)*.14*smoothstep(.3,-.6,n.y); } }`;
// 颜色：人、马、乌
const FOLK = `vec3 own=vCol*vCol; float near=1.-smoothstep(2.5,10.,distance(vW,cameraPosition)), weave=.5;
if(${is('skin')}){ own*=.95+.10*cloudAt(vRest.xy*3.1+vRest.z); if(who.x>.5&&vRest.y>1.05){ float s=cloudAt(vRest.zy*2.9+vec2(.3,vRest.x*2.))*.55+cloudAt(vRest.zy*7.7+vRest.x*5.)*.45, face=smoothstep(1.36,1.46,vRest.y), k=smoothstep(.485,.545,s+.05*face); own=mix(own,mix(vec3(.62,.44,.36),vec3(.46,.16,.12),smoothstep(.55,.70,cloudAt(vRest.zy*13.))),k*(.35+.5*face)); } own=mix(own,vec3(.020,.012,.009),.86*browAt(vRest)); own*=1.-.10*who.y; }
else if(${is('cloth')}||${is('dyed')}){ if(${is('dyed')}) own*=dye; float a=cloudAt(vRest.zy*vec2(2.3,.8)+vRest.x); own*=.86+.26*a; if(near>0.){ weave=cloudAt(vec2(vRest.z+vRest.x,vRest.y*.2)*22.)*.5+cloudAt(vec2((vRest.z+vRest.x)*.2,vRest.y)*22.)*.5; own*=mix(1.,.82+.36*weave,near); } own*=mix(vec3(1.),vec3(.62,.64,.66),who.y); if(own.g>.30&&${is('cloth')}) own*=mix(vec3(1.),vec3(1.02,.86,.70),who.z); }
else if(${is('hair')}) own*=.7+.7*cloudAt(vec2((vRest.x-vRest.z)*7.,vRest.y*1.3));
else if(${is('look')}){ float r=eyeR(); own=r<.17?vec3(.008):r<.40?mix(vec3(.055,.028,.014),vec3(.10,.055,.028),smoothstep(.2,.36,r)):mix(vec3(.10,.07,.06),vec3(.62,.58,.54),smoothstep(.40,.47,r)); own*=.80; }
else if(${is('eye')}) own=vec3(.015,.010,.008); diffuseColor.rgb=own;`;
const FOLK_ROUGH = `if(${is('skin')}) roughnessFactor=mix(.56,.26,who.y); else if(${is('look')}||${is('eye')}) roughnessFactor=.10; else if(${is('gold')}) roughnessFactor=.30; else if(${is('gem')}) roughnessFactor=.14; else if(${is('hair')}) roughnessFactor=mix(.55,.28,who.y); else if(${is('hoof')}) roughnessFactor=.45; else roughnessFactor=mix(.88,.42,who.y);`;
const FOLK_L = `{ vec3 V=normalize(vViewPosition), S=normalize((viewMatrix*vec4(sunWay,0.)).xyz); float nv=clamp(dot(normal,V),0.,1.), rim=pow(1.-nv,3.), lit=max(0.,dot(normal,S)*.6+.4);
if(${is('skin')}) totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.24,.16,.12)+vec3(.55,.28,.16)*pow(max(0.,.55-abs(dot(normal,S))),2.))+rim*lit*vec3(.14,.10,.07);
else if(${is('gold')}){ vec3 R=reflect(-V,normal); float e=smoothstep(-.4,.9,(inverse(mat3(viewMatrix))*R).y); totalEmissiveRadiance+=diffuseColor.rgb*(.10+.62*e*e)+vec3(1.,.82,.5)*pow(max(0.,dot(R,S)),18.)*.8; }
else if(${is('gem')}) totalEmissiveRadiance+=diffuseColor.rgb*.08;
else if(${is('look')}||${is('eye')}){ vec3 v=normalize(vW-cameraPosition), R=reflect(v,normalize(vWN)); totalEmissiveRadiance+=vec3(1.)*smoothstep(.95,.98,dot(R,normalize(vec3(sunWay.x,sunWay.y+.5,sunWay.z)))); }
else totalEmissiveRadiance+=diffuseColor.rgb*(.04+rim*lit*.35); }`;
// 毛边透光：一层比身体大一点点的壳，只画背面，被身体挡住，露出来的就是轮廓外那一圈，越往外越淡。远看才有；四米以内收掉，近看靠毛边自己的透光。腿、耳朵、水面以下没有
function halo(U) {
  const m = new T.MeshBasicMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }); m.name = 'deer-halo';
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN, vE; varying float vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float far=length((modelViewMatrix*vec4(position,1.)).xyz), ear=smoothstep(1.88,1.92,position.y)*smoothstep(.05,.08,abs(position.z)); vK=smoothstep(.62,1.,position.y)*(1.-ear)*smoothstep(4.,9.,far)*exp(-far/75.); transformed+=normal*min(.15,.03+.0075*far)*(.15+.85*vK); }').replace('#include <project_vertex>', `#include <project_vertex>\nvN=transformedNormal; vE=-mvPosition.xyz; { vec4 w=modelMatrix*vec4(transformed,1.); vK*=smoothstep(${RIVER.water.toFixed(2)},${(RIVER.water + .25).toFixed(2)},w.y); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 sunWay; varying vec3 vN, vE; varying float vK;').replace('#include <color_fragment>', `{ float d=length(vE), nv=abs(dot(normalize(vN),vE/d)), back=pow(max(0.,dot(-vE/d,normalize((viewMatrix*vec4(sunWay,0.)).xyz))),1.5); diffuseColor=vec4(vec3(1.,.86,.62)*pow(nv,1.7)*(.15+.60*back)*vK,1.); }`); };
  m.customProgramCacheKey = () => 'deerking-halo'; return m;
}
export function skins(U, coat) {
  const deer = new T.MeshStandardMaterial({ metalness: 0, vertexColors: false }); deer.userData.own = { coatMap: { value: coat }, shut: { value: 0 } }; const base = { vHead: `${HEAD} attribute vec3 tone; varying vec3 vCol;`, vEnd: `${REST} vCol=tone;`, head: 'varying float vKind; varying vec3 vRest, vRestN, vHairT, vCol;' };
  const asleep = new T.MeshStandardMaterial({ metalness: 0 }); asleep.userData.own = { coatMap: deer.userData.own.coatMap, shut: { value: 1 } }; for (const m of [deer, asleep]) dress(m, U, 'deer', { vHead: base.vHead, vEnd: base.vEnd, fHead: base.head + COAT, color: DEER, rough: DEER_ROUGH, normal: DEER_N, light: DEER_L });
  const folk = (who, brow = [0, 0, 0, 0], dye = [1, 1, 1]) => { const m = new T.MeshStandardMaterial({ metalness: 0, side: T.DoubleSide }); m.userData.own = { who: { value: new T.Vector3(...who) }, dye: { value: new T.Vector3(...dye) }, brow: { value: new T.Vector4(...brow) } }; return dress(m, U, 'folk', { vHead: base.vHead, vEnd: base.vEnd, fHead: base.head + PEOPLE, color: FOLK, rough: FOLK_ROUGH, normal: `normal=normalize(normal);`, light: FOLK_L }); };
  return { deer, asleep, folk, halo: halo(U) };
}
export async function fetchModel(name, signal) { const r = await fetch(`/models/deerking-${name}.bin`, { signal }); if (!r.ok) throw new Error(`deerking-${name}`); return readModel(await r.arrayBuffer()); }
export function shape(m, withFix) {
  const g = new T.BufferGeometry(), a = (k, d, w, norm = false) => g.setAttribute(k, new T.BufferAttribute(d, w, norm)); a('position', m.position, 3); a('normal', m.normal, 3, true); a('tone', m.color, 3, true); a('kind', m.kind, 1); a('skinIndex', m.bone, 4); a('skinWeight', Float32Array.from(m.weight, (v) => v / 63), 4); g.setIndex(new T.BufferAttribute(m.index, 1));
  if (withFix && m.fix.length) { g.morphAttributes.position = m.fix.map((d) => new T.BufferAttribute(d, 3)); g.morphTargetsRelative = true; } g.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 2.4); return g;
}
// 一个角色：group 摆在场景里；set(姿势) 直接给，swing(骨头, x, y, z) 再加一点小动作
export class Actor {
  constructor(name, model, lods, material, { r = 2.4, cy = 1, ...o } = {}) {
    this.head = model.head; this.group = new T.Group(); this.group.name = name; const J = model.head.bones; this.id = new Map(J.map((b, i) => [b[0], i])); this.bones = J.map(([n]) => { const b = new T.Bone(); b.name = n; return b; }); J.forEach(([, u, x, y, z], i) => { const b = this.bones[i]; if (u < 0) { b.position.set(x, y, z); this.group.add(b); } else { const p = J[u]; b.position.set(x - p[2], y - p[3], z - p[4]); this.bones[u].add(b); } });
    this.group.updateMatrixWorld(true); this.skeleton = new T.Skeleton(this.bones); this.meshes = lods.map((g, i) => { if (!g) return null; const m = new T.SkinnedMesh(g, material); m.name = `${name}-${['near', 'mid', 'far'][i]}`; m.bind(this.skeleton, new T.Matrix4()); m.castShadow = m.receiveShadow = true; m.boundingSphere = new T.Sphere(new T.Vector3(0, cy, 0), r); m.visible = false; this.group.add(m); return m; });
    if (o.halo) { const m = new T.SkinnedMesh(o.halo[0], o.halo[1]); m.name = `${name}-halo`; m.bind(this.skeleton, new T.Matrix4()); m.boundingSphere = new T.Sphere(new T.Vector3(0, cy, 0), r); m.renderOrder = 5; this.group.add(m); this.halo = m; }
    this.level = -1; this.pick(2); this.n = J.length; this.Q = new T.Quaternion(); this.P = new T.Quaternion(); this.E = new T.Euler(0, 0, 0, 'YXZ');
  }
  pick(i) { while (i < 2 && !this.meshes[i]) i++; if (i === this.level) return; this.meshes.forEach((m, k) => { if (m) m.visible = k === i; }); this.level = i; }
  see(d, low) { const k = this.level === 0 ? 1.08 : 1, q = this.level === 2 ? .93 : 1; this.pick(!low && d < SEEN.near * k ? 0 : d < (low ? 14 : SEEN.mid) * q ? 1 : 2); }
  // a、b 两个姿势之间 k 成。姿势是 { t, q }；at 是一段动作里的第几格
  set(a, b = a, k = 0, ao = 0, bo = 0) { const n = this.n * 4, B = this.bones, r = B[0].position; const ta = ao * 3, tb = bo * 3, qa = ao * n, qb = bo * n; r.set(a.t[ta] + (b.t[tb] - a.t[ta]) * k, a.t[ta + 1] + (b.t[tb + 1] - a.t[ta + 1]) * k, a.t[ta + 2] + (b.t[tb + 2] - a.t[ta + 2]) * k); for (let i = 0; i < this.n; i++) { const o = i * 4; this.Q.fromArray(a.q, qa + o).normalize(); if (k > 0) this.Q.slerp(this.P.fromArray(b.q, qb + o).normalize(), k); B[i].quaternion.copy(this.Q); } }
  play(c, f, loop = false) { const N = c.n, x = loop ? ((f % N) + N) % N : Math.max(0, Math.min(N - 1, f)), i = Math.floor(x), j = loop ? (i + 1) % N : Math.min(N - 1, i + 1); this.set(c, c, x - i, i, j); return [i, j, x - i]; }
  swing(name, x = 0, y = 0, z = 0) { const b = this.bones[this.id.get(name)]; b.quaternion.multiply(this.P.setFromEuler(this.E.set(x, y, z))); }
  fix(name, w) { const i = this.head.fix.indexOf(name); for (const m of [...this.meshes, this.halo]) if (m?.morphTargetInfluences) m.morphTargetInfluences[i] = w; }
  dispose() { this.skeleton.dispose(); }
}
