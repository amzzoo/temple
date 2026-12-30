// 静山寺 · 径山寺的光、雾、材质：早晨，太阳从东南斜照进来，山坳里的雾还没有散。材质的底子和佛光寺共用（foguang-look.js）。
import * as T from '../vendor/three.module.min.js';
import { normalMap } from './normal-map.js';
import { atOnce } from './warm.js';
import { look as base, textures as common } from './foguang-look.js';
import { noise, fbm } from './foguang-kit.js';
import { GATE, HALL, DHARMA, BELL, CORRIDOR, SENG, OUTER, LINK } from '../shared/jingshansong.js';
import { NAMES, SHEET } from './jingshansong-hall.js';

export const SUN = new T.Vector3(.60, .50, .62).normalize();
const HAZE = 0xcfd6d1, GLOW = 0xf6e2bd;

// ---- 贴图：瓦垄（一张两垄、三皮）；草木一张四格：左下杉枝、右下远处的杉、左上蕨、右上竹叶；《千字文》----
export function tiles() {
  const n = 128, h = new Float32Array(n * n), c = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * 2, d = Math.abs(u - Math.round(u)), v = y / n * 3 % 1, k = Math.floor(y / n * 3), r = d < .235, top = r ? Math.sqrt(1 - (d / .235) ** 2) : 0; h[y * n + x] = r ? .25 + .75 * top - .1 * v : .16 * Math.abs(d - .5) + .1 - .12 * v; const id = noise(Math.round(u) % 2 * 7.7 + (r ? 0 : 40), k * 5.1), joint = v < .07 ? .55 : 1, g = Math.min(255, (r ? 118 + 50 * top : 74 + 30 * v) * joint * (.82 + .36 * id) * (.9 + .2 * noise(x * .4, y * .4))); c.set([g, g, g, 255], (y * n + x) * 4); }
  const t = new T.DataTexture(c, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; const m = normalMap(h, n); m.anisotropy = 8; return [t, m];
}
function* greens() {
  const N = 512, H = N / 2, px = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) px.set([110, 110, 110, 0], i * 4);
  const dot = (cell, x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 2 || y < 2 || x > H - 3 || y > H - 3) return; px.set([c, c, c, 255], (((cell >> 1) * H + y) * N + (cell & 1) * H + x) * 4); };
  const line = (cell, x, y, a, l, w, c0, c1, bend = 0) => { for (let t = 0; t < l; t += .6) { const k = t / l, q = a + bend * k, r = w * Math.sin(Math.PI * Math.min(1, .12 + k * .9)) ** .8; x += Math.cos(q) * .6; y += Math.sin(q) * .6; for (let d = -r; d <= r; d += .7) dot(cell, x - Math.sin(q) * d, y + Math.cos(q) * d, (c0 + (c1 - c0) * k) * (d > 0 ? 1.06 : .9)); } };
  for (let k = 0; k < 40; k++) { if (k % 8 === 0) yield; // 杉枝：从中间散出去的小枝，两边排着短的针叶，枝头往下垂
    const a = k * 2.39996, r0 = 14 + 46 * noise(k, 3), l = 34 + 46 * noise(k * 1.3, 8), x0 = H / 2 + Math.cos(a) * r0, y0 = H / 2 + Math.sin(a) * r0 * .8, tone = 105 + 95 * noise(k * 1.7, 5); let x = x0, y = y0;
    for (let i = 0; i < l; i += 2.4) { const q = a - .5 * i / l * Math.cos(a); x += Math.cos(q) * 2.4; y += Math.sin(q) * 2.4 - i / l * .8; for (const s of [-1, 1]) line(0, x, y, q + s * .85, 12 * (1 - .55 * i / l) + 3, 1.1, tone * .75, tone * 1.15); }
  }
  yield; for (let y = 2; y < 30; y++) for (let x = -3; x <= 3; x++) dot(1, H / 2 + x, y, 62); // 远处一棵杉：尖塔形，一层层
  for (let k = 0; k < 64; k++) for (const s of [-1, 1]) { const y0 = 16 + k / 64 * 232, w = (250 - y0) ** .82 * .62 * (.5 + .75 * noise(k * .83, s * 3 + 9)) + 3, tone = 88 + 70 * noise(k * 2.2, s + 4); for (let t = 0; t < w; t += .8) { const y = y0 + 6 - t * .34, th = 8 * (1 - t / w * .75) + 4 * noise(t * .4, k); for (let d = 0; d < th; d++) dot(1, H / 2 + s * t, y - d, tone * (1.15 - .5 * d / th) * (.75 + .4 * t / w)); } }
  yield; for (let k = 0; k < 15; k++) { yield; const s = k % 2 ? 1 : -1, a = Math.PI / 2 - s * (.12 + .085 * k), l = 170 + 50 * noise(k, 2); let x = H / 2 + s * 3, y = 4; for (let i = 0; i < l; i += 5) { const q = a - s * .9 * (i / l) ** 1.6; x += Math.cos(q) * 5; y += Math.sin(q) * 5; const p = 22 * Math.sin(Math.PI * (.12 + .86 * i / l)); for (const e of [-1, 1]) line(2, x, y, q + e * 1.15, p, 2, 100 + 60 * i / l, 150 + 60 * i / l); } } // 蕨
  for (let k = 0; k < 24; k++) { if (k % 6 === 0) yield; // 竹叶：细枝，枝头三五片披针形的叶，垂着
    const a = k * 2.39996, r = 96 * Math.sqrt((k + .5) / 24), x = H / 2 + Math.cos(a) * r, y = H / 2 + 14 + Math.sin(a) * r * .86, tone = 120 + 80 * noise(k * 1.9, 4); line(3, H / 2 + Math.cos(a) * r * .3, H / 2 + 14 + Math.sin(a) * r * .3, a, r * .72, .8, 90, 100); const n = 4 + Math.floor(noise(k, 7) * 3); for (let i = 0; i < n; i++) line(3, x, y, -Math.PI / 2 + (i - (n - 1) / 2) * .52 + Math.cos(a) * .5, 40 + 26 * noise(k, i), 4.4, tone * .72, tone * 1.12, Math.cos(a) * -.3);
  }
  const t = new T.DataTexture(px, N, N); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function names() { // 单上的字：墨书的圆圈里一个字（图 5 就是这样画的）
  if (typeof document === 'undefined') return null; const n = 73, cv = document.createElement('canvas'); cv.width = cv.height = n * SHEET + 2; const c = cv.getContext('2d'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${n * .56}px "Kaiti TC","KaiTi","STKaiti","Noto Serif CJK TC","Songti TC","SimSun",serif`;
  const all = [...NAMES]; for (let i = 0; i < all.length; i++) { const x = (i % SHEET + .5) * n, y = (Math.floor(i / SHEET) + .5) * n; c.fillStyle = 'rgba(214,200,168,.93)'; c.beginPath(); c.arc(x, y, n * .42, 0, 7); c.fill(); c.strokeStyle = 'rgba(38,28,22,.85)'; c.lineWidth = 2.4; c.stroke(); c.fillStyle = 'rgba(28,21,17,.94)'; c.fillText(all[i], x, y + 2); }
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
export async function textures(pause = async () => {}) { const t = pause.run ? await pause.run(common()) : atOnce(common()); t.leaf.dispose(); await pause(); [t.roof, t.roofN] = tiles(); await pause(); t.leaf = pause.run ? await pause.run(greens()) : atOnce(greens()); await pause(); const n = names(); if (n) t.names = n; return t; }

// ---- 檐下、堂里的明暗 ----
const f3 = (v) => v.toFixed(2), sum = (l) => l.reduce((a, b) => a + b) / 2, hs = (o) => `vec2(${f3(sum(o.bays))},${f3(sum(o.deep))})`;
const CX = (SENG.rows[0] + SENG.rows[3]) / 2, HX = (SENG.rows[3] - SENG.rows[0]) / 2, OX = (OUTER.x0 + OUTER.x1) / 2, LX = (SENG.rows[3] + OUTER.x0) / 2;
const UNDER = `
float under(vec3 p){
  if(p.x<-25.5&&p.z>-32.&&p.z<8.){
    vec3 q=p-vec3(${f3(CX)},${f3(SENG.y)},${f3(SENG.z)}); vec2 d=abs(q.xz)-vec2(${f3(HX)},${f3(SENG.half)}); float e=max(d.x,d.y);
    float lamp=exp(-dot(p.xz-vec2(${f3(LX)},${f3(SENG.z)}),p.xz-vec2(${f3(LX)},${f3(SENG.z)}))*.035); // 明楼底下亮
    if(e<.0) return mix(.74,.40,smoothstep(0.,8.5,-e))*mix(1.,.50,smoothstep(3.4,9.5,q.y))*mix(.80,1.,smoothstep(.0,.55,q.y))+.34*lamp;
    vec3 r=p-vec3(${f3(OX)},${f3(SENG.y)},${f3(SENG.z)}); vec2 g=abs(r.xz)-vec2(${f3((OUTER.x1 - OUTER.x0) / 2)},${f3(SENG.half)}); float k=max(g.x,g.y);
    if(k<0.) return mix(.80,.58,smoothstep(0.,2.5,-k))*mix(1.,.62,smoothstep(3.,6.,r.y));
    if(p.x<${f3(OUTER.x0)}&&p.x>${f3(SENG.rows[3])}) return abs(q.z)<${f3(LINK.half)}?.82:.80+.2*smoothstep(1.,6.,q.y);
    return min(roofed(q,vec2(${f3(HX)},${f3(SENG.half)}),2.2,5.4,vec2(1.,0.)),roofed(r,vec2(${f3((OUTER.x1 - OUTER.x0) / 2)},${f3(SENG.half)}),1.6,4.4,vec2(1.,0.)));
  }
  if(p.z<-34.) return roofed(p-vec3(0.,${f3(DHARMA.y)},${f3(DHARMA.z)}),${hs(DHARMA)},2.2,5.4,vec2(0.,1.));
  if(p.z>25.6) return roofed(p-vec3(0.,${f3(GATE.y)},${f3(GATE.z)}),${hs(GATE)},2.2,5.8,vec2(0.,1.));
  if(abs(p.x)>25.8) return roofed(p-vec3(${f3(BELL.x)},${f3(BELL.y)},${f3(BELL.z)}),vec2(${f3(BELL.half)}),2.,5.,vec2(0.,1.));
  if(abs(p.x)>20.6){ float w=abs(abs(p.x)-${f3(CORRIDOR.x)}); return p.z<${f3(CORRIDOR.z0)}||p.y>5.?1.:mix(.60,1.,smoothstep(.6,2.6,w))*mix(1.,.72,smoothstep(3.2,4.4,p.y)); }
  return roofed(p-vec3(0.,${f3(HALL.y)},${f3(HALL.z)}),${hs(HALL)},2.4,6.2,vec2(0.,1.));
}`;
// 雾：山坳低处浓、越高越薄，远了才看得出；一团一团的
const MIST = `{ float low=smoothstep(34.,-10.,vW.y+14.*(cloudAt(vW,.0042)-.5)), far=1.-exp(-vFogDepth*vFogDepth*.0006); f=max(f,low*far*(.52+.5*cloudAt(vW+vec3(40.),.0065))); }`;
const AGE = {
  roof: `float c1=cloudAt(vW,.06), c2=cloudAt(vW,.55), c3=cloudAt(vW,2.3); vec3 b=diffuseColor.rgb*(.66+.62*c1)*(.84+.32*c2); b=mix(b,vec3(.155,.175,.09)*(.7+.7*c3),smoothstep(.52,.72,c2*.55+c1*.42)*.55); b=mix(b,vec3(.42,.42,.38),smoothstep(.62,.8,c3)*.16); diffuseColor.rgb=b;`,
  // 素木：向阳的一面晒成灰，低处潮而深，雨痕顺着往下；堂里的木头深、润
  wood: `float c1=cloudAt(vW,.16), c2=cloudAt(vW,.83), st=texture2D(cloudMap,vec2((vW.x+vW.z)*1.9,vW.y*.09)).r; vec3 b=diffuseColor.rgb; bool in_=vW.x<${f3(OUTER.x1 - .1)}&&vW.z>${f3(SENG.z - SENG.half + .1)}&&vW.z<${f3(SENG.z + SENG.half - .1)}&&vW.x>${f3(SENG.rows[0] + .1)};
    float worn=in_?.12:smoothstep(.36,.74,c2*.4+c1*.34+st*.4)*.62; b=mix(b,vec3(dot(b,vec3(.34,.44,.22)))*vec3(1.06,1.01,.93),worn); b*=.70+.58*c1; b*=.84+.32*st; if(!in_) b=mix(b,vec3(.25,.26,.21),smoothstep(.45,.95,normalize(vWN).y)*(.25+.35*c2)); diffuseColor.rgb=b;`,
  // 白壁：石灰一层层刷过，檐水、潮痕，低处发绿发灰，个别地方剥落露出泥
  wall: `float c1=cloudAt(vW,.10), c2=cloudAt(vW,.46), c3=cloudAt(vW,2.2); vec3 b=diffuseColor.rgb*(.80+.30*c1)*(.90+.18*c2); float drip=texture2D(cloudMap,vec2((vW.x+vW.z)*.36,vW.y*.04)).r;
    b=mix(b,b*vec3(.64,.66,.60),smoothstep(.50,.80,drip)*.62); b=mix(b,vec3(.40,.34,.25),smoothstep(.68,.73,c2*.55+c3*.24+c1*.21)*.6); diffuseColor.rgb=b;`,
  // 方砖、石板：缝里有苔，走得多的中间光，边上潮
  floor: `float c1=cloudAt(vW,.07), c2=cloudAt(vW,.45), c3=cloudAt(vW,1.7); vec3 b=diffuseColor.rgb*(.70+.52*c1)*(.84+.32*c2); bool out_=vW.x>${f3(OUTER.x1)}||vW.y<${f3(SENG.y - .2)}; if(!out_) b*=vec3(1.16,1.06,.94); if(out_) b=mix(b,vec3(.16,.19,.085)*(.7+.7*c3),smoothstep(.50,.70,c2*.5+c1*.32+c3*.2)*(vW.y<${f3(SENG.y - .2)}&&vW.x<${f3(OUTER.x0)}?.9:.32)); diffuseColor.rgb=b;`,
  // 席：一根根草茎，隔一段一道经线
  mats: `float a=vMapUv.x*110., w=fwidth(a), s=mix(.5+.5*sin(a*6.283),.5,clamp(w*1.4,0.,1.)), y=vMapUv.y/.09, k=1.-smoothstep(.05,.12,abs(fract(y)-.5)); k*=1.-clamp(fwidth(y)*2.,0.,1.); diffuseColor.rgb*=(.74+.30*s)*(1.-.28*k)*(.72+.5*cloudAt(vW,.7))*(.9+.2*cloudAt(vW,3.));`,
  // 山地：松针、落叶、苔、裸土
  earth: `float c1=cloudAt(vW,.045), c2=cloudAt(vW,.33), c3=cloudAt(vW,1.9), ny=normalize(vWN).y, up=smoothstep(.62,.95,ny), g=vW.y*1.1; vec2 s1=vec2(vW.x+vW.z*.4,g+vW.z*.6), s2=vec2(vW.z-vW.x*.4,g+vW.x*.6); vec3 face=abs(normalize(vWN)); float rough_=mix(texture2D(cloudMap,s1*1.3).r*.6+texture2D(cloudMap,s1*4.7).r*.4,texture2D(cloudMap,s2*1.3).r*.6+texture2D(cloudMap,s2*4.7).r*.4,step(face.z,face.x)); diffuseColor.rgb=mix(vColor.rgb*(.30+1.35*rough_),diffuseColor.rgb,smoothstep(.72,.93,ny)); /* 陡坡：贴图照水平铺会拉长，换成照高低算的 */ diffuseColor.rgb*=(.62+.66*c1)*(.80+.40*c2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.125,.165,.06)*(.6+.9*c3),smoothstep(.44,.62,c2*.5+c1*.3+c3*.22)*.75*up); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.17,.07),smoothstep(.66,.74,cloudAt(vW,4.1))*.5*up);`,
};
// 格子：棂条压在窗纸上；远了化成一片均匀的深浅。uv 一格一单位
const NET = `vec2 g=vMapUv, w=max(fwidth(g),vec2(1e-4)), f=abs(fract(g+.5)-.5), s=smoothstep(vec2(.115)+w,vec2(.115)-w,f), h=smoothstep(vec2(.16)+w,vec2(.10)-w,abs(fract(g+vec2(.56,.42))-.5)); s=mix(s,vec2(.23,g.y==.5?0.:.23),clamp(w*1.6-.35,0.,1.)); float bar=1.-(1.-s.x)*(1.-s.y), sh=max(h.x,h.y)*(1.-clamp(max(w.x,w.y)*2.,0.,1.)); float c1=cloudAt(vW,.9), c2=cloudAt(vW,.21); vec3 tint=diffuseColor.rgb;`;
AGE.lattice = NET + 'vec3 paper=vec3(.50,.475,.40)*(.72+.42*c1)*(.8+.4*c2)*(1.-.45*sh); diffuseColor.rgb=mix(paper,vec3(.150,.098,.062)*(.7+.6*c1),bar);';
AGE.glow = NET + 'bool lit=tint.g>.6; vec3 paper=lit?vec3(1.,.87,.63)*(.60+.40*c1)*(.75+.5*c2):tint; diffuseColor.rgb=mix(paper*.35,vec3(.075,.048,.03),bar); totalEmissiveRadiance+=paper*(lit?.56:2.2*(.6+.6*c1))*(1.-bar);';

export function materials(tex, U, low) {
  const bump = (k) => (low ? null : tex[k + 'N']), look = (kind, o) => base(U, { kind: AGE[kind] ? 'plain' : kind, age: AGE[kind] || null, under: UNDER, haze: MIST, name: 'jingshansong-' + kind, ...o });
  return {
    wood: look('wood', { map: tex.wood, normal: bump('wood'), scale: .8, bump: .55, rough: .8, detail: .85 }), roof: look('roof', { map: tex.roof, normal: tex.roofN, scale: 1.25, bump: 1, rough: .86, detail: .9, occ: false }),
    wall: look('wall', { map: tex.cloud, normal: bump('cloud'), scale: .5, bump: .35, rough: .95, detail: .15 }), stone: look('stone', { map: tex.cloud, normal: bump('cloud'), scale: .9, rough: .92, detail: .45 }), brick: look('brick', { map: tex.brick || tex.cloud, normal: bump('brick'), scale: .62, bump: .35, detail: .5, rough: .95 }),
    lattice: look('lattice', { map: tex.cloud, rough: .8, detail: 0 }), glow: look('glow', { map: tex.cloud, rough: .9, detail: 0 }), floor: look('floor', { map: tex.tile, normal: bump('tile'), scale: 1 / 1.4, bump: .45, rough: .88, detail: .85 }), mats: look('mats', { map: tex.cloud, rough: .92, detail: 0 }),
    earth: look('earth', { map: tex.ground || tex.cloud, normal: bump('ground'), scale: .47, bump: .2, rough: .97, occ: false, detail: .45 }), rock: look('stone', { map: tex.paving || tex.cloud, normal: bump('paving'), scale: .3, bump: 1.4, rough: .97, occ: false }),
    leaf: look('leaf', { kind: 'plain', map: tex.leaf, alpha: .42, rough: .9, occ: false, side: T.DoubleSide }), signs: new T.MeshStandardMaterial({ map: tex.names || null, transparent: true, opacity: tex.names ? 1 : 0, roughness: .8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, depthWrite: false }),
  };
}
export function uniforms(tex) { return { cloudMap: { value: tex.cloud }, ambK: { value: 1 }, sunWay: { value: SUN }, hazeCol: { value: new T.Color(HAZE) }, glowCol: { value: new T.Color(GLOW) }, tick: { value: 0 } }; }
export const fog = () => new T.FogExp2(HAZE, .0058);

// 天：早晨的薄云，天边化进雾里；远处一层层淡下去的山
export function sky(U) {
  const m = new T.Mesh(new T.SphereGeometry(320, 24, 14), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { cloudMap: U.cloudMap, sunWay: U.sunWay, hazeCol: U.hazeCol, glowCol: U.glowCol },
    vertexShader: 'varying vec3 r; void main(){ r=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 r; uniform sampler2D cloudMap; uniform vec3 sunWay,hazeCol,glowCol; float n1(float x){ return textureLod(cloudMap,vec2(x,.37),0.).r; }
      void main(){ vec3 v=normalize(r); float h=v.y, s=max(0.,dot(v,sunWay)), warm=pow(s*.5+.5,5.); vec3 low=mix(hazeCol*1.1,glowCol*1.1,warm), c=mix(low,vec3(.50,.64,.72),smoothstep(.02,.5,h)); c=mix(c,vec3(.24,.41,.58),smoothstep(.35,1.,h));
        vec2 q=v.xz/(max(h,.03)+.25); float cl=texture2D(cloudMap,q*vec2(.09,.13)+.2).r*.6+texture2D(cloudMap,q*vec2(.21,.31)).r*.4; c=mix(c,mix(vec3(.90,.91,.90),vec3(1.08,.96,.80),warm),smoothstep(.40,.72,cl)*.7*smoothstep(.03,.25,h)); c+=vec3(1.,.82,.56)*(pow(s,380.)*2.4+pow(s,18.)*.20);
        float a0=atan(v.z,v.x)/6.28318; for(int i=0;i<4;i++){ float k=float(i), rid=n1(a0*(4.+k)+k*.31)*.6+n1(a0*(12.+3.*k)+k*.7)*.28+n1(a0*43.+k)*.1, top=(.25-.05*k)*rid*1.2-.02; float in_=smoothstep(.003,-.002,h-top), mist=smoothstep(top-.09,top,h); c=mix(c,mix(low*.97,mix(vec3(.24,.33,.31),low*.95,.78-.15*k),mist),in_); }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.name = 'sky'; m.frustumCulled = false; m.renderOrder = -1; return m;
}
// 一片片停在山腰、林间的雾：很大的软边薄片，慢慢移
export function mist(U, list) {
  const g = new T.PlaneGeometry(1, 1), m = new T.InstancedMesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { cloudMap: U.cloudMap, tick: U.tick, hazeCol: U.hazeCol, glowCol: U.glowCol, sunWay: U.sunWay },
    vertexShader: `varying vec2 u; varying vec3 w; varying float id; void main(){ u=uv; vec4 c=instanceMatrix*vec4(0.,0.,0.,1.); vec2 s=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz)); id=c.x*.013+c.z*.007; vec3 f=normalize(cameraPosition-c.xyz), r=normalize(vec3(f.z,0.,-f.x)); w=c.xyz+r*position.x*s.x+vec3(0.,1.,0.)*position.y*s.y; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `varying vec2 u; varying vec3 w; varying float id; uniform sampler2D cloudMap; uniform float tick; uniform vec3 hazeCol,glowCol,sunWay; void main(){ vec2 e=abs(u*2.-1.); float a=(1.-smoothstep(.25,1.,e.x))*(1.-smoothstep(.1,1.,e.y)); float n=texture2D(cloudMap,vec2(u.x*.7+id+tick*.004,u.y*.32+id*1.7)).r*.65+texture2D(cloudMap,vec2(u.x*1.9-tick*.006,u.y*.8+id)).r*.35; a*=smoothstep(.30,.72,n); vec3 v=normalize(w-cameraPosition); float far=smoothstep(9.,34.,distance(w,cameraPosition)), warm=pow(max(0.,dot(v,sunWay)*.5+.5),4.); gl_FragColor=vec4(mix(hazeCol,glowCol,warm*.7)*1.04,a*far*.88);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }), list.length), o = new T.Object3D(); list.forEach(([x, y, z, a, b], i) => { o.position.set(x, y, z); o.scale.set(a, b, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.name = 'mist'; m.frustumCulled = false; m.renderOrder = 5; return m;
}
// 溪水：贴着石头往下流，有白的水花
export function water(U, g) {
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { cloudMap: U.cloudMap, tick: U.tick, hazeCol: U.hazeCol, sunWay: U.sunWay },
    vertexShader: 'attribute float drop; varying vec2 u; varying vec3 w; varying float k; void main(){ u=uv; k=drop; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec2 u; varying vec3 w; varying float k; uniform sampler2D cloudMap; uniform float tick; uniform vec3 hazeCol,sunWay; void main(){ float sp=.10+.5*k; vec2 a=vec2(u.x*.5,u.y*.16+tick*sp), b=vec2(u.x*.9+.3,u.y*.31+tick*sp*1.5); float e=.02, h=texture2D(cloudMap,a).r+texture2D(cloudMap,b).r*.6; vec2 d=vec2(texture2D(cloudMap,a+vec2(e,0.)).r+texture2D(cloudMap,b+vec2(e,0.)).r*.6-h,texture2D(cloudMap,a+vec2(0.,e)).r+texture2D(cloudMap,b+vec2(0.,e)).r*.6-h);
      vec3 n=normalize(vec3(-d.x*2.2,1.,-d.y*2.2)), v=normalize(cameraPosition-w); float fr=.05+.95*pow(1.-max(0.,dot(n,v)),5.), sp2=pow(max(0.,dot(reflect(-v,n),sunWay)),120.); float foam=smoothstep(.80-.34*k,1.08-.3*k,h*.8+k*.3), edge=smoothstep(.98,.66,abs(u.x*2.-1.));
      vec3 c=mix(vec3(.045,.085,.065),hazeCol*.8,fr); c=mix(c,vec3(.74,.80,.78),foam*.75)+sp2*vec3(1.,.9,.7); gl_FragColor=vec4(c,edge*mix(.72,.95,max(fr,foam)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); m.name = 'water'; m.renderOrder = 3; return m;
}
export { noise, fbm };
