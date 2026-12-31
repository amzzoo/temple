// 静山寺 · 经典场景里的成年比丘（#785）：在画面里怎么出来。主景先出来，过一会儿、走得近了才下载；手机只下载小的档，远的只有七八百面。
// 不挂名字、不算人数、点不到、不挡路；看不到大家的时候由 realm.js 整组藏起来（npcs）。做了什么、走到哪里由每一处自己写（jeta-monks.js），这里只管画。
// 骨头每一格写进一张小贴图，一位一行；同一套衣、同一档远近的合起来画一次，器物全部合起来画一次，脚下的影子一次。颜色、织纹、皱纹的写法和 art/figures/bhikkhu/preview.py 的 shade 相同，两边要一起改。
import * as T from '../vendor/three.module.min.js';
import { crown, readBody, readDress, readHead, readWhole, wear } from './bhikkhu-data.js';
import { NOISE } from './bhikkhu-face.js';
import { BONES, createRig } from './bhikkhu-motion.js';
import { buildProps } from './bhikkhu-props.js';
import { HEAD, HEAD_NEAR, OVER, PARTS, PARTS_NEAR, tangGeometry, tangMaterial } from './bhikkhu-tang.js';
import { createShadows } from './ground-shadow.js';

const WIDE = 128, MORE = BONES.length * 3, FULL = 96;       // 贴图一行多宽；骨头后面放这一位的脸、肤色、衣色
const REACH = 1.6;                                // 一个人的身子从腰算起最多伸到哪里（带着扫帚）
export const NEAR = 5, MID = 26;                  // 多近用细的、多远以外用七八百面的（米）；手机没有细的
const SKIN = `uniform highp sampler2D pal; vec4 row(int i, float w){ return texelFetch(pal,ivec2(i,int(w+.5)),0); }`;

