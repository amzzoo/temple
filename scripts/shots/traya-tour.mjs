// 忉利天从头走一遍（#710）：走进善法堂、起飞看全城、从宝阶上来、往北到夜摩天；手机竖屏起飞、须弥山起飞、?compare 来回切
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh&go=trayastrimsa" <out.png> "__js.S.map==='trayastrimsa'&&__js.S.status==='live'" 90 scripts/shots/traya-tour.mjs walk
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh&compare" <out.png> "__js.S.status==='live'" 60 scripts/shots/traya-tour.mjs phone
export default async function ({ app, ev, send, until, shot, sleep, args: [way = 'walk'] }) {
  const room = app.room, me = await ev('__js.S.me'), p = () => room.people.get(me), say = (...a) => console.log(...a), ok = (v, what) => { say(v ? '✓' : '✗ 不对：', what); if (!v) process.exitCode = 1; };
  const put = async (x, z, yaw = 0) => { Object.assign(p(), { x, z, dx: x, dz: z, fly: false, fh: 0, mt: room.now() }); p().last.go = 0; await ev(`(()=>{const q=__js.S.people.get(__js.S.me);Object.assign(q,{x:${x},z:${z},dx:${x},dz:${z},fly:false,fh:0,mt:Date.now()});__js.scene.debug.cam.yaw=${yaw}})()`); await sleep(900); };
  const to = (x, z) => ev(`__js.walker.to({x:${x},z:${z}})`), fly = () => ev(`document.querySelector('#bar [data-act="fly"]').click()`), info = async (what) => say(what, JSON.stringify(room.where(me)), await ev(`(()=>{const d=__js.scene.debug,q=d.people().find(q=>q.id===__js.S.me);return JSON.stringify({h:q?.h,stats:d.stats()})})()`));
  const enter = async (map) => { const w = room.maps[p().map ?? 'nalanda'].world, q = room.where(me), old = w.objects; w.objects = { test: { x: q.x, z: q.z, reach: 5, to: map } }; p().last.go = 0; await ev(`__js.send({t:'go',map:'${map}'})`); await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 40); w.objects = old; await ev('__js.scene.ready.then(()=>1)'); await sleep(1500); };
  const cost = () => ev(`(()=>{const r=__js.scene.renderer,g=r.getContext(),draw=r.render,px=new Uint8Array(4),ms=[];r.render=(s,c)=>{const t=performance.now();draw.call(r,s,c);if(!r.getRenderTarget()){g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);ms.push(performance.now()-t)}};return new Promise(done=>setTimeout(()=>{r.render=draw;ms.sort((a,b)=>a-b);done('一格 '+ms[ms.length>>1]?.toFixed(1)+' ms，九成 '+ms[Math.floor(ms.length*.9)]?.toFixed(1)+' ms，'+ms.length+' 格')},2500))})()`);
  await ev('__js.scene.ready?.then(()=>1)'); await sleep(1500);
  if (way === 'walk') {
    await shot('arrive'); await info('到了');
    await put(0, 44); await to(0, 11.5); await sleep(3500); await shot('hall-front'); await sleep(9500); await shot('hall'); await info('善法堂'); ok(Math.hypot(room.where(me).x, room.where(me).z - 11.5) < 1, '走进了善法堂');
    await put(47, 80); say('街上', await cost()); await info('街上');
    await put(0, 201); say('南边', await cost()); await fly(); await to(0, -195); await sleep(1200); await shot('fly-1'); await info('起飞'); await sleep(2800); await shot('fly-2'); await info('四秒'); await sleep(4500); await shot('fly-3'); await info('城上'); await sleep(6500); await shot('fly-4'); await info('过善法堂');
    await put(266, 48, Math.PI / 2); await fly(); await to(214, 48); await sleep(4500); await shot('stairs'); await info('宝阶');
    await put(0, -205); await to(0, -211); await until(`__js.S.map==='yama'&&__js.S.status==='live'`, 30); await ev('__js.scene.ready.then(()=>1)'); await sleep(1200); say('✓ 走到夜摩天'); await fly(); await to(0, -20); await sleep(1800); await shot('yama-fly'); await info('夜摩天起飞');
  } else {
    await enter('sumeru'); await fly(); await to(0, -60); await sleep(1900); await shot('sumeru-fly'); await info('须弥山起飞'); await until(`Math.abs(__js.S.people.get(__js.S.me).dz- -60)<30`, 5); await sleep(4000); await fly();
    await enter('trayastrimsa'); const press = (k) => ev(`[...document.querySelectorAll('#compare button')].find(b=>b.textContent==='${k}').click()`);
    await press('A'); await until('__js.scene.viewer?.active', 40); await sleep(1500); await shot('compare-A'); await press('B'); await until('!__js.scene.viewer'); await ev('__js.scene.ready.then(()=>1)'); await sleep(1200); say('✓ ?compare 切过去、切回来');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(900); await shot('phone');
    await put(0, 30, Math.PI); await fly(); await to(0, 195); for (const k of [1, 2, 3]) { await sleep(700); await shot('phone-fly-' + k); await info('手机起飞 ' + k); } await sleep(3500); await shot('phone-fly-4'); await info('手机城上');
    await put(0, 30); await to(0, -195); for (const k of [1, 2]) { await sleep(700); await shot('phone-over-' + k); await info('越过善法堂 ' + k); }
    await put(-150, -146); await shot('phone-tree');
    await send('Emulation.clearDeviceMetricsOverride'); await sleep(600); await put(0, 30); await to(0, 11.5); await sleep(8500); await shot('hall'); await info('善法堂'); ok(Math.hypot(room.where(me).x, room.where(me).z - 11.5) < 1, '走进了善法堂');
    await put(0, 201); await ev(`(()=>{const r=__js.scene.renderer,draw=r.render;r.render=(s,c)=>{window.__ground=s.getObjectByName('ground')||window.__ground;draw.call(r,s,c)}})()`); await sleep(300); for (const k of [0, 1, 0, 1]) { await ev(`window.__ground.renderOrder=${k}`); say('南边，地', k ? '最后画' : '先画', await cost()); }
  }
}
