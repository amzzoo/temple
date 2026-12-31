// 开台：本机服务器 + 一个 Chrome，直接落在一张地图上，等东西都到齐。capture.mjs（逐格存图）和 film.mjs（直接编成影片）共用。
// 已经有一个自动化的 Chrome 在跑就等（和 scripts/shot.mjs 同一条规则：#683 全机同时只能开一个）。
import { spawn, execFileSync } from 'node:child_process';
import net from 'node:net'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), home = path.resolve(here, '../..');
const { WebSocket } = createRequire(home + '/package.json')('ws'); export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const free = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); }); // 随便一个空的埠，不和别人撞
// Windows、macOS、Linux 都行。Chrome 在别处就设环境变量 CHROME；显卡参数不合就设 CHROME_ARGS（空格分开，整个换掉预设）
const OS = process.platform, CHROME = process.env.CHROME || { win32: 'C:/Program Files/Google/Chrome/Application/chrome.exe', darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }[OS] || 'google-chrome';
const GPU = (process.env.CHROME_ARGS ?? { win32: '--use-angle=d3d11', darwin: '--enable-gpu --use-angle=gl' }[OS] ?? '--enable-gpu').split(' ').filter(Boolean);
const others = () => (OS === 'win32'
  ? Number(execFileSync('powershell', ['-NoProfile', '-Command', "@(Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | Where-Object { $_.CommandLine -match 'headless|remote-debugging-port' }).Count"]).toString().trim())
  : execFileSync('ps', ['-axo', 'command'], { maxBuffer: 1e8 }).toString().split('\n').filter((l) => /chrome/i.test(l) && /--(headless|remote-debugging-port)/.test(l) && !/--type=/.test(l)).length);

// 开好以后交给 work({ ev, send, go, began, errs, bad })，go(地图) 再换一处；不管成不成都关掉。map 是 null：只开空白页；repo：用哪一个工作树的网站；wait: false：有别人在用就停（结束码 3）
export async function onStage({ map, w, h, dir: outDir, repo = home, wait: patient = true, scale = 1.5 }, work) {
  for (let i = 0; others(); i++) { if (!patient) throw Object.assign(new Error('已经有一个自动化的 Chrome 在跑，不再开（加 --wait 就排队等）'), { exit: 3 }); if (i > 120) throw new Error('等了两小时，还有别的 Chrome 在跑'); console.log('别的 Chrome 在跑，等 60 秒'); await sleep(60_000); }
  const P = await free(), C = await free(), began = Date.now(), dir = fs.mkdtempSync(path.join(outDir, 'chr-'));
  const app = (await import(pathToFileURL(path.join(repo, 'server/main.js')))).start({ PORT: String(P), HOST: '127.0.0.1', ADMIN_PORT: 'off', QUIET: '1', DATA_DIR: dir + '/data' });
  const chr = spawn(CHROME, ['--headless=new', ...GPU, '--no-first-run', '--window-size=960,960', '--remote-debugging-port=' + C, '--user-data-dir=' + dir, 'about:blank'], { stdio: 'ignore' });
  let dead = null; chr.on('error', (e) => { dead = e; });
  try {
    let t; for (let i = 0; i < 200 && !t; i++) { if (dead) throw new Error(`Chrome 开不起来（${CHROME}）：${dead.message}。用环境变量 CHROME 指到正确的位置`); await sleep(300); try { t = (await (await fetch(`http://127.0.0.1:${C}/json`)).json()).find((x) => x.type === 'page'); } catch {} }
    if (!t) throw new Error('Chrome 开了却连不上，换一组 CHROME_ARGS 试试');
    let id = 0; const wait = new Map();
    const ws = new WebSocket(t.webSocketDebuggerUrl, { maxPayload: 1e9 }); await new Promise((r) => ws.once('open', r)); ws.on('close', () => { for (const f of wait.values()) f({ exceptionDetails: { text: 'Chrome 中途关掉了；再下同一条命令会接着拍' } }); });
    const errs = [], bad = new Set(), urls = new Map();
    ws.on('message', (d) => { const m = JSON.parse(d); if (m.id) { wait.get(m.id)?.(m.result ?? m.error); wait.delete(m.id); } const p = m.params;
      if (m.method === 'Runtime.exceptionThrown') errs.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && p.type === 'error') errs.push(p.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
      if (m.method === 'Network.requestWillBeSent') urls.set(p.requestId, p.request.url);
      if (m.method === 'Network.responseReceived' && p.response.status >= 400 && !/favicon/.test(p.response.url)) bad.add(p.response.status + ' ' + p.response.url);
      if (m.method === 'Network.loadingFailed' && !p.canceled) bad.add(p.errorText + ' ' + urls.get(p.requestId)); });
    const send = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
    const until = async (e, s = 45) => { for (const stop = Date.now() + s * 1000; Date.now() < stop; await sleep(250)) if (await ev(`!!(${e})`)) return; throw new Error('等不到：' + e); };
    await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: fs.readFileSync(path.join(here, 'shim.js'), 'utf8') });
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: scale, mobile: false }); // 画大 1.5 倍再缩小，边缘干净
    const go = async (map) => {
      const t0 = Date.now();
      await send('Page.navigate', { url: `http://127.0.0.1:${P}/?enter&debug&lang=zh&go=${map}` });
      await until(`window.__js&&__js.S.status==='live'`, 300);
      await until(`__js.S.map==='${map}'`, 120); // ?go= 直接落在那一处（#745）
      await ev('__js.scene.ready.then(()=>1)'); await ev('Promise.race([__js.scene.complete,new Promise((r)=>setTimeout(r,240000))]).then(()=>1)'); await sleep(map === 'mountain' ? 15_000 : 3000);
      console.log(map, '准备好', Date.now() - t0, 'ms');
    };
    if (map) await go(map);
    await work({ ev, send, go, began, errs, bad });
    if (errs.length) console.log('页面错误', errs.slice(0, 4));
    await send('Browser.close');
  } finally { await sleep(500); chr.kill(); await app.stop(); await sleep(800); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} console.log('Chrome 开了', Math.round((Date.now() - began) / 1000), '秒，已关'); }
}
