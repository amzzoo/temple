// 验 ?go=：从山门自己走到天上，到了拍一张（#698）
//   node scripts/shot.mjs <repo> "enter&debug&go=trayastrimsa" <out.png> "__js.S.status==='live'" 60 scripts/shots/go.mjs trayastrimsa
export default async function ({ app, ev, until, shot, sleep, args: [map = 'trayastrimsa'] }) {
  const t0 = Date.now(); await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 100);
  await ev('__js.scene.ready.then(()=>1)'); await sleep(2500); await shot(map);
  const me = await ev('__js.S.me'), p = app.room.where(me);
  console.log('到了', map, Date.now() - t0, 'ms', JSON.stringify(p), await ev(`JSON.stringify({me:__js.scene.debug.me(),placeholder:__js.scene.debug.placeholder,stats:__js.scene.debug.stats()})`));
}
