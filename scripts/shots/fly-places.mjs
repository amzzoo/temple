// 飞（#713）、影子（#701）、两个版本切换（#717）合起来验：一次打开可以连着拍几项；要起飞的两项中间隔一处别的地方
//   node scripts/shot.mjs <repo> "enter&debug&compare" <out.png> "__js.S.status==='live'" 60 scripts/shots/fly-places.mjs <sumeru|yama|keys|phone|compare|two|worship>…
const DEST = { sumeru: [0, -60], yama: [0, -20], trayastrimsa: [0, -201], tushita: [0, 120], nirmanarati: [-60, 20], paranirmita: [0, 90] };
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

export default async function ({ app, ev, send, until, shot, sleep, port, repo, args }) {
  const room = app.room, nal = room.maps.nalanda.world, me = await ev('__js.S.me'), say = (...a) => console.log(...a);
  const ok = (v, what) => { say(v ? '✓' : '✗ 不对：', what); if (!v) process.exitCode = 1; };
  const p = () => room.people.get(me), stats = () => ev('JSON.stringify(__js.scene.debug.stats())'), high = () => ev(`(()=>{const q=__js.scene.debug.people().find(q=>q.id===__js.S.me);return q&&+q.h.toFixed(1)})()`);
  await ev(`document.querySelector('#langMenu [data-l=zh]').click()`);
  // 把服务器上的人摆到入口（只有这个测试的服务器这样做）
  const enter = async (map) => {
    if (p().map === map) return;
    const w = room.maps[p().map ?? 'nalanda'].world, q = room.where(me), old = w.objects; w.objects = { test: { x: q.x, z: q.z, reach: 5, to: map } }; p().last.go = 0;
    await ev(`__js.send({t:'go',map:'${map}'})`); await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 40); w.objects = old; await ev('__js.scene.ready.then(()=>1)'); await sleep(1500);
  };
  const button = () => ev(`document.querySelector('#bar [data-act="fly"]').click()`), key = (type, code, k) => send('Input.dispatchKeyEvent', { type, code, key: k, windowsVirtualKeyCode: { KeyW: 87, Digit7: 55 }[code] });
  const landed = async () => { for (let i = 0; i < 90; i++) { const w = room.where(me); if (Math.hypot(w.x - p().dx, w.z - p().dz) < .02) break; await sleep(500); } await sleep(1500); };
  const one = async (what) => {
    const map = DEST[what] ? what : 'trayastrimsa'; await enter(map);
    if (what === 'phone') { await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(800); }
    say(what, '起点', JSON.stringify(room.where(me)), await stats());
    if (what === 'worship') { // 只改这一页的画面
      for (const [k, s] of [[1, 1000], [2, 3000], [3, 15000]]) { await ev(`(()=>{const q=__js.S.people.get(__js.S.me);q.anim={type:'worship',t0:performance.now()-${s}+700,dur:18000};const d=__js.scene.debug;Object.assign(d.cam,{yaw:d.me().ry+1.2,pitch:.35,dist:3.2})})()`); await sleep(700); await shot('worship' + k); }
      await ev(`(()=>{const q=__js.S.people.get(__js.S.me);q.anim=null;q.sitting=true})()`); await sleep(700); await shot('sit'); await ev(`__js.S.people.get(__js.S.me).sitting=false`); return;
    }
    if (what === 'two') {
      const { WebSocket } = createRequire(repo + '/package.json')('ws'), load = (f) => import(pathToFileURL(`${repo}/shared/${f}`)), { decode } = await load('wire.js'), { PROTOCOL } = await load('rules.js');
      let other = null; const msgs = [], ws = new WebSocket(`ws://127.0.0.1:${port}/ws`); ws.on('message', (d, b) => { for (const m of decode(d, b)) { if (m.t === 'snapshot') other = m.you; msgs.push(m); } });
      await new Promise((r) => ws.once('open', r)); ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token: 'secondvisitorabcdefghij' })); for (let i = 0; !other && i < 50; i++) await sleep(100);
      const o = room.people.get(other); nal.objects.test = { x: o.dx, z: o.dz, reach: 5, to: map }; o.last.go = 0; ws.send(JSON.stringify({ t: 'go', map })); await until(`__js.S.people.has('${other}')`); delete nal.objects.test; await sleep(500);
      const w = room.where(me); ws.send(JSON.stringify({ t: 'move', x: w.x + 1.2, z: w.z - 3 })); await sleep(700); const a = await ev(`JSON.stringify(__js.scene.debug.people().find(q=>q.id==='${other}'))`); await shot('two-walk'); await sleep(2500); const b = await ev(`JSON.stringify(__js.scene.debug.people().find(q=>q.id==='${other}'))`); ok(a !== b, '看得到对方走路 ' + a + ' → ' + b);
      await ev(`__js.walker.to({x:${w.x - 1},z:${w.z - 2}})`); await sleep(2500); ok(msgs.some((m) => m.a === 'move' && m.id === me), '对方收得到我走路');
      const at = JSON.parse(await ev(`JSON.stringify(__js.scene.seat(__js.S.people.get('${other}')))`) || 'null'), r = JSON.parse(await ev(`(()=>{const r=document.querySelector('#scene').getBoundingClientRect();return JSON.stringify([r.left,r.top])})()`)); say('对方在画面上', at);
      if (at) { const h = await ev(`JSON.stringify((()=>{for(let y=0;y<140;y+=8){const h=__js.scene.hit(${at.x},${at.y}+y);if(h?.kind==='person')return [h.p?.id??h.id,y]}})()??null)`); ok(h.includes(other), '点得到对方 ' + h); await ev(`__js.scene.debug.tapAt(${r[0] + at.x},${r[1] + at.y + 40})`); await sleep(500); }
      await shot('two-tap'); ws.close(); return;
    }
    if (what === 'keys') {
      await ev('document.activeElement?.blur()'); await key('keyDown', 'Digit7', '7'); await key('keyUp', 'Digit7', '7'); ok(await ev(`document.querySelector('#bar [data-act="fly"]').getAttribute('aria-pressed')==='true'`), '按 7 开始飞');
      await key('keyDown', 'KeyW', 'w'); await sleep(2500); ok(p().fly, '按住 W 在飞 ' + JSON.stringify(room.where(me))); await shot('keys-air'); say('高', await high(), await stats());
      await key('keyUp', 'KeyW', 'w'); await landed(); ok(await high() < .2, '放开以后落地 ' + JSON.stringify(room.where(me))); await shot('keys-landed'); await button(); return;
    }
    await button(); const [x, z] = DEST[map]; await ev(`__js.walker.to({x:${x},z:${z}})`); await sleep(900); await shot(what + '-takeoff'); say('起飞 高', await high(), await stats());
    ok(p().fly, '在飞，往 ' + p().dx + ',' + p().dz); await sleep(1600); await shot(what + '-middle'); say('半路', JSON.stringify(room.where(me)), '高', await high(), await stats());
    if (what === 'compare') {
      const press = (k) => ev(`[...document.querySelectorAll('#compare button')].find(b=>b.textContent==='${k}').click()`);
      await press('A'); await until('__js.scene.viewer?.active', 40); say('切到 A 时还在飞', JSON.stringify(room.where(me)), p().dx, p().dz); await sleep(300);
      await press('B'); await until('!__js.scene.viewer'); await ev('__js.scene.ready.then(()=>1)'); await sleep(400); say('切回 B 高', await high(), JSON.stringify(room.where(me)), await stats()); await shot('compare-back');
      await landed(); await press('A'); await until('__js.scene.viewer?.active', 40); await sleep(2500); await shot('compare-A'); await press('B'); await until('!__js.scene.viewer'); await ev('__js.scene.ready.then(()=>1)'); await sleep(1500);
      await ev(`__js.walker.to({x:0,z:-20})`); await sleep(900); ok(p().fly && await high() > 1, '切回来以后还能飞');
    }
    await landed(); ok(await high() < .1, '落地 ' + JSON.stringify(room.where(me)) + ' 高 ' + await high()); await shot(what + '-landed'); say(await stats());
    await button();
  };
  for (const what of args) try { await one(what); } catch (e) { ok(false, what + ' ' + e.message); }
}
