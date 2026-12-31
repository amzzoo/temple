// 桑奇大塔（#771）。?go= 直接到（#745）；各处直接摆位置（测试用），每一处连画 8 格再等显卡，量一格画多久；low 换低画质（四个核心以下的电脑、手机）再拍；
// walk 从祇园门外的大路走过来（网址用 go=jeta）；back 走到山路尽头，照真的换图回祇园
//   node scripts/shot.mjs <repo> "enter&debug&go=sanchi" <out.png> "__js.S.status==='live'" 40 scripts/shots/sanchi.mjs look [walk] [名字:x,z,yaw,pitch,dist …] [low:名字:x,z,yaw,pitch,dist …] [back]
import { kit } from './_kit.mjs';

export default async function (ctx) {
  const { ev, send, shot, sleep, args: [, ...views] } = ctx, { me, room, put, come, tour } = await kit(ctx, { whole: true });
  if (views.includes('walk')) { await come('jeta'); await put(57, 6, Math.PI, .1, 6); await sleep(1000); await shot('road'); await ev('__js.walker.to({x:57,z:23})'); }
  await come('sanchi'); console.log('到了', JSON.stringify(room.where(me)), await ev('JSON.stringify(__js.scene.debug.times)')); await tour(views.filter((v) => !['back', 'walk'].includes(v) && !v.startsWith('low:')));
  const low = views.filter((v) => v.startsWith('low:')).map((v) => v.slice(4)); if (low.length) { await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await ev("location.search=location.search.replace('go=jeta','go=sanchi')").catch(()=>0); /* 从祇园走过来的，重新载入要直接到这里 */ await sleep(2500); await come('sanchi'); await tour(low); await send('Emulation.clearDeviceMetricsOverride'); }
  if (views.includes('back')) { await put(7.4, 82, Math.PI); await sleep(400); await ev('__js.walker.to({x:8.3,z:87.2})'); await come('jeta'); await shot('back'); console.log('回到祇园', JSON.stringify(room.where(me))); }
}
