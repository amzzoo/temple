// 静山寺 · 兜率天四十九重宝宫的高精度件（#783）：四十九重照层高分成一间一间，近的画细的，远的画一眼看得出一层层廊、窗、檐的粗的。形体在 tushita-palace-carve.js，材质在 carve-material.js、carve-many.js。
//   buildHero(T, low, { uniforms, fade, made }) → Group：原点在宫的正中、世界的 y = 0。tushita-scene.js 从远到近都用它，没有另外的粗模；每七重的仰莲、宫底、宫顶、门楼是场景的。
//   userData.update(镜头的世界位置, 毫秒)：每一帧叫，镜头走了半米才重排（哪几间细、背面的不画）；停下来 SETTLE 毫秒以内，换到一半的都换完，不留网点。一共画三次，手机两次。
//   uniforms：兜率天材质共用的那些（要 peek、clock）；made：在 worker 里先算好的 carve(low)；fade：hero.js 的交叠。收掉用 group.userData.dispose()。
import { TOWER } from '../shared/tushita.js';
import { AIR } from './tushita-light.js';
import { TIER_HUES, tierRows } from './tushita-forms.js';
import { carvedTexture, manyMaterial, manyMesh } from './carve-many.js';
import { HIGH, REF, ROOM, WIDE, carve } from './tushita-palace-carve.js';

export const SPOT = Object.freeze({ x: TOWER.x, y: 0, z: TOWER.z }), WORK = ['tushita-palace-carve.js', 'carve'];
export const CAP = { near: 10, mid: 44, low: 12 }; // 细的、中的最多几间（连正在换的）；手机只有中的
export const SETTLE = 300;
const BAND = 2, MOVED = .5, SLOW = .3, f = (v) => v.toFixed(4);

// 四十九重的每一间：[四个半径, 角、张角、楼板的高、放大几倍, 颜色]
export function bays(T) {
  const rows = tierRows(), out = [], hue = new T.Color(), next = new T.Color(); let below = rows[0].r - 3;
  rows.forEach((r, i) => {
    const s = r.h / HIGH, up = rows[i + 1]?.r ?? 1.6, n = Math.max(7, Math.round(2 * Math.PI * r.r / (WIDE * s))), wall = Math.max(.35, r.r + REF[1] * s), top = Math.max(.2, Math.min(up, r.r) - .7 * s), under = Math.min(r.r - .5 * s, below - .1); // 檐的里口要伸到上面一重的楼板底下
    hue.setHex(TIER_HUES[Math.min(6, Math.floor(i / 7))]).lerp(next.setHex(TIER_HUES[Math.min(6, Math.floor(i / 7) + 1)]), (i % 7) / 7);
    for (let k = 0; k < n; k++) out.push({ R: [r.r, wall, top, Math.max(.2, under)], a: Math.PI / 2 - i * .052 + k / n * Math.PI * 2, da: Math.PI * 2 / n, y: r.y, s, c: [hue.r, hue.g, hue.b], tier: i }); below = top;
  });
  return out;
}

const VERT = { head: 'attribute vec4 iR,iP,iC; uniform float clock; varying float vSize;', // iR 四个半径；iP 角、张角、高、放大；iC 颜色、画多少
  place: `int zone=int(aAux.y+.5); float turn=iP.x+position.x*${f(1 / WIDE)}*iP.y, far=max(.02,iR[zone]+(position.z-vec4(${REF.map(f).join()})[zone])*iP.w), blow=aAux.z/255.*sin(clock*1.7+iP.x*9.+position.x*2.+iP.z)*.02;
    vec3 D=vec3(sin(turn),0.,cos(turn)), S=vec3(D.z,0.,-D.x); P=D*far+S*blow*iP.w; P.y=iP.z+position.y*iP.w; NN=S*normal.x+vec3(0.,normal.y,0.)+D*normal.z; vFade=iC.w; vSize=iP.w;`,
  role: 'if(vRole>.5&&vRole<1.5) vC*=sqrt(iC.rgb*1.06);' };
