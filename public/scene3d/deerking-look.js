// 静山寺 · 九色鹿本生的光、天、水、材质（#794）：清晨，太阳刚从东南的矮冈上来，低而暖；背光的一面是凉的天光，河面上一层薄雾。
// 颜色取莫高 257 窟这幅画的几样：石绿、石青、赭、土红的地、粉白；光、水、远近是真的。画只看，不放进来。时刻、天气是设计。
import * as T from '../vendor/three.module.min.js';
import { normalMap } from './normal-map.js';
import { fbm, noise } from './foguang-kit.js';
import { RIVER } from '../shared/deerking.js';

export const SUN = new T.Vector3(.62, .43, .66).normalize();
const n = (v) => v.toFixed(4);
export const HAZE = new T.Color(.40, .52, .62), GLOW = new T.Color(.96, .66, .40);

// ---------- 贴图：云（深浅、法线）、草叶 ----------
function* clouds(N) {
  const h = new Float32Array(N * N), f = (x, y) => fbm(x * 7 + 11, y * 7 + 3), px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) { for (let x = 0; x < N; x++) { const u = x / N, v = y / N, q = (f(u, v) * (1 - u) + f(u - 1, v) * u) * (1 - v) + (f(u, v - 1) * (1 - u) + f(u - 1, v - 1) * u) * v, c = Math.max(0, Math.min(255, q * 255)); h[y * N + x] = q; px.set([c, c, c, 255], (y * N + x) * 4); } if (y % 16 === 15) yield; }
  const t = new T.DataTexture(px, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; yield; return [t, normalMap(h, N)];
}
// 四格：左下榕叶（圆头的椭圆叶），右下远处的一棵树，左上芦花，右上一丛青草。格子的排法和 sanchi-hill.js 的 card 一样
function* greens() {
  const N = 512, H = N / 2, px = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) px.set([128, 128, 128, 0], i * 4);
  const dot = (cell, x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 2 || y < 2 || x > H - 3 || y > H - 3) return; c = Math.min(255, c); px.set([c, c, c, 255], (((cell >> 1) * H + y) * N + (cell & 1) * H + x) * 4); };
  const leaf = (cell, x, y, a, l, w, tone) => { for (let t = 0; t < l; t += .6) { const k = t / l, r = w * Math.sin(Math.PI * Math.min(1, .06 + k * .94)) ** .55; for (let d = -r; d <= r; d += .7) dot(cell, x + Math.cos(a) * t - Math.sin(a) * d, y + Math.sin(a) * t + Math.cos(a) * d, tone * (Math.abs(d) < .8 ? 1.28 : d > 0 ? 1.08 : .84) * (.84 + .24 * k)); } };
  for (let k = 0; k < 132; k++) { const a = k * 2.39996, r = 108 * Math.sqrt((k + .5) / 132); leaf(0, H / 2 + Math.cos(a) * r * .92, H / 2 + Math.sin(a) * r * .92, a + 1.9 * noise(k, 3) - .9, 20 + 8 * noise(k, 7), 7.6, 108 + 128 * noise(k * 1.9, 4)); if (k % 16 === 0) yield; }
  for (let y = 2; y < 70; y++) for (let x = -4; x <= 4; x++) if (Math.abs(x) < 4.5 - y * .02) dot(1, H / 2 + x + Math.sin(y * .06) * 3, y, 60 + 16 * noise(x, y * .2));
  for (let k = 0; k < 380; k++) { const a = k * 2.39996, r = Math.sqrt((k + .5) / 380) * (.80 + .34 * noise(k * .11, 5)), x = Math.cos(a) * r, y = Math.sin(a) * r; leaf(1, H / 2 + x * 104, 138 + y * 82 - 18 * x * x, a + 2 * noise(k, 9), 13 + 7 * noise(k, 8), 7, 84 + 74 * noise(k * 2.3, 1) + 42 * y); if (k % 30 === 0) yield; }
  for (let k = 0; k < 150; k++) { const t = k / 150, s = k % 2 ? 1 : -1, y0 = 34 + 190 * t, w = 46 * Math.sin(Math.PI * Math.min(1, .16 + t * .86)) ** .8; for (let q = 0; q < 1; q += .018) { const x = H / 2 + 10 * Math.sin(t * 2.2) + s * w * q, y = y0 + 26 * q - 20 * q * q; dot(2, x, y, 150 + 90 * noise(k, q * 6)); if (q < .8) dot(2, x, y + 1, 140 + 80 * q); } } for (let y = 2; y < 220; y++) dot(2, H / 2 + 10 * Math.sin((y - 34) / 190 * 2.2), y, 120); yield; // 芦花：一根轴上两排细穗
  for (let k = 0; k < 92; k++) { const x0 = 50 + 156 * noise(k * 1.9, 2), lean = (x0 - 128) * .75 + (noise(k * 2.3, 7) - .5) * 96, l = (74 + 168 * noise(k * 1.1, 13)) * (1 - .45 * Math.abs(x0 - 128) / 78); for (let t = 0; t < 1; t += .004) { const c = 74 + 160 * t; for (let d = 0; d < 4.6 * (1 - t) ** .8 + .6; d++) dot(3, x0 + lean * t * t + d, 2 + l * t, c * (d < 1.5 ? 1.12 : 1)); } }
  const t = new T.DataTexture(px, N, N); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export async function textures(low, pause) {
  const t = {}; [t.cloud, t.cloudN] = await pause.run(clouds(256)); await pause(); t.leaf = await pause.run(greens());
  t.coat = new T.DataTexture(new Uint8Array([246, 240, 228, 255]), 1, 1); t.coat.colorSpace = T.SRGBColorSpace; t.coat.needsUpdate = true; return t; // 毛色的图到了再换（deerking-cast.js）；没到、没载成也是一只白鹿
}
export const uniforms = (tex) => ({ cloudMap: { value: tex.cloud }, cloudN: { value: tex.cloudN }, tick: { value: 0 }, sunWay: { value: SUN }, hazeCol: { value: HAZE }, glowCol: { value: GLOW } });

