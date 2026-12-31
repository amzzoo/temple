// 静山寺 · 可以去下一处的地方（#734）：地上一片柔和的光、十来粒慢慢升起的光点；走近了，屏幕上浮出要去的地名。
// 照地图的 objects 自动画：有 `to` 的都是出口（`edge` 的带子用 hw、hd，有石碑的用 reach）。新地图不用另外写，realm.js、mountain.js、index.js 都接好了。
// 全部出口合起来两次绘制（地面一次、光点一次），动画都在着色器里。只是画面，换图照旧由 edge.js、app.js 送 go。
// 诚实：地名只说要去哪里，不说那里有没有人。场景里不放牌子、箭头、文字（SUTRA-WORLD 规则 7），字在界面上。
import * as THREE from '../vendor/three.module.min.js';
import { WORLD } from '../shared/rules.js';
import { airborne, posAt, walkable } from '../shared/room.js';

export const NEAR = 8, LEAVE = 10;   // 走近几米浮出地名；离开几米才收起（留两米，站在边上不会一闪一闪）
export const MOTES = 14, MIST = 5;   // 每个出口的光点、贴地的光雾；低画质减半
const PAD = 3.4, CELL = .6, LIFT = .09; // 光从带子往外化开几米；地面格子；离地多高
// 三种颜色（显示出来的颜色，不经过各场景的色调映射，所以哪里都一样、不会过曝）。没写的地图是人间
// 光的中心都带白，这里是外圈的颜色：天上地面很亮，外圈要够金才看得见
const TONE = { heaven: [1, .82, .38], human: [1, .72, .32], water: [.45, .93, .92] };
const KIND = { sumeru: 'heaven', trayastrimsa: 'heaven', yama: 'heaven', tushita: 'heaven', nirmanarati: 'heaven', paranirmita: 'heaven', sukhavati: 'heaven', vaidurya: 'heaven', naga: 'water' };
export const toneOf = (map) => KIND[map] || 'human';

// 一张地图的所有出口：中心、半宽 hw、半深 hd、往外的方向 out（有石碑的没有方向，是 0）
export function exitsOf(world) {
  return Object.entries(world.objects || {}).filter(([, o]) => o.to).map(([key, o]) => {
    if (!o.edge) return { key, to: o.to, x: o.x, z: o.z, hw: 0, hd: 0, pad: (o.reach || 2.4) + 1, out: [0, 0] };
    const side = o.hd > o.hw; // 开在东西两边的
    return { key, to: o.to, x: o.x, z: o.z, hw: o.hw, hd: o.hd, pad: PAD, out: side ? [Math.sign(o.x - world.spawn.x), 0] : [0, Math.sign(o.z - world.spawn.z)] };
  });
}
export const exitDistance = (e, x, z) => Math.hypot(Math.max(0, Math.abs(x - e.x) - e.hw), Math.max(0, Math.abs(z - e.z) - e.hd));

// 现在要不要说地名。刚到时就在旁边的出口（多半是刚走出来的那一个）要先离开过才说；飞着经过不说
export function createNotice(exits) {
  let quiet = null, shown = null;
  return (x, z, flying) => {
    const d = new Map(exits.map((e) => [e, exitDistance(e, x, z)]));
    quiet ??= new Set(exits.filter((e) => d.get(e) < LEAVE));
    for (const e of quiet) if (d.get(e) >= LEAVE) quiet.delete(e);
    const near = flying ? [] : exits.filter((e) => !quiet.has(e) && d.get(e) < (e === shown ? LEAVE : NEAR));
    return shown = near.sort((a, b) => d.get(a) - d.get(b))[0] || null;
  };
}

const CSS = `.exitName{position:fixed;left:0;right:0;margin:0 auto;width:min(420px,100vw - 32px);top:max(15vh,calc(112px + var(--safe-t)));text-align:center;pointer-events:none;z-index:2;opacity:0;transition:opacity .9s;padding:12px 0;color:#fff6e0;font-weight:500;font-size:clamp(21px,3.4vw,28px);letter-spacing:.18em;text-indent:.18em;line-height:1.5;text-shadow:0 0 2px rgba(12,16,20,.9),0 0 6px rgba(12,16,20,.8),0 1px 14px rgba(12,16,20,.8);background:radial-gradient(closest-side,rgba(12,16,20,.46),rgba(12,16,20,.26) 55%,transparent)}
.exitName.on{opacity:1}
html.ls .exitName{letter-spacing:.03em;text-indent:0}
.vision .exitName{display:none}
@media (prefers-reduced-motion:reduce){.exitName{transition:none}}`; // 和 place-title.js 同一个样子，小一号
function createLabel(doc = document) {
  let box = null, now = '';
  return {
    say(text) {
      if (text === now) return;
      now = text;
      if (!box) {
        if (!doc.getElementById('exitNameCss')) { const css = doc.createElement('style'); css.id = 'exitNameCss'; css.textContent = CSS; doc.head.append(css); }
        box = doc.createElement('div'); box.className = 'exitName'; box.setAttribute('role', 'status'); doc.body.append(box);
        box.offsetWidth; // 先画一次透明的，才会淡入
      }
      if (text) box.textContent = text; // 收起时字留着，慢慢淡掉
      box.classList[text ? 'add' : 'remove']('on');
    },
    dispose() { box?.remove(); box = null; now = ''; },
  };
}

