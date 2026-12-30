// 阿旃陀（#772）。?go= 直接到（#745）；各处直接摆位置（测试用），walk 照真的走过去
//   node scripts/shot.mjs <repo> "enter&debug&go=ajanta" <out.png> "__js.S.status==='live'" 40 scripts/shots/ajanta.mjs look [名字:x,z,yaw,pitch,dist …] [phone] [back]
//   node scripts/shot.mjs <repo> "enter&debug&go=mogao" <out.png> "__js.S.status==='live'" 40 scripts/shots/ajanta.mjs walk   从莫高窟崖下走过来，上石阶，进第 17、19 窟
export default async function ({ app, ev, send, until, shot, sleep, args: [mode, ...views] }) {
  const me = await ev('__js.S.me'), room = app.room, p = () => room.people.get(me), stats = () => ev('JSON.stringify([__js.scene.debug.stats(),__js.scene.debug.placeholder])');
  const cam = (yaw, pitch = .12, dist = 6) => ev(`Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})`);
  const put = async (x, z, yaw, pitch = .12, dist = 6.6) => { Object.assign(p(), { x, z, dx: x, dz: z, mt: Date.now() }); await ev(`Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()})`); await cam(yaw, pitch, dist); };
  const come = async (map) => { await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 60); await ev('__js.scene.ready.then(()=>1)'); await sleep(1500); };
  if (mode === 'walk') {
    const to = (x, z) => ev(`__js.walker.to({x:${x},z:${z}})`), at = () => room.where(me), when = async (ok, s = 60) => { const stop = Date.now() + s * 1000; while (!ok(at())) { if (Date.now() > stop) throw new Error('走不到，停在 ' + JSON.stringify(at())); await sleep(80); } };
    const T0 = Date.now(), snap = async (name) => { await shot(name); console.log(((Date.now() - T0) / 1000).toFixed(1) + ' 秒', name, JSON.stringify(at()), await stats()); };
    await come('mogao'); await put(-33, -20, 0, .16, 8); await sleep(1200); await snap('entrance'); await to(-27.9, -37.3); await when(() => p().map === 'ajanta', 15); await come('ajanta'); await snap('arrive');
    await put(52, -16, 1.45, .1, 7); await to(38, -19); await when((q) => q.x < 41); await snap('stairs'); await put(-17, -27.4, 1.2, .08, 5); await snap('porch17'); await to(-22, -36); await cam(.25, .06, 4); await when((q) => q.z < -30.4); await snap('dark17'); await when((q) => q.z < -35.6); await sleep(1800); await snap('in17');
    await put(-48.6, 6, 1.57, .02, 5); await to(-62.6, 6.4); await when((q) => q.x < -62); await sleep(1800); await snap('in19'); await to(-74, 6); await when((q) => q.x < -73.4); await cam(-1.57, .1, 3); await sleep(500); await snap('round19'); return;
  }
  await come('ajanta'); await shot('arrive'); console.log('到了', JSON.stringify(room.where(me)), await stats()); await sleep(3500);
  for (const v of views.filter((s) => s.includes(':'))) { const [name, at] = v.split(':'), a = at.split(',').map(Number); await put(...a); await sleep(name.startsWith('dark') ? 150 : a[1] < -30 || a[0] < -60 ? 4200 : 1300); await shot(name); console.log(name, await stats()); }
  if (views.includes('phone')) { await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await send('Page.reload'); await sleep(2500); await come('ajanta'); await sleep(5000); await shot('phone'); console.log('手机', await stats()); await put(-22, -42, .1, .04, 4.4); await sleep(4000); await shot('phone-17'); await put(-64, 6.3, 1.57, 0, 3.6); await sleep(3500); await shot('phone-19'); await send('Emulation.clearDeviceMetricsOverride'); await sleep(400); }
  if (views.includes('back')) { await put(89, 8, -1.57); await sleep(400); await ev('__js.walker.to({x:92.2,z:8})'); await come('mogao'); await cam(0, .2, 8); await sleep(1500); await shot('back'); console.log('回到莫高窟', JSON.stringify(room.where(me))); }
}
