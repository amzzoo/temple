// 静山寺 · 祇园的夜里：「贫女一灯」（《贤愚经》卷三〈贫女难陀品〉）。经文、哪些是设计见 docs/sutra/places/jeta.md。
// 园子照白天那一份建（jeta-scene.js），这里换成夜色，在讲堂的空座前摆灯和三个人。佛不画：空座上只有一团光。
// 灯火是一次画完的点（和 lamp-glow.js 同一个做法），不加真的光源；灯照地、照人、照脸是写进材质的几行算式。
// 一夜约两分半，走近讲堂开始，演完停一会儿从头来；走到东南角的矮案旁边站一站，点着自己的一盏。
import * as T from '../vendor/three.module.min.js';
import { buildScene as buildDay } from './jeta-scene.js';
import { createBhikkhus } from './bhikkhu.js';
import { chain, stand, walk } from './bhikkhu-play.js';
import { turnPose, ease } from './bhikkhu-motion.js';
import { joined } from './bhikkhu-acts.js';
import { HALL, HALL_POSTS, SEAT, elevation } from '../shared/jeta.js';

export const LOOP = 150;                                   // 一夜几秒
export const HER = Object.freeze({ lamp: [8.7, -26.6], yaw: -1.45 }); // 她的灯、她朝哪边（朝西，跪在灯后）
export const BENCH = Object.freeze({ x: 11.8, z: -21.3 });  // 访客点灯的矮案
const FLOOR = HALL.rise, STAND = .27, FLAME = FLOOR + STAND + .085; // 矮的陶灯座
const O = [HER.lamp[0] - Math.sin(HER.yaw) * .25, HER.lamp[1] - Math.cos(HER.yaw) * .25]; // 她两膝之间
export const DOOR = Object.freeze({ x: 9.6, z: -18.3 }); // 进夜里走到这里：讲堂阶前
export const smooth = (a, b, t) => ease(a, b, t);

// 三百到七百盏：堂里一排排、堂前空地一排排；留出中间一路、三个人站的地方、柱脚。off：第几秒灭（她那一盏不在这里头）
export function lampRows(low = false) {
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, out = [];
  const dx = low ? .74 : .56, dz = low ? .82 : .66;
  const free = (x, z) => !HALL_POSTS.some((p) => Math.hypot(p.x - x, p.z - z) < .48) && !(Math.abs(x - SEAT.x) < SEAT.hw + .2 && Math.abs(z - SEAT.z) < SEAT.hd + .2) && !(x > 6.7 && x < 10.9 && z > -29 && z < -25.2) && !(Math.hypot(x - BENCH.x, z - BENCH.z) < 1.3);
  for (const [z0, z1, half] of [[-31.4, -20.3, 9.6], [-17.4, -11.4, 9]]) for (let z = z0; z <= z1; z += dz) for (let x = SEAT.x - half; x <= SEAT.x + half; x += dx) {
    if (Math.abs(x - SEAT.x) < (z > -25.2 ? 1.15 : .3)) continue;
    const px = x + (rnd() - .5) * .07, pz = z + (rnd() - .5) * .07;
    if (free(px, pz)) out.push({ x: px, z: pz, y: elevation(px, pz), seed: rnd(), off: 22 + 34 * Math.pow(rnd(), .8) });
  }
  return out;
}

// 从东门一路到讲堂阶前，两边矮矮的几十盏引路的灯【设计】；和别的灯一样天亮前灭
export function pathLamps() {
  const out = [], add = (x, z) => out.push({ x, z, y: elevation(x, z), seed: (out.length * .618) % 1, off: 50 + 6 * ((out.length * .382) % 1) });
  for (let x = 55; x >= 13; x -= 2.6) for (const z of [-2.7, 2.7]) add(x, z);
  for (let z = -4.6; z >= -10; z -= 1.8) for (const x of [7.9, 11.4]) add(x, z);
  return out;
}

