// 静山寺 · 泰国森林道场的地、林子深处的雾、光柱、叶上的水珠（#782）。
import * as T from '../vendor/three.module.min.js';
import { rnd, reseed, span } from './foguang-kit.js';
import { COMMON, END, SIZE, SUN, sunAt } from './thaiforest-look.js';
import { land, toSand, toTrail, toWalk } from '../shared/thaiforest.js';

const { hypot, sin, cos } = Math, float = (a, n) => new T.Float32BufferAttribute(a, n);

// ---------- 地 ----------
export function* terrain(low) {
  const n = low ? 64 : 86, pos = [], nor = [], ix = [], H = SIZE / 2, warp = (t) => { const q = t * 2 - 1; return H * (.72 * q + .28 * q ** 3); }; // 中间密一点
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) { const x = warp(i / n), z = warp(j / n), e = .4, a = land(x - e, z) - land(x + e, z), b = land(x, z - e) - land(x, z + e), l = hypot(a, 2 * e, b); pos.push(x, land(x, z), z); nor.push(a / l, 2 * e / l, b / l); }
    if (j % 4 === 3) yield;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', float(pos, 3)); g.setAttribute('normal', float(nor, 3)); g.setIndex(ix); g.computeBoundingSphere(); return g;
}

// ---------- 天：林子深处的雾，远处一层层淡下去的树干，头顶漏下来的亮 ----------
export function sky(U) {
  const m = new T.Mesh(new T.SphereGeometry(200, 24, 16), new T.ShaderMaterial({ uniforms: U, side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 dir; void main(){ dir=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `uniform sampler2D earthMap; varying vec3 dir; ${COMMON}
    float stems(float a,float n,float seed,float y){ float k=floor(a*n), f=fract(a*n), h=fract(sin(k*12.9898+seed)*43758.5), w=.05+.13*h; return smoothstep(w,w*.55,abs(f-.3-.4*fract(h*7.3)-y*.05*(h-.5)))*step(.28,fract(h*3.7)); }
    void main(){ vec3 d=normalize(dir), c=air(d); float a=atan(d.x,d.z)/6.28318+.5, y=d.y, one=stems(a,150.,1.,y*9.), two=stems(a,260.,5.,y*9.), low=smoothstep(.62,.05,y);
      c*=1.-(.13*one+.07*two*(1.-one))*low; vec2 q=d.xz/(abs(y)+.32); float leaf=texture2D(earthMap,q*.9+.2).a*.5+texture2D(earthMap,q*3.1+.4).a*.5;
      c=mix(c,vec3(.80,.92,.84)*(.78+.44*leaf),smoothstep(.10,.6,y)*.8); gl_FragColor=vec4(c,1.); ${END}` }));
  m.name = 'sky'; m.frustumCulled = false; m.renderOrder = 3; return m;
}

// ---------- 光柱：从树冠的缝里斜下来，落在照得到太阳的沙地、经行道、小径上 ----------
export function shaftSpots(tex, low) {
  reseed(733); const out = [], far = (x, z, r) => out.every((s) => hypot(s.x - x, s.z - z) > r), sun = (x, z) => [[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5]].reduce((s, [a, b]) => s + sunAt(tex.light, x + a, 0, z + b), 0) / 5;
  const seek = (n, key, room) => { for (let i = 0, k = 0; i < 2600 && k < n; i++) { const x = span(-64, 64), z = span(-56, 56); if (!key(x, z) || sun(x, z) < .7 || !far(x, z, room)) continue; out.push({ x, z, w: span(.35, 1.25), k: span(.55, 1) }); k++; } };
  seek(low ? 7 : 14, (x, z) => toSand(x, z) < -.4 && hypot(x - 8, z - 4) < 17, 2.6); seek(low ? 6 : 14, (x, z) => toWalk(x, z) < .1, 3.4); seek(low ? 6 : 14, (x, z) => toTrail(x, z) < .8, 5); seek(low ? 5 : 22, (x, z) => toTrail(x, z) < 16, 7); return out;
}
export function shafts(U, spots) {
  const pos = [], along = [], side = [], q = [], ix = [], L = 34; // 每一束一片，绕着太阳的方向转向镜头
  spots.forEach((s, i) => { const y = land(s.x, s.z), n = pos.length / 3; for (const t of [0, 1]) for (const e of [-1, 1]) { pos.push(s.x + SUN.x * L * t, y + SUN.y * L * t, s.z + SUN.z * L * t); along.push(t); side.push(e); q.push(s.w, s.k, i * 1.7); } ix.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); });
  const g = new T.BufferGeometry(); g.setAttribute('position', float(pos, 3)); g.setAttribute('along', float(along, 1)); g.setAttribute('side', float(side, 1)); g.setAttribute('q', float(q, 3)); g.setIndex(ix);
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneMinusDstColorFactor, blendDst: T.OneFactor, side: T.DoubleSide, // 滤色：叠在一起也不会烧成一片白
   
    vertexShader: `attribute float along,side; attribute vec3 q; varying vec3 v; varying float near_; ${COMMON}
    void main(){ vec3 e=normalize(cross(SUN,position-cameraPosition)), p=position+e*side*q.x*(1.+.35*along)*1.5; v=vec3(side,along,q.z); vec3 d=p-cameraPosition; float l=length(d); near_=smoothstep(2.5,9.,l)*exp(-l*.016)*q.y*(.42+.9*pow(max(0.,dot(d/l,SUN)*.5+.5),3.)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform sampler2D earthMap; uniform float tick; varying vec3 v; varying float near_;
    void main(){ float a=1.-abs(v.x); a=a*a*(3.-2.*a); float s=texture2D(earthMap,vec2(v.x*.10+v.z,v.y*.03+tick*.0016)).a, r=texture2D(earthMap,vec2(v.x*.30+v.z*.7,.3)).a, k=a*(.35+1.3*smoothstep(.32,.66,r))*(.55+.9*s)*smoothstep(0.,.05,v.y)*smoothstep(1.,.45,v.y)*near_*.085; gl_FragColor=vec4(vec3(1.,.86,.58)*k,1.);
      #include <colorspace_fragment>
    }` }));
  m.name = 'shafts'; m.frustumCulled = false; m.renderOrder = 6; return m;
}

