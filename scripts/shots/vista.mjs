// 忉利天的远景和南门（#718）：先照 traya.mjs 的机位拍，再量贴图占多少显存（Chrome 显卡进程，把三张大贴图放掉前后相减）。用法同 traya.mjs：
//   node scripts/shot.mjs <repo> "enter&debug&lang=zh" <out.png> "__js.S.status==='live'" 60 scripts/shots/vista.mjs auto arrive,south,outn,high
import { execFileSync } from 'node:child_process';
import look from './traya.mjs';
const memory = () => +execFileSync('powershell', ['-NoProfile', '-Command', "$ids=(Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | ? { $_.CommandLine -match 'gpu-process' }).ProcessId; ((Get-Counter '\\GPU Process Memory(*)\\Total Committed').CounterSamples | ? { $n=$_.InstanceName; $ids | ? { $n -match \"pid_$($_)_\" } } | Measure-Object CookedValue -Sum).Sum/1MB"]).toString().trim();
export default async function (a) {
  await look(a); const { ev, sleep } = a, maps = `(()=>{const s=new Set();__scene.traverse(o=>{if(/^(backdrop-|south-gate)/.test(o.name)){const t=o.material.uniforms?.map?.value;if(t)s.add([o.name,t])}});return [...s]})()`;
  console.log('贴图', await ev(`JSON.stringify(${maps}.map(([n,t])=>[n,t.isCompressedTexture?'BC3 '+t.mipmaps.length+' 层':'不压',t.isCompressedTexture?t.mipmaps[0].width+'x'+t.mipmaps[0].height:t.image.width+'x'+t.image.height]))`));
  const before = memory(); await ev(`(()=>{__scene.traverse(o=>{if(/^(backdrop-|south-gate)/.test(o.name))o.visible=false});window.__view=null;const m=${maps};__scene.onBeforeRender=()=>{};m.forEach(([n,t])=>t.dispose());__js.scene.renderer.getContext().finish();return 1})()`); await sleep(2500);
  console.log(`显存（Chrome 显卡进程）：四张贴图放掉以前 ${before.toFixed(0)}、以后 ${memory().toFixed(0)} MB`);
  await look({ ...a, shot: (n) => a.shot('low-' + n), args: ['low', 'arrive,high'] }); // 手机画质、小贴图
}
