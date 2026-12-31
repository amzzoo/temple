// 每一处拍两张：刚看得到地面、全部到齐；来回换图看有没有漏放（#758）。一趟约 4 分钟
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh&hour=12" <out.png> "__js.S.status==='live'" 40 scripts/shots/warm-all.mjs [地图,地图…]
import { execFileSync } from 'node:child_process';
const gpu = () => +execFileSync('powershell', ['-NoProfile', '-Command', "$ids=(Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | ? { $_.CommandLine -match 'gpu-process' }).ProcessId; ((Get-Counter '\\GPU Process Memory(*)\\Total Committed').CounterSamples | ? { $n=$_.InstanceName; $ids | ? { $n -match \"pid_$($_)_\" } } | Measure-Object CookedValue -Sum).Sum/1MB"]).toString().trim();
const ROUND = 'mountain nalanda mountain nalanda mountain'.split(' '), REST = 'jeta bamboo gijjhakuta foguang samye jingshansong mogao songyue sanchi ajanta toshodaiji borobudur thaiforest vimalakirti sumeru naga trayastrimsa yama tushita nirmanarati paranirmita'.split(' ');
export default async function ({ app, ev, until, shot, sleep, args: [only] }) {
  const me = await ev('__js.S.me'), room = app.room, p = () => room.people.get(me), T0 = Date.now(), hard = T0 + 420000;
  await ev(`(()=>{window.__w=[];const c=console.warn;console.warn=(...a)=>{__w.push(__js.S.map+' '+a.map(x=>x?.message||String(x)).join(' ').slice(0,200));c(...a)};window.__long=[];new PerformanceObserver(l=>{for(const e of l.getEntries())__long.push([e.startTime,e.duration])}).observe({entryTypes:['longtask']})})()`);
  const long = (from) => ev(`Math.round(Math.max(0,...__long.filter(l=>l[0]+l[1]>${from}).map(l=>l[1])))`), mem = () => ev(`(()=>{const i=__js.scene.renderer.info;return [i.memory.geometries,i.memory.textures,i.programs.length].join('/')})()`);
  const still = async () => { let was = '', n = 0; for (let i = 0; i < 24 && n < 3; i++) { const now = await mem(); n = now === was ? n + 1 : 0; was = now; await sleep(700); } return was; };
  const hour = (h) => ev(`document.querySelector('[data-preview-hour="${h}"]').click()`);
  const put = async (x, z, yaw, pitch, dist) => { Object.assign(p(), { x, z, dx: x, dz: z, mt: Date.now() }); await ev(`(()=>{Object.assign(__js.S.people.get(__js.S.me),{x:${x},z:${z},dx:${x},dz:${z},mt:Date.now()});Object.assign(__js.scene.debug.cam,{yaw:${yaw},pitch:${pitch},dist:${dist}})})()`); };
  async function visit(map, name) {
    if (Date.now() > hard) return console.log(name, '时间到了，没有拍');
    const w = room.maps[p().map ?? 'nalanda'].world, had = Object.entries(w.objects).find(([, o]) => o.to === map); // 本来就有的门先收起来，不然服务器先认那一扇，说太远
    try {
      if (had) delete w.objects[had[0]]; const q = room.where(me); w.objects.test = { x: q.x, z: q.z, reach: 5, to: map }; p().last.go = 0;
      const from = await ev(`(()=>{const t=performance.now();window.__sc=__js.scene;__js.send({t:'go',map:'${map}'});return t})()`);
      const stop = Date.now() + 40000; while (!await ev(`__js.S.map==='${map}'&&__js.scene!==__sc&&__js.scene.debug?.times?.ground>0`)) { if (Date.now() > stop) throw new Error('40 秒没有看到地面'); await sleep(30); }
      await sleep(250); await shot(name + '-a'); await until('__js.scene.debug.times.all>0', 40); await sleep(700); await shot(name + '-b');
      console.log(name.padEnd(16), await ev(`(()=>{const t=__js.scene.debug.times,f=${from};return '看得到地面 '+Math.round(t.ground-f)+' 全部到齐 '+Math.round(t.all-f)+(__js.scene.debug.placeholder?' ！方块':'')})()`), '最长', await long(from), '几何/贴图/着色器', await mem());
    } catch (e) { console.log(name, '失败', e.message); } finally { delete w.objects.test; if (had) w.objects[had[0]] = had[1]; }
  }
  if (only === 'leak') { // 哪一张贴图没有放掉：记下每一张是谁建的
    await until('__js.scene.debug.times.all>0', 40); await still();
    await ev(`(()=>{const g=__js.scene.renderer.getContext(),m=window.__tex=new Map(),b=window.__buf=new Map();window.__leg=0;Error.stackTraceLimit=30;for(const [mk,rm,at] of [['createTexture','deleteTexture',m],['createBuffer','deleteBuffer',b]]){const c=g[mk],d=g[rm];g[mk]=function(){const t=c.call(this);at.set(t,[__leg,__js.S.map,new Error().stack.split('\\n').slice(2).map(l=>l.trim().replace(/^at |https?:..[^/]+/g,'')).filter(l=>!/three.module|three.core/.test(l)).slice(0,5).join(' < ')]);return t};g[rm]=function(t){at.delete(t);return d.call(this,t)}}})()`);
    for (const map of ['mountain', 'nalanda', 'mountain', 'nalanda', 'mountain']) { await ev('++__leg'); await visit(map, 'leak-' + map); console.log('  ', await still()); for (const k of ['__tex', '__buf']) console.log('   以前留下的', k, await ev(`JSON.stringify([...${k}.values()].filter(v=>v[0]<__leg).map(v=>v.join(' ')).slice(0,8))`)); }
  } else if (only) for (const map of only.split(',')) await visit(map, map);
  else {
    await until('__js.scene.debug.times.all>0', 40); await sleep(700); await shot('nalanda-b'); console.log('那烂陀 第 1 次', await still());
    let i = 0; for (const map of ROUND) { await visit(map, map + ++i); console.log('  停稳以后', await still(), '显卡进程', map === 'mountain' ? gpu().toFixed(0) + ' MB' : ''); }
    for (const [map, h] of [['mountain', 22], ['nalanda', 22], ['bamboo', 22]]) { await hour(h); if (map !== 'mountain') await visit(map, map + '-night'); else { await sleep(3500); await shot('mountain-night-a'); }
      const t = await ev('performance.now()'); await ev(`(()=>{const p=__js.S.people.get(__js.S.me);__js.walker.to({x:p.x+3,z:p.z-9})})()`); await sleep(3500); await shot(map + '-night-c'); console.log(map, '夜里走一段，最长', await long(t), await ev(`(()=>{const p=__js.S.people.get(__js.S.me);return [p.x,p.z].join()})()`)); }
    await hour(12); for (const map of REST) { await visit(map, map); if (map === 'mogao') { await put(-54.6, -25, 1.57, .1, 4); await sleep(4500); await shot('mogao-285'); } }
  }
  console.log('警告', JSON.stringify(await ev('__w')), '用了', Math.round((Date.now() - T0) / 1000), '秒');
}
