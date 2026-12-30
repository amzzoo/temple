// 飞（#713）：从忉利天南边飞到北边，两个人互相看得到，按钮切换、半路改目的地、落地
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh" <out.png> "__js.S.status==='live'" 60 scripts/shots/fly.mjs
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

export default async function ({ app, ev, until, shot, sleep, port, repo }) {
  const { WebSocket } = createRequire(repo + '/package.json')('ws'), load = (f) => import(pathToFileURL(`${repo}/shared/${f}`));
  const { decode } = await load('wire.js'), { PROTOCOL } = await load('rules.js'), room = app.room, nal = room.maps.nalanda.world, say = (...a) => console.log(...a);
  const ok = (v, what) => { if (!v) throw new Error('不对：' + what); say('✓', what); };
  const me = await ev('__js.S.me'), msgs = []; let other = null;
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`); ws.on('message', (d, b) => { for (const m of decode(d, b)) { if (m.t === 'snapshot') other = m.you; msgs.push(m); } });
  await new Promise((r) => ws.once('open', r)); ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, token: 'secondvisitorabcdefghij' }));
  for (let i = 0; !other && i < 50; i++) await sleep(100);
  ok(await ev(`document.querySelector('#bar [data-act="fly"]').hidden`), '寺里没有飞的按钮');
  for (const [id, go] of [[me, () => ev(`__js.send({t:'go',map:'trayastrimsa'})`)], [other, () => ws.send(JSON.stringify({ t: 'go', map: 'trayastrimsa' }))]]) {
    const p = room.people.get(id); nal.objects.test = { x: p.dx, z: p.dz, reach: 5, to: 'trayastrimsa' }; p.last.go = 0; await go(); await sleep(600); delete nal.objects.test;
  }
  try {
    await until(`__js.S.map==='trayastrimsa'&&__js.S.status==='live'`); await ev('__js.scene.ready.then(()=>1)'); await until(`__js.S.people.has('${other}')`); await sleep(1500);
    await ev(`(()=>{window.__hs=[];setInterval(()=>{const p=__js.scene.debug.people();__hs.push([p.find(q=>q.id===__js.S.me)?.y,p.find(q=>q.id==='${other}')?.y])},100)})()`);
    await ev(`document.querySelector('#bar [data-act="fly"]').click()`); ok(await ev(`document.querySelector('#bar [data-act="fly"]').getAttribute('aria-pressed')==='true'`), '按钮按下');
    await ev(`(()=>{const r=document.querySelector('#scene').getBoundingClientRect();__js.scene.debug.tapAt(r.left+r.width*.5,r.top+r.height*.12)})()`); // 点天空
    ws.send(JSON.stringify({ t: 'move', x: 4, z: -195, fly: true })); await sleep(900); await shot('1-takeoff');
    ok(room.people.get(me).fly && room.people.get(me).dz < -190, '点天空：飞向最北 ' + JSON.stringify(room.people.get(me).dz));
    ok(msgs.some((m) => m.a === 'move' && m.id === me && m.fly), '别人看得到我在飞'); ok(await ev(`__js.S.people.get('${other}').fly===true`), '我看得到别人在飞');
    await sleep(9000); await shot('2-middle'); say('半路', JSON.stringify(room.where(me)), await ev('JSON.stringify(__js.scene.debug.people())'), await ev('JSON.stringify(__js.scene.debug.stats())'));
    await ev(`__js.walker.to({x:-6,z:-198})`); await sleep(21000); await shot('3-landed');
    const w = room.where(me); ok(Math.hypot(w.x + 6, w.z + 198) < .1, '半路改了目的地，落在 ' + JSON.stringify(w));
    const hs = JSON.parse(await ev('JSON.stringify(__hs)')), top = (i) => Math.max(...hs.map((h) => h[i] || 0)); say('最高', top(0).toFixed(1), top(1).toFixed(1), '落地', hs.at(-1));
    await ev(`document.querySelector('#bar [data-act="fly"]').click()`); await ev(`__js.walker.to({x:-6,z:-196})`); await sleep(500); ok(room.people.get(me).fly === false, '再按一次：用走的');
  } finally { ws.close(); }
}
