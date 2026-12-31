// 灵鹫山的光、空气和材质（docs/sutra/places/gijjhakuta.md「光和材质」）。早晨：太阳在东偏南，影子朝王舍城那边落。
// 山、石、树的影子只在建的时候算一次，存成一张「照太阳方向看过去最高到哪里」的图，画的时候查图，手机也不多画一遍。
import * as T from '../vendor/three.module.min.js';
import { PEEK } from './near-far.js';

export const SUN = new T.Vector3(.74, .53, .42).normalize(); // 和 art/vista/gijjhakuta.py 同一个
export const REACH = { x: -145, z: -116, w: 252, low: -30, high: 60 }; // 影子图盖住的范围：沿太阳方向投到 y = 0 的平面上
const n = (v) => v.toFixed(5), dx = SUN.x / SUN.y, dz = SUN.z / SUN.y;

// 天色、早晨的雾：近处清楚，远的一层层淡进天色；红绿蓝不一样快，远山先发蓝；谷底多一层晨雾
export const AIR = `const vec3 SUN=vec3(${n(SUN.x)},${n(SUN.y)},${n(SUN.z)});
vec3 heaven(vec3 u){ float s=max(dot(u,SUN),0.); vec3 low=mix(vec3(.60,.70,.78),vec3(1.02,.76,.50),pow(.5+.5*dot(normalize(u.xz+1e-4),normalize(SUN.xz)),2.4));
  vec3 c=mix(low,vec3(.115,.335,.64),1.-exp(-3.6*max(u.y+.02,0.))); return c+vec3(1.,.72,.40)*(.22*pow(s,6.)+.30*pow(s,40.)); }
vec3 veil(vec3 c,vec3 p,float far){ vec3 v=p-cameraPosition; float d=length(v); v/=d; float q=d*.0010+far*(max(d-90.,0.)*.0011+pow(max(d-150.,0.)*.0042,1.7)*.62), mist=far*.5*smoothstep(120.,360.,d)*exp(-max(p.y+2.,0.)/12.);
  vec3 t=exp(-q*vec3(.80,1.,1.22))*(1.-mist); return mix(heaven(normalize(vec3(v.x,abs(v.y)*.25+.03,v.z)))*vec3(.93,.95,.98),c,t); }
vec3 soft(vec3 c){ vec3 o=max(c-.72,0.); return min(c,.72)+.28*(1.-exp(-o/.28)); }`;

const VERT = `attribute vec4 color; attribute vec4 normal4; varying vec3 wpos; varying vec4 tint; varying vec4 nor; varying vec4 air;
${AIR}
void main(){ vec4 w=modelMatrix*vec4(position,1.); wpos=w.xyz; tint=vec4(color.rgb*color.rgb,color.a*1.6); nor=normal4; vec3 v=wpos-cameraPosition; float d=length(v); v/=max(d,.01); if(nor.w>.1&&nor.w<.5) tint=mix(tint,vec4(.44,.32,.20,1.05),smoothstep(5.,14.,d)); /* 板缝：远了不到一个像素宽，淡掉，走动时不闪 */ air=vec4(heaven(normalize(vec3(v.x,abs(v.y)*.25+.03,v.z)))*vec3(.93,.95,.98),1.-exp(-d*.0010)); gl_Position=projectionMatrix*viewMatrix*w; }`; // 近处空气淡，在顶点算就够
// 影子图：查一点有没有太阳。lit 四格，叶和草够用；sunlit 九格，石和地用
const LOOK = `float top(ivec2 q,float y){ vec2 h=texelFetch(high,q,0).rg; return step((h.r*65280.+h.g*255.)*${n((REACH.high - REACH.low) / 65535)}${REACH.low < 0 ? '-' : '+'}${n(Math.abs(REACH.low))},y); }
float lit(vec3 p){ vec2 t=(vec2(p.x-p.y*${n(dx)},p.z-p.y*${n(dz)})-vec2(${n(REACH.x)},${n(REACH.z)}))*float(textureSize(high,0).x)/${n(REACH.w)}; ivec2 i=ivec2(floor(t)); vec2 f=t-floor(t); if(min(i.x,i.y)<1||max(i.x,i.y)>textureSize(high,0).x-2) return 1.;
  return mix(mix(top(i,p.y),top(i+ivec2(1,0),p.y),f.x),mix(top(i+ivec2(0,1),p.y),top(i+ivec2(1),p.y),f.x),f.y); } // 叶和草：四格就够`;
