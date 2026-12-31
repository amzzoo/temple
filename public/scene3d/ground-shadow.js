// 静山寺 · 踩在地上的影子（#701）。两样东西，都不靠阴影贴图：
// 一、人脚下：贴脚一小块深的、身边一圈淡的，加一条顺着主光的斜影，贴着坡和踏步折下去。所有人合起来只画一次。
//   const shadows = createShadows(); scene.add(shadows.mesh);
//   每格：shadows.begin(tms); 每个人 shadows.add(x, z, yaw, { feet, sit }); shadows.end();
//   场景说明地面的样子（写在 buildScene 里一行；离开时 delete）：scene.userData.ground = { elevation, flights, pads, light };
//     elevation(x, z)：共享地图那一个；下面几个没有就不写。
//     flights：看得见一级一级的阶道 [{ axis: 'x' | 'z', from, to, y0, y1, n, half }]，n 级，每级的面在坡线的中点；half：只有中线两边这么宽是阶道（不写就不管宽窄）；
//     pads：比 elevation 高一点的平地 [{ x0, x1, z0, z1, y }]；
//     light：{ dir: [x, y, z] 朝着光, cast: 斜影多深 0–1, soft: 边多软（米） }；不写就照场景里最亮的一盏平行光。
//   没有说明地面的场景，照人站的高度当成平的；坡上影子会有一边埋进地里，所以坡地、阶道一定要写。
//   天人、天王不用：「諸天之身有形無影」（起世经卷七，docs/sutra/light.md）。访客是人，脚下要有影子。
//   footing(ground, x, z) 是看得见的地面高度（阶道上是那一级的面），人要站在这个高度。
// 二、建筑脚下（地面是平的才用）：contactMap(范围, 东西) 建场景时算一张「离最近的东西多远」的贴图，
//   地面的 fragment shader 加 CONTACT，颜色乘 grounded(贴图, 世界的 xz)。不多画一次。
import * as T from '../vendor/three.module.min.js';
import { atOnce } from './warm.js';
import { WORLD } from '../shared/rules.js';
import { MOUNTAIN_ID, elevation } from '../shared/land.js';

// 山水寺院的地面：两段登山的踏步照 scripts/temple.py，每级的面比坡线中点高半级
export const LANDSCAPE = { elevation, flights: [{ axis: 'x', from: -14, to: -34, y0: .08, y1: 8.08, n: 50 }, { axis: 'x', from: -54, to: -70, y0: 8.0875, y1: 15.0875, n: 40 }] };
const STANCE = [[-.103, .045, 0], [.103, .045, 0]]; // 小和尚站着时两只脚在哪里（自己的左右、前后）、离地多高
const ROWS = 14, FAR = 60; // 一个人的影子最多跨 14 级；60 米外不画

const flightAt = (g, x, z, margin = 0) => g.flights?.find((f) => { const v = f.axis === 'x' ? x : z; return v >= Math.min(f.from, f.to) - margin && v <= Math.max(f.from, f.to) + margin && !(Math.abs(f.axis === 'x' ? z : x) > f.half); });
const padAt = (g, x, z) => g.pads?.find((p) => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1);
// 看得见的地面有多高：阶道上是那一级的面，不是坡线
export function footing(g, x, z) {
  const f = flightAt(g, x, z);
  if (f) { const i = Math.min(f.n - 1, Math.floor((f.axis === 'x' ? x - f.from : z - f.from) / (f.to - f.from) * f.n)); return f.y0 + (f.y1 - f.y0) * (i + .5) / f.n; }
  return padAt(g, x, z)?.y ?? g.elevation(x, z);
}

