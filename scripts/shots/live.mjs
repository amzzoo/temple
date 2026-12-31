// 调光、调地面时用：Chrome 开一次，一边改档一边看（#787）。每一轮写一行 JSON 到 <out 去掉 .png>-todo.json：{ n, map?, swap?, views: [{ name, stand?, at, cam, look, js? }], ms? }，n 变了就做；{ n, end: true } 收工。某一轮写 reload: 1：硬盘上的档换过了，页面重开；再加 from: 目录，/scene3d/ 里的档那里有的先用那里的（前后对比、轮流量毫秒用）；phone: 1：换成手机画质、直的画面，重开，之后一直是。
//   swap：'naga' 把现在硬盘上的 naga-water.js、'borobudur' 把 borobudur-look.js 的着色器换进正在画的场景，不用重开。
import fs from 'node:fs';
// 模块改成一段函式（页面的 CSP 不让 import blob）：import 变成 await import，export 收成回传
const FUNCTION = (s) => { const names = [...s.matchAll(/^export (?:async )?(?:const|function\*?|let) (\w+)/gm)].map((m) => m[1]); return s.replace(/^import \* as (\w+) from '([^']+)';/gm, (m, n, f) => `const ${n}=await import('${at(f)}');`).replace(/^import \{([^}]*)\} from '([^']+)';/gm, (m, l, f) => `const {${l.replace(/ as /g, ':')}}=await import('${at(f)}');`).replace(/^export /gm, '') + `\nreturn {${names}};`; };
const at = (f) => (f.startsWith('../') ? f.slice(2) : `/scene3d/${f.slice(2)}`);
const SWAP = {
  naga: ['naga-water.js', `const o=window.__scene.getObjectByName('floor').material.uniforms, t={noise:o.grain.value,caustic:o.caus.value,wave:o.wave.value,trim:o.trim.value,pool:o.pool.value}, n=m.materials(t,LOW), U=n.U, seen=new Set();
    window.__scene.traverse(q=>{const a=q.material;if(!a?.uniforms?.caus||seen.has(a)||!a.uniforms.trim)return;const from=q.name==='floor'?n.ground:a.defines?.CUT?n.cut:a.colorWrite&&a.fragmentShader.includes('finBend')?(a.side===2?n.thin:n.solid):null;if(!from)return;seen.add(a);for(const k in U)o[k]??=U[k];a.vertexShader=from.vertexShader;a.fragmentShader=from.fragmentShader;a.dispose();a.needsUpdate=true;}); if(U.mood)o.mood.value.copy(U.mood.value); return seen.size;`],
  borobudur: ['borobudur-look.js', `const m0=await import('/scene3d/borobudur-look.js'); if(m.MOOD)Object.assign(m0.MOOD,m.MOOD); Object.assign(m0.TINT,m.TINT); const n=m.materials(LOW), seen=new Set(); let O; window.__scene.traverse(q=>{const p=q.material&&__js.scene.renderer.properties.get(q.material).uniforms; if(p?.footing)O=p;}); for(const k in n.U)if(O[k])n.U[k]=null; const key='v'+Date.now();
    window.__scene.traverse(q=>{const a=q.material;if(!a||seen.has(a)||!a.customProgramCacheKey)return;const k=a.customProgramCacheKey();const name=/stone/.test(a.__k??k)?'stone':/cut/.test(a.__k??k)?'stoneCut':/soil/.test(a.__k??k)?'soil':null;if(!name)return;a.__k??=k;seen.add(a);const f=n[name].onBeforeCompile;a.onBeforeCompile=(s)=>{f(s);for(const u in O)if(u in n.U)s.uniforms[u]=O[u];};a.customProgramCacheKey=()=>a.__k+key;a.needsUpdate=true;}); return seen.size;`],
};
export default async function ({ app, ev, send, until, shot, sleep, repo }) {
  const out = process.argv[4].replace(/\.png$/, ''), todo = `${out}-todo.json`, p = () => app.room.people.get(me); let me = await ev('__js.S.me'), last = 0, phone = false;
  const come = async (map) => { await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 90); await ev('__js.scene.ready.then(()=>1)'); await sleep(6000); };
  const wrap = () => ev(`(()=>{if(!window.__css){window.__css=1;const st=document.createElement('style');st.textContent='*{visibility:hidden!important}#scene{visibility:visible!important}';document.head.append(st);}const r=__js.scene.renderer;if(r.__wrapped)return;r.__wrapped=true;const raw=r.render.bind(r),g=r.getContext(),px=new Uint8Array(4);window.__ms=[];r.render=(s,c)=>{if(!c.isPerspectiveCamera||r.getRenderTarget())return raw(s,c);const v=window.__view;if(v){c.position.set(...v.cam);c.lookAt(...v.look);c.fov=50;c.updateProjectionMatrix();c.updateMatrixWorld();}if(s.children.length>3)window.__scene=s;if(v&&window.__mod)try{window.__mod(s,r)}catch(e){window.__bad=String(e)}raw(s,c);if(v&&window.__on){const w=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);w();const t=performance.now();for(let i=0;i<8;i++)raw(s,c);w();__ms.push((performance.now()-t)/8);}};})()`);
  const size = () => send('Emulation.setDeviceMetricsOverride', phone ? { width: 390, height: 780, deviceScaleFactor: 2, mobile: true } : { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  let over = ''; { // 服务器开的时候就把档读进记忆：场景的档改成每次读硬盘
    const old = app.server.listeners('request'); app.server.removeAllListeners('request');
    app.server.on('request', (q, r) => { const f = /^\/scene3d\/([\w-]+\.js)(\?|$)/.exec(q.url)?.[1]; if (f) for (const d of [over, `${repo}/public/scene3d`]) if (d && fs.existsSync(`${d}/${f}`)) { r.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' }); return r.end(fs.readFileSync(`${d}/${f}`)); } for (const g of old) g.call(app.server, q, r); });
  }
  await size(); await wrap(); await come(await ev('__js.S.map')); console.log('好了');
  for (;;) {
    let t; try { t = JSON.parse(fs.readFileSync(todo, 'utf8')); } catch { await sleep(300); continue; } if (t.n === last) { await sleep(300); continue; } last = t.n; if (t.end) return;
    try {
      if (t.reload || (t.phone && !phone)) { // 档在硬盘上换过了，或换成手机画质：页面重开，回到一开始的地方
        phone ||= !!t.phone; over = t.from ?? ''; await size(); if (phone) await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Network.setCacheDisabled', { cacheDisabled: true });
        const t0 = Date.now(); await send('Page.reload', { ignoreCache: true }); await sleep(3000); await until("window.__js?.S?.status==='live'&&!!__js.S.me", 60); me = await ev('__js.S.me'); await wrap(); await come(await ev('__js.S.map')); console.log('重开', Date.now() - t0, '核心', await ev('navigator.hardwareConcurrency')); }
      await wrap(); if (t.map && await ev('__js.S.map') !== t.map) { const w = app.room.maps[p().map].world, q = p(); const real = Object.entries(w.objects).filter(([, o]) => o.to === t.map); for (const [k] of real) delete w.objects[k]; /* 本来就有往那里的入口，服务器会先找到它、说太远 */ w.objects.test = { x: q.x, z: q.z, reach: 5, to: t.map }; q.last.go = 0; await ev(`window.__view=window.__mod=null;delete window.__scene;__js.send({t:'go',map:'${t.map}'})`); try { await come(t.map); } finally { delete w.objects.test; for (const [k, o] of real) w.objects[k] = o; } await wrap(); await sleep(500); }
      if (t.swap) { const [file, body] = SWAP[t.swap], src = FUNCTION(fs.readFileSync(`${t.from ?? `${repo}/public/scene3d`}/${file}`, 'utf8')); console.log('换', await ev(`(async()=>{try{const LOW=${phone};const m=await (async()=>{${src}})();${body}}catch(e){return String(e.stack)}})()`)); await sleep(2500); }
      for (const v of t.views ?? []) {
        const put = async ([x, z]) => { Object.assign(p(), { x, z, dx: x, dz: z, mt: Date.now() }); await ev(`Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()})`); };
        await ev('window.__view=null;window.__mod=null'); if (v.stand) { await put(v.stand); await sleep(v.wait ?? 12000); } await put(v.at); await ev(`window.__bad=null;window.__view=${JSON.stringify({ cam: v.cam, look: v.look })};window.__mod=(s,r)=>{${v.js ?? ''}};window.dispatchEvent(new Event('resize'))`); await sleep(1500);
        const ms = t.ms ? await ev(`(()=>{__ms.length=0;window.__on=1;return new Promise(r=>setTimeout(()=>{window.__on=0;const a=__ms.sort((p,q)=>p-q);r(+a[a.length>>1].toFixed(2))},1200));})()`) : ''; await shot(`${t.n}-${v.name}`); console.log(t.n, v.name, ms, await ev('window.__bad') ?? '');
      }
    } catch (e) { console.log('这一轮没有做完', e.message); }
    console.log('轮', t.n, '完');
  }
}
