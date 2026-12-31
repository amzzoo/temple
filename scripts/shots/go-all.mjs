// 每一处都用 ?go= 直接打开，拍「刚看到地面」「全部到齐」；再看小份人物换成整份的前后，和限速时须弥山怎么一批一批出来（#758）。一趟约 6 分钟
//   MAX_PER_IP=100 node scripts/shot.mjs <repo> "enter&debug&lang=zh&hour=12" <out.png> "__js.S.status==='live'" 40 scripts/shots/go-all.mjs [地图,地图… | all | swap | slow]（地图@22 是夜里，地图~low 是手机画质）
const ALL = 'nalanda mountain bamboo jeta gijjhakuta foguang samye jingshansong mogao songyue songyue~low sanchi sanchi~low ajanta ajanta~low toshodaiji toshodaiji~low borobudur borobudur~low thaiforest thaiforest~low vimalakirti vimalakirti~low sumeru naga trayastrimsa yama tushita nirmanarati paranirmita nalanda@22 mountain@22 bamboo@22'.split(' ');
export default async function ({ app, ev, send, until, shot, sleep, port, args: [only] }) {
  const T0 = Date.now(), hard = T0 + 440000, held = new Map(), was = app.server.listeners('request'); // 扣住几个档，放行才送
  app.server.removeAllListeners('request'); app.server.on('request', (q, s) => { const pass = () => was.forEach((f) => f.call(app.server, q, s)), k = [...held.keys()].find((n) => q.url.includes(n)); k ? held.get(k).push(pass) : pass(); });
  const free = (k) => { const l = held.get(k) || []; held.delete(k); l.forEach((f) => f()); };
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__w=[];for(const k of ['warn','error']){const c=console[k];console[k]=(...a)=>{__w.push(a.map(x=>x?.message||String(x)).join(' ').slice(0,160));c(...a)}}" });
  const open = async (map, hour = 12) => { await ev('window.__old=1;sessionStorage.clear()'); /* 每次都是新来的人，不受换图冷却、礼拜管 */ await send('Page.navigate', { url: `http://127.0.0.1:${port}/?enter&debug&lang=zh&hour=${hour}&go=${map}` }); await until(`!window.__old&&window.__js?.S.status==='live'&&__js.S.map==='${map}'&&__js.scene.debug?.times?.ground>0`, 25); };
  const warn = async () => { const w = (await ev('__w')).filter((x) => !/X4122|X4000/.test(x)); return w.length ? ' 警告 ' + JSON.stringify(w.slice(0, 3)) : ''; };
  async function place(name) {
    const [where, hour] = name.split('@'), [map, low] = where.split('~'), tag = map + (hour ? '-night' : low ? '-phone' : ''); if (Date.now() > hard) return console.log(tag, '时间到了，没有拍');
    if (low) { await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 1, mobile: true }); }
    try { await open(map, hour); await sleep(250); await shot(tag + '-a'); await until('__js.scene.debug.times.all>0', 40); await sleep(800); await shot(tag + '-b'); console.log(tag.padEnd(16), await ev(`(()=>{const t=__js.scene.debug.times;return '看得到地面 '+t.ground+' 全部到齐 '+t.all+(__js.scene.debug.placeholder?' ！方块':'')})()`), await warn()); } catch (e) { console.log(tag, '失败', e.message, await ev(`JSON.stringify([location.href,window.__js&&[__js.S.status,__js.S.map,__js.scene?.debug?.times,__js.scene?.debug?.arrivals?.()],window.__w,document.querySelector('#banner')?.textContent,document.querySelector('#introLoadLabel')?.textContent,window.__old])`)); await shot(tag + '-fail'); }
    if (low) { await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 8 }); await send('Emulation.clearDeviceMetricsOverride'); }
  }
  const part = () => ev('__js.scene.debug.visitors().part'), near = () => ev('__js.scene.debug.visitors().near.join()');
  async function swap(pose, start) {
    for (const k of ['monk-acts.bin', 'monk-vat.bin']) held.set(k, []); await open('yama'); await until('__js.scene.debug.times.all>0', 40); await ev('__js.scene.debug.cam.dist=3.2'); await ev(start); await sleep(pose === 'worship' ? 1800 : 2200);
    for (const [next, k] of [['acts', 'monk-acts.bin'], ['whole', 'monk-vat.bin']]) { const from = await part(); await shot(`swap-${pose}-${next}-0`); free(k); await until(`__js.scene.debug.visitors().part==='${next}'`, 20); await shot(`swap-${pose}-${next}-1`); await sleep(250); await shot(`swap-${pose}-${next}-2`); console.log('换', pose, from, '→', await part(), '画着', await near(), await warn()); await sleep(900); }
  }
  async function slow() { // 照正式网站的速度，每 1.2 秒一张
    await send('Network.setCacheDisabled', { cacheDisabled: true }); await send('Network.emulateNetworkConditions', { offline: false, latency: 200, downloadThroughput: 170000, uploadThroughput: 5e5 });
    try { await open('sumeru'); let n = 0; for (let t = 0; t < 22 && !await ev('__js.scene.debug.times.all>0'); t++) { await shot('slow-' + String(n++).padStart(2, '0')); console.log('slow', n - 1, await ev('Math.round(performance.now())'), await ev('JSON.stringify(__js.scene.debug.arrivals?.())')); await sleep(900); } await sleep(800); await shot('slow-end'); console.log('须弥山限速', await ev('JSON.stringify(__js.scene.debug.times)'), await warn()); }
    finally { await send('Network.setCacheDisabled', { cacheDisabled: false }); await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); }
  }
  const walk = `(()=>{const p=__js.S.people.get(__js.S.me);__js.walker.to({x:p.x,z:p.z-24})})()`;
  if (!only || only === 'swap') { await swap('walk', walk); await swap('sit', `__js.send({t:'state',sitting:true,mins:5})`); await swap('worship', `document.querySelector('[data-act="worship"]')?.click()`); }
  if (!only || only === 'slow') await slow();
  if (!only || only === 'all') for (const m of ALL) await place(m); else if (!['swap', 'slow'].includes(only)) for (const m of only.split(',')) await place(m);
  console.log('用了', Math.round((Date.now() - T0) / 1000), '秒');
}
