// 飞（#713、#788）从头试一遍：真的按键、点画面、手指按升降钮，高度看服务器上的；截图和约 10 秒的连拍
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh&hour=12&go=trayastrimsa" <out.png> "__js.S.map==='trayastrimsa'&&__js.S.status==='live'" 60 scripts/shots/fly.mjs [burst phone all tour]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export default async function ({ app, ev, send, until, shot, sleep, repo, args }) {
  const { flownAt, airborne, groundAt } = await import(pathToFileURL(`${repo}/shared/room.js`)), room = app.room, me = await ev('__js.S.me'), p = () => room.people.get(me), has = (k) => !args.length || args.includes(k);
  const say = (...a) => console.log(...a), ok = (v, what) => { say(v ? '✓' : '✗ 不对：', what); if (!v) process.exitCode = 1; };
  const at = () => { const c = flownAt(p(), room.now()); return { x: +c.x.toFixed(1), z: +c.z.toFixed(1), h: c.h === undefined ? undefined : +c.h.toFixed(2) }; }, js = () => JSON.stringify(at());
  const high = () => ev(`(()=>{const q=__js.scene.debug.people().find(q=>q.id===__js.S.me);return +q.y.toFixed(2)})()`), camY = () => ev('window.__cam?+window.__cam.position.y.toFixed(1):null');
  const VK = { Space: [' ', 32], KeyW: ['w', 87], KeyA: ['a', 65], KeyX: ['x', 88], KeyS: ['s', 83] }, key = (type, code) => send('Input.dispatchKeyEvent', { type, code, key: VK[code][0], windowsVirtualKeyCode: VK[code][1] }), down = (c) => key('rawKeyDown', c), up = (c) => key('keyUp', c), hold = async (c, ms) => { await down(c); await sleep(ms); await up(c); };
  const click = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
  const box = async (sel) => JSON.parse(await ev(`(()=>{const r=document.querySelector('${sel}').getBoundingClientRect();return JSON.stringify([r.x+r.width/2,r.y+r.height/2,r.width,r.height])})()`)), label = () => ev(`(()=>{const b=document.querySelector('#bar [data-act="fly"]');return b.innerText.trim()+'｜'+(b.getAttribute('aria-label')||b.title)})()`);
  const put = async (x, z, yaw, h, pitch = .2, dist = 8) => { const q = { x, z, dx: x, dz: z, fly: h !== undefined, land: false, h: h ?? 0, dh: h ?? 0 }; Object.assign(p(), q, { mt: room.now() }); await ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),${JSON.stringify(q)},{mt:Date.now()});Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})})()`); await sleep(1500); };
  await ev('__js.scene.ready.then(()=>1)'); await ev(`(()=>{const r=__js.scene.renderer,raw=r.render.bind(r);r.render=(s,c)=>{if(c.isPerspectiveCamera&&!r.getRenderTarget())window.__cam=c;raw(s,c)}})()`);
  let moves = 0; const raw = room.move.bind(room); room.move = (...a) => { moves++; return raw(...a); };
  await sleep(1000); await ev(`document.querySelector('#scene').focus()`);
  if (has('all')) {
    await put(60, 209, 0); say('按钮', await label()); await shot('0-ground');
    await hold('Space', 80); await sleep(2600); ok(Math.abs(at().h - 4) < .05, '按一下空格：升到 4 米悬停 ' + js()); say('按钮', await label(), '画面上高', await high()); await shot('1-hover');
    const a = at().h; await hold('Space', 1500); await sleep(300); const b = at().h; await sleep(1500); ok(b > a + 6 && Math.abs(at().h - b) < .05, `按住 1.5 秒：${a} → ${b}，放开就停`);
    await hold('KeyX', 700); await sleep(1500); ok(at().h < b - 2, 'X 往下 ' + js());
    const h0 = at().h, r = JSON.parse(await ev(`(()=>{const r=document.querySelector('#scene').getBoundingClientRect();return JSON.stringify([r.x,r.y,r.width,r.height])})()`)), was = at(); await ev('__js.scene.debug.cam.yaw=1.57'); await sleep(400); await click(r[0] + r[2] * .5, r[1] + r[3] * .62); await sleep(2500); ok(at().h === h0 && Math.hypot(at().x - was.x, at().z - was.z) > 2, `点地面：${JSON.stringify(was)} → ${js()}`); await sleep(1500);
    await put(24, 150, .5, 10); await hold('KeyW', 1900); ok(at().z > 129.5 && at().z < 132, '撞城墙：挡住、沿着滑 ' + js()); await shot('2-wall');
    await ev('__js.scene.debug.cam.yaw=0'); await down('KeyW'); await down('Space'); await sleep(5200); await up('Space'); await sleep(600); await up('KeyW'); await sleep(500); ok(at().z < 129 && at().h > 33, '按着空格升过墙顶 ' + js()); await shot('3-over');
    const q = await box('#bar [data-act="fly"]'); await click(q[0], q[1]); await sleep(300); say('降落中', js()); for (let i = 0; i < 40 && airborne(p(), room.now()); i++) await sleep(300); const w = at(); ok(w.h === undefined && Math.abs(await high() - groundAt(w.x, w.z, room.maps[p().map].world)) < .2, '点「降落」：落在 ' + js()); say('按钮', await label()); await sleep(800); await shot('4-landed');
    await put(28, 0, Math.PI / 2, 12, .1, 12); say('贴着善法堂、镜头往里转：人高 12，镜头高', await camY()); await shot('5-roofs'); await put(0, 60, 0, 60, .5, 12); await shot('6-high'); say('绘制', await ev('JSON.stringify(__js.scene.debug.stats())'));
  }
  if (has('burst')) { // 按 W 往城墙飞、撞上、升过去、停、降
    await put(24, 155, 0, undefined, .18, 9); const dir = process.env.BURST; fs.mkdirSync(dir, { recursive: true }); const t0 = Date.now(), log = []; let on = true; moves = 0;
    const film = (async () => { for (let i = 0; on; i++) { const t = Date.now() - t0, { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); fs.writeFileSync(path.join(dir, `${String(i).padStart(3, '0')}-${String(t).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64')); log.push([t, at()]); await sleep(60); } })();
    await sleep(300); await hold('Space', 80); await sleep(900); await down('KeyW'); await sleep(3000); await down('Space'); await sleep(4600); await up('Space'); await sleep(700); await up('KeyW'); await sleep(500); const q = await box('#bar [data-act="fly"]'); await click(q[0], q[1]); await sleep(1500); on = false; await film; say('连拍', log.length, '张，移动消息', moves, '次', JSON.stringify(log.filter((_, i) => i % 6 === 0)));
  }
  if (args.includes('tour')) { // 三处各飞一段，镜头一律用默认的（只转左右）；自己、影子在画面哪里也量
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }); const dir = process.env.BURST; fs.mkdirSync(dir, { recursive: true }); let shots = 0;
    const seen = () => ev(`(()=>{const c=window.__cam,q=__js.scene.debug.people().find(q=>q.id===__js.S.me),at=(y)=>{const v=c.position.clone().set(q.x,y,q.z).project(c);return +((1-v.y)/2).toFixed(2)};const g=${'${'}G},b=document.querySelector('#bar').getBoundingClientRect().top/innerHeight;return JSON.stringify({头:at(q.y+1.6),脚:at(q.y),影子:at(g),动作栏:+b.toFixed(2),镜头远:+Math.hypot(c.position.x-q.x,c.position.y-q.y,c.position.z-q.z).toFixed(1),往下看度:+(Math.asin(-c.getWorldDirection(c.position.clone()).y)*57.3).toFixed(0)})})()`.replace('${G}', String(groundAt(at().x, at().z, room.maps[p().map].world))));
    const place = (x, z, yaw, h) => put(x, z, yaw, h, .5, 9), enter = async (map) => { if (p().map === map) return; await place(at().x, at().z, 0); const w = room.maps[p().map].world, q = room.where(me), old = w.objects; w.objects = { test: { x: q.x, z: q.z, reach: 5, to: map } }; p().last.go = 0; await ev(`__js.send({t:'go',map:'${map}'})`); await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 40); w.objects = old; await ev('__js.scene.ready.then(()=>1)'); await ev('Promise.race([__js.scene.complete,new Promise(r=>setTimeout(r,12000))]).then(()=>1)'); await sleep(1500); await ev(`(()=>{const r=__js.scene.renderer;if(r.__seen)return;r.__seen=1;const raw=r.render.bind(r);r.render=(s,c)=>{if(c.isPerspectiveCamera&&!r.getRenderTarget())window.__cam=c;raw(s,c)}})()`); };
    const still = async (name) => { await shot(name); say(name, js(), await seen()); };
    await ev(`(()=>{const c=__js.scene.renderer;c.__seen=1})()`);
    for (const [map, x, z, yaw, rise] of [['trayastrimsa', 24, 155, 0, 5200], ['sumeru', 0, 24, 0, 2600], ['naga', 0, -120, 0, 2600]]) {
      await enter(map); await place(x, z, yaw); await ev(`document.querySelector('#scene').focus()`); await hold('Space', 80); await sleep(2600); await still(`t-${map}-low`);
      let on = true; const t0 = Date.now(), film = (async () => { while (on) { const t = Date.now() - t0, { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); fs.writeFileSync(path.join(dir, `${String(shots++).padStart(3, '0')}-${map}-${String(t).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64')); await sleep(30); } })();
      await down('Space'); await down('KeyW'); await sleep(rise); await up('Space'); await sleep(1200); await up('KeyW'); await sleep(500); on = false; await film; await sleep(1200); await still(`t-${map}-high`);
    }
    await enter('trayastrimsa'); await place(12, 130.5, .5, 10); await still('t-wall-pillar'); await place(24, 130.2, Math.PI, 10); await still('t-wall-back'); await place(28, 0, Math.PI / 2, 12); await still('t-hall-back'); await place(0, 60, 0, 60); await still('t-roof'); await place(-95.6, 80, Math.PI * 1.5); await hold('Space', 1500); await sleep(900); await still('t-eave');
  }
  if (has('phone')) {
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); await sleep(900);
    await put(60, 209, 0); say('粗指针', await ev(`matchMedia('(pointer:coarse)').matches`)); const tap = async (sel, ms) => { const [x, y] = await box(sel); await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(ms); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    await tap('#bar [data-act="fly"]', 60); await sleep(2800); ok(Math.abs((at().h ?? 0) - 4) < .05, '点「飞」 ' + js()); say('升钮', await box('#lift [data-lift=up]'), '降钮', await box('#lift [data-lift=down]'));
    say('压到的', await ev(`(()=>{const L=[...document.querySelectorAll('#lift button')].map(b=>b.getBoundingClientRect()),o=[];for(const e of document.querySelectorAll('button,a,canvas#map,#places,#bar'))if(!e.closest('#lift')&&e.offsetParent&&getComputedStyle(e).visibility!=='hidden'){const r=e.getBoundingClientRect();if(r.width&&L.some(l=>r.left<l.right&&r.right>l.left&&r.top<l.bottom&&r.bottom>l.top))o.push(e.id||e.className||e.textContent.trim().slice(0,8))}return JSON.stringify(o)})()`));
    await shot('7-phone'); const a = at().h; await tap('#lift [data-lift=up]', 1500); await sleep(900); const b = at().h; ok(b > a + 6, `按住「升」 ${a} → ${b}`); await tap('#lift [data-lift=down]', 600); await sleep(900); ok(at().h < b, '按住「降」 ' + js()); await shot('8-phone-up');
    await tap('#bar [data-act="fly"]', 60); for (let i = 0; i < 40 && airborne(p(), room.now()); i++) await sleep(300); ok(at().h === undefined, '降落 ' + js()); await sleep(900); await shot('9-phone-land');
  }
  room.move = raw;
}