const VERT = `attribute vec4 mark, bone, weight, young, old, youngN, oldN; attribute float who; ${SKIN}
varying vec3 vX, vR0, vR1, vR2; varying vec3 vMark; varying vec2 vCloth; varying float vDye; flat varying float vWho; flat varying float vKind;
${NOISE}`;
const POSE = `vec4 face=row(${MORE},who), k0=vec4(0.), k1=vec4(0.), k2=vec4(0.);
for(int i=0;i<4;i++){ float w=weight[i]/63.; if(w>0.){ int b=int(bone[i]+.5)*3; k0+=row(b,who)*w; k1+=row(b+1,who)*w; k2+=row(b+2,who)*w; } }
vec3 objectNormal=normal+(youngN.xyz*face.x+oldN.xyz*face.y)/63.; if(dot(objectNormal,objectNormal)<.01) objectNormal=normalize(vec3(position.x,.1,position.z)); /* 布的法线在贴图里，这里给个大概，阴影往外挪一点要用 */ vR0=k0.xyz; vR1=k1.xyz; vR2=k2.xyz; vX=position; vMark=vec3(mark.x/255.,mark.y,mark.z/255.); vCloth=uv; vWho=who; vKind=mark.y; vDye=vKind>.5?noise(position*9.)*.6+noise(position*31.)*.4-.5:0.; /* 染色的深浅在顶点上算，省 */
objectNormal=vec3(dot(k0.xyz,objectNormal),dot(k1.xyz,objectNormal),dot(k2.xyz,objectNormal));`;
const FRAG = `${SKIN} uniform sampler2D folds; uniform vec3 bounce; uniform vec4 clothAt[3], clothMore[3]; varying vec3 vX, vR0, vR1, vR2; varying vec3 vMark; varying vec2 vCloth; varying float vDye; flat varying float vWho; flat varying float vKind;
float ss(float a,float b,float v){ float t=clamp((v-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
${NOISE}
float sq(float t){ return t*t; }
float gauss(float t){ return exp(-t*t); }
vec3 bBump=vec3(0.); float bAO=1., bDull=0., bSun=1.; bool bCloth=false;
vec3 clothColour(vec3 p, vec3 dyed, vec4 at, vec4 more, float px){
  vec2 q=(vCloth-at.xy)*at.zw; float dye=vDye, rib=0.;
  #ifdef FINE
    float k=2618., slub=clamp(1.8-px/.0014,0.,1.); if(slub>0.) rib=.10*slub*(noise(vec3(q.x*900.,q.y*24.,0.))+noise(vec3(q.x*24.,q.y*900.,7.))-1.)+.16*sin(q.x*k)*sin(q.y*k)*clamp(1.5-px/.0006,0.,1.); // 远了看不出的整段不算
  #endif
  float d=min(q.y+9.*(1.-more.y),more.x-q.y); return dyed*(1.+.22*dye+rib)*(1.-.30*gauss((d-.030)/.0016)*clamp(1.6-px/.002,0.,1.)-.10*step(d,.030));
}
vec3 skinColour(vec3 p, vec3 tone, vec4 face, float px){
  float old=face.z, X=p.x, ax=abs(X), y=p.y-1.492, z=p.z-.018, up=step(1.47,p.y), fr=step(.05,z)*up; vec3 sk=tone*(1.+.16*(noise(p*60.)*.5+noise(p*170.)*.5-.5));
  float eye=vMark.z*step(1.47,p.y), nail=vMark.z-eye, red=nail*.3; // 头上那一格是眼珠，手上是指甲
  if(p.y<1.40||ax>.095) return sk*(1.+red*vec3(.22,.02,-.03))*(1.+nail*vec3(.35,.42,.45));
  #ifdef FINE
    float pore=clamp(1.8-px/.0016,0.,1.); if(pore>0.) sk*=1.+(.05+.07*old)*pore*(noise(p*420.)-.5);
  #endif
  red+=up*(gauss((ax-.036)/.020)*gauss((y-.074)/.020)*step(.02,z)*.4+gauss(ax/.014)*gauss((y-.066)/.012)*step(.08,z)*.5+ss(.077,.083,ax)*.5*step(.05,y)*step(y,.13)); sk*=1.+red*vec3(.22,.02,-.03);
  // 青茬、鬓线、胡茬
  float line=.152+.010*old*ss(.052,.030,abs(ax-.040)+.010)+.004*(noise(p*260.)-.5), scalp=up*ss(line-.010,line+.022,y+.45*max(0.,-z)-.035*ss(.05,.068,ax)*step(0.,z)+.10*ss(.045,.07,ax));
  scalp=max(scalp,up*ss(0.,-.02,z)*ss(.045,.075,y)*step(ax,.081)); scalp=max(scalp,up*ss(.0590,.064,ax)*ss(.020,.010,z)*ss(.068,.088,y)*step(ax,.079)); scalp*=(1.-ss(.0765,.0800,ax)*ss(.045,.055,y)*ss(.134,.120,y))*(.86+.28*noise(p*45.));
  float beard=up*ss(.062,.044,y)*ss(-.012,.010,y)*ss(-.01,.03,z)*clamp(1.-ss(.018,.010,ax)*ss(.051,.055,y),0.,1.); beard=max(beard,up*ss(.027,.020,ax)*ss(.0440,.047,y)*ss(.061,.056,y)*step(.06,z)*.9);
  float grain=.5; 
  #ifdef FINE
    float g=clamp(1.8-px/.0008,0.,1.); grain=g>0.?noise(p*1100.)*g:0.;
  #endif
  float amt=scalp*(.36+.26*grain)+beard*(.15+.20*grain); sk=sk*(1.-amt*(1.-vec3(.62,.66,.74)*.45))+amt*vec3(.030,.034,.040)*(.4+1.1*old*old);
  // 眉、眼（半闭）、唇、鼻孔
  float s=ax-.0302, e=s/.0145, ln=.1043-.0008*e*e, wide=1.+.35*face.w+.15*old, by=.1212+mix(.0030,.0014,min(1.,old*2.))*(1.-sq((s-.004)/.019))-.0008*old;
  float brow=fr*ss(.0034*wide,.0006,abs(y-by))*ss(.0235,.012,abs(s-.001)); if(brow>0.) brow*=.45+.55*noise(vec3(X*1500.+y*1000.,y*260.,0.)); float iris=ss(.0060,.0052,length(vec2(ax-.0290,y-.1008))), pupil=ss(.0028,.0021,length(vec2(ax-.0290,y-.1008)));
  float lash=fr*ss(.0011,.0,abs(y-ln))*ss(1.10,.80,abs(e)), lid=fr*gauss((y-.1090)/.0060)*gauss(e/1.1), bag=fr*gauss((y-.0925)/.0050)*gauss((s+.001)/.015)*(.4+.6*old);
  sk*=1.-.14*lid-.16*bag; sk=mix(sk,mix(vec3(.21,.18,.155),vec3(.034,.018,.011)*(1.-.8*pupil),iris),eye); sk=mix(sk,vec3(.016,.013,.012)+vec3(.187,.18,.176)*max(0.,old-.55),brow*.72); sk*=1.-lash*.42;
  float tt=min(1.,ax/.0250), ly=.0362+.0012*tt*tt, hi=ly+.0074-.0060*pow(tt,1.5)-.0010*gauss(ax/.0035), lo=ly-.0122+.0112*tt*tt, lip=fr*ss(-.0016,.0022,hi-y)*ss(-.0020,.0026,y-lo)*ss(.0255,.018,ax); sk*=1.-lip*vec3(.10,.27,.24);
  sk*=1.-.35*fr*gauss((y-ly)/.0011)*ss(.0270,.017,ax); vec2 nq=vec2((ax-.0115)/.0046,(y-.0608)/.0022); sk*=1.-.45*up*step(.075,z)*exp(-pow(dot(nq,nq),1.5));
  bDull=eye>.4?-1.:scalp;
  #ifdef FINE
    // 细纹：额头三道、眼角三道、眉间、颈上两圈
    float dep=(.10+.45*old)*clamp(1.8-px/.0011,0.,1.); if(dep>0.&&z>-.01){ float wr=0., gx=0., gy=0., sg=sign(X), wav=noise(vec3(X*70.,0.,3.))-.5, t, m;
    for(int i=0;i<3;i++){ float f=float(i), y0=.1420+.0085*f, reach=i==1?.040:.033; t=(y-y0-.0045*wav-.0015*noise(vec3(X*160.,y0*500.,0.))-1.2*X*X)/.0012; m=(i==1?1.:.75)*gauss(t)*ss(reach,reach*.35,ax+.012*(noise(vec3(X*38.,y0*900.,0.))-.3))*(.45+.55*noise(vec3(X*110.,y0*700.,0.)))*fr; wr+=m; gy+=t*m;
      float th=(f-1.)*.41, cx=ax-.0475, cy=y-.1035, u=cx*cos(th)+cy*sin(th); t=(cy*cos(th)-cx*sin(th))/.0009; m=(i==1?1.:.75)*gauss(t)*ss(.001,.005,u)*ss(.017,.008,u)*up*step(.02,z); wr+=m; gy+=t*m*cos(th); gx-=t*m*sin(th)*sg; }
    t=(ax-.0048-.06*(y-.121))/.0009; m=.6*gauss(t)*ss(.114,.118,y)*ss(.134,.126,y)*fr; wr+=m; gx+=t*m*sg;
    for(int i=0;i<2;i++){ t=(y+(i==0?.040:.062)-2.2*X*X-.002*wav)/.0014; m=.7*gauss(t)*step(-.01,z)*ss(.055,.03,ax); wr+=m; gy+=t*m; }
    bBump=-vec3(gx,gy,0.)*dep; sk*=1.-.30*clamp(wr,0.,1.)*dep; }
  #endif
  return sk*(1.+nail*vec3(.35,.42,.45));
}`;
const PAINT = `vec4 face=row(${MORE},vWho); float seen=row(${MORE + 1},vWho).w; if(seen<.999&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))>=seen) discard;
float px=length(fwidth(vX))*.7; int no=0; bCloth=vKind>.5; bAO=vMark.x; bSun=row(${MORE + 2},vWho).w; vec3 bBind=normalize(vNormal);
if(bCloth){ no=int((vKind-.5)*.5); bool under=no==1; diffuseColor.rgb=clothColour(vX,row(${MORE + 2}+(under?1:0),vWho).rgb,clothAt[no],clothMore[no],px); }
else diffuseColor.rgb=skinColour(vX,row(${MORE + 1},vWho).rgb,face,px);`;
const TURN = `{ vec3 b=vec3(0.); bool flatEdge=mod(vKind+.5,2.)<1.; // 布边折进去的那一道用自己的法线，布面的从贴图来
  if(bCloth&&!flatEdge){ b=texture2D(folds,vCloth).xyz*2.-1.; b=vec3(dot(vR0,b),dot(vR1,b),dot(vR2,b)); normal=normalize((viewMatrix*vec4(b,0.)).xyz); }
  else { normal=normalize(vNormal); if(!bCloth) normal=normalize(normal+(viewMatrix*vec4(dot(vR0,bBump),dot(vR1,bBump),dot(vR2,bBump),0.)).xyz); }
  if(bCloth&&dot(normal,vViewPosition)<0.) normal=-normal; nonPerturbedNormal=normal; }`;