// ---------- 空气：远了偏凉灰，朝着太阳偏暖；水面上低低一层雾 ----------
export const AIR = `uniform sampler2D cloudMap; uniform float tick; uniform vec3 sunWay, hazeCol, glowCol;
float cloudAt(vec2 p){ return texture2D(cloudMap,p).r; }
vec3 airCol(vec3 v){ float s=pow(max(0.,dot(normalize(v*vec3(1.,.4,1.)),normalize(sunWay*vec3(1.,.4,1.)))*.5+.5),4.); return mix(hazeCol,glowCol,s*.85); }
vec3 airy(vec3 c, vec3 w){ vec3 v=w-cameraPosition; float d=length(v); v/=max(d,.001); float f=1.-exp(-pow(d*.0046,1.5));
  float a=max(.0,cameraPosition.y+.5), b=max(.0,w.y+.5), low=exp(-min(a,b)*.55), g=(1.-exp(-d*.010*low))*.42*(.55+.9*cloudAt(w.xz*.013+vec2(tick*.0022,0.)))*smoothstep(-4.,-14.,w.z); // 雾只在河上
  return mix(c,airCol(v),clamp(f+g*(1.-f),0.,1.)); }`;
// 给 three 自带的材质加料。parts：{ vHead, vEnd, fHead, color, normal, light }，都是一段 GLSL；vW 是世界坐标，vWN 是世界法线
export function dress(m, U, name, { vHead = '', vEnd = '', fHead = '', color = '', normal = '', light = '', rough = '' } = {}) {
  m.name = name; m.fog = false; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, m.userData.own || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN; ${vHead}`).replace('#include <project_vertex>', `{ vec4 q=vec4(transformed,1.); vec3 k=objectNormal;
      #ifdef USE_INSTANCING
        q=instanceMatrix*q; k=mat3(instanceMatrix)*k;
      #endif
        ${vEnd.includes('SWAY') ? '' : 'vW=(modelMatrix*q).xyz;'} vWN=normalize(mat3(modelMatrix)*k); }
      ${vEnd.replace('SWAY', '')}
      #include <project_vertex>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN;\n${AIR}\n${fHead}`).replace('#include <color_fragment>', `#include <color_fragment>\n${color}`).replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness; ${rough}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`).replace('#include <aomap_fragment>', light).replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb=airy(gl_FragColor.rgb,vW);\n#include <tonemapping_fragment>').replace('#include <fog_fragment>', '');
    if (m.alphaTest) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal), nonPerturbedNormal=normal;'); // 叶片两面同一个朝外的法线
  };
  m.customProgramCacheKey = () => 'deerking-' + name; return m;
}
// 粗细起伏：三面贴同一张法线图，直接在世界坐标里推，不用屏幕上差分（差分会出一格一格的方块）
const BUMP = `uniform sampler2D cloudN; vec3 grain(vec3 N,vec3 wn,vec3 p,float s,float amp){ vec3 k=pow(abs(wn),vec3(4.)); k/=k.x+k.y+k.z; vec2 a=texture2D(cloudN,p.zy*s).xy*2.-1., b=texture2D(cloudN,p.xz*s).xy*2.-1., c=texture2D(cloudN,p.xy*s).xy*2.-1.; vec3 d=vec3(0.,a.y,a.x)*k.x+vec3(b.x,0.,b.y)*k.y+vec3(c.x,c.y,0.)*k.z; return normalize(N+mat3(viewMatrix)*d*amp); }`;
const WIND = `float gust(vec2 p){ return sin(tick*1.3+p.x*.31+p.y*.23)+.5*sin(tick*2.7+p.x*.9+p.y*.7); }`;
const sway = (k) => ({ vHead: `uniform float tick; ${WIND}`, vEnd: `SWAY{ vec4 q=vec4(transformed,1.);
  #ifdef USE_INSTANCING
    vec4 o=instanceMatrix*q, z=instanceMatrix*vec4(0.,0.,0.,1.);
  #else
    vec4 o=q, z=vec4(q.xyz,1.);
  #endif
  float g=gust(${k.tree ? 'o.xz' : 'z.xz'})*${n(k.by)}*${k.tree ? 'smoothstep(1.5,7.,o.y)' : 'pow(max(0.,transformed.y),1.6)'}; o.x+=g; o.z+=g*.4; vW=(modelMatrix*o).xyz;
  #ifdef USE_INSTANCING
    transformed+=inverse(mat3(instanceMatrix))*vec3(g,0.,g*.4);
  #else
    transformed+=vec3(g,0.,g*.4);
  #endif
  }` });
