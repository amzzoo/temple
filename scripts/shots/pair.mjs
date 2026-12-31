// 同一次 Chrome 里新旧轮流量一格画多久（1280×720）。两次打开 Chrome 的数字不能直接比：显卡会降频，画布大小也可能不同。
//   node scripts/shot.mjs <新的工作树> "enter&debug&lang=zh&hour=12&go=<地图>" <out.png> "__js.S.status==='live'" 60 <新的工作树>/scripts/shots/pair.mjs <旧的工作树|-> <地图[,地图…]> [选项…]
// 旧的工作树另起一个服务器（3961），同一个 Chrome 轮流打开新、旧各几轮；写 - 就只量新的。位置默认用 cost.mjs 的 HEAVY。
//   at=x,z,看向[;x,z,看向…]　eye=x,y,z,看x,看y,看z,视角[;…]　自己给位置（eye 直接钉住镜头，人站在镜头底下）　rounds=3 几轮　pics 新旧各拍一张
//   off=名字　不比新旧，比场景里这一件（组）开、关，例如 off=devas　　try=<档.json>　{"说法":["换上的 js","换回来的 js"]}，每一样都和「现在」轮流量
//   each　列出每一处最贵的十件（一件件藏起来量，慢）
// 看差多少，也要看每轮之间跳多少：差得比跳动小，只能说看不出变慢。一次几分钟，全机只能开一个 Chrome，地图别一次给太多。
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { HEAVY, PAGE } from './cost.mjs';
const PORT = 3961, f = (v) => v.toFixed(2), mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1], row = (l) => l.map(f).join(' ');
const PIN = `(()=>{const r=__js.scene.renderer;if(r.__pin)return;r.__pin=true;const raw=r.render.bind(r);r.render=(s,c)=>{const v=window.__v;if(v&&c.isPerspectiveCamera&&!r.getRenderTarget()){c.position.set(v[0],v[1],v[2]);c.up.set(0,1,0);c.lookAt(v[3],v[4],v[5]);c.fov=v[6]||50;c.updateProjectionMatrix();c.updateMatrixWorld();}raw(s,c);}})()`; // 要先于 PAGE 包上，量的时候才用得到
export function options(args) {
  const [old, maps, ...rest] = args, o = { old: old === '-' ? null : old, maps: (maps || '').split(',').filter(Boolean), rounds: 3, views: null };
  const rows = (t, n) => t.split(';').map((q) => { const v = q.split(',').map(Number); if (v.length < n || v.some((x) => !Number.isFinite(x))) throw new Error('位置写错了：' + q); return v; });
  for (const a of rest) { const i = a.indexOf('='), k = i < 0 ? a : a.slice(0, i), v = a.slice(i + 1); if (k === 'at') o.views = [...o.views ?? [], ...rows(v, 3)]; else if (k === 'eye') o.views = [...o.views ?? [], ...rows(v, 6).map((q) => [q[0], q[2], 0, q])]; else if (k === 'rounds') o.rounds = Math.max(1, +v || 3); else if (k === 'pics' || k === 'each') o[k] = true; else if (k === 'off' || k === 'try') o[k] = v; else throw new Error('不认得：' + a); }
  if (!o.maps.length) throw new Error('要写地图'); if (o.views && o.maps.length > 1) throw new Error('自己给位置时一次只能一张地图'); return o;
}
export default async function ({ app, send, ev, until, sleep, shot, repo, port, args }) {
  const o = options(args), T0 = Date.now(), dir = o.old && fs.mkdtempSync(path.join(os.tmpdir(), 'js-pair-')), swap = o.off || o.try;
  const old = o.old && !swap ? (await import(pathToFileURL(path.join(o.old, 'server/main.js')))).start({ PORT: String(PORT), HOST: '127.0.0.1', ADMIN_PORT: 'off', QUIET: '1', DATA_DIR: dir + '/data' }) : null;
  const tries = o.try ? JSON.parse(fs.readFileSync(o.try, 'utf8')) : o.off ? { [`没有 ${o.off}`]: ['', ''].map((_, i) => `(()=>{const l=[];__scene.traverse(q=>{if(q.name===${JSON.stringify(o.off)})q.traverse(m=>{if((m.isMesh||m.isPoints||m.isSprite)&&!m.userData.depthOnly)l.push(m)})});if(!l.length)throw new Error('场景里没有 ${o.off}');for(const m of l){m.__mask??=m.layers.mask;m.layers.mask=${i ? 'm.__mask' : 0}}return l.length})()`) } : null;
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const js = async (e) => { const r = await ev(`(async()=>{try{return {v:await(${e})}}catch(x){return {e:String(x?.message??x)}}})()`); if (!r || r.e) throw new Error(r?.e ?? '没有回来：' + e.slice(0, 60)); return r.v; };
  const open = async (map, isNew) => {
    await send('Page.navigate', { url: 'about:blank' }); await sleep(300); await send('Page.navigate', { url: `http://127.0.0.1:${isNew ? port : PORT}/?enter&debug&lang=zh&hour=12&go=${map}` }); await sleep(1500);
    await until(`window.__js?.S?.status==='live'&&(__js.S.map??'nalanda')==='${map}'&&!!__js.scene?.renderer`, 60); await js('__js.scene.ready?.then?.(()=>1)??1'); await js('__js.scene.complete?.then?.(()=>1)??1'); await sleep(2500);
    const size = await js(`__js.scene.renderer.domElement.width+'x'+__js.scene.renderer.domElement.height`); if (size !== '1280x720') throw new Error('画布是 ' + size + '，不是 1280x720，数字不能用'); await ev(PIN); await ev(PAGE);
  };
  const put = async (server, [x, z, yaw, eye], wait) => {
    Object.assign(server.room.people.get(await ev('__js.S.me')), { x, z, dx: x, dz: z, mt: Date.now() });
    await ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()});window.__v=${JSON.stringify(eye ?? null)};Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:.155,dist:6.6});window.dispatchEvent(new Event('resize'))})()`); await sleep(wait); await js('__time(2,1)');
  };
  try {
    for (const map of o.maps) {
      const views = o.views ?? HEAVY[map]; if (!views) { console.log(map, '没有位置：用 at= 或 eye= 给'); continue; }
      if (swap) {
        await open(map, true);
        for (const [i, v] of views.entries()) {
          await put(app, v, 5000); const now = [], got = {}, names = Object.keys(tries);
          for (let k = 0; k < o.rounds; k++) for (const n of k % 2 ? [...names].reverse() : names) { now.push(await js('__time(8,3)')); await js(tries[n][0]); await sleep(150); try { (got[n] ??= []).push([now.at(-1), await js('__time(8,3)')]); } finally { await js(tries[n][1]); await sleep(150); } }
          console.log(map, i + 1, '现在', f(mid(now)), '标准', f(await js('__bench()'))); for (const [n, l] of Object.entries(got)) console.log('   ', n, f(mid(l.map((q) => q[1]))), '差（逐对取中位）', f(mid(l.map((q) => q[1] - q[0]))), '｜每对', row(l.map((q) => q[1] - q[0])));
          if (o.pics) await shot(`${map}-${i + 1}`); if (o.each) { const e = await js('__each()'); console.log('    最贵：', e.list.slice(0, 10).map((q) => `${q[0]} ${q[2]}（${q[3]} 面）`).join('，')); }
        } continue;
      }
      const got = views.map(() => ({ 新: [], 旧: [] }));
      for (let k = 0; k < o.rounds; k++) for (const isNew of old ? (k % 2 ? [false, true] : [true, false]) : [true]) {
        await open(map, isNew); for (const [i, v] of views.entries()) { await put(isNew ? app : old, v, 2200); got[i][isNew ? '新' : '旧'].push(await js('__time(8,5)')); if (o.pics && !k) await shot(`${map}-${i + 1}-${isNew ? 'new' : 'old'}`); if (o.each && !k && isNew) { const e = await js('__each()'); console.log('    最贵：', map, i + 1, e.list.slice(0, 10).map((q) => `${q[0]} ${q[2]}（${q[3]} 面）`).join('，')); } }
      }
      for (const [i, r] of got.entries()) console.log(map, i + 1, '新', f(mid(r.新)), ...(old ? ['旧', f(mid(r.旧)), '差', f(mid(r.新) - mid(r.旧))] : []), '｜每轮 新', row(r.新), ...(old ? ['旧', row(r.旧)] : []));
    }
  } finally { await old?.stop(); if (dir) fs.rmSync(dir, { recursive: true, force: true }); console.log('用了', Math.round((Date.now() - T0) / 1000), '秒'); }
}