const LIT = `varying vec3 wpos; varying vec4 tint; varying vec4 nor; varying vec4 air; uniform vec4 peek; uniform sampler2D high;
${AIR}
${LOOK}
float sunlit(vec3 p){ vec2 t=(vec2(p.x-p.y*${n(dx)},p.z-p.y*${n(dz)})-vec2(${n(REACH.x)},${n(REACH.z)}))*float(textureSize(high,0).x)/${n(REACH.w)}; ivec2 i=ivec2(floor(t)); vec2 f=t-floor(t);
  if(min(i.x,i.y)<1||max(i.x,i.y)>textureSize(high,0).x-2) return 1.; float y=p.y+.05; vec3 a=vec3(.5*(1.-f.x)*(1.-f.x),.5+f.x-f.x*f.x,.5*f.x*f.x), b=vec3(.5*(1.-f.y)*(1.-f.y),.5+f.y-f.y*f.y,.5*f.y*f.y); float s=0.;
  for(int j=0;j<3;j++) s+=b[j]*(a.x*top(i+ivec2(-1,j-1),y)+a.y*top(i+ivec2(0,j-1),y)+a.z*top(i+ivec2(1,j-1),y)); return s; }
vec3 day(vec3 alb,vec3 m,float vis,float ao){ return alb*(vec3(2.30,1.86,1.36)*max(dot(m,SUN),0.)*vis+mix(vec3(.30,.235,.16),vec3(.42,.54,.74),m.y*.5+.5)*ao); }
vec3 facing(){ vec3 m=normalize(nor.xyz); return nor.w<.5&&dot(m,cameraPosition-wpos)<0.?-m:m; }
vec3 tip(vec3 m,vec3 g,float deep){ return normalize(m-deep*(g-m*dot(g,m))); }
void put(vec3 c,float a){ gl_FragColor=vec4(soft(mix(c,air.rgb,air.a)),a);
#include <colorspace_fragment>
}`;
const HOLE = `if(wpos.y>peek.y-1.){ ${PEEK} }`; // 脚下的石阶留着
// 石：底色干净，只有大块、很慢的明暗和少数裂纹。同一张图用两遍：凹凸、裂纹照一个尺度，深浅照另一个尺度、另一个角度，叠起来看不出重复。
// 图：红 = 高低（裂纹最低），绿 = 很淡的细粒，蓝 = 大块的起伏。rockSlope：红、绿 = 往哪边斜，蓝 = 高低。slow 是十几米一变的明暗（变得慢，在顶点查就够，STONE）：竖的面上一层是往下淌的水渍、一层是横的岩层；裂纹只在 slow 低的地方有
const ROCK = `uniform sampler2D rock,rockSlope; const mat2 TURN=mat2(.506,.341,-.341,.506);
vec3 rocky(vec3 m,vec3 p,float s,out vec3 g){ vec3 w=pow(abs(m),vec3(5.)); w/=w.x+w.y+w.z; vec2 a=p.zy*s,b=p.xz*s+.37,c=p.xy*s+.71; vec3 x=texture2D(rockSlope,a).rgb,y=texture2D(rockSlope,b).rgb,z=texture2D(rockSlope,c).rgb; float h=x.b*w.x+y.b*w.y+z.b*w.z; x=(x-.5)*w.x; y=(y-.5)*w.y; z=(z-.5)*w.z;
  g=vec3(y.x+z.x,x.y+z.y,x.x+y.y); return vec3(h,texture2D(rock,TURN*a).gb*w.x+texture2D(rock,TURN*b).gb*w.y+texture2D(rock,TURN*c).gb*w.z); }
vec3 stony(vec3 base,vec3 m,vec3 t,float slow,float ao,float rough,out float damp){ float zone=smoothstep(.56,.42,slow), crack=1.-smoothstep(.03,.17,t.r); vec3 c=base*mix(1.,mix(.90,1.09,t.g),rough)*mix(.70,1.13,smoothstep(.34,.65,slow))*(1.-.50*crack*mix(.25,1.,zone));
  c=mix(c,vec3(dot(c,vec3(.4,.45,.15)))*vec3(1.13,1.06,.97),max(.34*smoothstep(.46,.66,t.b*.35+slow*.65),.55*(1.-smoothstep(.40,.85,ao)))); // 层缝、石脚偏灰
  float why=max(1.-smoothstep(.30,.50,ao),.8*(1.-smoothstep(-.30,.12,dot(m,SUN)))); damp=why*smoothstep(.54,.72,slow*.55+t.b*.45+.10*crack); // 青苔、水渍只在背阴、石缝、石脚，而且只长一部分
  return mix(c,mix(vec3(.10,.125,.04),vec3(.19,.21,.065),t.g),damp*.72); }`;

