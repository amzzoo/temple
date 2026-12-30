// 静山寺 · 踩在地上的影子（#701）：脚底一小块深的、身边一圈淡的，加一条顺着主光的斜影。所有人合起来只画一次。
// 场景接法（一行，写在 buildScene 里）：scene.userData.ground = { elevation, flights, pads, light };
//   elevation(x, z) 和共享地图同一个；下面三个没有就不写——
//   flights：看得见一级一级的阶道 [{ axis: 'x' | 'z', from, to, y0, y1, n }]，n 是级数，每级的面在坡线的中点；
//   pads：比 elevation 高一点的平地 [{ x0, x1, z0, z1, y }]；
//   light：{ dir: [x, y, z] 朝着光, cast: 斜影多深（0–1）, soft: 影子边多软（米）}；不写就照场景里最亮的一盏平行光，淡而软。
// 站着不动的人物（figures.js）也用 createShadows：contact(…) 一个一个放。
import * as T from '../vendor/three.module.min.js';

const ROWS = 14, FAR = 60; // 一个人的影子最多跨 14 级；60 米外不画

const flightAt = (g, x, z, margin = 0) => g.flights?.find((f) => { const v = f.axis === 'x' ? x : z; return v >= Math.min(f.from, f.to) - margin && v <= Math.max(f.from, f.to) + margin; });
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
  float e=length(q/vec2(.105,.2)), up=foot.z*9.; return (1.-smoothstep(.45,1.5+up,e))/(1.+up*1.6)*exp(-9.*abs(vP.y-foot.w)); }
void main(){
  float size=vBody.z, sit=vBody.w, r=length(vP.xz)/size, near=exp(-abs(vP.y)*3.);
  float dark=max(sole(vA),sole(vB))*(1.-sit), round=exp(-r*r*mix(5.,3.6,sit))*near;
  float a=1.-(1.-dark*.62)*(1.-round*mix(.34,.6,sit));
  float h=0., cast=0.; float k2=dot(light.xy,light.xy);
  if(light.z>0.&&k2>.0001){ // 地面上这一点，被身上多高的地方挡住
    float k=sqrt(k2); vec2 n=light.xy/k; h=(dot(vP.xz,n)/k+vP.y)/size; float w=abs(dot(vP.xz,vec2(-n.y,n.x)))/size;
    float top=mix(1.76,.98,sit), blur=light.w*(.22+.78*clamp(h/top,0.,1.)), neck=smoothstep(.0,.12,abs(h-top+.42)), half_=mix(mix(.2,.25,clamp(h,0.,1.)),.40,sit); if(h>top-.42) half_=mix(.11,.165,smoothstep(top-.42,top-.24,h));
    cast=(1.-smoothstep(half_-blur*.7,half_+blur,w))*(1.-smoothstep(top-blur,top+blur*.6,h))*smoothstep(-.12,.1,h)*light.z*(1.-.45*clamp(h/top,0.,1.));
  }
  vec3 c=(1.-a*vFade*(1.-vec3(.2,.13,.1)))*(1.-cast*vFade*(1.-shade)); gl_FragColor=vec4(c,1.);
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
  return {
    mesh,
    // dir 朝着光；cast 0 就没有斜影
    light(dir, cast, soft) { if (!dir || dir[1] <= .05) light.set(0, 0, 0, 0); else light.set(-dir[0] / dir[1], -dir[2] / dir[1], cast, soft); },
    begin() { n = 0; },
    // ground 是场景的 userData.ground；feet：[[x, z, 离地, 地面高度], …] 世界坐标；yaw 朝向，size 1 是访客，sit 0–1
    add(ground, x, z, yaw, feet, { size = 1, sit = 0, fade = 1, y = null } = {}) {
      if (n === room) grow(n + 1);
      const base = y ?? footing(ground, x, z), f = y === null && flightAt(ground, x, z, 2.5), pad = y === null && padAt(ground, x, z), R = .62 * size, reach = light.z > 0 ? 2.05 * size * (1 - sit * .4) : 0, side = light.z > 0 ? .3 * size : 0;
      const lx = light.x * reach, lz = light.y * reach;
      put('at', x, base, z, fade); put('box', Math.min(-R, lx - side), Math.min(-R, lz - side), Math.max(R, lx + side), Math.max(R, lz + side));
      if (f && !pad) {
        const dir = Math.sign(f.to - f.from), d = Math.abs(f.to - f.from) / f.n, start = (f.from - (f.axis === 'x' ? x : z)) * dir;
        put('plane', f.axis === 'x' ? 1 : 2, dir, f.y0 - base, 0); put('stair', d, start, f.n, (f.y1 - f.y0) / f.n);
      } else {
        const e = .25, flat = pad || y !== null; // 坡地：照四边的高度倾斜
        put('plane', flat ? 0 : (ground.elevation(x + e, z) - ground.elevation(x - e, z)) / (2 * e), flat ? 0 : (ground.elevation(x, z + e) - ground.elevation(x, z - e)) / (2 * e), 0, 0); put('stair', 0, 0, 0, 0);
      }
      for (const [k, [fx, fz, lift, fy]] of [['footA', feet[0]], ['footB', feet[1]]]) put(k, fx - x, fz - z, Math.max(0, lift), fy - base);
      put('body', Math.sin(yaw), Math.cos(yaw), size, sit); n++;
    },
    end() {
      g.instanceCount = n; mesh.visible = n > 0;
      if (n) for (const k of NAMES) { const a = data[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    },
    dispose() { mesh.removeFromParent(); g.dispose(); material.dispose(); },
  };
}
