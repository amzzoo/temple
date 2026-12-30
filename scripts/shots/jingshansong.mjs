// 南宋径山寺从头走一遍（#736）：佛塔后面的山路 → 双径 → 五凤楼 → 院子 → 长廊 → 僧堂 → 后院 → 井 → 手机竖屏 → 走回山路口。全程平常的走路和换图，不摆位置
//   node scripts/shot.mjs <repo> "enter&debug&go=jingshansong" <out.png> "__js.S.map==='mountain'" 90 scripts/shots/jingshansong.mjs
export default async function ({ app, ev, send, until, shot, sleep }) {
  const me = await ev('__js.S.me'), at = () => app.room.where(me);
  const stats = async (n) => console.log(n, JSON.stringify(at()), await ev(`JSON.stringify([__js.scene.debug.stats(),__js.scene.debug.placeholder])`), await ev(`new Promise(r=>{let n=0,a;const f=t=>{a??=t;if(++n>40)r(Math.round((t-a)/40*10)/10+' ms/格');else requestAnimationFrame(f)};requestAnimationFrame(f)})`));
  const cam = (yaw, pitch, dist) => ev(`Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})`);
  const past = async (test, s = 60) => { for (let i = 0; i < s * 5; i++) { if (test(at())) return; await sleep(200); } throw new Error('走不到 ' + JSON.stringify(at())); };
  const walk = async (x, z) => { await ev(`__js.walker.to({x:${x},z:${z}})`); await past((p) => Math.hypot(p.x - x, p.z - z) < .4, 80); await sleep(500); };
  const see = async (name, yaw, pitch, dist) => { await cam(yaw, pitch, dist); await sleep(700); await shot(name); await stats(name); };
  await past((p) => p.x > 91 && p.z < -29, 80); await see('trail', .1, .14, 7);
  await until(`__js.S.map==='jingshansong'&&__js.S.status==='live'`, 40); await ev('__js.scene.ready.then(()=>1)'); await sleep(4200); await shot('arrive'); await stats('到了');
  await walk(-9.5, 55); await see('path', -.5, .05, 5); await walk(0, 44.6); await see('gate', 0, -.02, 7); await walk(0, 31.5); await see('gateway', 0, .04, 5);
  await walk(6, 21); await see('court', .35, .02, 7); await walk(-24, 6); await see('corridor', 0, .06, 5); await walk(-27.6, -12); await walk(-32, -9); await see('outer', 1.0, .1, 4.5); await walk(-37.5, -12); await see('link', 1.57, .02, 5);
  await walk(-43, -11); await see('hall', 1.35, .08, 5.5); await walk(-50.6, -4); await see('beds', 2.6, .12, 4); await walk(-57, -9.4); await see('hearth', -1.0, .1, 4.5); await walk(-43, -5); await see('light', 3.0, .16, 4);
  await walk(-20, -23.5); await walk(-6, -30); await see('rear', -.2, .0, 7); await walk(34, -37.5); await see('well', -.4, .1, 6); await walk(28.5, 6); await see('bell', -1.0, -.05, 7);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await walk(3, 23); await see('phone', .1, .02, 7); await send('Emulation.clearDeviceMetricsOverride'); await sleep(500);
  await ev('__js.walker.to(' + JSON.stringify({ x: 0, z: 65.6 }) + ')'); await until(`__js.S.map==='mountain'&&__js.S.status==='live'`, 90); await ev('__js.scene.ready.then(()=>1)'); await sleep(3000); await shot('back'); await stats('回到山水寺院');
}
