// 佛光寺从头走一遍（#714）：云顶塔院的山路 → 山门 → 陡阶 → 东大殿 → 手机竖屏 → 走回山路口。全程平常的走路和换图，不摆位置
//   node scripts/shot.mjs <repo> "enter&debug&go=foguang" <out.png> "__js.S.map==='mountain'" 90 scripts/shots/foguang.mjs
export default async function ({ app, ev, send, until, shot, sleep }) {
  const me = await ev('__js.S.me'), at = () => app.room.where(me), S = '__js.S.people.get(__js.S.me)';
  const stats = async (n) => console.log(n, JSON.stringify(at()), await ev(`JSON.stringify([__js.scene.debug.stats(),__js.scene.debug.placeholder])`), await ev(`new Promise(r=>{let n=0,a;const f=t=>{a??=t;if(++n>40)r(Math.round((t-a)/40*10)/10+' ms/格');else requestAnimationFrame(f)};requestAnimationFrame(f)})`));
  const cam = (yaw, pitch, dist) => ev(`Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})`);
  const past = async (test, s = 60) => { for (let i = 0; i < s * 5; i++) { if (test(at())) return; await sleep(200); } throw new Error('走不到 ' + JSON.stringify(at())); };
  const walk = async (x, z) => { await ev(`__js.walker.to({x:${x},z:${z}})`); await past((p) => Math.hypot(p.x - x, p.z - z) < .3, 80); await sleep(700); };
  await past((p) => p.x < -88); await cam(1.45, .16, 8); await sleep(600); await shot('trail'); await stats('山路');
  await past((p) => p.x < -100); await cam(1.1, .12, 5); await shot('trail-end');
  await until(`__js.S.map==='foguang'&&__js.S.status==='live'`, 40); await ev('__js.scene.ready.then(()=>1)'); await sleep(4200); await shot('arrive'); await stats('到了');
  await ev(`__js.walker.to({x:33,z:-1.2})`); await past((p) => p.x > 16); await shot('kiln-in'); await past((p) => p.x > 20); await shot('kiln-out'); await past((p) => p.x > 24); await shot('stairs');
  await past((p) => p.x > 32.8); await sleep(800); await cam(-1.2, .06, 6.6); await sleep(800); await shot('terrace'); await stats('高台');
  await walk(47, -1.5); await cam(-1.9, .1, 6.6); await sleep(800); await shot('hall'); await stats('殿里');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await walk(38.2, 1.8); await cam(-1.25, .1, 6.6); await sleep(1200); await shot('phone'); await send('Emulation.clearDeviceMetricsOverride'); await sleep(500);
  await ev('__js.walker.to(' + JSON.stringify({ x: -54.4, z: 0 }) + ')'); await until(`__js.S.map==='mountain'&&__js.S.status==='live'`, 90); await ev('__js.scene.ready.then(()=>1)'); await sleep(3500); await shot('back'); await stats('回到山水寺院');
}
