// 静山寺 · 桑奇的光、天、材质（#771）：枯季的清晨，太阳刚从东偏南升起来，低，把塔门的浮雕一笔笔勾出来；塔的影子长长地拖过西边。时刻、天气是设计。
// 右绕一圈，光一路在变：南面斜光擦着石面，西面走进塔影、天色是凉的，北面又见斜光，东面迎着太阳，石栏的影子一条条落在路上。
// 材质的底子和佛光寺共用（foguang-look.js 的 look()）。颜色依据见 docs/sutra/places/sanchi.md 第六节：覆钵白灰，石栏、塔门染红，石板是紫灰和灰黄的砂岩。
import { crownLight } from './crown-light.js';
import * as T from '../vendor/three.module.min.js';
import { normalMap } from './normal-map.js';
import { photoPath } from './photo-textures.js';
import { look as base } from './foguang-look.js';
import { fbm, noise } from './foguang-kit.js';
import { reliefMaps } from './sanchi-relief.js';
import { atOnce } from './warm.js';
import { STUPA, THIRD } from '../shared/sanchi.js';

export { mist } from './jingshansong-look.js';
export const SUN = new T.Vector3(.898, .292, .33).normalize();
const HAZE = 0xc9bfb8, GLOW = 0xffcb8c;

// ---------- 贴图 ----------
function* clouds(n) {
  const h = new Float32Array(n * n), f = (x, y) => fbm(x * 7 + 11, y * 7 + 3), px = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) { for (let x = 0; x < n; x++) { const u = x / n, v = y / n, q = (f(u, v) * (1 - u) + f(u - 1, v) * u) * (1 - v) + (f(u, v - 1) * (1 - u) + f(u - 1, v - 1) * u) * v, c = Math.max(0, Math.min(255, q * 255)); h[y * n + x] = q; px.set([c, c, c, 255], (y * n + x) * 4); } if (y % 16 === 15) yield; }
  const t = new T.DataTexture(px, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; yield; return [t, normalMap(h, n)];
}
// 草木的一张图，四格：左下菩提、榕的叶，右下远处的一棵树，左上柚木枯黄的大叶（也做落叶），右上枯草
function* greens() {
  const N = 512, H = N / 2, px = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) px.set([118, 118, 118, 0], i * 4);
  const dot = (cell, x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 2 || y < 2 || x > H - 3 || y > H - 3) return; c = Math.min(255, c); px.set([c, c, c, 255], (((cell >> 1) * H + y) * N + (cell & 1) * H + x) * 4); };
  const leaf = (cell, x, y, a, l, w, tone, tail = 0) => { for (let t = 0; t < l * (1 + tail); t += .6) { const k = t / l, r = k < 1 ? w * Math.sin(Math.PI * Math.min(1, .12 + k * .88)) ** .62 * (1 - .25 * k) : 0, X = x + Math.cos(a) * t, Y = y + Math.sin(a) * t; for (let d = -r; d <= r; d += .7) dot(cell, X - Math.sin(a) * d, Y + Math.cos(a) * d, tone * (Math.abs(d) < .8 ? 1.25 : d > 0 ? 1.08 : .84) * (.84 + .24 * k)); if (!r) dot(cell, X, Y, tone); } };
  for (let k = 0; k < 118; k++) { const a = k * 2.39996, r = 106 * Math.sqrt((k + .5) / 118), q = a + 1.9 * noise(k, 3) - .9; leaf(0, H / 2 + Math.cos(a) * r * .92, H / 2 + Math.sin(a) * r * .92, q, 19 + 8 * noise(k, 7), 8.6, 112 + 120 * noise(k * 1.9, 4), .45); if (k % 16 === 0) yield; } // 菩提叶：心形，拖一条尾尖
  for (let y = 2; y < 70; y++) for (let x = -4; x <= 4; x++) if (Math.abs(x) < 4.5 - y * .02) dot(1, H / 2 + x + Math.sin(y * .06) * 3, y, 60 + 16 * noise(x, y * .2));
  for (let k = 0; k < 360; k++) { const a = k * 2.39996, r = Math.sqrt((k + .5) / 360) * (.82 + .3 * noise(k * .11, 5)), x = Math.cos(a) * r, y = Math.sin(a) * r, tone = 84 + 74 * noise(k * 2.3, 1) + 38 * y; leaf(1, H / 2 + x * 104, 138 + y * 78 - 18 * x * x, a + 2 * noise(k, 9), 13 + 7 * noise(k, 8), 7, tone); if (k % 30 === 0) yield; }
  for (let k = 0; k < 24; k++) { const a = k * 2.39996, r = 84 * Math.sqrt((k + .5) / 24); leaf(2, H / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r, a + 1.6 * noise(k, 3) - .8, 42 + 14 * noise(k, 7), 15, 130 + 100 * noise(k * 1.9, 4)); if (k % 3 === 0) leaf(2, H / 2, H / 2, a, r, 1.4, 90); } yield;
  for (let k = 0; k < 74; k++) { const x0 = 66 + 124 * noise(k * 1.9, 2), lean = (x0 - 128) * 1.2 + (noise(k * 2.3, 7) - .5) * 84, l = (80 + 165 * noise(k * 1.1, 13)) * (1 - .5 * Math.abs(x0 - 128) / 62); for (let t = 0; t < 1; t += .004) { const c = 96 + 134 * t; for (let d = 0; d < 2.8 * (1 - t) + .7; d++) dot(3, x0 + lean * t * t + d, 2 + l * t, c); } if (k % 3 === 0) leaf(3, x0 + lean, 2 + l, Math.PI / 2 + lean * .008, 10, 3, 215); }
  const t = new T.DataTexture(px, N, N); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export async function textures(low, pause = async () => {}) {
  const run = pause.run || (async (it) => atOnce(it)), t = {}; [t.cloud, t.cloudN] = await run(clouds(256)); await pause(); t.leaf = await run(greens()); [t.relief, t.reliefN] = reliefMaps(1024); // 浮雕那张等地面出来以后才算（sanchi-scene.js）；手机也用整张的，近看才清楚
  if (typeof document !== 'undefined') { const load = new T.TextureLoader(); for (const k of ['stone', 'ground', 'paving']) for (const [s, map] of [['', 'color'], ['N', 'normal']]) { if (low && s) continue; const q = t[k + s] = load.load(photoPath(k, map)); q.wrapS = q.wrapT = T.RepeatWrapping; q.anisotropy = low ? 2 : 8; } }
  return t;
}

