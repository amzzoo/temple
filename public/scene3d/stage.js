// 静山寺 · 还没有哪一处的画面时用的（#745、#758）：有没有 WebGL、空的画面。那烂陀寺的程序（index.js）几十个档，直达别处的人不用先下载，所以分开。
import * as THREE from '../vendor/three.module.min.js';

// 浏览器能不能用 WebGL 2（three.js 0.185 只用 WebGL 2；不能就请访客换浏览器）
export function webglOK() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

// 不支持 WebGL 时用：同样的接口，什么都不画（app.js 会请访客换浏览器，不进寺）
export function createInert() {
  return { FX: { entered: false, veil: 0, meLabelUntil: 0 }, hit: () => null, palette: () => null, seat: () => ({ x: -999, y: -999, r: 16 }), monks: () => [], monkBow() {}, invalidate() {}, ring() {}, flare() {}, arc() {}, width: 0, camYaw: () => 0 };
}

export const newRenderer = (cv, lowPower) => new THREE.WebGLRenderer({ canvas: cv, antialias: !lowPower, powerPreference: 'low-power' });

// 还没有地方的空画面：只有 renderer。网址 ?go= 直接去别处时先用它，不建那烂陀寺（#745），app.js 接着在同一个 renderer 上建那一处
export function createStage(cv, lowPower) {
  const renderer = newRenderer(cv, lowPower);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  return { ...createInert(), renderer, dispose() {} };
}
