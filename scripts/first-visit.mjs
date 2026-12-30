// 首次打开（没有缓存）的下载瀑布和各段时间（#758）。一次只开一个 Chrome；已有一个在跑就以结束码 3 退出
//   node scripts/first-visit.mjs <网址|local> <查询，例如 'enter&debug&go=sumeru'，几个用 | 隔开> <out 前缀> [then=mountain,sumeru] [net=往返毫秒,每秒KB] [secs=40] [cert=前缀] [also=<另一份工作树>] [shots] [film]
// local：本机 HTTP/2 + brotli，标头和正式网站一样（要自己签的证书 <cert>.key / <cert>.crt）；net= 照量到的真实速度限速；then=：到齐以后依次走过去（只有 local）
// also=：同一个 Chrome 里接着量另一份程序（各用新的隐私视窗，没有缓存），前后好比。结果写 <out>[-2].json / .png
// film：把画出来的每一格（一秒约四格）存成 <out>-f<开始打开后的毫秒>.jpg；scripts/arrive.py 从这些算「看到地面 → 眼前的建筑出来」要几秒
import { spawn, execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import http2 from 'node:http2'; import net from 'node:net'; import { createHash, X509Certificate } from 'node:crypto'; import { createRequire } from 'node:module'; import { pathToFileURL, fileURLToPath } from 'node:url';
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url))), [site, query, out, ...rest] = process.argv.slice(2), opt = (k, d) => rest.find((a) => a.startsWith(k + '='))?.slice(k.length + 1) ?? d, { WebSocket } = createRequire(repo + '/package.json')('ws'), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const secs = +opt('secs', 40), then = opt('then')?.split(',') ?? [], throttle = opt('net')?.split(',').map(Number), CDP = 9353, dry = rest.includes('dry');

