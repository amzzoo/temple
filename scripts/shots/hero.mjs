// 靠近时换上高精度的一件（#783）：同一个机位、同一格画面，「原来／高精度」对比图、面数、一格多久（连画 8 格，两种轮流量）；走过去时停不停；换的时候看不看得出
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh&hour=12&go=trayastrimsa" <out.png> "__js.S.status==='live'" 60 scripts/shots/hero.mjs <输出文件夹> [phone 接着量手机画质] [nowalk 不走]
import fs from 'node:fs'; import { gzipSync } from 'node:zlib'; import path from 'node:path';
const PLACES = { trayastrimsa: { // 走过去的路：从哪里到哪里；机位：[名字, x, z, 往哪边看, 俯仰, 多远]
  from: [170, 48], to: [224, 48], away: [120, 48], views: [['往下看', 224, 48, -1.57, .155, 6.6], ['金的一道', 230, 49.5, -2.6, .02, 2.2], ['玛瑙的一道', 226, 40.6, -.5, .02, 1.8], ['琉璃的一道', 234, 53.5, .6, .04, 1.6], ['往上看', 244, 48, 1.57, .155, 6.6], ['最下面往上看', 262, 48, 1.57, .155, 6.6]] } };
const PAGE = `(()=>{
  if(!window.__css){window.__css=1;const st=document.createElement('style');st.textContent='*{visibility:hidden!important}#scene{visibility:visible!important}';document.head.append(st);}
  const r=__js.scene.renderer;if(r.__ab)return;r.__ab=true;const g=r.getContext(),raw=r.render.bind(r),px=new Uint8Array(4),wait=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px),mid=(a)=>a.sort((x,y)=>x-y)[a.length>>1];
  const tq=g.getExtension('EXT_disjoint_timer_query_webgl2'),asked=(q)=>new Promise(ok=>{const t=performance.now(),f=()=>{if(g.getQueryParameter(q,g.QUERY_RESULT_AVAILABLE)){const v=g.getQueryParameter(q,g.QUERY_RESULT)/8e6,bad=g.getParameter(tq.GPU_DISJOINT_EXT);g.deleteQuery(q);ok(bad?null:v);}else if(performance.now()-t>4000)ok(null);else setTimeout(f,10);};f();});
  let job=null;window.__ab=()=>new Promise(ok=>{job=ok;});window.__film=null;
  const grab=()=>{const W=g.drawingBufferWidth,H=g.drawingBufferHeight,q=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,q);return{W,H,q};};
  window.__jpg=(list)=>{const {W,H}=list[0],cv=document.createElement('canvas');cv.width=W;cv.height=H*list.length;const c=cv.getContext('2d'),im=c.createImageData(W,H*list.length);list.forEach(({q},k)=>{for(let y=0;y<H;y++)im.data.set(q.subarray((H-1-y)*W*4,(H-y)*W*4),(k*H+y)*W*4);});for(let i=3;i<im.data.length;i+=4)im.data[i]=255;c.putImageData(im,0,0);return cv.toDataURL('image/jpeg',.94);};
  r.render=(s,c)=>{const main=c.isPerspectiveCamera&&!r.getRenderTarget();raw(s,c);if(!main)return;window.__stage=s;if(window.__film){const f=window.__film;f.push([performance.now(),__js.scene.debug.heroes.state()[0].w.reduce((a,b)=>a+b,0),grab()]);if(f.length>=f.most){window.__film=null;f.ok(f);}return;}if(!job)return;
    const ok=job;job=null;const h=__js.scene.debug.heroes,u=h.uniforms.uHeroN,n=u.value,fine=[];s.traverse(o=>{if(o.userData.hero&&o.visible)fine.push(o);});const set=(on)=>{u.value=on?n:0;for(const o of fine)o.visible=on;},draw=()=>raw(s,c),n8=()=>{const t=performance.now();for(let i=0;i<8;i++)draw();wait();return(performance.now()-t)/8;};
    const count=(on)=>{set(on);let t=0,b=0;s.traverseVisible(o=>{if(!o.isMesh||!o.layers.mask)return;const q=o.geometry,k=(q.index?q.index.count:q.attributes.position?.count??0)/3*(o.isInstancedMesh?o.count:1);if(o.userData.depthOnly)b+=k;else t+=k;});return[Math.round(t),Math.round(b)];};
    const t0=performance.now();do{draw();wait();}while(performance.now()-t0<450);const a=[],b=[];for(let k=0;k<9;k++){set(false);a.push(n8());set(true);b.push(n8());}const qa=[],qb=[],timed=()=>{const q=g.createQuery();g.beginQuery(tq.TIME_ELAPSED_EXT,q);for(let i=0;i<8;i++)draw();g.endQuery(tq.TIME_ELAPSED_EXT);return q;};if(tq)for(let k=0;k<7;k++){set(false);qa.push(timed());set(true);qb.push(timed());}
    set(false);draw();const x=grab();set(true);draw();const y=grab();const out={was:mid(a),now:mid(b),tris:[count(false),count(true)],pic:__jpg([x,y]),state:h.state()[0]};if(!tq){ok(out);return;}Promise.all([Promise.all(qa.map(asked)),Promise.all(qb.map(asked))]).then(([p,q])=>{const f=(l)=>{const v=l.filter(x=>x!==null);return v.length?mid(v):null;};out.gpu=[f(p),f(q)];ok(out);});};
})()`;
const WATCH = `(()=>{const L=window.__walked={gaps:[],long:[],marks:[]};let last=0,was='',twin=null;window.__stage.traverse(o=>{if(o.userData.depthOnly)twin=o;});new PerformanceObserver(l=>{for(const e of l.getEntries())L.long.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({entryTypes:['longtask']});
  const f=(t)=>{if(L.stop)return;if(last)L.gaps.push([Math.round(t),+(t-last).toFixed(1)]);last=t;const s=__js.scene.debug.heroes.state()[0],k=s.state+' '+s.tier+' '+(s.on?'换上':'')+' '+s.shown+(twin&&twin.userData.ready?'':' 替身还没有');if(k!==was){was=k;L.marks.push([Math.round(t),k,+s.d.toFixed(1)]);}requestAnimationFrame(f)};requestAnimationFrame(f)})()`;
