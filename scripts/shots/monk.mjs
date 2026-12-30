// 访客小和尚的验收（#709）：背面、正面近景、走路、阶道、礼拜、静坐、一群人；印面数、每格毫秒。一处一趟：
//   node scripts/shot.mjs <repo> "enter&debug&go=yama" <out.png> "__js.S.status==='live'" 60 scripts/shots/monk.mjs yama
// 走路是真的走（送服务器）；礼拜、静坐、一群人只改这一页的画面。
import { pathToFileURL } from 'node:url';
const FILE = { mountain: 'land' }; // 别的地图，档名就是地图的名字
export default async function ({ app, ev, until, shot, sleep, repo, args: [map, at, only] }) {
  if (map === 'mountain') { // ?go= 只到天上；山水寺院直接站到入口旁边送 go
    const q = app.room.people.get(await ev('__js.S.me')), gate = app.room.maps.nalanda.world.objects.toMountain; q.x = q.dx = gate.x; q.z = q.dz = gate.z + 1; q.last.go = 0; await ev("__js.send({t:'go',map:'mountain'})");
  }
  await until(`__js.S.map==='${map}'&&__js.S.status==='live'`, 100); await ev('__js.scene.ready.then(()=>1)'); await sleep(1500);
  const load = (f) => import(pathToFileURL(`${repo}/shared/${f}.js`)), { walkable } = await load('room'), { elevation } = await load(FILE[map] ?? map);
  await ev(`document.head.append(Object.assign(document.createElement('style'),{textContent:'body>*:not(#scene):not(:has(#scene)){opacity:0!important}'}))`); // 按钮挡着脚，先藏起来
  const me = await ev('__js.S.me'), q = app.room.people.get(me), world = app.room.maps[map].world, ME = '__js.S.people.get(__js.S.me)', want = (s) => !only || only.split(',').includes(s);
  const put = async (x, z) => { q.x = q.dx = x; q.z = q.dz = z; await ev(`Object.assign(${ME},{x:${x},dx:${x},z:${z},dz:${z}})`); await sleep(1200); };
  const cam = (turn, pitch, dist) => ev(`(()=>{const d=__js.scene.debug;Object.assign(d.cam,{yaw:d.me().ry+${turn},pitch:${pitch},dist:${dist}});})()`);
  const cost = async (label) => console.log(label, await ev(`new Promise(r=>{let n=0,a;const f=t=>{a??=t;if(++n>60)r(JSON.stringify({ms:Math.round((t-a)/6)/10,calls:__js.scene.renderer.info.render.calls,triangles:__js.scene.renderer.info.render.triangles,v:__js.scene.debug.visitors?.()}));else requestAnimationFrame(f)};requestAnimationFrame(f)})`));
  if (at) await put(...at.split(',').map(Number));
  console.log('人物资料，每次下载几个字节', await ev(`JSON.stringify(performance.getEntriesByType('resource').filter(e=>/models\\/monk/.test(e.name)).map(e=>[e.name.split('/').pop(),e.transferSize]))`));
  const [x0, z0] = [q.x, q.z]; await cam(Math.PI, .155, 6.6); await sleep(900); await cost('背面'); if (want('back')) await shot('back');
  if (want('face')) { await cam(.35, .1, 1.7); await sleep(900); await shot('face'); }
  if (want('worship')) for (const [k, s] of [[1, 1600], [2, 3000]]) { await ev(`${ME}.anim={type:'worship',t0:performance.now()-${s}+1000,dur:18000}`); await cam(1.1, .2, 3); await sleep(1000); await shot('worship' + k); }
  await ev(`${ME}.anim=null`);
  if (want('sit')) { await ev(`${ME}.sitting=true`); await cam(.6, .15, 2.6); await sleep(1000); await shot('sit'); await ev(`${ME}.sitting=false`); }
  if (want('stair')) { // 离这里最近的一段坡
    let best = null; for (let x = x0 - 60; x < x0 + 60; x++) for (let z = z0 - 60; z < z0 + 60; z++) {
      if (!walkable(x, z, world)) continue; const s = Math.hypot(elevation(x + .5, z) - elevation(x - .5, z), elevation(x, z + .5) - elevation(x, z - .5)), d = Math.hypot(x - x0, z - z0);
      if (s > .2 && s < 1 && [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].every(([a, b]) => walkable(x + a, z + b, world)) && (!best || d < best.d)) best = { x, z, s, d };
    }
    console.log('坡', JSON.stringify(best)); if (best) { await put(best.x, best.z); await cam(1.2, .12, 2.6); await sleep(900); await shot('stair'); await put(x0, z0); }
  }
  if (want('walk')) { // 往镜头看的方向真的走
    const dirs = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => k * Math.PI / 4), len = (a) => { let d = 0; while (d < 14 && walkable(x0 + Math.sin(a) * (d + .5), z0 + Math.cos(a) * (d + .5), world)) d += .5; return d; }, a = dirs.sort((p, q) => len(q) - len(p))[0], d = len(a);
    console.log('走', d, '米'); await ev(`__js.walker.to({x:${x0 + Math.sin(a) * d},z:${z0 + Math.cos(a) * d}},null,()=>{})`); await sleep(1200); await cam(1.3, .08, 3); await sleep(500); await shot('walk1'); await sleep(150); await shot('walk2'); await cam(Math.PI, .155, 6.6); await sleep(500); await shot('walk3'); await put(x0, z0);
  }
  // 一群人；mass：一百多人、两款外观（人多时远的用图集）
  for (const [kind, n, dist] of [['crowd', 40, 9], ['mass', 130, 16]]) if (kind === 'crowd' ? want(kind) : only?.split(',').includes(kind)) {
    if (kind === 'mass') await ev('__js.S.avatars=2');
    await ev(`(()=>{const p=${ME};for(let i=0;i<${n};i++){const a=i*2.4,r=1.2+i*.22;__js.S.people.set('t'+i,{...p,id:'t'+i,x:p.x+r*Math.sin(a),dx:p.x+r*Math.sin(a),z:p.z+r*Math.cos(a),dz:p.z+r*Math.cos(a),sitting:i%4===0,away:i%9===5,anim:i%5===1?{type:'bow',t0:performance.now()+i*20,dur:5000}:null});}})()`);
    await cam(Math.PI + .3, .3, dist); await sleep(kind === 'mass' ? 4000 : 1500); await cost(n + 1 + ' 人'); await shot(kind);
  }
}