const VERT = `attribute vec4 at, box, plane, stair, footA, footB, body; varying vec3 vP; varying vec4 vA, vB, vBody; varying float vFade;
void main(){
  vec2 q; float y;
  if(stair.x>0.){ // 阶道：每一级一块平的、一块立的，贴着踏步折下去。plane.x 轴，plane.y 方向，stair = 级深、起点、级数、级高
    bool alongX=plane.x<1.5; float s=plane.y; vec2 span=alongX?box.xz:box.yw, side=alongX?box.yw:box.xz; if(s<0.) span=-span.yx;
    float k=floor((span.x-stair.y)/stair.x)+floor(position.y*.5), v=clamp(stair.y+(k+mod(position.y,2.))*stair.x,span.x,span.y)*s, u=mix(side.x,side.y,position.x);
    q=alongX?vec2(v,u):vec2(u,v); y=plane.z+(k<0.?0.:k>=stair.z?stair.z:k+.5)*stair.w;
  } else { q=mix(box.xy,box.zw,vec2(position.x,min(position.y,1.))); y=dot(q,plane.xy); }
  vP=vec3(q.x,y,q.y); vA=footA; vB=footB; vBody=body; vec3 w=at.xyz+vP; vFade=at.w*(1.-smoothstep(${(FAR * .6).toFixed(1)},${FAR.toFixed(1)},distance(w,cameraPosition)));
  gl_Position=projectionMatrix*viewMatrix*vec4(w+vec3(0.,.008,0.),1.);
}`;
const FRAG = `varying vec3 vP; varying vec4 vA, vB, vBody; varying float vFade; uniform vec4 light; uniform vec3 shade;
// 一只脚：foot = 前后左右的位置、离地多高、地面高度；body = 朝向的正弦余弦、人多大、坐下多少
float sole(vec4 foot){ vec2 d=(vP.xz-foot.xy)/vBody.z; vec2 q=vec2(d.x*vBody.y-d.y*vBody.x,d.x*vBody.x+d.y*vBody.y);
  float e=length(q/vec2(.09,.16)), up=foot.z*9.; return (1.-smoothstep(.45,1.5+up,e))/(1.+up*1.6)*exp(-9.*abs(vP.y-foot.w)); }
void main(){
  float size=vBody.z, only=step(vBody.w,-.5), sit=max(0.,vBody.w), r=length(vP.xz)/size, near=exp(-abs(vP.y)*3.);
  float dark=max(sole(vA),sole(vB))*max(0.,1.-sit), ring=exp(-r*r*mix(5.,3.6,sit))*(1.-smoothstep(.4,.72,r))*near*(1.-only);
  float a=1.-(1.-dark*.62)*(1.-ring*mix(.34,.6,sit));
  float h=0., thrown=0.; float k2=dot(light.xy,light.xy);
  if(only<.5&&light.z>0.&&k2>.0001){ // 地面上这一点，被身上多高的地方挡住
    float k=sqrt(k2); vec2 n=light.xy/k; h=(dot(vP.xz,n)/k+vP.y)/size; float w=abs(dot(vP.xz,vec2(-n.y,n.x)))/size;
    float top=mix(1.76,.98,sit), blur=light.w*(.22+.78*clamp(h/top,0.,1.)), slope=.04+blur*.7, half_=mix(mix(mix(.2,.25,clamp(h,0.,1.)),.40,sit),mix(.11,.165,smoothstep(top-.42,top-.24,h)),smoothstep(top-.42-slope,top-.42+slope,h)); // 肩到脖子慢慢收，不要一刀切断
    thrown=(1.-smoothstep(half_-blur*.7,half_+blur,w))*(1.-smoothstep(top-blur,top+blur*.6,h))*smoothstep(-.12,.1,h)*light.z*(1.-.45*clamp(h/top,0.,1.));
  }
  vec3 c=(1.-a*vFade*(1.-vec3(.2,.13,.1)))*(1.-thrown*vFade*(1.-shade)); gl_FragColor=vec4(c,1.);
}`;

