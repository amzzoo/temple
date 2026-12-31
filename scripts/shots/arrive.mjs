// 少画了面，每格真的比较快吗（#783）：在同一页建「改以前」和「现在」，同一个镜头轮流量毫秒、比像素、各存一张图。以毫秒为准，面数只是参考。
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh&hour=12&go=sumeru" <out.png> "__js.S.status==='live'&&__js.S.map==='sumeru'" 60 scripts/shots/arrive.mjs
// 须弥山四种：0 改以前；1 远的省一档、看不见的不送；2 再加：海、远山、远的山顶城不做深度替身；3 再加：山石、地面也不做。
// 忉利天三种：0 改以前；1 水、网、远峰不做深度替身；2 再加：花、花台、伞、幡、台脚也不做。
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const EXTRA = { sumeru: [['阶道上', { x: 0, z: -100, yaw: 0 }], ['四天王天', { x: 20, z: -250, yaw: 1.57 }]], trayastrimsa: [['城里', { x: 47, z: 80, yaw: 4.71 }]] };
const page = async () => {
  const T = await import('/vendor/three.module.min.js'), pre = await import('/scene3d/prepass.js'), { REACH } = await import('/scene3d/sumeru-tiny.js'), { DECKS } = await import('/scene3d/sumeru-forms.js'), far = { ...REACH }, decks = [...DECKS]; document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;overflow:hidden';
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }), gl = r.getContext(), one = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one), bad = [], cam = new T.PerspectiveCamera(55, innerWidth / innerHeight, .075, 330); r.debug.onShaderError = (g, p, v, f) => bad.push((g.getShaderInfoLog(f) + g.getProgramInfoLog(p)).slice(0, 300));
  r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); let made = [], kinds = []; const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1], FAR = /-far$|^stairs-(step|slab|link|root)/;
  const make = async (map, lowPower, was) => {
    for (const k in REACH) REACH[k] = was ? 1e9 : far[k]; const { buildScene } = await import(`/scene3d/${map}-scene.js`), scene = new T.Scene(), b = await buildScene({ scene, renderer: r, lowPower, signal: new AbortController().signal }), twins = [];
    if (was) scene.traverse((o) => { if (/^summit-city/.test(o.name)) o.geometry.boundingBox = new T.Box3(new T.Vector3(-1e4, -1e4, -1e4), new T.Vector3(1e4, 1e4, 1e4)); });
    pre.prepass(scene.children.slice(), map === 'sumeru' ? {} : { skip: (o) => FAR.test(o.name) }); pre.wake(scene); scene.traverse((o) => { if (o.userData.depthOnly) twins.push(o); }); const s = { scene, b, twins }; made.push(s);
    return (re) => ({ s, on() { DECKS.length = 0; if (!was) DECKS.push(...decks); for (const t of twins) t.userData.ready = !re?.test(t.name); } });
  };
  window.ab = { bad, async build(map, lowPower) {
    for (const s of made) s.b.dispose(); made = [];
    if (map === 'sumeru') { const old = await make(map, lowPower, true), now = await make(map, lowPower, false); kinds = [old(), now(), now(/^(sea|rings|summit-city-far)-depth$/), now(/^(sea|rings|summit-city-far|rock|ground)-depth$/)]; }
    else { const now = await make(map, lowPower, false); kinds = [now(), now(/^(water|nets|far-peak)-depth$/), now(/^(flowers|planter|planter-rail|nets|water|far-peak|parasols|banner|skirt)-depth$/)]; }
    cam.far = made[0].b.far ?? 330; cam.updateProjectionMatrix(); await new Promise((ok) => setTimeout(ok, 3500)); return 'ok';
  }, async view(eye, look, at, shown) {
    cam.position.set(...eye); cam.lookAt(...look); cam.updateMatrixWorld(); const px = [], out = {}, pic = [], n = innerWidth * innerHeight, focus = new T.Vector3(...at), draw = (k) => r.render(k.s.scene, cam);
    for (const s of made) { kinds.find((k) => k.s === s).on(); for (let i = 0; i < 60; i++) { s.b.update(5000 + i * 33, focus, cam); r.shadowMap.needsUpdate = i > 57; r.render(s.scene, cam); await new Promise((ok) => setTimeout(ok, 12)); } } // 高精度件换完、影子画好
    out.count = []; for (const [i, k] of kinds.entries()) { k.on(); draw(k); draw(k); out.count.push([r.info.render.triangles, r.info.render.calls]); const a = new Uint8Array(n * 4); gl.readPixels(0, 0, innerWidth, innerHeight, gl.RGBA, gl.UNSIGNED_BYTE, a); px.push(a); if (!i || i === shown) pic.push(r.domElement.toDataURL('image/png').split(',')[1]); }
    out.diff = px.slice(1).map((q) => { let some = 0, much = 0; for (let i = 0; i < n * 4; i += 4) { const d = Math.max(Math.abs(px[0][i] - q[i]), Math.abs(px[0][i + 1] - q[i + 1]), Math.abs(px[0][i + 2] - q[i + 2])); if (d > 8) some++; if (d > 30) much++; } return [some, much].map((v) => +(v / n * 100).toFixed(3)); });
    const K = kinds.length, ms = kinds.map(() => []); for (let q = 0; q < 12; q++) for (let j = 0; j < K; j++) { const i = q % 2 ? (K - 1 - j + q) % K : (j + q) % K, k = kinds[i]; k.on(); draw(k); wait(); const t = performance.now(); for (let m = 0; m < 6; m++) draw(k); wait(); ms[i].push((performance.now() - t) / 6); }
    out.ms = ms.map((a) => +mid(a).toFixed(2)); out.less = ms.map((a) => +mid(a.map((v, i) => v - ms[0][i])).toFixed(2)); out.parts = ms.map((a) => [0, 4, 8].map((i) => +mid(a.slice(i, i + 4)).toFixed(1))); return { out, pic }; // less：和同一轮的「改以前」差多少；parts：十二轮分三段，看稳不稳
  } }; return 'ok';
};
export default async function ({ ev, send, shot, repo, port, sleep }) {
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }); await ev('__js.scene.complete.then(()=>1)'); await sleep(1500); console.log('网站上', await ev('JSON.stringify([__js.scene.debug.stats(),__js.S.people.size])')); await shot('real');
  const { doors, aim } = await import(pathToFileURL(path.join(repo, 'scripts/arrive-count.mjs'))), rules = await import(pathToFileURL(path.join(repo, 'shared/rules.js'))), out = process.argv[4].replace(/\.png$/, '');
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/none` }); await sleep(800); const go = await ev(`(${page})().catch(e=>String(e.stack))`); if (go !== 'ok') return console.log('开不了', go);
  for (const [map, low] of [['trayastrimsa', false], ['sumeru', false], ['sumeru', true]]) {
    const b = await ev(`ab.build('${map}',${low}).catch(e=>String(e.stack))`); if (b !== 'ok') { console.log(map, '建不起来', b); continue; }
    rules.setWorld({ map }); const { elevation } = await import(pathToFileURL(path.join(repo, `shared/${map}.js`))); // WORLD 换图时整个换掉：每次从 rules 上取，不能先取出来留着
    for (const [name, d] of [...doors(rules.WORLD).filter((q) => q.from !== 'naga').map((q) => [q.from ? '从' + q.from : '到达', q]), ...(low ? [] : EXTRA[map])]) {
      const { eye, look, focus } = aim(d, elevation), q = await ev(`ab.view(${JSON.stringify([eye.toArray(), look.toArray(), focus.toArray()]).slice(1, -1)},${map === 'sumeru' ? 2 : 1}).catch(e=>({out:String(e.stack),pic:[]}))`);
      console.log(map, low ? '手机' : '一般', name, eye.toArray().map((v) => v.toFixed(1)).join(), JSON.stringify(q?.out)); q?.pic.forEach((p, i) => fs.writeFileSync(`${out}-${map}${low ? '-low' : ''}-${name}-${i}.png`, Buffer.from(p, 'base64')));
    }
  }
  console.log('着色器错', JSON.stringify(await ev('ab.bad')));
}
