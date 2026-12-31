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
void main(){ vec4 w=modelMatrix*vec4(position,1.); wpos=w.xyz; tint=vec4(color.rgb*color.rgb,color.a*1.6); nor=normal4; vec3 v=wpos-cameraPosition; float d=length(v); v/=max(d,.01); air=vec4(heaven(normalize(vec3(v.x,abs(v.y)*.25+.03,v.z)))*vec3(.93,.95,.98),1.-exp(-d*.0010)); gl_Position=projectionMatrix*viewMatrix*w; }`; // 近处空气淡，在顶点算就够
const LIT = `varying vec3 wpos; varying vec4 tint; varying vec4 nor; varying vec4 air; uniform vec4 peek; uniform sampler2D high;
${AIR}
float top(ivec2 q,float y){ vec2 h=texelFetch(high,q,0).rg; return step((h.r*65280.+h.g*255.)*${n((REACH.high - REACH.low) / 65535)}${REACH.low < 0 ? '-' : '+'}${n(Math.abs(REACH.low))},y); }
float sunlit(vec3 p){ vec2 t=(vec2(p.x-p.y*${n(dx)},p.z-p.y*${n(dz)})-vec2(${n(REACH.x)},${n(REACH.z)}))*float(textureSize(high,0).x)/${n(REACH.w)}; ivec2 i=ivec2(floor(t)); vec2 f=t-floor(t);
  if(min(i.x,i.y)<1||max(i.x,i.y)>textureSize(high,0).x-2) return 1.; float y=p.y+.05; vec3 a=vec3(.5*(1.-f.x)*(1.-f.x),.5+f.x-f.x*f.x,.5*f.x*f.x), b=vec3(.5*(1.-f.y)*(1.-f.y),.5+f.y-f.y*f.y,.5*f.y*f.y); float s=0.;
  for(int j=0;j<3;j++) s+=b[j]*(a.x*top(i+ivec2(-1,j-1),y)+a.y*top(i+ivec2(0,j-1),y)+a.z*top(i+ivec2(1,j-1),y)); return s; }
float lit(vec3 p){ vec2 t=(vec2(p.x-p.y*${n(dx)},p.z-p.y*${n(dz)})-vec2(${n(REACH.x)},${n(REACH.z)}))*float(textureSize(high,0).x)/${n(REACH.w)}; ivec2 i=ivec2(floor(t)); vec2 f=t-floor(t); if(min(i.x,i.y)<1||max(i.x,i.y)>textureSize(high,0).x-2) return 1.;
  return mix(mix(top(i,p.y),top(i+ivec2(1,0),p.y),f.x),mix(top(i+ivec2(0,1),p.y),top(i+ivec2(1),p.y),f.x),f.y); } // 叶和草：四格就够
vec3 day(vec3 alb,vec3 m,float vis,float ao){ return alb*(vec3(2.30,1.86,1.36)*max(dot(m,SUN),0.)*vis+mix(vec3(.30,.235,.16),vec3(.42,.54,.74),m.y*.5+.5)*ao); }
vec3 facing(){ vec3 m=normalize(nor.xyz); return nor.w<.5&&dot(m,cameraPosition-wpos)<0.?-m:m; }
vec3 tip(vec3 m,vec3 g,float deep){ return normalize(m-deep*(g-m*dot(g,m))); }
void put(vec3 c,float a){ gl_FragColor=vec4(soft(mix(c,air.rgb,air.a)),a);
#include <colorspace_fragment>
}`;
const HOLE = `if(wpos.y>peek.y-1.){ ${PEEK} }`; // 脚下的石阶留着
// 石：三个方向贴同一张细纹（红 = 高低，绿 = 深浅，蓝 = 苔）。凹处暗；背阴、朝上的面长苔；高处风化发白
const ROCK = `uniform sampler2D rock,rockSlope;
vec3 rocky(vec3 m,vec3 p,float s,out vec3 g){ vec3 w=pow(abs(m),vec3(5.)); w/=w.x+w.y+w.z; vec2 a=p.zy*s,b=p.xz*s+.37,c=p.xy*s+.71,x=(texture2D(rockSlope,a).rg-.5)*w.x,y=(texture2D(rockSlope,b).rg-.5)*w.y,z=(texture2D(rockSlope,c).rg-.5)*w.z;
  g=vec3(y.x+z.x,x.y+z.y,x.x+y.y); return texture2D(rock,a).rgb*w.x+texture2D(rock,b).rgb*w.y+texture2D(rock,c).rgb*w.z; }