// ---------- 叶上的水珠：照得到太阳的地方才亮，走过去时一闪一闪 ----------
export function dew(U, tex, p, low) {
  reseed(88); const pos = [], q = [], all = [...p.shrub.map((s) => [s, .9]), ...p.palm.map((s) => [s, .75]), ...p.grass.map((s) => [s, .8]), ...p.turf.map((s) => [s, .26])], want = low ? 500 : 1500;
  for (let i = 0; i < want * 5 && q.length < want * 2; i++) { const [s, h] = all[Math.floor(rnd() * all.length)], a = rnd() * 6.28, r = rnd() * .5 * s.s, x = s.x + cos(a) * r, z = s.z + sin(a) * r; if (sunAt(tex.light, x, .4, z) < .5) continue; pos.push(x, s.y + h * s.s * span(.35, 1), z); q.push(rnd() * 6.28, span(.5, 1)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', float(pos, 3)); g.setAttribute('q', float(q, 2)); g.computeBoundingSphere();
  const m = new T.Points(g, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: 'attribute vec2 q; uniform float tick; varying float k; void main(){ vec3 d=cameraPosition-position; float l=length(d); k=pow(.5+.5*sin(q.x+atan(d.x,d.z)*23.+l*1.7+tick*.5),6.)*q.y*smoothstep(26.,9.,l); gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); gl_PointSize=k<.02?0.:clamp(30.*q.y/l,1.6,7.); }',
    fragmentShader: 'varying float k; void main(){ vec2 p=gl_PointCoord-.5; float a=smoothstep(.5,.0,length(p)); gl_FragColor=vec4(vec3(1.,.96,.82)*a*a*k,1.); }' }));
  m.name = 'dew'; m.renderOrder = 7; return m;
}
