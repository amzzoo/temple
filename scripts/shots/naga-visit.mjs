// 龙宫从头走一遍（#762）：?go= 直达（刚看到地面、全部到齐）、走过水面、半路、殿里、真的从大殿上方飞过、手机画质的直达。镜头是访客自己的，不摆。约 2 分钟
//   MAX_PER_IP=100 node scripts/shot.mjs <repo> "enter&debug&lang=zh&hour=12" <out.png> "__js.S.status==='live'" 40 scripts/shots/naga-visit.mjs
import goAll from './go-all.mjs';
export default async function (kit) {
  const { app, ev, send, shot, sleep, until } = kit, room = app.room; await goAll({ ...kit, args: ['naga'] });
  const me = await ev('__js.S.me'), p = () => room.people.get(me), cam = () => ev(`(()=>{const c=window.__cam?.position;return c?[c.x,c.y,c.z].map(v=>+v.toFixed(1)).join():''})()`);
  await ev(`(()=>{const r=__js.scene.renderer,raw=r.render.bind(r);r.render=(s,c)=>{if(c.isPerspectiveCamera&&!r.getRenderTarget())window.__cam=c;raw(s,c)}})()`);
  const put = async (x, z, yaw = 0) => { Object.assign(p(), { x, z, dx: x, dz: z, mt: Date.now() }); await ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()});__js.scene.debug.cam.yaw=${yaw}})()`); await sleep(1600); };
  await put(0, 33); await ev('__js.walker.to({x:0,z:4})'); for (let i = 0; i < 8; i++) { await sleep(1250); await shot('water-' + i); console.log('过水面', i, JSON.stringify(room.where(me)), '镜头', await cam()); }
  for (const [name, x, z, yaw] of [['rest', 0, -10, 0], ['plaza', 0, -150, 0], ['hall', 0, -186, 0], ['hall-back', 2, -204, Math.PI], ['court', 46, -121, -1.2]]) { await put(x, z, yaw); await shot(name); console.log(name, await ev('JSON.stringify(__js.scene.debug.stats())'), '镜头', await cam()); }
  await put(0, -140); await ev(`document.querySelector('#bar [data-act="fly"]').click()`); await sleep(1800); await ev(`__js.send({t:'move',fly:true,h:99})`); await sleep(6500); await ev(`__js.send({t:'move',fly:true,x:0,z:-246})`); let high = -99;
  for (let i = 0; i < 14; i++) { await sleep(1100); const h = await ev(`(__js.scene.debug.people().find(q=>q.id===__js.S.me)||{}).y`); high = Math.max(high, h); await shot('fly-' + String(i).padStart(2, '0')); console.log('飞', i, JSON.stringify(room.where(me)), '人高', h?.toFixed?.(1), '镜头', await cam()); }
  await ev(`document.querySelector('#bar [data-act="fly"]').click()`); console.log('飞到最高', high);
  await goAll({ ...kit, args: ['naga~low'] });
}
