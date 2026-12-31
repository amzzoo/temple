// 静山寺 · 龙宫的海：水色、光、海面、光柱、焦散、鱼、浮光。依据和取舍见 docs/sutra/places/naga.md。
// 全部在物体自己的着色器里算，不用后期处理，也不用场景的灯：
//   水色只看「往这个方向望出去有多深」（seaTone），天幕、雾、金的反光用同一个式子，所以远处的东西正好化进背景里；
//   阳光往下走先丢红、再丢绿（sunk），越深越蓝；殿、灯、宝珠自己发光，雾只遮一半。
import * as T from '../vendor/three.module.min.js';
import { atOnce } from './warm.js';
import { SUNLIT } from './grounded.js';
import { CONTACT } from './ground-shadow.js';
import { finishTexture, fineTexture, CAST_GLSL, DETAIL_GLSL } from './finish.js';
import { SEA, FLOOR, HALL, REST, STAIRS, DECKS, CITY, AVENUE, PLAZA, CORAL, PEARLS, KIOSK } from '../shared/naga.js';

export const KEY = new T.Vector3(.64, .70, .24).normalize(); // 水底的主光（#787）：从右前方的水面斜着下来，比天上的太阳低，影子拖得出来，大殿的正面也照得到
export const SUN = new T.Vector3(.3, .84, -.45).normalize(); // 太阳在前面高处：往下走时迎着光
const f = (v) => (v < 0 ? `(${v.toFixed(3)})` : v.toFixed(3)), v3 = (...a) => `vec3(${a.map(f).join()})`;

// ---------- 贴图：都在程序里算 ----------
const texture = (px, n, repeat) => {
  const t = new T.DataTexture(px, n, n, T.RedFormat); t.magFilter = T.LinearFilter; t.minFilter = repeat ? T.LinearMipmapLinearFilter : T.LinearFilter; t.generateMipmaps = !!repeat;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; return t;
};
// 波纹：很多道方向、长短不同的波叠起来，四边接得上。RG 是坡度，B 是高低；一次取贴图就有坡度，远处照 mipmap 自己变平
export function waveTexture(n = 128) { return atOnce(waves(n)); }
function* waves(n) {
  const slope = new Float32Array(n * n * 2), high = new Float32Array(n * n), crest = [], lean = []; let seed = 17; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, e = Math.exp(1.3 * (Math.sin(a) - 1)); crest.push(e); lean.push(1.3 * Math.cos(a) * e); } // 波峰尖、波谷平
  for (let l = 0; l < 26; l++) {
    if (l % 6 === 5) yield;
    const k = 2 + 20 * (l / 25) ** 1.5, a = (rnd() - .5) * 2.5 + (l % 5 ? 0 : 1.6), i = Math.round(Math.cos(a) * k), j = Math.round(Math.sin(a) * k), o = Math.floor(rnd() * n), amp = 1 / Math.hypot(i, j) ** 1.15;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = (((i * x + j * y + o) % n) + n) % n, c = x + y * n, d = lean[q] * amp; high[c] += crest[q] * amp; slope[c * 2] += d * i; slope[c * 2 + 1] += d * j; }
  }
  let lo = 1e9, hi = -1e9, sq = 0; for (const v of high) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (const v of slope) sq += v * v; const k = .3 / Math.sqrt(sq / slope.length);
  const px = new Uint8Array(n * n * 4), byte = (v) => Math.max(0, Math.min(255, Math.round(v))); for (let i = 0; i < n * n; i++) px.set([byte(127.5 + slope[i * 2] * k * 127.5), byte(127.5 + slope[i * 2 + 1] * k * 127.5), byte((high[i] - lo) / (hi - lo) * 255), 255], i * 4);
  const t = new T.DataTexture(px, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}
export function* textures() { // 每 yield 一次可以让出（warm.js 的 pacer）
  let seed = 91; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const n = 256, v = new Float32Array(n * n), px = new Uint8Array(n * n), s = (t) => t * t * (3 - 2 * t);
  for (let cell = 64, amp = .5; cell >= 2; cell /= 2, amp *= .56) {
    yield;
    const m = n / cell, grid = Float32Array.from({ length: m * m }, rnd), q = (i, j) => grid[(i % m) + (j % m) * m];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = Math.floor(x / cell), b = Math.floor(y / cell), u = s(x / cell - a), w = s(y / cell - b); v[x + y * n] += amp * ((q(a, b) * (1 - u) + q(a + 1, b) * u) * (1 - w) + (q(a, b + 1) * (1 - u) + q(a + 1, b + 1) * u) * w); }
  }
  for (let i = 0; i < px.length; i++) px[i] = Math.min(255, v[i] * 225);
  // 焦散：几层互相推着走的波，亮线是波聚在一起的地方；四边接得上
  const c = new Uint8Array(n * n), TAU = Math.PI * 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!x && y % 8 === 0) yield;
    const p = x / n * TAU - 250, q = y / n * TAU - 250; let i = p, j = q, k = 1;
    for (let l = 0; l < 5; l++) { const t = 11.5 * (1 - 3.5 / (l + 1)), a = p + Math.cos(t - i) + Math.sin(t + j), b = q + Math.sin(t - j) + Math.cos(t + i); i = a; j = b; k += 1 / Math.hypot(p / (Math.sin(i + t) / .005), q / (Math.cos(j + t) / .005)); }
    c[x + y * n] = 255 * Math.min(1, Math.abs(1.17 - (k / 5) ** 1.4) ** 8);
  }
  const d = new Uint8Array(64 * 64); for (let i = 0; i < d.length; i++) d[i] = 255 * Math.max(0, 1 - Math.hypot(i % 64 - 31.5, Math.floor(i / 64) - 31.5) / 32) ** 2.4;
  yield; return { noise: texture(px, n, true), caustic: texture(c, n, true), dot: texture(d, 64), wave: yield* waves(128) };
}

// ---------- 海面：别处的海也可以用（怎么接见 docs/sutra/places/naga.md「海面怎么共用」） ----------
// 着色器里要先有：uniform sampler2D wave, grain; uniform float clock; 和 vec3 skyTone(vec3 方向)（那里的天色）。
//   seaSlope(地点)            两个方向的坡度，会动
//   seaTop(地点, 水深, 另加的坡度) 从水面上看：颜色和不透明的程度。浅处看得见底，深处是一整片水
//   farSea(方向)              很远的海，接到天边；天幕在水平线以下也用它，海和天才有一条线
export const SEA_SKIN = `
const vec3 GLINT=${v3(...new T.Vector3(.16, .40, -.9).normalize().toArray())};
vec2 seaSlope(vec2 p){
  vec2 s=(texture2D(wave,p*.094+clock*vec2(.017,.026)).rg-.5)*1.15+(texture2D(wave,vec2(p.y,-p.x)*.037-clock*vec2(.011,.006)).gr-.5)*vec2(-1.,1.)*1.1;
  #ifndef SEA_LOW
  s+=(texture2D(wave,p*.31+clock*vec2(-.055,.07)).rg-.5)*.75;
  #endif
  return s; }
vec3 seaDepths(float d){ vec3 c=mix(${v3(.15, .52, .49)},${v3(.030, .235, .30)},smoothstep(0.,3.2,d)); return mix(c,${v3(.008, .085, .165)},smoothstep(2.5,14.,d)); }
vec3 farSea(vec3 d){ return mix(${v3(.075, .225, .29)},skyTone(normalize(vec3(d.x,.10,d.z))),.16+.30*exp(min(d.y,0.)*26.)); }
vec4 seaTop(vec3 p,float deep,vec2 more){
  vec3 e=p-cameraPosition; float L=length(e); vec3 d=e/L; vec2 s=seaSlope(p.xz)+more; vec3 N=normalize(vec3(-s.x,1.6,-s.y)), R=reflect(d,N);
  float rim=1.-max(dot(-d,N),0.), fr=.02+.56*rim*rim*rim*rim, up=abs(R.y)*.85+.13; // 远处的浪也有坡，映的是高一点的天，不全是天边的颜色
  float swell=texture2D(wave,p.xz*.037+.2-clock*.006).b;
  vec3 c=seaDepths(deep)*(.72+.56*swell)+${v3(.04, .20, .17)}*smoothstep(.45,.95,swell)*(1.-rim*.5);
  c=mix(c,skyTone(normalize(vec3(R.x,up,R.z))),fr);
  float g=max(dot(normalize(vec3(R.x,abs(R.y),R.z)),GLINT),0.), spark=pow(g,70.)*1.05+pow(g,9.)*.12; c+=vec3(1.,.84,.60)*spark;
  float al=mix(.30,.985,1.-exp(-max(deep,0.)*1.9)); al=max(al,clamp(fr*1.25+spark,0.,1.));
  // 岸边：一道道推上来的白沫
  float n=texture2D(grain,p.xz*.11+clock*vec2(.011,.007)).r, n2=texture2D(grain,p.xz*.53-clock*.016).r, edge=deep+(n-.5)*.7+.10*sin(clock*.7+n*5.);
  float foam=(1.-smoothstep(.02,.34,edge))*smoothstep(.30,.52,n2)+(1.-smoothstep(.0,.13,abs(edge-.62)))*smoothstep(.46,.62,n2)*.55; c=mix(c,vec3(.90,.95,.92),min(foam,1.)*.85); al=max(al,min(foam,1.)*.8);
  float away=1.-exp(-pow(L*.0068,2.)); return vec4(mix(c,farSea(d),away),mix(al,1.,away)); }`;

