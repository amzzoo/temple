// 飞（#713）、影子（#701）、两个版本切换（#717）合起来验：每次一项
//   node scripts/shot.mjs <repo> "enter&debug&compare" <out.png> "__js.S.status==='live'" 60 scripts/shots/fly-places.mjs <sumeru|yama|keys|phone|compare>…
const DEST = { sumeru: [0, -60], yama: [0, -20], trayastrimsa: [0, -70] };
export default async function ({ app, ev, send, until, shot, sleep, args }) {
  const room = app.room, nal = room.maps.nalanda.world, me = await ev('__js.S.me'), say = (...a) => console.log(...a);
  const ok = (v, what) => { say(v ? '✓' : '✗ 不对：', what); if (!v) process.exitCode = 1; };
  const p = () => room.people.get(me), stats = () => ev('JSON.stringify(__js.scene.debug.stats())'), high = () => ev(`(()=>{const q=__js.scene.debug.people().find(q=>q.id===__js.S.me);return q&&+q.h.toFixed(1)})()`);
  await ev(`document.querySelector('#langMenu [data-l=zh]').click()`);
  // 把服务器上的人摆到入口（只有这个测试的服务器这样做）
  const enter = async (map) => {
    const w = room.maps[p().map ?? 'nalanda'].world, q = room.where(me); w.objects.test = { x: q.x, z: q.z, reach: 5, to: map }; p().last.go = 0;
    await ev(`__js.send({t:'go',map:'${map}'})`); await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 40); delete w.objects.test; await ev('__js.scene.ready.then(()=>1)'); await sleep(1500);
  };
  const button = () => ev(`document.querySelector('#bar [data-act="fly"]').click()`), key = (type, code, k) => send('Input.dispatchKeyEvent', { type, code, key: k, windowsVirtualKeyCode: { KeyW: 87, Digit7: 55 }[code] });
  const landed = async () => { for (let i = 0; i < 60; i++) { const w = room.where(me); if (Math.hypot(w.x - p().dx, w.z - p().dz) < .02) break; await sleep(500); } await sleep(1500); };
  for (const what of args) {
    const map = DEST[what] ? what : 'trayastrimsa'; await enter(map);
    if (what === 'phone') { await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(800); }
    say(what, '起点', JSON.stringify(room.where(me)), await stats());
    if (what === 'keys') {
      await ev('document.activeElement?.blur()'); await key('keyDown', 'Digit7', '7'); await key('keyUp', 'Digit7', '7'); ok(await ev(`document.querySelector('#bar [data-act="fly"]').getAttribute('aria-pressed')==='true'`), '按 7 开始飞');
      await key('keyDown', 'KeyW', 'w'); await sleep(2500); ok(p().fly, '按住 W 在飞 ' + JSON.stringify(room.where(me))); await shot('keys-air'); say('高', await high(), await stats());
      await key('keyUp', 'KeyW', 'w'); await landed(); ok(await high() < .2, '放开以后落地 ' + JSON.stringify(room.where(me))); await shot('keys-landed'); await button(); continue;
    }
    await button(); const [x, z] = DEST[map]; await ev(`__js.walker.to({x:${x},z:${z}})`); await sleep(900); await shot(what + '-takeoff'); say('起飞 高', await high(), await stats());
    ok(p().fly, '在飞，往 ' + p().dx + ',' + p().dz); await sleep(1600); await shot(what + '-middle'); say('半路', JSON.stringify(room.where(me)), '高', await high(), await stats());
    if (what === 'compare') {
      const press = (k) => ev(`[...document.querySelectorAll('#compare button')].find(b=>b.textContent==='${k}').click()`);
      await press('A'); await until('__js.scene.viewer?.active', 40); say('切到 A 时还在飞', JSON.stringify(room.where(me)), p().dx, p().dz); await sleep(300);
      await press('B'); await until('!__js.scene.viewer'); await ev('__js.scene.ready.then(()=>1)'); await sleep(400); say('切回 B 高', await high(), JSON.stringify(room.where(me)), await stats()); await shot('compare-back');
      await landed(); await press('A'); await until('__js.scene.viewer?.active', 40); await sleep(2500); await shot('compare-A'); await press('B'); await until('!__js.scene.viewer'); await ev('__js.scene.ready.then(()=>1)'); await sleep(1500);
      await ev(`__js.walker.to({x:0,z:-20})`); await sleep(2000); ok(p().fly && await high() > 1, '切回来以后还能飞');
    }
    await landed(); ok(await high() < .1, '落地 ' + JSON.stringify(room.where(me)) + ' 高 ' + await high()); await shot(what + '-landed'); say(await stats());
    await button();
  }
}