// ---- 三个人 ----
const PI = Math.PI;
export const MONKS = [ // 目连（袒右）、一位比丘（通肩）。经里不写长相【设计】
  { kind: 'open', face: { old: .35, age: .5 }, tone: [.285, .145, .082], robe: [.230, .086, .040], skirt: [.150, .055, .030] },
  { kind: 'cover', face: { young: .4, age: .25 }, tone: [.300, .160, .092], robe: [.205, .074, .036], skirt: [.135, .048, .026] },
];
const height = (x, z) => elevation(x, z);
const AT = { x: 8.05, z: -26.6, y: FLOOR }, HOME = { x: 6.3, z: -24.6 }, BACK = { x: 7.3, z: -26.2, y: FLOOR };
const come = walk([[HOME.x, HOME.z], [7.2, -25.9], [AT.x, AT.z]], .42, { height });
const WALK0 = 56 - come.part[0];
const still = (at, yaw, t) => turnPose(at, yaw, yaw, 0, { t });
const rx = (a) => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)];
const squat = (p, k) => ({ ...p, drop: (p.drop ?? 0) + .46 * k, fore: (p.fore ?? 0) - .16 * k, pelvis: [.34 * k, 0, 0], spine: rx(.16 * k), chest: rx(.08 * k), head: rx(.12 * k), cloth: .82 + .12 * k, fall: .62 - .4 * k });
// 扇一下：u 0–1，往外抡开（慢）→ 朝灯扇过去（快）→ 收住。-1 在他右外侧，1 扇过了灯
const HAND = { from: 60, to: 69, every: 1.8 }, ROBE = { from: 71, to: 82, every: 2.2 };
const swing = (u) => (u < .55 ? .2 - 1.2 * ease(0, .5, u) : u < .72 ? -1 + 2 * ease(.55, .72, u) : 1 - .8 * ease(.78, 1, u));
const phase = (t, w) => (((t - w.from) % w.every) + w.every) % w.every / w.every;
const during = (t, w) => smooth(w.from - .9, w.from, t) * (1 - smooth(w.to, w.to + .9, t));
// 两只手这一刻在他身前哪里（身体的坐标：x 正是他的左手，z 朝前）
export function fanHands(t) {
  const h = during(t, HAND), r = during(t, ROBE), a = swing(phase(t, HAND)), b = swing(phase(t, ROBE)), out = {};
  if (h > 0) out.R = [-.10 + .34 * a * h, .56 - .10 * a * a, .40 + .06 * h];
  if (r > 0) { out.R = [-.20 + .22 * b, .66 - .20 * b, .34 + .08 * b]; out.L = [.12 + .22 * b, .72 - .20 * b, .32 + .08 * b]; }
  return out;
}
// 火苗被风压歪多少（-1–1）：风到了才歪，晃两下又直起来
export function flameLean(t) {
  let k = 0;
  for (const [w, big] of [[HAND, .8], [ROBE, 1]]) { const n = Math.floor((t - w.from) / w.every); for (const i of [n - 1, n]) { const hit = w.from + (i + .68) * w.every, a = t - hit; if (a >= 0 && hit > w.from && hit < w.to) k += big * Math.min(1, a * 9) * Math.exp(-a * 2.6) * Math.cos(Math.max(0, a - .2) * 9); } }
  return k;
}
// 目连：走来 → 看见天亮了还亮着 → 蹲下用手扇 → 两手提着衣扇 → 起身退开合掌
function mogallana(t) {
  if (t < 56) { const o = come.part[1](Math.max(0, t - WALK0)); return { pose: o.pose, seen: t < WALK0 ? 0 : o.seen ?? 1 }; }
  if (t < 84) {
    const k = smooth(56, 59, t) * (1 - smooth(82.5, 84, t)), p = squat(still(AT, PI / 2, t), k);
    for (const [s, at] of Object.entries(fanHands(t))) p['arm' + s] = { goal: at, pole: [s === 'L' ? .8 : -.8, -.4, -.3] };
    return { pose: p, seen: 1 };
  }
  const k = smooth(84, 87, t), at = { x: AT.x + (BACK.x - AT.x) * k, z: AT.z + (BACK.z - AT.z) * k, y: FLOOR };
  return { pose: joined(still(at, PI / 2, t), smooth(86, 89, t)), seen: 1 - smooth(LOOP - 3, LOOP - .5, t) };
}
export function play(t) {
  const other = still({ x: 7.55, z: -28.15, y: FLOOR }, .68, t);
  return { monks: [mogallana(t), { pose: joined(other, smooth(72, 76, t)), seen: smooth(46, 50, t) * (1 - smooth(LOOP - 3, LOOP - .5, t)) }], things: [] };
}
// 这一刻各样东西到了哪里（纯函数）
export function night(t) {
  return {
    dawn: smooth(38, 104, t) * (1 - smooth(LOOP - 5, LOOP, t)),
    her: Math.max(1 - smooth(14, 19, t), smooth(84, 90, t)) * (1 - smooth(LOOP - 3, LOOP - .5, t)), // 供了灯礼佛走了；佛说了话以后又来（「復來詣佛」）
    lean: flameLean(t),
    bright: 1 + .35 * smooth(70, 80, t) * (1 - smooth(LOOP - 5, LOOP, t)),         // 「燈明不損」
    seat: .35 + .65 * smooth(78, 88, t) * (1 - smooth(LOOP - 5, LOOP, t)),          // 佛开口：座上的光亮一些
    cloth: during(t, ROBE),
  };
}