export function createShadows() {
  const g = new T.InstancedBufferGeometry(), p = [], idx = [];
  for (let j = 0; j < ROWS * 2; j++) { p.push(0, j, 0, 1, j, 0); if (j) { const a = j * 2; idx.push(a - 2, a, a - 1, a - 1, a, a + 1); } }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx);
  const light = new T.Vector4(), uniforms = { light: { value: light }, shade: { value: new T.Color().setRGB(.34, .36, .46, T.LinearSRGBColorSpace) } };
  // 乘在画好的地面上：只压暗，不盖住花纹，也不会发灰
  const material = new T.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -6,
    blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.DstColorFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
  const mesh = new T.Mesh(g, material); mesh.name = 'ground-shadow'; mesh.frustumCulled = false; mesh.renderOrder = -1; mesh.visible = false; mesh.raycast = () => {};
  const NAMES = ['at', 'box', 'plane', 'stair', 'footA', 'footB', 'body']; let room = 0, n = 0, data = null;
  function grow(want) {
    const old = data; room = Math.max(8, room * 2, want); data = {}; g.dispose();
    for (const k of NAMES) { const a = new T.InstancedBufferAttribute(new Float32Array(room * 4), 4); a.setUsage(T.DynamicDrawUsage); if (old) a.array.set(old[k].array); data[k] = a; g.setAttribute(k, a); }
  }
  const put = (k, a, b, c, d) => { const o = data[k].array, i = n * 4; o[i] = a; o[i + 1] = b; o[i + 2] = c; o[i + 3] = d; };
  grow(8);
  const beam = new T.Vector3(), aim = new T.Vector3(); let root = null, sun = null, looked = -1e9, ground = null;
  // dir 朝着光；cast 0 就没有斜影
  const shine = (dir, cast, soft) => { if (!dir || dir[1] <= .05) light.set(0, 0, 0, 0); else light.set(-dir[0] / dir[1], -dir[2] / dir[1], cast, soft); };
  function look(t) {
    if (ground?.light) return shine(ground.light.dir, ground.light.cast, ground.light.soft);
    if (t - looked > 1000 || t < looked) { looked = t; sun = null; root?.traverse((o) => { if (o.isDirectionalLight && o.intensity > (sun?.intensity ?? 0)) sun = o; }); }
    if (!sun) return shine(null);
    beam.setFromMatrixPosition(sun.matrixWorld).sub(aim.setFromMatrixPosition(sun.target.matrixWorld)).normalize();
    shine([beam.x, beam.y, beam.z], Math.min(1, sun.intensity / 1.3) * (sun.castShadow ? .5 : .3), sun.castShadow ? .1 : .2); // 有真影子的太阳：斜影深一点、边硬一点
  }
  return {
    mesh,
    begin(tms = null) { // 不给时间（不动的人物）就没有斜影
      n = 0; if (tms === null) { ground = null; return shine(null); }
      root = mesh; while (root.parent) root = root.parent;
      ground = root.userData.ground || (WORLD.map === MOUNTAIN_ID ? LANDSCAPE : null); look(tms);
    },
    // yaw 朝向；feet：两只脚 [左右, 前后, 离地]，以人为准、单位米，不给就当站着；size 1 是 1.76 米高的人；sit 0 站着、1 坐着，拜下去更低可以大于 1；
    // y：站在这么高的一块平的东西上（座、台），不看场景的地面；level：场景没有说地面时用的高度
    // press：只要 feet 那两小块贴地的暗（伏在地上的手、肘、膝），没有身边那一圈，也没有斜影
    add(x, z, yaw, { feet = STANCE, size = 1, sit = 0, fade = 1, y = null, level = 0, press = false } = {}) {
      if (n === room) grow(n + 1);
      if (!ground) y ??= level;
      const base = y ?? footing(ground, x, z), f = y === null && flightAt(ground, x, z, 2.5), pad = y === null && padAt(ground, x, z), R = .72 * size, reach = light.z > 0 ? 2.05 * size * (1 - sit * .4) : 0, side = light.z > 0 ? .46 * size : 0;
      const lx = light.x * reach, lz = light.y * reach;
      put('at', x, base, z, fade); put('box', Math.min(-R, lx - side), Math.min(-R, lz - side), Math.max(R, lx + side), Math.max(R, lz + side));
      if (f && !pad) {
        const dir = Math.sign(f.to - f.from), d = Math.abs(f.to - f.from) / f.n, start = (f.from - (f.axis === 'x' ? x : z)) * dir;
        put('plane', f.axis === 'x' ? 1 : 2, dir, f.y0 - base, 0); put('stair', d, start, f.n, (f.y1 - f.y0) / f.n);
      } else {
        const e = .25, flat = pad || y !== null; // 坡地：照四边的高度倾斜
        put('plane', flat ? 0 : (ground.elevation(x + e, z) - ground.elevation(x - e, z)) / (2 * e), flat ? 0 : (ground.elevation(x, z + e) - ground.elevation(x, z - e)) / (2 * e), 0, 0); put('stair', 0, 0, 0, 0);
      }
      const S = Math.sin(yaw), C = Math.cos(yaw);
      for (let i = 0; i < 2; i++) { const [a, b, up] = feet[i], fx = a * C + b * S, fz = b * C - a * S; put(i ? 'footB' : 'footA', fx, fz, Math.max(0, up), y === null ? footing(ground, x + fx, z + fz) - base : 0); }
      put('body', S, C, size, press ? -1 : sit); n++;
    },
    end() {
      g.instanceCount = n; mesh.visible = n > 0;
      if (n) for (const k of NAMES) { const a = data[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    },
    dispose() { mesh.removeFromParent(); g.dispose(); material.dispose(); },
  };
}

// ---------- 建筑脚下 ----------
// 共享地图里挡路的东西；十个角以上的是圆的
export const solidsOf = (blocks) => Object.values(blocks).map((poly) => {
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  return poly.length >= 10 ? { x, z, r: (x1 - x0) / 2 } : { x, z, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 };
});
const NEAR = -1, WIDE = 3; // 贴图记的距离：里面 1 米到外面 3 米
// area：{ x0, x1, z0, z1 }；solids：方的 { x, z, hx, hz }、圆的 { x, z, r }；w、h 是贴图大小。回传 { map, area: vec4 }
export const contactMap = (area, solids, w, h) => atOnce(contacting(area, solids, w, h));
export function* contacting({ x0, x1, z0, z1 }, solids, w, h = w) { // 大的地图用这个，中间可以让出
  let n = 0;
  const d = new Float32Array(w * h).fill(WIDE), sx = (x1 - x0) / w, sz = (z1 - z0) / h;
  for (const { x, z, r = 0, hx = r, hz = r } of solids) {
    const cut = (v, n) => Math.min(n - 1, Math.max(0, v)), i1 = cut(Math.ceil((x + hx + WIDE - x0) / sx), w), j1 = cut(Math.ceil((z + hz + WIDE - z0) / sz), h);
    for (let j = cut(Math.floor((z - hz - WIDE - z0) / sz), h); j <= j1; j++) { if (++n % 48 === 0) yield; for (let i = cut(Math.floor((x - hx - WIDE - x0) / sx), w); i <= i1; i++) {
      const px = Math.abs(x0 + (i + .5) * sx - x), pz = Math.abs(z0 + (j + .5) * sz - z), qx = px - hx, qz = pz - hz;
      const ox = Math.max(qx, 0), oz = Math.max(qz, 0), v = r ? Math.sqrt(px * px + pz * pz) - r : Math.sqrt(ox * ox + oz * oz) + Math.min(Math.max(qx, qz), 0); if (v < d[i + j * w]) d[i + j * w] = v;
    } }
  }
  yield; const px = Uint8Array.from(d, (v) => Math.round((Math.max(NEAR, v) - NEAR) / (WIDE - NEAR) * 255)), map = new T.DataTexture(px, w, h, T.RedFormat);
  map.magFilter = map.minFilter = T.LinearFilter; map.unpackAlignment = 1; map.needsUpdate = true;
  return { map, area: new T.Vector4(x0, z0, x1 - x0, z1 - z0) };
}
// 贴着墙脚一条细的深，外面一米多慢慢淡掉；暗处偏暖，不发黑。k 是多深
export const CONTACT = `
float apart(sampler2D map, vec4 area, vec2 p){ return texture2D(map,(p-area.xy)/area.zw).r*${(WIDE - NEAR).toFixed(1)}${NEAR.toFixed(1)}; }
vec3 grounded(sampler2D map, vec4 area, vec2 p, float k){ float d=max(apart(map,area,p),0.), a=(.44*exp(-d/.14)+.42*exp(-pow(d/.95,1.3)))*k; return mix(vec3(1.),vec3(.30,.24,.22),a); }
`;