// ---------- 共用的水和光 ----------
export const WATER = `
const float SEA=${f(SEA)}; const vec3 SUN=${v3(...SUN.toArray())};
vec3 depthTone(float d){ d=max(d,0.); vec3 c=mix(${v3(.13, .47, .48)},${v3(.022, .185, .275)},smoothstep(0.,11.,d)); c=mix(c,${v3(.004, .058, .165)},smoothstep(6.,34.,d)); return mix(c,${v3(.002, .022, .078)},smoothstep(36.,84.,d)); }
vec3 seaTone(vec3 d,float y){ float deep=SEA-y; vec3 c=depthTone(deep-d.y*(d.y>0.?30.:34.)); float s=max(dot(d,SUN),0.); return c+${v3(.35, .75, .72)}*(pow(s,7.)*.22+pow(s,2.)*.04)*exp(-deep*.028); }
vec3 skyTone(vec3 d){ float h=max(d.y,0.); vec3 c=mix(${v3(1.0, .66, .40)},${v3(.56, .66, .66)},smoothstep(0.,.20,h)); c=mix(c,${v3(.10, .30, .48)},smoothstep(.10,.62,h)); float s=max(dot(d,SUN),0.); return c+${v3(1, .82, .55)}*(pow(s,9.)*.35+pow(s,300.)*3.); }
// 从镜头看过去要穿过多少水，就化进多少水色；自己发光的（lamp）只化一半
vec3 veil(vec3 c,vec3 p,float lamp){
  vec3 e=p-cameraPosition; float L=length(e); vec3 d=e/L; float y=cameraPosition.y, over=y-SEA, under=SEA-p.y;
  if(over<=0.) return mix(c,seaTone(d,y),(1.-exp(-pow(L*.0050,1.5)))*(1.-.45*lamp));
  if(under>0.){ float u=L*under/(over+under); return mix(c,depthTone(under*.8),(1.-exp(-pow(u*.0070,1.4)))*(1.-.6*lamp)); }
  return mix(c,skyTone(d),1.-exp(-pow(L*.0052,2.)));
}`;
// 城里的光分布：灯、窗、珊瑚园、明珠庭的光，和一座座脚下的暗，建场景时画进一张从上往下看的图；着色器取一次就有，灯再多也不加算式
export const POOL = Object.freeze({ x: -112, z: -318, w: 224, d: 240, n: 256 });
export function pools(lights, blocks) { // lights: [x, z, 半径, r, g, b]；blocks: 共享地图里挡路的每一样
  const { x: X, z: Z, w: W, d: D, n } = POOL, rgb = new Float32Array(n * n * 3), dark = new Float32Array(n * n).fill(1), px = new Uint8Array(n * n * 4), sx = W / n, sz = D / n;
  const each = (x0, x1, z0, z1, fn) => { for (let j = Math.max(1, Math.floor((z0 - Z) / sz)); j < Math.min(n - 1, (z1 - Z) / sz); j++) for (let i = Math.max(1, Math.floor((x0 - X) / sx)); i < Math.min(n - 1, (x1 - X) / sx); i++) fn(i + j * n, X + (i + .5) * sx, Z + (j + .5) * sz); };
  for (const [x, z, r, ...c] of lights) each(x - r, x + r, z - r, z + r, (o, a, b) => { const k = Math.max(0, 1 - ((a - x) ** 2 + (b - z) ** 2) / (r * r)) ** 2.4; for (let q = 0; q < 3; q++) rgb[o * 3 + q] += c[q] * k; });
  for (const poly of Object.values(blocks)) {
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, round = poly.length > 6, r = (x1 - x0) / 2, big = Math.min(3, Math.min(x1 - x0, z1 - z0) * .8 + .5);
    each(x0 - 6, x1 + 6, z0 - 6, z1 + 6, (o, a, b) => { const d = round ? Math.max(0, Math.hypot(a - cx, b - cz) - r) : Math.hypot(Math.max(0, x0 - a, a - x1), Math.max(0, z0 - b, b - z1)); dark[o] *= 1 - .52 * Math.exp(-d / (.5 + big * .55)); });
  }
  for (let i = 0; i < n * n; i++) { for (let q = 0; q < 3; q++) px[i * 4 + q] = Math.min(255, Math.sqrt(rgb[i * 3 + q] / 4) * 255 + .5); px[i * 4 + 3] = Math.max(60, dark[i] * 255); }
  const t = new T.DataTexture(px, n, n); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
// 光分两步，照样子不变、少算（#762，量法见 docs/sutra/places/naga.md「变快」）：
//   place(p)：只看站在哪里的——水有多深、殿里殿外、大殿照出来多少。立体的东西在顶点上算，三角形中间内插；地是一大张，在像素上算
//   lit(…)：要看法线、花纹、镜头的，在像素上算。指数、幂用乘法代替（^24、^7 是连乘，远近的衰减是平方的平方）
export const LIGHT = `
uniform float clock;
#ifndef AT_VERTEX
uniform sampler2D grain,caus,pool; uniform vec4 tune,mood;${SUNLIT}
const vec3 KEY=${v3(...KEY.toArray())}; // mood：主光、天光、灯光、水波光斑各多强
#endif
struct Place { vec4 fire; vec4 way; }; // fire：大殿照过来的（殿外是正面圆拱里的，殿里是天井和师子座那边的），方向乘强弱、强弱；way：湿、灯光往上多淡、反光里的太阳、殿里
float p4(float x){ x*=x; return x*x; }
vec3 fade(vec3 a){ return 1.-a*(1.-a*(.5-a*.15)); } // exp(-a)，a 不到 .7
float inBox(vec3 p,vec3 c,vec3 h){ vec3 q=abs(p-c)-h; return 1.-smoothstep(-.7,.5,max(q.x,max(q.y,q.z))); }
float indoors(vec3 p){ return max(inBox(p,vec3(0.,${f(FLOOR + 7.4)},${f(HALL.z)}),vec3(28.,5.2,19.6)),inBox(p,vec3(0.,${f(FLOOR + 14)},${f(HALL.z)}),vec3(12.9,7.,13.9))); }
Place place(vec3 p){
  Place s; float d=max(0.,SEA-p.y), wet=smoothstep(0.,.3,d), in_=indoors(p);
  s.way=vec4((1.-wet)*(1.-smoothstep(.05,.42,p.y-SEA)),exp(-max(p.y-${f(FLOOR + 5)},0.)*.11)*(1.-.75*in_)*step(p.y,${f(FLOOR + 40)}),exp(-d*.028),in_);
  vec3 e=vec3(0.,${f(FLOOR + 8)},${f(HALL.z + 21)})-p; e.x-=clamp(e.x,-16.,16.); float r2=dot(e,e), k=wet/(1.+r2*.0042); vec4 door=vec4(e*(k*.70/sqrt(r2+.01)),k*.30);
  e=vec3(0.,${f(FLOOR + 12)},${f(HALL.z - 7)})-p; r2=dot(e,e); k=.32+1.1/(1.+r2*.0045); s.fire=mix(door,vec4(e*(k*.58/sqrt(r2+.01)),k*.42),in_); return s;
}
#ifndef AT_VERTEX
float ripple(vec2 q){ return min(texture2D(caus,q*.085+clock*vec2(.011,.007)).r,texture2D(caus,vec2(q.y,-q.x)*.103-clock*vec2(.008,.012)+.37).r); }
vec4 pooled(vec2 p){ vec4 t=texture2D(pool,(p-${`vec2(${f(POOL.x)},${f(POOL.z)})`})/${`vec2(${f(POOL.w)},${f(POOL.d)})`}); return vec4(t.rgb*t.rgb*4.,t.a); }
// metal：金银照出周围的水光；gloss：琉璃、玉的亮面；glow：自己发光；V：往镜头的方向
vec3 lit(vec3 base,float metal,float gloss,float glow,vec3 N,vec3 V,vec3 p,vec3 pool_,Place s){
  float nv=max(dot(N,V),0.), up=N.y*.5+.5, d=max(0.,SEA-p.y), wet=smoothstep(0.,.3,d), inside=s.way.w, high=p.y-${f(FLOOR)}; vec3 sunk=fade(d*vec3(.010,.0125,.0085)); sunk.x=p4(sunk.x); vec3 deep=(.12+.80*sunk.x)*fade(d*vec3(.010,.006,0.)); vec3 R=2.*dot(N,V)*N-V;
  base*=1.-.35*s.way.x; gloss+=s.way.x*.5; // 水线上面一截是湿的
  float net=ripple(p.xz-${`vec2(${f(KEY.x / KEY.y)},${f(KEY.z / KEY.y)})`}*(p.y-SEA))*mix(.42*smoothstep(-.6,-.1,N.y),1.,smoothstep(-.1,.7,N.y))*wet*sunk.y*(1.-inside), sh=mix(1.,sunlit(p,N),tune.x); net*=sh*mood.w; // 水波的光斑只落在照得到的地方，影子才立得住
  vec3 L=mix(mix(${v3(.34, .30, .28)},${v3(.44, .54, .64)},up),mix(${v3(.06, .15, .22)},${v3(.34, .68, .74)},up)*deep*mood.y,wet); float ray=max(dot(N,mix(SUN,KEY,wet)),0.)*sh*(1.-inside);
  L+=mix(${v3(1.75, 1.5, 1.15)}*ray,(sunk*.55+.25)*${v3(1.12, 1.0, .84)}*(ray*mood.x)+${v3(.10, .33, .375)}*((1.-sh)*(1.-inside)*(.45+.55*up)),wet)+sunk*${v3(2.55, 3.91, 3.57)}*net;
  // 大殿的光从正面的圆拱里照出来，落在台、大道、门楼上；殿里从天井和师子座那边来；二重、三重的窗照亮下面的瓦
  vec3 warm=mix(${v3(2.5, 1.36, .54)},${v3(1.55, 1.08, .66)},inside)*(s.fire.w+max(dot(N,s.fire.xyz),0.))+pool_*((.62+.38*abs(N.y))*s.way.y); warm*=mix(mood.z,1.,inside);
  if(high>13.5&&high<30.){ vec2 w=abs(p.xz-vec2(0.,${f(HALL.z)})); warm+=${v3(1.3, .72, .28)}*((1.-inside)*.55*(p4(max(0.,1.-max(max(w.x-19.,w.y-13.5),0.)*.07))*smoothstep(13.5,15.,high)*(1.-smoothstep(19.,23.,high))+p4(max(0.,1.-max(max(w.x-12.5,w.y-8.),0.)*.08))*smoothstep(22.4,23.5,high)*(1.-smoothstep(27.,30.,high)))); }
  if(p.z>${f(STAIRS.z1 - 7)}&&p.z<${f(STAIRS.z0)}){ float x=abs(p.x), rail=min(abs(x-2.95),abs(x-7.75)); warm+=${v3(.62, .58, .42)}*(p4(max(0.,1.-rail*.2))*wet*smoothstep(${f(STAIRS.z1 - 7)},${f(STAIRS.z1 + 1)},p.z)); }
  L+=warm;
  float fres=(1.-nv); fres*=fres; fres*=fres; float g=texture2D(grain,R.xz*.9+p.xz*.12).r, sun=max(dot(R,SUN),0.), s2=sun*sun, s4=s2*s2, s8=s4*s4;
  vec3 env; if(wet<1.) env=mix(skyTone(R),depthTone(SEA-p.y-R.y*32.)*1.5+vec3(.05,.09,.10),wet); else env=(depthTone(SEA-p.y-R.y*32.)+${v3(.35, .75, .72)}*((s4*s2*sun*.22+s2*.04)*s.way.z))*1.5+vec3(.05,.09,.10);
  env=mix(env,mix(${v3(.5, .27, .10)},${v3(.95, .60, .28)},smoothstep(-.2,.6,R.y)*(.5+.8*g)),inside)+warm*(.35+.35*g);
  env+=${v3(3.2, 2.9, 2.3)}*sunk*(mix(.25,1.,sh)*(s8*s8*s8*mix(1.,.12,wet)+mix(.35,.16,wet)*s4*sun)*(.4+1.1*g)*(1.-inside));
  vec3 stone=base*L*.62+env*(gloss*(.035+.38*fres)*(1.-.6*inside)), gold=base*(mix(env,vec3(dot(env,vec3(.35,.45,.2))),.72)*.72+mix(L,vec3(dot(L,vec3(.35,.45,.2))),.6)*.30);
  float own=min(glow,1.), bead=glow>=.5?.42+.62*nv:1.; float low=p.y-${f(FLOOR)}, foot=low>-.5&&low<3.?1.-.5*tune.y*exp(-max(low,0.)*3.2)*(1.-abs(N.y)):1.; return mix(stone,gold,metal)*foot*(1.-.75*own)+base*(glow*1.25*bead); // 自己发光的：珠子中间亮、边上柔
}
#endif`;
export const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// 立体的东西从顶点传到像素的：place() 的结果、是哪一种宝、水色、离「镜头到人」那条线多远
const SOLID_OUT = 'varying vec3 wpos,vN,vC,vM; varying vec2 vU; varying vec4 vD,vW,vK,vFog; ';
// 会摇的叶子，长到水面就顺着水面漂。先画深度的那一遍（shade）也用这一段，两遍要一模一样
const MOVE = `vec4 q=instanceMatrix*vec4(position,1.);
        if(mat.x<0.){ float w=max(position.y,0.); w=w*w*.035+min(w,1.)*.055; q.xz+=w*vec2(sin(clock*.55+q.x*.35+position.y*.5),cos(clock*.43+q.z*.3+position.y*.4))+w*.3*sin(clock*1.25-position.y*1.1+q.z*.6); q.y=min(q.y,${f(SEA - .35)}-.15*fract(q.x*3.7)); }`;
// 镜头和访客之间的东西打成网点（照 near-far.js 的 PEEK）：离那条线的偏移是位置的一次式，在顶点上算好内插就是准的
const HOLE_VERT = 'vec3 ab=peek.xyz-cameraPosition, ap=wpos-cameraPosition; float along=dot(ap,ab)/dot(ab,ab); vHole=vec4(ap-ab*along,peek.w>.5?along:-1.); if(keep>1.5) vHole.w=-1.; else if(keep>.5&&peek.w>.5){ ap=(instanceMatrix*vec4(0.,.7,-1.6,1.)).xyz-cameraPosition; float k=clamp(dot(ap,ab)/dot(ab,ab),0.,.8); vHole=vec4(mix(.9,2.2,smoothstep(0.,.4,length(ap-ab*k)-2.4+1.4*k)),0.,0.,.5); }';
const HOLE = `if(vHole.w>0.&&vHole.w<.9){ float o=dot(vHole.xyz,vHole.xyz); if(o<4.63){ float g=1.05+1.1*fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))); if(o<g*g) discard; } }`;
// 认颜色是哪一种宝：和 finish.js 的 finSort、finTone 一样的条件
const KIND = `vec4 finKind(vec3 c){ float top=max(max(c.r,c.g),max(c.b,.001)), low=min(c.r,min(c.g,c.b))/top; vec3 q=c/top;
        float gold=step(.999,q.r)*smoothstep(.24,.36,q.g)*(1.-smoothstep(.2,.36,q.b)), silver=smoothstep(.0,.05,q.b-q.r)*step(.55,q.r)*(1.-smoothstep(.3,.45,q.b-q.r)), metal=max(gold,silver);
        return vec4(step(.999,q.b)*(1.-smoothstep(.2,.45,q.r)),step(.999,q.r)*(1.-smoothstep(.3,.6,low))*(1.-metal),smoothstep(.45,.75,low)*(1.-metal),metal); }
      vec4 fog(vec3 p){ // veil() 的颜色和浓淡，发光的在像素上再减
        vec3 e=p-cameraPosition; float L=length(e), y=cameraPosition.y, over=y-SEA, under=SEA-p.y; vec3 d=e/L;
        if(over<=0.) return vec4(seaTone(d,y),1.-exp(-pow(L*.0050,1.5)));
        if(under>0.) return vec4(depthTone(under*.8),1.-exp(-pow(L*under/(over+under)*.0070,1.4)));
        return vec4(skyTone(d),1.-exp(-pow(L*.0052,2.))); }
      `;
export function materials(tex, lowPower = false) {
  const U = { clock: { value: 0 }, peek: { value: new T.Vector4() }, grain: { value: tex.noise }, caus: { value: tex.caustic }, wave: { value: tex.wave }, wash: { value: new T.Vector2() }, finTex: { value: finishTexture() }, finFine: { value: fineTexture() }, trim: { value: tex.trim }, pool: { value: tex.pool }, tune: { value: new T.Vector4(1, 1, 1, 1) }, mood: { value: new T.Vector4(2.6, 1.05, .5, .55) }, feet: { value: tex.feet?.map ?? null }, feetAt: { value: tex.feet?.area ?? new T.Vector4(0, 0, 1, 1) }, ...tex.shade?.uniforms };
  // 殿、阶、城、栏楯、珊瑚、海草、礁石……全场一种（着色器只编译一次）：顶点颜色，mat = (金属, 亮面, 发光)，uv = 浮雕贴图上的位置
  //   mat.x < 0：会随水摇的叶子；mat.y 加 4：栏楯，挡在人前面就整段一起淡掉；加 8：宝阶，永远不淡；uv.y < 0：没有花纹；uv.y 从 2 到 3：金交露（金线结的网）
  // 三种：solid 只画正面（绝大多数）；thin 两面都画；cut 会挖洞，两面都画——金线网，和挡在镜头和人之间的几件（naga-cull.js 挑）。有 discard 的显卡不能先比深度再上色，慢得多
  const make = (cut, side) => new T.ShaderMaterial({
    uniforms: U, side, defines: cut ? { CUT: 1 } : {},
    vertexShader: `#define AT_VERTEX
      attribute vec3 color,mat; ${SOLID_OUT}
#ifdef CUT
varying vec4 vHole;
#endif
uniform vec4 peek; ${WATER}${LIGHT}
      void main(){ vC=color*instanceColor*(.88+.2*fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43.7)); float keep=floor(mat.y*.25); vM=vec3(mat.x,mat.y-4.*keep,mat.z); vU=uv; ${MOVE} // 一件和一件不同
        wpos=q.xyz; vN=mat3(instanceMatrix)*normal; Place s=place(wpos); vD=s.fire; vW=s.way;
        vK=finKind(vC); vFog=fog(wpos);
        #ifdef CUT
          ${HOLE_VERT}
        #endif
        gl_Position=projectionMatrix*viewMatrix*q; }`.replace('void main', `${KIND}void main`),
    fragmentShader: `${lowPower ? '#define FIN_LOW\n' : ''}${SOLID_OUT}
#ifdef CUT
varying vec4 vHole;
#endif
uniform sampler2D trim,finTex; vec3 finBend=vec3(0.); ${DETAIL_GLSL}
${CAST_GLSL}
${WATER}${LIGHT}
      void main(){
        #ifdef CUT
          ${HOLE}
        #endif
        vec3 E=cameraPosition-wpos, V=E*inversesqrt(dot(E,E)), N=normalize(vN), dx=dFdx(wpos), dy=dFdy(wpos); if(dot(N,V)<0.) N=-N;
        vec2 ux=dFdx(vU), uy=dFdy(vU), fuv=vec2(wpos.x+.6*wpos.y,wpos.z+.8*wpos.y); vec4 t=texture2D(trim,vU), a=texture2D(finTex,fuv*.137), b=a; float leaf=step(vM.x,-.5), metal=max(vM.x,0.), gloss=vM.y, glow=vM.z, gild=0., shade=1.; vec3 vc=vC;
        #ifndef FIN_LOW
          finFace=N; b=finDetail(wpos,step(.5,vK.w));
        #endif
        #ifdef CUT
        if(vU.y>1.5){ // 金交露：斜的金线、线头上的珠，下边一弯一弯
          vec2 g=vec2(vU.x*3.+(vU.y-2.)*1.5,vU.x*3.-(vU.y-2.)*1.5), h=abs(fract(g)-.5), o=fract(g+.5)-.5; float w=min(.055+length(ux)*2.,.2), v=vU.y-2., bead=dot(o,o);
          if(v>.62+.36*abs(sin(vU.x*3.14159))||(min(.5-h.x,.5-h.y)>w&&bead>.0289&&v>.05)) discard; if(bead<.0289){ vc=${v3(1, .93, .78)}; metal=0.; glow=.55; }
        } else
        #endif
        if(vU.y>=0.){ // 浮雕：法线、凹处的暗、包金
          float s=ux.x*uy.y-uy.x*ux.y; vec3 A=dx*uy.y-dy*ux.y, B=dy*ux.x-dx*uy.x; vec2 n=(t.xy*2.-1.)*(s<0.?-1.25:1.25);
          N=N*sqrt(max(.12,1.-dot(n,n)))+(A*n.x-B*n.y)*inversesqrt(max(dot(A,A),dot(B,B))+1e-12); shade=.25+.75*t.b; gild=t.a; float pane=step(.5,glow); shade*=1.-.45*pane*gild; glow*=(1.-gild)*t.b*(1.+.75*pane); // 透光的窗：玻璃亮，格子背着光
          metal=mix(metal,1.,gild); gloss=mix(gloss,1.,gild);
        }
        // 宝石的纹脉、金的细磨：和 finish.js 的 finTone 同一套，颜色是哪一种宝在顶点上先认好（vK：蓝、红、白、金银）
        float cloud=a.r, kind=max(vK.w,gild), vein=min(a.g*.75+b.g*.55*(1.-vK.w),1.); vec3 tone=vc*(.62+.72*cloud), bend=vec3(0.); float dust=0.;
        #ifndef FIN_LOW
          bend=finBend; dust=smoothstep(.152,.25,dot(b.ba*2.-1.,b.ba*2.-1.));
        #endif
        tone+=(tone*.9+max(vc.r,max(vc.g,vc.b))*.05)*(vein*.55*(1.-vK.z)); tone=mix(tone,vec3(.8,.52,.13),vK.x*dust*smoothstep(.3,.65,cloud)*.85); // 琉璃里的金星
        if(vK.y>0.) tone*=mix(1.,.72+.5*smoothstep(-.6,.6,sin(cloud*26.+fuv.y*1.2+b.r*3.)),vK.y*.75);                                    // 玛瑙、赤珠的层纹
        if(vK.z>0.) tone=mix(tone,vc*(.77+.33*cloud)*(1.-vein*vec3(.27,.18,.12))*(.93+.28*abs(fract(vec3(0.,.33,.67)+cloud*2.4+b.r*.64)-.5)),vK.z); // 砗磲、白玉：淡纹，一点虹光
        float rough=.16+.2*b.r+.1*vein;
        if(kind>.01){ float r_, top=max(vc.r,max(vc.g,vc.b)), warm=vK.w*(1.-vK.x)*step(vc.b,vc.r*.5); float whole=mix(.48,.80,smoothstep(.37,.43,vc.g/max(vc.r,.01))), op=mix(1.,max(clamp(top/whole,0.,1.),smoothstep(.5,.9,N.y)),warm*(1.-gild)); // whole：没压暗时多亮（深金、亮金照色相分，深金不当成凹处）；朝天的（金的阶道）不算凹处
          vec3 m=mix(mix(vc,mix(top,whole,.75)*vec3(.94,.45,.092),.85*warm),${v3(.74, .37, .078)},gild); // 金：凹处深褐、棱上磨亮（finish.js 的 castGold）；有浮雕的照浮雕的高低
          tone=mix(tone,castGold(m*.96,(vU.y>=0.?mix(b.r,t.b,.75):b.r)*mix(.25,1.,smoothstep(.25,.9,op)),cloud,r_),kind); rough=mix(rough,r_*.62,kind); }
        tone*=shade;
        N=normalize(N-bend*((.06+.2*metal)*(1.-leaf)));
        Place s; s.fire=vD; s.way=vW;
        vec3 c=lit(tone,metal,gloss*(1.3-1.6*rough),glow,N,V,wpos,pooled(wpos.xz).rgb,s);
        float rim=1.-max(dot(N,V),0.); c+=mix(mix(tone,vec3(1.,.62,.24)*max(vc.r,max(vc.g,vc.b)),vK.x*.6),vc*vec3(1.05,.8,.82),vK.z)*(rim*rim*(.35+.65*rim)*.16*gloss*(1.-metal)*(1.-leaf));
        if(leaf>.5){ float k=max(-dot(V,SUN),0.); c+=vC*${v3(.55, 1., .62)}*(vW.z*(.30+.9*k*k*k)*vC.g*1.6); } // 叶子薄，透光
        gl_FragColor=vec4(mix(c,vFog.rgb,vFog.a*(1.-.45*min(1.,glow*.8))),1.);${END}}`,
  }), solid = make(false, T.FrontSide), thin = make(false, T.DoubleSide), cut = make(true, T.DoubleSide);
  // 先画一遍深度（不上色、不算光）：大件先占好位置，后面被挡住的像素就不用算颜色。略往后推一点，正式那一遍才不会自己挡自己
  const depth = new T.ShaderMaterial({
    uniforms: U, side: T.FrontSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2,
    vertexShader: `attribute vec3 mat; uniform float clock; void main(){ ${MOVE} gl_Position=projectionMatrix*viewMatrix*q; }`,
    fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }',
  });
  return { U, solid, thin, cut, depth, ground: ground(U, lowPower) };
}