// ---- 写进材质的灯光 ----
const LAMP_GLSL = `uniform sampler2D lampMap; uniform vec4 lampBox; uniform vec3 lampLevel, herAt, seatAt; uniform float herK, seatK, hallK;\n`;
const LAMP_ADD = `#include <emissivemap_fragment>
{ vec3 p=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz, wn=normalize((vec4(normal,0.)*viewMatrix).xyz);
  float rows=dot(texture2D(lampMap,(p.xz-lampBox.xy)/lampBox.zw).rgb,lampLevel)*exp(-max(p.y-${(FLOOR + .1).toFixed(2)},0.)*.5)*(.6+.4*max(wn.y,0.));
  vec3 d=herAt-p; float hers=herK*max(dot(wn,normalize(d))*.85+.15,0.)/(1.+dot(d,d)*2.6);
  float inside=smoothstep(-3.2,-1.6,p.x)*(1.-smoothstep(19.6,21.2,p.x))*smoothstep(-34.,-32.4,p.z)*(1.-smoothstep(-19.8,-18.6,p.z))*(1.-smoothstep(5.2,6.4,p.y)); float hall=hallK*inside*(.10+.14*max(-wn.y,0.)+.05*smoothstep(.6,3.,p.y)); vec3 e=seatAt-p; float seat=seatK/(1.+dot(e,e)*1.6);
  totalEmissiveRadiance+=diffuseColor.rgb*(vec3(1.,.50,.16)*(rows*2.4+hers*3.2)+vec3(1.,.56,.20)*hall+vec3(1.,.72,.34)*seat*1.3); }`;
