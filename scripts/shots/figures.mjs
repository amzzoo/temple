// 须弥山的人物（#698）：直接站到几个位置拍照，报离得近的时候的面数、绘制次数，和没有人物时比
//   node scripts/shot.mjs <repo> "enter&debug" <out.png> "__js.S.status==='live'" 60 scripts/shots/figures.mjs [名字,名字…]
const VIEWS = { // x, z, 镜头的 yaw、pitch、dist；look 不同时只转镜头
  guards: [0, 21.5, 0, .1, 6.6], guard: [-8.6, 14.6, .75, -.05, 3.6], middle: [0, -14, 0, .06, 6.6], upper: [0, -42.5, 0, .02, 5],
  south: [0, -64.5, 0, -.02, 4.2], north: [0, -86, 0, -.05, 3.2], face: [0, -90.3, .25, -.25, 1.3], all: [0, -58, 0, .34, 22], east: [16, -74, -.62, .0, 4], west: [-16, -74, .62, .0, 4], away: [0, 24, 0, .155, 6.6],
};
export default async function ({ app, ev, until, shot, sleep, args: [only] }) {
  const room = app.room, nal = room.maps.nalanda.world, me = await ev('__js.S.me'), p = room.people.get(me);
  nal.objects.test = { x: p.dx, z: p.dz, reach: 5, to: 'sumeru' }; p.last.go = 0; await ev(`__js.send({t:'go',map:'sumeru'})`);
  await until(`__js.S.map==='sumeru'&&__js.S.status==='live'`); delete nal.objects.test; await ev('__js.scene.ready.then(()=>1)');
  const t0 = Date.now(); console.log('主景好了');
  for (const [name, [x, z, yaw, pitch, dist]] of Object.entries(VIEWS)) {
    if (only && !only.split(',').includes(name)) continue;
    const q = room.people.get(me); q.x = q.dx = x; q.z = q.dz = z;
    await ev(`(()=>{const p=__js.S.people.get(__js.S.me);p.x=p.dx=${x};p.z=p.dz=${z};Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}});})()`);
    await sleep(name === 'guards' || !only ? 1800 : 3500); await ev(`Object.assign(__js.scene.debug.cam,{yaw:${yaw}})`); await sleep(400); await shot(name);
    const count = async () => JSON.parse(await ev('JSON.stringify(__js.scene.debug.stats())'));
    const on = await count(); await ev('__js.S.status="x"'); await sleep(300); const off = await count(); await ev('__js.S.status="live"');
    console.log(name, JSON.stringify(on), '看不到大家时（不画人）', JSON.stringify(off));
  }
  console.log('下载', await ev(`JSON.stringify(performance.getEntriesByType('resource').filter(r=>/figure-/.test(r.name)).map(r=>[r.name.split('/').pop(),r.responseStatus,Math.round(r.duration)]))`), Date.now() - t0, 'ms');
}
