// 静山寺 · 嵩岳寺的光、雾、材质（#763）：秋天下午，太阳在西偏南、低，光从塔檐之间斜斜地过来；山谷里浮着一层薄雾。时刻、天气是设计。
// 材质的底子和佛光寺共用（foguang-look.js 的 look()）；瓦垄的贴图、水、雾片和径山寺共用（jingshansong-look.js）。
import * as T from '../vendor/three.module.min.js';
import { normalMap } from './normal-map.js';
import { look as base, textures as common } from './foguang-look.js';
import { tiles } from './jingshansong-look.js';
import { noise } from './foguang-kit.js';
import { atOnce } from './warm.js';
import { TOWER, SEVEN, DIPA, DINING, AMITA, LOU, TAN } from '../shared/songyue.js';

export { mist } from './jingshansong-look.js';
export const SUN = new T.Vector3(-.864, .438, .248).normalize();
const HAZE = 0xcac5b6, GLOW = 0xf7cf8e;

// ---------- 草木的一张图，四格：左下柏的鳞叶、右下远处的一棵柏、左上榆的叶（也做落叶）、右上枯草 ----------
function* greens() {
  const N = 512, H = N / 2, px = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) px.set([118, 118, 118, 0], i * 4);
  const dot = (cell, x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 2 || y < 2 || x > H - 3 || y > H - 3) return; c = Math.min(255, c); px.set([c, c, c, 255], (((cell >> 1) * H + y) * N + (cell & 1) * H + x) * 4); };
  const line = (cell, x, y, a, l, w, c0, c1, bend = 0) => { for (let t = 0; t < l; t += .6) { const k = t / l, q = a + bend * k, r = w * Math.sin(Math.PI * Math.min(1, .15 + k * .85)) ** .7; x += Math.cos(q) * .6; y += Math.sin(q) * .6; for (let d = -r; d <= r; d += .7) dot(cell, x - Math.sin(q) * d, y + Math.cos(q) * d, (c0 + (c1 - c0) * k) * (d > 0 ? 1.08 : .88)); } };
  for (let k = 0; k < 62; k++) { // 柏：一把把往上举的小扇，扇上分出短短的鳞枝
    const a0 = k * 2.39996, r = 88 * Math.sqrt((k + .5) / 62) * (.75 + .4 * noise(k, 3)), x0 = H / 2 + Math.cos(a0) * r, y0 = H / 2 - 12 + Math.sin(a0) * r * .92, up = Math.PI / 2 + Math.cos(a0) * -.75 + (noise(k, 9) - .5) * .9, l = 26 + 20 * noise(k * 1.3, 5), tone = 92 + 105 * noise(k * 1.7, 7);
    for (let i = 0; i < l; i += 3) { const x = x0 + Math.cos(up) * i, y = y0 + Math.sin(up) * i, s = i / l; for (const e of [-1, 1]) line(0, x, y, up + e * (.75 - .3 * s), (14 - 8 * s) * (.7 + .6 * noise(k * 3.1, i)), 1.7, tone * .72, tone * 1.2, -e * .3); } line(0, x0, y0, up, l + 5, 1.7, tone * .7, tone * 1.2); yield;
  }
  for (let y = 2; y < 120; y++) for (let x = -7; x <= 7; x++) if (Math.abs(x) < 7.5 - y * .04) dot(1, H / 2 + x, y, 58 + 14 * noise(x, y * .2));
  for (let k = 0; k < 420; k++) { // 远处一棵柏：上尖下宽、不很整齐，枝往上收
    const t = Math.min(1, k / 420 * .95 + .06 * noise(k * .71, 2.2)), y = 24 + t * 186, w = 74 * Math.sin(Math.PI * Math.min(1, .16 + (1 - t) * .72)) * (1 - t * .8) * (.80 + .5 * noise(t * 9, 4)), u = noise(k * 1.37, 6) * 2 - 1, tone = 70 + 95 * noise(k * 2.3, 1) + 25 * u; line(1, H / 2 + u * w, y, Math.PI / 2 - u * .55, 20 + 12 * noise(k, 8), 3.6, tone * .7, tone * 1.15); if (k % 20 === 0) yield;
  }
  for (let k = 0; k < 46; k++) { const a = k * 2.39996, r = 104 * Math.sqrt((k + .5) / 46), x = H / 2 + Math.cos(a) * r, y = H / 2 + Math.sin(a) * r, q = a + 2 * noise(k, 3), tone = 130 + 105 * noise(k * 1.9, 4); if (k % 3 === 0) line(2, H / 2 + Math.cos(a) * r * .3, H / 2 + Math.sin(a) * r * .3, a, r * .7, .8, 80, 90); line(2, x, y, q, 19 + 9 * noise(k, 7), 6.2, tone * .8, tone * 1.1, .3); if (k % 2) line(2, x, y, q + 2.2, 15 + 8 * noise(k, 11), 5.2, tone * .75, tone, -.3); }
  for (let k = 0; k < 60; k++) { const x0 = 70 + 116 * noise(k * 1.9, 2), lean = (x0 - 128) * 1.1 + (noise(k * 2.3, 7) - .5) * 70, l = (70 + 175 * noise(k * 1.1, 13)) * (1 - .55 * Math.abs(x0 - 128) / 58); for (let t = 0; t < 1; t += .004) { const c = 90 + 130 * t; for (let d = 0; d < 3.2 * (1 - t) + .6; d++) dot(3, x0 + lean * t * t + d, 2 + l * t, c); } }
  const t = new T.DataTexture(px, N, N); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export async function textures(pause = async () => {}) { const run = pause.run || (async (it) => atOnce(it)), t = await run(common()); t.leaf.dispose(); t.coffer.dispose(); t.cofferN.dispose(); delete t.coffer; delete t.cofferN; await pause(); [t.roof, t.roofN] = tiles(); await pause(); t.leaf = await run(greens()); await pause(); return t; }