// ---------- 地：海边的石台、斜坡、海底的沙、海城的铺地、台上和殿里的地 ----------
const [, , SE] = DECKS;
function ground(U, low) {
  return new T.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 wpos,vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); wpos=w.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${low ? '#define FIN_LOW\n' : ''}varying vec3 wpos,vN; uniform sampler2D feet; uniform vec4 feetAt; ${WATER}${LIGHT}${CONTACT}
      float line(float d,float w){ float k=fwidth(d)+.001; return (1.-smoothstep(w-k,w+k,abs(d)))*min(1.,2.*w/k+.12); }
      float bloom(vec2 q,float r,float k){ float a=atan(q.y,q.x); return length(q)-r*(.74+.26*abs(cos(a*k))); }
      float rnd(vec2 i){ return fract(sin(dot(i,vec2(41.3,17.7)))*9173.3); }
      void main(){ vec3 N=normalize(vN), c; vec2 p=wpos.xz, a=abs(p); float n1=texture2D(grain,p*.017).r,n2=texture2D(grain,p*.09+.3).r,n3=texture2D(grain,p*.7).r, metal=0.,gloss=0.,glow=0.,foot=1.,high=wpos.y-${f(FLOOR)};
        #define GOLD(k) { float g=(k); c=mix(c,${v3(.92, .60, .20)},g); metal=max(metal,g*.9); }
        bool flat_=N.y>.995, town=flat_&&a.x<${f(CITY.half + 1.5)}&&p.y<${f(CITY.z0 + .5)}&&p.y>${f(CITY.z1 - 1.5)};
        if(town&&high>2.8){ // 大殿：紺琉璃地，紫磨黄金的线，大莲花；中间一条到师子座前的赤毯
          vec2 t=(p-vec2(0.,${f(HALL.z)}))/3.9, m=abs(fract(t+.5)-.5), fl=fract(t+.5)-.5; float h=rnd(floor(t+.5)); c=mix(${v3(.008, .045, .22)},${v3(.022, .11, .40)},n2*.7+h*.3); gloss=1.; c=mix(c,${v3(.05, .26, .36)},(1.-smoothstep(-.02,.02,bloom(fl,.36,4.)))*.7);
          GOLD(line(.5-max(m.x,m.y),.016)) GOLD(line(bloom(fl,.36,4.),.012)*.9) GOLD(line(bloom(fl,.17,4.),.010)*.9)
          float carpet=(1.-smoothstep(3.55,3.6,a.x))*step(${f(HALL.z - 8.2)},p.y); c=mix(c,${v3(.24, .024, .034)}*(.8+.5*n3),carpet); gloss*=1.-carpet*.9; metal*=1.-carpet; GOLD(line(a.x-3.35,.09)*step(${f(HALL.z - 8.2)},p.y)) GOLD(line(bloom(vec2(p.x,(fract(p.y/4.2)-.5)*4.2),1.5,4.),.05)*carpet*.8) GOLD(line(bloom(vec2(p.x,(fract(p.y/4.2)-.5)*4.2),.7,4.),.04)*carpet*.8)
        } else if(town&&high>.6){ // 大台、侧殿的台：砗磲白的方砖，一块块不同，金线勾莲花
          vec2 o=a.x>50.?vec2(${f(SE.x)},${f(SE.z)}):vec2(0.,${f(HALL.z)}), t=(vec2(a.x>50.?a.x:p.x,p.y)-o)/3.2, m=abs(fract(t+.5)-.5), fl=fract(t+.5)-.5; float h=rnd(floor(t+.5)), odd=mod(floor(t.x+.5)+floor(t.y+.5),2.);
          c=mix(${v3(.50, .52, .47)},${v3(.72, .68, .58)},h)*(.82+.3*n2); c=mix(c,a.x>50.?${v3(.38, .11, .11)}*(.8+.5*n2):${v3(.16, .36, .42)}*(.8+.5*n2),odd*.85); gloss=.7; c*=1.-.35*line(.5-max(m.x,m.y),.012); GOLD(line(bloom(fl,.34,4.),.012)*.85) GOLD(line(bloom(fl,.15,4.),.010)*.7)
        } else if(town){
          // 外面一圈是水纹铺地（一片片叠起来的弧），越靠近城墙沙越厚
          vec2 s=p/vec2(3.4,1.7); float row=floor(s.y), ring=0.; vec2 cell=vec2(0.);
          for(int i=0;i<3;i++){ float r=row+float(i); vec2 o=vec2(floor(s.x+.5*mod(r,2.))+.5-.5*mod(r,2.),r); float l=length((s-o)*vec2(1.,.5)); if(l<.5){ ring=l; cell=o; } }
          float h=rnd(cell); c=mix(${v3(.13, .31, .35)},${v3(.36, .50, .47)},h*.55+n1*.45); c*=.70+.62*ring; c=mix(c,${v3(.74, .72, .58)},line(ring-.46,.016)*.6); c=mix(c,${v3(.08, .22, .30)},line(ring-.3,.02)*.5); gloss=.4;
          float edge=min(${f(CITY.half)}-a.x,min(p.y-${f(CITY.z1)},${f(CITY.z0)}-p.y)), sandy=smoothstep(.50,.62,n1*.62+n2*.25+.34*(1.-smoothstep(4.,26.,edge))), dune=p.y*2.3+p.x*.6+n1*22.+n2*5.;
          c=mix(c,${v3(.62, .57, .43)}*(.86+.12*sin(dune)+.2*n3),sandy); gloss*=1.-sandy; N=normalize(N+sandy*vec3(.05,0.,.16)*cos(dune));
          // 路：到珊瑚园、明珠庭、侧殿、圆亭。白的石板，两边金线
          float ax=a.x, zc=p.y-${f(PLAZA.z)}, path=max(abs(zc)-2.4,max(${f(PLAZA.r - .5)}-ax,ax-${f(PEARLS.x - PEARLS.ring + 2)}));
          path=min(path,abs(length(vec2(ax-${f(PEARLS.x)},zc))-21.4)-2.3); path=min(path,max(abs(p.y+194.)-2.9,max(41.-ax,ax-60.))); path=min(path,max(abs(ax-66.)-2.,max(p.y+147.,-180.-p.y)));
          path=min(path,max(ax-3.6,max(-262.-p.y,p.y+232.))); path=min(path,abs(length(p-${`vec2(0.,${f(KIOSK.z)})`})-9.4)-2.4);
          float on=1.-smoothstep(-.03,.03,path); vec2 sl=abs(fract(p/2.1)-.5); c=mix(c,mix(${v3(.56, .60, .55)},${v3(.76, .71, .58)},rnd(floor(p/2.1)))*(.84+.25*n3)*(1.-.35*line(.5-max(sl.x,sl.y),.016)),on); gloss=mix(gloss,.5,on); GOLD(line(path+.25,.07)*.9)
          // 园和庭：珊瑚园的地是珊瑚、白相间的一圈圈，明珠庭是一圈圈的贝和珠
          float r1=length(vec2(ax-${f(PEARLS.x)},zc)); if(r1<19.1){ float u=atan(zc,ax-${f(PEARLS.x)})/6.28318, k=floor(r1/2.4), t=fract(u*floor(6.+k*5.)+k*.5)-.5, q=fract(r1/2.4)-.5, hh=rnd(vec2(k,floor(u*floor(6.+k*5.)+k*.5)));
            vec3 east=mix(${v3(.60, .66, .64)},${v3(.86, .80, .70)},hh), west=mix(${v3(.62, .24, .18)},${v3(.78, .62, .50)},step(.5,hh)); c=(p.x>0.?east:west)*(.82+.3*n2)*(1.-.4*line(.5-abs(q),.03)); gloss=.6; metal=0.; if(p.x>0.) GOLD(line(length(vec2(q,t*max(1.,k*.45)))-.26,.03)*.8) GOLD(line(r1-19.,.1)) }
          // 大道：白玉、青琉璃，中间一条绀琉璃；半途一座大莲花场
          float road=max(ax-${f(AVENUE.half)},max(${f(AVENUE.z1 - .5)}-p.y,p.y-${f(AVENUE.z0 + .5)})); on=1.-smoothstep(-.03,.03,road); float rose=length(vec2(p.x,zc));
          if(on>0.&&rose>${f(PLAZA.r)}){ vec2 u=vec2(p.x,p.y+90.)/3.2, m=abs(fract(u+.5)-.5), fl=fract(u+.5)-.5; float hh=rnd(floor(u+.5)), mid=1.-smoothstep(1.56,1.6,ax); vec3 r=mix(${v3(.44, .50, .48)},${v3(.70, .67, .57)},hh)*(.84+.28*n2); r=mix(r,${v3(.02, .10, .30)}*(.8+.6*n2),mid);
            c=mix(c,r,on); metal*=1.-on; gloss=mix(gloss,.85,on); c=mix(c,${v3(.10, .40, .48)},(1.-smoothstep(-.02,.02,bloom(fl,.33,4.)))*on*.55*(1.-mid)); GOLD(line(bloom(fl,.34,4.),.014)*on*(.35+.65*mid)) GOLD(line(bloom(fl,.17,4.),.011)*on*mid)
            GOLD(line(.5-max(m.x,m.y),.008)*on*.7) GOLD(line(ax-1.6,.05)*on) GOLD(line(road+.3,.12)*on) }
          if(rose<${f(PLAZA.r + .1)}){ float an=atan(zc,p.x), k; c=${v3(.62, .62, .54)}*(.82+.3*n2); gloss=.85; metal=0.; // 一层层莲瓣：外青、中白、里珊瑚，花心是金
            #define PETALS(R,K,T,COL) { float b=length(vec2(p.x,zc))-(R)*(.70+.30*pow(abs(cos(an*(K)*.5+(T))),.7)); k=1.-smoothstep(-.03,.03,b); c=mix(c,(COL)*(.8+.45*n2)*(.62+.38*smoothstep(0.,(R)*.9,rose)),k); metal*=1.-k; GOLD(line(b,.09)) }
            PETALS(18.,24.,0.,${v3(.03, .13, .38)}) PETALS(15.6,24.,1.5708,${v3(.12, .42, .50)}) PETALS(12.,16.,0.,${v3(.74, .70, .60)}) PETALS(9.2,16.,1.5708,${v3(.56, .14, .12)}) PETALS(6.,8.,0.,${v3(.76, .66, .52)}) PETALS(3.6,8.,1.5708,${v3(.03, .13, .38)}) GOLD((1.-smoothstep(1.35,1.4,rose))*(.7+.3*n3)) GOLD(line(rose-18.7,.18)) }
        } else if(p.y>${f(STAIRS.z0 - .3)}&&a.x<13.6&&abs(wpos.y)<.05&&flat_){ // 海边的石台
          vec2 u=vec2(p.x,p.y-.5)/2.6, m=abs(fract(u+.5)-.5), id=floor(u+.5); float hh=rnd(id); c=mix(${v3(.40, .37, .30)},${v3(.55, .50, .40)},hh)*(.75+.45*n2); gloss=.35;
          c=mix(c,${v3(.24, .48, .50)},line(bloom(fract(u+.5)-.5,.32,4.),.018)*.7); c*=1.-.4*line(.5-max(m.x,m.y),.010); float mid=line(bloom(p-vec2(0.,57.5),4.4,6.),.05)+line(bloom(p-vec2(0.,57.5),2.3,6.),.04)+line(length(p-vec2(0.,57.5))-5.,.07); GOLD(min(1.,mid))
          GOLD(line(min(13.2-a.x,p.y-50.3),.09))
        } else { // 沙和礁石
          float steep=1.-smoothstep(.72,.93,N.y+(n2-.5)*.3), dune=p.y*2.1+p.x*.5+n1*16.+n2*5.; c=mix(${v3(.70, .60, .44)},${v3(.60, .57, .46)},smoothstep(0.,-6.,wpos.y))*(.78+.12*sin(dune)+.3*n3);
          vec3 rock=mix(${v3(.13, .17, .19)},${v3(.30, .27, .29)},n2)*(.6+.8*n3); rock=mix(rock,${v3(.42, .15, .20)},smoothstep(.54,.68,texture2D(grain,p*.05+wpos.y*.04).r)*.75); rock=mix(rock,${v3(.10, .30, .22)},smoothstep(.55,.72,texture2D(grain,p*.037-wpos.y*.05).r)*.7);
          c=mix(c,rock,wpos.y>-.6?steep*.6:steep); N=normalize(N+(1.-steep)*vec3(.03,0.,.12)*cos(dune)+(n3-.5)*.5*steep); c*=1.-.35*smoothstep(-.2,-1.3,wpos.y)*(1.-smoothstep(-1.5,-3.,wpos.y)); // 湿沙
        }
        vec4 light=pooled(p); if(town){ float d=max(apart(feet,feetAt,p),0.), near=1.-smoothstep(12.,46.,distance(cameraPosition,wpos));
          if(high<=.6){ // 石板：1.6 × .8 米一块，错缝；一块块深浅不同，缝里、墙脚积着沙，脚边长一点藻。站近了看得出大小
            vec2 q=p/vec2(1.6,.8); float r=floor(q.y); q.x+=.5*mod(r,2.)+.13*rnd(vec2(r,3.)); vec2 id=floor(q), e=min(fract(q),1.-fract(q))*vec2(1.6,.8); float h=rnd(id+7.), h2=rnd(id+31.), k=length(vec2(length(dFdx(p)),length(dFdy(p))))*.7, m=min(e.x,e.y)-.012*n3, seam=(1.-smoothstep(.006,.016+k,m))*min(1.,.03/(k+.01)), worn=1.-smoothstep(.0,.10,m), fine=texture2D(grain,p*2.7).r, pit=texture2D(grain,p*.33+.5).r;
            float drift=smoothstep(.56,.74,n1*.5+n2*.34+.30*exp(-d*.9)+.06*fine), bare=1.-drift; c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,1.22)*(.52+.20*h+.16*pit)*mix(1.,.80+.40*fine,near)*(1.+.10*worn*near*bare);
            c=mix(c,${v3(.34, .30, .21)}*(.72+.34*fine+.16*n3),drift*.72); c*=1.-.44*seam*(1.-.5*drift); c=mix(c,${v3(.30, .26, .18)},seam*.35*step(.55,h2)); c=mix(c,${v3(.045, .12, .07)}*(.7+.7*fine),(1.-smoothstep(.02,.42,d+.30*(n3-.4)))*.62);
            gloss*=.30*bare*(1.-seam); metal*=1.-.6*drift; N=normalize(N+near*vec3((h-.5)*.05+(fine-.45)*.10,0.,(h2-.5)*.05+(pit-.45)*.06)); } else if(high<=2.8){ float fine=texture2D(grain,p*2.7).r, pit=texture2D(grain,p*.33+.5).r; c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,1.15)*(.50+.26*pit+.18*fine*near); gloss*=.4; }
          c*=mix(1.,light.a,.6); foot=1.-tune.y*min(.9,.50*exp(-d/.15)+.38*exp(-pow(d/1.15,1.25))); } // 一座座脚下的暗：宽的一圈在 pool 里，贴着墙脚、柱脚那一条另外记
        vec3 V=normalize(cameraPosition-wpos); gl_FragColor=vec4(veil(lit(c,metal,gloss,glow,N,V,wpos,light.rgb,place(wpos))*foot,wpos,metal*.2),1.);${END}}`,
  });
}

// ---------- 天幕：镜头在水上是早晨的天，在水下是水色 ----------
export function dome(U) {
  const m = new T.Mesh(new T.SphereGeometry(500, 24, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false, uniforms: U,
    vertexShader: 'varying vec3 ray; void main(){ ray=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }',
    // 天边那座山是安明山（是不是须弥山，见 naga.md）：经里龙王住在那里请佛；画在哪一边是设计
    fragmentShader: `varying vec3 ray; uniform sampler2D wave,grain; uniform float clock; ${WATER}${SEA_SKIN} void main(){ vec3 d=normalize(ray), c; if(cameraPosition.y<SEA) c=seaTone(d,cameraPosition.y); else { c=skyTone(d);
        float a=(atan(d.x,-d.z)-.60)/.16, h=d.y/.15, k=h*5., w=.92-.15*(floor(k)+smoothstep(.55,1.,fract(k))); float in_=.8*(1.-smoothstep(w-.02,w+.02,abs(a)))*(1.-smoothstep(.97,1.,h)); c=mix(c,mix(c,${v3(.36, .50, .64)},.62)*(1.+.16*clamp(a*2.,-1.,1.)),in_*smoothstep(.02,.5,h)); c=mix(c,farSea(d),1.-smoothstep(-.0025,.0015,d.y)); }
      gl_FragColor=vec4(c,1.);${END}}`,
  }));
  m.name = 'sky'; m.renderOrder = -10; m.frustumCulled = false; return m;
}

// ---------- 海面：一张面，两边看不一样 ----------
// 从上看：映着天的水，近岸浅、越远越深，看不穿；人往下走，水只在人的身边让开一点（经：「化大海水令不復現」，这里取它的意思，水还在）
// 从下看：头顶一圈亮的天窗（真的水面是 48.6 度以内看得见天；这里放宽到约 65 度，镜头抬到头就看得到，是设计），圈外映出海里的暗蓝
const LANE = (STAIRS.z0 - REST.z0) / -REST.y; // 阶每降 1 米走多远
export function surface(U, land, low) {
  const n = low ? 38 : 56, g = new T.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, h = new Float32Array(p.count), wide = (u, far) => Math.sign(u) * (Math.abs(u) * 45 + u ** 4 * (far - 45)); // 宝阶入水的地方密，远处疏
  for (let i = 0; i < p.count; i++) { const x = wide(p.getX(i), 430), z = 44 + wide(p.getZ(i), 520); p.setXYZ(i, x, 0, z); h[i] = SEA - land(x, z); } g.setAttribute('under', new T.BufferAttribute(h, 1));
  const m = new T.Mesh(g, new T.ShaderMaterial({
    side: T.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true, uniforms: U, defines: low ? { SEA_LOW: 1 } : {},
    vertexShader: 'attribute float under; varying vec3 wpos; varying float deep; uniform float clock; void main(){ vec4 w=modelMatrix*vec4(position,1.); deep=under; float k=exp(-distance(w.xz,vec2(0.,40.))*.02); w.y+=k*(.040*sin(w.x*.42+w.z*.65+clock*1.1)+.030*sin(w.x*-.7+w.z*.38+clock*1.5)); wpos=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 wpos; varying float deep; uniform sampler2D grain,caus,wave; uniform float clock; uniform vec4 peek; ${WATER}${SEA_SKIN}
      void main(){ if(deep<-1.) discard; vec2 p=wpos.xz; vec3 e=wpos-cameraPosition; float L=length(e); vec3 d=e/L;
        // 人走过水面：身边一圈圈的水纹
        vec2 away=p-peek.xz; float r=length(away), here=peek.w*(1.-smoothstep(.5,1.5,abs(peek.y-1.5-SEA)))*exp(-r*.75); vec2 rings=away/(r+.05)*sin(r*8.-clock*5.)*here*.7;
        vec3 c; float al;
        if(cameraPosition.y>SEA){
          float d1=abs(p.x)<7.9?(${f(STAIRS.z0)}-p.y)/${f(LANE)}+SEA:deep; vec4 top=seaTop(wpos,d1,rings); c=top.rgb; al=top.a;
          vec2 q=(p-vec2(0.,${f(HALL.z + 12)}))/vec2(66.,60.)+seaSlope(p)*.35; c+=${v3(1, .70, .34)}*exp(-dot(q,q))*.30; // 底下的宫殿透上来的一片金光
          c=mix(c,vec3(.92,.96,.93),smoothstep(.55,1.,sin(r*8.-clock*5.+.6))*here*.8);
          vec3 ab=peek.xyz-vec3(0.,1.45,0.)-cameraPosition; float k=dot(d,ab); al*=1.-.55*peek.w*(1.-smoothstep(1.5,2.3,peek.y-SEA))*(1.-smoothstep(.5,1.5,length(ab-d*k)))*step(L,k); // 照视线离人多远算，不照水面上的点，不然贴着水面看时全都清了
        } else {
          vec2 s=seaSlope(p)+rings; float up=d.y+dot(s,normalize(d.xz+.001))*.40, hole=smoothstep(.28,.62,up), sun=max(dot(normalize(vec3(d.x+s.x*.7,d.y,d.z+s.y*.7)),SUN),0.);
          float high=texture2D(wave,p*.037-clock*.006).b, web=texture2D(caus,p*.062+s*.10+clock*vec2(.012,.009)).r*(.25+1.1*high);
          c=mix(mix(seaTone(d,cameraPosition.y),depthTone(3.+9.*(1.-d.y)),smoothstep(.0,.22,d.y))*(.80+.5*high),${v3(.27, .76, .76)}*(.82+dot(s,vec2(.5,.7))),hole*.86)+${v3(.46, .82, .77)}*web*(.12+.62*hole)*(1.-.5*smoothstep(.35,.85,d.y))+${v3(1.0, .96, .80)}*(pow(sun,60.)*2.4+pow(sun,9.)*.5);
          c=mix(veil(c,wpos,.45*hole),seaTone(d,cameraPosition.y),(1.-exp(-(SEA-cameraPosition.y)*.062))*(1.-.30*hole)); al=1.; }
        gl_FragColor=vec4(c,al);${END}}`,
  }));
  m.name = 'sea-surface'; m.position.y = SEA; m.renderOrder = 4; m.frustumCulled = false; return m;
}