const STONE = VERT.replace('void main(){', `uniform sampler2D rock; varying float vSlow;
void main(){`).replace('nor=normal4;', 'nor=normal4; vSlow=textureLod(rock,wpos.xz*.047+wpos.y*vec2(.011,.013),2.).b*.55+textureLod(rock,mat2(.6,-.8,.8,.6)*wpos.xz*.0137+wpos.y*vec2(.035,.095),2.).b*.45;');

export function materials(low) {
  const flat = (v) => { const t = new T.DataTexture(new Uint8Array(v), 1, 1); t.needsUpdate = true; return t; }; // 图还没有的时候（测试）
  const share = { peek: { value: new T.Vector4() }, high: { value: flat([0, 0, 0, 255]) }, rock: { value: flat([128, 128, 128, 255]) }, rockSlope: { value: flat([128, 128, 128, 255]) }, earth: { value: flat([128, 128, 0, 255]) }, earthSlope: { value: flat([128, 128, 0, 255]) }, contact: { value: flat([0, 0, 0, 255]) }, leaf: { value: null } };
  const make = (name, fragmentShader, more = {}) => Object.assign(new T.ShaderMaterial({ name, uniforms: share, vertexShader: more.vertexShader || VERT, fragmentShader: LIT + fragmentShader, side: T.DoubleSide, alphaToCoverage: !!more.cover }), {});
  // 会挖洞（discard）的程序让显卡不能先剔掉被挡的面，一格多花一毫秒多：石头和枝干各编两份，[平常的, 会挖洞的]，由 holes() 分块换
  const pair = (name, code, more) => [make(name, code.replace(HOLE, ''), more), make(name + '-hole', code, more)];
  return {
    share,
    stone: pair('peak-stone', `${ROCK} varying float vSlow; void main(){ ${HOLE} vec3 m=facing(), g; float slow=vSlow, slab=step(nor.w,.5); // 石板：每一块的纹错开，踏面磨平过、细纹淡；立面（rise）粗凿，照到踏面反上来的暖光
      vec3 real=normalize(cross(dFdx(wpos),dFdy(wpos))); float rise=slab*step(abs(real.y),.5); vec3 t=rocky(m*.35+abs(real)*sign(m),wpos+slab*vec3(tint.r*31.,0.,tint.g*47.),mix(.27,.37,slab)+.55*rise,g); float damp; vec3 c=stony(tint.rgb,m,t,slow,tint.a,1.-.4*slab*(1.-rise),damp), b=tip(m,g,mix(4.2,1.3+1.4*rise,slab)*mix(1.2,.6,smoothstep(.42,.62,slow)));
      c=mix(c,mix(vec3(.10,.125,.035),vec3(.21,.22,.07),t.g),rise*.55*smoothstep(.54,.68,slow*.6+t.b*.4)*smoothstep(1.,.6,tint.a)); // 立面的苔从阶脚往上
      put(day(c,b,sunlit(wpos+m*.09),tint.a*mix(.80,1.05,smoothstep(.05,.5,t.r)))+c*vec3(.34,.25,.15)*rise*tint.a,1.); }`, { vertexShader: STONE }),
    // 山坡：草、土、落叶；陡的地方露出岩石。tint.r = 离路多近，g = 干湿，b = 石头、树脚的暗
    hill: make('peak-hill', `uniform sampler2D earth,earthSlope,contact; ${ROCK} void main(){ vec3 m=facing(), e=texture2D(earth,wpos.xz*.30).rgb, w=texture2D(earth,mat2(.8,.6,-.6,.8)*wpos.xz*.061).rgb, r=texture2D(rock,vec2(wpos.x*.8+wpos.z*.6,wpos.y)*.17).rgb;
      float cliff=smoothstep(.80,.62,m.y+.24*(r.b-.5)), by=texture2D(contact,wpos.xz/154.+.5).r, bare=smoothstep(.42,.66,tint.r*.85+(w.g-.5)*1.3+(e.r-.5)*.5+.12+by*.45); // by：离石头脚多近
      vec3 grass=mix(vec3(.115,.155,.040),vec3(.34,.285,.10),clamp(tint.g+(w.r-.5)*1.5,0.,1.))*mix(.55,1.45,e.g), soil=mix(vec3(.245,.165,.10),vec3(.40,.285,.18),w.g)*mix(.66,1.25,e.r), c=mix(grass,soil,bare);
      c=mix(c,mix(vec3(.36,.16,.045),vec3(.46,.31,.09),e.g),smoothstep(.25,.6,e.b)*smoothstep(.35,.62,w.b+w.r*.7)*.85); float damp; vec3 rs=texture2D(rockSlope,vec2(wpos.x*.8+wpos.z*.6,wpos.y)*.17).rgb; c=mix(c,stony(vec3(.40,.31,.235),m,vec3(rs.b,r.gb),w.r*.6+r.b*.4,tint.a,1.,damp),cliff);
      vec2 q=mix(texture2D(earthSlope,wpos.xz*.30).rg,rs.rg,cliff)-.5; vec3 b=tip(m,mix(vec3(q.x,0.,q.y),vec3(q.x*.8,q.y,q.x*.6),cliff),mix(1.6,3.,cliff)); put(day(c,b,sunlit(wpos+m*.12)*(1.-.45*by),tint.a*(1.-.62*by)),1.); }`),
    // 枝干、草：没有贴图，亮处透一点光
    grove: pair('peak-grove', `void main(){ ${HOLE} vec3 m=facing(); float s=lit(wpos+m*.15); vec3 c=day(tint.rgb,m,s,min(tint.a,1.2)); c+=tint.rgb*vec3(.34,.34,.10)*s*nor.w*min(tint.a,1.); put(c,1.); }`),
    leaves: make('peak-leaves', `uniform sampler2D leaf; varying vec2 u; varying float s; void main(){ ${HOLE} vec4 t=texture2D(leaf,u); float a=clamp((t.a-.42)/max(fwidth(t.a),.0001)+.5,0.,1.); vec3 m=normalize(nor.xyz), v=normalize(wpos-cameraPosition); a*=smoothstep(.12,.36,abs(dot(normalize(cross(dFdx(wpos),dFdy(wpos))),v))); if(a<.02) discard; // 正好侧对着镜头的叶簇是一条细线，淡掉
     
      vec3 alb=tint.rgb*mix(.34,1.02,t.r); float w=dot(m,SUN)*.45+.55; // 叶团绕着暗下去：明暗之间有一段中间色
      vec3 c=alb*(vec3(1.74,1.44,1.10)*w*w*(.16+.84*s)+mix(vec3(.38,.34,.21),vec3(.50,.60,.66),m.y*.5+.5)*(.25+.8*tint.a)); c+=alb*vec3(.62,.56,.22)*s*(.10+.90*pow(max(dot(v,SUN),0.),2.))*(.35+.65*t.r); put(c,a); }`,
      { cover: true, vertexShader: VERT.replace('void main(){', `uniform sampler2D high; varying vec2 u; varying float s;
${LOOK}
void main(){ u=uv;`).replace('nor=normal4;', 'nor=normal4; s=lit(wpos+normalize(nor.xyz)*.55);') /* 叶簇的影子在顶点查 */ }),
  };
}