// ---------- 檐下、殿里、塔里的明暗 ----------
const f3 = (v) => v.toFixed(3), hut = (h, y, eave, way) => { const side = h.face === 's' ? [h.hw, h.hd] : [h.hd, h.hw]; return `roofed(p-vec3(${f3(h.x)},${f3(y)},${f3(h.z)}),vec2(${f3(side[0])},${f3(side[1])}),2.6,${f3(eave)},vec2(${way}))`; };
const UNDER = `
float under(vec3 p){
  float r=length(p.xz); if(r<6.6){
    float a=(floor(atan(p.x,p.z)/.5235988+.5))*.5235988, d=dot(p.xz,vec2(sin(a),cos(a))), in_=${f3(TOWER.room)}+.06-max(0.,p.y-8.)*.085; // 十二边形的塔心室；往上收
    bool way=p.y<6.8&&d<5.24&&min(abs(p.x),abs(p.z))<.80;
    if(p.y>${f3(TOWER.base - .02)}&&(d<in_||way)){ float deep=smoothstep(5.2,2.,d), low=smoothstep(9.,.8,p.y), warm=.55*exp(-dot(p-vec3(.9,.9,-.25),p-vec3(.9,.9,-.25))*.16); return way&&d>2.7?mix(.62,.20,deep):.055+.13*low+warm; }
    return 1.;
  }
  if(p.z<-34.&&abs(p.x)<20.) return ${hut(AMITA, AMITA.y + AMITA.base, 7.2, '0.,1.')};
  if(p.x>20.) return p.z<-15.?roofed(p-vec3(${f3(LOU.x)},${f3(LOU.y)}+3.66*step(6.6,p.y),${f3(LOU.z)}),vec2(3.2,2.05),1.3,3.3,vec2(0.,1.)):${hut(SEVEN, SEVEN.base, 5.9, '-1.,0.')};
  if(p.x<-16.&&p.z<-18.&&p.z>-40.) return ${hut(DINING, DINING.y + DINING.base, 5.9, '0.,1.')};
  if(p.x<-20.&&p.z>-18.) return ${hut(DIPA, DIPA.base, 5.9, '1.,0.')};
  return 1.;
}`;
// 雾：谷底、远处一层薄的，一团一团；近处干净
const MIST = '{ float low=smoothstep(26.,-10.,vW.y+12.*(cloudAt(vW,.0045)-.5)), far=1.-exp(-vFogDepth*vFogDepth*.00022); f=max(f,low*far*(.34+.52*cloudAt(vW+vec3(40.),.006))); }';
// 塔：砖灰黄，黄泥缝；外面一层旧白灰皮，局部剥落。近景、远景同一段，远了砖缝自己淡掉
const PEEL = (joint) => `float lum=dot(diffuseColor.rgb,vec3(.33,.45,.22)), ink=smoothstep(.030,.085,lum), up=normalize(vWN).y; vec3 b=mix(diffuseColor.rgb,lum*vec3(1.24,1.,.70),.62)*1.02;
  float c1=cloudAt(vW,.055), c2=cloudAt(vW,.27), c3=cloudAt(vW,1.35), run=texture2D(cloudMap,vec2((vW.x+vW.z)*.42,vW.y*.035)).r; b*=(.70+.52*c2)*(.86+.28*c3); ${joint}
  float hold=c2*.50+c1*.30+c3*.20+.035*smoothstep(12.,2.,vW.y)-.10*smoothstep(.55,.95,abs(up)), lime=smoothstep(.485,.515,hold)*ink*(1.-smoothstep(.72,.95,up)), rim=smoothstep(.455,.485,hold)*(1.-lime)*ink;
  vec3 w=vec3(.60,.555,.455)*(.80+.30*c3)*clamp(lum/.26,.45,1.22); w=mix(w,w*vec3(.70,.66,.58),smoothstep(.46,.74,run)*.8); w=mix(w,vec3(.33,.30,.22),smoothstep(.60,.76,cloudAt(vW+vec3(9.),.6))*.35);
  b*=1.-.26*rim; b=mix(b,w,lime*.93); b=mix(b,vec3(.17,.165,.10),smoothstep(.5,.95,up)*smoothstep(.40,.62,c2)*.45); diffuseColor.rgb=mix(diffuseColor.rgb*.8,b,ink);`;
