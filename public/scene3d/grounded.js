// 静山寺 · 落地（#787）：东西看着浮，多半是少了这几样——有方向的光投下来的影子、脚下一圈接触暗、说得出大小的地面、不太近的雾。
// 检查表、每处量到的数、参数怎么挑：docs/sutra/finish.md「落地」。这里是两样现成的：
// 一、sunShade：自己写着色器的场景（不用 three 的灯）也能有太阳的影子。东西不动，全场只画一次深度；着色器里 sunlit(世界坐标, 法线) 取一次，1 是照得到，0 是影子里。
//   const shade = sunShade({ renderer, dir, box: { x0, x1, y0, y1, z0, z1 }, size }); Object.assign(材质的 uniforms, shade.uniforms);
//   await shade.draw([{ geometry, all: Float32Array(16 × n) }…], 让出主线程的 rest)；画好以前 sunReady 是 0，没有影子；淡入由场景把 sunReady 从 0 推到 1。
//   用 three 的灯的场景不用它：开 castShadow，照那一节的参数。
// 二、接触暗：墙脚、柱脚、栏脚一条暗。平地用 ground-shadow.js 的 contacting 和 CONTACT；一层层高上去的（台、廊、圆台）用 distances：每一点自己说离这一层的墙多远。
import * as T from '../vendor/three.module.min.js';
import { contacting } from './ground-shadow.js';

export const SUNLIT = `
precision highp sampler2DShadow;
uniform sampler2DShadow sunDepth; uniform mat4 sunView; uniform float sunReady,sunTexel;
float sunlit(vec3 p,vec3 N){
  if(sunReady<=0.) return 1.;
  vec3 q=(sunView*vec4(p+N*.09,1.)).xyz; if(min(min(q.x,q.y),min(1.-q.x,1.-q.y))<0.||q.z>1.) return 1.;
  vec2 e=vec2(sunTexel); float s;
  #ifdef FIN_LOW
    s=texture(sunDepth,q);
  #else // 两圈：影子的边不会一格格的
    s=.25*(texture(sunDepth,q+vec3(-0.4,-1.1,0.)*e.xyx*vec3(1.,1.,0.))+texture(sunDepth,q+vec3(1.1,-0.4,0.)*e.xyx*vec3(1.,1.,0.))+texture(sunDepth,q+vec3(0.4,1.1,0.)*e.xyx*vec3(1.,1.,0.))+texture(sunDepth,q+vec3(-1.1,0.4,0.)*e.xyx*vec3(1.,1.,0.)));
    s=s*.45+.1375*(texture(sunDepth,q+vec3(-2.2,-0.9,0.)*e.xyx*vec3(1.,1.,0.))+texture(sunDepth,q+vec3(-0.9,2.2,0.)*e.xyx*vec3(1.,1.,0.))+texture(sunDepth,q+vec3(2.2,0.9,0.)*e.xyx*vec3(1.,1.,0.))+texture(sunDepth,q+vec3(0.9,-2.2,0.)*e.xyx*vec3(1.,1.,0.)));
  #endif
  return mix(1.,s,sunReady); }
`;
// 太阳那边的一台正交镜头，刚好框住 box；回传 { camera, w, h }（影子贴图里一格是多少米由 w、h 除以贴图大小）
export function sunCamera(dir, { x0, x1, y0, y1, z0, z1 }) {
  const d = new T.Vector3(...(dir.toArray?.() ?? dir)).normalize(), mid = new T.Vector3(x0 + x1, y0 + y1, z0 + z1).multiplyScalar(.5), c = new T.OrthographicCamera(); c.position.copy(mid).addScaledVector(d, 400); c.up.set(0, 1, 0); if (Math.abs(d.y) > .99) c.up.set(0, 0, -1); c.lookAt(mid); c.updateMatrixWorld();
  const v = new T.Vector3(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < 8; i++) { v.set(i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0).applyMatrix4(c.matrixWorldInverse); [v.x, v.y, v.z].forEach((q, k) => { lo[k] = Math.min(lo[k], q); hi[k] = Math.max(hi[k], q); }); }
  Object.assign(c, { left: lo[0], right: hi[0], bottom: lo[1], top: hi[1], near: -hi[2] - 1, far: -lo[2] + 1 }); c.updateProjectionMatrix(); return { camera: c, w: hi[0] - lo[0], h: hi[1] - lo[1] };
}
export function sunShade({ renderer, dir, box, size = 4096 }) {
  const { camera, w, h } = sunCamera(dir, box), view = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
  // 首屏先画、日影后到。即使 sunReady 为 0，WebGL 也要求 sampler2DShadow 绑定可比较的深度贴图。
  let spare = renderer ? new T.DepthTexture(1, 1, T.UnsignedIntType) : null;
  if (spare) { spare.compareFunction = T.LessEqualCompare; spare.needsUpdate = true; }
  const uniforms = { sunDepth: { value: spare }, sunView: { value: view }, sunReady: { value: 0 }, sunTexel: { value: 1 / size } }; let target = null;
  return {
    uniforms, texel: [w / size, h / size],
    async draw(list, rest = async () => {}) { // 一件件画，中间让出；没有 renderer（测试）就没有影子
      if (!renderer) return; const depth = new T.DepthTexture(size, size, T.UnsignedIntType); Object.assign(depth, { compareFunction: T.LessEqualCompare, magFilter: T.LinearFilter, minFilter: T.LinearFilter });
      target = new T.WebGLRenderTarget(size, size, { depthTexture: depth, format: T.RedFormat, generateMipmaps: false }); const scene = new T.Scene(), mat = new T.ShaderMaterial({ side: T.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4, vertexShader: 'void main(){ gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' });
      let fresh = true; const paint = (o) => { const was = renderer.getRenderTarget(), auto = renderer.autoClear, on = renderer.shadowMap.enabled; renderer.setRenderTarget(target); renderer.autoClear = false; renderer.shadowMap.enabled = false; if (fresh) renderer.clear(); fresh = false; if (o) scene.add(o); renderer.render(scene, camera); if (o) scene.remove(o); renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.shadowMap.enabled = on; };
      try { paint(null); for (const { geometry, all } of list) { await rest(); const n = all.length / 16, o = new T.InstancedMesh(geometry, mat, n); o.instanceMatrix.array.set(all); o.frustumCulled = false; paint(o); o.dispose(); } } finally { mat.dispose(); }
      uniforms.sunDepth.value = depth; spare?.dispose(); spare = null;
    },
    dispose() { spare?.dispose(); spare = null; target?.depthTexture.dispose(); target?.dispose(); target = null; uniforms.sunReady.value = 0; uniforms.sunDepth.value = null; },
  };
}
// near(x, z)：离这一层最近的墙脚几米（墙里面、墙头是负的）；solids：另外的柱、塔、狮，写法和 contacting 一样。回传 { map, area }，着色器用 CONTACT 的 grounded，apart 小于 0 的地方不要压暗
export function* distances(area, near, solids, w, h = w) {
  const out = yield* contacting(area, solids, w, h), { data } = out.map.image, sx = (area.x1 - area.x0) / w, sz = (area.z1 - area.z0) / h;
  for (let j = 0; j < h; j++) { if (j % 24 === 0) yield; for (let i = 0; i < w; i++) { const v = Math.round(Math.min(1, Math.max(0, (near(area.x0 + (i + .5) * sx, area.z0 + (j + .5) * sz) + 1) / 4)) * 255), k = i + j * w; if (v < data[k]) data[k] = v; } }
  out.map.needsUpdate = true; return out;
}
