// 开台：本机服务器 + 一个 Chrome，直接落在一张地图上，等东西都到齐。capture.mjs（逐格存图）和 film.mjs（直接编成影片）共用。
// 已经有一个自动化的 Chrome 在跑就等（和 scripts/shot.mjs 同一条规则：#683 全机同时只能开一个）。
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.resolve(here, '../..'), P = 3951, C = 9351;
const { WebSocket } = createRequire(repo + '/package.json')('ws'); export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const others = () => Number(execFileSync('powershell', ['-NoProfile', '-Command', "@(Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | Where-Object { $_.CommandLine -match 'headless|remote-debugging-port' }).Count"]).toString().trim());

// 开好以后交给 work({ ev, began })；不管成不成都关掉
export async function onStage({ map, w, h, dir: outDir }, work) {
  for (let i = 0; others(); i++) { if (i > 120) throw new Error('等了两小时，还有别的 Chrome 在跑'); console.log('别的 Chrome 在跑，等 60 秒'); await sleep(60_000); }
  const began = Date.now(), dir = fs.mkdtempSync(path.join(outDir, 'chr-'));
  const app = (await import(pathToFileURL(path.join(repo, 'server/main.js')))).start({ PORT: String(P), HOST: '127.0.0.1', ADMIN_PORT: 'off', QUIET: '1', DATA_DIR: dir + '/data' });
  const chr = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--use-angle=d3d11', '--no-first-run', '--window-size=960,960', '--remote-debugging-port=' + C, '--user-data-dir=' + dir, 'about:blank'], { stdio: 'ignore' });
  try {
    let t; for (let i = 0; i < 60 && !t; i++) { await sleep(300); try { t = (await (await fetch(`http://127.0.0.1:${C}/json`)).json()).find((x) => x.type === 'page'); } catch {} }
    const ws = new WebSocket(t.webSocketDebuggerUrl, { maxPayload: 1e9 }); await new Promise((r) => ws.once('open', r));
    let id = 0; const wait = new Map(), errs = [];
    ws.on('message', (d) => { const m = JSON.parse(d); if (m.id) { wait.get(m.id)?.(m.result ?? m.error); wait.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description); });
    const send = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
    const until = async (e, s = 45) => { for (const stop = Date.now() + s * 1000; Date.now() < stop; await sleep(250)) if (await ev(`!!(${e})`)) return; throw new Error('等不到：' + e); };
    await send('Runtime.enable'); await send('Page.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: fs.readFileSync(path.join(here, 'shim.js'), 'utf8') });
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1.5, mobile: false }); // 画大 1.5 倍再缩小，边缘干净
    await send('Page.navigate', { url: `http://127.0.0.1:${P}/?enter&debug&lang=zh&go=${map}` });
    await until(`window.__js&&__js.S.status==='live'`, 60);
    await until(`__js.S.map==='${map}'`, 30); // ?go= 直接落在那一处（#745）
    await ev('__js.scene.ready.then(()=>1)'); await ev('Promise.race([__js.scene.complete,new Promise((r)=>setTimeout(r,40000))]).then(()=>1)'); await sleep(map === 'mountain' ? 15_000 : 1500);
    console.log(map, '准备好', Date.now() - began, 'ms');
    await work({ ev, began });
    if (errs.length) console.log('页面错误', errs.slice(0, 4));
    await send('Browser.close');
  } finally { await sleep(500); chr.kill(); await app.stop(); await sleep(800); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} console.log('Chrome 开了', Math.round((Date.now() - began) / 1000), '秒，已关'); }
}