// ---------- 穿过水面：镜头前的水线，和一瞬的水花 ----------
// 镜头前面半米的一片：水线以下先染上水色，线上一道亮边；镜头真的过了水面，水花和光在一秒多里散掉。平常不画
export function waterline(U) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: U,
    vertexShader: 'varying vec3 at; varying vec2 uv2; void main(){ vec3 v=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*.5; at=cameraPosition+v*mat3(viewMatrix); uv2=vec2(position.x*projectionMatrix[1][1]/projectionMatrix[0][0],position.y); gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec3 at; varying vec2 uv2; uniform sampler2D grain; uniform float clock; uniform vec2 wash; ${WATER}
      float beads(vec2 u,float s){ vec2 g=u*s, id=floor(g), q=fract(g)-.5; vec3 h=fract(sin(dot(id,vec2(127.1,311.7))+vec3(0.,1.7,3.9))*43758.5); q-=(h.xy-.5)*.5; float r=.06+.20*h.z*h.z, l=length(q)/r; return step(fract(h.x+h.y),wash.x*.85)*(smoothstep(.55,.92,l)*(1.-smoothstep(.95,1.08,l))+.16*(1.-smoothstep(.9,1.,l))+1.-smoothstep(.10,.26,length(q/r+vec2(.35,-.38)))); }
      void main(){
      vec3 d=normalize(at-cameraPosition); float h=at.y-SEA-.022*sin(at.x*9.+clock*2.1)-.018*sin(at.z*7.-at.x*4.+clock*2.7), near=1.-smoothstep(.22,.42,abs(cameraPosition.y-SEA)); bool above=cameraPosition.y>SEA;
      float in_=1.-smoothstep(-.006,.006,h); vec3 c=above?depthTone(1.2-h*3.):mix(skyTone(vec3(d.x,abs(d.y)*.6+.12,d.z)),depthTone(1.),.35); float a=(above?in_*.55:(1.-in_)*.6)*near;
      float line=exp(-h*h*9000.)*near; c=mix(c,vec3(.85,.97,.94),line); a=max(a,line*.85);
      float t=1.-wash.x, n=texture2D(grain,uv2*vec2(.42,.16)+vec2(0.,wash.y*t*.42)).r*.6+texture2D(grain,uv2*vec2(1.5,.7)+vec2(.3,wash.y*t*1.5)).r*.4;
      float foam=0., flash=wash.x*wash.x*.30; if(wash.x>0.) foam=smoothstep(.60-.16*wash.x,.95,n)*wash.x*.45+(beads(uv2+vec2(.04*sin(uv2.y*5.+t*6.),wash.y*t*.9),5.)+.8*beads(uv2.yx*vec2(1.,-1.)+vec2(wash.y*t*.6,.3),9.))*smoothstep(0.,.25,wash.x); // 一阵小泡（往下时往上冒），夹一点白沫 c=mix(c,vec3(.80,.96,.94),clamp((foam+flash)/(a+foam+flash+.001),0.,1.)); a=min(1.,a+foam*.8+flash);
      gl_FragColor=vec4(c,a);${END}}` }));
  m.name = 'waterline'; m.frustumCulled = false; m.visible = false; m.renderOrder = 20; return m;
}

// ---------- 泡泡：一串串从沙地、贝、柱脚冒上来，越往上越大，晃着到水面 ----------
export function bubbles(U, sources, each) { // sources: [x, y, z, 大小]
  const at = [], way = []; let s = 53; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (const [x, y, z, big = 1] of sources) { const high = SEA - .12 - y, speed = .5 + rnd() * .25, start = rnd(); let gap = 0; for (let i = 0; i < each; i++) { gap += (.22 + rnd() * .75) * (i % 5 ? 1 : 3.2); at.push(x + (rnd() - .5) * .22, y, z + (rnd() - .5) * .22, high); way.push(start + gap / high, speed / high, big * (.055 + .17 * rnd() ** 2.6), rnd() * 6.28); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(at.flatMap((v, i) => (i % 4 < 3 ? [v] : []))), 3)); g.setAttribute('high', new T.BufferAttribute(new Float32Array(at.filter((_, i) => i % 4 === 3)), 1)); g.setAttribute('way', new T.BufferAttribute(new Float32Array(way), 4));
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, tall: { value: 760 } },
    vertexShader: `attribute float high; attribute vec4 way; uniform float clock,tall; varying float a,far; varying vec3 lit; ${WATER} void main(){ float k=fract(way.x+clock*way.y), up=k*high, w=min(up*.10,.30); vec3 q=position+vec3(sin(up*1.9+way.w)*w+sin(clock*.3+position.z)*up*.02,up,cos(up*1.6+way.w*1.7)*w);
      vec4 v=viewMatrix*vec4(q,1.); float L=length(v.xyz), size=way.z*(.65+.75*k)*smoothstep(0.,.012,k); float px=size*tall*.96/-v.z; a=smoothstep(.25,.9,L)*exp(-L*.021)*min(1.,px/2.2)*step(cameraPosition.y,SEA)*(1.-smoothstep(.985,1.,k)); lit=mix(${v3(.55, .88, .88)},${v3(.90, 1, .96)},k); gl_PointSize=clamp(px,2.2,72.); far=1.-smoothstep(4.,9.,px); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying float a,far; varying vec3 lit; void main(){ vec2 u=(gl_PointCoord-.5)*2.; float r=length(u); if(r>1.) discard;
      float rim=smoothstep(.55,.92,r)*(1.-smoothstep(.93,1.,r)), spot=1.-smoothstep(.06,.30,length(u-vec2(-.34,-.40))), low=smoothstep(.5,.9,r)*smoothstep(.1,.9,u.y)*.5; float k=mix(rim*.80+spot+low*.5+.10,(1.-smoothstep(.35,1.,r))*.85,far); gl_FragColor=vec4(lit*(1.05+.6*spot),k*a);${END}}` }));
  m.name = 'bubbles'; m.frustumCulled = false; m.renderOrder = 8; return m;
}

// ---------- 光柱：从海面斜着照下来的几片光，永远侧对镜头 ----------
export function rays(U, list) { // [x, z, 宽, 长]
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); g.instanceCount = list.length;
  const m = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: U,
    vertexShader: `attribute vec4 at; varying vec2 u; varying float id,dist; const vec3 S=${v3(...KEY.toArray())}; void main(){ vec3 top=vec3(at.x,${f(SEA)},at.y), c=top-S*at.w*position.y; vec3 side=normalize(cross(S,cameraPosition-(top-S*at.w*.5))); u=position.xy; id=at.x*.37+at.y*.21; vec3 w=c+side*position.x*at.z*(1.+position.y*.7); dist=distance(w,cameraPosition); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `uniform sampler2D grain; uniform float clock; varying vec2 u; varying float id,dist; void main(){ if(cameraPosition.y>${f(SEA)}) discard; float n=texture2D(grain,vec2(u.x*.16+id,clock*.006+id)).r*.6+texture2D(grain,vec2(u.x*.42-id,clock*.011)).r*.4; float e=1.-u.x*u.x; float a=smoothstep(.42,.72,n)*e*e*smoothstep(0.,.05,u.y)*pow(1.-u.y,1.3)*smoothstep(2.,11.,dist)*exp(-dist*.0062); gl_FragColor=vec4(${v3(.42, .85, .86)}*a*.62,1.); }`,
  }));
  m.name = 'rays'; m.frustumCulled = false; m.renderOrder = 6; return m;
}

