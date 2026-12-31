// 走路时停不停（#783）：走同一条路，每一格隔多久；停的那一格之前显卡收到什么（编译、贴图、几何）、主线程忙不忙。
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh&hour=12&go=trayastrimsa" <out.png> "__js.S.status==='live'" 60 scripts/shots/walk-stall.mjs [go=naga,yama] [ask=0,500,1300 每条路照几种问法各走一遍] [times=2] [phone] [bare 每一遍先关掉高精度件走一次] [prof 停的那一格主线程在做什么] ；go 里重复写同一个地方就是重新载入再走
// ask：走的时候每隔几毫秒从外面问一次页面走到没有；0 是完全不问（页面自己等走到）。问不问都会停，不是问出来的
// 约 490 毫秒、每半分钟左右一次的停，是萤幕关着才有的（卡在 Chrome 合成网页的 FinishPaintRenderPass，几乎不用 CPU，站着也停，开窗口、关毛玻璃都一样）：2026-12-31 停的那几次都在 Windows 待机里量的，萤幕亮着走 8 遍一次都没有。shot.mjs 开头会说萤幕是不是关着；关着时只看主线程那一栏
// 停的那一格：主线程在做什么（函数自己用的毫秒，多的在前）。全是 (idle) 就是主线程闲着、在等合成
function busy(profile, base, from, to) {
  const name = new Map(profile.nodes.map((n) => [n.id, `${n.callFrame.functionName || '(匿名)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`])), sum = new Map(); let t = profile.startTime;
  for (let i = 0; i < profile.samples.length; i++) { t += profile.timeDeltas[i]; const at = base + (t - profile.startTime) / 1000; if (at >= from && at <= to) sum.set(profile.samples[i], (sum.get(profile.samples[i]) ?? 0) + (profile.timeDeltas[i + 1] ?? 0) / 1000); }
  const by = new Map(); for (const [id, ms] of sum) by.set(name.get(id), (by.get(name.get(id)) ?? 0) + ms); return [...by].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => `${k} ${v.toFixed(0)}`).join('，');
}
const ROUTES = {
  trayastrimsa: [[[170, 48], [224, 48], -1.57], [[-104, -104], [-158, -154], .78], [[0, 90], [0, 20], 0]], naga: [[[0, -152], [0, -201], 0]], yama: [[[16, -92], [24, -148], 0]],
  tushita: [[[30, 22], [30, -22], 0]], sumeru: [[[0, 28], [0, -40], 0]], nirmanarati: [[[-12, -36], [-12, -79], 0], [[84, 122], [60, 90], .6]], paranirmita: [] };
