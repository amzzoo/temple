// 静山寺 · 弥勒楼阁的光、天、材质（maitreya-scene.js 用）。门外是海边园子的下午；门里没有日月，光从最里面那座楼阁来：紫、玫瑰色一层层退到金光里。
// 经（T279 卷七十九）：「廣博無量同於虛空，阿僧祇寶以為其地」「懸阿僧祇寶鏡，然阿僧祇寶燈」「雨……細末金屑」「一一嚴飾悉如上說；廣博嚴麗皆同虛空，不相障礙亦無雜亂」。颜色是设计：和净琉璃的青白、极乐的水、兜率天的蓝天分开。
import * as T from '../vendor/three.module.min.js';
import { DOOR, CROWN, SEAT, AVENUE, PLAZA, SIDE, YARD } from '../shared/maitreya.js';
import { rgb, seedAt, rnd } from './yama-forms.js';

const f2 = (v) => (+v).toFixed(2), col = (hex, k = 1) => `vec3(${rgb(hex, k).map((v) => v.toFixed(4)).join()})`;
const { PI, abs, min, max, hypot } = Math, ss = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const HUE = { low: 0xf0b48c, mid: 0xb0688e, high: 0x57357f, top: 0x241c55, gold: 0xffd48a, white: 0xfff1cc }, AIM = [.978, .208, 0];
// 门里的天，程序和着色器各写一份（同一组数）：地平是玫瑰金，往上紫、深蓝紫；朝最里面那座是金白的光
export function heavenOf(d) { const h = abs(d[1]), k = (d[0] * AIM[0] + h * AIM[1]) * .5 + .5, m = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t); let c = m(rgb(HUE.low), rgb(HUE.mid), ss(0, .2, h)); c = m(c, rgb(HUE.high), ss(.12, .5, h)); c = m(c, rgb(HUE.top), ss(.42, 1, h)); const g = rgb(HUE.gold), w = rgb(HUE.white); return c.map((v, i) => v * (.34 + .66 * k * k) + g[i] * k ** 9 * .42 + w[i] * k ** 70 * .75); }
export const INNER = `
const vec3 CORE=vec3(${f2(CROWN.x)},46.,0.), CHAIR=vec3(${f2(SEAT.x + 1)},4.6,0.);
vec3 heaven(vec3 d){ float h=abs(d.y), k=(d.x*${AIM[0]}+h*${AIM[1]})*.5+.5; vec3 c=mix(${col(HUE.low)},${col(HUE.mid)},smoothstep(0.,.2,h)); c=mix(c,${col(HUE.high)},smoothstep(.12,.5,h)); c=mix(c,${col(HUE.top)},smoothstep(.42,1.,h)); return c*(.34+.66*k*k)+${col(HUE.gold)}*pow(k,9.)*.42+${col(HUE.white)}*pow(k,70.)*.75; }
vec3 veil(vec3 c,vec3 v){ float d=length(v); return mix(c,heaven(v/d),(1.-exp(-pow(d/250.,1.35)))*.96); }
vec3 sun(vec3 p){ return normalize(CORE-p); }
#ifndef LAMPS
#define LAMPS
vec3 lamps(vec3 p,vec3 N){ vec3 b=CHAIR-p; float y=length(b); return ${col(0xffe2ae)}*max(0.,dot(N,sun(p))*.8+.2)*1.25+${col(0xffedc8)}*max(0.,dot(N,b/y)*.7+.3)*1.5/(1.+y*y/260.); }
#endif
vec3 dim(vec3 N){ return mix(${col(0xd9809a)}*.62,${col(0x8f78cf)}*.80,N.y*.5+.5); }
uniform sampler2D pano; vec2 round2(vec3 d){ return vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5); }
vec3 seen(vec3 d,float blur){ return textureLod(pano,round2(d),blur).rgb*1.6; }
`;
export const OUTER = `
const vec3 LAMP=vec3(-.70,.52,.49);
vec3 heaven(vec3 d){ float h=max(d.y,0.); vec3 c=mix(${col(0xffe6c4)},${col(0xbfe0dc)},smoothstep(.0,.16,h)); c=mix(c,${col(0x74b4cf)},smoothstep(.08,.45,h)); c=mix(c,${col(0x3d7eb0)},smoothstep(.35,1.,h)); return c+${col(0xffd9a0)}*.30*pow(max(0.,dot(d,LAMP)),5.); }
vec3 veil(vec3 c,vec3 v){ float d=length(v); v/=d; return mix(c,heaven(vec3(v.x,max(v.y,.01),v.z)),(1.-exp(-pow(d/900.,1.3)))*.95); }
vec3 sun(vec3 p){ return LAMP; }
vec3 lamps(vec3 p,vec3 N){ return ${col(0xffe3b4)}*max(0.,dot(N,LAMP))*2.35; }
vec3 dim(vec3 N){ return mix(${col(0xcdb48c)}*.55,${col(0xb4d2e0)}*.86,N.y*.5+.5); }
vec3 seen(vec3 d,float blur){ vec3 c=heaven(vec3(d.x,abs(d.y),d.z)); return mix(c,${col(0x9a7a48)}*.7,smoothstep(.05,-.12,d.y)*.8); }
`;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// 远圈用的贴图：四种楼阁的影子。R 明暗、G 是不是瓦、B 窗里的光、A 有没有
export function silhouettes(S = 128) {
  const W = S * 4, data = new Uint8Array(W * S * 4), put = (x, y, r, g, b) => { if (x < 0 || x >= W || y < 0 || y >= S) return; const o = (y * W + x) * 4; data[o] = min(255, r); data[o + 1] = g; data[o + 2] = b; data[o + 3] = 255; };
  [[3, .30, 6], [4, .27, 4], [5, .22, 6], [2, .35, 8]].forEach(([tiers, r0, n], q) => { let y = .04, r = r0; const X = (u) => Math.round((q + .5 + u) * S), row = (v, w, f) => { for (let i = X(-w); i <= X(w); i++) put(i, v, ...f((i + .5) / S - q - .5)); };
    for (let v = 0; v < S * .04; v++) row(v, r * 1.25, () => [170, 0, 30]); const h0 = .72 / tiers;
    for (let i = 0; i < tiers; i++) { const last = i === tiers - 1, h = h0 * (i ? .46 : .55), rise = last ? h0 * .9 : h0 * .46, R = min(.47, r * 1.6); for (let v = Math.floor(y * S); v < (y + h) * S; v++) row(v, r, (u) => { const c = abs(((u / r * n / 2) % 1 + 1) % 1 - .5), t = (v / S - y) / h; const cell = Math.floor((u / r + 1) * n / 2), on = (cell * 7 + i * 5 + q * 3) % 5 < 2; return t > .78 ? [62, 0, 0] : on && c < .17 && t > .28 && t < .62 ? [120, 0, 255] : [c > .4 ? 88 : 104, 0, 6]; }); y += h; for (let v = Math.floor(y * S); v < (y + rise) * S; v++) { const t = (v / S - y) / rise, w = (last ? .015 : r * .8) + (R - (last ? .015 : r * .8)) * (1 - t) ** 2.1; row(v, w, () => (t < .16 ? [235, 0, 46] : [74 + 70 * t, 255, 0])); } for (const s of [-1, 1]) for (let e = 0; e < S * .025; e++) put(X(s * R), Math.floor(y * S + e), 240, 0, 60); y += rise * (last ? 1 : .85); r *= .8; }
    for (let v = Math.floor(y * S); v < min(S - 2, (y + .09) * S); v++) row(v, .006, () => [255, 0, 160]); });
  const t = new T.DataTexture(data, W, S, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const TILES = [0xb04a6a, 0x3f9080, 0x7a5cc0, 0xd98a4a, 0x4a78b8]; // 瓦：赤、绿、紫、金、青
export const dyeOf = (i) => rgb(TILES[i % TILES.length]);
// 从广场中间看出去的一整圈：天、楼阁。宝镜、宝珠、金、窗都照它（只算一次，不用另外画一遍）
export function* panorama(rows, sil, low) {
  const W = low ? 512 : 1024, H = W / 2, px = new Float32Array(W * H * 3), eye = [PLAZA.x - 4, 5, 0], src = sil.image; for (let y = 0; y < H; y++) { if (y % 32 === 0) yield; const e = ((y + .5) / H - .5) * PI; for (let x = 0; x < W; x++) { const a = ((x + .5) / W - .5) * 2 * PI, c = heavenOf([Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)]); px.set(c, (y * W + x) * 3); } }
  const list = rows.map(([x, y, z, s, k, i]) => ({ x: x - eye[0], y: y - eye[1], z: z - eye[2], s, k, i, d: hypot(x - eye[0], z - eye[2]) })).sort((a, b) => b.d - a.d); let count = 0;
  for (const o of list) { if (++count % 60 === 0) yield; const a = Math.atan2(o.z, o.x), fog = 1 - Math.exp(-((o.d / 250) ** 1.35)), hue = dyeOf(o.i), ha = Math.atan(o.s * .5 / o.d); for (const flip of [1, -1]) { const y0 = Math.atan((flip > 0 ? o.y : -(o.y + 2 * eye[1]) - o.s) / o.d), y1 = Math.atan((flip > 0 ? o.y + o.s : -(o.y + 2 * eye[1])) / o.d), r0 = Math.floor((y0 / PI + .5) * H), r1 = Math.ceil((y1 / PI + .5) * H), c0 = Math.floor(((a - ha) / (2 * PI) + .5) * W), c1 = Math.ceil(((a + ha) / (2 * PI) + .5) * W);
    for (let r = max(0, r0); r < min(H, r1); r++) for (let c = c0; c < c1; c++) { const u = min(127, Math.floor((c - c0 + .5) / (c1 - c0) * 128)), t = (r - r0 + .5) / (r1 - r0), v = min(127, Math.floor((flip > 0 ? t : 1 - t) * 128)), q = (v * src.width + (o.k % 4) * 128 + u) * 4; if (!src.data[q + 3]) continue; const at = (r * W + ((c % W) + W) % W) * 3, b = src.data[q] / 255, g = src.data[q + 1] / 255, l = src.data[q + 2] / 255; const base = [.86, .60, .46]; for (let i = 0; i < 3; i++) { const w = ((base[i] + (hue[i] * 1.5 - base[i]) * g) * b * .8 + l * [1.25, .82, .42][i]) * (flip > 0 ? 1 : .7); px[at + i] = w + (px[at + i] - w) * fog; } } } }
  yield; const half = new Uint16Array(W * H * 4); for (let i = 0; i < W * H; i++) { for (let c = 0; c < 3; c++) half[i * 4 + c] = T.DataUtils.toHalfFloat(px[i * 3 + c] / 1.6); half[i * 4 + 3] = 15360; }
  const t = new T.DataTexture(half, W, H, T.RGBAFormat, T.HalfFloatType); t.wrapS = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

// 宝石、金、窗、瓦、刻花、叶合用一个。MIRROR：地里倒映的那一份（画在地面底下，光照照地面上的算）
const JEWEL = (air) => `varying vec3 wpos,nrm,lp,ln,tint; varying float ao,kd; uniform sampler2D grain; uniform float clock; ${air}
#ifdef MIRROR
vec3 haze(vec3 c,vec3 v){ return mix(heaven(normalize(v)),veil(c,v),.85*exp(-wpos.y/12.)); } // 倒影只留贴着地的一截，越往下越化开，看得清地
#else
vec3 haze(vec3 c,vec3 v){ return veil(c,v); }
#endif
vec3 bump(vec3 n,vec3 p,float h){ vec3 x=dFdx(p),y=dFdy(p),a=cross(y,n),b=cross(n,x); float d=dot(x,a); return normalize(abs(d)*n-sign(d)*(dFdx(h)*a+dFdy(h)*b)); }
float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
#ifdef PLAIN
varying float vary; varying float whole;
// 中圈楼阁的一面：几间，间间有柱；下面栏楯，中间门窗格（正中一间是门），上面额枋，檐下压一道影子。灯有明有暗
vec3 facade(vec3 q,float u,vec3 wall,vec3 frame,float px,out float lamp){ float w=q.b,v=q.r,n=max(3.,floor(w*2.*whole/2.1)); n+=1.-mod(n,2.); float x=(u/w*.5+.5)*n, i=floor(x), e=abs(fract(x)-.5), s=px*n/(2.*w*whole); float id=h21(vec2(i+floor(vary*61.),floor(q.g*16.+.5)*7.+vary*13.)), mid=step(abs(i-(n-1.)*.5),.1);
  float post=smoothstep(.40-s,.40+s,e), tall=mix(.34,.08,mid), arch=.80-.10*smoothstep(.12,.40,e), win=(1.-post)*smoothstep(tall-.02,tall+.02,v)*(1.-smoothstep(arch-.02,arch+.02,v)); float g=1.-smoothstep(.10,.34,s); vec2 l=vec2(fract(e*7.+.5)-.5,fract(v*9.)-.5); float bars=max(1.-smoothstep(.10,.20,abs(l.x)),1.-smoothstep(.10,.20,abs(l.y))); bars=mix(.36,bars,1.-smoothstep(.025,.075,s)); float leaf2=mid*(1.-smoothstep(.02,.05,e)); bars=max(bars,leaf2*g);
  lamp=step(.34,id)*(.22+.78*fract(id*17.3))*win; float mean=.20*smoothstep(tall,tall+.1,v)*(1.-smoothstep(.7,.82,v)); float far=smoothstep(.30,.75,s); lamp=mix(lamp*(1.-.62*bars),mean*(.55+.9*vary),far);
  vec3 c=mix(wall,frame,max(post,smoothstep(.84,.87,v))); c=mix(c,frame*.55,win*.8); float rail=(1.-smoothstep(.20,.22,v))*(1.-mid*.0); float gap=step(.03,v)*(1.-step(.17,v))*(1.-smoothstep(.10,.2,abs(fract(x*4.)-.5)))*g; c=mix(c,mix(frame*1.25,frame*.35,gap),rail); return c*mix(1.,.34,smoothstep(.48,1.,v)); }
#endif
void main(){
  vec3 eye=cameraPosition; float below=1.;
  #ifdef HOLE
    if(wpos.x>2.3&&eye.x<0.){ vec2 h=mix(eye.yz,wpos.yz,-eye.x/(wpos.x-eye.x)); if(h.x>0.&&h.x<${f2(DOOR.top)}&&abs(h.y)<${f2(DOOR.half)}) discard; } // 从门洞看进去是里面，不是这座楼阁的后墙
  #endif
  #ifdef MIRROR
    eye.y=-eye.y; below=.86;
  #endif
  vec3 way=wpos-eye; float dist=length(way); vec3 V=-way/dist, N=normalize(nrm), c=tint; if(dot(N,V)<0.) N=-N; int k=int(kd+.5);
  vec3 n3=normalize(ln); float t=abs(n3.x)>abs(n3.z)?lp.z:lp.x, v=lp.y, ft=fwidth(t)+1e-4; if(ft>1.) ft=length(fwidth(wpos)); vec3 o;
  if(k==4){ gl_FragColor=vec4(haze(c*(1.02+.35*max(dot(N,V),0.)),way),1.);${OUT} return; }
  #ifndef PLAIN
  if(k==3){ float f=1.-smoothstep(.15,.5,ft/.34), x=abs(fract(t/.34)-.5)*2., row=fract(v*2.3); N=bump(N,wpos,((1.-x*x)*.07+row*.014)*f); c*=mix(1.,.60+.52*(1.-x*x),f)*mix(1.,.85+.22*row,f); }
  if(k==5){ // 刻花：缠枝，一格一朵；线脚描金
    vec2 q=vec2(t,v)/.78; q.x+=.5*mod(floor(q.y),2.); vec2 e=fract(q)-.5; float r=length(e),a=atan(e.y,e.x),s=ft/.78, f=1.-smoothstep(.03,.13,s); float pt=.33*(.70+.30*cos(a*6.)), w=.02+s*1.3, hi=(1.-smoothstep(-w,w,r-pt))*(.4+1.6*r)+.7*(1.-smoothstep(.07,.07+w,r))+.5*(.5+.5*cos(r*30.-a*2.))*smoothstep(.34,.40,r)*smoothstep(.52,.46,r);
    N=bump(N,wpos,hi*.026*f); c*=mix(1.,.72+.42*clamp(hi,0.,1.),f); float line=(1.-smoothstep(.014,.014+w,abs(r-.42))); if(line*f>.45){ c=${col(0xe3a548)}; k=1; } }
  #endif
  #ifdef PLAIN
  if(k==3){ float u=(lp.x*n3.z-lp.z*n3.x)*34., s=fwidth(u), f=1.-smoothstep(.25,.8,s), x=abs(fract(u)-.5)*2.; c*=mix(.9,.62+.5*(1.-x*x),f); }
  #endif
  #ifdef OUTSIDE
  if(k==0&&n3.y>.9){ vec2 u=wpos.xz/vec2(1.5,1.); u.x+=.5*mod(floor(u.y),2.); vec2 e=.5-abs(fract(u)-.5); float s=length(fwidth(u))*.7, id=fract(sin(dot(floor(u),vec2(127.1,31.7)))*43758.5); c*=mix(vec3(.80,.76,.72),vec3(1.),id)*mix(1.,.62,(1.-smoothstep(.015,.015+s,min(e.x,e.y)))*(1.-smoothstep(.1,.5,s))); float wo=texture2D(grain,wpos.xz*.043+.3).r; c*=(.86+.3*texture2D(grain,wpos.xz*.21).r)*mix(.80,1.08,smoothstep(.35,.62,wo)); }
  #endif
  #ifdef PLAIN
  if(k==2){ float u=lp.x*n3.z-lp.z*n3.x, lit1; vec3 L=sun(wpos), e=facade(c,u,${col(0xe9c9b6)},${col(0x8c3a3c)},length(fwidth(wpos))*.6,lit1);
    #ifdef MIRROR
      e=${col(0xb98078)}*.6; lit1=.16;
    #endif
    vec3 o=e*(dim(N)*.85+lamps(wpos,N)*.55)*(.5+.5*ao)+heaven(reflect(-V,N))*.05+${col(0xffc37a)}*lit1*1.05; gl_FragColor=vec4(haze(o*below,way),1.);${OUT} return; }
  #endif
  if(k==2){ // 窗：里面有光，看得见远处的楼阁
    vec3 lamp=c*(1.12+.12*sin(clock*.4+lp.x+wpos.x));
    #ifndef PLAIN
      vec3 inside=seen(normalize(vec3(-V.x,-V.y*.6,-V.z)+vec3(sin(wpos.x*.7),0.,cos(wpos.z*.9))*.5),2.); lamp=lamp*.62+inside*.55; vec2 q=vec2(t,v)/.30; float l=min(abs(fract(q.x+q.y)-.5),abs(fract(q.x-q.y)-.5)), f=ft/.30*1.4, bar=(1.-smoothstep(.06,.06+f,l))*min(1.,.12/f); lamp=mix(lamp,${col(0xa8662c)}*.8,bar*.8);
    #endif
    #ifdef OUTSIDE
      lamp*=.62;
    #endif
    gl_FragColor=vec4(haze(lamp*(.6+.4*ao)*below,way),1.);${OUT} return; }
  vec3 L=sun(wpos), R=reflect(-V,N), lit=lamps(wpos,N), amb=dim(N); float rim=pow(1.-max(dot(N,V),0.),3.);
  if(k==1){ vec3 deep=pow(c,vec3(1.4))*.55, g=mix(deep,c,smoothstep(.1,.9,ao));
    #ifdef PLAIN
      vec3 e=heaven(R)*1.1;
    #else
      vec3 e=seen(R,3.2);
    #endif
    o=g*(e*(.35+.9*ao)+lit*.42*ao+amb*.25)+${col(0xfff0c8)}*pow(max(dot(R,L),0.),28.)*.8*ao; o=mix(o,e,rim*.4*ao); }
  else { float a=texture2D(grain,(vec2(t,v)-vec2(dot(V.xz,vec2(1.)),V.y)*.5)*.05+.37).r; o=c*(.84+.32*a)*(amb+lit*.74*(k==3?1.:.95))*ao;
    #ifdef PLAIN
      o+=heaven(R)*(.05+.4*rim)*(.4+.6*ao);
    #else
      o=mix(o,seen(R,k==3?3.:2.2),(.05+.42*rim)*(.35+.65*ao)); o+=vec3(1.,.94,.8)*pow(max(dot(R,L),0.),50.)*.5*ao;
    #endif
    #ifndef OUTSIDE
      o+=c*c*.16; // 自己有光
    #endif
  }
  gl_FragColor=vec4(haze(o*below,way),1.);${OUT} }`;

const PATH = `float ways(vec2 p){ vec2 q=vec2(p.x-${f2(PLAZA.x)},abs(p.y)); float d=length(q)-${f2(PLAZA.r + .35)}; d=min(d,max(abs(p.y)-${f2(AVENUE.half + .35)},max(-p.x-40.,p.x-${f2(AVENUE.x1)}))); d=min(d,max(abs(q.x)-${f2(SIDE.lane + .35)},max(20.-q.y,q.y-${f2(SIDE.z)}))); return min(d,length(q-vec2(0.,${f2(SIDE.z)}))-${f2(SIDE.r + .5)}); }`;
// 宝地：透得见下面的楼阁（地里那一份倒影先画好，这里盖上一层）。路是玫瑰白的宝砖、金绳描边；路外是深紫的水晶
const FLOOR = `varying vec3 wpos; uniform sampler2D grain; uniform float clock; ${INNER} ${PATH}
float lotus(vec2 e,float n,float r0){ float r=length(e),a=atan(e.y,e.x); return r-r0*(.72+.28*abs(cos(a*n*.5))); }
void main(){ vec3 way=wpos-cameraPosition; float dist=length(way); vec3 d=way/dist; float nv=-d.y; vec2 p=wpos.xz; float px=length(fwidth(p))*.7+1e-4, w=ways(p), road=1.-smoothstep(0.,px,w);
  float g0=texture2D(grain,p*.017+.2).r, g1=texture2D(grain,(p+d.xz/max(nv,.08)*1.6)*.06).r; vec3 body=mix(${col(0x4a2a78)},${col(0x8a3f74)},g0)*(.55+.7*g1); // 路外
  vec2 q=p/5.2; vec2 e=fract(q)-.5; float s=px/5.2, near=1.-smoothstep(.02,.09,s); float l1=lotus(e,8.,.40), l2=lotus(e,8.,.24), l3=length(e)-.07, corner=lotus(fract(q+.5)-.5,4.,.17);
  vec3 out1=body; out1=mix(out1,${col(0xb8527c)}*.75,(1.-smoothstep(0.,s,l1))*.6*near); out1=mix(out1,${col(0x5a49a8)},(1.-smoothstep(0.,s,l2))*.7*near); out1=mix(out1,${col(0xe0a45a)},(1.-smoothstep(0.,s,l3))*near); float ln=min(min(abs(l1),abs(l2)),abs(corner)); out1=mix(out1,${col(0xe6ac58)},(1.-smoothstep(.004,.004+s,ln))*near*.9*min(1.,.012/s));
  // 路上：小一号的宝砖，一块一色；广场绕着座一圈一圈
  vec2 u=p/1.3; vec2 c2=p-vec2(${f2(SEAT.x)},0.); float rr=length(c2), pz=1.-smoothstep(-.5,.5,length(p-vec2(${f2(PLAZA.x)},0.))-${f2(PLAZA.r)}); if(pz>.5){ float ring=floor(rr/1.3), n=max(6.,floor(rr*4.8/6.)*6.); u=vec2(atan(c2.y,c2.x)*.15915494*n+ring*.5,rr/1.3); }
  vec2 ce=fract(u)-.5; float id=fract(sin(dot(floor(u),vec2(12.99,78.23)))*43758.5), s2=px/1.3, n2=1.-smoothstep(.03,.16,s2); vec3 in1=mix(${col(0xe6bcae)},${col(0xc88fa8)},id); in1=mix(in1,${col(0xa583c4)},step(.80,id)*.8); float f1=lotus(ce,6.,.34); in1=mix(in1,${col(0xf8e4cf)},(1.-smoothstep(0.,s2,f1))*.7*n2); float seam=.5-max(abs(ce.x),abs(ce.y)); in1=mix(in1,${col(0xdca04c)},(1.-smoothstep(.02,.02+s2,min(seam,abs(f1))))*n2*.9*min(1.,.05/s2)); in1=mix(in1,${col(0xd8a49c)},1.-n2);
  float hue=fract(g1*2.+dot(d.xz,p)*.02+id*.3); vec3 bow=.5+.5*cos(6.2832*(hue+vec3(0.,.33,.67))); in1*=1.+.22*(bow-.5)*n2; // 一一步间，现种种色像
  vec3 c=mix(out1,in1*.52,road); vec3 b=CHAIR-wpos; float y=length(b); c*=mix(.62,1.,road)*(.55+${col(0xffe9bd)}*(1.9/(1.+y*y/420.)+.55*pow(max(0.,dot(normalize(way*vec3(1.,0.,1.)),vec3(1.,0.,0.))),3.)));
  float cord=abs(w)-.10, on=(1.-smoothstep(0.,px*1.2,cord))*min(1.,.2/px); c=mix(c,${col(0xf0b352)}*1.15,on);
  float fr=mix(.20,.11,road)+.34*pow(1.-nv,3.2); fr=min(.52,fr)*(1.-on*.75); vec3 fog=veil(c,way); gl_FragColor=vec4(fog,1.-fr);${OUT} }`;
const GROUND = `varying vec3 wpos; uniform sampler2D grain; uniform float clock; ${OUTER}
float n1(vec2 p){ return texture2D(grain,p).r; }
void main(){ vec3 way=wpos-cameraPosition; float dist=length(way); vec3 V=-way/dist; vec2 p=wpos.xz; float px=length(fwidth(p))*.7+1e-4; float edge=n1(p*.006)*26.+n1(p*.023)*7., shore=length((p-vec2(-24.,0.))*vec2(.9,1.32))-(74.+edge*.6);
  vec3 c; if(shore>0.){ // 海
    vec2 a=p*.035+vec2(clock*.010,clock*.004), b=p*.011-vec2(clock*.003,0.); float e=.6/(1.+dist*.012); vec3 N=normalize(vec3((n1(a+.01)-n1(a-.01))*e*3.+(n1(b+.01)-n1(b-.01))*e*3.,1.,(n1(a.yx+.31)-n1(a.yx+.29))*e*3.)); vec3 R=reflect(-V,N); R.y=abs(R.y); float fr=.04+.86*pow(1.-max(dot(N,V),0.),4.); vec3 deep=mix(${col(0x6cc4ba)},${col(0x1d6f8c)},smoothstep(0.,46.,shore)); c=mix(deep*.72,heaven(R),fr)+${col(0xffe0a8)}*pow(max(dot(R,LAMP),0.),180.)*2.; float foam=smoothstep(.55,.72,n1(p*.09+clock*.01)+.35*(1.-smoothstep(0.,3.2,abs(shore-1.6-1.2*sin(clock*.35+n1(p*.02)*9.))))); c=mix(c,vec3(.95),foam*(1.-smoothstep(3.,9.,shore))*.8); }
  else { float g=n1(p*.045), h=n1(p*.31+.3), k=n1(p*.013); c=mix(${col(0x5f8a3c)},${col(0x9db45a)},g*.7+k*.4)*(.72+.5*h); 
    float fl=smoothstep(.62,.70,n1(p*.21+.7))*smoothstep(.45,.62,k)*(1.-smoothstep(30.,80.,dist)); vec2 fc=floor(p*5.); float r=fract(sin(dot(fc,vec2(12.98,78.2)))*4375.); vec2 fe=fract(p*5.)-.5; c=mix(c,mix(${col(0xfff0e0)},${col(0xf0938c)},step(.5,r)),fl*step(.45,r)*(1.-smoothstep(.14,.22,length(fe)))*(1.-smoothstep(.02,.12,px)));
    c=mix(${col(0xe6cf9f)}*(.9+.2*h),c,smoothstep(-1.,-6.,shore+g*3.)); // 沙岸
    float ax=abs(p.y), wr=${f2(YARD.road)}+${f2(YARD.court - YARD.road)}*step(${f2(YARD.from)},p.x), rd=max(ax-wr,max(p.x+${f2(-YARD.x0 - .6)},${f2(YARD.west - 6)}-p.x)); if(rd<.6){ vec2 wob=vec2(n1(p*.37),n1(p*.37+.5))-.5; float row=floor(p.y/1.06); vec2 u=vec2(p.x/(1.35+.5*fract(sin(row*17.3)*91.7))+fract(sin(row*7.1)*53.3),p.y/1.06)+wob*.055; vec2 e=.5-abs(fract(u)-.5); float id=fract(sin(dot(floor(u),vec2(127.1,31.7)))*43758.5), id2=fract(id*37.7), s=px*1.1, near=1.-smoothstep(.08,.45,s);
      // 旧石路：一块一色，边角磨圆、缺口，缝里长苔，中间走得发白，边上潮、发暗，几块有裂
      float chip=n1(p*.9+id)*.055+.012, edge2=min(e.x*1.5,e.y), seam=1.-smoothstep(chip,chip+.02+s,edge2), worn=1.-smoothstep(.0,3.6,ax), damp=smoothstep(.50,.72,n1(p*.052+.1)); vec3 st=mix(${col(0xd9c8aa)},${col(0xb39c7c)},id); st=mix(st,${col(0x9fa396)},step(.72,id2)*.55); st=mix(st,${col(0xc79f80)},step(id2,.13)*.5); st*=(.74+.42*h)*(.90+.22*n1(p*1.7)); st=mix(st,st*1.16+.02,worn*.6); st*=1.-.26*damp*(1.-worn*.6);
      st*=1.+.10*near*((e.x<.09?sign(fract(u.x)-.5):0.)*.5+(e.y<.10?sign(.5-fract(u.y)):0.)); float crack=(1.-smoothstep(.004,.010+px*.6,abs(n1(p*.13+id*3.)-.5)))*step(.70,fract(id*11.))*near; st*=1.-.42*crack; float moss=smoothstep(.42,.60,n1(p*.17+.6))*(.35+.65*smoothstep(1.5,4.5,ax)); st=mix(st,mix(${col(0x6b5a42)},${col(0x66803f)},moss)*(.6+.5*h),seam*mix(.45,.9,near)); st=mix(st,${col(0x7d9250)}*(.7+.5*h),moss*smoothstep(.66,.78,n1(p*.6))*.6);
      vec2 q=vec2(p.x+24.,p.y); float ro=length(q); if(ro<9.){ float old=.55+.45*smoothstep(.35,.6,n1(p*.12+.2)); float an=atan(q.y,q.x), pet=ro-6.6*(.76+.24*abs(cos(an*4.))), p2=ro-3.4*(.76+.24*abs(cos(an*4.+.8))); st=mix(st,${col(0xc77f62)},(1.-smoothstep(0.,px,pet))*.45*old); st=mix(st,${col(0x4d8f80)},(1.-smoothstep(0.,px,p2))*.5*old); st=mix(st,${col(0xe0b05a)},(1.-smoothstep(.06,.06+px,min(min(abs(pet),abs(p2)),abs(ro-8.2))))*.8*old); }
      float cb=smoothstep(.25,.25+px,rd+.45); st=mix(st,mix(${col(0xdccbab)},${col(0xb7a586)},n1(p*.33))*(.8+.35*h),cb); vec2 pq=abs(vec2(p.x+24.,ax-14.4))-vec2(7.95,4.25); float ph=max(pq.x,pq.y); st*=1.-.30*(1.-smoothstep(0.,1.1,ph)); c=mix(c,st,1.-smoothstep(.5,.5+px,rd)); }
    // 落花：树底下、路边多，路中间少
    { vec2 fq=p*3.4; vec2 fi=floor(fq); float r1=fract(sin(dot(fi,vec2(12.98,78.2)))*4375.), r2=fract(r1*57.3); vec2 fe=fract(fq)-.5-(vec2(r1,r2)-.5)*.6; float an=r1*40.; fe=vec2(fe.x*cos(an)-fe.y*sin(an),(fe.x*sin(an)+fe.y*cos(an))*1.7); float dens=smoothstep(3.,6.5,ax)*(1.-smoothstep(13.,22.,ax))*smoothstep(-94.,-84.,p.x)*smoothstep(-20.,-34.,p.x)*.9+.10+.35*smoothstep(.5,.66,n1(p*.03)), sz=px*3.4; vec3 pc=mix(${col(0xf4a9b0)},${col(0xfff0ea)},r2); c=mix(c,pc,step(1.-dens*.62,fract(r1*91.7))*(1.-smoothstep(.17,.17+sz,length(fe)))*(1.-smoothstep(.25,.9,sz))*step(shore,-8.)); c=mix(c,${col(0xeab9b4)},dens*.16*smoothstep(.25,.9,sz)*step(shore,-8.)); }
    float sh=smoothstep(3.,-1.,ax-34.)*smoothstep(-15.6,-13.2,p.x); c*=1.-.35*sh; c*=dim(vec3(0.,1.,0.))+lamps(wpos,vec3(0.,1.,0.))*.62; }
  gl_FragColor=vec4(veil(c,way),1.);${OUT} }`;

export function materials(uniforms, low) {
  const make = (name, vertexShader, fragmentShader, rest = {}) => { const m = new T.ShaderMaterial({ side: T.FrontSide, uniforms, vertexShader, fragmentShader: (low ? '#define LOW\n' : '') + fragmentShader, ...rest }); m.name = name; return m; };
  const over = { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
  const AWAY = 'if(modelMatrix[3].y<-999.){ gl_Position=vec4(2.,2.,2.,1.); return; }'; // 还没轮到这一边：先编译好，不画
  const flat = `varying vec3 wpos; void main(){ vec4 w=modelMatrix*vec4(position,1.); wpos=w.xyz; ${AWAY} gl_Position=projectionMatrix*viewMatrix*w; }`;
  const dome = `varying vec3 r; void main(){ r=position; ${AWAY} vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`;
  const motes = `vec3 stars(vec3 d){ vec2 q=round2(d)*vec2(220.,110.); vec2 i=floor(q), e=fract(q)-.5; float h=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5); vec2 o=vec2(fract(h*17.),fract(h*31.))*.6-.3; return ${col(0xffe6b0)}*step(.72,h)*exp(-dot(e-o,e-o)*90.)*(.5+.5*sin(clock*.7+h*60.)); }`;
  const inside = `varying vec3 r; uniform sampler2D grain; uniform float clock; ${INNER} ${motes} void main(){ vec3 d=normalize(r); vec3 c=heaven(d); float h=abs(d.y); vec3 s=normalize(CORE-cameraPosition*vec3(1.,sign(d.y),1.)); vec3 e=vec3(d.x,h,d.z); float k=max(0.,dot(e,s)), ang=acos(min(1.,k)); vec3 u=normalize(cross(s,vec3(0.,1.,0.))), w=cross(u,s); vec2 a=normalize(vec2(dot(e,u),dot(e,w))+1e-5); float ray=smoothstep(.42,.70,texture2D(grain,a*.37+vec2(.3,clock*.0005)).r*.6+texture2D(grain,a*.8+vec2(.7-clock*.0008,.1)).r*.4)*exp(-ang*1.3)*smoothstep(.02,.16,ang); c+=${col(0xffe0a0)}*ray*.35;
    float m=texture2D(grain,vec2(atan(d.z,d.x)*.31831*3.,h*3.1)+vec2(clock*.0004,.1)).r; c*=.90+.22*m; c+=stars(d)*smoothstep(.03,.2,h); gl_FragColor=vec4(c,1.);${OUT} }`;
  const place = `vec4 w=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
  mat3 im=mat3(instanceMatrix); vec3 sq=vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])); w=instanceMatrix*w; n=im*(n/sq);
#endif
  w=modelMatrix*w; n=mat3(modelMatrix)*n; wpos=w.xyz; nrm=normalize(n);
#ifdef MIRROR
  w.y=-w.y;
#endif
  gl_Position=projectionMatrix*viewMatrix*w;`;
  const jewel = (name, def, air, rest = {}) => make(name, `${def}attribute float shine;
#ifdef DYE
attribute vec3 dye;
#endif
varying vec3 wpos,nrm,lp,ln,tint; varying float ao,kd;
#ifdef PLAIN
varying float vary,whole;
#endif
void main(){ ${place} lp=position; ln=normal; tint=color; float k=floor(shine/8.+.001); kd=shine-k*8.; ao=1.-k/127.;
#ifdef DYE
  if(abs(kd-3.)<.4) tint*=dye;
  float big=length(im[0]);
  #ifdef PLAIN
  whole=big; vary=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*437.5); // 有多大、哪一座：几间窗、哪几间亮
  #else
  lp*=mix(1.,big,step(big,.9)+step(6.,big));
  #endif
#endif
}`, def + JEWEL(air), { vertexColors: true, ...rest });
  const thread = (name, w, hex, glow) => make(name, `attribute vec3 way; attribute vec2 edge; uniform vec2 view; varying vec3 wpos; varying float fade,e; void main(){ vec4 p=modelMatrix*vec4(position,1.); wpos=p.xyz; vec3 V=cameraPosition-wpos; float d=length(V), px=d/view.y*1.04, w=max(${w.toFixed(3)},px*.75); fade=${w.toFixed(3)}/w; e=edge.x; vec3 s=cross(way,V); p.xyz+=normalize(s+1e-6)*edge.x*w; gl_Position=projectionMatrix*viewMatrix*p; }`, `varying vec3 wpos; varying float fade,e; ${INNER} void main(){ float a=fade*(1.-.35*e*e); gl_FragColor=vec4(veil(${col(hex)}*${glow},wpos-cameraPosition),1.);${OUT} gl_FragColor.rgb*=a; gl_FragColor.a=a; }`, over);
  const spot = (name, body, move = '', big = '1.') => make(name, `attribute vec4 spot; uniform vec2 view; uniform float clock; varying vec2 q; varying vec3 wpos,X,Y,Z; varying float fade,id; void main(){ q=position.xy; id=fract(spot.x*3.7+spot.z*1.9+spot.y); vec3 c=spot.xyz; ${move} c=(modelMatrix*vec4(c,1.)).xyz; vec4 v=viewMatrix*vec4(c,1.); float r0=spot.w*${big}, r=max(r0,-v.z/view.y*1.04*1.6); fade=min(1.,r0*r0/(r*r)*1.6); wpos=c; X=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); Z=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]); v.xy+=position.xy*r; gl_Position=projectionMatrix*v; }`, `varying vec2 q; varying vec3 wpos,X,Y,Z; varying float fade,id; uniform float clock; ${INNER} void main(){ float r=length(q); if(r>1.) discard; ${body} }`, over);
  const sprite = (name, def, y, dimmed) => make(name, `${def}attribute vec4 spot; attribute vec3 dye; attribute vec2 which; uniform float gate; varying vec2 uv2; varying vec3 wpos,hue; void main(){ if(gate>.5&&spot.x<40.){ gl_Position=vec4(2.,2.,2.,1.); return; } vec3 c=(modelMatrix*vec4(spot.xyz,1.)).xyz; vec3 s=normalize(vec3(cameraPosition.z-c.z,0.,c.x-cameraPosition.x)); c+=s*position.x*spot.w*.5; c.y+=(position.y*.5+.5)*spot.w; uv2=vec2((which.x+position.x*.49+.5)*.25,position.y*.496+.5); hue=dye; wpos=c; c.y*=${y}; gl_Position=projectionMatrix*viewMatrix*vec4(c,1.); }`, `varying vec2 uv2; varying vec3 wpos,hue; uniform sampler2D sil; ${INNER} void main(){ vec4 t=texture2D(sil,uv2); if(t.a<.02) discard; t.rgb/=t.a; vec3 eye=cameraPosition; eye.y*=${y}; vec3 c=mix(${col(0xeac0a0)},hue*1.5,t.g)*t.r*(dim(vec3(0.,.4,0.))+${col(0xffdca0)}*.55)+${col(0xffcf88)}*t.b*1.05; gl_FragColor=vec4(veil(c*${dimmed},wpos-eye),1.);${OUT} gl_FragColor=vec4(gl_FragColor.rgb*t.a,t.a); }`, over);
  const only = { colorWrite: false };
  return {
    skyOut: make('sky', dome, `varying vec3 r; uniform sampler2D grain; uniform float clock; ${OUTER} void main(){ vec3 d=normalize(r), c=heaven(d); vec2 q=d.xz/(max(d.y,0.)+.16); float m=texture2D(grain,q*.055+vec2(clock*.0008,.2)).r*.6+texture2D(grain,q*vec2(.13,.17)+vec2(clock*.0012,.6)).r*.28+texture2D(grain,q*.41).r*.12, a=smoothstep(.44,.66,m)*smoothstep(.02,.12,d.y)*(1.-smoothstep(.6,.95,d.y)); c=mix(c,mix(${col(0xe9c9b4)},${col(0xfffaf0)},smoothstep(.5,.75,m)*.7+.3*max(0.,dot(d,LAMP))),a*.75); gl_FragColor=vec4(c,1.);${OUT} }`, { side: T.BackSide, depthWrite: false }),
    skyIn: make('inner-sky', dome, inside, { side: T.BackSide, depthWrite: false }),
    skyDoor: make('door-sky', 'varying vec3 r; void main(){ vec4 w=modelMatrix*vec4(position,1.); r=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=gl_Position.w; }', inside, { side: T.DoubleSide, depthWrite: false }),
    punch: make('punch', 'void main(){ gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); gl_Position.z=gl_Position.w; }', 'void main(){ gl_FragColor=vec4(0.); }', { ...only, side: T.DoubleSide, depthFunc: T.AlwaysDepth }),
    mask: make('mask', 'void main(){ gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', 'void main(){ gl_FragColor=vec4(0.); }', { ...only, side: T.DoubleSide }),
    ground: make('ground', flat, GROUND), floor: make('floor', flat, FLOOR, { ...over, side: T.FrontSide, blendSrc: T.SrcAlphaFactor }),
    tower: jewel('tower', '#define OUTSIDE\n#define HOLE\n', OUTER),
    out: jewel('out', '#define OUTSIDE\n', OUTER), near: jewel('near', '#define DYE\n', INNER), mid: jewel('mid', '#define DYE\n#define PLAIN\n', INNER), under: jewel('under', '#define DYE\n#define PLAIN\n#define MIRROR\n', INNER, { side: T.BackSide }), one: jewel('one', '', INNER),
    far: sprite('far', '', '1.', '1.'), farUnder: sprite('far-under', '', '-1.', '.86'), net: thread('net', .016, 0xf0b85e, '1.0'),
    bead: spot('bead', `float s=min(1.,r), z=sqrt(max(0.,1.-s*s)); vec3 n=normalize(X*q.x+Y*q.y+Z*z), v=normalize(wpos-cameraPosition), a=seen(reflect(v,n),1.5), b=seen(refract(v,n,.68)*vec3(1.,-1.,1.),1.); vec3 c=b*.95+a*(.15+.85*pow(1.-z,2.))+vec3(1.,.95,.85)*pow(max(0.,dot(reflect(v,n),normalize(vec3(.8,.5,.2)))),40.)*1.2; gl_FragColor=vec4(veil(c*1.15,wpos-cameraPosition),1.);${OUT} float k=fade*(1.-smoothstep(.86,1.,r)); gl_FragColor=vec4(gl_FragColor.rgb*k,k);`),
    dust: spot('dust', `float g=pow(1.-r,2.)*(.35+.65*pow(.5+.5*sin(clock*(1.1+id)+id*60.),4.)); vec3 c=${col(0xffdc8c)}*1.3; gl_FragColor=vec4(c*g,g*.35)*fade;`, 'c.y=mod(c.y-clock*(.22+.2*id),17.); c.x+=sin(clock*.3+id*40.)*.6; c.z+=cos(clock*.23+id*70.)*.6;'),
    glow: spot('glow', `float g=pow(1.-r,2.4)*(.94+.06*sin(clock*.5+id*20.)); gl_FragColor=vec4(${col(0xffdf9c)}*g*.62,g*.34);`),
    mirror: make('mirror', 'varying vec3 wpos,n; varying vec2 q; void main(){ q=position.xz; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); wpos=w.xyz; n=normalize(mat3(instanceMatrix)*vec3(0.,1.,0.)); gl_Position=projectionMatrix*viewMatrix*w; }', `varying vec3 wpos,n; varying vec2 q; ${INNER} void main(){ vec3 v=normalize(wpos-cameraPosition), N=normalize(n); if(dot(N,v)>0.) N=-N; float r=length(q); vec3 u=normalize(cross(N,vec3(0.,1.,0.))); N=normalize(N+(u*dot(q,vec2(1.,0.))+vec3(0.,1.,0.)*q.y)*.55); vec3 R=reflect(v,N), c=seen(normalize(R*60.+wpos-vec3(${f2(PLAZA.x - 4)},5.,0.)),1.7)*1.3+${col(0xffd9a8)}*.10; c*=1.-.35*smoothstep(.86,1.,r); c=mix(c,${col(0xf0c070)},(1.-smoothstep(.006,.016,abs(r-.88)))*.7); gl_FragColor=vec4(veil(c,wpos-cameraPosition),1.);${OUT} }`, { side: T.DoubleSide }),
    aura: make('aura', 'varying vec2 q; varying vec3 wpos; void main(){ q=position.zy; vec4 w=modelMatrix*vec4(position,1.); wpos=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', `varying vec2 q; varying vec3 wpos; uniform float clock; uniform sampler2D grain; void main(){ float r=length(q)/2.6, a=atan(q.y,q.x), ray=texture2D(grain,vec2(a*.4775+clock*.002,.31)).r*.6+texture2D(grain,vec2(-a*.955,.77+clock*.0015)).r*.4; float ring=exp(-pow((r-1.)*13.,2.))*.95+exp(-pow((r-1.22)*24.,2.))*.5, disc=(1.-smoothstep(.0,1.,r))*.42, full=1.-smoothstep(.93,1.0,r), out1=exp(-max(0.,r-1.)*1.5)*smoothstep(.34,.7,ray)*smoothstep(1.,1.12,r)*(1.-smoothstep(2.4,3.2,r))*.75; float g=disc+ring+out1; vec3 c=mix(${col(0xffd587)},${col(0xffffff)},clamp(1.1-abs(r-.9),0.,1.)*.6); vec3 disk=mix(${col(0xfff8e4)}*1.35,${col(0xffd694)}*1.1,smoothstep(0.,1.,r)); gl_FragColor=vec4(c*g*(1.-.45*full)+disk*full,max(g*.62,full*.97)); }`, over), // 环里面是一整面光，后面的楼阁不透出来
    wash: make('wash', 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', `uniform float wash; void main(){ gl_FragColor=vec4(vec3(1.,.955,.86)*wash,wash); }`, { ...over, depthTest: false }),
    light: make('door-light', 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', `varying vec2 q; void main(){ gl_FragColor=vec4(mix(${col(0xfff6e0)},${col(0xa8d8e0)},smoothstep(.2,1.,q.y))*1.1,1.);${OUT} }`, { side: T.FrontSide }),
  };
}
export const dustRows = (n) => { seedAt(31); return Array.from({ length: n }, () => [4 + rnd() * 88, rnd() * 17, (rnd() - .5) * 52, .035 + rnd() * .05]); };