// ---------- 石面 ----------
const f3 = (v) => v.toFixed(3);
// 塔脚、栏里、门洞的暗：离墙越近、越低，天光越少
const UNDER = `
float under(vec3 p){
  float r=length(p.xz), o=1.;
  if(r<27.){ float wall=smoothstep(3.6,.0,abs(r-${f3(STUPA.foot)})), low=smoothstep(5.5,.0,p.y); if(r>${f3(STUPA.edge)}) o-=.34*wall*low; else o-=.22*smoothstep(1.7,.0,p.y-${f3(STUPA.deck)})*smoothstep(1.6,.0,abs(r-${f3(STUPA.r)})); }
  float q=distance(p.xz,vec2(${f3(THIRD.x)},${f3(THIRD.z)})); if(q<11.5) o-=.3*smoothstep(2.2,0.,abs(q-${f3(THIRD.foot)}))*smoothstep(2.8,0.,p.y);
  return o;
}`;
// 两座塔的砌石：绕着各自的中心一皮一皮；at.x 沿着圆周的米数，at.y 高
const COURSE = `vec2 mid=(vW.x>19.&&vW.z<-19.)?vec2(${f3(THIRD.x)},${f3(THIRD.z)}):vec2(0.), away=vW.xz-mid; float R=length(away), along=atan(away.x,away.y)*(mid.x>0.?7.4:20.); vec2 q=vec2(along/.86,vW.y/.37); float row=floor(q.y); q.x+=fract(sin(row*12.9)*437.5); vec2 fr=fract(q), d=min(fr,1.-fr)*vec2(.86,.37); float fine=1.-smoothstep(.02,.10,fwidth(vW.y)+length(fwidth(vW.xz))*.4), joint=(1.-smoothstep(.006,.022,min(d.x,d.y)))*fine, one=fract(sin(dot(floor(q),vec2(12.9,78.2)))*43758.5), up=normalize(vWN).y;`;
const AGE = {
  // 白灰：雨痕顺着往下，新刷的，只有脚下溅水的地方磨掉一点，露出砂岩
  lime: `${COURSE} float c1=cloudAt(vW,.045), c2=cloudAt(vW,.21), c3=cloudAt(vW,1.15), run=texture2D(cloudMap,vec2(along*.16,vW.y*.028+.2)).r, run2=texture2D(cloudMap,vec2(along*.61,vW.y*.05)).r; bool drum=vW.y<(mid.x>0.?2.2:4.9);
    vec3 stone=mix(vec3(.36,.30,.29),vec3(.48,.41,.37),one)*(.80+.40*c3)*(1.-.45*joint), white=diffuseColor.rgb*(.88+.20*c2)*(.94+.12*c3); white*=1.-.10*joint-.05*one*fine;
    white=mix(white,white*vec3(.70,.63,.55),smoothstep(.50,.80,run*.62+run2*.38)*.72); white=mix(white,vec3(.36,.33,.28),smoothstep(.62,.78,c2*.5+run2*.5)*.34);
    float hold=c2*.46+c1*.26+c3*.28+(drum?.17-.17*smoothstep(.75,.05,vW.y):.17), lime=smoothstep(.455,.485,hold), edge=smoothstep(.425,.455,hold)*(1.-lime); diffuseColor.rgb=mix(stone*(1.-.3*edge),white,lime);`,
  // 石栏、塔门：砂岩，薄薄一层半透明的红，手摸得到、雨淋得到的地方褪回灰黄
  red: `float c1=cloudAt(vW,.13), c2=cloudAt(vW,.62), c3=cloudAt(vW,2.7), bed=texture2D(cloudMap,vec2((vW.x+vW.z)*.07,vW.y*1.7)).r, up=normalize(vWN).y; vec3 b=diffuseColor.rgb*(.80+.34*c1)*(.88+.24*c3)*(.90+.20*bed); float lum=dot(b,vec3(.34,.46,.20)), worn=smoothstep(.47,.66,c2*.52+c1*.30+c3*.18+.10*smoothstep(1.7,.6,vW.y)+.10*max(0.,up));
    b=mix(b,lum*vec3(1.26,1.09,.89),worn*.60); b=mix(b,b*vec3(.60,.56,.54),smoothstep(.54,.80,texture2D(cloudMap,vec2((vW.x+vW.z)*.33,vW.y*.04)).r)*.40); b=mix(b,vec3(.17,.155,.115),smoothstep(.5,.95,up)*smoothstep(.45,.66,c2)*.42); diffuseColor.rgb=b;`,
  // 铺路的大石板：一圈圈排，vMapUv 是（顺着路, 横着）以米计
  pave: `vec2 q=vec2(vMapUv.x,vMapUv.y/1.09); float row=floor(q.y); q.x=q.x/1.62+fract(sin(row*91.7)*437.5); vec2 fr=fract(q), d=min(fr,1.-fr)*vec2(1.62,1.09); float w=length(fwidth(vMapUv)), one=fract(sin(dot(floor(q),vec2(12.9,78.2)))*43758.5), c1=cloudAt(vW,.16), c2=cloudAt(vW,.9), c3=cloudAt(vW,4.1), gap=1.-smoothstep(.012,.04+w,min(d.x,d.y)+.03*(c3-.5)); gap*=1.-smoothstep(.10,.42,w);
    vec3 b=mix(vec3(.255,.200,.180),vec3(.46,.375,.27),clamp(one*1.2-.1,0.,1.))*(.70+.5*c1)*(.80+.40*c3); b=mix(b,vec3(.47,.36,.235)*(.8+.4*c3),smoothstep(.52,.72,c2*.6+c1*.4)*.55); diffuseColor.rgb=mix(b,vec3(.19,.125,.075),gap*.78);`,
  // 山顶：红褐的砂土，露出的砂岩面，成片的枯草
  earth: `float c1=cloudAt(vW,.034), c2=cloudAt(vW,.27), c3=cloudAt(vW,1.7), ny=normalize(vWN).y, flat_=smoothstep(.80,.96,ny); vec3 b=diffuseColor.rgb*(.66+.60*c1)*(.80+.40*c3); float bed=texture2D(cloudMap,vec2((vW.x+vW.z)*.05,vW.y*.9)).r;
    b=mix(b,vec3(.40,.31,.245)*(.55+.9*bed),(1.-flat_)*.75); b=mix(b,vec3(.43,.345,.29)*(.75+.45*c3),smoothstep(.60,.66,c2*.62+c1*.38)*.7*flat_); b=mix(b,vec3(.50,.385,.165)*(.62+.7*c3),smoothstep(.45,.60,c2*.45+cloudAt(vW+vec3(50.),.11)*.55)*smoothstep(.17,.27,vColor.g)*.95*flat_); diffuseColor.rgb=b;`,
  rock: `float c1=cloudAt(vW,.2), c2=cloudAt(vW,.9), bed=texture2D(cloudMap,vec2((vW.x-vW.z)*.06,vW.y*1.35)).r; diffuseColor.rgb*=(.80+.5*c1)*(.70+.85*bed)*(.90+.3*c2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.22,.175),smoothstep(.56,.74,c2*.6+c1*.4)*.55);`,
  bark: 'float c1=cloudAt(vW,.4), st=texture2D(cloudMap,vec2((vW.x+vW.z)*1.3,vW.y*.16)).r; diffuseColor.rgb*=(.66+.5*c1)*(.62+.72*st);',
};
// 叶片不反光：法线照树冠的圆定的，迎着太阳看会擦着边亮成白；透过来的光另外加一点
const matte = (m) => { const on = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { on.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular=vec3(0.); reflectedLight.indirectDiffuse*=1.7; reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.0,.86,.42)*.55*pow(max(0.,dot(normalize(vW-cameraPosition),sunWay)),3.);'); }; m.customProgramCacheKey = () => key.call(m) + ',matte'; return m; };
export function materials(tex, U, low) {
  const bump = (k) => (low ? null : tex[k + 'N'] || null), look = (kind, o) => base(U, { kind: 'plain', age: AGE[kind] || null, under: UNDER, name: 'sanchi-' + kind, ...o });
  const foliage = () => matte(look('leaf', { map: tex.leaf, alpha: .4, rough: .95, occ: false, side: T.DoubleSide }));
  const gate = look('red', { map: tex.relief, normal: tex.reliefN, scale: 1, bump: 1.15, rough: .72, detail: 1, name: 'sanchi-gate' });
  return {
    lime: look('lime', { map: tex.cloud, normal: bump('cloud'), scale: .42, bump: .35, rough: .93, detail: .12 }), gate, red: look('red', { map: tex.stone || tex.cloud, normal: bump('stone'), scale: .8, bump: .5, rough: .84, detail: .3 }),
    pave: look('pave', { map: tex.cloud, normal: bump('paving') || bump('cloud'), scale: 1, bump: .35, rough: .88, detail: .1 }), earth: look('earth', { map: tex.ground || tex.cloud, normal: bump('ground'), scale: .42, bump: .5, rough: .97, detail: .55 }), rock: look('rock', { map: tex.paving || tex.cloud, normal: bump('paving'), scale: .3, bump: 1.3, rough: .95, detail: .5 }),
    bark: look('bark', { map: tex.cloud, normal: bump('cloud'), scale: .8, bump: .7, rough: .95, detail: .3 }), leaf: foliage(), crown: crownLight(foliage()),
  };
}
export function uniforms(tex) { return { cloudMap: { value: tex.cloud }, ambK: { value: 1 }, sunWay: { value: SUN }, hazeCol: { value: new T.Color(HAZE) }, glowCol: { value: new T.Color(GLOW) }, tick: { value: 0 } }; }
export const fog = () => new T.FogExp2(HAZE, .0044);

// ---------- 天，和天边以下的平原 ----------
// 平原不建几何：视线往下，打到脚下八十米的一片平地上，田、树丛、贝特瓦河都照那一点的位置画，远了化进雾里。河的弯、田的样子是设计
export function sky(U) {
  const m = new T.Mesh(new T.SphereGeometry(300, 32, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { cloudMap: U.cloudMap, sunWay: U.sunWay, hazeCol: U.hazeCol, glowCol: U.glowCol },
    vertexShader: 'varying vec3 r; void main(){ r=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 r; uniform sampler2D cloudMap; uniform vec3 sunWay,hazeCol,glowCol;
      float n1(float x,float y){ return textureLod(cloudMap,vec2(x,y),0.).r; } float nz(vec2 p){ return texture2D(cloudMap,p).r; }
      void main(){ vec3 v=normalize(r); float h=v.y, s=max(0.,dot(v,sunWay)), side=dot(normalize(v.xz),normalize(sunWay.xz)), warm=pow(side*.5+.5,3.)*smoothstep(.75,.0,h); vec3 low=mix(hazeCol,glowCol*1.12,warm), c;
        if(h>-.012){ // 天：东边金，往上淡青；对面贴着天边一条灰蓝、上面一条粉
          vec3 mid=mix(vec3(.56,.62,.70),vec3(.80,.74,.64),warm); c=mix(low*1.04,mid,smoothstep(.0,.26,h)); c=mix(c,vec3(.245,.375,.56),smoothstep(.16,.95,h)); float west=smoothstep(.1,-.8,side); c=mix(c,vec3(.80,.64,.64),west*.55*smoothstep(.02,.12,h)*smoothstep(.34,.14,h)); c=mix(c,vec3(.52,.54,.64),west*.45*smoothstep(.10,.01,h));
          vec2 q=v.xz/(max(h,.03)+.20); float cl=nz(q*vec2(.13,.05)+.3)*.6+nz(q*vec2(.36,.15)+.1)*.4; c=mix(c,mix(vec3(.86,.78,.78),vec3(1.22,.90,.60),warm),smoothstep(.50,.76,cl)*.60*smoothstep(.03,.20,h)); c+=vec3(1.,.74,.40)*(pow(s,620.)*5.+pow(s,24.)*.34+pow(s,5.)*.10);
          float a=atan(v.x,-v.z)/6.28318; for(int i=0;i<2;i++){ float k=float(i), top=(.020-.008*k)*n1(a*(7.+5.*k)+k*.37,.31)+.010*n1(a*31.+k,.6)-.004+.004*k; c=mix(c,mix(vec3(.40,.38,.42),low,.42+.30*(1.-k)),smoothstep(.0016,-.0010,h-top)*.85); } }
        else c=low;
        if(h<.0){ float t=(82.+cameraPosition.y)/max(-h,.0012); vec2 p=cameraPosition.xz+v.xz*t; float haze=1.-exp(-t*.00017), w=fwidth(p.x)+fwidth(p.y), fine=1.-smoothstep(120.,700.,w);
          vec2 g=p/vec2(170.,115.)+.35*nz(p*.0006); g.x+=.37*floor(g.y); float one=fract(sin(dot(floor(g),vec2(12.9,78.2)))*43758.5), hedge=smoothstep(.055,.0,min(min(fract(g.x),1.-fract(g.x)),min(fract(g.y),1.-fract(g.y))))*fine;
          vec3 land=mix(vec3(.36,.285,.155),vec3(.21,.225,.105),smoothstep(.45,.9,one)); land=mix(land,vec3(.46,.37,.21),smoothstep(.12,.0,one)); land=mix(vec3(.31,.265,.15),land,fine); float wood=smoothstep(.50,.62,nz(p*.0011)*.6+nz(p*.0043)*.4+hedge*.10); land=mix(land,vec3(.095,.115,.068)*(.8+.6*nz(p*.02)),wood*.85); land*=.50+.55*nz(p*.00031);
          float bend=1900.+760.*sin(p.y*.0010+.6)+240.*sin(p.y*.0031+2.), off=p.x-bend, wide=120.+70.*nz(vec2(p.y*.0009,.4)), river=smoothstep(wide+w,wide-w,abs(off)), bank=smoothstep(wide*2.1,wide*1.1,abs(off))*(1.-river); land=mix(land,vec3(.56,.47,.33),bank*.75);
          vec3 water=mix(vec3(.42,.46,.50),glowCol*1.75,smoothstep(.55,1.,side))+vec3(1.,.70,.36)*pow(max(0.,side),60.)*.9; land=mix(land,water,river);
          land*=mix(vec3(.80,.86,1.02),vec3(1.32,1.06,.78),.35+.5*warm); c=mix(land,low*.98,haze); }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.name = 'sky'; m.frustumCulled = false; m.renderOrder = 3; return m;
}
// 从石栏、塔门的空当里斜斜漏进来的光。sheets：[起点, 边, 长, 多亮]
export function shafts(U, sheets) {
  const p = [], u = [], k = [], d = SUN.clone().negate(), v = new T.Vector3(); for (const [a, e, l, s] of sheets) for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set(...a).addScaledVector(d, l * i).add(new T.Vector3(...e).multiplyScalar(j - .5)); p.push(v.x, v.y, v.z); u.push(i, j); k.push(s); }
  const g = new T.BufferGeometry(), f = (x, n) => new T.Float32BufferAttribute(x, n); g.setAttribute('position', f(p, 3)); g.setAttribute('uv', f(u, 2)); g.setAttribute('power', f(k, 1));
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { cloudMap: U.cloudMap, tick: U.tick, glowCol: U.glowCol },
    vertexShader: 'attribute float power; varying vec2 q; varying vec3 w; varying float k; void main(){ q=uv; w=position; k=power; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; varying vec3 w; varying float k; uniform sampler2D cloudMap; uniform float tick; uniform vec3 glowCol; void main(){ float e=smoothstep(0.,.3,q.y)*smoothstep(1.,.7,q.y), l=smoothstep(0.,.08,q.x)*pow(1.-q.x,1.3), n=texture2D(cloudMap,w.xz*.13+vec2(w.y*.09+tick*.004,tick*.003)).r; gl_FragColor=vec4(glowCol*k*e*l*(.3+1.4*n)*smoothstep(.6,2.6,distance(cameraPosition,w)),1.);
      #include <colorspace_fragment>
    }` })); m.name = 'shafts'; m.frustumCulled = false; m.renderOrder = 6; return m;
}
