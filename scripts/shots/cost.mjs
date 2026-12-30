// 一格画多久（#701）：每格画完等显卡做完（读一个点）再计时，不受屏幕 60 格的限制；报几个位置的中位数、面数、绘制次数
//   node scripts/shot.mjs <repo> "enter&debug&go=sumeru" <out.png> "__js.S.status==='live'" 60 scripts/shots/cost.mjs sumeru [low]
const AT = { sumeru: [[0, 24, 0], [0, 2, 0], [2, -72, 0]], trayastrimsa: [[0, 201, 0], [0, 40, 0], [47, 80, 0]], yama: [[0, 40, 0]], naga: [[0, 20, 0], [0, -100, 0], [0, -190, 0]], gijjhakuta: [[-28, 48.3, -.83], [-12, -49, 1.2]], samye: [[86, 0, 1.57], [34, 4, 1.4], [6, 0, 1.57]], jeta: [[24, 0, 1.57], [57, 0, 1.57], [-6, 0, 1.57]], tushita: [[0, 231, 0], [30, -60, 0], [56, 62, 0]], mogao: [[49, 32, 1.57], [-30, 6, 1.9], [-48.4, -30, .2], [-54.6, -25, 1.57]], nirmanarati: [[0, 178, 0], [-12, -40, 0], [100, 10, -2.2]], paranirmita: [[0, 178, 0], [0, 60, 0], [70, 60, .6]] };
export default async function ({ app, ev, until, sleep, shot, args: [map = 'sumeru', note = ''] }) {
  await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 100); await ev('__js.scene.ready.then(()=>1)'); await sleep(2500); const me = await ev('__js.S.me');
  await ev(`(()=>{const r=__js.scene.renderer,g=r.getContext(),draw=r.render.bind(r),px=new Uint8Array(4);window.__ms=[];r.render=(s,c)=>{const t=performance.now();draw(s,c);if(!r.getRenderTarget()){g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);__ms.push(performance.now()-t);}};})()`);
  for (const [x, z, yaw] of AT[map]) {
    const q = app.room.people.get(me); q.x = q.dx = x; q.z = q.dz = z;
    await ev(`(()=>{const p=__js.S.people.get(__js.S.me);p.x=p.dx=${x};p.z=p.dz=${z};__js.scene.debug.cam.yaw=${yaw};})()`); await sleep(2500);
    console.log(map, note, [x, z].join(','), await ev(`(()=>{__ms.length=0;return new Promise(r=>setTimeout(()=>{const a=__ms.sort((p,q)=>p-q);r('中位 '+a[a.length>>1].toFixed(2)+' ms，九成 '+a[Math.floor(a.length*.9)].toFixed(2)+' ms，'+a.length+' 格，'+JSON.stringify(__js.scene.debug.stats()))},4000));})()`));
  }
}