function patch(m, U) {
  if (!m?.isMeshStandardMaterial || m.userData.lamped) return; m.userData.lamped = true;
  const was = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), base = key();
  m.onBeforeCompile = (s, r) => { was.call(m, s, r); Object.assign(s.uniforms, U); s.fragmentShader = LAMP_GLSL + s.fragmentShader.replace('#include <emissivemap_fragment>', LAMP_ADD); };
  m.customProgramCacheKey = () => base + '|lamp'; m.needsUpdate = true;
}
function lampMap(lamps) { // 三拨：先灭的、中间的、后灭的，各占一个颜色通道
  const N = 256, box = [-4, -36, 64, 64], sum = new Float32Array(N * N * 3), count = [0, 0, 0];
  for (const l of lamps) { const k = l.off < 33 ? 0 : l.off < 43 ? 1 : 2; count[k]++; const gx = (l.x - box[0]) / box[2] * N, gz = (l.z - box[1]) / box[3] * N, R = 10;
    for (let j = Math.max(0, Math.floor(gz - R)); j < Math.min(N, gz + R); j++) for (let i = Math.max(0, Math.floor(gx - R)); i < Math.min(N, gx + R); i++) { const d2 = ((i + .5 - gx) ** 2 + (j + .5 - gz) ** 2) * (box[2] / N) ** 2; sum[(j * N + i) * 3 + k] += Math.max(0, .12 / (.12 + d2) - .07); } }
  const px = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { for (let k = 0; k < 3; k++) px[i * 4 + k] = 255 * (1 - Math.exp(-sum[i * 3 + k] * .42)); px[i * 4 + 3] = 255; }
  const tex = new T.DataTexture(px, N, N); tex.magFilter = tex.minFilter = T.LinearFilter; tex.needsUpdate = true;
  return { tex, box: new T.Vector4(...box), count };
}

// ---- 火苗和烟：点。off 到了就灭，灭了冒一缕烟 ----
const POINT_VERT = `uniform float uT, uFocal, uTime, uSmoke; attribute float off, seed; varying float vA; varying float vS;
void main(){ vec3 p=position; float a=uT-off, size;
  if(uSmoke<.5){ vA=(1.-smoothstep(-.7,.25,a))*(.86+.14*sin(uTime*(7.+seed*4.)+seed*60.))*(1.-.35*smoothstep(-2.5,-.4,a)*step(0.,sin(uTime*23.+seed*9.))); size=.30; }
  else { float live=step(1.5,uSmoke); if(live>.5) a=a<0.?fract(uTime*.17+seed*9.)*6.:-1.; float k=clamp(a/6.,0.,1.); p.y+=.05+k*1.7; p.x+=sin(a*1.7+seed*20.)*.14*k; p.z+=cos(a*1.3+seed*31.)*.10*k; vA=step(0.,a)*(1.-k)*smoothstep(0.,.08,k)*(live>.5?.13:.42); size=.10+.50*k; }
  vS=seed; vec4 mv=modelViewMatrix*vec4(p,1.); gl_PointSize=vA>.001?min(150.,size*uFocal/max(-mv.z,.1)):0.; gl_Position=projectionMatrix*mv; }`;
const FLAME_FRAG = `varying float vA; void main(){ vec2 q=(gl_PointCoord-.5)*vec2(1.,-1.); float r=length(q)*2.; float t=clamp((q.y+.02)/.26,0.,1.);
  float core=(1.-smoothstep(.7,1.,length(vec2(q.x/(.075*(1.-.8*t)+.001),(q.y-.075)/.17)))); float halo=pow(max(0.,1.-r),3.);
  vec3 c=(vec3(1.,.80,.42)*core*1.5+vec3(1.,.45,.10)*halo*.42)*vA; if(c.r<.004) discard; gl_FragColor=vec4(c,1.); }`;