const SHADE = `reflectedLight.directDiffuse*=(.35+.65*bAO)*bSun; reflectedLight.directSpecular*=bSun; reflectedLight.directSpecular*=bCloth?0.:bDull<-.2?3.:.8-.4*max(0.,bDull); { float open=pow(bAO,1.3), rim=bCloth?pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.)*.30*bAO:0.; reflectedLight.indirectDiffuse*=(open+rim)*(bCloth?1.35:1.6); reflectedLight.indirectSpecular*=open; reflectedLight.indirectDiffuse+=diffuseColor.rgb*bounce*open*(.7-.3*dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz)); }`;

const PRESS = [['hand', .026], ['fore', .05], ['head', .17], ['shin', .115], ['toe', .005]]; // 挨着地的时候，那根骨头的头离地多高
// 跟着一根骨头走的器物：站姿里的 3×4 乘上那根骨头
function follow(d, to, b, m) { for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) d[to + r * 4 + c] = d[b + r * 4] * m[c] + d[b + r * 4 + 1] * m[4 + c] + d[b + r * 4 + 2] * m[8 + c] + (c === 3 ? d[b + r * 4 + 3] : 0); }
const pal = () => { const t = new T.DataTexture(new Float32Array(4), 1, 1, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; return t; };
function bodyMaterial(shared, folds, cloth, fine, cut = false) { // cut：接缝以上的脸不画，换别的头
  const at = [0, 1, 2].map((i) => new T.Vector4(...(cloth[i]?.slice(0, 4) ?? [0, 0, 1, 1]))), more = [0, 1, 2].map((i) => new T.Vector4(cloth[i]?.[4] ?? 1, cloth[i]?.[5] ?? 0, 0, 0));
  const m = new T.MeshStandardMaterial({ roughness: .8, metalness: 0, side: T.DoubleSide }); m.name = 'bhikkhu';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, { folds: { value: folds }, clothAt: { value: at }, clothMore: { value: more } });
    s.vertexShader = VERT + '\n' + s.vertexShader.replace('#include <beginnormal_vertex>', POSE).replace('#include <begin_vertex>', `vec4 still=vec4(position+(young.xyz*face.x+old.xyz*face.y)/8000.,1.); if(mark.y<.5&&position.y<.66&&row(${MORE + 3},who).w<-1e3) still.xyz-=normal*.022*smoothstep(.17,.26,position.y)*smoothstep(.66,.60,position.y); /* 站着：裙里的小腿缩进去一点，走路不顶出来 */ vec3 transformed=vec3(dot(k0,still),dot(k1,still),dot(k2,still)); if(mark.y>.5){ float lie=row(${MORE + 3},who).w+.035-transformed.y; if(lie>0.) transformed.y+=lie-.035+.035*exp(-lie*6.); } /* 跪、坐、蹲的时候，拖到地上的衣摊在地上 */`);
    s.fragmentShader = (fine ? '#define FINE\n' : '') + FRAG + '\n' + s.fragmentShader.replace('#include <map_fragment>', PAINT.replace(' vec3 bBind=normalize(vNormal);', '').replace('int no=0;', cut ? `int no=0; if(vKind<.5&&vX.y>1.38&&abs(vX.x)<.13){ vec3 P=vX; if(${OVER}>.0) discard; }` : 'int no=0;')).replace('#include <normal_fragment_maps>', TURN).replace('#include <aomap_fragment>', SHADE);
  };
  m.customProgramCacheKey = () => 'bhikkhu' + (fine ? 'F' : '') + (cut ? 'C' : ''); return m;
}
function propMaterial(shared, line, clear) { // clear：有透的东西（倒出来的水）
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0, side: T.DoubleSide, transparent: clear }); m.name = 'bhikkhu-things';
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, shared); s.vertexShader = `attribute float which; flat varying float vSun; varying float vClear; ${SKIN}\n` + s.vertexShader.replace('#include <beginnormal_vertex>', `int b=int(which+.5)*3; vClear=1.-fract(which)*2.5; vSun=row(${FULL}+int(which+.5),${line}.).x; vec4 k0=row(b,${line}.), k1=row(b+1,${line}.), k2=row(b+2,${line}.); vec3 objectNormal=vec3(dot(k0.xyz,normal),dot(k1.xyz,normal),dot(k2.xyz,normal));`).replace('#include <begin_vertex>', 'vec4 still=vec4(position,1.); vec3 transformed=vec3(dot(k0,still),dot(k1,still),dot(k2,still));'); s.fragmentShader = 'flat varying float vSun; varying float vClear;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a=vClear;').replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse*=vSun; reflectedLight.directSpecular*=vSun; totalEmissiveRadiance+=vColor.rgb*step(1.05,max(vColor.r,vColor.g))*2.2;'); };
  m.customProgramCacheKey = () => 'bhikkhu-things' + line; return m;
}
export function geometry(g, count) {
  const o = new T.InstancedBufferGeometry(); o.setIndex(new T.BufferAttribute(g.index, 1)); o.setAttribute('position', new T.BufferAttribute(g.position, 3)); o.setAttribute('normal', new T.BufferAttribute(g.normal, 4, true)); o.setAttribute('uv', new T.BufferAttribute(g.uv, 2));
  for (const k of ['mark', 'bone', 'weight', 'young', 'old', 'youngN', 'oldN']) o.setAttribute(k, new T.BufferAttribute(g[k], 4));
  const who = new T.InstancedBufferAttribute(new Float32Array(count), 1); who.setUsage(T.DynamicDrawUsage); o.setAttribute('who', who); o.instanceCount = 0; return o;
}

