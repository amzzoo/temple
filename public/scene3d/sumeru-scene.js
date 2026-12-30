// 静山寺 · 须弥山的画面（#674）：海边 → 三级七宝阶道 → 四天王天 → 山顶。
// 尺寸、位置、高度只从 shared/sumeru.js 读；依据和「设计」的部分见 docs/sutra/places/sumeru.md。
// 模型由 scripts/sumeru.py 做出。重复的墙、栏、网、树各一个模型，照每一件的「甲、乙」两宝上色。
import * as T from '../vendor/three.module.min.js';
import { STAGES, PALACES, PALACE_HALF, elevation } from '../shared/sumeru.js';
import { unpack } from './landscape.js';
import { seaGate } from './sea-gate.js';
import { createFigures } from './figures.js';
import { CONTACT, contactMap } from './ground-shadow.js';

const S = Object.fromEntries(STAGES.map((s) => [s.key, s]));
export const ROWS = 7, ROW = 2, PANEL = 4; // 七重；每重两米宽；一段墙、栏四米长
const RISE = .4;                           // 往外一重高一点，像看台，站在阶道上七重都看得到
const SEA = -.35;
// 甲、乙两宝照长阿含经卷十八：金墙银门、银墙金门、水精琉璃、琉璃水精、赤珠马瑙、马瑙赤珠、车磲众宝
const GOLD = 0, SILVER = 1, CRYSTAL = 2, LAPIS = 3, RUBY = 4, AGATE = 5, SHELL = 6, MANY = 7;
export const PAIRS = [[GOLD, SILVER], [SILVER, GOLD], [CRYSTAL, LAPIS], [LAPIS, CRYSTAL], [RUBY, AGATE], [AGATE, RUBY], [SHELL, MANY]];
// 四面的颜色：北金、东银、西水精、南琉璃；四座王宫跟着各自的方向（宫的颜色是设计）
const FACE = { north: PAIRS[0], east: PAIRS[1], west: PAIRS[2], south: PAIRS[3] };
const STAIRS = ['lower', 'middle', 'upper'];

// 留给人物的位置：每级阶道下端两旁的莲座（守护神）、四座宫殿正中的莲座（天王）。y 是座面高度
const guardZ = (s) => s.z0 - 1.9;
// 谁站在哪里（art/figures/ 的名字）和连冠多高（设计）：守护神比访客高，天王再高一点，不碰门楣
const FIGURE = { lower: 'garudapada', middle: 'maladhara', upper: 'sadamatta', east: 'dhrtarastra', south: 'virudhaka', west: 'virupaksha', north: 'vaisravana' };
const TALL = { guard: 2.3, king: 2.85 };
export const SPOTS = [
  ...STAIRS.flatMap((k) => [-1, 1].map((side) => ({ role: 'guard', key: k, figure: FIGURE[k], height: TALL.guard, name: S[k].guard, x: side * (S[k].half + ROW), z: guardZ(S[k]), y: elevation(0, guardZ(S[k])) + .75, angle: -side * .5 }))),
  ...Object.entries(PALACES).map(([k, p]) => ({ role: 'king', key: k, figure: FIGURE[k], height: TALL.king, name: p.king, x: p.x, z: p.z, y: elevation(p.x, p.z) + 1.5, angle: 0 })),
];

// 阶道的踏步：影子（ground-shadow.js）和下面的地面用同一份
export const FLIGHTS = STAGES.filter((s) => s.stair).map((s) => ({ axis: 'z', from: s.z0, to: s.z1, y0: s.y0, y1: s.y1, n: Math.round((s.y1 - s.y0) / .15) }));

