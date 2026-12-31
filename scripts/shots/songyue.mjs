// 嵩岳寺（#763）。?go= 直接到（#745）；各处直接摆位置（测试用），back 走到山路尽头，照真的换图回山水寺院；low 换低画质（四个核心以下的电脑、手机）再拍
//   node scripts/shot.mjs <repo> "enter&debug&go=songyue" <out.png> "__js.S.status==='live'" 40 scripts/shots/songyue.mjs look [名字:x,z,yaw,pitch,dist …] [low:名字:x,z,yaw,pitch,dist …] [back]
import { kit } from './_kit.mjs';

export default async function (ctx) {
  const { ev, send, shot, sleep, args: [, ...views] } = ctx, { me, room, put, come, stats, tour } = await kit(ctx), SLOW = { wait: 1500, say: stats };
  await come('songyue'); await sleep(1500); console.log('到了', JSON.stringify(room.where(me))); await tour(views.filter((v) => v !== 'back' && !v.startsWith('low:')), SLOW);
  const low = views.filter((v) => v.startsWith('low:')).map((v) => v.slice(4)); if (low.length) { await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await send('Page.reload'); await sleep(2500); await come('songyue'); await sleep(2500); await tour(low, SLOW); await send('Emulation.clearDeviceMetricsOverride'); }
  if (views.includes('back')) { await put(7.2, 71, 0); await sleep(400); await ev('__js.walker.to({x:7.2,z:75})'); await come('mountain'); await shot('back'); console.log('回到山水寺院', JSON.stringify(room.where(me))); }
}