export function materials(tex, U, low) {
  const std = (o) => new T.MeshStandardMaterial({ roughness: .95, metalness: 0, vertexColors: true, ...o }), F = (o) => ({ fHead: BUMP, ...o }), out = {};
  out.earth = dress(std({}), U, 'earth', F({ color: `{ float a=cloudAt(vW.xz*.031), b=cloudAt(vW.xz*.23), c=cloudAt(vW.xz*1.37), e=cloudAt(vW.xz*5.1), near=1.-smoothstep(9.,34.,distance(vW,cameraPosition)); diffuseColor.rgb*=(.72+.50*a)*(.82+.36*b)*mix(1.,.76+.48*c,.35+.65*near)*mix(1.,.80+.42*e,near); float turf=smoothstep(-.02,.05,diffuseColor.g-diffuseColor.r*.92)*near; if(turf>0.){ float h=cloudAt(vW.xz*vec2(3.1,7.3)+b)*.5+cloudAt(vW.zx*vec2(4.3,11.7)+a)*.5; diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.62,.70,.50),vec3(1.30,1.26,1.05),smoothstep(.34,.66,h)),turf*.85); }
      float wet=smoothstep(${n(RIVER.water + .30)},${n(RIVER.water + .04)},vW.y+.10*(b-.5)); diffuseColor.rgb*=mix(vec3(1.),vec3(.50,.47,.46),wet); } `, normal: `{ float near=1.-smoothstep(6.,30.,distance(vW,cameraPosition)); normal=grain(normal,vWN,vW,.23,.42); if(near>0.){ normal=grain(normal,vWN,vW,1.13,.40*near); normal=grain(normal,vWN,vW,4.7,.24*near); } }`, rough: `roughnessFactor=mix(.95,.42,smoothstep(${n(RIVER.water + .22)},${n(RIVER.water + .02)},vW.y));` }));
  // 山：颜色在顶点上（石青、石绿、赭，由峰往脚化开），这里加一层层岩理、沟里的暗、峰脊的亮。层理远到一层不满两个像素就收掉
  out.hill = dress(std({ roughness: 1 }), U, 'hill', F({ fHead: BUMP + `float bed(vec3 p){ return p.y*.62+cloudAt(p.xz*.017+p.y*.008)*4.2+cloudAt(p.xz*.08)*.8; } vec2 ledge(float y,float w){ float a=fract(y), e=clamp(w,.02,.5); float up=smoothstep(0.,.30+e,a)*(1.-smoothstep(1.-.16-e,1.,a)); return vec2(up,smoothstep(.62,.86,a)*(1.-smoothstep(.90,1.,a))-smoothstep(0.,.05,a)*(1.-smoothstep(.10,.30,a))); }`,
    color: `float sy=bed(vW), sw=fwidth(sy), sk=1.-smoothstep(.16,.55,sw); vec2 l1=ledge(sy,sw), l2=ledge(sy*2.7+.4,sw*2.7); float sk2=1.-smoothstep(.16,.55,sw*2.7); { float a=cloudAt(vW.xz*.037+vW.y*.02), b=cloudAt(vec2(vW.x+vW.z,vW.y*2.)*.11), c=cloudAt(vec2((vW.x-vW.z)*.42,vW.y*.13)); diffuseColor.rgb*=(.70+.56*a)*(.80+.38*b)*(.84+.32*c)*(1.+(l1.x-.62)*.34*sk)*(1.+(l2.x-.62)*.20*sk2); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.30,1.02,.74)+vec3(.04,.025,.01),smoothstep(.50,.72,a*.5+b*.5)*.40); }`,
    normal: `normal=normalize(normal+(viewMatrix*vec4(0.,1.,0.,0.)).xyz*(l1.y*.55*sk+l2.y*.28*sk2)); { float d=distance(vW,cameraPosition); normal=grain(normal,vWN,vW,.055,.75); normal=grain(normal,vWN,vW,.31,.45*(1.-smoothstep(30.,110.,d))); }` }));
  out.rock = dress(std({}), U, 'rock', F({ color: `{ float a=cloudAt(vW.xz*.31+vW.y*.2), b=cloudAt(vec2(vW.x-vW.z,vW.y*2.)*.9), up=smoothstep(.4,.9,vWN.y); diffuseColor.rgb*=(.68+.62*a)*(.78+.44*b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.19,.08)*(.7+.7*b),smoothstep(.42,.62,a*.6+up*.35)*.7*up); }`, normal: `normal=grain(normal,vWN,vW,.9,.55); normal=grain(normal,vWN,vW,3.7,.30);` }));
  out.bark = dress(std({}), U, 'bark', F({ color: `{ float a=cloudAt(vec2((vW.x+vW.z)*1.7,vW.y*.22)), b=cloudAt(vW.xz*.5+vW.y*.3); diffuseColor.rgb*=(.55+.85*a)*(.8+.4*b); }`, normal: `normal=grain(normal,vWN,vW*vec3(1.,.18,1.),2.3,.75);` }));
  const leafy = (name, by, tree, light) => dress(std({ map: tex.leaf, alphaTest: .42, side: T.DoubleSide, roughness: .8 }), U, name, { ...sway({ by, tree }), light: `{ float back=pow(max(0.,dot(normalize(vW-cameraPosition),sunWay)),3.); totalEmissiveRadiance+=diffuseColor.rgb*(${n(light)}+.85*back)*vec3(1.1,1.,.55); }` }); // 迎着太阳看，叶子透亮
  out.leaf = leafy('leaf', .035, true, .05); out.grass = leafy('grass', .16, false, .07);
  out.blade = dress(std({ side: T.DoubleSide, roughness: .7 }), U, 'blade', { ...sway({ by: .055, tree: false }), light: `{ float back=pow(max(0.,dot(normalize(vW-cameraPosition),sunWay)),3.); totalEmissiveRadiance+=diffuseColor.rgb*(.06+.7*back)*vec3(1.1,1.,.6); }` });
  out.wood = dress(std({ roughness: .62 }), U, 'wood', F({ color: `{ float a=cloudAt(vec2(vW.y*2.1+vW.x*.4,vW.z*2.3+vW.x*.3)), b=cloudAt(vW.xy*6.3); diffuseColor.rgb*=(.74+.44*a)*(.86+.28*b); }` })); void low; return out;
}

