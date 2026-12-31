// 灵鹫山（#730）。?go=gijjhakuta 直接到；各处直接摆位置（测试用）
//   node scripts/shot.mjs <repo> "enter&debug&go=gijjhakuta" <out.png> "__js.S.status==='live'" 40 scripts/shots/gijjhakuta.mjs look|cost|walk|phone|all
// look 拍几处；cost 量每处一格多久（画完读一格像素，等显卡真的画完）；phone 四个核心、手机的视窗，量低画质；walk 山顶、石阶上各往前走 8 小步，每步拍一张，看细缝闪不闪
export const VIEWS = { foot: [-27.6, 47.9, -.83, .16, 6.6], stairs: [2, 36.2, -1.25, .2, 6.6], cave: [-16, -20.2, -1.45, .1, 7], top: [5, -48, 1.45, .12, 7], city: [-13.5, -46.6, 2.15, .16, 5.2], high: [-9, -48, 2.0, .42, 12], over: [-6, -48.5, 1.57, 1.35, 28] }; // 验收的机位（gijjhakuta.md），别改
export default async function ({ ev, send, until, shot, sleep, args: [mode = 'look', only] }) {
  const stats = () => ev('JSON.stringify([__js.scene.debug.stats(),__js.scene.debug.placeholder])'), list = Object.entries(VIEWS).filter(([n]) => !only || only.split(',').includes(n));
  const come = async () => { await until("__js.S.map==='gijjhakuta'&&__js.S.status==='live'", 60); await ev('__js.scene.ready.then(()=>1)'); await ev('Promise.race([__js.scene.complete,new Promise(r=>setTimeout(r,15000))]).then(()=>1)'); await sleep(1200); };
  const put = ([x, z, yaw, pitch, dist]) => ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()});Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})})()`);
  const time = async () => { await ev(`(()=>{const r=__js.scene.renderer;if(r.__timed)return;r.__timed=true;const g=r.getContext(),draw=r.render.bind(r),px=new Uint8Array(4);window.__ms=[];r.render=(s,c)=>{const t=performance.now();draw(s,c);if(!r.getRenderTarget()){g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);__ms.push(performance.now()-t);}};})()`);
    for (const [name, at] of [...list, ['down', [-3, 7.5, 1.42, .155, 6.6]]]) { await put(at); await sleep(900); // down：下山，镜头和人中间有石头
      console.log(name, await ev(`(()=>{__ms.length=0;return new Promise(r=>setTimeout(()=>{const a=__ms.sort((p,q)=>p-q);r('中位 '+a[a.length>>1].toFixed(2)+' ms，九成 '+a[Math.floor(a.length*.9)].toFixed(2)+' ms，'+a.length+' 格')},1800));})()`), await stats()); } };
  await come(); console.log('到了', await stats()); await sleep(5000); // 地名淡完
  if (mode === 'look' || mode === 'all') for (const [name, at] of list) { await put(at); await sleep(1100); await shot(name); console.log(name, await ev('JSON.stringify([__js.scene.camera?.position,__js.scene.debug.cam].flat())')); }
  if (mode === 'cost' || mode === 'all') await time();
  if (mode === 'walk' || mode === 'all') for (const [name, [x, z, ...cam], dx, dz] of [['deck', [5, -48, 1.45, .12, 7], -.12, 0], ['climb', [2, 36.2, -1.25, .2, 6.6], .12, -.022]]) for (let i = 0; i < 8; i++) { await put([x + dx * i, z + dz * i, ...cam]); await sleep(i ? 260 : 1100); await shot(`walk-${name}-${i}`); }
  if (mode === 'phone' || mode === 'all') { await send('Emulation.setHardwareConcurrencyOverride', { hardwareConcurrency: 4 }); await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await send('Page.reload'); await sleep(2500); await come(); await sleep(5000); for (const name of ['foot', 'high']) { await put(VIEWS[name]); await sleep(1100); await shot('phone-' + name); } console.log('手机', await stats()); }
}