const HEAD = (n) => `uniform float uTime; uniform float uNear[${n}]; uniform float uBreath;
float lit(float i){ return (1.+.45*uNear[int(i+.5)])*(1.+uBreath*.1*sin(uTime*1.05+i*2.1)); }
float far(float d){ return 1.-smoothstep(70.,150.,d); }
`;
const OUT = 'uniform vec3 uColor; uniform float uPower;\n';
// 先乘好透明度再盖上去：亮的地方不会一直加到全白，暗的地方照样看得到
const blend = { transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

const frac = (v) => v - Math.floor(v);

export function createExitGlow(parent, { S, heightAt, lowPower = false, exitName, hour, world = WORLD, map = S.map, doc,
  still = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)') }) {
  const exits = exitsOf(world), n = exits.length, notice = createNotice(exits), label = createLabel(doc);
  const root = new THREE.Group(); root.name = 'exit-glow'; parent.add(root);
  if (!n) return { exits, root, fit() {}, update() {}, hide() {}, dispose() { root.removeFromParent(); } };
  const uniforms = { uTime: { value: 0 }, uBreath: { value: 1 }, uNear: { value: exits.map(() => 0) }, uColor: { value: new THREE.Vector3(...TONE[toneOf(map)]) }, uPower: { value: 1 }, uFocal: { value: 600 } };

  // ---------- 地面的光：每个出口一片贴着地面的格子，合成一次绘制 ----------
  const open = { ...world, blocks: {} }, pos = [], rel = [], span = [], idx = []; // open：只看可走的外框，石碑不挖洞
  exits.forEach((e, i) => {
    const w = e.hw + e.pad, d = e.hd + e.pad, a = Math.ceil(2 * w / CELL), b = Math.ceil(2 * d / CELL), base = pos.length / 3;
    for (let r = 0; r <= b; r++) for (let c = 0; c <= a; c++) {
      const dx = -w + 2 * w * c / a, dz = -d + 2 * d * r / b, x = e.x + dx, z = e.z + dz;
      const inside = [[1, 0], [-1, 0], [0, 1], [0, -1], [.6, .6], [-.6, .6], [.6, -.6], [-.6, -.6]].filter(([p, q]) => walkable(x + p, z + q, open)).length / 8; // 能走的地方以外淡掉，不浮在台子外面
      pos.push(x, 0, z); rel.push(dx, dz, i, inside); span.push(e.hw * .55, e.hd * .55, e.hw * .45 + e.pad, e.hd * .45 + e.pad);
      if (r < b && c < a) { const q = base + r * (a + 1) + c; idx.push(q, q + a + 1, q + 1, q + 1, q + a + 1, q + a + 2); }
    }
  });
  const pool = new THREE.BufferGeometry();
  pool.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  pool.setAttribute('rel', new THREE.Float32BufferAttribute(rel, 4));
  pool.setAttribute('span', new THREE.Float32BufferAttribute(span, 4));
  pool.setIndex(idx);
  const ground = new THREE.Mesh(pool, new THREE.ShaderMaterial({
    ...blend, uniforms, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    vertexShader: HEAD(n) + `attribute vec4 rel, span; varying vec4 vSpan; varying vec3 vRel;
void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vRel=vec3(rel.xy,rel.w*lit(rel.z)*far(-mv.z)); vSpan=span; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: OUT + `varying vec4 vSpan; varying vec3 vRel;
void main(){
  float d=length(max(abs(vRel.xy)-vSpan.xy,0.)/vSpan.zw), a=max(0.,1.-d); a=a*a*(3.-2.*a);
  a*=.9+.1*sin(vRel.x*1.7+sin(vRel.y*1.3)*1.5);
  float c=min(.88,a*vRel.z*.85*uPower);
  gl_FragColor=vec4(mix(uColor,vec3(1.),a*a*.55)*c,c*.92);
}`,
  }));

  // ---------- 光点和贴地的光雾：一个四边形重复，合成一次绘制 ----------
  const half = lowPower ? .5 : 1, seat = [], way = [];
  exits.forEach((e, i) => {
    const wide = Math.max(e.hw, e.hd), reach = (h) => (h ? h * .8 : 1.3);
    const put = (k, count, mist) => {
      const u = frac(k * .618034 + i * .31), v = frac(k * .754878 + .2), along = mist ? (k + .5) / count : u;
      const dx = (e.hd > e.hw ? v : along) * 2 - 1, dz = (e.hd > e.hw ? along : v) * 2 - 1;
      seat.push(e.x + dx * reach(e.hw), 0, e.z + dz * reach(e.hd), frac(k * .569841 + i * .17));
      const out = e.out[0] || e.out[1] ? e.out : [dx * .5, dz * .5];
      way.push(out[0], out[1], i, mist ? -(2 + wide * .18) : .14 + .08 * v);
    };
    for (let k = 0; k < Math.round((MOTES + Math.min(4, wide / 4)) * half); k++) put(k, 0, false);
    for (let k = 0, m = Math.ceil(MIST * half); k < m; k++) put(k, m, true);
  });
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  quad.setAttribute('seat', new THREE.InstancedBufferAttribute(new Float32Array(seat), 4)); // x、地面高度、z、种子
  quad.setAttribute('way', new THREE.InstancedBufferAttribute(new Float32Array(way), 4));   // 往外的方向、第几个出口、大小（负的是光雾）
  quad.instanceCount = seat.length / 4;
  const motes = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    ...blend, uniforms,
    vertexShader: HEAD(n) + `uniform float uFocal; attribute vec4 seat, way; varying vec2 vQ; varying float vA, vMist;
void main(){
  vQ=position.xy; vMist=step(way.w,0.); vec3 p=seat.xyz; vec4 mv; float s=abs(way.w), seed=seat.w;
  if(vMist>.5){ // 贴着地的一层，朝着镜头立起来，上下都化开
    p.y+=.65; mv=modelViewMatrix*vec4(p,1.); mv.xyz+=vec3(vQ.x*s,0.,0.)+(viewMatrix*vec4(0.,vQ.y*.65,0.,0.)).xyz; vA=smoothstep(1.,4.,-mv.z)*.7;
  } else { // 慢慢升起，往外飘，到顶淡掉
    float t=fract(uTime*(.085+.04*fract(seed*7.13))+seed*3.7);
    p.y+=.1+t*2.5; p.xz+=way.xy*t*t*1.8+.16*vec2(sin(t*7.+seed*40.),cos(t*6.+seed*23.));
    mv=modelViewMatrix*vec4(p,1.); float d=max(.1,-mv.z); s=max(s,3.2*d/uFocal);
    mv.xy+=vQ*s; vA=smoothstep(0.,.16,t)*(1.-smoothstep(.6,1.,t))*smoothstep(.5,1.6,d);
  }
  vA*=lit(way.z)*far(-mv.z); gl_Position=projectionMatrix*mv;
}`,
    fragmentShader: OUT + `varying vec2 vQ; varying float vA, vMist;
void main(){
  float y=vQ.y*.5+.5, x=max(0.,1.-vQ.x*vQ.x), r=max(0.,1.-length(vQ));
  float a=vMist>.5 ? x*x*smoothstep(0.,.3,y)*(1.-y)*(1.-y) : r*r*(.7+1.6*r);
  a=min(1.,a*vA*(vMist>.5?uPower:1.));
  gl_FragColor=vec4(mix(uColor,vec3(1.),vMist>.5?0.:smoothstep(.35,.8,r))*a,a*.92);
}`,
  }));
  motes.renderOrder = 4; ground.renderOrder = 3;
  root.add(ground, motes);

  // 照地面的高度贴好；地势改了（index.js 的画面设定）再叫一次
  function fit() {
    const p = pool.attributes.position, s = quad.attributes.seat;
    for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)) + LIFT);
    for (let i = 0; i < s.count; i++) s.setY(i, heightAt(s.getX(i), s.getZ(i)));
    p.needsUpdate = s.needsUpdate = true;
    pool.computeBoundingSphere(); quad.boundingSphere = pool.boundingSphere.clone(); quad.boundingSphere.radius += 5;
  }
  fit();

  let last = 0;
  return {
    exits, root, fit,
    update(tms, camera, screenH) {
      const me = S.status === 'live' || S.status === 'demo' ? S.people.get(S.me) : null, now = Date.now(), at = me && posAt(me, now);
      const e = at ? notice(at.x, at.z, airborne(me, now)) : null, dt = Math.min(.2, Math.max(0, tms - last) / 1000); last = tms;
      label.say((e && exitName?.(e.to)) || '');
      exits.forEach((x, i) => { uniforms.uNear.value[i] += ((x === e ? 1 : 0) - uniforms.uNear.value[i]) * (1 - Math.exp(-dt * 3)); });
      uniforms.uBreath.value = still?.matches ? 0 : 1; // 减少动态：光点停在半空，不呼吸
      uniforms.uTime.value = still?.matches ? 0 : tms / 1000;
      const h = hour?.(), night = h == null ? 0 : Math.min(1, Math.max(0, 1 - 2.2 * Math.sin((h - 5.5) / 13 * Math.PI))); // 夜里收一点，不刺眼
      uniforms.uPower.value = 1 - .5 * night;
      uniforms.uFocal.value = screenH / (2 * Math.tan(camera.fov * Math.PI / 360));
    },
    hide() { label.say(''); },
    dispose() { label.dispose(); root.removeFromParent(); for (const m of [ground, motes]) { m.geometry.dispose(); m.material.dispose(); } },
  };
}
