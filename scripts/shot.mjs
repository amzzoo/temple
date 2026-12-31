// node shot.mjs <repo> <query> <out.png> <等到的条件 js> [秒] [步骤.mjs] [给步骤的参数…]
// 步骤.mjs（例如 scripts/shots/heaven.mjs）：export default async ({ app, ev, send, until, shot, sleep, port, repo, args })，条件成立以后跑；app 是真的服务器（server/main.js 的 start），可以拿来摆位置
import { spawn, execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const [repo,query,out,cond,secs='60',steps,...args]=process.argv.slice(2), { WebSocket }=createRequire(repo+'/package.json')('ws'), sleep=ms=>new Promise(r=>setTimeout(r,ms));
// 维护者 2026-12-30（#683）：同时只能开一个 Chrome，一个以上 CPU 会卡死
const others=execFileSync('powershell',['-NoProfile','-Command',"@(Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | Where-Object { $_.CommandLine -match 'headless|remote-debugging-port' }).Count"]).toString().trim();
if(others!=='0'){console.error('已经有一个自动化的 Chrome 在跑，不再开：'+others);process.exit(3);}
// 萤幕关着（Windows 的新式待机）时，Chrome 每半分钟左右停约 490 毫秒、每格隔 17.6 毫秒；萤幕亮着是 16.7、不停（2026-12-31 量，#758）。量停顿、量毫秒以前后都看一次：最近一次是进待机（506）还是出待机（507）
const standby=()=>{try{const [id,at]=execFileSync('powershell',['-NoProfile','-Command',"$e=Get-WinEvent -FilterHashtable @{LogName='System';ProviderName='Microsoft-Windows-Kernel-Power';Id=506,507} -MaxEvents 1; \"$($e.Id) $($e.TimeCreated.ToString('HH:mm:ss'))\""],{timeout:15000,stdio:['ignore','pipe','ignore']}).toString().trim().split(' ');return {off:id==='506',at};}catch{return {};}}, screen=standby();
if(screen.off)console.log(`注意：萤幕关着（${screen.at} 起待机），量到的停顿不算数`);
const dir=fs.mkdtempSync(path.join(path.dirname(out),'chr-')), P=3951, C=9351;
const app=(await import(pathToFileURL(path.join(repo,'server/main.js')))).start({PORT:String(P),HOST:'127.0.0.1',ADMIN_PORT:'off',QUIET:'1',DATA_DIR:dir+'/data'});
const chr=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',[...(process.env.WINDOW?['--window-position=0,0','--disable-features=CalculateNativeWinOcclusion','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']:['--headless=new']),'--use-angle=d3d11','--no-first-run',process.env.WINDOW?'--window-size=1296,860':'--window-size=960,600','--remote-debugging-port='+C,'--user-data-dir='+dir,'about:blank'],{stdio:'ignore'});
// 总时限：全机只能开一个 Chrome，卡住了别人都在等（2026-12-31 有一次卡住四十多分钟没有人发现）。到时间就关掉、退出码 4；已经存的图、印出来的数都还在。要更久：SHOT_MINUTES=12
const MINUTES=+(process.env.SHOT_MINUTES||8), limit=setTimeout(()=>{console.error(`超过 ${MINUTES} 分钟，关掉 Chrome 退出`);try{execFileSync('taskkill',['/PID',String(chr.pid),'/T','/F'],{stdio:'ignore',timeout:15000});}catch{chr.kill();}process.exit(4);},MINUTES*60000);
try{
  let t; for(let i=0;i<60&&!t;i++){await sleep(300);try{t=(await(await fetch(`http://127.0.0.1:${C}/json`)).json()).find(x=>x.type==='page');}catch{}}
  const ws=new WebSocket(t.webSocketDebuggerUrl); await new Promise(r=>ws.once('open',r)); let id=0; const w=new Map(), files=new Map(), errs=[], req=new Map(); const T0=Date.now();
  ws.on('message',d=>{const m=JSON.parse(d); if(m.id)return w.get(m.id)?.(m.result??m.error);
    if(m.method==='Network.responseReceived')req.set(m.params.requestId,m.params.response.url);
    if(m.method==='Network.loadingFinished'){const u=req.get(m.params.requestId);if(u)files.set(new URL(u).pathname,[m.params.encodedDataLength,Date.now()-T0]);}
    if(m.method==='Runtime.exceptionThrown')errs.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text); if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errs.push(JSON.stringify(m.params.args.map(a=>a.description||a.value)));});
  const send=(method,params={})=>new Promise(r=>{w.set(++id,r);ws.send(JSON.stringify({id,method,params}));}), ev=async e=>(await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true})).result?.value;
  await send('Network.enable');await send('Runtime.enable');await send('Page.enable');await send('Page.navigate',{url:`http://127.0.0.1:${P}/?${query}`});
  console.log('gpu',await ev(`(()=>{const g=document.createElement('canvas').getContext('webgl2');return g&&g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})()`));
  let live=0,ok=false; const end=Date.now()+secs*1000; while(Date.now()<end){await sleep(500); if(!live&&await ev(`window.__js?.S.status==='live'`)){live=Date.now()-T0;console.log('入寺',live,'ms，此前下载',[...files.keys()].filter(f=>/mountain|sutra|landscape|jingshan/.test(f)));} if(await ev(`!!(${cond})`)){ok=true;break;}}
  console.log('条件',ok,Date.now()-T0,'ms',await ev(`JSON.stringify({map:__js.S.map,st:__js.S.status})`)); await sleep(2500);
  console.log('60 格',await ev(`new Promise(r=>{let n=0,a;const f=t=>{a??=t;if(++n>60)r(Math.round((t-a)/60*10)/10+' ms/格');else requestAnimationFrame(f)};requestAnimationFrame(f)})`));
  const s=[...files].filter(([f])=>/sutra-|sutra\.json|jingshan/.test(f)); console.log('经景、山水模型',s.length,'档',(s.reduce((a,[,[n]])=>a+n,0)/1024).toFixed(0),'KB'); console.log('全部下载',files.size,'档',([...files.values()].reduce((a,[n])=>a+n,0)/1e6).toFixed(1),'MB'); console.log('错误',errs.slice(0,6));
  if(steps){
    const until=async(e,s=30)=>{const stop=Date.now()+s*1000;for(;;){const v=await ev(e);if(v)return v;if(Date.now()>stop)throw new Error('等不到：'+e);await sleep(200);}};
    const shot=async name=>fs.writeFileSync(out.replace(/\.png$/,`-${name}.png`),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
    try{await (await import(pathToFileURL(path.resolve(steps)))).default({app,ev,send,until,shot,sleep,port:P,repo,args});}catch(e){console.log('步骤失败',e.message);process.exitCode=1;}
    const now=standby(); if(now.at!==screen.at)console.log(`注意：中途萤幕${now.off?'关了':'亮了'}（${now.at}），量到的停顿不算数`);
    console.log('错误（含步骤）',errs.slice(0,6));
  }
  fs.writeFileSync(out,Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64')); await send('Browser.close');
}finally{await sleep(500);chr.kill();clearTimeout(limit);await app.stop();await sleep(800);try{fs.rmSync(dir,{recursive:true,force:true});}catch{}}
