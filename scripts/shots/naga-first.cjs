// Local Chrome only. Pass project directory, output directory and optional "probe".
const {chromium}=require('playwright-core');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');

function inspect(probe) {
  const result=window.firstLight={shots:{}, frames:0,errors:[],probe};
  window.inspectSun=(r,s,c)=>{
    const draw=()=>r.render(s,c);
    if(result.done||r.getRenderTarget()) return draw();
    const root=s.getObjectByName('naga');
    if(!root)return draw();
    const u=root.getObjectByName('stairs')?.material.uniforms;
    if(!u?.sunDepth)return draw();
    const gl=r.getContext(), tex=u.sunDepth.value;
    const capture=name=>{
      draw();
      const code=gl.getError();
      if(code)result.errors.push([name,code]);
      result.shots[name]=r.domElement.toDataURL('image/jpeg',.95).split(',')[1];
    };
    result.frames++;
    if(!result.first){
      result.first={ready:u.sunReady.value,width:tex?.image?.width||0,pre:gl.getError(),size:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
      if(probe){
        // Restore the baseline's null binding for one draw only, then render the real first frame.
        try {u.sunDepth.value=null;capture('before');}
        finally {u.sunDepth.value=tex;}
        capture('after');
        result.done=true;
      } else capture('first');
      return;
    }
    if(u.sunReady.value>=1){
      result.final={ready:u.sunReady.value,width:tex?.image?.width||0};
      capture('lit');result.done=true;
    } else {draw();const code=gl.getError();if(code&&result.errors.length<8)result.errors.push([result.frames,code]);}
  };
}

(async()=>{
  const [repo,out,mode]=process.argv.slice(2),probe=mode==='probe';
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'naga-first-'));
  await fs.mkdir(out,{recursive:true});
  const {start}=await import(pathToFileURL(path.resolve(repo,'server/main.js')));
  const app=start({PORT:'39682',HOST:'127.0.0.1',ADMIN_PORT:'off',QUIET:'1',DATA_DIR:dir});
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROME,headless:true});
    const low=mode==='low';
    const p=await browser.newPage({viewport:low?{width:390,height:844}:{width:960,height:540},hasTouch:low});
    if(low)await p.addInitScript(()=>Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>4}));
    const base='http://127.0.0.1:39682';
    await p.addInitScript(inspect,probe);
    await p.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==base)return route.abort();
      if(url.pathname!=='/scene3d/realm.js')return route.continue();
      const response=await route.fetch(), src=await response.text();
      const body=src.replace('come.frame(() => renderer.render(scene, camera))','come.frame(() => window.inspectSun(renderer, scene, camera))');
      if(body===src)throw Error('Missing draw hook');
      await route.fulfill({response,body});
    });
    let warnings=0;
    p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
    p.on('console',m=>{if(/GL_INVALID|WebGL: INVALID/.test(m.text()) && ++warnings===1)console.warn(m.text().slice(0,165));if(m.type()==='error'){console.error(m.text().slice(0,150));process.exitCode=1}});
    await p.goto(base+'/?enter&debug&lang=zh&hour=12&go=naga',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>firstLight.done,null,{timeout:90000}).catch(()=>{process.exitCode=1});
    const {shots,...report}=await p.evaluate(()=>firstLight);
    for(const [name,jpg] of Object.entries(shots))await fs.writeFile(path.join(out,'naga-'+name+'.jpg'),Buffer.from(jpg,'base64'));
    console.log({...report,warnings});
    await fs.writeFile(path.join(out,'report.json'),JSON.stringify({...report,warnings}));
    if(!report.done || report.first.ready!==0 || (probe ? report.first.width!==1 || report.errors.some(([n])=>n==='after') : warnings || report.errors.length || report.first.pre || report.first.width!==1 || !(report.final.width>1))) process.exitCode=1;
  } finally {await browser?.close();await app.stop();await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