// ---------- 鱼：几群，远远地绕着走 ----------
export function fish(U, list) { // [圈心 x, y, z, 半径, 相位, 快慢, 大小]
  const P = [], C = [], tri = (...v) => { for (const [x, y, z, k] of v) { P.push(x, y, z); C.push(k); } }, nose = [0, 0, .5, .9], tail = [0, 0, -.34, .7];
  const ring = [[0, .15, .1, .45], [.055, 0, .12, .8], [0, -.13, .1, 1.25], [-.055, 0, .12, .8]];
  for (let i = 0; i < 4; i++) { const a = ring[i], b = ring[(i + 1) % 4]; tri(nose, a, b); tri(a, tail, b); }
  tri(tail, [0, .15, -.56, .6], [0, 0, -.45, .8]); tri(tail, [0, 0, -.45, .8], [0, -.14, -.56, .7]); tri([0, .14, .08, .5], [0, .24, -.1, .6], [0, .08, -.16, .5]);
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('shade', new T.BufferAttribute(new Float32Array(C), 1));
  g.setAttribute('path', new T.InstancedBufferAttribute(new Float32Array(list.flatMap((r) => r.slice(0, 4))), 4)); g.setAttribute('gait', new T.InstancedBufferAttribute(new Float32Array(list.flatMap((r) => r.slice(4, 8))), 4)); g.instanceCount = list.length;
  const m = new T.Mesh(g, new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: U,
    vertexShader: `attribute float shade; attribute vec4 path,gait; uniform float clock; varying vec3 wpos,vC; void main(){ float a=gait.x+clock*gait.y/path.w, c=cos(a), s=sin(a), w=sign(gait.y); vec3 q=position*gait.z; q.x+=sin(clock*4.*abs(gait.y)+gait.x*40.-position.z*5.)*.07*gait.z*(.5-position.z);
      vec3 fwd=vec3(-s*w,0.,c*w*.62), side; fwd=normalize(fwd); side=vec3(fwd.z,0.,-fwd.x); wpos=path.xyz+vec3(c*path.w,sin(a*2.+gait.x*9.)*.5,s*path.w*.62)+side*q.x+vec3(0.,q.y,0.)+fwd*q.z; vC=mix(vec3(.50,.66,.70),vec3(.86,.62,.30),gait.w)*shade; gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.); }`,
    fragmentShader: `varying vec3 wpos,vC; ${WATER} void main(){ float d=max(0.,SEA-wpos.y); gl_FragColor=vec4(veil(vC*(vec3(1.1,1.15,1.05)*exp(-d*vec3(.025,.010,.006))),wpos,0.),1.);${END}}`,
  }));
  m.name = 'fish'; m.frustumCulled = false; return m;
}