// over：[r, g, b] 外面再披一件厚毛料的披单（桑耶；art/figures/tang-monk/wool.py）；它在摆好的姿势上垂的，back 把它的骨头换回唐式比丘站直的样子，另占贴图一行
// face.south（0–1）配 open、cover：换上南亚面孔的头（贴图的，art/figures/tang-monk/head.py），young、old、long、width 和唐式比丘的脸同一套（bhikkhu-face.js）
// kind 'tang' 是唐式比丘：一整个网格，颜色在贴图里（bhikkhu-tang.js），tone、robe、skirt 是乘上去的深浅；size：高矮（1 = 1.70 米）
// monks：[{ kind: 'open' | 'cover' | 'work', face: { young, old, age 0–1, brow }, tone, robe, skirt }]（颜色是线性的 [r, g, b]）；things：这一处要的器物（bhikkhu-props.js 的名字，次序就是号码）
// mid：跪下去时身体的正中在站的地方前面几米，影子跟着过去；手、肘、额、膝、脚趾挨着地的地方各有一小块暗
// flat：他们走的地方都是平的，影子不必去问地图
// bounce：太阳照亮的地面往上反多少光（线性的 [r, g, b]）；空旷、背光的地方用
// light(x, z)：没有影子贴图的地方自己说这里照到几成太阳（1 = 照灯的亮度）
// gain(x, z)：站在暗处的时候整个人暗到几成（窟里的光是场景自己算的，外面看进去人不能发亮）；器物里比 1 还亮的颜色当作火苗，自己发光
// play(秒)：回传 { monks: [{ pose, seen, feet?, sit?, mid? }], things: [3×4 或 null] }，照挂钟算，所以大家看到的一样
export function createBhikkhus({ monks, things = [], play, lowPower = false, far = lowPower ? 46 : 64, now = () => Date.now() / 1000, get = null, light = null, gain = null, flat = false, bounce = [0, 0, 0] }) {
  const group = new T.Group(); group.name = 'bhikkhus'; group.userData.empty = () => !play(now()).monks.some((m) => m.seen > 0); const life = new AbortController(), stop = life.signal, shawls = monks.flatMap((m, i) => (m.over ? [i] : [])), rows = monks.length + 1 + shawls.length, table = pal(), shared = { pal: { value: table }, bounce: { value: new T.Vector3(...bounce) } }, shadows = createShadows(); group.add(shadows.mesh);
  table.image = { data: new Float32Array(WIDE * rows * 4), width: WIDE, height: rows }; const data = table.image.data;
  monks.forEach((m, i) => { const at = (i * WIDE + MORE) * 4, f = m.face; data.set([f.young ?? 0, f.old ?? 0, ...(m.kind === 'tang' ? [f.long ?? 0, f.width ?? 0] : [f.age ?? 0, f.brow ?? 0]), ...m.tone, 0, ...m.robe, 1, ...m.skirt, 1, f.south ?? 0], at); if (f.south && m.kind !== 'tang') data.set([0, 0, f.old ? .8 : .1, 0, ...data.slice(at + 4, at + 16), f.south, f.young ?? 0, f.old ?? 0, f.long ?? 0, f.width ?? 0], at); });
  shawls.forEach((i, j) => data.set([0, 0, 0, 0, ...monks[i].tone, 0, ...monks[i].over, 1, ...monks[i].over, 1], ((monks.length + 1 + j) * WIDE + MORE) * 4));
  const kinds = [...new Set(monks.map((m) => m.kind))].map((kind) => ({ kind, who: monks.flatMap((m, i) => (m.kind === kind ? [i] : [])), rig: null, rigs: {}, folds: null, extra: [], head: null, sets: [null, null, null], tops: [null, null, null], south: kind !== 'tang' && monks.some((m) => m.kind === kind && m.face.south), wool: [null, null, null], back: null, fails: 0 }));
  const bodies = { small: null, near: null }, skulls = { small: null, near: null }, spare = [], keepHead = (n, h) => { skulls[n] = h; spare.push(h.colour, h.folds); }, eye = new T.Vector3(), lens = new T.Matrix4(), view = new T.Frustum(), ball = new T.Sphere(new T.Vector3(), REACH); let seeing = false, kit = null, busy = false, retry = 0, fails = 0, since = null, born = null, last = null;
  const url = (n) => new URL('../models/bhikkhu-' + n, import.meta.url).href, load = get ?? (async (n) => { const r = await fetch(url(n), { signal: stop }); if (!r.ok) throw new Error('Bhikkhu HTTP ' + r.status); return n.endsWith('.webp') ? r.blob() : r.arrayBuffer(); });
  const rest = () => new Promise((r) => setTimeout(r));
  shadows.mesh.onBeforeRender = (_, __, camera) => { eye.setFromMatrixPosition(camera.matrixWorld); lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); view.setFromProjectionMatrix(lens); seeing = true; };
  // 南亚面孔（face.south，配 open、cover）：头颈另外一个网格，和身体同一行骨头。同一处同一套衣的几位要就都要
  async function heads(near) { const [d, c, n] = await Promise.all((near ? HEAD_NEAR : HEAD).map(load)); return { levels: readHead(d), colour: await picture(c, true), folds: await picture(n) }; }
  function top(k, g, h, lod) { const mesh = new T.Mesh(tangGeometry(g, k.who.length), tangMaterial(shared, h, SKIN, MORE, lod === 0, true)); Object.assign(mesh, { name: `bhikkhu-south-${lod}`, frustumCulled: false, receiveShadow: true, castShadow: false, visible: false }); mesh.raycast = () => {}; group.add(mesh); k.tops[lod] = mesh; }
  function dressUp(k, dress, body, i, lod, h = null) { let g = wear(body, dress, i); if (h) { const both = crown(g, h.levels[i]); g = both.body; top(k, both.head, h, lod); } const mesh = new T.Mesh(geometry(g, k.who.length), bodyMaterial(shared, k.folds, dress.head.cloth, lod === 0, !!h)); Object.assign(mesh, { name: `bhikkhu-${k.kind}-${lod}`, frustumCulled: false, receiveShadow: true, castShadow: false, visible: false }); mesh.raycast = () => {}; group.add(mesh); return mesh; }
  async function picture(blob, colour = false) { // 唐式比丘的贴图
    const image = get ? blob : await createImageBitmap(blob, { colorSpaceConversion: 'none' }); if (stop.aborted) { image.close?.(); stop.throwIfAborted(); }
    const t = new T.Texture(image); Object.assign(t, { flipY: false, colorSpace: colour ? T.SRGBColorSpace : T.NoColorSpace, anisotropy: 4, needsUpdate: true }); t.addEventListener('dispose', () => image.close?.()); return t;
  }
  async function fetchWhole(k, near) {
    const [d, c, n] = await Promise.all((near ? PARTS_NEAR : PARTS).map(load)); const { head, levels } = readWhole(d); await rest(); stop.throwIfAborted();
    const colour = await picture(c, true); k.extra.push(colour); const folds = await picture(n); k.extra.push(folds); const made = [];
    for (const [i, g] of levels.entries()) { const lod = near ? 0 : i + 1, mesh = new T.Mesh(tangGeometry(g, k.who.length), tangMaterial(shared, { colour, folds }, SKIN, MORE, near)); Object.assign(mesh, { name: `bhikkhu-tang-${lod}`, frustumCulled: false, receiveShadow: true, castShadow: false, visible: false }); mesh.raycast = () => {}; group.add(mesh); made.push([lod, mesh]); await rest(); stop.throwIfAborted(); }
    if (shawls.length) await shawl(k, near); for (const [lod, mesh] of made) k.sets[lod] = mesh; if (!near) { for (const i of k.who) k.rigs[i] = createRig(head.joints.map((p) => p.map((v) => v * (monks[i].size ?? 1))), head.bind, head.skirt); k.head = head; k.rig = k.rigs[k.who[0]]; }
  }
  async function shawl(k, near) { // 披单：布的法线贴图和别的衣一样画，没有身体
    const [d, p] = await Promise.all([load(near ? 'wool-near.bin' : 'wool.bin'), k.cloth ?? load('wool.webp').then((b) => picture(b))]), dress = readDress(d); if (!k.cloth) k.extra.push(p); k.cloth = p; k.back = dress.head.back; await rest(); stop.throwIfAborted();
    const none = new Float32Array(0), body = { position: none, normal: none, weight: none, bone: none, nail: none, young: none, old: none, index: new Uint16Array(0) };
    for (let i = 0; i < dress.levels.length; i++) { const lod = near ? 0 : i + 1, mesh = new T.Mesh(geometry(wear(body, dress, i), shawls.length), bodyMaterial(shared, p, dress.head.cloth, near)); Object.assign(mesh, { name: `bhikkhu-wool-${lod}`, frustumCulled: false, receiveShadow: true, castShadow: false, visible: false }); mesh.raycast = () => {}; group.add(mesh); k.wool[lod] = mesh; }
  }
  async function fetchKind(k) { // 小的两档和布的法线
    if (k.kind === 'tang') return fetchWhole(k, false);
    const [b, d, p, h] = await Promise.all([bodies.small ?? load('body.bin'), load(k.kind + '.bin'), load(k.kind + '.webp'), k.south ? skulls.small ?? heads(false) : null]); if (h && !skulls.small) keepHead('small', h); const dress = readDress(d); if (!bodies.small?.length) bodies.small = readBody(b, BONES); await rest(); stop.throwIfAborted();
    const image = get ? p : await createImageBitmap(p, { colorSpaceConversion: 'none', ...(lowPower ? { resizeWidth: 512, resizeHeight: 512 } : {}) }); if (stop.aborted) { image.close?.(); stop.throwIfAborted(); }
    k.folds = new T.Texture(image); Object.assign(k.folds, { flipY: false, colorSpace: T.NoColorSpace, anisotropy: 4, needsUpdate: true }); k.folds.addEventListener('dispose', () => image.close?.());
    const made = []; for (const i of [0, 1]) { made.push(dressUp(k, dress, bodies.small[i], i, i + 1, h)); await rest(); stop.throwIfAborted(); } k.sets[1] = made[0]; k.sets[2] = made[1]; k.rig = createRig(dress.head.joints, dress.head.bind); k.head = dress.head;
  }
  async function fetchNear(k) { if (k.kind === 'tang') return fetchWhole(k, true); const [b, d, h] = await Promise.all([bodies.near ?? load('body-near.bin'), load(k.kind + '-near.bin'), k.south ? skulls.near ?? heads(true) : null]); if (h && !skulls.near) keepHead('near', h); if (!bodies.near?.length) bodies.near = readBody(b, BONES); await rest(); stop.throwIfAborted(); const dress = readDress(d); await rest(); stop.throwIfAborted(); k.sets[0] = dressUp(k, dress, bodies.near[0], 0, 0, h); }
  function thingsMesh() { const g = buildProps(things), o = new T.BufferGeometry(); o.setIndex(new T.BufferAttribute(g.index, 1)); for (const [n, w] of [['position', 3], ['normal', 3], ['color', 3], ['which', 1]]) o.setAttribute(n, new T.BufferAttribute(g[n], w)); kit = new T.Mesh(o, propMaterial(shared, monks.length, g.clear)); Object.assign(kit, { name: 'bhikkhu-things', frustumCulled: false, receiveShadow: true, castShadow: false }); kit.raycast = () => {}; group.add(kit); }
  async function run(job) { busy = true; try { await job(); fails = 0; } catch (e) { if (!stop.aborted) { retry = (last ?? 0) + Math.min(60, 5 * 2 ** fails++) * 1000; console.warn('[bhikkhu]', e.message); } } finally { busy = false; } }

  function update(tms, focus) {
    if (stop.aborted || !focus) return; const dt = last === null ? 0 : Math.min(100, Math.max(0, tms - last)); last = tms; since ??= tms; if (!group.visible) return; const t = now(), scene = play(t), p = scene.monks;
    const from = (m) => Math.min(Math.hypot(m.pose.x - focus.x, m.pose.z - focus.z), seeing ? Math.hypot(m.pose.x - eye.x, m.pose.z - eye.z) : 1e9);
    if (!busy && tms - since > 1500 && tms >= retry) { // 主景出来一会儿以后；一套一套来，近的先
      const want = kinds.map((k) => [Math.min(...k.who.map((i) => (p[i].seen > 0 ? from(p[i]) : 1e6))), k]).sort((a, b) => a[0] - b[0]);
      const next = want.find(([, k]) => !k.rig); if (next && want[0][0] < far + 25) run(() => fetchKind(next[1])); else if (!lowPower) { const close = want.find(([d, k]) => k.rig && !k.sets[0] && d < NEAR + 5); if (close) run(() => fetchNear(close[1])); }
    }
    const ready = kinds.some((k) => k.rig); if (ready && things.length && !kit) thingsMesh(); if (!ready) return;
    shadows.begin(tms); const shows = [], close = p.reduce((a, m, i) => (m.seen > 0 && !(p[a].seen > 0 && from(p[a]) <= from(m)) ? i : a), 0); // 同时只有最近的一位用细的
    for (const k of kinds) {
      const n = [0, 0, 0], w = [0, 0, 0]; k.fade = k.rig ? Math.min(1, (k.fade ?? 0) + dt / 900) : 0; if (!k.rig) continue;
      for (const i of k.who) {
        const { pose, seen, sit = 0, mid = 0 } = p[i], d = from(p[i]), show = seen * k.fade * Math.min(1, Math.max(0, (far - d) / 6)), at = i * WIDE * 4; data[at + (MORE + 1) * 4 + 3] = show; data[at + (MORE + 3) * 4 + 3] = sit > 0 ? pose.y : -1e4; if (gain && show > 0) { const g = k.gain?.[i] ?? 1, m = monks[i], v = g + (gain(pose.x, pose.z) - g) * .1; (k.gain ??= {})[i] = v; [m.tone, m.robe, m.skirt].forEach((c, r) => c.forEach((x, j) => { data[at + (MORE + 1 + r) * 4 + j] = x * v; })); } if (light && show > 0) { const l = data[at + (MORE + 2) * 4 + 3]; data[at + (MORE + 2) * 4 + 3] = l + (light(pose.x, pose.z) - l) * .08; } shows[i] = show; if (show <= 0) continue;
        const rig = k.rigs[i] ?? k.rig, big = monks[i].size ?? 1; rig.solve(pose, data, at); if (big !== 1) for (let j = 0; j < MORE * 4; j++) if (j % 4 < 3) data[at + j] *= big; const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw), foot = (f) => { const x = f.world[0] - pose.x, z = f.world[2] - pose.z; return [x * c - z * s, x * s + z * c - mid, Math.max(0, f.world[1] - pose.y - .0765 - Math.abs(f.pitch) * .1)]; };
        const cx = pose.x + s * mid, cz = pose.z + c * mid, ground = flat ? pose.y : null;
        shadows.add(cx, cz, pose.yaw, { feet: [foot(pose.footL), foot(pose.footR)], sit, size: .98, fade: show, y: ground });
        if (mid) for (const [n, h] of PRESS) shadows.add(cx, cz, pose.yaw, { press: true, size: .98, fade: show, y: ground, feet: ['L', 'R'].map((e) => { const q = rig.P[rig.B[n + (n === 'head' ? '' : e)]], x = q[0] - cx, z = q[2] - cz; return [x * c - z * s, x * s + z * c, Math.max(0, q[1] - pose.y - h)]; }) });
        ball.center.set(pose.x, pose.y + 1, pose.z); if (seeing && !view.intersectsSphere(ball)) continue;
        const was = k.lod?.[i] ?? 1, near = lowPower ? 0 : NEAR + (was === 0 ? 1.5 : 0), edge = (lowPower ? MID * .55 : MID) + (was === 2 ? 0 : 2); let lod = d < near && i === close ? 0 : d < edge ? 1 : 2; if (!k.sets[lod]) lod = 1; (k.lod ??= {})[i] = lod;
        k.sets[lod].geometry.attributes.who.array[n[lod]++] = i; const j = shawls.indexOf(i), own = k.wool[lod]; if (j < 0 || !own) continue;
        const line = monks.length + 1 + j, to = line * WIDE * 4; for (let b = 0; b < MORE * 4; b += 12) follow(data, to + b, at + b, k.back.slice(b, b + 12)); data[to + (MORE + 1) * 4 + 3] = show; data[to + (MORE + 2) * 4 + 3] = data[at + (MORE + 2) * 4 + 3]; data[to + (MORE + 3) * 4 + 3] = -1e4; own.geometry.attributes.who.array[w[lod]++] = line;
      }
      for (const j of [0, 1, 2]) if (k.tops[j]) k.tops[j].geometry.attributes.who.array.set(k.sets[j].geometry.attributes.who.array); for (const [sets, n_] of [[k.sets, n], [k.tops, n], [k.wool, w]]) sets.forEach((m, j) => { if (!m) return; m.visible = n_[j] > 0; m.geometry.instanceCount = n_[j]; if (n_[j]) m.geometry.attributes.who.needsUpdate = true; });
    }
    shadows.end();
    if (kit) { const at = monks.length * WIDE * 4; let any = false; things.forEach((_, i) => { const m = scene.things[i], who = m?.who, on = m && (who === undefined || shows[who] > .5); for (let j = 0; j < 12; j++) data[at + i * 12 + j] = on ? m[j] : 0; data[at + (FULL + i) * 4] = light && on ? light(m[3], m[11]) : 1; if (on && m.bone) follow(data, at + i * 12, who * WIDE * 4 + BONES.indexOf(m.bone) * 12, m); if (on && Math.hypot(data[at + i * 12 + 3] - focus.x, data[at + i * 12 + 11] - focus.z) < far) { ball.center.set(data[at + i * 12 + 3], data[at + i * 12 + 7], data[at + i * 12 + 11]); any ||= !seeing || view.intersectsSphere(ball); } }); kit.visible = any; }
    table.needsUpdate = true;
  }
  return {
    group, update, state: () => ({ kinds: kinds.map((k) => [k.kind, k.sets.map((s) => (s ? s.geometry.instanceCount : null))]), draws: group.children.filter((o) => o.visible).length }),
    dispose() { life.abort(); group.removeFromParent(); shadows.dispose(); for (const o of group.children) { o.geometry?.dispose(); o.material?.dispose(); } for (const k of kinds) { k.folds?.dispose(); for (const t of k.extra) t.dispose(); } for (const t of spare) t.dispose(); table.dispose(); },
  };
}
