// 刚进门的那一眼画多少面、几次（#783）：真的 three 渲染器 + 假的 WebGL，照网站的顺序建场景、先画深度（prepass.js）、等人物和高精度件到齐，再数那一格。不开浏览器。
//   node scripts/arrive-count.mjs [地图,地图…] [low|high] [--list]   # 每一个进来的地方（到达点、从别处走过来的入口）各一行；--list：每一件各几面
// 和网站的 __js.scene.debug.stats() 差在访客自己（小和尚和影子）：这里不建，另加 SELF。画面上还有别人就更多。
import { pathToFileURL } from 'node:url';
import { PLACES, stubs } from './build-stall.mjs'; import { fakeGL } from './shader-count.mjs'; import { setWorld, WORLD } from '../shared/rules.js';
const T = await import('../public/vendor/three.module.min.js'), { prepass, wake } = await import('../public/scene3d/prepass.js'), { armLength, orbit, arrivalYaw } = await import('../public/scene3d/geom.js'), { eyeLevel, eyeFloor } = await import('../public/scene3d/pilgrims.js'), { createExitGlow } = await import('../public/scene3d/exit-glow.js');
export const SELF = { triangles: 5098, calls: 4 }; // 访客自己：线上忉利天 364,276 面、74 次，这里数 359,178、70（2026-12-31，main cc2c1f89）
const canvas2d = () => { const c = { width: 1, height: 1, style: {} }, g = new Proxy({ canvas: c, createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), measureText: () => ({ width: 1 }) }, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: () => true }); c.getContext = () => g; return c; }; // 有的场景在画布上算贴图（灵鹫山的石、土）
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), DIST = 6.6, PITCH = .155; // realm.js 的 CAM

// 从哪里进来：地图的到达点，加上从别处走过来的入口（shared 里的 arrive）；同一个地方只算一次
export const doors = (w) => [['', w.spawn], ...Object.entries(w.arrive || {})].filter(([, p], i, all) => all.findIndex(([, q]) => q.x === p.x && q.z === p.z) === i).map(([from, p]) => ({ from, x: p.x, z: p.z, yaw: arrivalYaw(p, w) }));

// 站在那里、照平常的视角，镜头在哪里、看哪里：照 realm.js 的 placeCamera
export function aim({ x, z, yaw }, elevation, b = {}) {
  const focus = new T.Vector3(x, eyeLevel(DIST) + elevation(x, z), z), pitch = b.pitch ?? PITCH, c = orbit(focus, yaw, pitch, b.solids ? Math.min(DIST, Math.max(1.2, armLength(focus, yaw, pitch, DIST, b.solids, .15))) : DIST);
  const eye = new T.Vector3(c.x, Math.max(c.y, (b.floor || elevation)(c.x, c.z) + eyeFloor(DIST)), c.z), look = b.view?.(eye, focus, eyeLevel(DIST), { yaw, pitch, dist: DIST }, 0) || focus; return { focus, eye, look };
}

// 回传每一个入口：{ from, triangles, calls, heroes, list: [{ name, depth, faces, count, material, object }] }。spots：不看入口，看这几处 [{ x, z, yaw }]；then：每一处数完、场景还在的时候叫一次
export async function arrive(map, low = false, { aspect = low ? 390 / 844 : 1280 / 720, most = 15000, spots = null, then = () => {} } = {}) {
  stubs(); globalThis.self ??= globalThis; const page = globalThis.document; if (map === 'gijjhakuta') globalThis.document ??= { createElement: canvas2d };
  const life = new AbortController(); let b = null, exits = null;
  try {
    setWorld({ map }); const { elevation = () => 0 } = await import(`../shared/${map}.js`), { buildScene } = await import(`../public/scene3d/${PLACES[map]}.js`);
    const { gl, canvas } = fakeGL(), renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true }), scene = new T.Scene(), camera = new T.PerspectiveCamera(55, aspect, .075, 330), { render } = renderer.info, real = renderer.renderBufferDirect, out = [];
    b = await buildScene({ scene, renderer, lowPower: low, signal: life.signal, first() {}, more() {} }); if (b.far) camera.far = b.far; camera.updateProjectionMatrix();
    if (b.prepass) { prepass(scene.children.slice(), b.prepass); wake(scene); }
    exits = createExitGlow(scene, { S: { me: 0, people: new Map(), map }, lowPower: low, hour: null, heightAt: elevation, still: null, doc: {} }); let tms = 1000;
    for (const { from = '', x, z, yaw } of spots ?? doors(WORLD)) {
      const { focus, eye, look } = aim({ x, z, yaw }, elevation, b); camera.position.copy(eye); camera.lookAt(look); camera.updateMatrixWorld(true);
      const busy = () => b.heroes?.state().some((p) => p.state === 'loading' || p.w.some((w) => w > 0 && w < 1)); let same = 0, was = '';
      for (const t = performance.now(); performance.now() - t < most && same < 25;) { b.update?.(tms += 33, focus, camera); exits.update(tms, camera, 720); renderer.render(scene, camera); await wait(2); const now = render.calls + ' ' + render.triangles; same = now === was && !busy() ? same + 1 : 0; was = now; } // 人物、高精度件一件件到，等不再变
      const list = []; renderer.renderBufferDirect = function (cam, s, g, m, o, group) { const n = render.triangles, k = render.calls; real.call(this, cam, s, g, m, o, group); if (cam === camera && render.calls > k) list.push({ name: o.name || o.parent?.name || o.type, depth: !!o.userData.depthOnly, faces: render.triangles - n, count: o.count, material: m.name || m.type, object: o }); };
      renderer.render(scene, camera); renderer.renderBufferDirect = real; const one = { from, calls: render.calls, triangles: Math.round(render.triangles), heroes: b.heroes?.state().filter((p) => p.on).map((p) => `${p.key} ${p.tier}`) ?? [], list }; out.push(one); then(one, { camera, focus });
    }
    return out;
  } finally { exits?.dispose(); life.abort(); try { b?.dispose?.(); } catch { /* 量完就算 */ } if (!page) delete globalThis.document; }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2), list = args.includes('--list'), tier = args.find((a) => a === 'low' || a === 'high'), maps = args.find((a) => a !== tier && a !== '--list')?.split(',') || Object.keys(PLACES);
  for (const map of maps) for (const low of tier ? [tier === 'low'] : [false, true]) {
    let all; try { all = await arrive(map, low); } catch (e) { console.log(map, low ? '手机' : '一般', '数不了', e.stack.split('\n').slice(0, 6).join(' ')); continue; }
    for (const r of all) { console.log(map.padEnd(13), low ? '手机' : '一般', String(r.triangles).padStart(7), '面', String(r.calls).padStart(3), '次绘制；先画深度的', r.list.filter((o) => o.depth).length, '次', r.list.reduce((n, o) => n + (o.depth ? o.faces : 0), 0), '面；', r.from && `从 ${r.from} 来`, r.heroes.join('、'));
    if (list) for (const o of r.list.sort((a, b) => b.faces - a.faces)) console.log('  ', String(o.faces).padStart(7), o.depth ? '深度' : '    ', o.name, o.count ? `×${o.count}` : '', o.material); }
  }
  process.exit(0);
}
