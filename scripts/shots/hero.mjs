// 靠近时换上高精度的一件（#783）：同一个机位、同一格画面，「原来／高精度」对比图、面数、一格多久（连画 8 格，两种轮流量）；走过去时停不停；换的时候看不看得出
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh&hour=12&go=trayastrimsa" <out.png> "__js.S.status==='live'" 60 scripts/shots/hero.mjs <输出文件夹> [phone 接着量手机画质] [nowalk 不走] [bare 先不换高精度走一遍，分得出是谁停的；手机那一轮就不走] [go=yama,naga 接着看别的地方] [only 只看 go= 写的]
import fs from 'node:fs'; import { gzipSync } from 'node:zlib'; import path from 'node:path';
import { flyHeight } from '../../shared/room.js';
import { HALL as NH, TREES as NT } from '../../shared/nirmanarati.js';
const tree = NT.reduce((a, b) => (Math.hypot(b[0], b[1] - 100) < Math.hypot(a[0], a[1] - 100) ? b : a)), NIR = { hall: [NH.x, NH.z], tree, from: [NH.x, NH.z + 60], to: [NH.x, NH.z + 17], away: [NH.x, NH.z + 120], hide: [NH.x, NH.z + 34] }; // tree：离落脚处近的一棵
const PLACES = { trayastrimsa: { // 走过去的路：从哪里到哪里；hide：换回原来的地方；film：拍换的那一下；机位：[名字, x, z, 往哪边看, 俯仰, 多远]
  hide: [180, 48], film: 1,
  from: [170, 48], to: [224, 48], away: [120, 48], views: [['往下看', 224, 48, -1.57, .155, 6.6], ['金的一道', 230, 49.5, -2.6, .02, 2.2], ['玛瑙的一道', 226, 40.6, -.5, .02, 1.8], ['琉璃的一道', 234, 53.5, .6, .04, 1.6], ['往上看', 244, 48, 1.57, .155, 6.6], ['最下面往上看', 262, 48, 1.57, .155, 6.6]] },
  yama: { from: [16, -92], to: [24, -148], away: [10, 90], hide: [21, -118], film: 0, look: 0, views: [['刚换上', 24, -138, 0, .05, 6.6], ['门前', 24, -146, 0, .05, 6.6], ['檐下', 24, -152, .5, .1, 6.6], ['龛前', 31.5, -153, .35, .02, 2.4], ['塔里往外', 24, -163, 3.14, .02, 3]] },
  naga: { from: [0, -152], to: [0, -201], away: [0, -40], hide: [0, -180], film: 0, look: 0, views: [['刚换上', 0, -197, 0, .1, 6.6], ['座前', 0, -201, 0, .1, 6.6], ['斜着看', 2, -205, .5, .1, 4], ['师子前', 5.6, -206.5, .5, .05, 2.2]] },
  // 冒号后面是同一个地方的另一件；没有 from 的不走，直接到机位
  'trayastrimsa:树': { from: [-104, -104], to: [-158, -154], away: [0, 60], hide: [-130, -130], film: 0, look: .78, views: [['昼度树', -150, -150, .78, -.02, 6.6], ['仰视', -162, -160, .6, -.35, 6.6], ['树干', -166, -164, .75, -.1, 3], ['行树', 142.1, 37, 0, -.05, 6.6], ['行树近看', -6, 66, .35, 0, 6.6], ['行树叶下', -7, 58, 1.4, -.5, 2.6], ['帝释座', 0, 14, 0, .05, 6.6]] },
  tushita: { from: [56, 104], to: [56, 60], away: [-60, -60], hide: [56, 96], film: 0, look: 0, views: [['宝座', 56, 62, 0, .05, 6.6], ['座前', 56, 55, .2, .02, 3], ['行树', -4, 112, .5, .02, 6.6], ['行树叶下', -12, 90, 1.1, -.45, 4]] },
  nirmanarati: { from: NIR.from, to: NIR.to, away: NIR.away, hide: NIR.hide, film: 0, look: 0, views: [['宝莲', NIR.hall[0], NIR.hall[1] + 17, 0, .06, 6.6], ['宝莲近看', NIR.hall[0] + 9, NIR.hall[1] + 11, .7, 0, 3], ['落花树', NIR.tree[0], NIR.tree[1] + 13, 0, -.08, 6.6], ['落花树下仰看', NIR.tree[0] + 2, NIR.tree[1] + 5, .4, -.55, 3]] },
  'sumeru:莲': { views: [['莲池', -41, -211, 0, .3, 5], ['莲池近看', -34, -212.3, .5, .35, 2.4]] },
  'trayastrimsa:莲': { views: [['难陀池', 169.5, 186.5, 0, .3, 6.6], ['难陀池近看', 160, 186, .2, .32, 2.6]] },
  'yama:莲': { views: [['云处莲池', -40, 143, 0, .3, 6.6], ['云处莲池近看', -34, 142.4, .3, .32, 2.6]] },
  'trayastrimsa:栏': { views: [['大路栏楯', 0, 90, .3, .1, 6.6], ['栏楯近看', -5.6, 70, .55, .05, 3], ['罗网', -6.4, 64, .9, -.12, 2.2], ['城外栏楯', 137, 41, .3, .06, 5]] },
  'tushita:宫': { views: [['宝宫仰看', 48, -72, .2, -.3, 6.6]] },
  'tushita:渠': { from: [104, -62], to: [91.8, -95.9], away: [0, 60], hide: [104, -62], film: 0, look: .38, views: [['渠边', 91.8, -95.9, .59, .05, 3], ['渠头', 80.6, -81.9, -1.02, .12, 5], ['飞到宝花前', 39, -79, .69, .12, 6, 30], ['飞近宝花', 34, -83.5, .55, .2, 4, 31], ['飞在宝宫旁', 54, -108, .54, .05, 5, 34]] },
  'naga:树': { views: [['思夷华树', -6, 57, .48, .05, 6.6], ['树下仰看', -6, 57, .48, -.28, 3], ['花跟前', -6, 57, 3.14, .75, 9.5]] },
  sumeru: { views: [['多罗树', -8, 2, .9, 0, 6.6], ['多罗树近看', -6, -112, .9, 0, 6.6], ['多罗树叶下', -7, -112, 1.2, -.4, 2.4]] } };