// 窗里：看进去一间亮着的屋（四面墙、藻井、当中一盏灯、后墙一座光龛），不多画一个面；远了只剩一片暖光。石头照 tushita-light.js 的 mani：里外透亮，一道光往右旋着上去
const FRAG = { head: `const vec3 LIFT=vec3(2.05,1.95,1.45); uniform float clock; varying float vSize;
vec3 lit49(vec3 V){ vec2 o=wpos.xz-vec2(${f(TOWER.x)},${f(TOWER.z)}); vec3 D=vec3(normalize(o),0.).xzy, S=vec3(D.z,0.,-D.x), r=vec3(-dot(V,S),-V.y,-dot(V,D)), p=vec3(vLoc.xy,0.); r.z=min(r.z,-.02);
  vec3 lo=vec3(${f(-ROOM.half)},${f(ROOM.y0 - .26)},${f(-ROOM.deep)}), hi=vec3(${f(ROOM.half)},${f(ROOM.y1 + .1)},0.), t3=(mix(lo,hi,step(vec3(0.),r))-p)/(r+vec3(1e-5)*sign(r+1e-9)); float t=min(t3.x,min(t3.y,t3.z)); vec3 q=p+r*t; bool back=t3.z<=t, side=!back&&t3.x<=t3.y;
  vec2 u=back?q.xy:side?q.zy:q.xz; vec4 g=texture(uCarve,vec3(u*.9,side?1.:2.)); vec3 lamp=vec3(0.,1.62,-.85), to=lamp-q; float near=1./(1.+1.6*dot(to,to)), ray=length(cross(lamp-p,r))/length(r);
  vec3 c=mix(vec3(1.02,.66,.34),vec3(1.16,.82,.40),g.a*.8)*(.68+.38*g.b)*(.66+1.2*near); if(!back&&!side) c*=r.y>0.?.8:.65;
  if(back){ float x=q.x/.5,h=q.y-.95, in0=smoothstep(.04,-.04,length(vec2(x,max(h,0.)*1.7))-1.)*step(.55,q.y), rim=smoothstep(.09,.02,abs(length(vec2(x,max(h,0.)*1.7))-1.08))*step(.55,q.y); c=mix(c,vec3(1.25,1.0,.62)*(.75+.5*exp(-3.*dot(vec2(x,h),vec2(x,h)))),in0*.85); c=mix(c,vec3(1.1,.78,.3),rim*.7); }
  c+=vec3(1.5,1.12,.6)*(exp(-ray*ray*90.)+.35*exp(-ray*ray*9.)); return mix(c,vec3(1.18,.90,.56),smoothstep(25.,70.,distance(cameraPosition,wpos)/max(vSize,.3))); }`,
  skin: `if(vRole>.5&&vRole<1.5){ float k=.86*smoothstep(12.,60.,distance(cameraPosition,wpos)); s.metal*=1.-k; s.base=mix(s.base,s.tint*LIFT*(.8+.3*texture(uCarve,vec3(vU,floor(vKind.y+.5))).b),k); s.rough=mix(s.rough,.3,k); }`, // 嵌的金花远了收掉，不然缩成一片黄；远看是紫绀往上变白玉的石头，只有檐边一线金
  paint: `{ vec2 q=wpos.xz-vec2(${f(TOWER.x)},${f(TOWER.z)}); float a=atan(q.y,q.x)*.1591549,h=(wpos.y-${f(TOWER.y)})/${f(TOWER.top - TOWER.y)}, run=pow(.5+.5*cos(6.2831853*(a*2.-h*2.2+clock*.035)),7.)+.5*pow(.5+.5*cos(6.2831853*(a*3.-h*3.4+clock*.022+.3)),12.);
    if(vRole>2.5) c=veil(lit49(V)*(1.+.12*run),wpos); else if(vRole>.5) c+=s.base*(1.-s.metal)*(.12+.55*run)*s.ao; else c+=s.base*s.metal*(.10+.34*run)*s.ao; }` };

