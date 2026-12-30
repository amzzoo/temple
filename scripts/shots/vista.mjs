// 远景样片（#718）：一次拍完所有机位，量每格多少毫秒、贴图占多少显存。用法同 look.mjs：
//   node scripts/shot.mjs <repo> "enter&debug&go=trayastrimsa&vista" <out.png> "__js.S.status==='live'" 60 scripts/shots/vista.mjs trayastrimsa 名字:x,z,yaw,pitch,dist …
import { execFileSync } from 'node:child_process';
import look from './look.mjs';
const memory = () => +execFileSync('powershell', ['-NoProfile', '-Command', "$ids=(Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | ? { $_.CommandLine -match 'gpu-process' }).ProcessId; ((Get-Counter '\\GPU Process Memory(*)\\Total Committed').CounterSamples | ? { $n=$_.InstanceName; $ids | ? { $n -match \"pid_$($_)_\" } } | Measure-Object CookedValue -Sum).Sum/1MB"]).toString().trim();
export default async function (a) {
  await look(a); const { ev, sleep } = a;
  console.log('每格', await ev(`new Promise(r=>{let n=0,a;const f=t=>{a??=t;if(++n>90)r(Math.round((t-a)/90*10)/10+' ms');else requestAnimationFrame(f)};requestAnimationFrame(f)})`));
  const before = memory(); // 临时放八张 2048×2048（带缩小图）进去，量差多少
  await ev(`(()=>{const g=__js.scene.renderer.getContext(),d=new Uint8Array(2048*2048*4).fill(90);window.__probe=[];const old=g.getParameter(g.TEXTURE_BINDING_2D);for(let i=0;i<8;i++){const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,2048,2048,0,g.RGBA,g.UNSIGNED_BYTE,d);g.generateMipmap(g.TEXTURE_2D);__probe.push(t)}g.bindTexture(g.TEXTURE_2D,old);g.finish();__js.scene.renderer.state.reset();return 1})()`);
  await sleep(1500); const after = memory(); console.log(`显存（Chrome 显卡进程）${before.toFixed(0)} → ${after.toFixed(0)} MB，一张 2048×2048 RGBA 带缩小图约 ${((after - before) / 8).toFixed(1)} MB（算出来是 21.3）`);
}
