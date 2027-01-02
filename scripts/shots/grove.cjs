// CHROME=/path/to/chrome node scripts/shots/grove.cjs . /tmp/grove [compare|phone]
const {chromium}=require('playwright-core');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');

(async()=>{
  const [repo,out,mode]=process.argv.slice(2);
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'temple-grove-'));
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
    p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
    p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,500));process.exitCode=1}});
    for(const id of (mode?['yama']:['yama','tushita','nirmanarati'])){
      await p.goto(base+'/?enter&debug&lang=zh&hour=12&go='+id,{waitUntil:'domcontentloaded'});
      await p.waitForFunction(id=>window.__js?.S.status==='live'&&__js.S.map===id,id);
      await p.evaluate(async()=>{await __js.scene.ready; await Promise.race([__js.scene.complete,new Promise((_,fail)=>setTimeout(()=>fail(Error('incomplete scene')),80000))])});
      const me=await p.evaluate(()=>__js.S.me);
      if(id==='yama'){
        const loc={x:54,z:-149,dx:54,dz:-149,mt:Date.now()};
        Object.assign(app.room.people.get(me),loc);
        await p.evaluate(loc=>Object.assign(__js.S.people.get(__js.S.me),loc)&&true,loc);
      }
      await p.waitForTimeout(2300);
      const take=async label=>{
        const result=await p.evaluate(frame,{compare:!!mode,label});
        const {shots,...stats}=result;
        for(const [key,v] of Object.entries(shots))await fs.writeFile(path.join(out,id+'-'+label+'-'+key+'.jpg'),Buffer.from(v,'base64'));
        console.log(id,label,JSON.stringify(stats));
        if(stats.gl || (mode && (!(stats.mix>0) || stats.cost[1][0]!==stats.cost[0][0]+1)))process.exitCode=1;
      };
      await take('still');
      await p.keyboard.down('w');
      await p.waitForTimeout(1150);
      await take('walk');
      await p.keyboard.up('w');
    }
  } finally {await browser?.close();await app.stop();await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});

function frame({compare,label}){
  const r=__js.scene.renderer,draw=r.render,gl=r.getContext();
  return new Promise((resolve,reject)=>{
    r.render=function(s,c){
      if(!c.isPerspectiveCamera||r.getRenderTarget()||s.children.length<2)return draw.call(this,s,c);
      r.render=draw;
      const shots={},cost=[],actors=[];
      try{
        for(const g of s.children)for(const m of g.children)if(m.visible&&m.count&&m.geometry?.attributes.aAnim)actors.push([g.name,m.name,m.count,...m.instanceMatrix.array.slice(12,15),...m.geometry.attributes.aAnim.array.slice(0,3)]);
        const capture=k=>{
          r.info.reset();draw.call(r,s,c);
          cost.push([r.info.render.calls,r.info.render.triangles]);
          shots[k]=r.domElement.toDataURL('image/jpeg',.97).split(',')[1];
        };
        const hook=s.onBeforeRender, reset=r.info.autoReset;
        r.info.autoReset=false;
        try {
          if(compare){
            s.getObjectByName('ground').material.uniforms.selfMix.value=0;
            s.onBeforeRender=(r,scene,c)=>hook(r,scene,c);
          }
          capture('before');
        } finally {s.onBeforeRender=hook;r.info.autoReset=reset}
        let mix;
        if(compare){
          r.info.autoReset=false;
          try{capture('after')}finally{r.info.autoReset=reset}
          mix=s.getObjectByName('ground').material.uniforms.selfMix.value;
        }
        resolve({shots,mix,actors:actors.slice(0,3),cost,where:__js.scene.debug.me(),gl:gl.getError()});
      }catch(e){reject(e)}
    };
  });
}