const ONE = `((l)=>l.find(s=>s.on)??l.find(s=>s.shown)??[...l].sort((a,b)=>a.d-b.d)[0])(__js.scene.debug.heroes.state())`; // 现在说的是哪一件：换上的，没有就最近的
const PAGE = `(()=>{
  if(!window.__css){window.__css=1;const st=document.createElement('style');st.textContent='*{visibility:hidden!important}#scene{visibility:visible!important}';document.head.append(st);}
  const r=__js.scene.renderer;if(r.__ab)return;r.__ab=true;const g=r.getContext(),raw=r.render.bind(r),px=new Uint8Array(4),wait=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px),mid=(a)=>a.sort((x,y)=>x-y)[a.length>>1];
  const tq=g.getExtension('EXT_disjoint_timer_query_webgl2'),asked=(q)=>new Promise(ok=>{const t=performance.now(),f=()=>{if(g.getQueryParameter(q,g.QUERY_RESULT_AVAILABLE)){const v=g.getQueryParameter(q,g.QUERY_RESULT)/8e6,bad=g.getParameter(tq.GPU_DISJOINT_EXT);g.deleteQuery(q);ok(bad?null:v);}else if(performance.now()-t>4000)ok(null);else setTimeout(f,10);};f();});
  let job=null;window.__ab=()=>new Promise(ok=>{job=ok;});window.__film=null;
  const grab=()=>{const W=g.drawingBufferWidth,H=g.drawingBufferHeight,q=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,q);return{W,H,q};};
  window.__jpg=(list)=>{const {W,H}=list[0],cv=document.createElement('canvas');cv.width=W;cv.height=H*list.length;const c=cv.getContext('2d'),im=c.createImageData(W,H*list.length);list.forEach(({q},k)=>{for(let y=0;y<H;y++)im.data.set(q.subarray((H-1-y)*W*4,(H-y)*W*4),(k*H+y)*W*4);});for(let i=3;i<im.data.length;i+=4)im.data[i]=255;c.putImageData(im,0,0);return cv.toDataURL('image/jpeg',.94);};
  r.render=(s,c)=>{const main=c.isPerspectiveCamera&&!r.getRenderTarget();raw(s,c);if(!main)return;window.__stage=s;if(window.__film){const f=window.__film;f.push([performance.now(),${ONE}.w.reduce((a,b)=>a+b,0),grab()]);if(f.length>=f.most){window.__film=null;f.ok(f);}return;}if(!job)return;
    const ok=job;job=null;const h=__js.scene.debug.heroes,u=h.uniforms.uHeroN,n=u.value,fine=[],gone=[];s.traverse(o=>{if(o.userData.hero&&o.visible)fine.push(o);if(o.isMesh&&!o.layers.mask)gone.push(o);});const set=(on)=>{u.value=on?n:0;for(const o of fine)o.visible=on;for(const o of gone)o.layers.mask=on?0:1;},draw=()=>raw(s,c),n8=()=>{const t=performance.now();for(let i=0;i<8;i++)draw();wait();return(performance.now()-t)/8;};
    const count=(on)=>{set(on);let t=0,b=0;s.traverseVisible(o=>{if(!o.isMesh||!o.layers.mask)return;const q=o.geometry,k=(q.index?q.index.count:q.attributes.position?.count??0)/3*(o.isInstancedMesh?o.count:q.isInstancedBufferGeometry?q.instanceCount:1);if(o.userData.depthOnly)b+=k;else t+=k;});return[Math.round(t),Math.round(b)];};
    const t0=performance.now();do{draw();wait();}while(performance.now()-t0<450);const a=[],b=[];for(let k=0;k<9;k++){set(false);a.push(n8());set(true);b.push(n8());}const qa=[],qb=[],timed=()=>{const q=g.createQuery();g.beginQuery(tq.TIME_ELAPSED_EXT,q);for(let i=0;i<8;i++)draw();g.endQuery(tq.TIME_ELAPSED_EXT);return q;};if(tq)for(let k=0;k<7;k++){set(false);qa.push(timed());set(true);qb.push(timed());}
    set(false);draw();const x=grab();set(true);draw();const y=grab();const out={was:mid(a),now:mid(b),tris:[count(false),count(true)],pic:__jpg([x,y]),state:${ONE}};if(!tq){ok(out);return;}Promise.all([Promise.all(qa.map(asked)),Promise.all(qb.map(asked))]).then(([p,q])=>{const f=(l)=>{const v=l.filter(x=>x!==null);return v.length?mid(v):null;};out.gpu=[f(p),f(q)];ok(out);});};
})()`;
const WATCH = `(()=>{const L=window.__walked={gaps:[],long:[],marks:[]},me=__js.scene.debug.me;let last=0,was='',twin=null;window.__stage.traverse(o=>{if(o.userData.depthOnly)twin=o;});new PerformanceObserver(l=>{for(const e of l.getEntries())L.long.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({entryTypes:['longtask']});
  const f=(t)=>{if(L.stop)return;if(last)L.gaps.push([Math.round(t),+(t-last).toFixed(1),(p=>Math.round(p.x)+','+Math.round(p.z))(me())]);last=t;const s=${ONE},k=s.key+' '+s.state+' '+s.tier+' '+(s.on?'换上':'')+' '+s.shown+(twin&&twin.userData.ready?'':' 替身还没有');if(k!==was){was=k;L.marks.push([Math.round(t),k,+s.d.toFixed(1)]);}requestAnimationFrame(f)};requestAnimationFrame(f)})()`;
