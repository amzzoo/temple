// 静山寺 · 灵鹫山接到步行画面（realm.js）：山本身在 gijjhakuta-scene.js（#730），这里只加站点要的四样：
// 照访客的灯（山的日照烘在顶点颜色里，不吃灯）、镜头不钻进山坡、挡在镜头和访客中间的打成网点、看得到王舍城的远裁面。
import * as T from '../vendor/three.module.min.js';
import * as hill from './gijjhakuta-scene.js';
import { elevation } from '../shared/gijjhakuta.js';
import { PEEK } from './near-far.js';
import { pacer } from './warm.js';

const SIZE = 154; // 山坡的格子铺多宽（gijjhakuta-scene.js 的第一批）
// 山坡的高度：从画好的格子读，不另外抄公式
function slope(mesh, n) {
  const p = mesh.geometry.attributes.position.array, H = new Float32Array((n + 1) * (n + 1)), put = (k) => { H[Math.round((p[k + 2] / SIZE + .5) * n) * (n + 1) + Math.round((p[k] / SIZE + .5) * n)] = p[k + 1]; };
  for (let k = 0; k < n * n * 18; k += 3) put(k);
  return (x, z) => {
    const u = (x / SIZE + .5) * n, v = (z / SIZE + .5) * n; if (u < 0 || v < 0 || u >= n || v >= n) return -99;
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, at = (r, c) => H[r * (n + 1) + c];
    return (at(j, i) * (1 - a) + at(j, i + 1) * a) * (1 - b) + (at(j + 1, i) * (1 - a) + at(j + 1, i + 1) * a) * b;
  };
}

export async function buildScene({ scene, renderer, lowPower, signal }) {
  await new Promise((r) => setTimeout(r)); signal?.throwIfAborted(); // 先让过场画一格
  const place = await pacer(signal).run(hill.building({ scene, lowPower })), { root } = place, peek = { value: new T.Vector4() };
  for (const m of root.children) {
    const mat = m.material, base = mat.onBeforeCompile; if (mat.isShaderMaterial || m.name === 'ridge-and-valley') continue; // 天和山坡不打洞
    mat.onBeforeCompile = (s) => {
      base.call(mat, s); s.uniforms.peek = peek;
      s.vertexShader = 'varying vec3 wpos;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nwpos=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = 'varying vec3 wpos; uniform vec4 peek;\n' + s.fragmentShader.replace('#include <map_fragment>', `if(wpos.y>peek.y-1.){ ${PEEK} }\n#include <map_fragment>`); // 脚下的石阶留着
    };
    mat.customProgramCacheKey = () => 'peak-' + m.name;
  }
  const light = new T.Group(), sun = new T.DirectionalLight(0xffe2b8, 2.6), air = new T.HemisphereLight(0xdfe6ee, 0xb08a5c, 1.7);
  sun.position.set(-79, 56, 25); light.add(sun, sun.target, air); scene.add(light);
  // 斜影只在山顶的平地上有：斜着折的石阶会把它切成一条条，阶上只留脚下那一圈
  const cast = { dir: [-.79, .56, .25], cast: 0, soft: .12 }; scene.userData.ground = { elevation, light: cast };
  const old = renderer && { on: renderer.shadowMap.enabled, tone: renderer.toneMapping };
  if (renderer) { renderer.shadowMap.enabled = false; renderer.toneMapping = T.NoToneMapping; } // 颜色是照没有色调映射定的
  const height = slope(root.getObjectByName('ridge-and-valley'), lowPower ? 78 : 110);
  root.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); root.updateMatrixWorld(true);
  return {
    root, far: 900, floor: (x, z) => Math.max(elevation(x, z), height(x, z)),
    update(tms, focus) { cast.cast = focus && focus.z < -44 && focus.y > 40.5 ? .45 : 0; if (focus) peek.value.set(focus.x, focus.y, focus.z, 1); else peek.value.w = 0; },
    dispose() { light.removeFromParent(); delete scene.userData.ground; place.dispose(); if (renderer) { renderer.shadowMap.enabled = old.on; renderer.toneMapping = old.tone; } },
  };
}
