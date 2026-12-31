// 须弥山的画面和人物（#698、#710）：直接站到几个位置拍照，报面数、绘制次数、每格毫秒
//   node scripts/shot.mjs <repo> "enter&debug" <out.png> "__js.S.status==='live'" 60 scripts/shots/figures.mjs [名字,名字…]
// 九个固定的镜头，改画面的前后都用同一批：arrive look guard plaza palace summit back bird phone
import { createRequire } from 'node:module';
const VIEWS = { // x, z, 镜头的 yaw、pitch、dist
  arrive: [0, 30, 0, .155, 6.6], look: [0, -8, .12, -.16, 5], guard: [12.2, 7.6, -.71, -.1, 4.2], plaza: [0, -249, .55, .02, 9], palace: [0, -223, 0, -.12, 4], summit: [0, -480, 0, -.18, 6], back: [2.5, -197, Math.PI + .12, .2, 7], bird: [0, -60, 0, .0, 6.6], phone: [0, 24, 0, .06, 6.6],
  // 另外几个：近看、侧面
  step: [3, -20, .8, .42, 3.4], front: [2, -262, .3, -.04, 9], wall: [10, -268, .25, -.06, 3.5],
  middle: [0, -70, 0, .06, 6.6], garden: [9, -30, -1.2, .05, 4], pool: [27, -232, -1.1, .12, 7], king: [0, -224.6, 0, -.35, 2.4], east: [28, -256, -1.57, -.02, 9], clouds: [6, -390, -1.35, .02, 7], crest: [0, -300, 0, -.1, 7], sea: [18, 26, -2.3, .02, 6.6], naga: [19, 20, -1.57, .12, 6.6], gatefar: [0, -400, 0, -.2, 7], gatemid: [0, -432, 0, -.34, 7], kingeast: [37, -256, -1.57, -.28, 3], guard2: [7.4, -69.6, -1.0, -.2, 3.6],
};
export default async function ({ app, ev, until, shot, sleep, repo, args: [only] }) {
  const room = app.room, nal = room.maps.nalanda.world, me = await ev('__js.S.me'), p = room.people.get(me);
  // 手机竖屏：另开一条连线把视窗改窄，拍完改回来
  const { WebSocket } = createRequire(repo + '/package.json')('ws'), page = (await (await fetch('http://127.0.0.1:9351/json')).json()).find((x) => x.type === 'page'), ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.once('open', r)); let id = 0; const cdp = (method, params = {}) => { ws.send(JSON.stringify({ id: ++id, method, params })); return sleep(700); };
  nal.objects.test = { x: p.dx, z: p.dz, reach: 5, to: 'sumeru' }; p.last.go = 0; await ev(`__js.send({t:'go',map:'sumeru'})`);
  await until(`__js.S.map==='sumeru'&&__js.S.status==='live'`); delete nal.objects.test; await ev('__js.scene.ready.then(()=>1)');
  console.log('主景好了，顶替的地面？', await ev('__js.scene.debug.placeholder')); await ev(`document.head.insertAdjacentHTML('beforeend','<style>#toast,#route,#door{display:none!important}</style>')`);
  const put = async (x, z) => { const q = room.people.get(me); q.x = q.dx = x; q.z = q.dz = z; await ev(`(()=>{const p=__js.S.people.get(__js.S.me);p.x=p.dx=${x};p.z=p.dz=${z};})()`); };
  const aim = (yaw, pitch, dist) => ev(`Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})`);
  await ev(`(()=>{const c=HTMLCanvasElement.prototype,r=__js.scene.renderer,o=r.render.bind(r);window.__cost=[];r.render=(...a)=>{const t=performance.now();o(...a);__cost.push(performance.now()-t);if(__cost.length>400)__cost.shift();};})()`);
  for (const [name, [x, z, yaw, pitch, dist]] of Object.entries(VIEWS)) {
    if (only ? !only.split(',').includes(name) : Object.keys(VIEWS).indexOf(name) > 8) continue;
    if (name === 'phone') await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 1, mobile: false });
    await put(x, z); await aim(yaw, pitch, dist); await sleep(/guard|king|palace/.test(name) ? 4200 : 1900); await aim(yaw, pitch, dist);
    if (name === 'bird') { await ev(`__js.send({t:'move',h:78,fly:true})`); await sleep(12500); await ev(`__js.send({t:'move',x:0,z:-250,fly:true})`); await sleep(6800); }
    await sleep(300); await shot(name);
    const frame = await ev(`new Promise(r=>{let n=0,a;const f=t=>{a??=t;if(++n>40)r(Math.round((t-a)/40*10)/10);else requestAnimationFrame(f)};requestAnimationFrame(f)})`);
    console.log(name, await ev('JSON.stringify(__js.scene.debug.stats())'), '每格', frame, 'ms，其中下指令', await ev('(__cost.slice(-40).reduce((a,b)=>a+b,0)/40).toFixed(1)'), 'ms');
    if (name === 'bird') await sleep(8500);
    if (name === 'phone') await cdp('Emulation.clearDeviceMetricsOverride');
  }
  ws.close();
  console.log('下载', await ev(`JSON.stringify(performance.getEntriesByType('resource').filter(r=>/sumeru-|figure-/.test(r.name)).map(r=>[r.name.split('/').pop(),r.responseStatus,r.encodedBodySize]))`));
}
