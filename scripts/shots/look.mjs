// 站到某处拍一张（测试用，直接摆位置；?go= 先把人带到那张图）：
//   node scripts/shot.mjs <repo> "enter&debug&go=yama" <out.png> "__js.S.status==='live'" 60 scripts/shots/look.mjs yama 名字:x,z,yaw,pitch,dist …
export default async function ({ app, ev, until, shot, sleep, args: [map, ...views] }) {
  const t0 = Date.now(); await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 110); await ev('__js.scene.ready.then(()=>1)'); await sleep(2000); await shot('arrive');
  const me = await ev('__js.S.me'); console.log('到了', Date.now() - t0, 'ms', JSON.stringify(app.room.where(me)));
  for (const v of views) {
    const [name, at] = v.split(':'), [x, z, yaw, pitch, dist] = at.split(',').map(Number), q = app.room.people.get(me); q.x = q.dx = x; q.z = q.dz = z;
    await ev(`(()=>{const p=__js.S.people.get(__js.S.me);p.x=p.dx=${x};p.z=p.dz=${z};})()`); await sleep(1500);
    await ev(`Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})`); await sleep(1000); await shot(name);
    console.log(name, await ev('JSON.stringify([__js.scene.debug.stats(),__js.scene.debug.placeholder])'));
  }
}
