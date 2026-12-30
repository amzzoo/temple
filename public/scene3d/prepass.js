// 静山寺 · 先画深度，再上色（#762）。做法、量到的数字：docs/sutra/finish.md「先画深度」。
// 着色器里只要有 discard（挡住人的打成网点、远近互换、镂空的叶子），显卡就不能先比深度再上色，被挡住的每一层都要算完整的颜色。
// 这里给每一件多做一个只写深度的替身，先画：洞照样挖，颜色一点都不算；正式画的时候，被挡住的整块跳过，不算颜色。
// 原来的着色器一个字不改；正式画照旧写深度，贴得很近的两层谁在上面也和原来一样。替身和本尊共用几何、摆放、显隐，不用另外管。
import * as T from '../vendor/three.module.min.js';

const ORDER = -4; // 替身排在天、远景（会清深度）后面，近处的东西前面
const HOLES = '#include <alphahash_fragment>'; // three 自带的材质：到这里为止洞都挖完了，后面是颜色
let ids = 1e9;
const nothing = () => {};

// 只写深度的材质：挖洞的那一段照旧，其余的编译时会被丢掉
export function depthOf(m) {
  const data = m.userData; m.userData = {}; const d = m.clone(); m.userData = data; // userData 里可能有大东西，不跟着抄
  if (m.defines) d.defines = { ...m.defines }; // MeshStandardMaterial 的 clone 会把自己加的 defines 丢掉
  Object.assign(d, { name: 'depth', colorWrite: false });
  // 边缘交给反锯齿的，正式画时不再写深度：替身的顶点着色器和本尊完全同一份（连环境、影子都照样开着，颜色那边编译时会丢掉），位置一模一样，不用让。
  // 其余的短一截，位置可能差最后一位：往后让一点点就不会闪；正式画时照旧写深度，贴得近的两层仍旧分得清
  if (!m.alphaToCoverage) Object.assign(d, { envMap: null, polygonOffset: true, polygonOffsetFactor: m.polygonOffset ? m.polygonOffsetFactor : 0, polygonOffsetUnits: (m.polygonOffset ? m.polygonOffsetUnits : 0) + 2 });
  if (m.isShaderMaterial) { d.uniforms = m.uniforms; d.fragmentShader = hollow(m.fragmentShader, m.alphaToCoverage); return d; }
  d.onBeforeCompile = (s, r) => { m.onBeforeCompile(s, r); s.fragmentShader = hollow(s.fragmentShader, m.alphaToCoverage); };
  d.customProgramCacheKey = () => 'depth-' + m.customProgramCacheKey(); return d;
}
const whole = (code) => { for (let i = 0; i < 4 && code.includes('#include <'); i++) code = code.replace(/^[ \t]*#include <(\w+)>/gm, (t, n) => T.ShaderChunk[n] ?? t); return code; };
export function hollow(code, cover = false) { // cover：边缘照覆盖率交给反锯齿的（alphaToCoverage），深度也要照同一个 alpha
  const i = code.indexOf(HOLES); if (!cover && i >= 0 && !code.slice(i).includes('discard')) return code.slice(0, i) + 'gl_FragColor=vec4(0.); }';
  return 'vec4 unseen;\n' + whole(code).replace(/\bgl_FragColor\b/g, 'unseen').replace(/void\s+main\s*\(\s*(void)?\s*\)/, 'void shade()') + `\nvoid main(){ unseen=vec4(1.); shade(); gl_FragColor=vec4(0.,0.,0.,${cover ? 'unseen.a' : '1.'}); }`;
}

const solid = (m) => m && !Array.isArray(m) && !m.transparent && m.depthWrite && m.depthTest && m.colorWrite && !m.stencilWrite && !m.alphaHash && (m.blending === T.NormalBlending || m.blending === T.CustomBlending && m.blendDst === T.ZeroFactor) && m.depthFunc === T.LessEqualDepth;
const fits = (o) => o.isMesh && !o.isSkinnedMesh && o.renderOrder > ORDER && solid(o.material) && o.onBeforeRender === T.Object3D.prototype.onBeforeRender && o.onAfterRender === T.Object3D.prototype.onAfterRender;

// roots 底下合适的都做一个替身。替身先不出来：warm.js 在背后编译好了（wake）才一起用上，在那以前照旧
export function prepass(roots, { skip = () => false } = {}) {
  const depth = new Map(), list = [], twins = []; for (const root of [roots].flat()) root.traverse((o) => { if (!o.userData.depthOnly && fits(o) && !skip(o)) list.push(o); });
  for (const o of list) {
    const m = o.material; if (!depth.has(m)) depth.set(m, depthOf(m)); const own = (value) => ({ value, writable: true, configurable: true });
    const twin = Object.create(o, { // 除了这几样，其余（几何、摆放、几个、图层）都是看本尊的
      id: own(ids++), uuid: own(T.MathUtils.generateUUID()), name: own(o.name + '-depth'), parent: own(o.parent), children: own([]), userData: own({ depthOnly: true, ready: false }),
      material: own(depth.get(m)), renderOrder: own(ORDER), castShadow: own(false), receiveShadow: own(m.alphaToCoverage && o.receiveShadow), onBeforeRender: own(nothing), onAfterRender: own(nothing),
      updateMatrix: own(nothing), updateMatrixWorld: own(nothing), updateWorldMatrix: own(nothing), dispose: own(nothing), raycast: own(nothing),
      visible: { get: () => twin.userData.ready && o.visible && o.material === m },
      boundingSphere: { get: () => o.boundingSphere, set: (v) => { o.boundingSphere = v; } },
    });
    o.parent.children.push(twin); twins.push(twin);
    if (m.alphaToCoverage) { o.onBeforeRender = () => { m.depthWrite = !twin.visible; }; o.onAfterRender = () => { m.depthWrite = true; }; } // 边缘交给反锯齿的：还写深度就省不到（须弥山一格 10 对 5 毫秒）。画完放回来，同一个材质别的东西照旧
  }
  return { count: list.length, dispose() { for (const t of twins) { const c = t.parent?.children, i = c ? c.indexOf(t) : -1; if (i >= 0) c.splice(i, 1); } for (const d of depth.values()) d.dispose(); } };
}
export const wake = (scene) => scene.traverse((o) => { if (o.userData.depthOnly) o.userData.ready = true; });
