// 一格画多久，每一处都量（#701、#762）：连画 8 格再等显卡（读一个点），除以 8。一格一格地等，量到的是屏幕刷新的间隔（#763）。
// 每一处先扫一遍（能走的地方散开取几点 × 四个方向），挑最重的 3 个角度细量；HEAVY 里写了的就直接用那 3 个，前后两次才比得上。
// 显卡会自己降频，两次打开能差六成：每一处先量一张固定的「标准画面」（bench），两次打开要比，先照它折算。
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh&hour=12&go=trayastrimsa" <out.png> "__js.S.status==='live'" 60 scripts/shots/cost.mjs <结果.json> [地图,地图…|all] [标：phone 手机画质也量、why 找出花在哪里、pics 拍图、pair 同一格里比有没有「先画深度」、try 没用这一招的地方也试、each 还超过的角度一件件藏起来量、desk=地图,地图 一般画质只量这几处]
import fs from 'node:fs'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
export const MAPS = 'trayastrimsa sumeru yama tushita nirmanarati paranirmita jeta foguang samye jingshansong mogao gijjhakuta naga mountain nalanda bamboo songyue sanchi ajanta toshodaiji borobudur thaiforest vaidurya vimalakirti'.split(' ');
export const HEAVY = { // 扫出来最重的 3 个角度：[x, z, 往哪边看, 会变的场景停在第几秒]
  trayastrimsa: [[-204.4, 114.4, 4.71], [47, 80, 4.71], [0, 201, 0]],
  sumeru: [[0, 30, 0], [2, -72, 1.57], [2, -72, 0]],
  yama: [[71.7, 112.9, 1.57], [-35, -149, 0], [0, 167, 0]],
  tushita: [[0, 231, 0], [30, -20, 0], [30, -60, 3.14]],
  nirmanarati: [[-12, -40, 0], [-33.7, -193.3, 3.14], [0, 178, 0]],
  paranirmita: [[-46.8, -191, 3.14], [0, 178, 0], [-191, -33.7, 4.71]],
  jeta: [[57, 0, 1.57], [10.6, -46.2, 3.14], [24, 0, 0]],
  foguang: [[33.5, 9.8, 0], [2.5, 12.6, 4.71], [-14.5, -12.8, 4.71], [35, 0, 4.71]], // 最后一个是东大殿阶前，看得到扫地的比丘
  samye: [[6, 0, 0], [28.4, -49.3, 3.14], [28.4, -49.3, 4.71]],
  jingshansong: [[0, 61.6, 0], [-26.8, -33.5, 3.14], [-8.4, -0.4, 1.57]],
  mogao: [[4.4, 33.5, 1.57], [49, 32, 1.57], [-48.4, -30, 3.14]],
  gijjhakuta: [[0.8, -22.1, 1.57], [-32.5, -3.9, 4.71], [34.1, 20.3, 1.57]],
  naga: [[0, 20, 0], [95.1, -149, 3.14], [95.1, -149, 1.57]],
  mountain: [[-85.8, -11.2, 4.71], [54.1, 16.8, 1.57], [31.7, -5.6, 1.57]],
  sanchi: [[-25.9, 45.3, 0], [6.8, 77.4, 0], [-7.7, -38.5, 4.71]],
  thaiforest: [[14, 22, .2], [15.2, 49.4, 0], [-24, 30, 4.7]],
  ajanta: [[-70, 6, 1.57], [23.8, 21.9, 1.57], [-70, 6, 3.14]],
  borobudur: [[139, 0, 1.57], [47.5, 12, 3.14], [20.2, 0, -1.57]],
  vaidurya: [[-146, 0, 4.71], [-30, 0, 4.71], [-5, 0, 4.71]], // 到达处、进了城门、宝座前
  vimalakirti: [[1.4, 0, -1.57, 0], [1.6, -.3, -1.57, 12.4], [6, 0, -1.57, 60], [5.2, .3, -1.2, 62]], // 小屋、座飞来、净地全景、两位主角后面；第四个数是停在变大的第几秒（root.userData.hold）
  nalanda: [[0, 65, 0], [61.6, -48.8, 1.57], [11.2, 15.4, 0]],
  bamboo: [[-3.6, 11.9, 1.57], [3.7, -27.3, 3.14], [3.7, -27.3, 1.57]],
};
const SEEN = { sumeru: [[0, 24], [0, 2], [2, -72]], trayastrimsa: [[0, 201], [0, 40], [47, 80]], yama: [[0, 40]], naga: [[0, 20], [0, -100], [0, -190]], gijjhakuta: [[-28, 48.3], [-12, -49]], samye: [[86, 0], [34, 4], [6, 0]], jeta: [[24, 0], [57, 0], [-6, 0]], tushita: [[0, 231], [30, -60], [30, -20]], mogao: [[49, 32], [-30, 6], [-48.4, -30]], nirmanarati: [[0, 178], [-12, -40], [100, 10]], paranirmita: [[0, 178], [0, 60], [70, 60]] };
const PAGE = `(()=>{
  if(!window.__css){window.__css=1;const st=document.createElement('style');st.textContent='*{visibility:hidden!important}#scene{visibility:visible!important}';document.head.append(st);}
  const r=__js.scene.renderer;if(r.__timed)return;r.__timed=true;const g=r.getContext(),raw=r.render.bind(r),px=new Uint8Array(4),wait=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);
  const source=g.shaderSource.bind(g);g.shaderSource=(s,t)=>source(s,window.__strip?t.replace(/(if ?\\([^;{}]*\\)|\\{|;|\\n)\\s*discard;/g,(m,a)=>/alphaTest/.test(m)?m:a+';'):t);
  let done=null,pair=null,frames=8,shots=1;
window.__time=(n=8,k=5)=>new Promise(ok=>{frames=n;shots=k;done=ok;window.dispatchEvent(new Event('resize'));});
  window.__pair=async(all)=>{const m=await import('/scene3d/prepass.js');let has=false;__scene.traverse(o=>{has||=!!o.userData.depthOnly;});if(!has&&all)m.prepass(__scene.children.slice());return new Promise((ok,no)=>{pair=ok;setTimeout(()=>no(new Error('等不到这一处画主画面')),25000);window.dispatchEvent(new Event('resize'));});}; // 同一格里轮流量：没有替身、有替身（prepass.js）；没用这一招的地方也可以试
  const warm=(f)=>{const t=performance.now();do{f();wait();}while(performance.now()-t<450);}; // 显卡闲着会降频：先连着画半秒，钟拉满了再量
  r.render=(s,c)=>{const main=c.isPerspectiveCamera&&!r.getRenderTarget();if(main){window.__scene=s;window.__cam=c;}raw(s,c);if(!main||!(done||pair))return;const draw=()=>raw(s,c),n8=(n)=>{const t=performance.now();for(let i=0;i<n;i++)draw();wait();return(performance.now()-t)/n;},mid=(a)=>a.sort((x,y)=>x-y)[a.length>>1];
    if(pair){const ok=pair;pair=null;const twins=[];s.traverse(o=>{if(o.userData.depthOnly)twins.push(o);});const set=(on)=>{for(const o of twins)o.userData.ready=on;};set(true);draw();warm(draw);const a=[],b=[];for(let k=0;k<7;k++){set(false);a.push(n8(8));set(true);b.push(n8(8));}
      const W=g.drawingBufferWidth,H=g.drawingBufferHeight,shot=(on)=>{set(on);draw();const q=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,q);return q;},x=shot(false),y=shot(true);let far=0,top=0;const cv=document.createElement('canvas');cv.width=W;cv.height=H*3;const k2=cv.getContext('2d'),im=k2.createImageData(W,H*3);
      for(let v=0;v<H;v++)for(let u=0;u<W;u++){const i=(v*W+u)*4,o=((H-1-v)*W+u)*4;let d=0;for(let e=0;e<3;e++){d=Math.max(d,Math.abs(x[i+e]-y[i+e]));im.data[o+e]=x[i+e];im.data[o+W*H*4+e]=y[i+e];}if(d>8)far++;top=Math.max(top,d);for(let e=0;e<3;e++)im.data[o+W*H*8+e]=Math.min(255,d*4);im.data[o+3]=im.data[o+W*H*4+3]=im.data[o+W*H*8+3]=255;}
      k2.putImageData(im,0,0);ok({n:twins.length,was:mid(a),now:mid(b),far:100*far/(W*H),top,pic:cv.toDataURL('image/jpeg',.93)});return;}
    const ok=done;done=null;warm(draw);const got=[];for(let k=0;k<shots;k++)got.push(n8(frames));ok(mid(got));};
  window.__bench=()=>{const v=g.createShader(g.VERTEX_SHADER),f=g.createShader(g.FRAGMENT_SHADER),p=g.createProgram();source(v,'#version 300 es\\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}');source(f,'#version 300 es\\nprecision highp float;out vec4 o;void main(){vec2 p=gl_FragCoord.xy*.01;for(int i=0;i<60;i++)p=vec2(sin(p.y+1.3),cos(p.x*1.1));o=vec4(p,0.,1.);}');for(const s of [v,f]){g.compileShader(s);g.attachShader(p,s);}g.linkProgram(p);
    const was=g.getParameter(g.CURRENT_PROGRAM),vao=g.getParameter(g.VERTEX_ARRAY_BINDING);g.bindVertexArray(null);g.useProgram(p);g.disable(g.DEPTH_TEST);g.disable(g.BLEND);g.disable(g.CULL_FACE);const go=()=>{g.drawArrays(g.TRIANGLES,0,3);};warm(go);const t=performance.now();for(let i=0;i<16;i++)go();wait();const ms=(performance.now()-t)/16;g.useProgram(was);g.bindVertexArray(vao);g.deleteProgram(p);r.resetState();return ms;};
  window.__again=()=>{const seen=new Set();__scene.traverse(o=>{for(const m of [o.material].flat())if(m&&!seen.has(m)){seen.add(m);const old=m.__key??=m.customProgramCacheKey;m.customProgramCacheKey=function(){return old.call(this)+(window.__strip?'~strip':'')};m.needsUpdate=true;}});return seen.size;};
  window.__side=(front)=>{__scene.traverse(o=>{for(const m of [o.material].flat())if(m){m.__side??=m.side;m.side=front&&m.side===2?0:m.__side;}});}; // 只换剔除：DOUBLE_SIDED 的着色器照旧，要的是一个大概
  window.__each=async()=>{const list=[];__scene.traverseVisible(o=>{if((o.isMesh||o.isPoints||o.isSprite)&&o.layers.mask&&(!o.isInstancedMesh||o.count))list.push(o);});const f=async()=>__time(3,3),out=[];let base=await f(),n=0;for(const o of list){if(n++%12===11)base=await f();const mask=o.layers.mask;o.layers.mask=0;const t=await f();o.layers.mask=mask;const m=[o.material].flat()[0],ix=o.geometry.index,tri=((ix?ix.count:o.geometry.attributes.position?.count??0)/3)*(o.isInstancedMesh?o.count:o.geometry.instanceCount<1e9?o.geometry.instanceCount??1:1);out.push([o.name||o.parent?.name||'?',m.type+' '+(m.name||''),+(base-t).toFixed(2),Math.round(tri),m.side,o.isInstancedMesh?o.count:0]);}
    return {base,list:out.sort((a,b)=>b[2]-a[2])};};
})()`;
export default async function ({ app, ev, send, until, shot, sleep, repo, args: [file, only = 'all', ...flags] }) {
  const { walkable } = await import(pathToFileURL(path.join(repo ?? '.', 'shared/room.js'))), room = app.room, T0 = Date.now(), has = (f) => flags.includes(f); let me = await ev('__js.S.me');
  const p = () => room.people.get(me), one = (v) => v.toFixed(1), res = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {}, list = only === 'all' ? MAPS : only.split(',');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const settle = async () => { for (let i = 0; i < 100; i++) { if (await ev('(()=>{const a=__js.scene.debug.arrivals?.();return !a||(!a.held&&!a.waiting&&!a.swaps)})()')) break; await sleep(300); } await sleep(600); };
  const come = async (map) => { await until(`(__js.S.map??'nalanda')==='${map}'&&__js.S.status==='live'`, 90); await ev('__js.scene.ready?.then?.(()=>1)??1'); await sleep(1500); await settle(); await ev(PAGE); };
  const go = async (map) => {
    const at = p().map ?? 'nalanda'; if (at === map) return come(map); const w = room.maps[at].world, q = room.where?.(me) ?? p(), had = Object.entries(w.objects).find(([, o]) => o.to === map); if (had) delete w.objects[had[0]];
    w.objects.test = { x: q.x, z: q.z, reach: 5, to: map }; p().last.go = 0; try { await ev(`__js.send({t:'go',map:'${map}'})`); await come(map); } finally { delete w.objects.test; if (had) w.objects[had[0]] = had[1]; }
  };
  const put = (x, z, yaw, t) => { Object.assign(p(), { x, z, dx: x, dz: z, mt: Date.now() }); return ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()});Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:.155,dist:6.6});${t === undefined ? '' : `window.__scene?.getObjectByName('${p().map}')&&(window.__scene.getObjectByName('${p().map}').userData.hold=${t});`}window.dispatchEvent(new Event('resize'))})()`); };
  const spots = (map) => { // 出生点、以前量过的点，再散开取几点
    const w = room.maps[map].world, xs = w.walk.map((q) => q[0]), zs = w.walk.map((q) => q[1]), all = [], x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), step = Math.max(1, (x1 - x0 + z1 - z0) / 60), got = [[w.spawn.x, w.spawn.z], ...(SEEN[map] ?? [])];
    for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) if (walkable(x, z, w)) all.push([+x.toFixed(1), +z.toFixed(1)]);
    while (got.length < 8 && all.length) got.push(all.reduce((b, q) => { const d = Math.min(...got.map((g) => Math.hypot(g[0] - q[0], g[1] - q[1]))); return d > b[0] ? [d, q] : b; }, [-1, null])[1]); return got;
  };
  async function measure(map, low) {
    const key = low ? 'phone' : 'desk', r = res[map] ??= {}; const bench = await ev('__bench()'); let views = HEAVY[map] ?? r.views;
    if (!views) { // 扫一遍
      const all = []; for (const [x, z] of spots(map)) for (let k = 0; k < 4; k++) { await put(x, z, k * Math.PI / 2); await sleep(k ? 260 : 700); all.push([await ev('__time(3,1)'), x, z, +(k * Math.PI / 2).toFixed(2)]); }
      all.sort((a, b) => b[0] - a[0]); views = []; for (const [, ...v] of all) if (views.length < 3 && !views.some((o) => Math.hypot(o[0] - v[0], o[1] - v[1]) < 1 && (o[2] === v[2] || views.length === 1))) views.push(v); r.views = views; r.scan = [all[0][0], all[all.length >> 1][0], all.at(-1)[0]].map((v) => +v.toFixed(1));
    }
    const ms = [], pairs = []; for (const v of views) { await put(...v); await sleep(1500); await settle(); if (has('pair')) { const { pic, ...q } = await ev(`__pair(${has('try')})`); pairs.push(q); ms.push(+q.was.toFixed(2)); if (has('pics')) fs.writeFileSync(file.replace(/[^/\\]*$/, `pair-${low ? 'low-' : ''}${map}-${ms.length}.jpg`), Buffer.from(pic.split(',')[1], 'base64')); if (has('each') && q.now > (low ? 5 : 8)) { const e = await ev('__each()'); console.log('   ', map, ms.length, '这一格', one(e.base), '最贵的：', e.list.slice(0, 9).map((x) => `${x[0]} ${x[2]}（${x[3]} 面）`).join('，')); } continue; } ms.push(+(await ev('__time()')).toFixed(2)); if (has('pics')) await shot(`${low ? 'low-' : ''}${map}-${ms.length}`); }
    if (pairs.length) console.log('   先画深度：', pairs.map((q) => `${one(q.was)}→${one(q.now)}（差 ${q.far.toFixed(2)}% 最大 ${q.top}）`).join('  '), '替身', pairs[0].n); r[key] = { ms, pairs, bench: +bench.toFixed(2), stats: await ev('__js.scene.debug.stats?.()') }; console.log(low ? '手机' : '一般', map.padEnd(13), ms.map(one).join(' / '), 'ms　标准画面', bench.toFixed(2), JSON.stringify(views), JSON.stringify(r[key].stats ?? ''), r.scan ? '扫 ' + r.scan.join('…') : '');
    if (has('why') && !low && Math.max(...ms) > 8) {
      await put(...views[ms.indexOf(Math.max(...ms))]); await sleep(1500); const a = await ev('__time()'); r.each = await ev('__each()'); await ev('window.__strip=true;__again()'); await sleep(400); await settle(); await sleep(800); const b = await ev('__time()'); await ev('__side(true)'); await sleep(500); await settle(); const c = await ev('__time()');
      r.why = { now: a, strip: b, front: c }; console.log('   为什么：现在', one(a), '不丢像素', one(b), '再只画正面', one(c), '｜', r.each.list.slice(0, 7).map((e) => `${e[0]} ${e[2]}`).join('，')); await ev('window.__strip=false;__side(false)');
    }
    fs.writeFileSync(file, JSON.stringify(res));
  }
  const desk = flags.find((f) => f.startsWith('desk='))?.slice(5).split(','), round = async (low) => { for (const map of !low && desk || list) { try { await go(map); await measure(map, low); } catch (e) { console.log(map, '失败', String(e.message ?? e).slice(0, 200)); } } };
  await round(false);
  if (has('phone')) {
    await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Page.reload'); await sleep(3000); await until("window.__js?.S?.status==='live'", 60); me = await ev('__js.S.me'); // 四核以下 = 低画质
    await until('!!window.__js?.scene?.renderer', 30); console.log('抗锯齿', await ev('__js.scene.renderer.getContext().getContextAttributes().antialias')); await round(true);
  }
  console.log('用了', Math.round((Date.now() - T0) / 1000), '秒');
}
