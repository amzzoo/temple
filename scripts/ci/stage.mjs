// GitHub 主机上开台（docs/ci-shots.md）：起某个工作树的服务器，开一个没有显卡的 Chrome，把时间停住、一格一格走。
// 本机不要跑这个：本机拍图用 scripts/shot.mjs（#683 同时只能开一个 Chrome）。
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const COMMON = ['--headless=new', '--no-first-run', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--disable-background-timer-throttling', '--window-size=1280,900'];
export const GL = { // 三种软件画法，SwiftShader 和本机最像、不用装东西；lavapipe（Mesa）快 2–4 倍，但用 fwidth 画的细线有点状锯齿
  swiftshader: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  llvmpipe: ['--use-gl=angle', '--use-angle=gl-egl'],
  lavapipe: ['--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface'],
};
// 注进页面：平常时间照走；__ci.freeze() 以后停住，__ci.step(n) 每格前进 1/30 秒。软件画一格要零点几秒，网站以为电脑太慢就会自己降画质，所以东西一到齐就停住。停住时日期也固定，比丘走到哪里每次都一样，两次拍的可以直接相减
const CLOCK = `(()=>{const now0=performance.now.bind(performance),D=Date,raf=requestAnimationFrame.bind(window);let cold=false,perf=0,date=0,id=0,q=new Map();
performance.now=()=>cold?perf:now0();const now=()=>cold?date:D.now();window.Date=class extends D{constructor(...a){if(a.length)super(...a);else super(now())}static now(){return now()}};
const flush=(t)=>{const l=q;q=new Map();for(const f of l.values())try{f(t)}catch(e){console.error(e)}};
window.requestAnimationFrame=(f)=>{q.set(++id,f);if(!cold)raf(()=>{if(!cold&&q.size)flush(now0())});return id};window.cancelAnimationFrame=(n)=>q.delete(n);
window.__ci={freeze(){if(cold)return;perf=now0();date=HOUR;cold=true},step(n=1,draw=n){const t=now0();for(let i=0;i<n;i++){this.dry=n-i>draw;perf+=1000/30;date+=1000/30;flush(perf)}this.dry=false;const c=__js.scene.renderer.getContext();c.readPixels(0,0,1,1,c.RGBA,c.UNSIGNED_BYTE,new Uint8Array(4));return (now0()-t)/n},
hook(){const r=__js.scene.renderer;if(r.__ci)return;r.__ci=true;const raw=r.render.bind(r);r.render=(s,c)=>{if(__ci.dry)return;const v=window.__view;if(v&&c.isPerspectiveCamera&&!r.getRenderTarget()){c.position.set(...v.eye);c.lookAt(...v.look);c.fov=v.fov??50;c.updateProjectionMatrix();c.updateMatrixWorld()}raw(s,c)}}};
const w=setInterval(()=>{const s=window.__js?.scene;if(!s?.debug||__js.S.status!=='live')return;clearInterval(w);Promise.resolve(s.ready).then(()=>s.complete).then(()=>{__ci.freeze();window.__cold=1})},50)})()`;

// 随机数也固定：几台机器分段拍同一个镜头，云、鱼要接得上
// js_effects_v1：有这一笔，网站就当访客自己选过画质，不会因为画得慢把分辨率和高精度件降下来（pace.js）；内容是 null，其他都照预设
const SEED = `(()=>{let a=20261230;window.__seed=()=>{a=20261230};try{localStorage.getItem('js_effects_v1')||localStorage.setItem('js_effects_v1','null')}catch{}Math.random=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})();`;

export async function onStage({ repo, map, hour = 12, phone = false, low = phone, query = '', gl = 'swiftshader', size: [w, h] = phone ? [390, 780] : [1280, 720], scale = 1, shim = null }, work) {
  const { WebSocket } = createRequire(path.join(repo, 'package.json'))('ws'), P = 3951, C = 9351, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chr-'));
  const app = (await import(pathToFileURL(path.join(repo, 'server/main.js')))).start({ PORT: String(P), HOST: '127.0.0.1', ADMIN_PORT: 'off', QUIET: '1', DATA_DIR: dir + '/data' });
  let r = 20261230; app.room.rand = () => (r = (r * 48271) % 2147483647) / 2147483647; // 访客的编号、衣色也固定：步伐从哪一步开始是照编号算的，几台机器要一样
  const log = fs.openSync(path.join(dir, 'chrome.log'), 'w'), chr = spawn(process.env.CHROME || 'google-chrome', [...COMMON, ...GL[gl], '--remote-debugging-port=' + C, '--user-data-dir=' + dir, 'about:blank'], { stdio: ['ignore', log, log] });
  try {
    let t; for (let i = 0; i < 100 && !t; i++) { await sleep(300); try { t = (await (await fetch(`http://127.0.0.1:${C}/json`)).json()).find((x) => x.type === 'page'); } catch {} }
    if (!t) throw new Error('Chrome 开不起来：' + fs.readFileSync(path.join(dir, 'chrome.log'), 'utf8').slice(-1500));
    const ws = new WebSocket(t.webSocketDebuggerUrl, { maxPayload: 1e9 }); await new Promise((r) => ws.once('open', r));
    let id = 0; const wait = new Map(), errs = [], open = new Map(), stat = { files: 0, bytes: 0 };
    ws.on('close', () => { for (const f of wait.values()) f({ exceptionDetails: { text: 'Chrome 中途关掉了' } }); });
    ws.on('message', (d) => { const m = JSON.parse(d), p = m.params; if (m.id) { wait.get(m.id)?.(m.result ?? { exceptionDetails: { text: JSON.stringify(m.error) } }); wait.delete(m.id); return; }
      if (m.method === 'Runtime.exceptionThrown') errs.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && (p.type === 'error' || p.type === 'warning')) errs.push(p.args.map((a) => a.value ?? a.description).join(' ').slice(0, 400));
      if (m.method === 'Network.requestWillBeSent' && /^http/.test(p.request.url) && !/worker\.js/.test(p.request.url)) open.set(p.requestId, p.request.url);
      if (m.method === 'Network.responseReceived' && p.response.status >= 400) errs.push(p.response.status + ' ' + p.response.url);
      if (m.method === 'Network.loadingFinished') { open.delete(p.requestId); stat.files++; stat.bytes += p.encodedDataLength; }
      if (m.method === 'Network.loadingFailed') open.delete(p.requestId); });
    const send = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
    const until = async (e, s) => { for (const stop = Date.now() + s * 1000; Date.now() < stop; await sleep(500)) if (await ev(`!!(${e})`)) return; throw new Error('等不到：' + e); };
    const size = (W, H, scale = 1, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: scale, mobile });
    await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: low ? 4 : 8 }); // 8 核以上是一般画质
    await send('Page.addScriptToEvaluateOnNewDocument', { source: SEED + (shim ?? CLOCK.replace('HOUR', Date.UTC(2026, 11, 30, hour - 8))) }); await size(w, h, scale, low);
    const t0 = Date.now(), sec = () => Math.round((Date.now() - t0) / 100) / 10;
    await send('Page.navigate', { url: `http://127.0.0.1:${P}/?enter&debug&lang=zh&hour=${hour}&go=${map}${query && '&' + new URLSearchParams(query)}` });
    await until(`window.__js?.S?.status==='live'&&__js.S.map==='${map}'`, 240); const live = sec(); await (shim ? ev('__js.scene.ready.then(()=>__js.scene.complete).then(()=>1)') : until('window.__cold', 300)); const all = sec();
    const gpu = await ev(`(()=>{const g=__js.scene.renderer.getContext();return {renderer:g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),texture:g.getParameter(g.MAX_TEXTURE_SIZE),samples:g.getParameter(g.MAX_SAMPLES),aa:g.getParameter(g.SAMPLES)}})()`);
    console.log(map, '画法', JSON.stringify(gpu), '入寺', live, '秒，到齐', all, '秒，下载', stat.files, '档', (stat.bytes / 1e6).toFixed(1), 'MB'); if (!shim) await ev('__ci.hook()');
    // 走 n 格（时间照走），每 15 格只真的画最后一格：软件画一格要一秒上下。每 15 格停一下让下载、解码进来；还有东西在下载、高精度件还在换就再走。最后连画两格，影子、反射都是新的
    const busy = async () => open.size || await ev(`!!__js.scene.debug.heroes?.state?.().some((h)=>h.state==='loading'||h.w.some((w)=>w>.01&&w<.99))`);
    const walk = async (n) => { for (let i = 0, extra = 0; i < n || (extra < 20 && await busy()); i += 15) { await ev('__ci.step(15,1)'); await sleep(200); if (i >= n) extra++; } if (open.size) { console.log('一直没有下载完，不等了：' + [...open.values()].map((u) => u.replace(/^http:..[^/]+/, '')).slice(0, 4).join(' ')); open.clear(); } return ev('__ci.step(2)'); };
    const me = await ev('__js.S.me'), put = async (x, z) => { Object.assign(app.room.people.get(me), { x, z, dx: x, dz: z, mt: Date.now() }); await ev(`Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()})`); };
    await work({ busy, ev, send, size, walk, put, errs, gpu, live, all, sec }); await Promise.race([send('Browser.close'), sleep(3000)]);
  } finally { chr.kill(); await app.stop(); }
}