// ---------- 天：东南一片暖光，几缕横云；往上转成石青 ----------
const SKY = `vec3 skyAt(vec3 v){ float h=v.y, s=max(0.,dot(v,sunWay)); vec3 low=airCol(v)*1.10, c=mix(low,vec3(.26,.46,.66),smoothstep(.02,.34,h)); c=mix(c,vec3(.09,.24,.47),smoothstep(.24,.9,h));
  vec2 q=v.xz/(max(h,.03)+.20); float cl=texture2D(cloudMap,q*vec2(.045,.12)+vec2(.2+tick*.0006,.1)).r*.62+texture2D(cloudMap,q*vec2(.13,.29)+vec2(tick*.0010,0.)).r*.38, w=pow(s*.5+.5,3.);
  c=mix(c,mix(vec3(.74,.74,.78),vec3(1.10,.82,.58),w),smoothstep(.49,.66,cl)*.80*smoothstep(.02,.16,h)); return c+vec3(1.,.70,.40)*(pow(s,700.)*4.+pow(s,18.)*.24); }`;
export function sky(U) {
  const m = new T.Mesh(new T.SphereGeometry(300, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { ...U }, vertexShader: 'varying vec3 r; void main(){ r=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 r; ${AIR} ${SKY} void main(){ gl_FragColor=vec4(skyAt(normalize(r)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); m.name = 'sky'; m.frustumCulled = false; m.renderOrder = 3; return m;
}
export const fog = () => new T.FogExp2(HAZE.getHex(), .003); // 材质里自己算空气，这个只给站里的人物用

// ---------- 河 ----------
// 几何每点带 flow：[顺流多少米, 横过来 −1…1, 水多深]。rings：会起波纹的地方 [x, z, 多大, 泡沫]
export const RINGS = 4;
export function river(U, geometry, rings) {
  const m = new T.Mesh(geometry, new T.ShaderMaterial({ uniforms: { ...U, rings: { value: rings } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec3 flow; varying vec3 vW, vF; void main(){ vF=flow; vec4 q=modelMatrix*vec4(position,1.); vW=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: `varying vec3 vW, vF; uniform vec4 rings[${RINGS}]; uniform sampler2D cloudN; ${AIR} ${SKY}
    vec2 rip(vec2 p,float k){ return texture2D(cloudN,p).xy*2.-1.; }
    void main(){
      vec3 v=vW-cameraPosition; float d=length(v); v/=d; float shore=vF.z, quick=.35+.65*(1.-vF.y*vF.y), far=smoothstep(8.,70.,d); vec2 p=vec2(vF.x,vW.z);
      // 两层水纹顺着水流走，中间快、岸边慢；换着时刻接，不会越拉越长
      float t0=fract(tick*.11), t1=fract(tick*.11+.5), w=abs(t0*2.-1.); vec2 f0=vec2(-t0*9.*quick,0.), f1=vec2(-t1*9.*quick,0.);
      vec2 a=mix(rip((p+f0)*vec2(.055,.13),1.),rip((p+f1+3.7)*vec2(.055,.13),1.),w), b=mix(rip((p+f0*1.3)*vec2(.21,.43)+.3,1.),rip((p+f1*1.3)*vec2(.21,.43)+.8,1.),w), c=rip(p*vec2(.83,1.31)-vec2(tick*.23*quick,tick*.02),1.);
      vec2 g=a*.10+b*.085*(1.-.6*far)+c*.055*(1.-far); float foam=0., fine=cloudAt((p+f0)*vec2(.31,.52))*(1.-w)+cloudAt((p+f1+3.7)*vec2(.31,.52))*w, spot=cloudAt(p*vec2(1.1,2.9)-vec2(tick*.5*quick,0.))*.6+cloudAt(p*vec2(3.7,6.1)-vec2(tick*1.1*quick,tick*.1))*.4;
      for(int i=0;i<${RINGS};i++){ vec4 r=rings[i]; if(r.z<=0.) continue; vec2 q=vW.xz-r.xy; float l=length(q), e=exp(-l*.85/r.z); g+=normalize(q+1e-4)*sin(l*7.5-tick*5.2)*e*.20*r.z*smoothstep(0.,.3,l); float trail=exp(-pow(abs(q.y-.05*q.x)/(.28+.13*max(0.,q.x)),2.))*smoothstep(-.5,.6,q.x)*exp(-max(0.,q.x)*.55); foam+=r.w*(exp(-pow((l-.72)/.42,2.))*.9+trail*.75)*smoothstep(.49,.72,spot*.75+fine*.35)*.85; }
      vec3 N=normalize(vec3(-g.x,1.,-g.y)), R=reflect(v,N); R.y=abs(R.y); float nv=max(0.,dot(-v,N)), fres=.03+.97*pow(1.-nv,5.);
      float az=atan(R.x,-R.z)+g.x*2.2+g.y*1.1, rid=cloudAt(vec2(az*.23,.3)), top=.20+.20*rid, isN=smoothstep(-.1,.35,-R.z), hill=isN*smoothstep(top+.05,top-.05,R.y); // 对岸的山倒在水里
      vec3 hue=mix(vec3(.11,.25,.21),vec3(.13,.23,.33),smoothstep(.40,.56,cloudAt(vec2(az*.31,.7)))); hue=mix(hue,vec3(.36,.24,.15),smoothstep(.55,.72,cloudAt(vec2(az*.37,.1)))*.5); vec3 sky=skyAt(normalize(R)); sky=mix(sky,mix(hue,airCol(R),.38),hill);
      float deep=smoothstep(0.,1.5,shore); vec3 body=mix(vec3(.25,.24,.15),vec3(.030,.135,.140),deep)*(.86+.3*fine); body+=vec3(.05,.10,.07)*max(0.,sunWay.y)*(1.-deep); vec3 col=mix(body,sky,clamp(fres*1.25+.10,0.,1.));
      float sp=pow(max(0.,dot(R,sunWay)),220.)*2.6+pow(max(0.,dot(R,sunWay)),26.)*.20; col+=vec3(1.,.82,.56)*sp;
      float edge=smoothstep(.17,.02,shore+.07*sin(tick*.9+vF.x*.7)+.09*(fine-.5)); foam+=edge*.55*smoothstep(.42,.66,spot*.5+fine*.5); foam+=smoothstep(.69,.80,fine)*.22*quick*(1.-far); foam=clamp(foam,0.,.92); col=mix(col,vec3(.90,.92,.90),foam);
      float alpha=mix(smoothstep(-.02,.10,shore)*(.40+.585*smoothstep(.02,.40,shore)),1.,fres*.8); alpha=max(alpha,foam)*smoothstep(-.03,.03,shore); gl_FragColor=vec4(airy(col,vW),alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); m.name = 'river'; m.renderOrder = 4; m.frustumCulled = false; return m;
}
// 溅起来的水、往下滴的水：每一滴自己有起点、去势、时刻，落点由重力算。kind 0 溅（一阵一阵），1 滴
export function drops(U, list) {
  const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); const f = (k, w) => new T.InstancedBufferAttribute(Float32Array.from(list.flatMap((d) => d[k])), w); g.setAttribute('at', f('at', 3)); g.setAttribute('go', f('go', 3)); g.setAttribute('beat', f('beat', 4)); g.instanceCount = list.length;  // beat：[起点, 多久一次, 飞多久, 大小]
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: `attribute vec3 at, go; attribute vec4 beat; uniform float tick; varying vec2 vQ; varying float vA; void main(){ float t=mod(tick+beat.x,beat.y); vec3 v=go+vec3(0.,-9.8,0.)*t, w=(modelMatrix*vec4(at,1.)).xyz+go*t+vec3(0.,-4.9*t*t,0.); vA=step(t,beat.z)*smoothstep(0.,.04,t)*step(${n(RIVER.water - .02)},w.y);
      vec4 p=viewMatrix*vec4(w,1.); vec3 s=mat3(viewMatrix)*v; vec2 u=normalize(s.xy+vec2(0.,-.001)), r=vec2(-u.y,u.x); float l=1.+min(3.,length(s.xy)*.55); p.xy+=(u*position.y*l+r*position.x)*beat.w; vQ=position.xy*2.; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 vQ; varying float vA; void main(){ float r=length(vQ); if(r>1.||vA<.01) discard; float e=1.-r; gl_FragColor=vec4(mix(vec3(.62,.74,.78),vec3(1.05,1.03,.96),smoothstep(.2,.8,e+.3*vQ.y)),vA*smoothstep(0.,.45,e)*.88);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); m.name = 'drops'; m.frustumCulled = false; m.renderOrder = 6; q.dispose(); return m;
}
// 河上的薄雾：几片横着的软云，不盖住东西，只在低处
export function mist(U, list) {
  const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U }, vertexShader: 'varying vec2 q; varying vec3 w; void main(){ q=uv; vec4 c=instanceMatrix*vec4(0.,0.,0.,1.); vec2 s=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz)); vec3 to=normalize(vec3(cameraPosition.x-c.x,0.,cameraPosition.z-c.z)), side=vec3(to.z,0.,-to.x); w=c.xyz+side*position.x*s.x+vec3(0.,position.y*s.y,0.); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec2 q; varying vec3 w; ${AIR} void main(){ float e=smoothstep(0.,.35,q.x)*smoothstep(1.,.65,q.x)*smoothstep(0.,.30,q.y)*smoothstep(1.,.35,q.y), k=cloudAt(w.xz*.021+vec2(tick*.003,w.y*.06))*.6+cloudAt(vec2(w.x+w.z,w.y*2.2)*.05-vec2(tick*.004,0.))*.4, d=distance(w,cameraPosition); gl_FragColor=vec4(airCol(w-cameraPosition)*1.05,e*smoothstep(.36,.66,k)*.34*smoothstep(7.,24.,d));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }), list.length), o = new T.Object3D(); list.forEach(([x, y, z, a, b], i) => { o.position.set(x, y, z); o.scale.set(a, b, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.name = 'mist'; m.frustumCulled = false; m.renderOrder = 5; return m;
}