// 相邻两格：每 16 点一小块的平均亮度差多少（网点很细，人看到的是平均），取最大的一块
const JUMP = `((f)=>{const S=16;let was=null;const out=[];for(const [t,w,{W,H,q}] of f){const n=Math.floor(W/S),m=Math.floor(H/S),a=new Float32Array(n*m);for(let y=0;y<m*S;y++)for(let x=0;x<n*S;x++){const i=(y*W+x)*4;a[(y/S|0)*n+(x/S|0)]+=q[i]*.3+q[i+1]*.59+q[i+2]*.11;}for(let i=0;i<a.length;i++)a[i]/=S*S;if(was){let top=0;for(let i=0;i<a.length;i++)top=Math.max(top,Math.abs(a[i]-was[i]));out.push([Math.round(t-f[0][0]),+w.toFixed(1),+top.toFixed(1)]);}was=a;}return out;})`;
export default async function ({ app, ev, send, until, sleep, args: [dir, ...flags] }) {
  fs.mkdirSync(dir, { recursive: true }); const room = app.room, has = (f) => flags.includes(f), save = (name, url) => fs.writeFileSync(path.join(dir, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64')); let me = await ev('__js.S.me');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  let place; const p = () => room.people.get(me);
  const put = async (x, z, yaw = -1.57, pitch = .155, dist = 6.6, fh = 0, high = 40) => { // fh：停在离地几米（最高飞 high 米的图）：离落脚处多远就飞多高，所以每 50 毫秒重新从这里出发，一直停在半空
    let left = 0; while (fh && left < 200 && flyHeight(left, high) < fh) left += .5; const go = `(()=>{clearInterval(window.__hover);window.__hover=${fh ? `setInterval(()=>Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x + left},dz:${z},mt:Date.now(),fly:true}),50)` : 0}})()`; await ev(go); Object.assign(p(), { x, z, dx: x, dz: z, mt: Date.now() }); return ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now(),fly:false});Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})})()`); };
  const state = () => ev(ONE), calm = async () => { for (let i = 0; i < 200; i++) { const s = await state(); if (s.state !== 'loading' && s.w.every((v) => v === 0 || v === 1) && (s.on ? s.shown : s.d > 40 || s.state !== 'ready')) break; await sleep(150); } await sleep(700); };
  const first = await ev("__js.S.map??'nalanda'"), url = await ev('location.href'), all = [...(has('only') ? [] : [first]), ...(flags.find((f) => f.startsWith('go='))?.slice(3).split(',') ?? [])];
  for (const low of has('phone') ? [false, true] : [false]) for (const [nth, key] of all.entries()) {
    const map = key.split(':')[0]; place = PLACES[key]; const tag = (low ? '手机' : '一般') + (key === 'trayastrimsa' ? '' : '-' + key.replace(':', '-'));
    if (low && !nth || map !== (nth ? all[nth - 1] : first).split(':')[0]) { await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: low ? 4 : 8 }); await send('Page.navigate', { url: url.replace(/([?&#]go=)[^&]*/, '$1' + map) }); await sleep(3000); await until("window.__js?.S?.status==='live'", 60); me = await ev('__js.S.me'); }
    await until('!!__js.scene?.debug?.times?.all', 100); await sleep(1500);
    for (const bare of has('nowalk') || !place.from || low && has('bare') ? [] : has('bare') ? [true, false] : [false]) { // 走过去
      await put(...place.away); await sleep(2500); await put(...place.from, place.look ?? -1.57); await sleep(1500); await ev(PAGE); await ev(`(()=>{const h=__js.scene.debug.heroes;h.__was??=h.update;h.update=${bare}?()=>{}:h.__was;})()`); await sleep(100); await ev(WATCH); await ev(`__js.walker.to({x:${place.to[0]},z:${place.to[1]}},null,()=>{})`);
      for (let i = 0; i < 120; i++) { await sleep(500); const q = await ev('__js.scene.debug.me()'); if (Math.hypot(q.x - place.to[0], q.z - place.to[1]) < .5) break; } await sleep(1500);
      const L = await ev('(__walked.stop=true,__walked)'), at = (t) => L.marks.filter((m) => m[0] <= t).at(-1)?.[1], g = L.gaps.map((x) => x[1]).sort((a, b) => a - b), sec = (t) => ((t - L.marks[0][0]) / 1000).toFixed(1);
      console.log(tag, bare ? '不换高精度，走过去' : '走过去', L.gaps.length, '格，中间', g[g.length >> 1], '毫秒，九成九', g[Math.floor(g.length * .99)], '；最长的', L.gaps.sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t, d, w]) => `${d}（第 ${sec(t)} 秒，在 ${w}，${at(t)}）`).join('，'), '；主线程超过 50 毫秒的', L.long.map((l) => `${l[1]}（${at(l[0])}）`).join('，') || '没有'); console.log('  ', L.marks.map((m) => `${((m[0] - L.marks[0][0]) / 1000).toFixed(1)} 秒 离 ${m[2]} 米 ${m[1]}`).slice(0, 8).join('｜'));
      console.log('   下载', (await ev("performance.getEntriesByType('resource').filter(e=>/hero|carve/.test(e.name)&&!/\\/hero\\.js/.test(e.name)).map(e=>[e.name.split('/').pop().split('?')[0],e.transferSize,e.decodedBodySize])")).map((r) => r.join(' ')).join('，'));
    }
    await ev(PAGE);
    if (!has('nowalk') && place.from) { // 换的那一下，一格一格拍下来
      const [, ...v] = place.views[place.film]; await put(...place.hide, v[2], v[3], v[4]); await sleep(2500); await put(...v); const out = await ev(`new Promise(ok=>{const f=[];f.most=44;f.ok=ok;__film=f;}).then(f=>{const k=f.filter(x=>x[1]>0),pick=[f[2],k[k.length>>3],k[k.length>>2],k[k.length>>1],f.at(-1)].filter(Boolean);return{jump:(${JUMP})(f),pic:__jpg(pick.map(x=>x[2]))}})`);
      save(`${tag}-换的时候`, out.pic); const on = out.jump.filter((j) => j[1] > 0); console.log(tag, '换的时候，相邻两格最亮的一块差（0 到 255）：', on.map((j) => j[2]).join(' '), '；没在换的', out.jump.filter((j) => !j[1]).map((j) => j[2]).slice(-6).join(' '));
    }
    for (const [name, ...v] of place.views) { await put(...v); await sleep(900); await calm(); const { pic, ...r } = await ev('__ab()'); save(`${tag}-${name}`, pic); console.log(tag, name.padEnd(8), `${r.was.toFixed(2)} → ${r.now.toFixed(2)} 毫秒（显卡自己的钟 ${r.gpu?.map((v) => v?.toFixed(2) ?? '-').join(' → ') ?? '没有'}），面数 ${r.tris[0][0]} → ${r.tris[1][0]}（另有替身 ${r.tris[1][1]}），${r.state.tier} 画 ${r.state.shown} 段 ${r.state.faces} 面`); }
  }
}
export const sizes = (dir) => ['hero-worker.js', 'stairs-hero.js', 'stairs-carve.js'].map((f) => [f, gzipSync(fs.readFileSync(path.join(dir, 'public/scene3d', f))).length]);
