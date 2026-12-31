// 天上各处粗模的光影，前后同一个机位（#783）：每个景真的建出来，不走进寺。「前」从另一个工作树来，同一次 Chrome 里先后开两个网址。
//   node scripts/shot.mjs <repo> "x" <out.png> "true" 5 scripts/shots/coarse-light.mjs <前的工作树> <地图,地图…> [pics|now] [cost]
// now=地图,地图：只有这几处拍前后，别的只量。now：只拍「后」（「前」拍过了，不会变）。pics：每个机位拍「前」「后」，有高精度件的再拍「细」。cost：每格毫秒，连画 8 格、量五次取中位数，前后紧挨着量；一个地图写两次就量两轮。电脑闲着的时候才量
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { HEAVY } from './cost.mjs';
export const VIEWS = { // 眼、看哪里、fov；世界坐标
  trayastrimsa: [[8, 3, -12, 0, 16, -60, 60], [47, 5, 92, 47, 14, 60, 60], [3.2, 2.2, 23, 0, 7, 0, 60], [0, 5, 212, 0, 20, 127, 60]],
  sumeru: [[0, 1.9, 16, 0, 9, -30, 60], [7, 17.8, -62, 0, 25, -95, 60], [2, 62.4, -209, 0, 68, -232, 60]],
  naga: [[-7, -43.5, -198, 0, -43, -213, 55], [-5.6, -40.3, -199.8, 0, -41, -213, 48], [9, -44, -160, 0, -36, -185, 60], [3, -43.5, -152, 0, -43, -180, 55]],
  tushita: [[66, 3, 60, 56, 6, 42, 55], [112, 12, 40, 142, 17, 2, 50], [57, 2.6, 52, 56, 5.4, 42, 55]],
  nirmanarati: [[25, 4, -38, -12, 34, -96, 55], [-4, 2.5, -76, -14, 9, -104, 60]],
  paranirmita: [[34, 11, 62, 0, 36, -30, 60], [7, 8.6, -10, 0, 13, -34, 60]],
  yama: [[9, 31.6, -139, 24, 36.2, -164, 46], [16.4, 29.7, -151.4, 19, 32.7, -156, 50], [19.95, 29.75, -155.63, 20.38, 30.35, -158.1, 58], [3, 17, 13, -2, 24, -16, 60], [10, 1.9, 104, 11, 6, 60, 60]],
};
const HERO = { yama: 'stupa', naga: 'throne' }, TYPES = { js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', html: 'text/html', css: 'text/css', wasm: 'application/wasm' };
const page = async (map, hero) => {
  const T = await import('/vendor/three.module.min.js'), { buildScene } = await import(`/scene3d/${map}-scene.js`); document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;overflow:hidden';
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }), bad = []; r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); document.body.append(r.domElement); r.debug.onShaderError = (gl, p, v, f) => bad.push((gl.getShaderInfoLog(v) + gl.getShaderInfoLog(f) + gl.getProgramInfoLog(p)).slice(0, 900));
  const scene = new T.Scene(), t0 = performance.now(), b = await buildScene({ scene, renderer: r, lowPower: false, signal: new AbortController().signal }), built = Math.round(performance.now() - t0), cam = new T.PerspectiveCamera(50, innerWidth / innerHeight, .1, 900), gl = r.getContext(), one = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
  if (/prepass/.test(await (await fetch('/scene3d/realm.js')).text())) { const m = await import('/scene3d/prepass.js'); if (b.prepass) m.prepass(scene.children.slice(), b.prepass); m.wake(scene); } // 和寺里一样先画深度（realm.js）；漏了的话忉利天、须弥山会多量出好几毫秒
  if (b.toneMapping !== undefined) r.toneMapping = b.toneMapping; let fine = null, old = [];
  if (hero) { const h = await import(`/scene3d/${hero}-hero.js`); b.root.traverse((o) => { if (h.REPLACES.some((n) => o.name === n || o.name.startsWith(n + '-') && !/canopy/.test(o.name))) old.push(o); }); fine = h.buildHero(T, false, { uniforms: old[0].material.uniforms }); fine.position.copy(h.SPOT); fine.visible = false; scene.add(fine); }
  // 场景说好了以后还会在背后把大件换细（忉利天约 3 秒）：等 1.2 秒没有再变才算好，不然前后量到的粗细不一样
  const sum = () => { let n = 0; scene.traverse((o) => { if (o.geometry) n += o.geometry.index?.count ?? o.geometry.attributes.position?.count ?? 0; }); return n; };
  window.cl = { r, async still() { const t = performance.now(); let n = sum(), since = t; while (performance.now() - since < 1200) { if (performance.now() - t > 20000) throw new Error('等了 20 秒几何还在变'); await new Promise((ok) => setTimeout(ok, 100)); const k = sum(); if (k !== n) { n = k; since = performance.now(); } } return Math.round(performance.now() - t); }, async show(v, at, on) { cam.fov = v[6]; cam.position.set(v[0], v[1], v[2]); cam.updateProjectionMatrix(); cam.lookAt(v[3], v[4], v[5]); cam.updateMatrixWorld(); b.update(5000, at, cam); if (fine) { fine.visible = !!on; for (const o of old) o.visible = !on; } this.draw = () => r.render(scene, cam); this.draw(); wait(); return { calls: r.info.render.calls, tris: r.info.render.triangles, bad: bad.splice(0) }; },
    // 走近才换的高精度件：让时间走，等该换的都换上（最多 7 秒），回传换上了哪几件
    async live(at) { const h = b.heroes; if (!h?.state) return '没有高精度件'; const t = performance.now(); let s = []; do { b.update(this.tms = (this.tms ?? 5000) + 50, at, cam); this.draw(); wait(); await new Promise((ok) => setTimeout(ok, 8)); s = h.state(); } while (performance.now() - t < 7000 && (performance.now() - t < 900 || s.some((p) => p.state === 'loading' || p.w.some((w) => w > 0 && w < 1) || p.on && !p.shown))); this.draw(); return s.filter((p) => p.shown).map((p) => p.key + p.tier + p.shown).join('、') + (s.some((p) => p.state === 'loading') ? '（还有没载完的）' : '') + ' 面' + r.info.render.triangles; },
    tweak(k) { if (k === 'coarse') return '不换高精度件'; if (+k) { r.setPixelRatio(+k); return r.domElement.width; } // 数字：画面分辨率几倍。far：天空、远景、云、地面换纯色，形状照旧，看它们占多少
      let n = 0; scene.traverse((o) => { const m = o.material; if (!o.isMesh || !m || Array.isArray(m) || o.userData.depthOnly) return; if (o.name === 'ground') { o.material = new T.MeshBasicMaterial({ color: 0xb59a6a, side: m.side }); n++; } else if (m.isShaderMaterial && /^(sky|cloud-|backdrop-|billows|veils)/.test(o.name)) { const c = m.clone(); c.fragmentShader = `void main(){gl_FragColor=vec4(.45,.62,.85,${m.transparent ? '.3' : '1.'});}`; o.material = c; n++; } }); return n; },
    cost() { let t = performance.now(); do { this.draw(); wait(); } while (performance.now() - t < 700); const a = []; for (let k = 0; k < 5; k++) { t = performance.now(); for (let i = 0; i < 8; i++) this.draw(); wait(); a.push((performance.now() - t) / 8); } return +a.sort((x, y) => x - y)[2].toFixed(2); } };
  return built;
};
const under = (v) => `{x:${v[0]},y:${v[1] - 1.6},z:${v[2]}}`; // 人站在镜头下面：远近粗细照他换；不给就近的远的一起画，面数会多报
export default async function ({ ev, send, shot, sleep, port, repo, args: [base, list, ...flags] }) {
  // 前的工作树可以写好几个：名字=目录[+盖在上面的目录][~改法],…（改法见 tweak：far 或分辨率倍数；目录写 . 就是现在这份）；盖在上面的只放改了的档
  const sides = base.includes('=') ? base.split(',').map((v) => [v.slice(0, v.indexOf('=')), ...v.slice(v.indexOf('=') + 1).split('+')]) : [['was', base]], open = [], how = {}; for (const s of sides) { const k = s.length - 1, [d, t] = s[k].split('~'); s[k] = d; if (t) how[s[0]] = t; if (s[1] === '.') s[1] = repo; }
  for (const [n, dir, over] of sides) for (const d of [dir, over].filter(Boolean)) if (!fs.existsSync(path.join(d, 'public'))) throw new Error(`${n}：没有这个目录 ${d}`); // 写错了先停，不要白开一次
  for (const [k, [, dir, over]] of sides.entries()) { const serve = http.createServer((q, s) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), g = path.join(u.startsWith('/shared/') ? '' : 'public', u), f = path.join(over && fs.existsSync(path.join(over, g)) ? over : dir, g); fs.readFile(f, (e, d) => { s.writeHead(e && u !== '/none' ? 404 : 200, { 'content-type': u === '/none' ? 'text/html' : TYPES[f.split('.').pop()] ?? 'application/octet-stream' }); s.end(e ? 'x' : d); }); }); open.push(serve); await new Promise((ok) => serve.listen(3961 + k, '127.0.0.1', ok)); }
  const out = {}, only = flags.find((v) => v.startsWith('now='))?.slice(4).split(','), snap = (map, who) => flags.includes('pics') || who === 'now' && flags.includes('now') || only?.includes(map);
  try {
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    const all = [...sides.map(([n], k) => [n, 3961 + k]), ['now', port]], turn = flags.includes('turn') ? 1 : 0; // turn：每一轮次序往前轮一格，不让同一版总排最后
    for (const [n, map] of list.split(',').entries()) for (const [who, p] of all.map((_, k) => all[(k + n * turn) % all.length])) {
      const first = !out[map]?.[who]; await send('Page.navigate', { url: `http://127.0.0.1:${p}/none` }); await sleep(700); const hero = who === 'now' && first && !only && snap(map, who) ? HERO[map] : null, r = (out[map] ??= {})[who] ??= { ms: [] };
      if (await ev('location.port') !== String(p)) throw new Error('没有换到 ' + p);
      const b = await ev(`(${page})(${JSON.stringify(map)},${JSON.stringify(hero)}).catch(e=>String(e.stack))`); if (typeof b !== 'number') { console.log(map, who, '建不起来', b); continue; } r.build = b; await ev(`cl.show(${JSON.stringify(VIEWS[map][0])},${under(VIEWS[map][0])})`); r.still = await ev('cl.still()'); if (typeof r.still !== 'number') throw new Error(map + ' ' + who + ' 没有静下来：' + r.still); await sleep(300); if (how[who]) console.log(map, who, '改法', how[who], await ev(`cl.tweak(${JSON.stringify(how[who])})`));
      if (first && snap(map, who)) for (const [i, v] of VIEWS[map].entries()) { const q = await ev(`cl.show(${JSON.stringify(v)},${under(v)})`); if (q?.bad?.length || i === 0) console.log(map, who, i, JSON.stringify(q)); await shot(`${map}-${i}-${who}`); if (hero && i < 3) { const h = await ev(`cl.show(${JSON.stringify(v)},${under(v)},true)`); if (h?.bad?.length) console.log(JSON.stringify(h.bad)); await shot(`${map}-${i}-fine`); } }
      if (flags.includes('cost')) { const { elevation } = await import(pathToFileURL(path.join(repo, `shared/${map}.js`))).catch(() => ({})), ms = [], tris = [], on = []; for (const [x, z, yaw] of [...HEAVY[map], ...flags.filter((v) => v.startsWith('at=')).map((v) => v.slice(3).split(',').map(Number))]) { const y = elevation?.(x, z) ?? 0, v = [x + Math.sin(yaw) * 6.5, y + 2.6, z + Math.cos(yaw) * 6.5, x, y + 1.6, z, 55]; tris.push((await ev(`cl.show(${JSON.stringify(v)},{x:${x},y:${y},z:${z}})`)).tris); if (flags.includes('live') && how[who] !== 'coarse') on.push(await ev(`cl.live({x:${x},y:${y},z:${z}})`)); ms.push(await ev('cl.cost()')); } r.ms.push(ms); console.log(map, who, '毫秒', ms.join(' / '), '面', tris.join(' / '), on.join(' / ')); } // 量一处印一处：中途停了也留得下
      await ev('cl.r.dispose();cl.r.forceContextLoss()');
    }
    for (const [m, o] of Object.entries(out)) console.log(m, JSON.stringify(o));
  } finally { for (const serve of open) { serve.close(); serve.closeAllConnections?.(); } }
}