// ---------- 地面：阶、平台、两旁七重花园的台、金沙岸 ----------
export function groundGeometry() {
  const pos = [], col = [], tag = [], pair = [], idx = [];
  const quad = (pts, surface, a = 0, b = 0, shade = [1, 1, 1, 1]) => {
    const i = pos.length / 3;
    pts.forEach((p, k) => { pos.push(...p); col.push(shade[k], shade[k], shade[k]); tag.push(surface); pair.push(a, b); });
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  const flat = (x0, x1, z0, z1, y0, y1, surface, a, b) => quad([[x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]], surface, a, b);
  for (const s of STAGES) {
    const crest = s.key === 'crest', rows = crest ? 3 : ROWS;
    if (s.stair) {
      const { n } = FLIGHTS.find((f) => f.from === s.z0), d = (s.z0 - s.z1) / n, r = (s.y1 - s.y0) / n;
      for (let i = 0; i < n; i++) { // 踏面的中点正好在 elevation 的斜线上，人不悬空也不陷进去
        const z = s.z0 - d * i, y = s.y0 + r * (i + .5), low = i ? y - r : s.y0;
        quad([[-s.half, low, z], [s.half, low, z], [s.half, y, z], [-s.half, y, z]], 31, s.half, 1, [.62, .62, 1, 1]);
        quad([[-s.half, y, z], [s.half, y, z], [s.half, y, z - d], [-s.half, y, z - d]], 31, s.half, 0, [1, 1, .74, .74]);
      }
      quad([[-s.half, s.y1 - r / 2, s.z1], [s.half, s.y1 - r / 2, s.z1], [s.half, s.y1, s.z1], [-s.half, s.y1, s.z1]], 31, s.half, 1);
    } else if (s.key === 'kings') flat(-34, 34, s.z0, s.z1, s.y0, s.y1, 32, 0, 0);
    else if (s.key === 'summit') flat(-s.half - 2, s.half + 2, s.z0, s.z1 - 8, s.y0, s.y1, 32, 1, 0);
    else if (s.key !== 'shore') flat(-s.half, s.half, s.z0, s.z1, s.y0, s.y1, 32, 2, 0);
    if (s.key === 'shore' || s.key === 'kings' || s.key === 'summit') continue;
    for (const side of [-1, 1]) for (let k = 0; k < rows; k++) {
      const a = side * (s.half + k * ROW), b = side * (s.half + (k + 1) * ROW), up = .1 + k * RISE, w = PAIRS[k][0];
      const y0 = s.y0 + up, y1 = s.y1 + up, foot = k ? RISE : .35;
      flat(a, b, s.z0, s.z1, y0, y1, 33, k, 0);
      quad([[a, y0 - foot, s.z0], [a, y1 - foot, s.z1], [a, y1, s.z1], [a, y0, s.z0]], 20 + w, 0, 0, [.5, .5, 1, 1]);
      for (const [z, y] of [[s.z0, y0], [s.z1, y1]]) quad([[a, y - 8, z], [b, y - 8, z], [b, y, z], [a, y, z]], 20 + SHELL, 0, 0, [-1.5, -1.5, .92, .92]);
      if (k === rows - 1) quad([[b, y0 - 6, s.z0], [b, y1 - 6, s.z1], [b, y1, s.z1], [b, y0, s.z0]], 20 + LAPIS, 0, 0, [.3, .3, 1, 1]);
    }
  }
  { // 四天王天的边：往下接山体
    const s = S.kings, y = s.y0;
    for (const side of [-1, 1]) quad([[side * 34, y - 9, s.z0], [side * 34, y - 9, s.z1], [side * 34, y, s.z1], [side * 34, y, s.z0]], 20 + LAPIS, 0, 0, [.3, .3, 1, 1]);
    quad([[-34, y - 9, s.z0], [34, y - 9, s.z0], [34, y, s.z0], [-34, y, s.z0]], 20 + LAPIS, 0, 0, [.3, .3, 1, 1]);
  }
  // 金沙岸：「其山下基純有金沙」。走得到的地方是平的，外面缓缓入海
  const nx = 60, nz = 34, x0 = -75, z1 = 9, base = pos.length / 3;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + i * 2.5, z = z1 + j * 1.5, out = Math.hypot(Math.max(0, Math.abs(x) - S.shore.half - 4), Math.max(0, z - S.shore.z0 - 1));
    const y = -.0035 * out ** 2 + (out ? .12 * Math.sin(x * .31 + z * .2) * Math.min(1, out / 8) : 0);
    pos.push(x, Math.max(y, -6), z); col.push(1, 1, 1); tag.push(34); pair.push(0, 0);
    if (i < nx && j < nz) { const a = base + j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('surface', new T.Float32BufferAttribute(tag, 1));
  g.setAttribute('pair', new T.Float32BufferAttribute(pair, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------- 墙、栏、网、树排在哪里 ----------
export function layout() {
  const out = [];
  // 一段四米：从 (x,z) 往 (dx,dz) 走；slope 是每米升多少
  const add = (part, group, x, y, z, dx, dz, slope, pair, size = 1) => out.push({ part, group, pair,
    m: new T.Matrix4().makeBasis(new T.Vector3(dz, 0, -dx), new T.Vector3(0, 1, 0), new T.Vector3(dx, slope, dz)).scale(new T.Vector3(size, size, size)).setPosition(x, y, z) });
  const group = { lower: 0, rest1: 0, middle: 1, rest2: 1, upper: 2, crest: 3 };
  for (const [key, g] of Object.entries(group)) {
    const s = S[key], n = Math.round((s.z0 - s.z1) / PANEL), slope = (s.y1 - s.y0) / (s.z0 - s.z1), long = (s.z0 - s.z1 - .2) / n; // 两头各让一根柱子的厚度，不探进平台
    for (const side of [-1, 1]) for (let k = 0; k < (key === 'crest' ? 3 : ROWS); k++) for (let i = 0; i < n; i++) {
      if (STAIRS.includes(key) && i === 0 && k < 2) continue; // 守护神的位置
      const z = s.z0 - .1 - i * long, y = s.y0 + (s.z0 - z) * slope + .1 + k * RISE, x = (o) => side * (s.half + k * ROW + o), p = PAIRS[k];
      add('rail', g, x(.32), y, z, 0, -1, slope, p); add('net', g, x(.32), y, z, 0, -1, slope, p);
      if ((i + k) % 2 === 0) add('tala', g, x(.95), y + slope * 2 - .1, z - 2, 0, -1, 0, p, 1.3 + .25 * Math.abs(Math.sin(i * 7 + k * 3)));
      add(STAIRS.includes(key) && i === n >> 1 ? 'gate' : 'wall', g, x(1.62), y, z, 0, -1, slope, p);
    }
  }
  const k = S.kings, y = k.y0;
  for (const [side, p] of [[1, FACE.east], [-1, FACE.west]]) for (let i = 0; i < 11; i++) { // 四天王天东西两边：一重栏、网、树、墙
    const x = side * (k.half + .4), z = k.z0 - i * PANEL;
    add('rail', 3, x, y, z, 0, -1, 0, p); add('net', 3, x, y, z, 0, -1, 0, p);
    add('tala', 3, x + side * 1.1, y, z - 2, 0, -1, 0, p, 1.35); add('wall', 3, x + side * 2.2, y, z, 0, -1, 0, p);
  }
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) add('rail', 3, side * (S.summit.half + .4), S.summit.y0, S.summit.z0 - i * PANEL, 0, -1, 0, PAIRS[0]);
  for (const [key, p] of Object.entries(PALACES)) add('palace', 4, p.x, elevation(p.x, p.z), p.z, 0, -1, 0, FACE[key]);
  for (const s of SPOTS) if (s.role === 'guard') add('podium', 4, s.x, s.y - .72, s.z, 0, -1, 0, [SHELL, STAIRS.indexOf(s.key) * 2]);
  return out;
}

// ---------- 天空、海、材质 ----------
const SUN = new T.Vector3(.72, .52, .5).normalize();
const HAZE = new T.Color(0xf1dcc0);
const SKY = `
  uniform sampler2D grainMap; uniform vec3 sunDir, haze;
  vec3 skyColor(vec3 d) {
    float h = d.y, s = max(dot(d, sunDir), 0.);
    vec3 mid = vec3(.36,.60,.83), top = vec3(.035,.115,.40);
    vec3 c = mix(haze, mid, smoothstep(-.02, .30, h));
    c = mix(c, top, smoothstep(.16, .95, h));
    return c + vec3(1.,.72,.42) * (.16 * pow(s, 5.) + .3 * pow(s, 60.));
  }
  vec3 farSea(vec3 d) { return mix(haze * .93, vec3(.06,.30,.42), smoothstep(-.004, .045, -d.y)); }`;

// 两个尺度的杂纹，四个通道互不相同，接缝处连续
function grain() {
  const n = 128, data = new Uint8Array(n * n * 4);
  let seed = 41;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (let c = 0; c < 4; c++) {
    const v = new Float32Array(n * n);
    let amp = .5;
    for (let side = 4; side <= 64; side *= 2, amp *= .55) {
      const g = Float32Array.from({ length: side * side }, () => random() - .5), q = n / side, at = (x, y) => g[(x % side) + (y % side) * side];
      for (let i = 0; i < n * n; i++) {
        const u = (i % n) / q, w = Math.floor(i / n) / q, a = Math.floor(u), b = Math.floor(w), e = u - a, f = w - b;
        const s = e * e * (3 - 2 * e), t = f * f * (3 - 2 * f);
        v[i] += amp * ((at(a, b) * (1 - s) + at(a + 1, b) * s) * (1 - t) + (at(a, b + 1) * (1 - s) + at(a + 1, b + 1) * s) * t);
      }
    }
    for (let i = 0; i < n * n; i++) data[i * 4 + c] = Math.max(0, Math.min(255, 128 + v[i] * 210));
  }
  const t = new T.DataTexture(data, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// plain：给反光用的简单版本，没有云和远山
function skyMesh(uniforms, plain) {
  return new T.Mesh(new T.SphereGeometry(plain ? 50 : 1, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: !plain, uniforms, defines: plain ? {} : { FULL: 1 },
    // 天空永远在最远处，跟着镜头，不受镜头远近范围影响
    vertexShader: `varying vec3 ray; void main(){ ray=position; vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);
      #ifdef FULL
      p.z=p.w*.99999;
      #endif
      gl_Position=p;
    }`,
    fragmentShader: `varying vec3 ray; uniform float clock; ${SKY}
      void main(){
        vec3 d=normalize(ray), c=d.y>0. ? skyColor(d) : farSea(d);
        float s=max(dot(d,sunDir),0.);
        #ifdef FULL
        c+=vec3(1.,.93,.75)*1.6*smoothstep(.99935,.9997,s);
        float az=atan(d.x,d.z)/6.2831853;
        vec2 q=d.xz/(d.y+.16); // 卷云
        float w=texture2D(grainMap,q*.05+vec2(clock*.0006,0.)).r*.6+texture2D(grainMap,q*vec2(.13,.21)).g*.4;
        c=mix(c,vec3(1.,.96,.9),smoothstep(.52,.74,w)*smoothstep(.02,.2,d.y)*.62);
        // 七金山绕着须弥山（俱舍论卷十一「前七金所成」），一重比一重低、远；只看得见近的几重
        for(int i=3;i>0;i--){
          float k=float(i), r=texture2D(grainMap,vec2(az*(2.+k)+k*.37,k*.21)).r*.65+texture2D(grainMap,vec2(az*(13.+4.*k),k*.4)).g*.35;
          float top=max(.004,(.03+.26*(r-.47))*(1.2-.22*k)+.010*k);
          float m=smoothstep(0.,.0022,top-d.y)*step(0.,d.y);
          vec3 g=mix(vec3(.80,.55,.25)*(.75+.5*texture2D(grainMap,vec2(az*30.,d.y*5.)).b),haze,.12+.18*k);
          c=mix(c,mix(g,haze,.6*(1.-smoothstep(0.,.03,d.y))),m);
        }
        #else
        c+=vec3(1.,.85,.6)*9.*smoothstep(.985,.998,s);
        #endif
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }));
}

// 七宝：颜色、金属度、粗糙度
const PALETTE = `
  vec3 gemColor(int i, vec3 p, vec4 g, out float metal, out float rough, out float glow) {
    metal=0.; rough=.3; glow=0.;
    if (i==0) { metal=.72; rough=.3+.16*g.r; glow=.13; return vec3(1.,.52,.15)*(.82+.32*g.g); }
    if (i==1) { metal=.75; glow=.04; rough=.26+.18*g.g; return vec3(.86,.89,.95); }
    if (i==2) { rough=.07; glow=.16; return mix(vec3(.62,.86,.97),vec3(.93,.99,1.),smoothstep(.35,.7,g.b)); }
    if (i==3) { rough=.2; glow=.05; float v=smoothstep(.66,.74,g.a); metal=v*.8; return mix(mix(vec3(.018,.07,.33),vec3(.05,.2,.62),g.r),vec3(.95,.66,.25),v*.75); }
    if (i==4) { rough=.13; glow=.05; return mix(vec3(.42,.012,.03),vec3(.78,.07,.07),g.g); }
    if (i==5) { rough=.18; float b=.5+.5*sin((p.y*5.+g.r*9.+g.g*5.)*3.); return mix(vec3(.52,.13,.045),vec3(.93,.62,.38),b*b*.75); }
    if (i==6) { rough=.22; return mix(vec3(.76,.67,.52),vec3(.88,.81,.68),g.r)+.025*sin(vec3(0.,2.,4.)+g.g*14.); }
    rough=.16; glow=.05;
    float h=floor(fract(dot(floor(p*2.2),vec3(.37,.61,.23)))*5.);
    return h<1. ? vec3(.62,.03,.06) : h<2. ? vec3(.05,.18,.60) : h<3. ? vec3(.95,.62,.2) : h<4. ? vec3(.55,.85,.95) : vec3(.10,.48,.33);
  }`;

function jewelled(uniforms, envMap, extra = {}) {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, envMap, envMapIntensity: .9, ...extra });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'attribute float surface; attribute vec2 pair; varying float vTag; varying vec2 vPair; varying vec3 vW, vO;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vTag=surface; vPair=pair; vO=position;
      if (surface==10.) vTag=20.+pair.x; else if (surface==11.) vTag=20.+pair.y; else if (surface==5.) vTag=20.;
      vec4 jw=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      jw=instanceMatrix*jw;
      #endif
      vW=(modelMatrix*jw).xyz;`);
    s.fragmentShader = `varying float vTag; varying vec2 vPair; varying vec3 vW, vO; uniform sampler2D grainMap, nearMap; uniform vec4 nearArea; uniform float clock; ${CONTACT}
      float jMetal, jRough, jGlow; vec3 jBump=vec3(0.); ${PALETTE}
      float edge(float d) { float w=fwidth(d); return smoothstep(-w,w,d); }
      // 莲花纹：n 瓣，半径 r；大于 0 在花里
      float lotus(vec2 p, float n, float r) { float f=abs(fract(atan(p.y,p.x)/6.2831853*n)-.5)*2.; return r*(.66+.34*pow(1.-f,.62))-length(p); }
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      int tag=int(vTag+.5); jMetal=0.; jRough=.62; jGlow=0.;
      vec3 bend=abs(normalize(cross(dFdx(vW),dFdy(vW)))+1e-5);
      vec2 guv=bend.y>.6 ? vW.xz : bend.x>bend.z ? vW.zy : vW.xy;
      vec4 g=texture2D(grainMap,guv*.21), fine=texture2D(grainMap,guv*.9);
      if (tag>=20 && tag<28) {
        diffuseColor.rgb*=gemColor(tag-20,vW,mix(g,fine,.45),jMetal,jRough,jGlow);
        // 立面上刻的圆环花纹，和手工锤打的起伏；远了就淡掉，不闪
        vec2 c0=guv/.42; float w=max(fwidth(c0.x),fwidth(c0.y)), near=(1.-smoothstep(.05,.28,w));
        vec2 p=fract(c0)-.5, q=fract(c0+.5)-.5;
        float cut=min(abs(length(p)-.5),abs(length(q)-.5)), line=(1.-smoothstep(.018,.03+w,cut))*step(bend.y,.6)*near;
        diffuseColor.rgb*=1.-.13*line; jRough+=.2*line;
        jBump=(vec3(fine.r,g.g,fine.b)-.5)*.34*near;
      }
      else if (tag==40) { // 罗网：斜格加珠
        vec2 q=vec2(vO.z+vO.y,vO.z-vO.y)*3.5, f=.5-abs(fract(q)-.5), w=fwidth(q)*1.1;
        float line=1.-min(smoothstep(.045,.045+w.x,f.x),smoothstep(.045,.045+w.y,f.y));
        float knot=1.-smoothstep(.13,.13+w.x,length(f));
        diffuseColor.rgb*=gemColor(int(vPair.x+.5),vW,g,jMetal,jRough,jGlow);
        diffuseColor.a=mix(max(line,knot),.3,smoothstep(.25,.9,max(w.x,w.y)));
        if (diffuseColor.a<.04) discard;
      }
      else if (tag==31) { // 七宝阶道：中间车磲，两边各七道宝线，踢面素一点
        float wide=vPair.x, x=wide-abs(vW.x), k=x/(wide*.15)*7.;
        vec3 c=gemColor(6,vW,mix(g,fine,.4),jMetal,jRough,jGlow);
        c*=.86+.14*smoothstep(0.,.03,abs(fract(vW.x/(wide*.2)+.5)-.5)*wide*.2);
        if (vPair.y>.5) c*=k<7. ? vec3(.86,.66,.38) : vec3(.80);
        else if (k<7.) {
          float f=fract(k); int i=int(k); i=i==0?0:i==1?3:i==2?2:i==3?4:i==4?6:i==5?5:0;
          c=gemColor(i,vW,mix(g,fine,.45),jMetal,jRough,jGlow);
          float r=smoothstep(.17,.17+fwidth(k),min(f,1.-f)); c=mix(vec3(.95,.63,.24),c*.85+.03,r); jMetal=mix(.4,jMetal,r);
        }
        diffuseColor.rgb*=c; jRough=max(jRough,.3);
      }
      else if (tag==32) { // 平台：莲花宝地
        float cell=4.; vec2 c0=vW.xz/cell, id=floor(c0), p=(fract(c0)-.5)*cell;
        vec3 gilt=vec3(.95,.66,.26), ground=gemColor(6,vW,mix(g,fine,.4),jMetal,jRough,jGlow)*vec3(.93,.91,.90);
        float checker=mod(id.x+id.y,2.);
        ground=mix(ground,vec3(.38,.50,.60)*(.8+.4*g.r),checker*.5);
        float l=length(p), sq=max(abs(p.x),abs(p.y)), m1=edge(lotus(p,16.,1.45)), m2=edge(lotus(p,16.,1.38)), m4=edge(lotus(p,8.,.86)), m5=edge(lotus(p,8.,.79)), m3=edge(.24-l), br=max(1.-edge(1.95-sq),edge(sq-1.72)*edge(1.77-sq));
        float a,b,q; vec3 petal=gemColor(checker>.5 ? 3 : 5,vW,g,a,b,q);
        vec3 pale=mix(ground,vec3(.80,.74,.66),.6), inner=mix(petal,vec3(.55,.60,.66),.22); float line=max(max(m1-m2,m4-m5),max(br*.85,m3));
        ground=mix(ground,pale,m2); ground=mix(ground,inner,m5); ground=mix(ground,gilt,line);
        jMetal=line*.45; jRough=.24+.16*fine.r;
        diffuseColor.rgb*=ground;
      }
      else if (tag==33) { // 花园：短草和小花
        vec4 dot_=texture2D(grainMap,vW.xz*1.7);
        vec3 c=mix(vec3(.035,.13,.075),vec3(.24,.38,.12),clamp(dot_.r*1.1+g.g*.7-.45,0.,1.));
        float a,b,q; c=mix(c,gemColor(int(mod(vPair.x+2.,7.)),vW,g,a,b,q)*1.2,smoothstep(.60,.66,texture2D(grainMap,vW.xz*2.9).b)*smoothstep(.45,.6,fine.a)*.95);
        jRough=.85; diffuseColor.rgb*=c;
      }
      else if (tag==34) { // 金沙；靠水的一圈湿
        float ripple=.5+.5*sin(vW.z*7.+g.r*13.+g.g*7.+sin(vW.x*.6)*1.5); ripple*=1.-smoothstep(.3,1.4,fwidth(vW.z*7.));
        vec3 c=mix(vec3(.80,.55,.24),vec3(.98,.80,.47),g.g*.7+ripple*.34-.08);
        float spark=smoothstep(.80,.9,texture2D(grainMap,vW.xz*3.1).a*.6+fine.b*.5);
        float swash=${SEA.toFixed(2)}+.17+.09*sin(clock*.6+vW.x*.12)+.12*(g.r-.5), wet=1.-smoothstep(swash,swash+.16,vW.y);
        c=mix(c,vec3(1.3,1.12,.65),spark*.8); jMetal=spark*.6; jRough=mix(.8,.25,wet);
        c*=mix(1.,.55,wet); c=mix(c,vec3(.95,.97,.95),(1.-smoothstep(.0,.035,abs(vW.y-swash)))*.75*smoothstep(.35,.6,fine.r));
        diffuseColor.rgb*=c;
      }
      else diffuseColor.rgb*=.78+.44*g.r;
      if (tag>=31 && tag<=34 && bend.y>.6) diffuseColor.rgb*=grounded(nearMap,nearArea,vW.xz,1.);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=jRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=jMetal;')
      
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+jBump);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*jGlow;');
  };
  return mat;
}

function rock(uniforms, envMap) {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, envMap, envMapIntensity: .75 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'varying vec3 vW; uniform sampler2D grainMap; float jMetal, jRough;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      vec3 data=vColor.rgb; float ao=data.r*data.r*.85+data.r*.15;
      vec3 fn=normalize(cross(dFdx(vW),dFdy(vW))); vec3 an=abs(fn);
      vec2 side=an.x>an.z ? vW.zy : vW.xy;
      vec4 broad=texture2D(grainMap,side*vec2(.035,.012)+vW.xz*.004), streak=texture2D(grainMap,side*vec2(.33,.035)), fine=texture2D(grainMap,side*.17+vW.xz*.05);
      // 四面四宝：南琉璃、东银、西水精、北金，交界处互相渗进去
      float bx=vW.x+(broad.r-.5)*46., bz=vW.z+(broad.g-.5)*30.;
      vec3 c=mix(vec3(.022,.085,.30),vec3(.10,.33,.66),clamp(data.b*.55+streak.r*.75-.18,0.,1.));
      c=mix(c,vec3(.72,.77,.84)*(.7+.5*streak.g),smoothstep(50.,78.,bx));
      c=mix(c,vec3(.55,.82,.90)*(.7+.5*streak.g),smoothstep(50.,78.,-bx));
      c=mix(c,vec3(.88,.62,.26)*(.7+.5*streak.g),smoothstep(206.,232.,-bz));
      // 四峰「雜色間廁，七寶所成」：一层一层的宝
      float t=vW.y*.17+broad.b*3.+fine.r*.5, k=mod(floor(t),5.);
      vec3 gem=k<1.?vec3(.90,.65,.28):k<2.?vec3(.62,.86,.93):k<3.?vec3(.62,.15,.13):k<4.?vec3(.90,.86,.80):vec3(.10,.30,.66);
      c=mix(c,gem*(.65+.6*streak.g),data.g*.72);
      c*=.72+.56*texture2D(grainMap,side*vec2(1.3,.11)).b;
      // 金脉
      float v=abs(texture2D(grainMap,side*vec2(.05,.028)+7.3).g-.5+(fine.b-.5)*.12), w=fwidth(v);
      float vein=(1.-smoothstep(.006,.01+w*1.4,v))*smoothstep(.42,.6,broad.a);
      vein=max(vein,smoothstep(.70,.76,fine.a)*.55);
      c=mix(c,vec3(1.,.72,.30),vein*.85); jMetal=vein*.7; jRough=.34+.25*fine.g;
      // 石顶长苔，山脚金沙
      float up=smoothstep(.62,.86,fn.y);
      c=mix(c,mix(vec3(.10,.30,.20),vec3(.36,.52,.22),fine.r),up*(1.-data.g)*.85); jRough=mix(jRough,.9,up); jMetal*=1.-up;
      c=mix(c,vec3(.92,.70,.36)*(.7+.5*fine.g),(1.-smoothstep(.6,3.6+3.*(broad.a-.5),vW.y))*.85);
      diffuseColor.rgb=c*ao;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=jRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=jMetal;');
  };
  return mat;
}

function seaMesh(uniforms) {
  const mesh = new T.Mesh(new T.RingGeometry(1, 300, 96, 14), new T.ShaderMaterial({ uniforms,
    vertexShader: 'varying vec3 vW; void main(){ vec4 p=modelMatrix*vec4(position,1.); vW=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 vW; uniform float clock; ${SKY}
      void main(){
        vec3 v=vW-cameraPosition; float d=length(v); v/=d;
        vec2 a=texture2D(grainMap,vW.xz*.021+clock*vec2(.0045,.003)).rg-.5, b=texture2D(grainMap,vW.zx*.083-clock*vec2(.009,.006)).gb-.5, e=texture2D(grainMap,vW.xz*.31+clock*vec2(.02,-.016)).ba-.5;
        float calm=1./(1.+d*.02);
        vec2 slope=(a+b*.8*calm+e*.55*calm)*.55*calm;
        vec3 n=normalize(vec3(slope.x,1.,slope.y)), r=reflect(v,n); r.y=abs(r.y);
        float fres=.03+.97*pow(1.-max(dot(-v,n),0.),5.);
        float shore=smoothstep(34.,0.,length(vec2(max(abs(vW.x)-30.,0.),max(vW.z-32.,0.))));
        vec3 deep=mix(vec3(.012,.15,.25),vec3(.10,.50,.50),clamp(shore*.85+a.x*.3,0.,1.));
        vec3 c=mix(deep,skyColor(r),fres*.85);
        c+=vec3(1.,.82,.55)*(pow(max(dot(r,sunDir),0.),260.)*3.5+pow(max(dot(r,sunDir),0.),24.)*.14);
        c=mix(c,farSea(vec3(v.x,min(v.y,0.),v.z)),smoothstep(150.,290.,d)); // 远处接到天空里画的海
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` }));
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, SEA, -60);
  return mesh;
}

// 云：一团一个朝着镜头的方片，靠近镜头就淡掉
function cloudMesh(uniforms, spots) {
  const g = new T.InstancedBufferGeometry(), quad = new T.PlaneGeometry(1, 1);
  g.index = quad.index; g.setAttribute('position', quad.getAttribute('position'));
  g.setAttribute('spot', new T.InstancedBufferAttribute(new Float32Array(spots.flat()), 4));
  g.instanceCount = spots.length;
  const mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 spot; varying vec2 q; varying float id, near; uniform float clock;
      void main(){ q=position.xy*2.; id=fract(spot.x*.137+spot.z*.071);
        vec4 p=viewMatrix*vec4(spot.xyz+vec3(sin(clock*.02+id*40.)*2.5,0.,0.),1.);
        near=smoothstep(9.,34.,-p.z); p.xy+=position.xy*spot.w*vec2(1.,.42); gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 q; varying float id, near; uniform float clock; uniform sampler2D grainMap; uniform vec3 haze;
      void main(){ vec2 u=q*vec2(.21,.1)+id*vec2(7.3,3.1);
        float n=texture2D(grainMap,u+clock*.0009).r*.62+texture2D(grainMap,u*2.7-clock*.0012).g*.38;
        float body=1.-length(q*vec2(1.,1.+.25*step(q.y,0.)));
        float a=smoothstep(.08,.85,body*1.1+(n-.5)*2.3)*smoothstep(0.,.45,body);
        float lit=smoothstep(-.7,.75,q.y+(n-.5)*1.7);
        gl_FragColor=vec4(mix(mix(vec3(.70,.68,.80),vec3(1.,.965,.90),lit),haze,.25),a*near*.78);
        #include <colorspace_fragment>
      }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 5;
  return mesh;
}

// 「無數眾鳥相和而鳴」：几群白鸟绕着山飞
function birdMesh(uniforms, n) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([0, 0, .5, 0, 0, -.35, -1, 0, -.1, 0, 0, .5, 1, 0, -.1, 0, 0, -.35], 3));
  g.setAttribute('seat', new T.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => { const f = Math.sin(Math.floor(i / 4) * 12.9898 + (i % 4) * 78.233) * 43758.5453; return f - Math.floor(f); }), 4));
  g.instanceCount = n;
  const mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms, side: T.DoubleSide,
    vertexShader: `attribute vec4 seat; uniform float clock; varying float d;
      void main(){ float flock=floor(seat.w*3.), a=clock*(.05+.012*flock)+flock*2.1+seat.x*.35, r=26.+flock*13.+seat.y*7., h=a+1.5708;
        vec3 c=vec3(sin(a)*r,13.+flock*9.+seat.z*5.+sin(a*3.)*1.5,-52.-flock*22.+cos(a)*r);
        vec3 p=position*.62; p.y+=abs(position.x)*sin(clock*7.+seat.x*30.)*.38;
        vec4 m=viewMatrix*vec4(c+vec3(p.x*cos(h)+p.z*sin(h),p.y,-p.x*sin(h)+p.z*cos(h)),1.); d=-m.z; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying float d; uniform vec3 haze; void main(){ gl_FragColor=vec4(mix(vec3(.98,.96,.93),haze,smoothstep(40.,220.,d)),1.);
        #include <colorspace_fragment>
      }` }));
  mesh.frustumCulled = false;
  return mesh;
}

