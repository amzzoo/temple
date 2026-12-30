// 龙宫的固定机位（#762）：五个和 Codex 那版同一把尺子（垂直视角 50°，16:9），另加殿内、珊瑚园、明珠庭、海边、手机。每个机位印绘制次数、面数、画一格多久（等显卡做完）。
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh&go=naga" <out.png> "__js.S.status==='live'&&__js.S.map==='naga'" 60 scripts/shots/naga.mjs [high|low] [只拍哪几个，逗号分开|five] [宽x高]
// 只看形体、不开浏览器：scripts/shots/naga-soft.mjs
export const VIEWS = {
  stairs: { cam: [0, -19.5, -18], look: [0, -34, -200], at: [4, -17] }, gate: { cam: [0, -45.5, -92], look: [0, -32, -200], at: [5, -100] }, front: { cam: [0, -44, -140], look: [0, -30, -200], at: [4.6, -148] }, side: { cam: [70, -34, -148], look: [0, -32, -200], at: [4, -170] }, high: { cam: [110, -12, -80], look: [0, -44, -215], at: [0, -120] },
  inside: { cam: [1.6, -42.4, -183], look: [-.6, -36.6, -213], at: [2.4, -190] }, inside2: { cam: [20, -42.6, -185], look: [-8, -35, -210], at: [6, -197] }, court: { cam: [44, -45.8, -118], look: [64, -43, -127], at: [46, -121] }, coral: { cam: [-42, -45.6, -117], look: [-62, -43, -127], at: [-44, -120] }, back: { cam: [3, -44, -238], look: [0, -41, -275], at: [2, -242] }, sidehall: { cam: [56, -44.5, -184], look: [75, -42.6, -196], at: [58, -193] }, up: { cam: [2, -20, -14.5], look: [-6, -4, -44], at: [0, -17] },
  shore: { cam: [2, 3.4, 63], look: [-1, -4, 30], at: [0, 56] }, walk: { cam: [2.6, -8.4, 22], look: [-3, -15, 0], at: [1, 16] }, walk2: { cam: [-3.4, -33.5, -52], look: [4, -41, -78], at: [0, -58] },
  phone: { cam: [0, -45, -120], look: [0, -36, -200], at: [3, -132], tall: true },
};
export const FIVE = ['stairs', 'gate', 'front', 'side', 'high'];
export default async function ({ app, ev, send, until, shot, sleep, args: [mode, only, size = '1280x720'] }) {
  const [w, h] = size.split('x').map(Number), p = app.room.people.get(await ev('__js.S.me')); await ev('__js.scene.ready?.then(()=>1)'); await until('__js.scene.debug?.me?.().visible', 60); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await ev(`(()=>{const st=document.createElement('style');st.textContent='*{visibility:hidden!important}#scene{visibility:visible!important}';document.head.append(st);const r=__js.scene.renderer,g=r.getContext(),raw=r.render.bind(r),px=new Uint8Array(4);window.__ms=[];r.render=(s,c)=>{if(c.isPerspectiveCamera&&!r.getRenderTarget()){window.__scene=s;window.__focus?.();const v=window.__view;if(v){c.position.set(...v.cam);c.lookAt(...v.look);c.fov=50;c.far=720;c.updateProjectionMatrix();c.updateMatrixWorld();}const t=performance.now();raw(s,c);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);__ms.push(performance.now()-t);}else raw(s,c);};})()`); await until('!!window.__scene');
  if (mode === 'high' || mode === 'low') console.log('重建', await ev(`(async()=>{const T=await import('/vendor/three.module.min.js'),m=await import('/scene3d/naga-scene.js'),s=__scene;s.remove(s.getObjectByName('naga'));const t=performance.now(),b=await m.buildScene({scene:s,renderer:__js.scene.renderer,lowPower:${mode === 'low'}});window.__focus=()=>{const q=__js.S.people.get(__js.S.me),f=__js.scene.debug.me?.().position;b.update(performance.now(),new T.Vector3(q.x,f?f.y+.9:0,q.z));};return Math.round(performance.now()-t)+' ms'})()`));
  for (const [name, v] of Object.entries(VIEWS)) {
    if (only && !(only === 'five' ? FIVE : only.split(',')).includes(name)) continue; const [x, z] = v.at; Object.assign(p, { x, dx: x, z, dz: z });
    if (v.tall) await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 1, mobile: false });
    await ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),{x:${x},dx:${x},z:${z},dz:${z}});window.__view=${JSON.stringify({ cam: v.cam, look: v.look })};window.dispatchEvent(new Event('resize'));})()`); await sleep(1500);
    console.log(name, await ev(`(()=>{__ms.length=0;return new Promise(r=>setTimeout(()=>{const a=__ms.sort((p,q)=>p-q);r('中位 '+a[a.length>>1]?.toFixed(1)+' ms '+JSON.stringify(__js.scene.debug.stats()))},700));})()`)); await shot(name);
  }
}
