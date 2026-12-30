// 婆罗浮屠（#778）。?go= 直接到（#745）；look 各处直接摆位置（测试用），walk 照真的走过去
//   node scripts/shot.mjs <repo> "enter&debug&go=borobudur" <out.png> "__js.S.status==='live'" 40 scripts/shots/borobudur.mjs look [名字:x,z,yaw,pitch,dist …] [phone]
//   node scripts/shot.mjs <repo> "enter&debug&go=sanchi" <out.png> "__js.S.status==='live'" 40 scripts/shots/borobudur.mjs walk   从桑奇西坡走过来，进第一廊，再直上圆台
export default async function ({ app, ev, send, until, shot, sleep, args: [mode, ...views] }) {
  const me = await ev('__js.S.me'), room = app.room, p = () => room.people.get(me), stats = () => ev('JSON.stringify([__js.scene.debug.stats(),__js.scene.debug.placeholder])');
  const cam = (yaw, pitch = .12, dist = 6) => ev(`Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})`);
  const put = async (x, z, yaw, pitch = .12, dist = 6.6) => { Object.assign(p(), { x, z, dx: x, dz: z, mt: Date.now() }); await ev(`Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()})`); await cam(yaw, pitch, dist); };
  const come = async (map) => { await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 60); await ev('__js.scene.ready.then(()=>1)'); await sleep(1500); };
  if (mode === 'walk') {
    const to = (x, z) => ev(`__js.walker.to({x:${x},z:${z}})`), at = () => room.where(me), when = async (ok, s = 60) => { const stop = Date.now() + s * 1000; while (!ok(at())) { if (Date.now() > stop) throw new Error('走不到，停在 ' + JSON.stringify(at())); await sleep(80); } }, T0 = Date.now(), snap = async (name) => { await shot(name); console.log(((Date.now() - T0) / 1000).toFixed(1) + ' 秒', name, JSON.stringify(at()), await stats()); };
    await come('sanchi'); await put(-27, 0, 1.57, .16, 8); await sleep(1500); await snap('entrance'); await to(-36.9, 0); await when(() => p().map === 'borobudur', 20); await come('borobudur'); await sleep(2500); await snap('arrive');
    await put(50.6, 0, 1.57, .1); await to(47.5, -5); await when((q) => q.z < -4.6); await sleep(500); await snap('turn'); await to(47.5, -30); await sleep(3500); await snap('gallery'); await put(28.4, 0, 1.57, .1); await sleep(600); await to(20.2, 0); await when((q) => q.x < 20.4); await sleep(700); await snap('out'); await sleep(7000); await snap('sunrise'); return;
  }
  await come('borobudur'); await sleep(2500); await shot('arrive'); console.log('到了', JSON.stringify(room.where(me)), await stats());
  for (const v of views.filter((s) => s.includes(':'))) { const [name, at] = v.split(':'), a = at.split(',').map(Number); await put(...a); await sleep(2600); if (name.startsWith('sun')) await sleep(9000); await shot(name); console.log(name, await stats()); }
  if (views.includes('phone')) { await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await send('Page.reload'); await sleep(2500); await come('borobudur'); await sleep(4000); await shot('phone'); console.log('手机', await stats()); await put(47.5, -12, 3.5, .1, 5); await sleep(3000); await shot('phone-g1'); await put(20.2, 0, -1.57, .2, 6); await sleep(12000); await shot('phone-sun'); await send('Emulation.clearDeviceMetricsOverride'); await sleep(400); }
}
