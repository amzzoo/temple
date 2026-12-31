// 泰国森林道场（#782）。?go= 直接到（#745）；各处直接摆位置（测试用），walk 照真的走过去
//   node scripts/shot.mjs <repo> "enter&debug&go=thaiforest" <out.png> "__js.S.status==='live'" 40 scripts/shots/thaiforest.mjs look [名字:x,z,yaw,pitch,dist …] [shaders] [phone] [back]
//   node scripts/shot.mjs <repo> "enter&debug&go=bamboo" <out.png> "__js.S.status==='live'" 40 scripts/shots/thaiforest.mjs walk …   从竹林精舍佛像亭后面走过来
export default async function ({ app, ev, send, until, shot, sleep, args: [mode, ...views] }) {
  const me = await ev('__js.S.me'), room = app.room, p = () => room.people.get(me), stats = () => ev('JSON.stringify(__js.scene.debug.stats())');
  const cam = (yaw, pitch = .05, dist = 6.6) => ev(`Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})`);
  const put = async (x, z, yaw, pitch, dist) => { Object.assign(p(), { x, z, dx: x, dz: z, mt: Date.now() }); await ev(`Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()})`); await cam(yaw, pitch, dist); };
  const come = async (map) => { await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 60); await ev('__js.scene.ready.then(()=>1)'); await sleep(1500); };
  const cross = async (x, z, map) => { const t = Date.now(); p().last.go = 0; await ev(`__js.walker.to({x:${x},z:${z}})`); await come(map); console.log('走到', map, Date.now() - t, 'ms', JSON.stringify(room.where(me))); };
  if (mode === 'walk') { await come('bamboo'); await put(3.2, -51.6, .35, .12, 7); await sleep(1500); await shot('entrance'); await cross(0, -57.2, 'thaiforest'); }
  await come('thaiforest'); await sleep(3000); await shot('arrive'); console.log('到了', JSON.stringify(room.where(me)), await stats());
  for (const v of views.filter((s) => s.includes(':'))) { const [name, at] = v.split(':'), a = at.split(',').map(Number); await put(...a); await sleep(2200); await shot(name); console.log(name, await stats()); }
  if (views.includes('shaders')) console.log('着色器', await ev(`(()=>{const r=__js.scene.renderer,g=r.getContext(),bad=[];for(const p of r.info.programs)if(!g.getProgramParameter(p.program,g.LINK_STATUS))bad.push(p.name+': '+g.getProgramInfoLog(p.program));return JSON.stringify({个数:r.info.programs.length,bad,glError:g.getError()})})()`));
  if (views.includes('phone')) { await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await ev("history.replaceState(null,'',location.href.replace(/go=\\w+/,'go=thaiforest'))"); await send('Page.reload'); await sleep(2500); await come('thaiforest'); await sleep(4000); await shot('phone'); console.log('手机', await stats()); await put(14, 22, .2, .05, 6.6); await sleep(2500); await shot('phone-yard'); await send('Emulation.clearDeviceMetricsOverride'); await sleep(400); }
  if (views.includes('back')) { await put(16, 55, Math.PI); await sleep(400); await cross(16, 58.3, 'bamboo'); await sleep(1500); await shot('back'); }
}
