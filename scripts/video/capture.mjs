// 拍镜头：node scripts/video/capture.mjs <镜头表.mjs> <输出文件夹> [--shots a,b] [--draft] [--force]
// 一个 Chrome 只拍一张地图的镜头，约 80 秒就先关掉，隔一分多钟再接着拍；--draft 每个镜头只拍 3 格小图。
// 已经有一个自动化的 Chrome 在跑就等（和 scripts/shot.mjs 同一条规则：#683 同时只能开一个）。
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.resolve(here, '../..');
const { WebSocket } = createRequire(repo + '/package.json')('ws'), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const argv = process.argv.slice(2), flag = (n) => argv.includes('--' + n), val = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const [listFile, outDir] = argv, film = (await import(pathToFileURL(path.resolve(listFile)))).default;
const draft = flag('draft'), only = val('shots')?.split(','), P = 3951, C = 9351, BUDGET = 78_000, REST = 65_000; // 每次开 Chrome 不超过约 90 秒，两次之间让别人用
const count = (s) => Math.round(s.secs * 30);
const frames = (s) => (draft ? [0, .5, 1].map((t) => Math.round(t * (count(s) - 1))) : [...Array(count(s)).keys()]);
const file = (s, i) => path.join(outDir, s.name, String(i).padStart(4, '0') + '.jpg');

// 镜头表改过的镜头要重拍：每个文件夹记下当时的设定
const stamp = (s) => { const { name, ...look } = s; return JSON.stringify(look); };
const todo = [];
for (const s of film.shots) {
  if (only && !only.includes(s.name)) continue;
  const dir = path.join(outDir, s.name), mark = path.join(dir, 'shot.json');
  if (flag('force') || !fs.existsSync(mark) || fs.readFileSync(mark, 'utf8') !== stamp(s)) fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(mark, stamp(s));
  if (frames(s).some((i) => !fs.existsSync(file(s, i)))) todo.push(s);
}
const others = () => Number(execFileSync('powershell', ['-NoProfile', '-Command', "@(Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | Where-Object { $_.CommandLine -match 'headless|remote-debugging-port' }).Count"]).toString().trim());

async function session(map, shots) {
  for (let i = 0; others(); i++) { if (i > 120) throw new Error('等了两小时，还有别的 Chrome 在跑'); console.log('别的 Chrome 在跑，等 60 秒'); await sleep(60_000); }
  const began = Date.now(), dir = fs.mkdtempSync(path.join(outDir, 'chr-'));
  const app = (await import(pathToFileURL(path.join(repo, 'server/main.js')))).start({ PORT: String(P), HOST: '127.0.0.1', ADMIN_PORT: 'off', QUIET: '1', DATA_DIR: dir + '/data' });
  const chr = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--use-angle=d3d11', '--no-first-run', '--window-size=540,960', '--remote-debugging-port=' + C, '--user-data-dir=' + dir, 'about:blank'], { stdio: 'ignore' });
  try {
    let t; for (let i = 0; i < 60 && !t; i++) { await sleep(300); try { t = (await (await fetch(`http://127.0.0.1:${C}/json`)).json()).find((x) => x.type === 'page'); } catch {} }
    const ws = new WebSocket(t.webSocketDebuggerUrl, { maxPayload: 1e9 }); await new Promise((r) => ws.once('open', r));
    let id = 0; const wait = new Map(), errs = [];
    ws.on('message', (d) => { const m = JSON.parse(d); if (m.id) { wait.get(m.id)?.(m.result ?? m.error); wait.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description); });
    const send = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
    const until = async (e, s = 45) => { for (const stop = Date.now() + s * 1000; Date.now() < stop; await sleep(250)) if (await ev(`!!(${e})`)) return; throw new Error('等不到：' + e); };
    const [w, h] = draft ? [360, 640] : film.size;
    await send('Runtime.enable'); await send('Page.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: fs.readFileSync(path.join(here, 'shim.js'), 'utf8') });
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1.5, mobile: false }); // 画大 1.5 倍再缩小，边缘干净
    await send('Page.navigate', { url: `http://127.0.0.1:${P}/?enter&debug&lang=zh` });
    await until(`window.__js&&__js.S.status==='live'`, 60);
    if (map !== 'nalanda') { // 直接从入寺处换图：在这台本机服务器放一个临时入口，照样是服务器的 go
      const p = app.room.people.get(await ev('__js.S.me')), objects = app.room.maps.nalanda.world.objects;
      objects.test = { x: p.dx, z: p.dz, reach: 5, to: map }; p.last.go = 0; await ev(`__js.send({t:'go',map:'${map}'})`); await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 30); delete objects.test;
    }
    await ev('__js.scene.ready.then(()=>1)'); await sleep(map === 'mountain' ? 15_000 : 1500);
    console.log(map, '准备好', Date.now() - began, 'ms');
    let last = null;
    for (const s of shots) {
      const left = frames(s); if (left.every((i) => fs.existsSync(file(s, i)))) continue; // 拍到一半断掉的整个重拍，水和光才接得上
      if (last && Date.now() - began + last * left.length > BUDGET) break;
      const t0 = Date.now(), info = await ev(`__cap.start(${JSON.stringify(s)},${w},${h},${film.hour ?? 10})`);
      if (info.people !== 1 || info.placeholder) throw new Error('画面不对：' + JSON.stringify(info)); // 只能有连线的这一个小和尚
      const n = count(s);
      for (let i = 0; i < n; i++) {
        const u = n > 1 ? i / (n - 1) : 0;
        if (left.includes(i)) fs.writeFileSync(file(s, i), Buffer.from(await ev(`__cap.grab(${u})`), 'base64')); else await ev(`__cap.step(${u})`);
      }
      last = (Date.now() - t0) / left.length; console.log(s.name, left.length, '格', Math.round(last), 'ms/格', JSON.stringify(info));
    }
    if (errs.length) console.log('页面错误', errs.slice(0, 4));
    await send('Browser.close');
  } finally { await sleep(500); chr.kill(); await app.stop(); await sleep(800); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} console.log('Chrome 开了', Math.round((Date.now() - began) / 1000), '秒，已关'); }
}

if (argv.includes('--one')) await session(todo[0].map, todo.filter((s) => s.map === todo[0].map));
else for (let guard = 0, fails = 0; guard < 80; guard++) { // 每次另开一个 node：服务器和 Chrome 都从头来
  const next = film.shots.filter((s) => todo.includes(s) && frames(s).some((i) => !fs.existsSync(file(s, i)))); if (!next.length) { console.log('都拍好了'); break; }
  try { execFileSync(process.execPath, [fileURLToPath(import.meta.url), listFile, outDir, '--one', '--shots', next.map((s) => s.name).join(','), ...(draft ? ['--draft'] : [])], { stdio: 'inherit' }); fails = 0; }
  catch (e) { if (++fails > 3) throw e; console.log('这一次没拍成（多半是和别人同时开），等一下再来'); }
  await sleep(REST); // 让排队的人先用
}
