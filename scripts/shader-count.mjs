// 一处要编译多少个不同的着色器、谁在用、相近的只差在哪里（#758）。真的 three 渲染器 + 假的 WebGL，不开浏览器。
//   node scripts/shader-count.mjs [地图,地图…] [low|high] [--diff]   # --diff：每个着色器和最像的一个差在哪几个开关
import { fileURLToPath } from 'node:url'; import { PLACES, stubs } from './build-stall.mjs';
import '../test/_browser-paths.js'; import { setWorld } from '../shared/rules.js';
const T = await import('../public/vendor/three.module.min.js'), { casters } = await import('../public/scene3d/warm.js');

// 假的显卡：常数照名字给一个号，问什么都答「好了」
export function fakeGL() {
  const ids = new Map(), id = (k) => { if (!ids.has(k)) ids.set(k, 1000 + ids.size); return ids.get(k); }, nameOf = (v) => [...ids].find(([, n]) => n === v)?.[0];
  const canvas = { width: 960, height: 600, addEventListener() {}, removeEventListener() {}, style: {} };
  const answer = { getContextAttributes: () => ({ alpha: true, antialias: true, depth: true }), getExtension: () => new Proxy({}, { get: (_, k) => (typeof k === 'string' && /^[A-Z_0-9]+$/.test(k) ? id(k) : () => {}) }), getSupportedExtensions: () => [], isContextLost: () => false, getError: () => 0,
    getParameter: (p) => { const n = nameOf(p); return n === 'VERSION' ? 'WebGL 2.0' : n === 'SHADING_LANGUAGE_VERSION' ? 'WebGL GLSL ES 3.00' : /VIEWPORT|SCISSOR_BOX/.test(n) ? [0, 0, 960, 600] : 16384; },
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }), getProgramParameter: (_, p) => (/ACTIVE/.test(nameOf(p) ?? '') ? 0 : true), getShaderParameter: () => true, getProgramInfoLog: () => '', getShaderInfoLog: () => '', checkFramebufferStatus: () => id('FRAMEBUFFER_COMPLETE') };
  const gl = new Proxy({ canvas }, { get: (o, k) => (k in o ? o[k] : k in answer ? answer[k] : typeof k === 'symbol' ? undefined : /^[A-Z][A-Z_0-9]*$/.test(k) ? id(k) : /^create/.test(k) ? () => ({}) : () => {}) });
  return { gl, canvas };
}
export function fakeRenderer() { globalThis.self ??= globalThis; const { gl, canvas } = fakeGL(); const r = new T.WebGLRenderer({ canvas, context: gl, antialias: true }); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.render = () => {}; r.readRenderTargetPixels = () => {}; return r; }

export async function count(map, low) {
  stubs(); setWorld({ map }); const { buildScene } = await import(`../public/scene3d/${PLACES[map]}.js`), scene = new T.Scene(), life = new AbortController(), renderer = fakeRenderer(), camera = new T.PerspectiveCamera(55, 1.6, .1, 330);
  const b = await buildScene({ scene, renderer, lowPower: low, signal: life.signal }); const before = new Set(renderer.info.programs); const at = new T.Vector3(0, 2, 0); b?.update?.(1000, at); const { WORLD } = await import('../shared/rules.js'); at.set(WORLD.spawn.x, 2, WORLD.spawn.z); b?.update?.(2000, at);
  const users = new Map(), list = []; scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material) list.push(o); });
  for (const o of list) { renderer.compile({ traverse: (f) => f(o), traverseVisible() {} }, camera, scene); for (const m of [o.material].flat()) { const p = renderer.properties.get(m).currentProgram; if (!users.has(p)) users.set(p, []); users.get(p).push(o); } }
  const shade = casters(renderer, scene, list); for (const o of shade) { renderer.compile({ traverse: (f) => f(o), traverseVisible() {} }, camera, scene); const p = renderer.properties.get(o.material).currentProgram; if (!users.has(p)) users.set(p, []); users.get(p).push({ name: '影子', material: o.material }); }
  life.abort(); return { users, meshes: list.length, other: before.size };
}
const parts = (p) => p.cacheKey.split(',');
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), diff = args.includes('--diff'), tier = args.find((a) => a === 'low' || a === 'high'), maps = args.find((a) => a !== tier && a !== '--diff')?.split(',') || Object.keys(PLACES);
  for (const map of maps) for (const low of tier ? [tier === 'low'] : [false, true]) {
    let r; try { r = await count(map, low); } catch (e) { console.log(map, '数不了', e.stack.split('\n').slice(0, 6).join(' ')); continue; }
    console.log(map.padEnd(13), low ? '手机' : '一般', '着色器', r.users.size, '个；画的东西', r.meshes, '件；材质', new Set([...r.users.values()].flat().flatMap((o) => o.material)).size);
    if (!diff) continue; const all = [...r.users]; all.forEach(([p, os], i) => {
      let best = null; all.forEach(([q], j) => { if (i === j || p.cacheKey === q.cacheKey) return; const a = parts(p), b = parts(q); if (a.length !== b.length) return; const d = a.map((v, k) => (v === b[k] ? null : `${k}:${v.slice(0, 40)}|${b[k].slice(0, 40)}`)).filter(Boolean); if (!best || d.length < best.d.length) best = { j, d }; });
      const s = p.fragmentShader; console.log(`  ${i} ${p.name || p.type || os[0].material.type} ${os[0].material.name || ''} ×${os.length} ${[...new Set(os.map((o) => o.name || o.type))].slice(0, 6)} | ${best ? `最像 ${best.j}，差 ${best.d.length}：${best.d.slice(0, 5).join('  ')}` : ''}`);
    });
  }
}
