// 桑耶寺（#737）。照真的走路、换图过去；院子里各处直接摆位置（测试用）
//   node scripts/shot.mjs <repo> "enter&debug&go=samye" <out.png> "__js.S.status==='live'" 40 scripts/shots/samye.mjs look [名字:x,z,yaw,pitch,dist …] [phone] [back]
//   node scripts/shot.mjs <repo> "enter&debug&go=samye" <out.png> "__js.S.status==='live'" 40 scripts/shots/samye.mjs cost   同一次打开，量桑耶寺和祇园一格多久
const COST = { samye: [[86, 0, 1.57], [31, 4, 1.4], [6, 0, 1.57], [22, 24, -2.3]], jeta: [[24, 0, 1.57], [57, 0, 1.57], [-6, 0, 1.57]] };
export default async function ({ app, ev, send, until, shot, sleep, args: [mode, ...views] }) {
  const me = await ev('__js.S.me'), room = app.room, p = () => room.people.get(me), stats = () => ev('JSON.stringify([__js.scene.debug.stats(),__js.scene.debug.placeholder])');
  const put = async (x, z, yaw, pitch = .155, dist = 6.6) => { Object.assign(p(), { x, z, dx: x, dz: z, mt: Date.now() }); await ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()});Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})})()`); };
  const come = async (map) => { await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 60); await ev('__js.scene.ready.then(()=>1)'); await sleep(1500); };
  if (mode === 'cost') {
    for (let i = 0; i < 300 && !(p().map === 'mountain' && room.where(me).x > 153); i++) await sleep(150); await ev('Object.assign(__js.scene.debug.cam,{yaw:-1.35,pitch:.4,dist:8})'); await sleep(350); await shot('trail');
    const go = async (map) => { const w = room.maps[p().map].world, q = p(); w.objects.test = { x: q.x, z: q.z, reach: 5, to: map }; q.last.go = 0; await ev(`__js.send({t:'go',map:'${map}'})`); await come(map); delete w.objects.test; };
    await come('samye'); const wrap = () => ev(`(()=>{const r=__js.scene.renderer;if(r.__timed)return;r.__timed=true;const g=r.getContext(),draw=r.render.bind(r),px=new Uint8Array(4);window.__ms=[];r.render=(s,c)=>{const t=performance.now();draw(s,c);if(!r.getRenderTarget()){g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);__ms.push(performance.now()-t);}};})()`);
    for (const map of ['samye', 'jeta']) {
      if (map === 'jeta') await go('jeta');
      await wrap(); for (const [x, z, yaw] of COST[map]) { await put(x, z, yaw); await sleep(1500); console.log(map, x + ',' + z, await ev(`(()=>{__ms.length=0;return new Promise(r=>setTimeout(()=>{const a=__ms.sort((p,q)=>p-q);r('中位 '+a[a.length>>1].toFixed(2)+' ms，九成 '+a[Math.floor(a.length*.9)].toFixed(2)+' ms，'+a.length+' 格')},3000));})()`), await stats()); }
    }
    await go('samye'); await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Page.reload'); await sleep(2500); await come('samye'); // 四个核心以下的电脑、手机用低画质
    for (const [name, ...at] of [['low', 86, 0, 1.57], ['low-front', 33, 4, 1.4, .08, 8], ['low-hall', 6, 0, 1.57]]) { await put(...at); await sleep(1500); await shot(name); console.log(name, await stats()); }
    return;
  }
  await until(`__js.S.map==='mountain'&&__js.S.status==='live'`, 40); for (let i = 0; i < 300 && !(p().map === 'mountain' && room.where(me).x > 153); i++) await sleep(150);
  await ev('Object.assign(__js.scene.debug.cam,{yaw:-1.25,pitch:.3,dist:8})'); await sleep(500); await shot('trail'); await come('samye'); await shot('arrive'); console.log('到了', JSON.stringify(room.where(me)), await stats());
  for (const v of views.filter((s) => s.includes(':'))) { const [name, at] = v.split(':'); await put(...at.split(',').map(Number)); await sleep(1700); await shot(name); console.log(name, await stats()); }
  if (views.includes('phone')) { await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await put(31, 0, 1.57); await sleep(1500); await shot('phone'); await put(13.8, 6, 0); await sleep(1200); await shot('phone-gallery'); await send('Emulation.clearDeviceMetricsOverride'); await sleep(400); }
  if (views.includes('back')) { await put(88, 0, 1.57); await sleep(400); await ev('__js.walker.to({x:91.2,z:0})'); await come('mountain'); await ev('Object.assign(__js.scene.debug.cam,{yaw:-1.75,pitch:.42,dist:9})'); await sleep(500); await shot('back'); console.log('回到山水寺院', JSON.stringify(room.where(me))); }
}