async function models(signal) {
  const names = ['mountain', 'kit', 'city'];
  const files = await Promise.all(names.map(async (f) => {
    const r = await fetch(`/models/sumeru-${f}.bin`, { signal });
    if (!r.ok) throw new Error('Scene HTTP ' + r.status);
    return unpack(await r.arrayBuffer());
  }));
  return Object.fromEntries(names.map((k, i) => [k, files[i]]));
}

export async function buildScene({ scene, renderer, lowPower = false, signal }) {
  const { mountain, kit, city } = await models(signal);
  signal?.throwIfAborted();
  const root = new T.Group(), trash = [], keep = (o) => { trash.push(o); return o; };
  const uniforms = { grainMap: { value: keep(grain()) }, sunDir: { value: SUN }, haze: { value: HAZE }, clock: { value: 0 } };
  const old = { fog: scene.fog, tone: renderer.toneMapping, exposure: renderer.toneMappingExposure, shadow: renderer.shadowMap.enabled, type: renderer.shadowMap.type, auto: renderer.shadowMap.autoUpdate };

  // 反光用的环境：同一个天空
  const pm = new T.PMREMGenerator(renderer), stage = new T.Scene(), dome = skyMesh(uniforms, true);
  stage.add(dome);
  const env = keep(pm.fromScene(stage, .02, .1, 100)); pm.dispose(); dome.geometry.dispose(); dome.material.dispose();
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1; // 压住金、银的高光；不亮的颜色不变
  scene.fog = new T.FogExp2(HAZE.clone(), .0046);

  const add = (o, cast = false, receive = false) => { o.castShadow = cast; o.receiveShadow = receive; o.matrixAutoUpdate = false; o.updateMatrix(); root.add(o); keep(o.geometry); keep(o.material); return o; };
  // 宫殿的台、莲座、阶道两边的栏脚压着地面的那一圈
  const near = contactMap({ x0: -36, x1: 36, z0: -134, z1: 20 }, [
    ...Object.values(PALACES).map((p) => ({ x: p.x, z: p.z, hx: PALACE_HALF, hz: PALACE_HALF })), ...SPOTS.filter((k) => k.role === 'guard').map((k) => ({ x: k.x, z: k.z, r: 1.15 })),
    ...STAGES.filter((s) => s.key !== 'shore').flatMap((s) => [-1, 1].map((side) => ({ x: side * (s.half + (s.key === 'kings' || s.key === 'summit' ? .4 : .32)), z: (s.z0 + s.z1) / 2, hx: .1, hz: (s.z0 - s.z1) / 2 }))),
  ], lowPower ? 128 : 256, lowPower ? 256 : 512);
  keep(near.map); Object.assign(uniforms, { nearMap: { value: near.map }, nearArea: { value: near.area } });
  const jewel = jewelled(uniforms, env.texture), net = jewelled(uniforms, env.texture, { transparent: true, depthWrite: false });
  const sky = add(skyMesh(uniforms)); sky.frustumCulled = false; sky.renderOrder = -10;
  add(seaMesh(uniforms)).renderOrder = -5;
  add(new T.Mesh(groundGeometry(), jewel), false, true);
  add(new T.Mesh(mountain.get('mountain').geometry, rock(uniforms, env.texture)), true, true);

  const instances = (geometry, mat, list, cast, receive = true) => {
    const g = geometry.clone(), pair = new Float32Array(list.length * 2), mesh = new T.InstancedMesh(g, mat, list.length);
    list.forEach((o, i) => { mesh.setMatrixAt(i, o.m); pair.set(o.pair || [0, 0], i * 2); });
    g.setAttribute('pair', new T.InstancedBufferAttribute(pair, 2));
    mesh.computeBoundingSphere(); keep(mesh);
    return add(mesh, cast, receive);
  };
  const sets = new Map();
  for (const o of layout()) { const k = o.part + o.group; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(o); }
  for (const list of sets.values()) {
    const { part } = list[0], lace = part === 'net', mesh = instances(kit.get(part).geometry, lace ? net : jewel, list, !lace, !lace);
    if (lace) mesh.renderOrder = 2;
  }
  const up = new T.Vector3(0, 1, 0);
  const compose = (x, y, z, angle, k, ky = k) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(up, angle), new T.Vector3(k, ky, k));
  const at = keep(mountain.get('trees').geometry), spot = at.getAttribute('position'), size = at.getAttribute('color');
  instances(kit.get('scent').geometry, jewel, Array.from({ length: spot.count }, (_, i) => ({ m: compose(spot.getX(i), spot.getY(i), spot.getZ(i), i * 2.4, .38 + .5 * size.getX(i), .42 + .5 * size.getX(i)) })), true);
  // 海面四种莲花：优钵罗青、钵头摩红、俱物头（黄）、分陀利白
  const lotus = [], tones = [[LAPIS, 0], [RUBY, 0], [GOLD, 0], [SHELL, 0]];
  for (let i = 0; i < (lowPower ? 60 : 130); i++) {
    const bed = i % 10, side = bed % 2 ? 1 : -1, a = i * 2.399, r = 1.1 + 1.25 * Math.sqrt(i), cx = side * (30 + (bed * 7) % 26), cz = 38 + (bed * 11) % 30;
    lotus.push({ m: compose(cx + Math.cos(a) * r * .75, SEA + .03, cz + Math.sin(a) * r * .55, a, 1 + .5 * Math.abs(Math.sin(i * 7.7))), pair: tones[(bed + (i % 7 === 0 ? 1 : 0)) % 4] });
  }
  instances(kit.get('lotus').geometry, jewel, lotus, false, false);

  // 山顶宫城
  const top = S.summit.y1, gate = S.summit.z1 - 4, wall = [];
  for (const side of [-1, 1]) {
    wall.push({ m: compose(side * 20.6, top, gate, side > 0 ? 0 : Math.PI, 1) });
    for (let i = 0; i < 6; i++) wall.push({ m: compose(side * 27, top, gate - 6 - i * 12, Math.PI / 2, 1) });
  }
  instances(city.get('wall').geometry, jewel, wall, false);
  for (const [name, z, k] of [['gatehouse', gate, 1], ['palace', gate - 40, .92]]) {
    const mesh = new T.Mesh(city.get(name).geometry, jewel); mesh.position.set(0, top, z); mesh.scale.set(k, name === 'palace' ? k * 1.3 : k, k); add(mesh, name === 'gatehouse', true);
  }
  // 门里的光：走进去就到忉利天，不用牌子
  const glow = new T.Mesh(new T.PlaneGeometry(16, 12), new T.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; uniform float clock; void main(){ float x=abs(q.x-.5)*2., a=(1.-smoothstep(.1,1.,x))*(1.-smoothstep(.1,1.,q.y));
      gl_FragColor=vec4(vec3(1.,.80,.48)*a*(.30+.04*sin(clock*.8)),1.);
      #include <colorspace_fragment>
    }` }));
  glow.position.set(0, top + 6, gate - 1.5); add(glow).renderOrder = 6;

  add(cloudMesh(uniforms, [[-92, 34, -128, 52], [-74, 41, -112, 34], [94, 36, -126, 54], [73, 43, -110, 32], [-62, 58, -150, 40], [66, 62, -154, 42], [-30, 33, -158, 34], [31, 34, -160, 36], [-20, 50, -216, 60], [26, 56, -220, 64], [-124, 13, -40, 60], [128, 15, -50, 64], [-150, 9, 60, 70], [160, 10, 50, 70], [-96, 11, 130, 64], [90, 12, 150, 70]]));
  add(birdMesh(uniforms, lowPower ? 14 : 28));

  // 光：和太阳同一个方向；阴影只在走远了才重画
  const sun = new T.DirectionalLight(0xffdfae, 3.5), air = new T.HemisphereLight(0xcfe2ff, 0xc9a57c, .5), offset = SUN.clone().multiplyScalar(90);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(lowPower ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05;
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 5, far: 190 }); sun.shadow.camera.updateProjectionMatrix();
  Object.assign(renderer.shadowMap, { enabled: true, type: T.PCFShadowMap, autoUpdate: false });
  root.add(sun, sun.target, air); scene.add(root);
  scene.userData.ground = { elevation, flights: FLIGHTS }; // 访客的影子照这个贴地（ground-shadow.js）
  const npcs = createFigures(SPOTS, { lowPower, envMap: env.texture, onArrive: () => { renderer.shadowMap.needsUpdate = true; } });
  root.add(npcs.group);
  const shore = seaGate({ x0: S.shore.half, z: 22, envMap: env.texture, lowPower, sand: (x) => -.0035 * Math.max(0, x - S.shore.half - 4) ** 2 + (x > S.shore.half + 4 ? .12 * Math.sin(x * .31 + 4.4) * Math.min(1, (x - 19) / 8) : 0) }); // 东岸往龙宫的宝路
  shore.traverse((o) => { if (o.isMesh) { keep(o.geometry); keep(o.material); } }); root.add(shore);
  const centre = new T.Vector3(1e9, 0, 0), want = new T.Vector3();
  function update(tms, focus) {
    uniforms.clock.value = (tms * .001) % 4000;
    npcs.update(tms, focus);
    const x = focus?.x ?? 0, z = (focus?.z ?? S.shore.z0) - 9;
    want.set(x, elevation(x, z), z);
    if (want.distanceTo(centre) > 7) {
      centre.copy(want); sun.target.position.copy(want); sun.position.copy(want).add(offset);
      renderer.shadowMap.needsUpdate = true;
    }
  }
  function dispose() {
    npcs.dispose(); scene.remove(root); scene.fog = old.fog; delete scene.userData.ground; sun.shadow.dispose();
    renderer.toneMapping = old.tone; renderer.toneMappingExposure = old.exposure;
    Object.assign(renderer.shadowMap, { enabled: old.shadow, type: old.type, autoUpdate: old.auto });
    for (const parts of [mountain, kit, city]) for (const { geometry } of parts.values()) geometry.dispose();
    for (const o of new Set(trash)) o.dispose();
  }
  update(0, null);
  return { update, dispose, spots: SPOTS, npcs: npcs.group };
}