// 三角形照地面方格排好；每格画以前看镜头和人中间有没有东西，只有挡着的那几块换成会挖洞的材质。量法和 near-far.js 的 PEEK 一样，放宽一点
export function holes(mesh, size = 14) {
  const A = mesh.geometry.attributes, p = A.position.array, N = p.length / 9, { floor, sqrt } = Math, cells = new Map();
  for (let t = 0; t < N; t++) { const k = floor(p[t * 9] / size) * 1000 + floor(p[t * 9 + 2] / size); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(t); }
  const order = [...cells.values()].flat(), list = []; let first = 0;
  for (const a of Object.values(A)) { const w = a.itemSize * 3, src = a.array, to = new src.constructor(src.length); for (let i = 0; i < N; i++) for (let j = 0, f = order[i] * w; j < w; j++) to[i * w + j] = src[f + j]; a.array = to; }
  const q = A.position.array; // 每块：从第几个三角形起、几个、外接球；每个三角形的中心和半径
  const mid = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const k = i * 9; let r = 0; for (let j = 0; j < 3; j++) mid[i * 4 + j] = (q[k + j] + q[k + 3 + j] + q[k + 6 + j]) / 3; for (let v = 0; v < 9; v += 3) r = Math.max(r, Math.hypot(q[k + v] - mid[i * 4], q[k + v + 1] - mid[i * 4 + 1], q[k + v + 2] - mid[i * 4 + 2])); mid[i * 4 + 3] = r; }
  for (const { length } of cells.values()) { const b = new T.Box3(), v = new T.Vector3(); for (let i = first * 9; i < (first + length) * 9; i += 3) b.expandByPoint(v.set(q[i], q[i + 1], q[i + 2])); const s = b.getBoundingSphere(new T.Sphere()); list.push({ first, length, x: s.center.x, y: s.center.y, z: s.center.z, r: s.radius }); first += length; }
  const g = mesh.geometry; g.addGroup(0, N * 3, 0); let was = '';
  // 镜头 c 到人 f：离这条线 2.15 米以内、不到九成远的
  return (c, f, on) => {
    const ax = f.x - c.x, ay = f.y - c.y, az = f.z - c.z, L = ax * ax + ay * ay + az * az, hit = (x, y, z, r) => { const t = Math.min(.9, Math.max(0, ((x - c.x) * ax + (y - c.y) * ay + (z - c.z) * az) / L)), u = x - c.x - ax * t, v = y - c.y - ay * t, w = z - c.z - az * t; return sqrt(u * u + v * v + w * w) < 2.15 + r; };
    const now = on ? list.map((b) => { if (!hit(b.x, b.y, b.z, b.r)) return 0; for (let i = b.first; i < b.first + b.length; i++) { const k = i * 4; if (mid[k + 1] + mid[k + 3] > f.y - 1 && hit(mid[k], mid[k + 1], mid[k + 2], mid[k + 3])) return 1; } return 0; }) : list.map(() => 0), key = now.join('');
    if (key === was) return; was = key; g.clearGroups(); for (let i = 0; i < list.length;) { let j = i, n = 0; while (j < list.length && now[j] === now[i]) n += list[j++].length; g.addGroup(list[i].first * 3, n * 3, now[i]); i = j; }
  };
}

