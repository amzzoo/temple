// 一处的每格时间花在哪里（#783）：真的建出来，照 cost.mjs 最重的 3 个角度，一项项关掉，和没关的轮流量，差多少就是那一项的钱。
//   node scripts/shot.mjs <repo> "x" <out.png> "true" 5 scripts/shots/parts.mjs <地图> [结果.json]
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { HEAVY } from './cost.mjs';
const page = async (map) => {
  const T = await import('/vendor/three.module.min.js'), { buildScene } = await import(`/scene3d/${map}-scene.js`), pre = await import('/scene3d/prepass.js'); document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;overflow:hidden';
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }), gl = r.getContext(), src = gl.shaderSource.bind(gl), px = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); let cut = null, tag = '';
  gl.shaderSource = (s, t) => src(s, cut ? cut(t) : t); r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); const bad = []; r.debug.onShaderError = (g, p, v, f) => bad.push((g.getShaderInfoLog(f) + g.getProgramInfoLog(p)).slice(0, 300));
  const scene = new T.Scene(), b = await buildScene({ scene, renderer: r, lowPower: false, signal: new AbortController().signal }), cam = new T.PerspectiveCamera(55, innerWidth / innerHeight, .1, 900);
  if (b.prepass) pre.prepass(scene.children.slice(), b.prepass); pre.wake(scene); let trial = []; if (!b.prepass) { pre.prepass(scene.children.slice()); scene.traverse((o) => { if (o.userData.depthOnly && /-depth$/.test(o.name) && !o.userData.ready) trial.push(o); }); } // trial：这里没开先画深度，试试开了省不省 if (b.toneMapping !== undefined) r.toneMapping = b.toneMapping; await new Promise((ok) => setTimeout(ok, 6000)); // 细的一件件补完
  const draw = () => r.render(scene, cam), batch = (n) => { const t = performance.now(); for (let i = 0; i < n; i++) draw(); wait(); return (performance.now() - t) / n; }, mid = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  const warm = (ms) => { const t = performance.now(); do { draw(); wait(); } while (performance.now() - t < ms); };
  const pair = (on, off, k = 5, n = 6, w = 150) => { const a = [], c = []; on(); draw(); wait(); off(); warm(w); for (let i = 0; i < k; i++) { off(); draw(); c.push(batch(n)); on(); draw(); a.push(batch(n)); } off(); return [+mid(c).toFixed(2), +(mid(c) - mid(a)).toFixed(2)]; }; // [没关, 关掉省多少]
  const mats = () => { const s = new Set(); scene.traverse((o) => [o.material].flat().forEach((m) => m && s.add(m))); return s; };
  const recut = (f, t) => { cut = f; tag = t; for (const m of mats()) { const old = m.__key ??= m.customProgramCacheKey; m.customProgramCacheKey = function () { return old.call(this) + tag; }; m.needsUpdate = true; } draw(); wait(); };
  const hide = (list) => { const was = list.map((o) => o.layers.mask); return [() => list.forEach((o) => { o.layers.mask = 0; }), () => list.forEach((o, i) => { o.layers.mask = was[i]; })]; };
  const seen = () => { const l = []; scene.traverseVisible((o) => { if ((o.isMesh || o.isPoints || o.isSprite) && (!o.isInstancedMesh || o.count)) l.push(o); }); return l; }, base = (o) => (o.name || o.parent?.name || '?').replace(/-depth$/, '').replace(/-(near|mid|far)$/, '');
  const sum = () => { let n = 0; scene.traverse((o) => { if (o.geometry) n += o.geometry.index?.count ?? o.geometry.attributes.position?.count ?? 0; }); return n; }; // 背后换细完了才量，见 coarse-light.mjs
  for (let n = sum(), t = performance.now(), since = t; performance.now() - since < 1200;) { if (performance.now() - t > 20000) throw new Error('等了 20 秒几何还在变'); await new Promise((ok) => setTimeout(ok, 100)); const k = sum(); if (k !== n) { n = k; since = performance.now(); } }
  window.pt = { bad, async run(v, at) {
    cam.position.set(...v.slice(0, 3)); cam.lookAt(...v.slice(3, 6)); cam.updateMatrixWorld(); b.update(5000, at, cam); draw(); wait(); warm(900); draw(); const out = { calls: r.info.render.calls, tris: r.info.render.triangles }, W = innerWidth, H = innerHeight, all = seen(), twin = all.filter((o) => o.userData.depthOnly), own = all.filter((o) => !o.userData.depthOnly);
    { out.half = pair(() => r.setViewport(0, 0, W / 2, H / 2), () => r.setViewport(0, 0, W, H)); out.none = pair(...hide(all)); out.prepass = twin.length ? pair(() => twin.forEach((o) => { o.userData.ready = false; }), () => twin.forEach((o) => { o.userData.ready = true; })) : null /* 替身和本尊共用 layers，不能用 hide */;
      const plain = new T.MeshBasicMaterial({ color: 0x888888 }); if (trial.length) { const on = (v) => () => trial.forEach((o) => { o.userData.ready = v; }); out.tryDepth = pair(on(true), on(false)); } out.geometry = pair(() => { scene.overrideMaterial = plain; }, () => { scene.overrideMaterial = null; }); out.clear = pair(...hide(own.filter((o) => [o.material].flat()[0].transparent)));
      out.each = {}; const by = {}; for (const o of all) (by[base(o)] ??= []).push(o); for (const [k, l] of Object.entries(by)) out.each[k] = [pair(...hide(l), 3, 3, 50)[1], l.filter((o) => !o.userData.depthOnly).length]; out.each = Object.entries(out.each).sort((x, y) => y[1][0] - x[1][0]); return out; }
return out; },
    async shaders(views, parts) { const go = ([v, at]) => { cam.position.set(...v.slice(0, 3)); cam.lookAt(...v.slice(3, 6)); cam.updateMatrixWorld(); b.update(5000, at, cam); draw(); wait(); }, all = () => views.map((q) => { go(q); warm(220); return mid([batch(6), batch(6), batch(6)]); }), rows = [], full = () => { recut(null, ''); for (const q of views) go(q); return all(); }; let was = full();
      for (const [k, re, to] of parts) { let hit = 0; recut((t) => { if (!/gl_FragColor|pc_fragColor/.test(t)) return t; const u = t.replace(new RegExp(re, 'g'), to); if (u !== t) hit++; return u; }, '~' + k); for (const q of views) go(q); const now = all(), next = full(); rows.push([k, hit, now.map((x, i) => +((was[i] + next[i]) / 2 - x).toFixed(2)), next.map((x, i) => +(x - was[i]).toFixed(2))]); was = next; } return { base: was.map((x) => +x.toFixed(2)), rows }; } };
  return 'ok';
};
const PARTS = [ // 着色器里一段段拿掉：名字、找什么、换成什么
  ['花纹', 'diffuseColor\\.rgb=ornament\\(diffuseColor\\.rgb\\);', ''],
  ['细纹', 'if\\(far<3e-4\\)', 'if(false)'],
  ['质感', 'diffuseColor\\.rgb=finTone\\(diffuseColor\\.rgb,finP\\)\\*finTint;', 'finSort(diffuseColor.rgb);'],
  ['四面光', 'iblIrradiance \\+= getIBLIrradiance[^;]*;', 'iblIrradiance+=vec3(.5);'],
  ['映天', 'radiance \\+= getIBLRadiance[^;]*;', 'radiance+=vec3(.5);'],
  ['挖洞', '(\\{|;|\\n|\\))\\s*discard;', '$1;'],
];
export default async function ({ ev, send, repo, port, args: [map, file] }) {
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }); await send('Page.navigate', { url: `http://127.0.0.1:${port}/none` }); await new Promise((ok) => setTimeout(ok, 800));
  const b = await ev(`(${page})(${JSON.stringify(map)}).catch(e=>String(e.stack))`); if (b !== 'ok') return console.log('建不起来', b);
  const { elevation } = await import(pathToFileURL(path.join(repo, `shared/${map}.js`))).catch(() => ({})), res = [];
  const at = HEAVY[map].map(([x, z, yaw]) => { const y = elevation?.(x, z) ?? 0; return [[x + Math.sin(yaw) * 6.5, y + 2.6, z + Math.cos(yaw) * 6.5, x, y + 1.6, z], { x, y, z }]; });
  for (const [i, [v, o]] of at.entries()) { const q = await ev(`pt.run(${JSON.stringify(v)},${JSON.stringify(o)})`); if (!q) { console.log(i, '没有结果'); continue; } res.push(q); console.log(i, JSON.stringify({ ...q, each: undefined }) + '\n   各件省：' + q.each.slice(0, 16).map(([k, [ms, n]]) => `${k} ${ms}（${n}）`).join('，')); if (file) fs.writeFileSync(file, JSON.stringify(res)); }
  const q = await ev(`pt.shaders(${JSON.stringify(at)},${JSON.stringify(PARTS)}).catch(e=>String(e.stack))`); console.log(q?.rows ? '着色器：全开 ' + q.base.join(' / ') + '\n' + q.rows.map(([k, n, ms, slip]) => `   ${k}（改到 ${n} 个）省 ${ms.join(' / ')}，前后两次全开差 ${slip.join(' / ')}`).join('\n') : q); if (file) fs.writeFileSync(file, JSON.stringify([...res, q]));
  console.log('着色器错', JSON.stringify(await ev('pt.bad')));
}
