// 刚进门少画了面（#783）：先看真的网站那一眼数到多少，再在同一页建两份场景（改以前、现在），同一个镜头比像素、轮流量毫秒、各存一张图。
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh&hour=12&go=sumeru" <out.png> "__js.S.status==='live'&&__js.S.map==='sumeru'" 60 scripts/shots/arrive.mjs
// 改以前＝没有「一百米外」那一档、没有洞的也做替身、山石排在后面。
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const EXTRA = { sumeru: [['阶道上', { x: 0, z: -100, yaw: 0 }], ['四天王天', { x: 20, z: -250, yaw: 1.57 }]], trayastrimsa: [['城里', { x: 47, z: 80, yaw: 4.71 }]] };
const page = async () => {
  const T = await import('/vendor/three.module.min.js'), pre = await import('/scene3d/prepass.js'), { REACH } = await import('/scene3d/sumeru-tiny.js'), far = { ...REACH }; document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;overflow:hidden';
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }), gl = r.getContext(), one = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one), bad = [], cam = new T.PerspectiveCamera(55, innerWidth / innerHeight, .075, 330); r.debug.onShaderError = (g, p, v, f) => bad.push((g.getShaderInfoLog(f) + g.getProgramInfoLog(p)).slice(0, 300));
  r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); let two = []; const old = { sumeru: {}, trayastrimsa: { skip: (o) => /-far$|^stairs-(step|slab|link|root)/.test(o.name) } }, mid = (a) => a.sort((x, y) => x - y)[a.length >> 1];
  window.ab = { bad, async build(map, lowPower) {
    for (const s of two) s.b.dispose(); two = []; const { buildScene } = await import(`/scene3d/${map}-scene.js`);
    for (const was of [true, false]) { for (const k in REACH) REACH[k] = was ? 1e9 : far[k]; const scene = new T.Scene(), b = await buildScene({ scene, renderer: r, lowPower, signal: new AbortController().signal }); if (was) scene.traverse((o) => { if (o.name === 'rock') o.renderOrder = 1; }); pre.prepass(scene.children.slice(), was ? old[map] : b.prepass); pre.wake(scene); two.push({ scene, b }); }
    cam.far = two[1].b.far ?? 330; cam.updateProjectionMatrix(); await new Promise((ok) => setTimeout(ok, 4000)); return 'ok';
  }, async view(eye, look, at) {
    cam.position.set(...eye); cam.lookAt(...look); cam.updateMatrixWorld(); const px = [], out = {}, pic = [], n = innerWidth * innerHeight, focus = new T.Vector3(...at);
    for (const { scene, b } of two) for (let i = 0; i < 40; i++) { b.update(5000 + i * 33, focus, cam); r.render(scene, cam); await new Promise((ok) => setTimeout(ok, 15)); }
    out.count = []; for (const { scene, b } of two) { b.update(7000, focus, cam); r.shadowMap.needsUpdate = true; r.render(scene, cam); r.render(scene, cam); out.count.push([r.info.render.triangles, r.info.render.calls]); const a = new Uint8Array(n * 4); gl.readPixels(0, 0, innerWidth, innerHeight, gl.RGBA, gl.UNSIGNED_BYTE, a); px.push(a); pic.push(r.domElement.toDataURL('image/png').split(',')[1]); }
    let some = 0, much = 0; for (let i = 0; i < n * 4; i += 4) { const d = Math.max(Math.abs(px[0][i] - px[1][i]), Math.abs(px[0][i + 1] - px[1][i + 1]), Math.abs(px[0][i + 2] - px[1][i + 2])); if (d > 8) some++; if (d > 30) much++; } out.diff = [some, much].map((v) => +(v / n * 100).toFixed(3));
    const ms = [[], []]; for (let k = 0; k < 9; k++) for (const i of k % 2 ? [1, 0] : [0, 1]) { const { scene } = two[i]; r.render(scene, cam); wait(); const t = performance.now(); for (let j = 0; j < 8; j++) r.render(scene, cam); wait(); ms[i].push((performance.now() - t) / 8); } out.ms = ms.map((a) => +mid(a).toFixed(2)); return { out, pic };
  } }; return 'ok';
};
export default async function ({ ev, send, shot, repo, port, sleep }) {
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }); await ev('__js.scene.complete.then(()=>1)'); await sleep(2500); console.log('网站上', await ev('JSON.stringify([__js.scene.debug.stats(),__js.S.people.size])')); await shot('real');
  const { doors, aim } = await import(pathToFileURL(path.join(repo, 'scripts/arrive-count.mjs'))), { WORLD, setWorld } = await import(pathToFileURL(path.join(repo, 'shared/rules.js'))), out = process.argv[4].replace(/\.png$/, '');
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/none` }); await sleep(800); const go = await ev(`(${page})().catch(e=>String(e.stack))`); if (go !== 'ok') return console.log('开不了', go);
  for (const [map, low] of [['sumeru', false], ['trayastrimsa', false], ['sumeru', true]]) {
    const b = await ev(`ab.build('${map}',${low}).catch(e=>String(e.stack))`); if (b !== 'ok') { console.log(map, '建不起来', b); continue; }
    setWorld({ map }); const { elevation } = await import(pathToFileURL(path.join(repo, `shared/${map}.js`)));
    for (const [name, d] of [...doors(WORLD).filter((q) => q.from !== 'naga').map((q) => [q.from || '到达', q]), ...(low ? [] : EXTRA[map])]) { const { eye, look, focus } = aim(d, elevation), q = await ev(`ab.view(${JSON.stringify([eye.toArray(), look.toArray(), focus.toArray()]).slice(1, -1)}).catch(e=>({out:String(e.stack),pic:[]}))`);
      console.log(map, low ? '手机' : '一般', name, JSON.stringify(q?.out)); q?.pic.forEach((p, i) => fs.writeFileSync(`${out}-${map}${low ? '-low' : ''}-${name}-${i}.png`, Buffer.from(p, 'base64'))); }
  }
  console.log('着色器错', JSON.stringify(await ev('ab.bad')));
}
