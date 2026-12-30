// 换图时主线程被什么占住、连线有没有断（#758）：一趟走完各处，每处报多久到、最长的几段（建几何等程序 / 着色器 / 贴图 / 顶点 / 绘制 / 回读 / canvas）
//   node scripts/shot.mjs <repo> "debug" <out.png> "1" 5 scripts/shots/stall.mjs <high|low> [地图,地图…] [slow：照正式网站的网路，往返 270 毫秒、每秒 1.5 MB] [slow1：只有第一处照正式网站] [stay=秒：先在那烂陀寺站一会儿] [shots：每处留一张图] [profile=档名：连程序花在哪里一起存下来] [cap=90：走到第几秒就不再去下一处] [block=33：最后占住主线程 33 秒]
// early：刚看得到地面时也拍一张（会占一点时间，量数字时不要开）
// 只有电脑，没有真手机：low 是同一台电脑上开手机画质
const ALL = 'mountain,sumeru,trayastrimsa,yama,tushita,nirmanarati,naga,bamboo,jeta,gijjhakuta,foguang,samye,jingshansong,mogao';
const probe = (cores) => `(()=>{
  Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>${cores}});
  const L=window.__stall={frames:[],names:new Map(),long:[],calls:[],status:[],sock:[]};
  new PerformanceObserver(l=>{for(const e of l.getEntries())L.long.push([e.startTime,e.duration])}).observe({entryTypes:['longtask']});
  const wrap=(proto,cat,test)=>{for(const k of Object.getOwnPropertyNames(proto)){if(!test.test(k))continue;const d=Object.getOwnPropertyDescriptor(proto,k);if(typeof d.value!=='function')continue;const f=d.value;proto[k]=function(...a){const t=performance.now();try{return f.apply(this,a)}finally{const u=performance.now()-t;if(u>.4)L.calls.push([t,u,cat])}}}};
  const G=WebGL2RenderingContext.prototype;
  wrap(G,'着色器',/^(compileShader|linkProgram|getProgramParameter|getShaderParameter|getProgramInfoLog|getShaderInfoLog|getActive|getUniformLocation|getAttribLocation|useProgram)/);
  wrap(G,'传贴图',/^(tex(Sub)?Image|texStorage|compressedTex|generateMipmap)/);wrap(G,'传顶点',/^buffer(Sub)?Data/);wrap(G,'绘制',/^(draw|clear)/);wrap(G,'回读',/^(readPixels|getBufferSubData|finish|clientWaitSync)/);
  wrap(CanvasRenderingContext2D.prototype,'canvas',/^(fill|stroke|drawImage|getImageData|putImageData|createImageData)/);
  const src=new WeakMap(),sh=G.shaderSource,at=G.attachShader;G.shaderSource=function(s,t){src.set(s,(/#define SHADER_NAME (\\S+)/.exec(t)||[])[1]);return sh.call(this,s,t)};G.attachShader=function(p,s){if(src.get(s))src.set(p,src.get(s));return at.call(this,p,s)};
  for(const n of ['getProgramParameter','getProgramInfoLog']){const g=G[n];G[n]=function(p,k){const t=performance.now(),v=g.call(this,p,k),u=performance.now()-t;if(u>40)L.calls.push([t,.01,'@'+n.slice(10)+(k?k.toString(16):'')+' '+Math.round(u)]);return v}}
  // 每个着色器从送去编译到好要多久（并排编译，时间会重叠）
  L.progs=new Map();const lk=G.linkProgram;G.linkProgram=function(p){L.progs.set(p,{at:performance.now(),ok:0});return lk.call(this,p)};const pp=G.getProgramParameter;G.getProgramParameter=function(p,k){const v=pp.call(this,p,k);if(k===0x91B1&&v){const o=L.progs.get(p);if(o&&!o.ok)o.ok=performance.now()}return v};
  const tick=t=>{L.frames.push(performance.now());requestAnimationFrame(tick)};requestAnimationFrame(tick);
  const W=window.WebSocket;window.WebSocket=class extends W{constructor(...a){super(...a);const n=performance.now();for(const k of['open','close'])this.addEventListener(k,e=>L.sock.push([k,Math.round(performance.now()),e.code]))}};
  let was;setInterval(()=>{const s=window.__js?.S;if(!s)return;const k=s.map+' '+s.status;if(k!==was){was=k;L.status.push([Math.round(performance.now()),k])}},20);
})()`;
const REPORT = (from) => `(()=>{const L=__stall,f=${from};const rows=L.long.filter(l=>l[0]+l[1]>f).map(([t,d])=>{const by={};let known=0;for(const [a,u,c] of L.calls)if(a>=t-1&&a<t+d){by[c]=(by[c]||0)+u;known+=u}by['程序']=Math.max(0,d-known);return[Math.round(t-f),Math.round(d),Object.entries(by).sort((a,b)=>b[1]-a[1]).filter(x=>x[1]>8||x[0][0]==='@').map(([c,u])=>c[0]==='@'?c:c+' '+Math.round(u)).join(' ')]});
  const sum={};for(const [a,u,c] of L.calls)if(a>=f&&c[0]!=='@')sum[c]=Math.round((sum[c]||0)+u);
  return JSON.stringify({n:rows.length,over:rows.filter(r=>r[1]>200).length,top:rows.sort((a,b)=>b[1]-a[1]).slice(0,5),sum,status:L.status.filter(s=>s[0]>=f-30).map(s=>[Math.round(s[0]-f),s[1]]),close:L.sock.filter(s=>s[0]==='close'&&s[1]>=f)})})()`;