export function buildHero(T, low = false, { uniforms = {}, fade = null, made = carve(low) } = {}) {
  const map = carvedTexture(T, made.map, low), group = new T.Group(), all = bays(T), ball = new T.Sphere(new T.Vector3(0, (TOWER.y + TOWER.top) / 2, 0), 72), mine = { clock: { value: 0 }, ...uniforms }; group.name = 'tushita-palace-hero';
  const mat = (close) => manyMaterial(T, { place: 'tushita', air: AIR, map, uniforms: { ...mine }, peel: close, dots: true, fade, name: 'tushita-palace', vert: VERT, frag: FRAG }), mats = { close: mat(true), far: mat(false) }, cap = low ? { mid: CAP.low } : CAP, mesh = {};
  for (const [k, p] of Object.entries(made.parts)) group.add(mesh[k] = manyMesh(T, p, k === 'far' ? mats.far : mats.close, `tushita-palace-hero-${k}`, { iR: 4, iP: 4, iC: 4 }, k === 'far' ? all.length : cap[k], ball));
  const spots = all.map((b) => { const x = Math.sin(b.a), z = Math.cos(b.a); return [x * b.R[0], b.y + 1.5 * b.s, z * b.R[0], x, z]; }), dist = new Float32Array(all.length), P1 = new Float32Array(all.length), P2 = new Float32Array(all.length), fill = {}, last = new T.Vector3(1e9, 0, 0), eye = new T.Vector3(), before = new T.Vector3(1e9, 0, 0); let clock = null, still = 0, half = 0; // still：停稳了几成；half：几间换到一半
  const put = (k, i, amount) => { const g = mesh[k].geometry, n = fill[k]++, b = all[i]; g.attributes.iR.setXYZW(n, ...b.R); g.attributes.iP.setXYZW(n, b.a, b.da, b.y, b.s); g.attributes.iC.setXYZW(n, ...b.c, amount); }, show = (d, edge) => clamp01((edge - d) / BAND), clamp01 = (v) => Math.min(1, Math.max(0, v));
  function sort(at) {
    last.copy(at); eye.copy(at).sub(group.position); const close = [];
    for (let i = 0; i < all.length; i++) { const [x, y, z, dx, dz] = spots[i], a = eye.x - x, b = eye.y - y, c = eye.z - z, out = a * dx + c * dz; const seen = out > -4 || out * .93 + b * .37 > -8; dist[i] = seen ? Math.sqrt(a * a + b * b + c * c) : -1; if (seen && dist[i] < 90) close.push(i); }
    close.sort((p, q) => dist[p] - dist[q]); const edge = (n, most) => Math.min(most, close.length > n ? dist[close[n]] : most), R2 = edge(cap.mid - 1, 90), R1 = low ? -1 : Math.min(edge(CAP.near, 14), R2 - BAND * 2); // 第几间开始不画：数目到顶就把圈收小，不会突然少一间
    half = 0; for (let i = 0; i < all.length; i++) { const d = dist[i]; if (d < 0) continue; const p = P1[i] = low ? 0 : show(d, R1), m = P2[i] = show(d, R2); if (p % 1 || m % 1) half++; }
  }
  const rest = (v) => v + (Math.round(v) - v) * still;
  function lay() {
    for (const k in mesh) fill[k] = 0;
    for (let i = 0; i < all.length; i++) { if (dist[i] < 0) continue; const p = rest(P1[i]), m = rest(P2[i]); if (p > 0 && fill.near < cap.near) put('near', i, p); if (p < 1 && m > 0 && fill.mid < cap.mid) put('mid', i, p > 0 ? -p : m); if (m < 1) put('far', i, m > 0 ? -m : 1); }
    for (const [k, o] of Object.entries(mesh)) { const g = o.geometry; g.instanceCount = fill[k]; o.visible = fill[k] > 0; for (const n of ['iR', 'iP', 'iC']) { const q = g.attributes[n]; q.clearUpdateRanges(); q.addUpdateRange(0, fill[k] * 4); q.needsUpdate = true; } }
  }
  function update(at, tms) {
    const far = last.distanceToSquared(at) >= MOVED * MOVED, was = still; if (tms !== undefined) { const dt = clock === null ? 0 : Math.min(60, Math.max(0, tms - clock)); clock = tms; if (dt) still = clamp01(still + (before.distanceTo(at) > SLOW * dt / 1000 ? -dt : dt) / SETTLE); before.copy(at); }
    if (far) sort(at); if (far || half && still !== was) lay();
  }
  update(new T.Vector3(0, 80, 600)); // 还没有人叫 update 以前，先照远看的摆
  group.userData = { textures: [map], update, dispose() { for (const o of group.children) o.geometry.dispose(); for (const m of Object.values(mats)) m.dispose(); map.dispose(); } }; return group;
}
