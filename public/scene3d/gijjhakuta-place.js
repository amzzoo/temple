// 静山寺 · 灵鹫山接到步行画面（realm.js）：山本身在 gijjhakuta-scene.js（#730），这里只加站点要的几样：
// 贴图、照访客的灯（山的日照在自己的着色器里，不吃灯）、镜头不钻进山坡、挡在镜头和访客中间的打成网点、看得到王舍城的远裁面；两位比丘（经行、顶礼）在 gijjhakuta-monks.js，看不到大家时不画。
import * as T from '../vendor/three.module.min.js';
import * as hill from './gijjhakuta-scene.js';
import { elevation } from '../shared/gijjhakuta.js';
import { SUN, slopeOf } from './gijjhakuta-light.js';
import { picture } from './backdrop.js';
import { squeeze } from './bc3.js';
import { pacer } from './warm.js';
import { createBhikkhus } from './bhikkhu.js';
import { MONKS, THINGS, FLAT, play } from './gijjhakuta-monks.js';

const SIZE = hill.GRID.size; // 山坡的格子铺多宽（gijjhakuta-scene.js 的第一批）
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

const url = (name) => new URL(`../textures/gijjhakuta-${name}.webp`, import.meta.url).href;
// 四张图：远山、城、石、土。石和土存的是高低、深浅，不是颜色
async function pictures(renderer, low, signal) {
  const load = async (name, color) => { const t = await picture(url(name), signal); t.anisotropy = low ? 2 : 4; if (color) { if (name !== 'city') t.wrapS = T.RepeatWrapping; return squeeze(renderer, t, signal); } t.colorSpace = T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const slope = (t) => { const c = document.createElement('canvas'), { width: n } = t.image; c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(t.image, 0, 0); return slopeOf(g.getImageData(0, 0, n, n).data, n); };
  const [land, city, rock, earth] = await Promise.all([load(low ? 'land-low' : 'land', true), load('city', true), load('rock'), load('earth')]);
  return { land, city, rock, earth, rockSlope: slope(rock), earthSlope: slope(earth) };
}

export async function buildScene({ scene, renderer, lowPower, signal }) {
  const maps = renderer ? pictures(renderer, lowPower, signal) : null; maps?.catch(() => {}); // 一边下载一边建
  await new Promise((r) => setTimeout(r)); signal?.throwIfAborted(); // 先让过场画一格
  const place = await pacer(signal).run(hill.building({ scene, lowPower })), { root, share, far } = place, { peek } = share;
  const swap = (u, t) => { u.value.dispose(); u.value = t; };
  if (maps) { const { land, city, ...near } = await maps; swap(far.hills.material.uniforms.map, land); swap(far.city.material.uniforms.map, city); for (const k in near) swap(share[k], near[k]); }
  const light = new T.Group(), sun = new T.DirectionalLight(0xffe2b8, 2.6), air = new T.HemisphereLight(0xdfe6ee, 0xb08a5c, 1.7);
  sun.position.copy(SUN).multiplyScalar(100); light.add(sun, sun.target, air); scene.add(light);
  // 斜影只在山顶的平地上有：斜着折的石阶会把它切成一条条，阶上只留脚下那一圈
  const cast = { dir: SUN.toArray(), cast: 0, soft: .12 }; scene.userData.ground = { elevation, light: cast };
  const old = renderer && { on: renderer.shadowMap.enabled, tone: renderer.toneMapping };
  if (renderer) { renderer.shadowMap.enabled = false; renderer.toneMapping = T.NoToneMapping; } // 颜色是照没有色调映射定的
  const height = slope(root.getObjectByName('ridge-and-valley'), hill.GRID.n(lowPower));
  root.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); root.updateMatrixWorld(true);
  const monks = createBhikkhus({ monks: MONKS, things: THINGS, play, lowPower, flat: FLAT, bounce: [.26, .20, .12], light: (x, z) => (Math.abs(x) < 7 && z > -30 && z < -18 ? .12 : 1) }); root.add(monks.group);
  return {
    root, npcs: monks.group, far: 900, floor: (x, z) => Math.max(elevation(x, z), height(x, z)),
    update(tms, focus) { monks.update(tms, focus); cast.cast = focus && focus.z < -44 && focus.y > 40.5 ? .45 : 0; if (focus) peek.value.set(focus.x, focus.y, focus.z, 1); else peek.value.w = 0; },
    dispose() { monks.dispose(); light.removeFromParent(); delete scene.userData.ground; place.dispose(); if (renderer) { renderer.shadowMap.enabled = old.on; renderer.toneMapping = old.tone; } },
  };
}
