// 可以去下一处的地方的光（#734）：一次打开，把每一处的出口拍完
//   node scripts/shot.mjs <repo> "enter&debug&hour=10" <out.png> "__js.S.status==='live'" 60 scripts/shots/exits.mjs [只拍哪几张…]
// 每一项：[名字, 地图, 出口, 站在哪里, 镜头远近, 俯角, 其他]
const LIST = [
  ['nalanda', 'nalanda', 'toMountain', (o) => [o.x + 7, o.z - 9], 7, .2], ['nalanda-night', 'nalanda', 'toMountain', (o) => [o.x + 7, o.z - 9], 7, .2, { hour: 22 }],
  ['bamboo', 'bamboo', 'toJeta', (o) => [o.x + 14, o.z], 7, .2], ['jeta', 'jeta', 'toBamboo', (o) => [o.x - 14, o.z], 7, .2], ['mountain', 'mountain', 'toSumeru', (o) => [o.x, o.z - 11], 7, .2],
  ['sumeru-naga', 'sumeru', 'toNaga', (o) => [o.x - 12, o.z], 7, .22], ['sumeru-shore', 'sumeru', 'toMountain', (o) => [0, 12], 7, .25], ['sumeru-summit', 'sumeru', 'toTrayastrimsa', () => [0, -110], 7, .2],
  ['traya-far', 'trayastrimsa', 'toYama', () => [0, -45], 7, .2], ['naga', 'naga', 'toSumeru', () => [0, 53], 7, .2], ['yama', 'yama', 'toTrayastrimsa', () => [0, 45], 7, .2],
  ['traya-phone', 'trayastrimsa', 'toYama', () => [0, -75.5], 7, .2, { phone: true }],
];
export default async function ({ app, ev, send, until, shot, sleep, args }) {
  const room = app.room, me = await ev('__js.S.me'), p = () => room.people.get(me);
  await ev(`document.querySelector('#langMenu [data-l=zh]').click()`);
  await ev(`(()=>{const s=document.createElement('style');s.textContent='#placeTitle{display:none}';document.head.append(s)})()`); // 「到了」的地名会挡住要看的东西
  const enter = async (map) => {
    if (p().map === map) return;
    const w = room.maps[p().map ?? 'nalanda'].world, q = room.where(me), had = Object.entries(w.objects).find(([, o]) => o.to === map); if (had) delete w.objects[had[0]]; w.objects.test = { x: q.x, z: q.z, reach: 5, to: map }; p().last.go = 0;
    await ev(`__js.send({t:'go',map:'${map}'})`); await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 40); delete w.objects.test; if (had) w.objects[had[0]] = had[1]; await ev('__js.scene.ready?.then(()=>1)'); await sleep(1200);
  };
  for (const [name, map, key, at, dist, pitch, { hour, phone } = {}] of LIST) {
    if (args.length && !args.includes(name)) continue;
    try {
      const moved = p().map !== map; await enter(map); const o = room.maps[map].world.objects[key], [x, z] = at(o);
      await ev(`(()=>{const r=document.querySelector('#tSlider');r.value=${hour ?? 10};r.dispatchEvent(new Event('input',{bubbles:true}));r.dispatchEvent(new Event('change',{bubbles:true}))})()`);
      if (phone) { await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(800); }
      if (phone) { await ev(`Object.assign(__js.S.people.get(__js.S.me),{x:0,z:0,dx:0,dz:0,mt:Date.now()})`); await sleep(500); } // 刚从那一头过来：先离开过出口，地名才会出来
      Object.assign(p(), { x, z, dx: x, dz: z, mt: Date.now() });
      await ev(`(()=>{const q=__js.S.people.get(__js.S.me);Object.assign(q,{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()});Object.assign(__js.scene.debug.cam,{yaw:${Math.atan2(x - o.x, z - o.z)},pitch:${pitch},dist:${dist}})})()`);
      await sleep(moved ? 3500 : 2500); await shot(name);
      console.log(name, '地名', await ev(`document.querySelector('.exitName.on')?.textContent??null`), await ev(`(()=>{const s=__js.scene.debug.stats();return s.calls+' 次绘制 '+s.triangles+' 面'})()`));
    } catch (e) { console.log(name, '失败', e.message); process.exitCode = 1; }
  }
}
