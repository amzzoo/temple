// ?go= 直接到要多久、下载多少（#745）：同一个分页依次开几处，每次清掉缓存
//   node scripts/shot.mjs <repo> "enter&debug&go=tushita" <out.png> "__js.S.status==='live'" 60 scripts/shots/go-direct.mjs tushita jeta naga
export default async function ({ app, ev, send, until, shot, port, args }) {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'performance.setResourceTimingBufferSize(5000)' });
  for (const map of args) {
    await send('Network.clearBrowserCache'); await send('Page.navigate', { url: 'about:blank' });
    await send('Page.navigate', { url: `http://127.0.0.1:${port}/?enter&debug&go=${map}` });
    await until(`window.__js?.S.status==='live'`, 90);
    const live = await ev('Math.round(performance.now())'), first = await ev('__js.S.map');
    await ev('Promise.resolve(__js.scene.ready).then(()=>1)');
    console.log(map, '快照的地图', first, '入寺', live, 'ms，画面载好', await ev('Math.round(performance.now())'), 'ms，下载', await ev(`(()=>{const r=performance.getEntriesByType('resource');return r.length+' 档 '+(r.reduce((n,e)=>n+e.transferSize,0)/1e6).toFixed(2)+' MB'})()`), JSON.stringify(app.room.where(await ev('__js.S.me'))), JSON.stringify(app.room.mapCounts()));
    await new Promise((r) => setTimeout(r, 2500)); await shot(map);
  }
}
