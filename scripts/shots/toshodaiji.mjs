// 唐招提寺（#777）。?go= 直接到（#745）；各处直接摆位置（测试用），每一处连画 8 格再等显卡，量一格画多久；low 换低画质（四个核心以下的电脑、手机）再拍；
// walk 从山水寺院佛塔正南的湖岸走过来（网址用 go=mountain）；back 走出南边的路，照真的换图回去
//   node scripts/shot.mjs <repo> "enter&debug&go=toshodaiji" <out.png> "__js.S.status==='live'" 40 scripts/shots/toshodaiji.mjs look [walk] [名字:x,z,yaw,pitch,dist …] [low:名字:x,z,yaw,pitch,dist …] [back]
import { kit } from './_kit.mjs';

export default async function (ctx) {
  const { ev, send, shot, sleep, args: [, ...views] } = ctx, { me, room, put, come, tour } = await kit(ctx, { whole: true });
  if (views.includes('walk')) { await come('mountain'); await put(88.4, 17.5, 0, .2, 7); await sleep(1000); await shot('road'); await ev('__js.walker.to({x:88.4,z:25.2})'); }
  await come('toshodaiji'); console.log('到了', JSON.stringify(room.where(me)), await ev('JSON.stringify(__js.scene.debug.times)')); await tour(views.filter((v) => !['back', 'walk'].includes(v) && !v.startsWith('low:')));
  const low = views.filter((v) => v.startsWith('low:')).map((v) => v.slice(4)); if (low.length) { await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await ev("location.search=location.search.replace('go=mountain','go=toshodaiji')").catch(()=>0); /* 从湖岸走过来的，重新载入要直接到这里 */ await sleep(2500); await come('toshodaiji'); await tour(low); await send('Emulation.clearDeviceMetricsOverride'); }
  if (views.includes('back')) { await put(0, 109, Math.PI); await sleep(400); await ev('__js.walker.to({x:0,z:113.4})'); await come('mountain'); await shot('back'); console.log('回到山水寺院', JSON.stringify(room.where(me))); }
}