// 高低图算出每一点往哪边斜（红、绿两格；蓝 = 高低），画的时候光照得出凹凸
export function slopeOf(data, n, step = 4) {
  const out = new Uint8Array(n * n * 4), at = (x, y) => data[(((y + n) % n) * n + (x + n) % n) * step]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = 4 * (y * n + x), q = (v) => Math.max(0, Math.min(255, 127.5 + v)); out[k] = q((at(x + 1, y) - at(x - 1, y)) * 1.2); out[k + 1] = q((at(x, y + 1) - at(x, y - 1)) * 1.2); out[k + 2] = at(x, y); out[k + 3] = 255; }
  const t = new T.DataTexture(out, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export function skyMesh() {
  const o = new T.Mesh(new T.SphereGeometry(565, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position.z=gl_Position.w*.99999; }',
    // 高处几缕薄云，低处一层晨霭
    fragmentShader: `varying vec3 d; ${AIR} float h(vec2 a){ vec3 p=fract(a.xyx*.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
      float ns(vec2 a){ vec2 i=floor(a),u=fract(a); u=u*u*(3.-2.*u); return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+1.),u.x),u.y); }
      void main(){ vec3 u=normalize(d); float s=max(dot(u,SUN),0.); vec3 c=heaven(u); vec2 q=u.xz/(max(u.y,0.)+.16)*vec2(1.1,2.3); q+=.5*ns(q*.8); float k=.5*ns(q)+.28*ns(q*2.3)+.15*ns(q*5.1)+.07*ns(q*11.);
        c=mix(c,vec3(1.,.95,.88)+vec3(.12,.05,-.05)*pow(s,3.),smoothstep(.50,.86,k)*.62*smoothstep(.03,.26,u.y)); c+=vec3(1.,.9,.68)*(.5*pow(s,300.)+smoothstep(.99955,.99985,s)); gl_FragColor=vec4(soft(c),1.);
        #include <colorspace_fragment>
      }` }));
  o.name = 'sky'; o.renderOrder = 5; /* 最后画，被挡住的天不用算 */ o.frustumCulled = false; return o;
}