// 哪几个着色器最久：名字从 three 的清单里找
const PROGS = (from) => `(()=>{const r=__js.scene.renderer,f=${from};if(!r)return[];return r.info.programs.map(p=>{const o=__stall.progs.get(p.program);return o&&o.at>=f&&o.ok?[Math.round(o.at-f),Math.round(o.ok-o.at),(p.name||p.type||'')+' '+p.cacheKey.split(',').slice(-1)[0].slice(-46)]:null}).filter(Boolean).sort((a,b)=>b[1]-a[1])})()`;
// 看得到地面、全部到齐（realm.js、mountain.js、index.js 的 debug.times）
const TIMES = `(()=>{const t=__js.scene.debug?.times;return t?{...t}:null})()`;
// 一看得到地面就往旁边走两米：人在画面里真的动了才算「能走」
const WALK = (from) => `(()=>{const W=window.__walk={from:${from},at:0};let tried=0,home=null;const dirs=[[0,-2],[0,2],[2,0],[-2,0]];const go=()=>{const p=__js.S.people.get(__js.S.me);if(!p||tried>3)return;home??=[p.x,p.z];const d=dirs[tried++];__js.walker.to({x:home[0]+d[0],z:home[1]+d[1]},null,go)};const id=setInterval(()=>{const t=__js.scene.debug?.times;if(!t||!t.ground||t.ground<W.from)return;if(!tried)go();const m=__js.scene.debug.me?.();if(!m)return;W.m0??=[m.x,m.z];if(!W.at&&Math.hypot(m.x-W.m0[0],m.z-W.m0[1])>.15){W.at=performance.now();clearInterval(id)}},40)})()`;
const WALKED = `Math.round(__walk.at?__walk.at-__walk.from:-1)`;
// 稳定出帧：从这一刻起两秒以内每一格都不超过 120 毫秒
const STEADY = (from) => `(()=>{const a=__stall.frames.filter(t=>t>=${from});let s=0;for(let i=1;i<a.length;i++){if(a[i]-a[i-1]>120)s=i;if(a[i]-a[s]>2000)return Math.round(a[s]-${from})}return null})()`;
const line = (name, ready, r, steady = '-') => console.log(name.padEnd(13), '好了', String(ready).padStart(6), '稳定出帧', steady, '最长', r.top[0]?.[1] ?? 0, '超过200的', r.over, '段 |', r.top.map((t) => `${t[0]}起 ${t[1]}（${t[2]}）`).join('；'), '| 合计', JSON.stringify(r.sum), '|', r.status.map((s) => s.join(' ')).join(' → '), r.close.length ? '断线 ' + JSON.stringify(r.close) : '');

