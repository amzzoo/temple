// 婆罗浮屠（#778）。?go= 直接到（#745）；look 各处直接摆位置（测试用），walk 照真的走过去
//   node scripts/shot.mjs <repo> "enter&debug&go=borobudur" <out.png> "__js.S.status==='live'" 40 scripts/shots/borobudur.mjs look [名字:x,z,yaw,pitch,dist …] [phone]
//   node scripts/shot.mjs <repo> "enter&debug&go=sanchi" <out.png> "__js.S.status==='live'" 40 scripts/shots/borobudur.mjs walk   从桑奇西坡走过来，进第一廊，再直上圆台
import { kit } from './_kit.mjs';

// soft.mjs 画的机位（不开浏览器）：数组是走路镜头 [x, z, yaw, pitch, dist]
export const VIEWS = { east: [50.6, 0, 1.57, .1], corner: [47.4, -44, 0, .1], gallery: [47.5, -12, 3.5, .1, 5], inner: [28.4, 0, 1.57, .1], whole: { at: [70, 40], cam: [120, 55, 100], look: [0, 10, 0] }, phone: { at: [50.6, 0], cam: [66, 8, 4], look: [0, 14, 0], tall: true } };
export default async function (ctx) {
  const { ev, send, shot, sleep, args: [mode, ...views] } = ctx, { me, room, p, cam, put, come, stats } = await kit(ctx, { pitch: .12, camDist: 6 });
  if (mode === 'walk') {
    const to = (x, z) => ev(`__js.walker.to({x:${x},z:${z}})`), at = () => room.where(me), when = async (ok, s = 60) => { const stop = Date.now() + s * 1000; while (!ok(at())) { if (Date.now() > stop) throw new Error('走不到，停在 ' + JSON.stringify(at())); await sleep(80); } }, T0 = Date.now(), snap = async (name) => { await shot(name); console.log(((Date.now() - T0) / 1000).toFixed(1) + ' 秒', name, JSON.stringify(at()), await stats()); };
    await come('sanchi'); await put(-27, 0, 1.57, .16, 8); await sleep(1500); await snap('entrance'); await to(-36.9, 0); await when(() => p().map === 'borobudur', 20); await come('borobudur'); await sleep(2500); await snap('arrive');
    await put(50.6, 0, 1.57, .1); await to(47.5, -5); await when((q) => q.z < -4.6); await sleep(500); await snap('turn'); await to(47.5, -30); await sleep(2500); await snap('gallery'); await put(47.4, -44, 0, .1); await to(40, -47.5); await when((q) => q.x < 44); await snap('corner'); await put(28.4, 0, 1.57, .1); await sleep(600); await to(20.2, 0); await when((q) => q.x < 20.4); await sleep(700); await snap('out'); await cam(-1.57, .155, 6.6); await sleep(6500); await snap('sunrise'); await to(14.2, -14.2); await sleep(3500); await snap('circle'); return;
  }
  await come('borobudur'); await sleep(2500); await shot('arrive'); console.log('到了', JSON.stringify(room.where(me)), await stats());
  for (const v of views.filter((s) => s.includes(':'))) { const [name, at] = v.split(':'), a = at.split(',').map(Number); await put(...a); await sleep(2600); if (name.startsWith('sun')) await sleep(9000); await shot(name); console.log(name, await stats()); }
  if (views.includes('phone')) { await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await send('Page.reload'); await sleep(2500); await come('borobudur'); await sleep(4000); await shot('phone'); console.log('手机', await stats()); await put(47.5, -12, 3.5, .1, 5); await sleep(3000); await shot('phone-g1'); await put(20.2, 0, -1.57, .2, 6); await sleep(12000); await shot('phone-sun'); await send('Emulation.clearDeviceMetricsOverride'); await sleep(400); }
}
