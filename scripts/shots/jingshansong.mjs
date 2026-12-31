// 南宋径山寺（#736）
//   node scripts/shot.mjs <repo> "enter&debug" <out.png> "__js.S.status==='live'" 60 scripts/shots/jingshansong.mjs [名字…]      摆到几个位置各拍一张（只有这个测试的服务器这样摆）；不给名字就全拍；cost 只量一格多久，再去祇园量同样的比较
//   node scripts/shot.mjs <repo> "enter&debug&go=jingshansong" <out.png> "__js.S.status==='live'" 60 scripts/shots/jingshansong.mjs walk   从山水寺院的山路口走过去、走上双径、进僧堂、走回来
export const VIEWS = { // x、z、镜头的方向（0 朝北，正的往西转）、俯仰、远近
  foot: [0, 62.4, 0, .05, 7], path: [-9.6, 54, -.55, .06, 5], gate: [0, 45, 0, -.06, 7], gateway: [0, 33, 0, .03, 5], court: [6, 22, .3, 0, 7], corridor: [-24, 8, 0, .04, 5], outer: [-32, -8, 2.9, .1, 4], link: [-36.4, -12, 1.57, 0, 5],
  hall: [-45.4, -12.6, 1.42, .05, 5.6], beds: [-50.6, -4, 2.5, .12, 4], dan: [-43, -5.4, 2.2, .3, 2.6], hearth: [-57, -9.4, -1.1, .1, 4.5], rear: [-6, -29, -.15, -.03, 7], well: [34, -37.6, -.5, .08, 6], bell: [29.5, 19, -.75, -.1, 6], yard: [14, 14, 2.6, .1, 7], stage: [-7, 2, -2.6, .1, 7], up: [2, -27, 0, -.1, 5], sky: [-20, 21, -.65, -.12, 5],
};
export default async function ({ app, ev, send, until, shot, sleep, args }) {
  const me = await ev('__js.S.me'), at = () => app.room.where(me), room = app.room, ms = `new Promise(r=>{let n=0,a;const f=t=>{a??=t;if(++n>40)r(Math.round((t-a)/40*10)/10+' ms/格');else requestAnimationFrame(f)};requestAnimationFrame(f)})`;
  const stats = async (n) => { const p = at(); console.log(n, p.x.toFixed(1), p.z.toFixed(1), await ev(`JSON.stringify([__js.scene.debug.stats(),__js.scene.debug.placeholder])`), await ev(ms)); };
  const cam = (yaw, pitch, dist) => ev(`Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})`);
  const phone = async (f) => { await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(600); await f(); await send('Emulation.clearDeviceMetricsOverride'); await sleep(400); };
  const jump = async (to, o) => { await ev('__js.scene.ready?.then(()=>1)'); const p = room.people.get(me); p.x = p.dx = o.x; p.z = p.dz = o.z; p.last.go = 0; await ev(`__js.send({t:'go',map:'${to}'})`); await until(`__js.S.map==='${to}'&&__js.S.status==='live'`, 40); };
  if (args[0] === 'walk') {
    const past = async (test, s = 80) => { for (let i = 0; i < s * 5; i++) { if (test(at())) return; await sleep(200); } throw new Error('走不到 ' + JSON.stringify(at())); }, walk = async (x, z) => { await ev(`__js.walker.to({x:${x},z:${z}})`); await past((p) => Math.hypot(p.x - x, p.z - z) < .4); await sleep(300); };
    await jump('mountain', room.maps.jingshansong.world.objects.toMountain); await ev('__js.scene.ready.then(()=>1)'); await sleep(2500); await shot('trail'); await stats('山路'); await ev('__js.walker.to(' + JSON.stringify(room.maps.mountain.world.objects.toJingshansong) + ')');
    await until(`__js.S.map==='jingshansong'&&__js.S.status==='live'`, 40); await ev('__js.scene.ready.then(()=>1)'); await sleep(4000); await shot('arrive'); await stats('到了');
    for (const [x, z] of [[-9.6, 54], [0, 44], [3, 20], [-24, 6], [-32, -10], [-43, -11]]) { await walk(x, z); await stats('走到'); } await shot('inside');
    const q = room.people.get(me); q.x = q.dx = 0; q.z = q.dz = 60.5; await ev(`(()=>{const p=__js.S.people.get(__js.S.me);p.x=p.dx=0;p.z=p.dz=60.5})()`); await ev('__js.walker.to({x:0,z:65.6})'); await until(`__js.S.map==='mountain'&&__js.S.status==='live'`, 40); await ev('__js.scene.ready.then(()=>1)'); await sleep(2500); await shot('back'); await stats('回到山水寺院'); return;
  }
  await jump('mountain', room.maps.nalanda.world.objects.toMountain); await jump('jingshansong', room.maps.mountain.world.objects.toJingshansong); const t0 = Date.now(); await ev('__js.scene.ready.then(()=>1)'); console.log('画面备好', Date.now() - t0, 'ms'); await sleep(2500);
  const place = async (x, z) => { const q = room.people.get(me); q.x = q.dx = x; q.z = q.dz = z; await ev(`(()=>{const p=__js.S.people.get(__js.S.me);p.x=p.dx=${x};p.z=p.dz=${z};})()`); };
  if (args[0] === 'cost') {
    await ev(`(()=>{const r=__js.scene.renderer,g=r.getContext(),draw=r.render.bind(r),px=new Uint8Array(4);window.__ms=[];r.render=(s,c)=>{const t=performance.now();draw(s,c);if(!r.getRenderTarget()){g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);__ms.push(performance.now()-t);}};})()`);
const measure = async (n, [x, z, ...c]) => { await place(x, z); await cam(...c); await sleep(1500); console.log(n, await ev(`(()=>{__ms.length=0;return new Promise(r=>setTimeout(()=>{const a=__ms.sort((p,q)=>p-q);r('中位 '+a[a.length>>1].toFixed(2)+' ms，九成 '+a[Math.floor(a.length*.9)].toFixed(2)+' ms，'+JSON.stringify(__js.scene.debug.stats()))},3000));})()`)); };
    for (const n of ['foot', 'gate', 'court', 'hall', 'rear']) await measure(n, VIEWS[n]);
    let from = 'jingshansong'; for (const to of ['mountain', 'nalanda', 'bamboo', 'jeta']) { await jump(to, Object.values(room.maps[from].world.objects).find((o) => o.to === to)); from = to; } await ev('__js.scene.ready.then(()=>1)'); await sleep(2500);
    for (const [x, z] of [[24, 0], [57, 0], [-6, 0]]) await measure('祇园 ' + x, [x, z, 1.57, .1, 7]); return;
  }
  for (const n of args.length ? args : Object.keys(VIEWS)) { const f = async () => { const [x, z, ...c] = VIEWS[n.replace('phone-', '')]; await place(x, z); await cam(...c); await sleep(1100); await shot(n); await stats(n); }; if (n.startsWith('phone-')) await phone(f); else await f(); }
}