// then=low:sumeru：同一个浏览器里接着用另一种画质重新进来，再走这几处
export default async function (kit) { const then = kit.args.find((a) => a.startsWith('then=')), args = kit.args.filter((a) => a !== then); await walk({ ...kit, args }); if (then) { const [tier, maps] = then.slice(5).split(':'); console.log('—— 换成', tier); await walk({ ...kit, args: [tier, maps, 'again', ...args.filter((a) => a === 'shots' || a.startsWith('cap='))] }); } }
async function walk({ app, ev, send, until, shot, sleep, port, args: [tier = 'low', ...more] }) {
  const block = +(more.find((a) => a.startsWith('block='))?.slice(6) || 0), slow1 = more.includes('slow1'), slow = slow1 || more.includes('slow'), shots = more.includes('shots'), stay = +(more.find((a) => a.startsWith('stay='))?.slice(5) || 0), save = more.find((a) => a.startsWith('profile='))?.slice(8), maps = (more.find((a) => !['slow', 'slow1', 'shots', 'early', 'again'].includes(a) && !a.includes('=')) || ALL).split(',').filter((m) => m !== '-');
  if (walk.probe) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: walk.probe }); walk.probe = (await send('Page.addScriptToEvaluateOnNewDocument', { source: probe(tier === 'low' ? 4 : 8) }))?.identifier; const mark = tier === 'low' ? '-low' : '';
  if (slow) { await send('Network.setCacheDisabled', { cacheDisabled: true }); await send('Network.emulateNetworkConditions', { offline: false, latency: 270, downloadThroughput: 1.5e6, uploadThroughput: 1e6 }); }
  if (save) { await send('Profiler.enable'); await send('Profiler.setSamplingInterval', { interval: 1000 }); await send('Profiler.start'); }
  const hard = Date.now() + (more.includes('again') ? 45000 : 65000); await send('Page.navigate', { url: `http://127.0.0.1:${port}/?enter&debug` }); await sleep(500); await until(`__js.S.status==='live'`, 60); await ev(WALK(0)); for (let i = 0; i < 30; i++) { const t = await ev(TIMES); if (!t || t.all && await ev('__walk.at')) break; await sleep(400); } { const t = await ev(TIMES); console.log('nalanda 进门 看得到地面', t?.ground, '能走', await ev(WALKED), '全部到齐', t?.all, '| 着色器', JSON.stringify((await ev(PROGS(0))).slice(0, 12))); }
  line('nalanda', await ev('Math.round(performance.now())'), JSON.parse(await ev(REPORT(0))));
  if (stay) { await sleep(stay * 1000); line('那烂陀寺停留', stay, JSON.parse(await ev(REPORT(0)))); }
  if (shots) await shot('nalanda' + mark);
  const room = app.room, me = await ev('__js.S.me'), p = () => room.people.get(me);
  const stop = Date.now() + 1000 * +(more.find((a) => a.startsWith('cap='))?.slice(4) || 90); // 一次开浏览器不超过两分钟
  for (const map of maps) {
    if (Date.now() > stop) { console.log(map, '时间到了，没有量'); continue; }
    try {
      const w = room.maps[p().map ?? 'nalanda'].world, q = room.where(me), had = Object.entries(w.objects).find(([, o]) => o.to === map); if (had) delete w.objects[had[0]]; w.objects.test = { x: q.x, z: q.z, reach: 5, to: map }; p().last.go = 0;
      const from = await ev(`(()=>{const t=performance.now();__js.send({t:'go',map:'${map}'});return t})()`); await until(`__js.S.map==='${map}'`, 60); await ev(WALK(from)); await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 60); delete w.objects.test; if (had) w.objects[had[0]] = had[1];
      const ready = await ev(`(async()=>{await __js.scene.ready;return Math.round(performance.now()-${from})})()`); if (more.includes('early')) await shot(map + '-early'); let steady = null; for (let i = 0; i < 20 && steady === null && Date.now() < hard; i++) { await sleep(700); steady = await ev(STEADY(`(${from}+${ready})`)); }
      let times = null; for (let i = 0; i < 80 && Date.now() < hard; i++) { times = await ev(TIMES); if (!times || times.all) break; await sleep(500); }
      const q2 = await ev(`(()=>{const p=__js.S.people.get(__js.S.me);return [p.x,p.z]})()`), rel = (k) => (times?.[k] ? Math.round(times[k] - from) : '没有');
      console.log(map.padEnd(13), '天地建好', rel('built'), '看得到地面', rel('ground'), '能走', await ev(WALKED), '全部到齐', rel('all'), '| 着色器', JSON.stringify((await ev(PROGS(from))).slice(0, 14)), '站在', q2.join());
      line(map, ready, JSON.parse(await ev(REPORT(from))), steady === null ? '14 秒内没有' : `+${steady}`); if (shots) await shot(map + mark); if (await ev('__js.scene.debug?.placeholder===true')) console.log('！', map, '没有建起来，画的是顶替的方块，数字不算');
      if (slow1 && map === maps[0]) await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    } catch (e) { console.log(map, '失败', e.message, await ev('JSON.stringify([__stall.status.slice(-4),__stall.sock])')); }
  }
  if (save) { const { profile } = await send('Profiler.stop'); (await import('node:fs')).writeFileSync(save, JSON.stringify({ profile, long: await ev('JSON.stringify(__stall.long)'), origin: await ev('performance.timeOrigin') })); }
  if (block) {
    const from = await ev('performance.now()'); console.log('占住主线程', block, '秒'); await ev(`(()=>{const e=performance.now()+${block * 1000};while(performance.now()<e);})()`);
    console.log('  服务器还认得这个人在线：', JSON.stringify({ away: p()?.away, gone: p()?.gone, on: room.online?.(me) })); await sleep(2500); const r = JSON.parse(await ev(REPORT(from))); console.log('  状态', JSON.stringify(r.status), '断线', JSON.stringify(r.close));
  }
}