// 石头脚下多近：一张俯视图，贴着石头 255，半米外淡到没有
export function* touching(pits, size) {
  const n = 512, k = n / size, out = new Uint8Array(n * n), { min, max, floor, ceil, sqrt } = Math; let i = 0;
  for (const [x, z, w, d] of pits) { if (!(i++ & 63)) yield; const X = (x + size / 2) * k, Z = (z + size / 2) * k, W = w * k, D = d * k, e = 1.1 * k, s = min(w, d);
    for (let b = max(0, floor(Z - D - e)); b <= min(n - 1, ceil(Z + D + e)); b++) for (let a = max(0, floor(X - W - e)); a <= min(n - 1, ceil(X + W + e)); a++) { const u = (a + .5 - X) / W, v = (b + .5 - Z) / D, far = max(0, (sqrt(u * u + v * v) - 1) * s), q = 255 * Math.exp(-far * far / .12 - far * .8) * min(1, s / .5); if (q > out[b * n + a]) out[b * n + a] = q; } }
  const t = new T.DataTexture(out, n, n, T.RedFormat); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
}

// 把会挡光的三角形沿太阳方向投到水平面，每格记最高的一点；叶子照叶子的形状透光。list：{ p, casts, uv }
export function* castShadows(list, low, leaf) {
  const size = low ? 1024 : 1536, scale = size / REACH.w, top = new Float32Array(size * size).fill(REACH.low), { min, max, floor, ceil, abs } = Math; let work = 0;
  for (const { p, casts, uv } of list) for (let k = 0, f = 0; k < p.length; k += 9, f++) {
    if (casts && !casts[f]) continue; const X = (i) => (p[k + i] - dx * p[k + i + 1] - REACH.x) * scale - .5, Z = (i) => (p[k + i + 2] - dz * p[k + i + 1] - REACH.z) * scale - .5;
    const y = p[k + 1], u = p[k + 4], v = p[k + 7], x = X(0), z = Z(0), b = X(3), d = Z(3), c = X(6), e = Z(6), det = (b - x) * (e - z) - (d - z) * (c - x); if (abs(det) < .001) continue;
    const x0 = max(0, ceil(min(x, b, c))), x1 = min(size - 1, floor(max(x, b, c))), z0 = max(0, ceil(min(z, d, e))), z1 = min(size - 1, floor(max(z, d, e))); work += 20 + max(0, (x1 - x0 + 1) * (z1 - z0 + 1)); if (work > 200000) { work = 0; yield; }
    const ax = (e - z) / det, az = (x - c) / det, gx = (z - d) / det, gz = (b - x) / det;
    for (let j = z0; j <= z1; j++) { let a = (x0 - x) * ax + (j - z) * az - ax, g = (x0 - x) * gx + (j - z) * gz - gx; for (let i = x0; i <= x1; i++) {
      a += ax; g += gx; if (a < 0 || g < 0 || a + g > 1) continue;
      if (uv) { const o = f * 6, w = 1 - a - g, s = uv[o] * w + uv[o + 2] * a + uv[o + 4] * g, t = uv[o + 1] * w + uv[o + 3] * a + uv[o + 5] * g; if (leaf.data[4 * (min(leaf.n - 1, floor(t * leaf.n)) * leaf.n + min(leaf.n - 1, floor(s * leaf.n))) + 3] < 110) continue; }
      const h = y + a * (u - y) + g * (v - y), q = j * size + i; if (h > top[q]) top[q] = h;
    } }
  }
  const out = new Uint8Array(size * size * 2); for (let i = 0; i < top.length; i++) { if (!(i & 262143)) yield; const h = max(0, min(65535, Math.round((top[i] - REACH.low) / (REACH.high - REACH.low) * 65535))); out[2 * i] = h >> 8; out[2 * i + 1] = h & 255; }
  const t = new T.DataTexture(out, size, size, T.RGFormat); t.internalFormat = 'RG8'; t.needsUpdate = true; return t;
}
