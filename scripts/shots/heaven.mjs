// 湖山岸边 ⇄ 须弥山 ⇄ 忉利天的真实走路验收（#694）。一趟不超过 2 分钟，所以分两次：
//   node scripts/shot.mjs <repo> "enter&debug" <out.png> "__js.S.status==='live'" 60 scripts/shots/heaven.mjs up
//   node scripts/shot.mjs <repo> "enter&debug" <out.png> "__js.S.status==='live'" 60 scripts/shots/heaven.mjs down
// 只有开头把人摆到起点；之后每一步都是画面自己走、自己送 go。第二个人用 ws 连线，不开第二个 Chrome。
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

export default async function ({ app, ev, until, shot, sleep, port, repo, args: [way = 'up'] }) {
  const { WebSocket } = createRequire(repo + '/package.json')('ws');
  const load = (f) => import(pathToFileURL(`${repo}/shared/${f}`)), { decode } = await load('wire.js'), { PROTOCOL } = await load('rules.js');
  const room = app.room, nal = room.maps.nalanda.world, t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', ...a);
  const ok = (v, what) => { if (!v) throw new Error('不对：' + what); say('✓', what); };
  await ev(`(()=>{window.__toasts=[];new MutationObserver(()=>__toasts.push(document.querySelector('#toastTxt').textContent)).observe(document.querySelector('#toastTxt'),{childList:true,characterData:true,subtree:true});})()`);
  const me = await ev('__js.S.me'), pos = (id) => { const p = room.where(id); return { map: room.people.get(id).map, x: +p.x.toFixed(1), z: +p.z.toFixed(1) }; };
  // 第二个人
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`), seen = new Set(); let other = null, map = '';
  ws.on('message', (d, bin) => { for (const m of decode(d, bin)) {
    if (m.t === 'snapshot') { other = m.you; map = m.map; seen.clear(); m.people.forEach((p) => seen.add(p.id)); }
    if (m.t === 'ev' && m.a === 'join') seen.add(m.p.id);
    if (m.t === 'ev' && m.a === 'leave') seen.delete(m.id);
  } });
  await new Promise((r) => ws.once('open', r)); ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token: 'secondvisitorabcdefghij' }));
  const jump = async (id, to, go) => { // 起点：在那烂陀的入寺处放一个测试入口，换过去照样是服务器的 go
    const p = room.people.get(id), gate = Object.values(nal.objects).find((o) => o.to === to);
    if (gate) { p.x = p.dx = gate.x; p.z = p.dz = gate.z + 1; } else nal.objects.test = { x: p.dx, z: p.dz, reach: 5, to };
    p.last.go = 0; go(); await sleep(600); delete nal.objects.test;
  };
  const pageGo = (m) => () => ev(`__js.send({t:'go',map:'${m}'})`), otherGo = (m) => () => ws.send(JSON.stringify({ t: 'go', map: m }));
  const arrive = async (m, near, secs) => {
    await until(`__js.S.map==='${m}'&&__js.S.status==='live'`, secs); const p = pos(me);
    ok(p.map === m && Math.hypot(p.x - near[0], p.z - near[1]) < 3, `到了 ${m} ${JSON.stringify(p)}`);
    await ev('__js.scene.ready.then(()=>1)'); await sleep(1200); await shot(way + '-' + m);
    say('画面', await ev(`JSON.stringify({me:__js.scene.debug.me(),yaw:__js.scene.debug.cam.yaw,stats:__js.scene.debug.stats?.(),placeholder:__js.scene.debug.placeholder,route:document.querySelector('#route').hidden,door:document.querySelector('#door').classList.contains('on'),bar:[...document.querySelectorAll('#bar button')].filter(b=>!b.hidden).map(b=>b.dataset.act)})`));
  };
  const walk = (x, z) => ev(`(()=>{window.__failed=null;__js.walker.to({x:${x},z:${z}},null,r=>{window.__failed=r});})()`);
  const mutual = async (m) => {
    await until(`__js.S.people.has('${other}')&&__js.scene.debug.people().some(p=>p.id==='${other}')`, 15);
    ok(map === m && seen.has(me), `${m}：两个人互相看得到`);
  };
  try {
    for (let i = 0; !other && i < 50; i++) await sleep(100);
    if (way === 'up') {
      await jump(other, 'sumeru', otherGo('sumeru'));
      await jump(me, 'mountain', pageGo('mountain'));
      await until(`__js.S.map==='mountain'&&__js.S.status==='live'`); await ev('__js.scene.ready.then(()=>1)');
      await ev(`__js.send({t:'move',visit:'shore'})`); await sleep(1500); await walk(108, 21); await sleep(4500); await shot('up-spit');
      await walk(108, 25); await arrive('sumeru', [0, 30], 15); await mutual('sumeru');
      await walk(0, -50); await sleep(33000); await shot('up-stairs'); say(JSON.stringify(pos(me)));
      await walk(0, -495); await arrive('trayastrimsa', [0, 201], 250);
    } else {
      await jump(other, 'trayastrimsa', otherGo('trayastrimsa'));
      await jump(me, 'trayastrimsa', pageGo('trayastrimsa'));
      await until(`__js.S.map==='trayastrimsa'&&__js.S.status==='live'`); 
      await walk(0, 210.5); // 刚到就掉头：可能撞上冷却，要自己等 wait 再送
      await arrive('sumeru', [0, -485], 15);
      ws.send(JSON.stringify({ t: 'move', x: 0, z: 210.5 })); room.people.get(other).last.go = 0; const p = room.people.get(other); p.x = p.dx = 0; p.z = p.dz = 210.5; otherGo('sumeru')(); await mutual('sumeru');
      await walk(0, 29.2); await arrive('mountain', [108, 19], 85);
    }
    say('走路失败', await ev('window.__failed'), '提示', await ev('JSON.stringify(__toasts)'));
  } finally { ws.close(); }
}
