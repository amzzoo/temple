// Local Chrome only. CHROME=/path/to/chrome node scripts/shots/visit-grid.cjs <repo> <out> [map,...] [phone]
const {chromium}=require('playwright-core');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');
const [repo,out,ids='trayastrimsa,sumeru,yama,tushita,nirmanarati,paranirmita,jeta,foguang,samye,jingshansong,mogao,gijjhakuta,naga,mountain,nalanda,bamboo,songyue,sanchi,ajanta,toshodaiji,borobudur,thaiforest,vaidurya',mode='']=process.argv.slice(2);
(async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'temple-visit-'));
  await fs.mkdir(out,{recursive:true});
  const {start}=await import(pathToFileURL(path.resolve(repo,'server/main.js')));
  const app=start({PORT:'39681',HOST:'127.0.0.1',ADMIN_PORT:'off',QUIET:'1',DATA_DIR:dir});
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROME,headless:true});
    const phone=mode==='phone';
    const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:960,height:540},hasTouch:phone});
    const base='http://127.0.0.1:39681';
    await p.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
    p.setDefaultTimeout(24000);
    let errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    for(const id of ids.split(',')){
      try {
        errors=[];
        await p.goto(base+'/?enter&debug&lang=zh&hour=12&go='+id,{waitUntil:'domcontentloaded'});
        await p.waitForFunction(id=>window.__js?.S.status==='live'&&__js.S.map===id,id);
        await p.evaluate(async()=>{await __js.scene.ready;await Promise.race([__js.scene.complete,new Promise(r=>setTimeout(r,9000))])});
        await p.waitForTimeout(3200);
        console.log(id,await p.evaluate(()=>JSON.stringify(__js.scene.debug.cam)),errors.slice(0,1).join('').slice(0,120));
        if(process.env.JEWEL_PAIR)await require("./jewel-pair.cjs")(p,out,id);
        else await p.screenshot({path:path.join(out,id+'-default.jpg'),quality:91});
        if(errors.length)process.exitCode=1;
      }catch(e){console.log('FAIL',id,e.message.slice(0,95));process.exitCode=1}
    }
  }finally{await browser?.close();await app.stop();await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