// 相邻两格：每 16 点一小块的平均亮度差多少（网点很细，人看到的是平均），取最大的一块
const JUMP = `((f)=>{const S=16;let was=null;const out=[];for(const [t,w,{W,H,q}] of f){const n=Math.floor(W/S),m=Math.floor(H/S),a=new Float32Array(n*m);for(let y=0;y<m*S;y++)for(let x=0;x<n*S;x++){const i=(y*W+x)*4;a[(y/S|0)*n+(x/S|0)]+=q[i]*.3+q[i+1]*.59+q[i+2]*.11;}for(let i=0;i<a.length;i++)a[i]/=S*S;if(was){let top=0;for(let i=0;i<a.length;i++)top=Math.max(top,Math.abs(a[i]-was[i]));out.push([Math.round(t-f[0][0]),+w.toFixed(1),+top.toFixed(1)]);}was=a;}return out;})`;
export default async function ({ app, ev, send, until, sleep, args: [dir, ...flags] }) {
  fs.mkdirSync(dir, { recursive: true }); const room = app.room, has = (f) => flags.includes(f), save = (name, url) => fs.writeFileSync(path.join(dir, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64')); let me = await ev('__js.S.me');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const map = await ev("__js.S.map??'nalanda'"), place = PLACES[map], p = () => room.people.get(me);
  const put = (x, z, yaw = -1.57, pitch = .155, dist = 6.6) => { Object.assign(p(), { x, z, dx: x, dz: z, mt: Date.now() }); return ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()});Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})})()`); };
  const state = () => ev('__js.scene.debug.heroes.state()[0]'), calm = async () => { for (let i = 0; i < 80; i++) { const s = await state(); if (s.state !== 'loading' && s.w.every((v) => v === 0 || v === 1) && (s.on ? s.shown : s.d > 8 || s.state !== 'ready')) break; await sleep(150); } await sleep(700); };
  for (const low of has('phone') ? [false, true] : [false]) {
    const tag = low ? '手机' : '一般';
    if (low) { await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Page.reload'); await sleep(3000); await until("window.__js?.S?.status==='live'", 60); me = await ev('__js.S.me'); }
    await until('!!__js.scene?.debug?.times?.all', 100); await sleep(1500);
    if (!has('nowalk')) { // 走过去
      await put(...place.away); await sleep(1500); await put(...place.from); await sleep(1500); await ev(PAGE); await sleep(100); await ev(WATCH); await ev(`__js.walker.to({x:${place.to[0]},z:${place.to[1]}},null,()=>{})`);
      for (let i = 0; i < 120; i++) { await sleep(500); const q = await ev('__js.scene.debug.me()'); if (Math.hypot(q.x - place.to[0], q.z - place.to[1]) < .5) break; } await sleep(1500);
      const L = await ev('(__walked.stop=true,__walked)'), at = (t) => L.marks.filter((m) => m[0] <= t).at(-1)?.[1], g = L.gaps.map((x) => x[1]).sort((a, b) => a - b), sec = (t) => ((t - L.marks[0][0]) / 1000).toFixed(1);
      console.log(tag, '走过去', L.gaps.length, '格，中间', g[g.length >> 1], '毫秒，九成九', g[Math.floor(g.length * .99)], '；最长的', L.gaps.sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t, d]) => `${d}（第 ${sec(t)} 秒，${at(t)}）`).join('，'), '；主线程超过 50 毫秒的', L.long.map((l) => `${l[1]}（${at(l[0])}）`).join('，') || '没有'); console.log('  ', L.marks.map((m) => `${((m[0] - L.marks[0][0]) / 1000).toFixed(1)} 秒 离 ${m[2]} 米 ${m[1]}`).slice(0, 8).join('｜'));
      console.log('   下载', (await ev("performance.getEntriesByType('resource').filter(e=>/hero|carve/.test(e.name)&&!/\\/hero\\.js/.test(e.name)).map(e=>[e.name.split('/').pop().split('?')[0],e.transferSize,e.decodedBodySize])")).map((r) => r.join(' ')).join('，'));
    }
    await ev(PAGE);
    if (!has('nowalk')) { // 换的那一下，一格一格拍下来
      const [, ...v] = place.views[1]; await put(place.from[0] + 10, place.from[1], v[2], v[3], v[4]); await sleep(2500); await put(...v); const out = await ev(`new Promise(ok=>{const f=[];f.most=44;f.ok=ok;__film=f;}).then(f=>{const k=f.filter(x=>x[1]>0),pick=[f[2],k[k.length>>3],k[k.length>>2],k[k.length>>1],f.at(-1)].filter(Boolean);return{jump:(${JUMP})(f),pic:__jpg(pick.map(x=>x[2]))}})`);
      save(`${tag}-换的时候`, out.pic); const on = out.jump.filter((j) => j[1] > 0); console.log(tag, '换的时候，相邻两格最亮的一块差（0 到 255）：', on.map((j) => j[2]).join(' '), '；没在换的', out.jump.filter((j) => !j[1]).map((j) => j[2]).slice(-6).join(' '));
    }
    for (const [name, ...v] of place.views) { await put(...v); await sleep(900); await calm(); const { pic, ...r } = await ev('__ab()'); save(`${tag}-${name}`, pic); console.log(tag, name.padEnd(8), `${r.was.toFixed(2)} → ${r.now.toFixed(2)} 毫秒（显卡自己的钟 ${r.gpu?.map((v) => v?.toFixed(2) ?? '-').join(' → ') ?? '没有'}），面数 ${r.tris[0][0]} → ${r.tris[1][0]}（另有替身 ${r.tris[1][1]}），${r.state.tier} 画 ${r.state.shown} 段 ${r.state.faces} 面`); }
  }
}
export const sizes = (dir) => ['hero-worker.js', 'stairs-hero.js', 'stairs-carve.js'].map((f) => [f, gzipSync(fs.readFileSync(path.join(dir, 'public/scene3d', f))).length]);