const JOINT = 'vec2 q=vMapUv/vec2(.32,.079), fw=fwidth(q); q.x+=mod(floor(q.y),2.)*.5; vec2 d=abs(fract(q)-.5), jn=smoothstep(vec2(.478,.44)-fw*.52,vec2(.48,.461)+fw*.52,d); float one=fract(sin(dot(floor(q),vec2(12.9,78.2)))*43758.5), near_=1.-smoothstep(.45,1.3,fw.y); b*=mix(1.,.76+.46*one-.40*max(jn.x,jn.y),near_*(1.-smoothstep(.5,.8,abs(up))));';
const AGE = {
  roof: 'float c1=cloudAt(vW,.06), c2=cloudAt(vW,.55), c3=cloudAt(vW,2.3); vec3 b=diffuseColor.rgb*vec3(1.05,1.,.92)*(.66+.62*c1)*(.84+.32*c2); b=mix(b,vec3(.20,.19,.10)*(.7+.7*c3),smoothstep(.54,.74,c2*.55+c1*.42)*.5); b=mix(b,vec3(.46,.33,.13),smoothstep(.66,.78,cloudAt(vW,3.3))*.35); diffuseColor.rgb=b;', // 瓦上有苔、落叶
  wood: 'float c1=cloudAt(vW,.16), c2=cloudAt(vW,.83), st=texture2D(cloudMap,vec2((vW.x+vW.z)*1.9,vW.y*.09)).r; vec3 b=diffuseColor.rgb; b=mix(b,vec3(dot(b,vec3(.40,.50,.26)))*vec3(1.28,1.,.80),.22+.58*smoothstep(.36,.74,c2*.4+c1*.34+st*.4)); b*=(.70+.58*c1)*(.84+.32*st); b=mix(b,vec3(.27,.25,.20),smoothstep(.45,.95,normalize(vWN).y)*(.2+.35*c2)); diffuseColor.rgb=b;',
  wall: 'float c1=cloudAt(vW,.10), c2=cloudAt(vW,.46), c3=cloudAt(vW,2.2); vec3 b=diffuseColor.rgb*(.80+.30*c1)*(.90+.18*c2); float drip=texture2D(cloudMap,vec2((vW.x+vW.z)*.36,vW.y*.04)).r; b=mix(b,b*vec3(.68,.64,.56),smoothstep(.50,.80,drip)*.6); b=mix(b,vec3(.43,.35,.23),smoothstep(.64,.69,c2*.55+c3*.24+c1*.21)*.7); diffuseColor.rgb=b;',
  floor: 'float c1=cloudAt(vW,.07), c2=cloudAt(vW,.45), c3=cloudAt(vW,1.7); vec3 b=diffuseColor.rgb*(.74+.46*c1)*(.84+.32*c2); b=mix(b,vec3(.40,.33,.20),smoothstep(.54,.72,c2*.6+c3*.4)*.35); diffuseColor.rgb=b;',
  // 山地：干草、踩实的黄土、一片片落叶
  earth: `float c1=cloudAt(vW,.045), c2=cloudAt(vW,.33), c3=cloudAt(vW,1.9), ny=normalize(vWN).y, up=smoothstep(.70,.95,ny); vec3 face=abs(normalize(vWN)); float rough_=mix(texture2D(cloudMap,vW.xy*vec2(1.3,1.1)).r*.6+texture2D(cloudMap,vW.xy*4.7).r*.4,texture2D(cloudMap,vW.zy*vec2(1.3,1.1)).r*.6+texture2D(cloudMap,vW.zy*4.7).r*.4,step(face.z,face.x)); diffuseColor.rgb=mix(vColor.rgb*(.30+1.35*rough_),diffuseColor.rgb,smoothstep(.70,.92,ny));
    float near_=1.-smoothstep(45.,95.,length(vW.xz)); diffuseColor.rgb*=(.60+.68*c1)*(.80+.40*c2); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.115,.130,.070),vec3(.215,.205,.110),near_)*(.55+.9*c3),smoothstep(.46,.64,c2*.5+c1*.3+c3*.22)*.62*up); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.34,.09)*(.7+.6*c3),smoothstep(.62,.71,cloudAt(vW,3.7)*.7+c2*.32)*.55*up*near_);`,
  iron: 'float c1=cloudAt(vW,1.1), c2=cloudAt(vW,4.3), c3=cloudAt(vW,15.); float rust=smoothstep(.50,.62,c1*.45+c2*.35+c3*.2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.225,.085,.034),rust*.85)*(.62+.72*c3);', // 旧铁上的锈
  lattice: 'vec2 g=vMapUv, w=max(fwidth(g),vec2(1e-4)); float f=abs(fract(g.x)-.5), s=mix(smoothstep(.17-w.x,.17+w.x,f),.62,clamp(w.x*1.7-.4,0.,1.)), c1=cloudAt(vW,.9); diffuseColor.rgb=mix(vec3(.055,.042,.030),vec3(.24,.185,.13)*(.7+.6*c1),s);', // 直棂窗
  tower: PEEL(JOINT), far: PEEL(''),
};
// 叶片不要反光：法线是照树冠的圆定的，迎着太阳看会擦着边亮成一片白
const matte = (m) => { const on = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { on.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular=vec3(0.);'); }; m.customProgramCacheKey = () => key.call(m) + ',matte'; return m; };
export function materials(tex, U, low, atlas) {
  const bump = (k) => (low ? null : tex[k + 'N']), look = (kind, o) => base(U, { kind: 'plain', age: AGE[kind] || null, under: UNDER, haze: MIST, name: 'songyue-' + kind, ...o });
  return {
    tower: look('tower', { map: tex.cloud, scale: 1, detail: .18, rough: .94, side: T.DoubleSide }), far: look('far', { map: atlas, alpha: .01, rough: .94, side: T.DoubleSide }),
    wood: look('wood', { map: tex.wood, normal: bump('wood'), scale: .8, bump: .6, rough: .82, detail: .85 }), roof: look('roof', { map: tex.roof, normal: tex.roofN, scale: 1.25, bump: 1, rough: .88, detail: .9, occ: false }), wall: look('wall', { map: tex.cloud, normal: bump('cloud'), scale: .5, bump: .35, rough: .95, detail: .15 }),
    stone: look('stone', { kind: 'stone', map: tex.cloud, normal: bump('cloud'), scale: .9, rough: .93, detail: .45 }), brick: look('brick', { kind: 'brick', map: tex.brick || tex.cloud, normal: bump('brick'), scale: .62, bump: .35, detail: .5, rough: .95 }), floor: look('floor', { map: tex.tile, normal: bump('tile'), scale: 1 / 1.4, bump: .5, rough: .9, detail: .85 }),
    lattice: look('lattice', { map: tex.cloud, rough: .85, detail: 0, side: T.DoubleSide }), earth: look('earth', { map: tex.ground || tex.cloud, normal: bump('ground'), scale: .47, bump: .3, rough: .97, occ: false, detail: .5 }), rock: look('rock', { kind: 'stone', map: tex.paving || tex.cloud, normal: bump('paving'), scale: .3, bump: 1.4, rough: .97, occ: false }),
    iron: look('iron', { map: tex.cloud, normal: bump('cloud'), scale: 1.6, bump: .4, rough: .78, detail: .3 }), leaf: matte(look('leaf', { map: tex.leaf, alpha: .4, rough: .9, occ: false, side: T.DoubleSide })),
  };
}
export function uniforms(tex) { return { cloudMap: { value: tex.cloud }, ambK: { value: 1 }, sunWay: { value: SUN }, hazeCol: { value: new T.Color(HAZE) }, glowCol: { value: new T.Color(GLOW) }, tick: { value: 0 } }; }
export const fog = () => new T.FogExp2(HAZE, .0052);

// 天：西边低处金黄，往上淡青；北面太室山三层，一层比一层淡，石骨一条条竖着，向西的一面受光
export function sky(U) {
  const m = new T.Mesh(new T.SphereGeometry(320, 32, 18), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { cloudMap: U.cloudMap, sunWay: U.sunWay, hazeCol: U.hazeCol, glowCol: U.glowCol },
    vertexShader: 'varying vec3 r; void main(){ r=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 r; uniform sampler2D cloudMap; uniform vec3 sunWay,hazeCol,glowCol; float n1(float x,float y){ return textureLod(cloudMap,vec2(x,y),0.).r; }
      void main(){ vec3 v=normalize(r); float h=v.y, s=max(0.,dot(v,sunWay)), warm=pow(s*.5+.5,4.); vec3 low=mix(hazeCol*1.14,glowCol*1.16,warm), c=mix(low,vec3(.52,.62,.66),smoothstep(.02,.42,h)); c=mix(c,vec3(.23,.38,.53),smoothstep(.30,1.,h));
        vec2 q=v.xz/(max(h,.03)+.24); float cl=texture2D(cloudMap,q*vec2(.06,.14)+.3).r*.6+texture2D(cloudMap,q*vec2(.17,.33)).r*.4; c=mix(c,mix(vec3(.88,.86,.83),vec3(1.12,.92,.66),warm),smoothstep(.47,.74,cl)*.62*smoothstep(.03,.22,h)); c+=vec3(1.,.76,.42)*(pow(s,420.)*3.+pow(s,16.)*.26);
        float az=atan(v.x,-v.z), a=az/6.28318; // 0 是正北
        for(int i=0;i<3;i++){ float k=float(i), north=exp(-pow(abs(az+.18-.22*k)/(1.15+.25*k),2.6)), big=n1(a*(5.+1.5*k)+k*.37+.1,.31), mid=n1(a*(17.+4.*k)+k*.7,.57), fine=n1(a*71.+k,.83);
          float top=mix(.05,.50-.115*k,north)*(.48+.62*big)+(.060*mid+.012*fine-.03)*(.35+.65*north); float in_=smoothstep(.0022,-.0012,h-top); if(in_<=0.) continue;
          float rib=texture2D(cloudMap,vec2(a*34.+k*.3+h*.9,h*1.3)).r*.6+texture2D(cloudMap,vec2(a*92.-h*2.,h*3.1+k)).r*.4, lit=smoothstep(.40,.66,rib+.10*v.x*-1.), deep=smoothstep(top-.22,top,h);
          vec3 rock=mix(vec3(.17,.185,.165),vec3(.47,.385,.265),lit*(.35+.65*deep)); rock=mix(rock,vec3(.14,.165,.105),smoothstep(.75,.2,deep)*.6); rock=mix(rock,low*.95,mix(.60,.18,k*.5)); rock=mix(low*1.02,rock,.18+.82*smoothstep(.0,.62,deep)); c=mix(c,rock,in_); }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.name = 'sky'; m.frustumCulled = false; m.renderOrder = 3; return m;
}

export function water(U, g) { // 池面照平面的位置起纹，瀑、溪顺着往下流；瀑是一整片流动的水，不是一条条硬带
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { cloudMap: U.cloudMap, tick: U.tick, hazeCol: U.hazeCol, sunWay: U.sunWay },
    vertexShader: 'attribute float drop; varying vec2 u; varying vec3 w; varying float k; void main(){ u=uv; k=drop; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec2 u; varying vec3 w; varying float k; uniform sampler2D cloudMap; uniform float tick; uniform vec3 hazeCol,sunWay; float n2(vec2 p){ return texture2D(cloudMap,p).r; }
      void main(){ float still=1.-smoothstep(.0,.05,k), sp=.10+.55*k; vec2 a=mix(vec2(u.x*.5,u.y*.16-tick*sp),w.xz*.21+tick*vec2(.007,.004),still), b=mix(vec2(u.x*.9+.3,u.y*.31-tick*sp*1.5),w.zx*.37-tick*vec2(.005,.008),still); float e=.02, h=n2(a)+n2(b)*.6; vec2 d=vec2(n2(a+vec2(e,0.))+n2(b+vec2(e,0.))*.6-h,n2(a+vec2(0.,e))+n2(b+vec2(0.,e))*.6-h)*mix(1.,.45,still);
        vec3 n=normalize(vec3(-d.x*2.2,1.,-d.y*2.2)), v=normalize(cameraPosition-w); float fr=.05+.95*pow(1.-max(0.,dot(n,v)),5.), sp2=pow(max(0.,dot(reflect(-v,n),sunWay)),120.)*(1.-k);
        float edge=smoothstep(.98,.66,abs(u.x*2.-1.)), fall=smoothstep(.55,.95,k), thread=n2(vec2(u.x*2.3+.1*sin(u.y*2.),u.y*.10-tick*.75))*.6+n2(vec2(u.x*5.1,u.y*.23-tick*1.25))*.4, foam=mix(smoothstep(.80-.34*k,1.08-.3*k,h*.8+k*.3),smoothstep(.26,.66,thread),fall);
        float splash=fall<.01?smoothstep(1.5,.3,distance(w.xz,vec2(${TAN.x.toFixed(2)},${(TAN.z + .55).toFixed(2)})))*step(w.y,.5)*step(.0,w.y)*smoothstep(.34,.62,n2(w.xz*.9+tick*vec2(.09,.16))*.6+n2(w.xz*2.3-tick*.2)*.4):0.; foam=max(foam,splash);
        vec3 c=mix(vec3(.045,.095,.075),hazeCol*.8,fr); c=mix(c,mix(vec3(.74,.80,.78),vec3(.90,.92,.88),fall),foam*mix(.75,.92,fall))+sp2*vec3(1.,.9,.7); gl_FragColor=vec4(c,edge*mix(mix(.72,.95,max(fr,foam)),.42+.55*foam,fall));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.name = 'water'; m.renderOrder = 3; return m;
}
// 光：塔檐之间漏过来的一片片，和塔心室里从西面券门进来的一束。sheets：[起点, 边（光片的高或宽）, 长, 多亮]
export function shafts(U, sheets) {
  const p = [], u = [], k = [], d = SUN.clone().negate(), v = new T.Vector3(); for (const [a, e, l, s] of sheets) for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { v.set(...a).addScaledVector(d, l * i).add(new T.Vector3(...e).multiplyScalar(j - .5)); p.push(v.x, v.y, v.z); u.push(i, j); k.push(s); }
  const g = new T.BufferGeometry(), f = (x, n) => new T.Float32BufferAttribute(x, n); g.setAttribute('position', f(p, 3)); g.setAttribute('uv', f(u, 2)); g.setAttribute('power', f(k, 1));
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { cloudMap: U.cloudMap, tick: U.tick, glowCol: U.glowCol },
    vertexShader: 'attribute float power; varying vec2 q; varying vec3 w; varying float k; void main(){ q=uv; w=position; k=power; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; varying vec3 w; varying float k; uniform sampler2D cloudMap; uniform float tick; uniform vec3 glowCol; void main(){ float e=smoothstep(0.,.34,q.y)*smoothstep(1.,.66,q.y), l=smoothstep(0.,.06,q.x)*pow(1.-q.x,1.4), n=texture2D(cloudMap,w.xz*.11+vec2(w.y*.07+tick*.004,tick*.003)).r*.65+texture2D(cloudMap,w.zy*.31-tick*.006).r*.35; gl_FragColor=vec4(glowCol*k*e*l*(.35+1.3*n)*smoothstep(.5,2.4,distance(cameraPosition,w))*(1.-.8*smoothstep(.04,.26,normalize(w-cameraPosition).y)),1.);
      #include <colorspace_fragment>
    }` })); m.name = 'shafts'; m.frustumCulled = false; m.renderOrder = 6; return m;
}