vec3 stony(vec3 base,vec3 m,vec3 t,vec3 wide,float rough,out float damp){ float hollow=smoothstep(.12,.46,t.r); vec3 c=base*mix(1.,mix(.66,1.30,t.g)*mix(.42,1.,hollow),rough)*mix(.80,1.18,wide.g);
  c=mix(c,vec3(dot(c,vec3(.4,.45,.15)))*vec3(1.14,1.06,.96),.42*smoothstep(.5,.75,wide.r));
  damp=smoothstep(.40,.74,wide.b*.62+t.b*.42+.16*m.y-.24*max(dot(m,SUN),0.)+.10*(1.-hollow)); c=mix(c,mix(vec3(.085,.115,.03),vec3(.20,.225,.06),t.g),damp*.80);
  float pale=smoothstep(.66,.80,t.g*.5+wide.g*.55)*smoothstep(.45,.6,t.b); return mix(c,vec3(.50,.47,.38),pale*.30*(1.-damp)); }`; // 最后一行是地衣

export function materials(low) {
  const flat = (v) => { const t = new T.DataTexture(new Uint8Array(v), 1, 1); t.needsUpdate = true; return t; }; // 图还没有的时候（测试）
  const share = { peek: { value: new T.Vector4() }, high: { value: flat([0, 0, 0, 255]) }, rock: { value: flat([128, 128, 60, 255]) }, rockSlope: { value: flat([128, 128, 0, 255]) }, earth: { value: flat([128, 128, 0, 255]) }, earthSlope: { value: flat([128, 128, 0, 255]) }, leaf: { value: null } };
  const make = (name, fragmentShader, more = {}) => Object.assign(new T.ShaderMaterial({ name, uniforms: share, vertexShader: more.vertexShader || VERT, fragmentShader: LIT + fragmentShader, side: T.DoubleSide, alphaToCoverage: !!more.cover }), {});
  return {
    share,
    stone: make('peak-stone', `${ROCK} void main(){ ${HOLE} vec3 m=facing(), g, wide=texture2D(rock,wpos.xz*.047+wpos.y*vec2(.031,.052)).rgb; float slab=step(nor.w,.5); // 石阶：每一块的纹错开，刻平过，细纹淡
      vec3 real=normalize(cross(dFdx(wpos),dFdy(wpos))), t=rocky(m*.35+abs(real)*sign(m),wpos+slab*vec3(tint.r*31.,0.,tint.g*47.),mix(.27,.37,slab),g); float damp; vec3 c=stony(tint.rgb,m,t,wide,1.-.55*slab,damp), b=tip(m,g,mix(3.2,1.,slab));
      put(day(c,b,sunlit(wpos+m*.09),tint.a*mix(.62,1.08,t.r)),1.); }`),
    // 山坡：草、土、落叶；陡的地方露出岩石。tint.r = 离路多近，g = 干湿，b = 石头、树脚的暗
    hill: make('peak-hill', `uniform sampler2D earth,earthSlope; ${ROCK} void main(){ vec3 m=facing(), e=texture2D(earth,wpos.xz*.30).rgb, w=texture2D(earth,mat2(.8,.6,-.6,.8)*wpos.xz*.061).rgb, r=texture2D(rock,vec2(wpos.x*.8+wpos.z*.6,wpos.y)*.17).rgb;
      float cliff=smoothstep(.80,.62,m.y+.24*(r.r-.5)), bare=smoothstep(.42,.66,tint.r*.85+(w.g-.5)*1.3+(e.r-.5)*.5+.12);
      vec3 grass=mix(vec3(.115,.155,.040),vec3(.34,.285,.10),clamp(tint.g+(w.r-.5)*1.5,0.,1.))*mix(.55,1.45,e.g), soil=mix(vec3(.245,.165,.10),vec3(.40,.285,.18),w.g)*mix(.66,1.25,e.r), c=mix(grass,soil,bare);
      c=mix(c,mix(vec3(.36,.16,.045),vec3(.46,.31,.09),e.g),smoothstep(.25,.6,e.b)*smoothstep(.35,.62,w.b+w.r*.7)*.85); float damp; c=mix(c,stony(vec3(.36,.275,.21),m,r,w,1.,damp),cliff);
      vec2 q=mix(texture2D(earthSlope,wpos.xz*.30).rg,texture2D(rockSlope,vec2(wpos.x*.8+wpos.z*.6,wpos.y)*.17).rg,cliff)-.5; vec3 b=tip(m,mix(vec3(q.x,0.,q.y),vec3(q.x*.8,q.y,q.x*.6),cliff),mix(1.6,3.,cliff)); put(day(c,b,sunlit(wpos+m*.12),tint.a),1.); }`),
    // 枝干、草：没有贴图，亮处透一点光
    grove: make('peak-grove', `void main(){ ${HOLE} vec3 m=facing(); float s=lit(wpos+m*.15); vec3 c=day(tint.rgb,m,s,min(tint.a,1.2)); c+=tint.rgb*vec3(.34,.34,.10)*s*nor.w*min(tint.a,1.); put(c,1.); }`),
    leaves: make('peak-leaves', `uniform sampler2D leaf; varying vec2 u; void main(){ ${HOLE} vec4 t=texture2D(leaf,u); float a=clamp((t.a-.42)/max(fwidth(t.a),.0001)+.5,0.,1.); if(a<.02) discard; vec3 m=normalize(nor.xyz), v=normalize(wpos-cameraPosition); float s=lit(wpos+m*.55);
      vec3 alb=tint.rgb*mix(.34,1.02,t.r), c=day(alb,m,s,tint.a); c+=alb*vec3(.95,.90,.25)*s*(.12+.88*pow(max(dot(v,SUN),0.),2.))*(.35+.65*t.r); put(c,a); }`,
      { cover: true, vertexShader: VERT.replace('void main(){', 'varying vec2 u; void main(){ u=uv;') }),
  };
}

// 高低图算出每一点往哪边斜（红、绿两格），画的时候光照得出凹凸
export function slopeOf(data, n, step = 4) {
  const out = new Uint8Array(n * n * 4), at = (x, y) => data[(((y + n) % n) * n + (x + n) % n) * step]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = 4 * (y * n + x), q = (v) => Math.max(0, Math.min(255, 127.5 + v)); out[k] = q((at(x + 1, y) - at(x - 1, y)) * 1.2); out[k + 1] = q((at(x, y + 1) - at(x, y - 1)) * 1.2); out[k + 3] = 255; }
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