// 本机的一份：游戏服务器在 port，前面一层 HTTP/2 在 port + 1（/ws 转过去）
async function serve(root, port, data) {
  const from = (f) => import(pathToFileURL(path.join(root, f))), { staticFiles } = await from('server/static-routes.js'), { brOf } = await from('scripts/build-static.mjs'), files = staticFiles(root), pem = opt('cert');
  const app = (await from('server/main.js')).start({ PORT: String(port), HOST: '127.0.0.1', ADMIN_PORT: 'off', QUIET: '1', DATA_DIR: data });
  const cache = pem + '-br'; fs.mkdirSync(cache, { recursive: true }); // 先压好（第一次要两三分钟，留着下次用），不算在时间里
  for (const f of files.values()) if (f.gz) { const kept = path.join(cache, createHash('sha256').update(f.body).digest('hex')); if (!fs.existsSync(kept)) fs.writeFileSync(kept, brOf(f.body, f.gz) || ''); const b = fs.readFileSync(kept); f.br = b.length ? b : null; }
  const front = http2.createSecureServer({ key: fs.readFileSync(pem + '.key'), cert: fs.readFileSync(pem + '.crt'), allowHTTP1: true }, async (q, s) => {
    const url = q.url.split('?')[0], f = files.get(url);
    if (!f) { try { const r = await fetch(`http://127.0.0.1:${port}${q.url}`); s.writeHead(r.status, { 'content-type': r.headers.get('content-type') || 'text/plain' }); return s.end(Buffer.from(await r.arrayBuffer())); } catch { s.writeHead(502); return s.end(); } }
    const h = { 'content-type': f.type, 'cache-control': url === '/' ? 'no-cache' : 'public, max-age=31536000' }; if (f.br || f.gz) h['content-encoding'] = f.br ? 'br' : 'gzip'; s.writeHead(200, h); s.end(f.br || f.gz || f.body);
  });
  front.on('upgrade', (q, sock, head) => { const b = net.connect(port, '127.0.0.1', () => { let raw = `${q.method} ${q.url} HTTP/1.1\r\n`; for (let i = 0; i < q.rawHeaders.length; i += 2) raw += `${q.rawHeaders[i]}: ${q.rawHeaders[i + 1].replace(`https://localhost:${port + 1}`, `http://127.0.0.1:${port}`).replace(`localhost:${port + 1}`, `127.0.0.1:${port}`)}\r\n`; b.write(raw + '\r\n'); b.write(head); sock.pipe(b).pipe(sock); }); b.on('error', () => sock.destroy()); sock.on('error', () => b.destroy()); });
  await new Promise((r) => front.listen(port + 1, '127.0.0.1', r)); return { app, base: `https://localhost:${port + 1}`, close: async () => { front.close(); await app.stop(); } };
}

// 每个着色器从送出去到编译好多久（问的是 COMPLETION_STATUS，不会停下来等）
const PROBE = `(()=>{const L=window.__f={log:[],long:[],progs:[]},G=WebGL2RenderingContext.prototype,link=G.linkProgram,src=G.shaderSource,att=G.attachShader,wait=[];G.shaderSource=function(s,t){s.__t=t;return src.call(this,s,t)};G.attachShader=function(p,s){(p.__s||=[]).push(s);return att.call(this,p,s)};G.linkProgram=function(p){const r=link.call(this,p),f=p.__s?.[1]?.__t||'',v=p.__s?.[0]?.__t||'';wait.push([this,p,Math.round(performance.now()),(f.match(/#define SHADER_NAME (\\S+)/)||[])[1]+(/#define GROUND/.test(f)?'地':/#define WORKS/.test(f)?'宝':'')+(/INSTANCING/.test(v)?'实':'')+' '+f.length]);return r};setInterval(()=>{for(let i=wait.length;i--;){const [g,p,t,n]=wait[i];if(g.isContextLost()||g.getProgramParameter(p,0x91B1)!==false){wait.splice(i,1);L.progs.push([t,Math.round(performance.now()),n])}}},40);new PerformanceObserver(l=>{for(const e of l.getEntries())L.long.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({entryTypes:['longtask']});let was;setInterval(()=>{const j=window.__js;if(!j)return;const t=j.scene?.debug?.times||{},k=[j.S.map,j.S.status,...Object.keys(t)].join(' ');if(k!==was){was=k;L.log.push([Math.round(performance.now()),k,{...t}])}},25)})()`;
async function visit(browser, { base, app }, query, out) {
  const { browserContextId } = await browser('Target.createBrowserContext'), { targetId } = await browser('Target.createTarget', { url: 'about:blank', browserContextId, width: 960, height: 600 });
  const ws = new WebSocket(`ws://127.0.0.1:${CDP}/devtools/page/${targetId}`); await new Promise((r) => ws.once('open', r)); let id = 0, zero = 0; const w = new Map(), req = new Map(), errs = [], film = [], ms = (p) => Math.round((p.timestamp - zero) * 1000);
  ws.on('message', (d) => {
    const m = JSON.parse(d); if (m.id) return w.get(m.id)?.(m.result ?? m.error); const p = m.params, r = req.get(p?.requestId);
    if (m.method === 'Network.requestWillBeSent') { zero ||= p.timestamp; req.set(p.requestId, { url: p.request.url.replace(base, ''), at: ms(p), pri: p.request.initialPriority, by: p.initiator.type + ' ' + (p.initiator.url || p.initiator.stack?.callFrames?.[0]?.url || '').replace(base, '') }); }
    if (r && m.method === 'Network.responseReceived') Object.assign(r, { first: ms(p), proto: p.response.protocol, enc: p.response.headers['content-encoding'], cache: p.response.headers['cache-control'], status: p.response.status, disk: p.response.fromDiskCache });
    if (r && m.method === 'Network.loadingFinished') Object.assign(r, { end: ms(p), kb: Math.round(p.encodedDataLength / 102.4) / 10 });
    if (m.method === 'Runtime.exceptionThrown') errs.push(p.exceptionDetails.exception?.description);
    if (m.method === 'Runtime.consoleAPICalled' && /error|warn/.test(p.type)) errs.push(p.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200));
  });
  const send = (method, params = {}) => new Promise((r) => { w.set(++id, r); ws.send(JSON.stringify({ id, method, params })); }), ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result?.value;
  await send('Network.enable'); await send('Runtime.enable'); await send('Page.enable');
  if (throttle) await send('Network.emulateNetworkConditions', { offline: false, latency: throttle[0], downloadThroughput: throttle[1] * 1000, uploadThroughput: 5e5 });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: rest.includes('progs') ? PROBE : PROBE.replace('G.linkProgram=function', 'G.__no=function') }); await send('Page.navigate', { url: `${base}/?${query}` });
  const T0 = Date.now(); let n = 0; const snap = async () => { const p = await send('Page.captureScreenshot', { format: 'jpeg', quality: 50 }); fs.writeFileSync(`${out}-${String(n++).padStart(2, '0')}-${Date.now() - T0}ms.jpg`, Buffer.from(p.data, 'base64')); };
  const wait = async (ok) => { const stop = Date.now() + secs * 1000; for (let k = 1; Date.now() < stop; k++) { if (await ev(ok)) return true; if (k % 4 === 0 && rest.includes('shots')) await snap(); await sleep(250); } return false; };
  let filming = rest.includes('film'); const reel = (async () => { while (filming) { const at = Date.now(), p = await send('Page.captureScreenshot', { format: 'jpeg', quality: 60, clip: { x: 0, y: 0, width: 960, height: 600, scale: .5 } }); if (p?.data) film.push([(at + Date.now()) / 2, p.data]); await sleep(Math.max(20, 250 - (Date.now() - at))); } })();
  const start = /\bgo=/.test(query) ? '!!__js?.scene?.debug?.times?.all' : `__js?.S.status==='live'&&__js.scene.FX.entered`, came = await wait(`(()=>{try{return ${start}}catch{return false}})()`), went = [];
  for (const to of came && app && !/\bgo=/.test(query) ? then : []) { // 不真的走：把脚下当成去那一处的出口，服务器照常换图
    await ev(`import('/shared/rules.js').then(({WORLD:w})=>{const s=__js.S.people.get(__js.S.me);for(const o of Object.values(w.objects))if(o.to==='${to}'){o.x=s.x;o.z=s.z}})`); await sleep(17000); // 浏览器以为出口就在身边：照走最后四十来米的时间先下载
    const me = await ev('__js.S.me'), room = app.room, p = room.people.get(me), objects = room.maps[p.map ?? 'nalanda'].world.objects, had = Object.entries(objects).find(([, o]) => o.to === to), q = room.where(me); if (had) delete objects[had[0]];
    objects.test = { x: q.x, z: q.z, reach: 5, to }; p.last.go = 0; const at = await ev(`(__js.send({t:'go',map:'${to}'}),Math.round(performance.now()))`), ok = await wait(`__js.S.map==='${to}'&&!!__js.scene.debug?.times?.all`); went.push([to, at, ok]); delete objects.test; if (had) objects[had[0]] = had[1];
  }
  await sleep(1500); filming = false; await reel; if (film.length) { const from = await ev('performance.timeOrigin'); for (const [at, d] of film) fs.writeFileSync(`${out}-f${String(Math.max(0, Math.round(at - from))).padStart(6, '0')}.jpg`, Buffer.from(d, 'base64')); console.log('时刻', JSON.stringify(await ev('__js?.scene?.debug?.times'))); }
  const f = JSON.parse(await ev('JSON.stringify(window.__f||{})') || '{}'), rows = [...req.values()].sort((a, b) => a.at - b.at), png = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(out + '.png', Buffer.from(png.data, 'base64'));
  fs.writeFileSync(out + '.json', JSON.stringify({ rows, ...f, went, errs })); await browser('Target.closeTarget', { targetId }); ws.close();
  console.log(`== ${out} 到齐 ${came}，换图`, JSON.stringify(went)); for (const l of f.log ?? []) console.log(String(l[0]).padStart(6), l[1], JSON.stringify(l[2])); if (rest.includes('progs')) console.log('编译', (f.progs ?? []).sort((a, b) => a[0] - b[0]).map(([a, b, n]) => `${a}+${b - a} ${n}`).join(' | ')); console.log('长任务', (f.long ?? []).filter((l) => l[1] > 150).map((l) => l.join('+')).join(' '));
  console.log('请求', rows.length, '个', Math.round(rows.reduce((a, r) => a + (r.kb || 0), 0)), 'KB 协议', [...new Set(rows.map((r) => r.proto))].join(), '失败', rows.filter((r) => r.status >= 400).map((r) => r.url).join(' '), '错误', [...new Set(errs)].slice(0, 4));
}

if (!dry && execFileSync('powershell', ['-NoProfile', '-Command', "@(Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | Where-Object { $_.CommandLine -match 'headless|remote-debugging-port' }).Count"]).toString().trim() !== '0') { console.error('已经有一个自动化的 Chrome 在跑'); process.exit(3); }
const dir = fs.mkdtempSync(out + '-chr-'), sites = [];
if (site === 'local') for (const [i, root] of [repo, opt('also')].filter(Boolean).entries()) sites.push(await serve(root, 3953 + i * 2, `${dir}/data${i}`)); else sites.push({ base: site });
if (dry) { console.log(sites.map((s) => s.base).join(' ')); await sleep(secs * 1000); for (const s of sites) await s.close?.(); process.exit(0); } // 只开服务器
const chr = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--use-angle=d3d11', '--no-first-run', '--window-size=960,600', '--disable-gpu-shader-disk-cache', '--gpu-program-cache-size-kb=0', /* 着色器每次都当第一次编译 */ ...(site === 'local' ? ['--ignore-certificate-errors', '--ignore-certificate-errors-spki-list=' + createHash('sha256').update(new X509Certificate(fs.readFileSync(opt('cert') + '.crt')).publicKey.export({ type: 'spki', format: 'der' })).digest('base64')] : []), '--remote-debugging-port=' + CDP, '--user-data-dir=' + path.resolve(dir, 'profile'), 'about:blank'], { stdio: 'ignore' });
try {
  let v; for (let i = 0; i < 60 && !v; i++) { await sleep(300); try { v = await (await fetch(`http://127.0.0.1:${CDP}/json/version`)).json(); } catch { /* 还没开好 */ } }
  const ws = new WebSocket(v.webSocketDebuggerUrl); await new Promise((r) => ws.once('open', r)); let id = 0; const w = new Map(); ws.on('message', (d) => { const m = JSON.parse(d); w.get(m.id)?.(m.result ?? m.error); });
  const browser = (method, params = {}) => new Promise((r) => { w.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  let n = 0; for (const q of query.split('|')) for (const s of sites) { n++; await visit(browser, s, q, out + (n > 1 ? '-' + n : '')); }
  await browser('Browser.close');
} finally { await sleep(400); chr.kill(); for (const s of sites) await s.close?.(); await sleep(600); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* 下次再清 */ } }
process.exit(0);
