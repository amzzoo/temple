// Local diagnostic. Run from the project root with CHROME set and playwright-core available.
const {chromium}=require('playwright-core');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');

function observe({key, compare, pair}) {
  const scene=__js.scene, r=scene.renderer, h=scene.debug.heroes, draw=r.render, gl=r.getContext();
  const log=window.walkReport={frames:[],weights:[],captures:{},errors:[]};
  let last='', start=performance.now();
  r.render=function(s,c){
    const main=c.isPerspectiveCamera&&!r.getRenderTarget()&&s.children.length>1;
    if(!main)return draw.call(this,s,c);
    const p=h.state().find(v=>v.key===key);
    if(!p)return draw.call(this,s,c);
    const tick=Math.round(performance.now()-start), sig=[p.state,p.on,p.tier,...p.w.map(w=>Math.round(w*4))].join('/');
    if (p.w.some(w=>w>0 && w<1) || (log.weights.length && !log.done)) {
      log.weights.push([tick,...p.w]);
      if (p.w.every(w=>w===0 || w===1)) log.done=true;
    }
    if(sig!==last){
      const u=h.pieces().find(v=>v.key===key).uniforms||h.uniforms;
      log.frames.push([tick,sig,+p.d.toFixed(2),p.shown,u.uHeroAt.value.slice(0,u.uHeroN.value).map(q=>[+q.z.toFixed(2),+q.w.toFixed(2)])]);
      last=sig;
    }
    const w=p.w.find(v=>v>.22&&v<.78);
    if(compare && w && !log.captures.mid && !log.captures.before){
      const u=h.pieces().find(v=>v.key===key).uniforms||h.uniforms;
      const active=u.uHeroAt.value.slice(0,u.uHeroN.value).filter(q=>q.w>.2&&q.w<.8);
      if(active.length){
        log.glBefore=gl.getError();
        const save=active.map(q=>q.w);
        try{
          const frame=(name,k)=>{
            active.forEach(q=>q.w=k);draw.call(this,s,c);
            const px=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
            gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,px);
            log.captures[name]=r.domElement.toDataURL('image/jpeg',.94).split(',')[1];
            return px;
          };
          if (pair) {
            for (const side of ['before','after']) frame(side,pair[side]);
            log.pair={...pair,gl:gl.getError()};
          } else {
          const a=frame('old',0),b=frame('new',1),m=frame('mid',.5);
          let changed=0,miss=0,deep=0,x=0,y=0;
          for(let i=0;i<a.length;i+=4){
            const diff=(u,v)=>Math.max(Math.abs(u[i]-v[i]),Math.abs(u[i+1]-v[i+1]),Math.abs(u[i+2]-v[i+2]));
            if(diff(a,b)>12){changed++;x+=a[i+1];y+=b[i+1]}
            if(Math.min(diff(a,m),diff(b,m))>18)miss++;
            if(Math.min(a[i+1],b[i+1])-m[i+1]>36)deep++;
          }
          log.compare={changed,miss,deep,meanGreen:changed?[Math.round(x/changed),Math.round(y/changed)]:[],gl:gl.getError()};
          }
        }catch(e){log.errors.push(e.message)}finally{active.forEach((q,i)=>q.w=save[i])}
      }
    }
    const result=draw.call(this,s,c);
    if(!log.captures.full&&p.w.includes(1))log.captures.full=r.domElement.toDataURL('image/jpeg',.91).split(',')[1];
    return result;
  };
}
(async()=>{
  const [repo,out,mode,baseline]=process.argv.slice(2);
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'temple-hero-'));
  await fs.mkdir(out,{recursive:true});
  const {start}=await import(pathToFileURL(path.resolve(repo,'server/main.js')));
  const app=start({PORT:'39681',HOST:'127.0.0.1',ADMIN_PORT:'off',QUIET:'1',DATA_DIR:dir});
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROME,headless:true});
    const phone=mode==='low';
    const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:960,height:540},hasTouch:phone});
    await p.addInitScript(n=>Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>n}),phone?4:8);
    const base='http://127.0.0.1:39681';
    await p.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
    p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
    let warnings=0;
    p.on('console',m=>{if(/GL_INVALID|WebGL: INVALID/.test(m.text()) && ++warnings===1) console.warn(m.text().slice(0,175));if(m.type()==='error'){console.error(m.text().slice(0,500));process.exitCode=1}});
    for(const [id,key] of [['naga','入海宝阶'],['trayastrimsa','南门']]){
      warnings=0;
      await p.goto(base+'/?enter&debug&lang=zh&hour=12&go='+id,{waitUntil:'domcontentloaded'});
      await p.waitForFunction(id=>window.__js?.S.status==='live'&&__js.S.map===id,id);
      await p.waitForFunction(key=>window.__js.scene.debug?.heroes?.state().some(v=>v.key===key),key,{timeout:65000});
      let pair;
      if (mode==='pair') {
        if (!baseline) throw Error('Missing baseline checkout');
        await import(pathToFileURL(path.resolve(repo,'test/_browser-paths.js')));
        const sample=require('./hero-pair.cjs'), fade=await p.evaluate(k=>__js.scene.debug.heroes.pieces().find(v=>v.key===k).fade,key);
        pair={fade,before:await sample(baseline,fade),after:await sample(repo,fade)};
      }
      await p.evaluate(observe,{key,compare:mode!=='time',pair});
      if (pair) {
        await p.waitForFunction(()=>walkReport.pair || walkReport.errors.length,null,{timeout:65000});
        const {captures,errors,pair:result}=await p.evaluate(()=>walkReport);
        if(errors.length || result?.gl || !captures.before || !captures.after)throw Error(JSON.stringify({errors,result}));
        for(const side of ['before','after']) await fs.writeFile(path.join(out,id+'-'+side+'.jpg'),Buffer.from(captures[side],'base64'));
        console.log(id,result);
        continue;
      }
      await p.waitForFunction(()=>walkReport.captures.full,null,{timeout:50000}).catch(()=>{});
      await p.keyboard.down('w');
      await p.waitForTimeout(id==='naga'?9500:6000);
      await p.keyboard.up('w');
      await p.waitForTimeout(1300);
      const {captures,...report}=await p.evaluate(()=>window.walkReport);
      for(const [name,jpg] of Object.entries(captures))await fs.writeFile(path.join(out,id+'-'+name+'.jpg'),Buffer.from(jpg,'base64'));
      await fs.writeFile(path.join(out,id+'.json'),JSON.stringify({...report,warnings}));
      console.log(id,report.glBefore,JSON.stringify(report.compare),report.errors,warnings,report.weights.find(row=>row[1]===1)?.[0]-report.weights[0]?.[0],report.done);
      if(report.errors.length || report.compare?.gl || !captures.full || !report.weights.length || (mode!=='time' && !report.compare?.changed))process.exitCode=1;
      await p.screenshot({path:path.join(out,id+'-walk.jpg'),quality:94});
    }
  } finally {await browser?.close();await app.stop();await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