const PAGE = `(()=>{ if(window.__stall)return; const r=__js.scene.renderer,g=r.getContext(),log={frames:[],on:false},n={prog:0,tex:0,texKB:0,buf:0,bufKB:0,names:[]}; window.__stall=log;
  const size=(a)=>{for(let i=a.length-1;i>=0;i--){const v=a[i];if(v?.byteLength)return v.byteLength;if(v?.width&&v?.height)return v.width*v.height*4;}return 0;}, hook=(k,f)=>{const was=g[k];if(was)g[k]=function(...a){f(a);return was.apply(g,a);};};
  hook('linkProgram',()=>{n.prog++;}); for(const k of ['texImage2D','texSubImage2D','texImage3D','texSubImage3D','compressedTexImage2D','compressedTexSubImage2D','texStorage2D','generateMipmap'])hook(k,(a)=>{n.tex++;n.texKB+=size(a)/1024;}); for(const k of ['bufferData','bufferSubData'])hook(k,(a)=>{const s=a[4]?a[4]*(a[2]?.BYTES_PER_ELEMENT??1):size(a);n.buf++;n.bufKB+=s/1024;});
  let last=0,beat=performance.now(),worst=0; setInterval(()=>{const t=performance.now();worst=Math.max(worst,t-beat);beat=t;},4); // 心跳：主线程有没有空
  const me=__js.scene.debug.me,seen=new WeakSet(); const f=(t)=>{requestAnimationFrame(f);const a=performance.now();if(log.on){const q=me(),i=r.info;log.frames.push([t,last?t-last:0,Math.round(q.x),Math.round(q.z),n.prog,n.tex,Math.round(n.texKB),n.buf,Math.round(n.bufKB),Math.round(worst),i.programs?.length??0,i.memory.geometries,i.memory.textures,i.render.calls,Math.round(a-t)]);}last=t;worst=0;n.prog=n.tex=n.texKB=n.buf=n.bufKB=0;}; requestAnimationFrame(f);
  log.long=[]; new PerformanceObserver(l=>{for(const e of l.getEntries())log.long.push([Math.round(e.startTime),Math.round(e.duration)]);}).observe({entryTypes:['longtask']});
  log.walk=(x,z,wait)=>{log.frames=[];log.long=[];log.on=true;last=0;__js.walker.to({x,z},null,()=>{});const done=()=>{const q=me();return Math.hypot(q.x-x,q.z-z)<.6;};return wait?new Promise(ok=>{const t0=performance.now(),k=setInterval(()=>{if(done()||performance.now()-t0>60000){clearInterval(k);log.on=false;ok(1);}},50);}):1;}; log.done=(x,z)=>{const q=me();if(Math.hypot(q.x-x,q.z-z)<.6){log.on=false;return true;}return false;};
})()`;
export default async function ({ app, ev, send, until, sleep, args }) {
  const pick = (k, d) => args.find((a) => a.startsWith(k + '='))?.slice(k.length + 1) ?? d, asks = pick('ask', '0').split(',').map(Number), times = +pick('times', '1'), first = await ev("__js.S.map??'nalanda'"), url = await ev('location.href'), maps = [first, ...pick('go', '').split(',').filter(Boolean)];
  if (!process.env.WINDOW) await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }); let me = await ev('__js.S.me');
  for (const low of args.includes('phone') ? [false, true] : [false]) for (const [nth, map] of maps.entries()) {
    if (nth || low) { await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: low ? 4 : 8 }); await send('Page.navigate', { url: url.replace(/([?&#]go=)[^&]*/, '$1' + map) }); await sleep(3000); await until("window.__js?.S?.status==='live'", 60); me = await ev('__js.S.me'); }
    await until('!!__js.scene?.debug?.times?.all', 100); await sleep(2500); await ev(PAGE); await ev(`__js.scene.renderer.info.autoReset!==undefined`);
    for (const [k, [from, to, yaw]] of ROUTES[map].entries()) for (let t = 0; t < times; t++) for (const ask of asks) for (const bare of args.includes('bare') ? [true, false] : [false]) {
      Object.assign(app.room.people.get(me), { x: from[0], z: from[1], dx: from[0], dz: from[1], mt: Date.now() });
      await ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),{x:${from[0]},z:${from[1]},dx:${from[0]},dz:${from[1]},mt:Date.now()});Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:.1,dist:6.6})})()`); await sleep(2500);
      await ev(`(()=>{const h=__js.scene.debug.heroes;if(h){h.__was??=h.update;h.update=${bare}?()=>{}:h.__was;}})()`); let base = 0, profile = null; if (args.includes('prof')) { await send('Profiler.enable'); await send('Profiler.setSamplingInterval', { interval: 1000 }); await send('Profiler.start'); base = await ev('performance.now()'); }
      const [x, z] = to; if (!ask) await ev(`__stall.walk(${x},${z},true)`); else { await ev(`__stall.walk(${x},${z},false)`); for (let i = 0; i < 60000 / ask; i++) { await sleep(ask); if (await ev(`__stall.done(${x},${z})`)) break; } await ev('__stall.on=false'); }
      if (base) ({ profile } = await send('Profiler.stop'));
      const { frames, long } = await ev('({frames:__stall.frames,long:__stall.long})'), gaps = frames.map((f) => f[1]).slice(1).sort((a, b) => a - b), bad = frames.map((f, i) => [f, i]).filter(([f, i]) => i && f[1] > 34);
      console.log(`${low ? '手机' : '电脑'} ${map} 第 ${k + 1} 条 第 ${t + 1} 遍 ${ask ? `每 ${ask} 毫秒问一次` : '不问'}${bare ? ' 关掉高精度件' : ''}：${gaps.length} 格，中间 ${gaps[gaps.length >> 1]?.toFixed(1)}，九成九 ${gaps[Math.floor(gaps.length * .99)]?.toFixed(1)}，最长 ${gaps.at(-1)?.toFixed(0)}；超过 50 的 ${gaps.filter((v) => v > 50).length} 格；主线程长任务 ${long.map((l) => l[1]).join('、') || '没有'}`);
      for (const [f, i] of bad.sort((a, b) => b[0][1] - a[0][1]).slice(0, 6)) { const near = frames.slice(Math.max(0, i - 3), i + 1).map((q) => `编${q[4]} 贴${q[5]}/${q[6]}KB 几何${q[7]}/${q[8]}KB 画${q[13]}`); console.log(`   停 ${f[1].toFixed(0)}：第 ${((f[0] - frames[0][0]) / 1000).toFixed(1)} 秒，在 ${f[2]},${f[3]}，这中间心跳最长隔 ${f[9]}；前三格和这一格：${near.join('｜')}`); if (profile) console.log('      主线程：' + busy(profile, base, f[0] - f[1], f[0])); }
    }
  }
}
