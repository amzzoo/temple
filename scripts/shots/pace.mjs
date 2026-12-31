// 画得慢时自动让步（pace.js，#783）在真画面里看：故意把每一格拖慢，看换高精度件、降两级分辨率、升回一级时有没有闪、跳，换的那一格多久。
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh&hour=12&go=trayastrimsa" <out.png> "__js.S.status==='live'&&__js.S.map==='trayastrimsa'" 60 scripts/shots/pace.mjs [x,z,yaw] [拖慢几毫秒]
// 每一格画完就缩小抄一份（同一个任务里抄，画布还在），换的前后几格存成一条；平常相邻两格差多少也印出来，比一比就知道有没有闪。
import fs from 'node:fs';
export const PAGE = `(()=>{
  const raw=window.requestAnimationFrame.bind(window), P=window.__pace={busy:0,marks:[],log:[],ring:[],last:0,after:0,errors:[]}, D=()=>window.__js.scene.debug, cv=window.__js.scene.renderer.domElement, render=window.__js.scene.renderer.render.bind(window.__js.scene.renderer);
  let drew=false; window.__js.scene.renderer.render=(...a)=>{drew=true;return render(...a);};
  const tiers=()=>(D().heroes?.state()??[]).filter(p=>p.on||p.shown).map(p=>p.key+p.tier+p.shown).join(' ');
  window.requestAnimationFrame=(cb)=>raw((t)=>{
    const s0=D()?.scale,h0=P.tier,a=performance.now(); drew=false; cb(t); const ms=performance.now()-a; if(!drew)return;
    try{ const s1=D()?.scale,h1=P.tier=tiers(), gap=t-P.last; P.last=t; const c=document.createElement('canvas'); c.width=480;c.height=270; c.getContext('2d').drawImage(cv,0,0,480,270);
      P.ring.push({c,t,gap,ms,scale:s1}); if(P.ring.length>9&&!P.after)P.ring.shift(); P.log.push([Math.round(t),+gap.toFixed(1),+ms.toFixed(1),s1]); if(P.log.length>4000)P.log.shift();
      if(s0!==s1||h0!==undefined&&h0!==h1){ P.marks.push({t:Math.round(t),what:s0!==s1?s0+'→'+s1:(h0||'无')+' ⇒ '+(h1||'无'),size:cv.width+'x'+cv.height,gap:+gap.toFixed(1),ms:+ms.toFixed(1),at:P.log.length-1}); if(s0!==s1){P.after=5;P.name=s0+'-'+s1;} }
      if(P.after&&--P.after===0){ (P.strips??=[]).push([P.name,P.ring.splice(0)]); } }catch(e){P.errors.push(String(e));}
    const end=performance.now()+P.busy; while(performance.now()<end); });
  P.take=()=>(P.strips??[]).splice(0).map(([name,f])=>{ const px=f.map(q=>q.c.getContext('2d').getImageData(0,0,480,270).data), mean=px.map(d=>{let n=0;for(let i=0;i<d.length;i+=4)n+=d[i]+d[i+1]+d[i+2];return +(n/(d.length/4*3)).toFixed(2);}), step=px.map((d,k)=>{if(!k)return 0;let n=0;const p=px[k-1];for(let i=0;i<d.length;i+=4)n+=Math.abs(d[i]-p[i])+Math.abs(d[i+1]-p[i+1])+Math.abs(d[i+2]-p[i+2]);return +(n/(d.length/4*3)).toFixed(2);});
    const o=document.createElement('canvas'); o.width=480*3;o.height=270*Math.ceil(f.length/3); f.forEach((q,k)=>o.getContext('2d').drawImage(q.c,k%3*480,Math.floor(k/3)*270)); return {name,scale:f.map(q=>q.scale),gap:f.map(q=>+q.gap.toFixed(1)),ms:f.map(q=>+q.ms.toFixed(1)),mean,step,pic:o.toDataURL('image/jpeg',.9)}; });
  return 'ok'; })()`;
export default async function ({ app, ev, send, until, shot, sleep, args: [spot = '13.1,90.3,1.05', busy = '55'] }) {
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }); await ev(`window.dispatchEvent(new Event('resize'))`);
  const me = await ev('__js.S.me'), [x, z, yaw] = spot.split(',').map(Number), p = app.room.people.get(me); Object.assign(p, { x, z, dx: x, dz: z, mt: Date.now() });
  await ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()});Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:.155,dist:6.6});})()`);
  await until('(()=>{const a=__js.scene.debug.arrivals?.();return !!a&&!a.held&&!a.waiting&&!a.swaps&&!!__js.scene.debug.times.all})()', 60); await sleep(5000);
  console.log('装上', await ev(PAGE), '设定', await ev(`localStorage.getItem('js_effects_v1')`), '画布', await ev('__js.scene.renderer.domElement.width')); await sleep(2500);
  const say = async (name) => { console.log(name, await ev(`(()=>{const l=__pace.log.slice(-40),m=(k)=>[...l].map(r=>r[k]).sort((a,b)=>a-b);const g=m(1),c=m(2);return '倍数 '+__js.scene.debug.scale+' 每格隔 中'+g[g.length>>1]+' 最长'+g.at(-1)+'，画一格 中'+c[c.length>>1]+' 最长'+c.at(-1)+'，高精度件 '+(__pace.tier||'无')})()`)); await shot(name); };
  await say('0-before'); await ev(`__pace.busy=${+busy}`); const t0 = Date.now(), wait = async (k, s) => { try { await until(`__js.scene.debug.scale===${k}`, s); return true; } catch { console.log('没有等到', k); return false; } };
  if (await wait(.92, 25)) { await sleep(700); await say('1-092'); if (await wait(.85, 12)) { await sleep(700); await say('2-085'); await sleep(5000); console.log('再慢也不低于', await ev('__js.scene.debug.scale')); await ev('__pace.busy=0'); { await sleep(1500); const gap = await ev('(()=>{const g=__pace.log.slice(-30).map(r=>r[1]).sort((a,b)=>a-b);return g[15]})()'); if (gap > 34.5) console.log(`萤幕关着时不拖慢也隔 ${gap} 毫秒，照平常的线升不回；这次把线放宽到 19，只为了看升回那一格`, await ev(`import('/scene3d/pace.js').then((m)=>{m.PACE.calm=19;return m.PACE.calm})`)); } if (await wait(.92, 40)) { await sleep(700); await say('3-back'); } } }
  console.log('从开始拖慢算', ((Date.now() - t0) / 1000).toFixed(1), '秒'); console.log('换了什么', JSON.stringify(await ev('__pace.marks'))); console.log('抄图错误', JSON.stringify(await ev('__pace.errors.slice(0,3)')));
  for (const s of await ev('__pace.take()') ?? []) { const { pic, ...r } = s; console.log(JSON.stringify(r)); fs.writeFileSync(`${process.argv[4].replace(/\.png$/, '')}-strip-${s.name.replace('→', '-')}.jpg`, Buffer.from(pic.split(',')[1], 'base64')); }
  console.log('最长的五格', JSON.stringify(await ev('[...__pace.log].slice(5).sort((a,b)=>b[2]-a[2]).slice(0,5)')));
}
