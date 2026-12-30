// 验地名和忉利天两版切换（#717）：
//   node scripts/shot.mjs <repo> "enter&debug&compare" <out.png> "__js.S.status==='live'" 60 scripts/shots/compare.mjs [phone]
export default async function ({ app, ev, send, until, shot, sleep, args: [phone] }) {
  if (phone) await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await ev(`document.querySelector('#langMenu [data-l=zh]').click()`);
  const { room } = app, me = await ev('__js.S.me'), on = `document.querySelector('#placeTitle.on')`;
  const where = () => { const { x, z } = room.people.get(me); return JSON.stringify({ map: room.people.get(me).map, x, z }); };
  const text = () => ev(`${on}?.textContent`), tag = phone ? 'phone-' : '';
  // 直接请求换图：把服务器上的人摆到入口（只有这个测试的服务器这样做）
  const jump = async (to, x, z) => { await ev('__js.scene.ready?.then(()=>1)'); const p = room.people.get(me); p.x = p.dx = x; p.z = p.dz = z; p.last.go = 0; await ev(`__js.send({t:'go',map:'${to}'})`); await until(`__js.S.map==='${to}'&&__js.S.status==='live'`, 40); };
  await until(on, 20); console.log('第一次', await text()); await sleep(1200); if (!phone) await shot('nalanda');
  const g = room.maps.nalanda.world.objects.toMountain;
  await jump('mountain', g.x, g.z); await until(on, 60); console.log('山水', await text());
  const s = room.maps.mountain.world.objects.toSumeru; await jump('sumeru', s.x, s.z);
  await jump('trayastrimsa', 0, -131); await until(on, 60); console.log('忉利天', await text()); await sleep(1100); await shot(tag + 'title');
  await sleep(6000); console.log('几秒后收起', !(await ev(`!!${on}`)), where()); await shot(tag + 'B');
  const press = (k) => ev(`[...document.querySelectorAll('#compare button')].find(b=>b.textContent==='${k}').click()`);
  const before = where();
  await press('A'); await until('__js.scene.viewer?.active', 40); await sleep(3000); await shot(tag + 'A');
  await press('B'); await until('!__js.scene.viewer'); await ev('__js.scene.ready.then(()=>1)'); await sleep(2500); await shot(tag + 'B2');
  console.log('来回以后位置没动', before === where(), '画面上的人', await ev('JSON.stringify(__js.scene.debug.me())'), '经景收起', await ev(`document.querySelector('#sutra').hidden&&!document.body.classList.contains('vision')`));
}