// ---------- 光点：宝珠、灯的光晕；水里的浮光；殿前殿里的散花 ----------
export function halos(U, tex, list) { // [x, y, z, 大小, r, g, b]
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(list.flatMap((r) => r.slice(0, 3))), 3)); g.setAttribute('size', new T.BufferAttribute(new Float32Array(list.map((r) => r[3])), 1)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(list.flatMap((r) => r.slice(4, 7))), 3));
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { dot: { value: tex.dot }, tall: { value: 760 } },
    vertexShader: `attribute float size; attribute vec3 color; varying vec3 c; uniform float tall; void main(){ vec4 v=viewMatrix*vec4(position,1.); float d=length(v.xyz); c=color*exp(-d*.0042)*(cameraPosition.y>${f(SEA)}?exp(min(0.,position.y-${f(SEA)})*.8):1.)*smoothstep(max(1.5,size*.25),max(5.,size*.8),d); gl_PointSize=min(size*tall/-v.z,tall*.7); gl_Position=projectionMatrix*v; }`,
    fragmentShader: 'uniform sampler2D dot; varying vec3 c; void main(){ gl_FragColor=vec4(c*texture2D(dot,gl_PointCoord).r,1.); }' }));
  m.name = 'halos'; m.frustumCulled = false; m.renderOrder = 7; return m;
}
export function motes(U, tex, count) { // 跟着镜头走的一小箱浮光，走出一边从另一边回来
  const g = new T.BufferGeometry(), p = new Float32Array(count * 3); let s = 7; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; for (let i = 0; i < p.length; i++) p[i] = rnd() * 26; g.setAttribute('position', new T.BufferAttribute(p, 3));
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { clock: U.clock, dot: { value: tex.dot }, tall: { value: 760 } },
    vertexShader: `uniform float clock,tall; varying float a; varying vec3 c; void main(){ vec3 q=position+vec3(sin(clock*.13+position.y),clock*-.09,cos(clock*.11+position.x)); q=mod(q-cameraPosition,26.)-13.+cameraPosition; vec4 v=viewMatrix*vec4(q,1.); float d=length(v.xyz); a=smoothstep(1.,3.,d)*(1.-smoothstep(8.,13.,d))*smoothstep(${f(SEA)},${f(SEA - 1)},q.y)*step(cameraPosition.y,${f(SEA)}); vec3 h=abs(q-vec3(0.,${f(FLOOR + 8)},${f(HALL.z)}))-vec3(28.,6.,19.6); c=mix(${v3(.55, .8, .78)},${v3(1.05, .74, .36)},step(max(h.x,max(h.y,h.z)),0.)); // 殿里是金色的微尘
      float grain=.6+.9*fract(position.x*7.3); gl_PointSize=max(1.,.055*grain*tall/-v.z); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `uniform sampler2D dot; varying float a; varying vec3 c; void main(){ gl_FragColor=vec4(c*a*.55*texture2D(dot,gl_PointCoord).r,1.); }` }));
  m.name = 'motes'; m.frustumCulled = false; m.renderOrder = 8; return m;
}
export function petals(U, list) { // [x, 顶, z, 落多高, 相位, 大小, 颜色号, 快慢]：「散眾色華，紛紛如雪」
  // 一片花瓣：根窄、近尖处最宽，尖上微微一凹，两边往上卷。[离根多远, 半宽]
  const rows = [[-.36, .10], [-.12, .22], [.14, .30], [.34, .27], [.46, .15]], at = [0, 0, -.5], tri = [0, 2, 1]; for (const [z, w] of rows) for (const s of [-1, 1]) at.push(s * w, w * w * 1.1 + z * z * .22, z);
  for (let i = 0; i < rows.length - 1; i++) { const a = i * 2 + 1; tri.push(a, a + 1, a + 3, a, a + 3, a + 2); } at.push(0, .09, .43); tri.push(9, 10, 11);
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(at), 3)); g.setIndex(tri);
  g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(list.flatMap((r) => r.slice(0, 4))), 4)); g.setAttribute('way', new T.InstancedBufferAttribute(new Float32Array(list.flatMap((r) => r.slice(4, 8))), 4)); g.instanceCount = list.length;
  const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, forceSinglePass: true, uniforms: U, // 离镜头 3 米以内慢慢淡掉，不在眼前挡成一大片
    vertexShader: `attribute vec4 at,way; uniform float clock; varying float vNear; varying vec3 wpos,vC; void main(){ float k=fract(way.x+clock*way.w), a=way.x*40.+clock*.5, b=sin(a*1.3)*.9; vec3 q=position*way.y*smoothstep(0.,.05,k)*smoothstep(1.,.96,k); q=vec3(q.x*cos(a)-q.z*sin(a),q.y,q.x*sin(a)+q.z*cos(a)); q=vec3(q.x,q.y*cos(b)-q.z*sin(b),q.y*sin(b)+q.z*cos(b));
      wpos=vec3(at.x+sin(a*.7)*.6,at.y-k*at.w,at.z+cos(a*.6)*.6)+q; vC=way.z<.5?${v3(1, .55, .62)}:way.z<1.5?${v3(1, .95, .86)}:way.z<2.5?${v3(1, .78, .30)}:way.z<3.5?${v3(.50, .78, 1)}:${v3(.95, .30, .30)}; vC*=.88+.24*position.z; vNear=smoothstep(1.4,3.,distance(wpos,cameraPosition)); gl_Position=vNear>0.?projectionMatrix*viewMatrix*vec4(wpos,1.):vec4(2.,2.,2.,1.); }`,
    fragmentShader: `varying float vNear; varying vec3 wpos,vC; ${WATER} void main(){ gl_FragColor=vec4(veil(vC*.8,wpos,.3),vNear);${END}}` }));
  m.name = 'petals'; m.frustumCulled = false; return m;
}
