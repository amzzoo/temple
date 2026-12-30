// 嵩岳寺（#763）。?go= 直接到（#745）；各处直接摆位置（测试用），back 走到山路尽头，照真的换图回山水寺院；low 换低画质（四个核心以下的电脑、手机）再拍
//   node scripts/shot.mjs <repo> "enter&debug&go=songyue" <out.png> "__js.S.status==='live'" 40 scripts/shots/songyue.mjs look [名字:x,z,yaw,pitch,dist …] [low:名字:x,z,yaw,pitch,dist …] [back]
export default async function ({ app, ev, send, until, shot, sleep, args: [, ...views] }) {
  const me = await ev('__js.S.me'), room = app.room, p = () => room.people.get(me), stats = () => ev('JSON.stringify([__js.scene.debug.stats(),__js.scene.debug.placeholder])');
  const put = async (x, z, yaw, pitch = .155, dist = 6.6) => { Object.assign(p(), { x, z, dx: x, dz: z, mt: Date.now() }); await ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()});Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})})()`); };
  const come = async (map) => { await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 60); await ev('__js.scene.ready.then(()=>1)'); await sleep(1500); };
  const tour = async (list) => { for (const v of list) { const [name, at] = v.split(':'); if (at) { await put(...at.split(',').map(Number)); await sleep(1500); } await shot(name); console.log(name, await stats()); } };
  await come('songyue'); await sleep(1500); console.log('到了', JSON.stringify(room.where(me))); await tour(views.filter((v) => v !== 'back' && !v.startsWith('low:')));
  const low = views.filter((v) => v.startsWith('low:')).map((v) => v.slice(4)); if (low.length) { await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await send('Page.reload'); await sleep(2500); await come('songyue'); await sleep(2500); await tour(low); await send('Emulation.clearDeviceMetricsOverride'); }
  if (views.includes('back')) { await put(7.2, 71, 0); await sleep(400); await ev('__js.walker.to({x:7.2,z:75})'); await come('mountain'); await shot('back'); console.log('回到山水寺院', JSON.stringify(room.where(me))); }
}