const SMOKE_FRAG = `varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=vA*pow(max(0.,1.-r),1.6); if(a<.004) discard; gl_FragColor=vec4(.46,.40,.38,a); }`;
function points(list, U, smoke) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap((l) => [l.x, l.y + .085, l.z]), 3)); g.setAttribute('off', new T.Float32BufferAttribute(list.map((l) => l.off), 1)); g.setAttribute('seed', new T.Float32BufferAttribute(list.map((l) => l.seed), 1));
  const m = new T.ShaderMaterial({ uniforms: { ...U, uSmoke: { value: +smoke } }, vertexShader: POINT_VERT, fragmentShader: smoke ? SMOKE_FRAG : FLAME_FRAG, transparent: true, depthWrite: false, blending: smoke ? T.NormalBlending : T.AdditiveBlending });
  const o = new T.Points(g, m); o.name = smoke ? 'lamp-smoke' : 'lamp-flames'; o.frustumCulled = false; o.renderOrder = smoke ? 5 : 6; return o;
}
function saucer(low) { // 远近都看得出是个浅陶盏就够了，面数省给人 // 小陶灯盏：浅碗、里面一点油
  const pts = [[0, 0], [.028, 0], [.055, .030], [.046, .034], [0, .022]].map(([x, y]) => new T.Vector2(x, y));
  const g = new T.LatheGeometry(low ? [pts[0], pts[2], pts[4]] : pts, low ? 5 : 7); g.computeVertexNormals(); return g;
}
const SKY_FRAG = `varying vec3 dir; uniform float dawn; void main(){ vec3 d=normalize(dir); float h=clamp(d.y,0.,1.), east=pow(max(0.,dot(normalize(d.xz+1e-4),vec2(.8,.6))),2.);
  vec3 dark=mix(vec3(.050,.085,.20),vec3(.008,.018,.065),smoothstep(0.,.6,h)); vec3 pale=mix(mix(vec3(.36,.27,.33),vec3(.90,.50,.28),east),vec3(.06,.11,.27),smoothstep(0.,.42,h));
  vec3 c=mix(dark,pale,dawn*(1.-.45*h)); vec3 q=floor(d*190.); float s=fract(sin(dot(q,vec3(12.9898,78.233,37.719)))*43758.5453); c+=vec3(.8,.85,1.)*step(.9975,s)*(1.-dawn*1.4<0.?0.:1.-dawn*1.4)*smoothstep(.02,.2,d.y)*.9;
  gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
const HALO_FRAG = `varying vec2 q; uniform float k; uniform vec3 tone; void main(){ float r=length(q); float a=pow(max(0.,1.-r),2.2)*k; gl_FragColor=vec4(tone*a,1.); }`;
function halo(w, h, tone) {
  const m = new T.ShaderMaterial({ uniforms: { k: { value: 1 }, tone: { value: new T.Color(...tone) } }, vertexShader: 'varying vec2 q; uniform float k; void main(){ q=uv*2.-1.; vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy+=position.xy; gl_Position=projectionMatrix*mv; }', fragmentShader: HALO_FRAG, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.frustumCulled = false; o.renderOrder = 7; return o;
}
export function readFigure(buf) { // art/figures/nanda/build.py 写的
  const L = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, L))), n = head.verts; let o = 4 + L;
  const q = new Int16Array(buf, o, n * 3); o += Math.ceil(n * 6 / 4) * 4; const nr = new Int8Array(buf, o, n * 4); o += n * 4; const c = new Uint8Array(buf, o, n * 4); o += n * 4;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), nrm = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { pos[i * 3 + k] = q[i * 3 + k] / 10000; nrm[i * 3 + k] = nr[i * 4 + k] / 127; col[i * 3 + k] = (c[i * 4 + k] / 255) ** 2; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nrm, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(buf, o, head.tris * 3).slice(), 1)); g.userData.glints = head.glints; return g;
}
const HIDE = /^(grass|litter|gold|trees-far|drift|shafts|sky|water|leaves-flower|leaves-bodhi)/, HIDE_LOW = /^leaves-/;

export async function buildScene(ctx) {
  const { scene, lowPower, signal } = ctx;
  const day = await buildDay({ ...ctx, night: true });
  const root = new T.Group(); root.name = 'jeta-night'; const figures = new T.Group(); figures.name = 'night-people';
  day.root.traverse((o) => { if (o.name && (HIDE.test(o.name) || lowPower && HIDE_LOW.test(o.name))) o.visible = false; });
  const lamps = [...lampRows(lowPower), ...pathLamps()], lit = lampMap(lamps);
  const U = { lampMap: { value: lit.tex }, lampBox: { value: lit.box }, lampLevel: { value: new T.Vector3(1, 1, 1) }, herAt: { value: new T.Vector3(HER.lamp[0], FLAME + .02, HER.lamp[1]) }, herK: { value: .6 }, seatAt: { value: new T.Vector3(SEAT.x, FLOOR + 1.25, SEAT.z - .2) }, seatK: { value: .35 }, hallK: { value: 1 } };
  const P = { uT: { value: 0 }, uFocal: { value: 600 }, uTime: { value: 0 } };
  day.root.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) patch(m, U); });
  // 灯盏
  const clay = new T.MeshStandardMaterial({ color: 0x8a4a2a, roughness: .9 }); patch(clay, U);
  const dishes = new T.InstancedMesh(saucer(true), clay, lamps.length); dishes.name = 'lamp-dishes'; const M = new T.Matrix4();
  lamps.forEach((l, i) => dishes.setMatrixAt(i, M.makeTranslation(l.x, l.y + .004, l.z))); dishes.computeBoundingSphere(); root.add(dishes);
  root.add(points(lamps, P, 0), points(lamps, P, 1));
  if (!lowPower) root.add(points(lamps.filter((_, i) => i % 8 === 3), P, 2));
  // 天
  const skyU = { dawn: { value: 0 } };
  const sky = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU, vertexShader: 'varying vec3 dir; void main(){ dir=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: SKY_FRAG }));
  sky.name = 'sky-night'; sky.frustumCulled = false; sky.renderOrder = 4; root.add(sky);
  // 她的灯架和灯：比别的小案高一点，火苗是真的形状
  const brick = new T.MeshStandardMaterial({ color: 0x7a5238, roughness: .95 }), darkClay = new T.MeshStandardMaterial({ color: 0x9a5630, roughness: .7 }); patch(brick, U); patch(darkClay, U);
  const add = (g, m, x, y, z, name, into = root) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.name = name; o.receiveShadow = false; into.add(o); return o; };
  add(new T.LatheGeometry([[0, 0], [.105, 0], [.092, .035], [.045, .07], [.038, .19], [.068, .235], [.082, STAND], [0, STAND]].map(([x, y]) => new T.Vector2(x, y)), 12), darkClay, HER.lamp[0], FLOOR, HER.lamp[1], 'lamp-stand');
  const bowl = add(saucer(false), darkClay, HER.lamp[0], FLOOR + STAND, HER.lamp[1], 'her-lamp'); bowl.scale.setScalar(1.55);
  const tear = new T.LatheGeometry([[0, 0], [.013, .010], [.015, .022], [.009, .042], [0, .072]].map(([x, y]) => new T.Vector2(x, y)), 8);
  const flame = add(tear, new T.MeshBasicMaterial({ color: new T.Color(3.2, 1.9, .75) }), HER.lamp[0], FLAME - .025, HER.lamp[1], 'her-flame');
  const glow = halo(.58, .58, [1, .46, .12]); glow.position.set(HER.lamp[0], FLAME + .01, HER.lamp[1]); root.add(glow);
  // 空座上的光
  const seatGlow = halo(3.6, 3.6, [1, .70, .30]); seatGlow.position.set(SEAT.x, FLOOR + 1.45, SEAT.z - .35); root.add(seatGlow);
  // 访客点灯的矮案
  add(new T.BoxGeometry(1.5, .34, .42), brick, BENCH.x, FLOOR + .17, BENCH.z, 'visitor-bench');
  const mine = Array.from({ length: 7 }, (_, i) => ({ x: BENCH.x - .6 + i * .2, z: BENCH.z, lit: false, mesh: null }));
  for (const s of mine) { add(saucer(false), darkClay, s.x, FLOOR + .34, s.z, 'visitor-dish'); }
  let own = null, near = 0;
  function lightOwn(spot) {
    own = spot; spot.lit = true; spot.mesh = new T.Group(); spot.mesh.name = 'own-flame';
    add(tear, flame.material, spot.x, FLOOR + .362, spot.z, 'own-fire', spot.mesh); const h = halo(.42, .42, [1, .46, .12]); h.position.set(spot.x, FLOOR + .40, spot.z); spot.mesh.add(h); root.add(spot.mesh);
  }
  // 目连提着的衣角
  const flapG = new T.PlaneGeometry(.44, .46, 10, 10), flapAt = flapG.attributes.position.array.slice();
  const flapM = new T.MeshStandardMaterial({ color: new T.Color(.23, .086, .04), side: T.DoubleSide, roughness: .9 }); patch(flapM, U);
  const flap = add(flapG, flapM, 0, 0, 0, 'robe-flap', figures); flap.frustumCulled = false; flap.visible = false;
  // 难陀
  const herM = new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: T.DoubleSide, transparent: true }); patch(herM, U);
  let her = null;
  if (typeof document !== 'undefined') fetch(new URL('../models/figure-nanda.bin', import.meta.url), { signal }).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then((buf) => { if (gone) return; const g = readFigure(buf); her = new T.Mesh(g, herM); her.name = 'nanda';
    const spark = new T.MeshBasicMaterial({ color: new T.Color(2.6, 1.9, 1.1), transparent: true }); for (const at of g.userData.glints ?? []) { const o = new T.Mesh(new T.SphereGeometry(.0017, 6, 4), spark); o.position.fromArray(at); her.add(o); } her.position.set(O[0], FLOOR, O[1]); her.rotation.y = HER.yaw; her.raycast = () => {}; figures.add(her); }).catch((e) => { if (!gone) console.warn('[nanda]', e.message); });
  let gone = false;
  // 时间：走近了才开始
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, fixed = q?.has('lampt') ? Number(q.get('lampt')) : null;
  let t = fixed ?? 0, started = fixed !== null, last = null;
  const monks = createBhikkhus({ monks: MONKS, play, lowPower, now: () => t }); figures.add(monks.group);
  scene.add(root, figures);
  const { sun, air } = day, fogDark = new T.Color(0x1b2b52), fogPale = new T.Color(0x5a587a), moon = new T.Color(0x7398ff), rose = new T.Color(0xffc3a0), skyDark = new T.Color(0x4a68c0), skyPale = new T.Color(0xaeb0d4), floorDark = new T.Color(0x1a2240), floorPale = new T.Color(0x54463c);
  scene.fog.near = 30; scene.fog.far = 190;
  const tones = () => {
    const n = night(t), d = n.dawn;
    sun.color.lerpColors(moon, rose, d); sun.intensity = 1.05 + .25 * d; air.color.lerpColors(skyDark, skyPale, d); air.groundColor.lerpColors(floorDark, floorPale, d); air.intensity = 1.6 + .25 * d;
    scene.fog.color.lerpColors(fogDark, fogPale, d); skyU.dawn.value = d;
    const alive = [0, 0, 0]; for (const l of lamps) { const a = 1 - smooth(l.off - .7, l.off + .25, t); if (a > 0) alive[l.off < 33 ? 0 : l.off < 43 ? 1 : 2] += a; }
    const relight = smooth(LOOP - 4, LOOP, t); U.lampLevel.value.fromArray(alive.map((v, i) => Math.max(v / Math.max(1, lit.count[i]), relight)));
    P.uT.value = relight > 0 ? 22 * (1 - relight) : t;
    U.hallK.value = (U.lampLevel.value.x + U.lampLevel.value.y + U.lampLevel.value.z) / 3 * (1 - .3 * d);
    U.herK.value = .55 * n.bright * (.93 + .07 * Math.sin(P.uTime.value * 9)) * (1 + .7 * d); U.seatK.value = .30 * n.seat;
    seatGlow.material.uniforms.k.value = .16 + .30 * n.seat; glow.material.uniforms.k.value = (.55 + .2 * d) * n.bright;
    const press = Math.min(1, Math.abs(n.lean)); flame.scale.set(n.bright * (1 + .25 * press), n.bright * (1.15 + .06 * Math.sin(P.uTime.value * 13) - .5 * press), n.bright * (1 + .25 * press)); flame.rotation.x = -1.05 * n.lean; // 扇过来：歪、矮下去，又直起来
    if (her) { herM.opacity = n.her; her.visible = n.her > .01; }
    flap.visible = n.cloth > .01 && monks.group.visible;
    if (flap.visible) { // 衣角：两手提着上边，下边跟着甩过去。朝东蹲着：身体的 (x, y, z) 在世上是 (z, y, -x)
      const h = fanHands(t), R = h.R ?? [-.2, .66, .34], L = h.L ?? [.12, .72, .32], lag = swing(phase(t - .14, ROBE)), a = flapG.attributes.position;
      for (let i = 0; i < a.count; i++) { const u = flapAt[i * 3] / .44 + .5, v = (.23 - flapAt[i * 3 + 1]) / .46, x = R[0] + (L[0] - R[0]) * u, y = R[1] + (L[1] - R[1]) * u, z = R[2] + (L[2] - R[2]) * u;
        a.setXYZ(i, AT.x + z + v * (.06 + .12 * lag * v) + .014 * Math.sin(u * 19) * v, Math.max(FLOOR + .03, FLOOR + y - .34 * v * n.cloth + .04 * Math.sin(u * 6.3) * v), AT.z - x - .16 * (lag - swing(phase(t, ROBE))) * v * v); }
      a.needsUpdate = true; flapG.computeVertexNormals(); }
  };
  tones();
  const own0 = () => { if (own) { root.remove(own.mesh); own.mesh.children[1].geometry.dispose(); own.mesh.children[1].material.dispose(); own.lit = false; own = null; } };
  // 进夜里：人还在走过来的时候，镜头先停在讲堂阶前看满堂的灯（人在哪里照旧由服务器说了算）；一转镜头、人到了又走开，就交还
  const eyeAt = new T.Vector3(9.3, 3.0, -13.2), lookAt = new T.Vector3(9, .9, -24.5);
  let intro = fixed === null, first = null, arrived = false;
  return {
    ...day, root: day.root, npcs: figures, birds: 0,
    view(position, focus, lift, cam) {
      if (!intro) return null;
      first ??= { ...cam }; const d = Math.hypot(focus.x - DOOR.x, focus.z - DOOR.z); if (d < 1) arrived = true;
      if (Math.abs(cam.yaw - first.yaw) > .02 || Math.abs(cam.dist - first.dist) > .05 || Math.abs(cam.pitch - first.pitch) > .02 || arrived && d > 2.5) { intro = false; return null; }
      position.copy(eyeAt); return lookAt;
    },
    update(tms, focus, camera) {
      const dt = last === null ? 0 : Math.min(.1, Math.max(0, (tms - last) / 1000)); last = tms;
      day.update(tms, focus, camera); day.mat.U.peek.value.w = 0; // 夜里不打网点：灯前人物身后会花成一片
      if (focus && Math.hypot(focus.x - HER.lamp[0], focus.z - HER.lamp[1]) < 17) started = true;
      if (fixed === null && started) { t += dt; if (t >= LOOP) t -= LOOP; }
      P.uTime.value = tms * .001 % 3600;
      if (camera) P.uFocal.value = (ctx.renderer?.domElement?.height ?? 800) / (2 * Math.tan(camera.fov * Math.PI / 360));
      if (focus && !own && t < 90) { const d = Math.hypot(focus.x - BENCH.x, focus.z - BENCH.z); near = d < 1.7 ? near + dt : 0; if (near > 1) lightOwn(mine.reduce((a, b) => (Math.abs(b.x - focus.x) < Math.abs(a.x - focus.x) ? b : a))); }
      if (own && t > 112 && t < LOOP - 4) own0();               // 比别的灯亮得久，天大亮了才灭；经里最后只说那一盏
      monks.update(tms, focus);
      monks.group.traverse((o) => { if (o.isMesh) patch(o.material, U); });
      tones();
    },
    dispose() {
      gone = true; own0(); monks.dispose(); day.dispose();
      for (const g of [root, figures]) { g.removeFromParent(); g.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); o.material?.dispose?.(); }); }
      lit.tex.dispose();
    },
  };
}
