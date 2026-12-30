// 莫高窟（#738）。?go= 直接到（#745）；各处直接摆位置（测试用），walk 照真的走过去进窟，back 走到东岸尽头，照真的换图回山水寺院
//   node scripts/shot.mjs <repo> "enter&debug&go=mogao" <out.png> "__js.S.status==='live'" 40 scripts/shots/mogao.mjs look [名字:x,z,yaw,pitch,dist …] [phone] [back]
//   node scripts/shot.mjs <repo> "enter&debug&go=mogao" <out.png> "__js.S.status==='live'" 40 scripts/shots/mogao.mjs cost   同一次打开，量莫高窟和祇园一格多久，再拍低画质
const COST = { mogao: [[49, 32, 1.57], [-30, 6, 1.9], [-48.4, -31, .2], [-54.6, -25, 1.57]], jeta: [[24, 0, 1.57], [57, 0, 1.57], [-6, 0, 1.57]] };
export default async function ({ app, ev, send, until, shot, sleep, args: [mode, ...views] }) {
  const me = await ev('__js.S.me'), room = app.room, p = () => room.people.get(me), stats = () => ev('JSON.stringify([__js.scene.debug.stats(),__js.scene.debug.placeholder])');
  const put = async (x, z, yaw, pitch = .155, dist = 6.6) => { Object.assign(p(), { x, z, dx: x, dz: z, mt: Date.now() }); await ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()});Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})})()`); };
  const come = async (map) => { await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 60); await ev('__js.scene.ready.then(()=>1)'); await sleep(1500); };
  if (mode === 'cost') {
    const go = async (map) => { const w = room.maps[p().map].world, q = p(); w.objects.test = { x: q.x, z: q.z, reach: 5, to: map }; q.last.go = 0; await ev(`__js.send({t:'go',map:'${map}'})`); await come(map); delete w.objects.test; };
    await come('mogao'); const wrap = () => ev(`(()=>{const r=__js.scene.renderer;if(r.__timed)return;r.__timed=true;const g=r.getContext(),draw=r.render.bind(r),px=new Uint8Array(4);window.__ms=[];r.render=(s,c)=>{const t=performance.now();draw(s,c);if(!r.getRenderTarget()){g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);__ms.push(performance.now()-t);}};})()`);
    for (const map of ['mogao', 'jeta']) {
      if (map === 'jeta') await go('jeta');
      await wrap(); for (const [x, z, yaw] of COST[map]) { await put(x, z, yaw); await sleep(2500); console.log(map, x + ',' + z, await ev(`(()=>{__ms.length=0;return new Promise(r=>setTimeout(()=>{const a=__ms.sort((p,q)=>p-q);r('中位 '+a[a.length>>1].toFixed(2)+' ms，九成 '+a[Math.floor(a.length*.9)].toFixed(2)+' ms，'+a.length+' 格')},2500));})()`), await stats()); }
    }
    await go('mogao'); await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Page.reload'); await sleep(2500); await come('mogao'); await sleep(6000); // 四个核心以下的电脑、手机用低画质
    for (const [name, ...at] of [['low', 49, 32, 1.57], ['low-foot', -30, 6, 1.9, .05, 8], ['low-285', -54.4, -25, 1.57, .1, 4]]) { await put(...at); await sleep(4500); await shot(name); console.log(name, await stats()); }
    return;
  }
  if (mode === 'walk') { // 开在 ?go=mountain：从松风院走上小路，换图，再一路真的走进第 45 窟、第 285 窟（约 110 秒）
    const cam = (yaw, pitch = .1, dist = 5) => ev(`Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})`), to = (x, z) => ev(`__js.walker.to({x:${x},z:${z}})`), at = () => room.where(me), when = async (ok, s = 60) => { const stop = Date.now() + s * 1000; while (!ok(at())) { if (Date.now() > stop) throw new Error('走不到，停在 ' + JSON.stringify(at())); await sleep(80); } };
    const T0 = Date.now(), snap = async (name) => { await shot(name); console.log(((Date.now() - T0) / 1000).toFixed(1) + ' 秒', name, JSON.stringify(at()), await stats()); };
    await put(-40, 14.6, 3.14, .3, 8); await sleep(900); await snap('entrance'); await to(-40, 23.2); await when(() => p().map === 'mogao', 12); await until("__js.S.map==='mogao'&&__js.S.status==='live'", 20); await ev('__js.scene.ready.then(()=>1)'); await cam(1.57, .12, 7);
    await to(-57, 18.8); await when((q) => q.x < -30); await snap('foot'); await when((q) => q.x < -51.5); await cam(1.57, .08, 3.4); await snap('dark45'); await when((q) => q.x < -56.6); await sleep(1500); await snap('in45');
    await to(-56.4, -25.6); await when((q) => q.z < -12 && q.x > -51); await cam(.5, .12, 6); await snap('plank'); await when((q) => q.x < -52.5 && q.z < -20); await cam(1.57, .08, 3.4); await snap('dark285'); await when((q) => q.x < -56 && q.z < -24); await sleep(1500); await snap('in285'); await cam(2.35, .06, 3); await sleep(400); await snap('lamp'); await cam(.5, .04, 3); await sleep(400); await snap('cells'); await cam(-1.35, .05, 3); await sleep(400); await snap('door'); return;
  }
  await come('mogao'); await shot('arrive'); console.log('到了', JSON.stringify(room.where(me)), await stats()); await sleep(4000);
  for (const v of views.filter((s) => s.includes(':'))) { const [name, at] = v.split(':'), a = at.split(',').map(Number); await put(...a); await sleep(name.startsWith('dark') ? 150 : a[0] < -49 ? 4500 : 1700); await shot(name); console.log(name, await stats()); }
  if (views.includes('phone')) { await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await put(-36, 14, 1.4); await sleep(1500); await shot('phone'); await put(-54.6, -25, 1.57); await sleep(5000); await shot('phone-285'); await send('Emulation.clearDeviceMetricsOverride'); await sleep(400); }
  if (views.includes('back')) { await put(53, 30, 1.57); await sleep(400); await ev('__js.walker.to({x:56.4,z:30})'); await come('mountain'); await ev('Object.assign(__js.scene.debug.cam,{yaw:3.14,pitch:.3,dist:9})'); await sleep(1500); await shot('back'); console.log('回到山水寺院', JSON.stringify(room.where(me))); }
}
