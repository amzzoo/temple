// CHROME=/path/to/chrome node scripts/shots/transmit.cjs . /tmp/leaves [phone|smoke]
const {chromium}=require('playwright-core');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');

(async()=>{
  const [repo,out,mode]=process.argv.slice(2);
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'temple-leaf-'));
  await fs.mkdir(out,{recursive:true});
  const {start}=await import(pathToFileURL(path.resolve(repo,'server/main.js')));
  const app=start({PORT:'39694',HOST:'127.0.0.1',ADMIN_PORT:'off',QUIET:'1',DATA_DIR:dir});
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROME,headless:true});
    const smoke=mode==='smoke',phone=mode==='phone'||smoke;
    const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:960,height:540},hasTouch:phone});
    const base='http://127.0.0.1:39694';
    await p.route('**/*',async r=>{
      const u=new URL(r.request().url());
      if(u.origin!==base)return r.abort();
      if(!smoke&&u.pathname==='/scene3d/crown-light.js'){
        const response=await r.fetch(),body=(await response.text())
          .replace('shader.fragmentShader = shader.fragmentShader', "shader.uniforms.leafMix=window.leafMix={value:1}; shader.fragmentShader = 'uniform float leafMix;\\n'+shader.fragmentShader")
          .replace('float through = edge', 'float through = leafMix*edge')
          .replace('skyLeaf*scatter','skyLeaf*leafMix*scatter');
        return r.fulfill({response,body});
      }
      return r.continue();
    });
    p.on('console',m=>{if(/GL_INVALID|WebGL: INVALID/.test(m.text())){console.warn(m.text().slice(0,155));process.exitCode=1}});
    p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
    p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,500));process.exitCode=1}});
    for(const id of ['sanchi','ajanta']){
      await p.goto(base+'/?enter&debug&lang=zh&hour=12&go='+id,{waitUntil:'domcontentloaded'});
      await p.waitForFunction(id=>window.__js?.S.status==='live'&&__js.S.map===id,id);
      await p.evaluate(async()=>{await __js.scene.ready; await Promise.race([__js.scene.complete,new Promise((_,fail)=>setTimeout(()=>fail(Error('incomplete scene')),80000))])});
      if(smoke){
        // Unmodified shader, narrow viewport. No overrides or comparison uniform.
        await p.waitForTimeout(1200);
        const status=await p.evaluate(id=>{
          const r=__js.scene.renderer;
          return {id,gl:r.getContext().getError(),calls:r.info.render.calls,faces:r.info.render.triangles};
        },id);
        console.log(status);
        if(status.gl||!status.calls||!status.faces)process.exitCode=1;
        continue;
      }
      await p.waitForFunction(()=>!!window.leafMix);
      for(const where of ['start','walk']){
        if(where==='walk'){
          await p.keyboard.down('w');
          await p.waitForTimeout(4100);
          await p.keyboard.up('w');
        }
        await p.waitForTimeout(1000);
        const {before,after,...stats}=await p.evaluate(compare,id);
        console.log(id,where,JSON.stringify(stats));
        for(const [k,v] of Object.entries({before,after}))await fs.writeFile(path.join(out,id+'-'+where+'-'+k+'.jpg'),Buffer.from(v,'base64'));
        if(!stats.changed||stats.gl||stats.calls[0]!==stats.calls[1]||stats.faces[0]!==stats.faces[1])process.exitCode=1;
      }
    }
  } finally {await browser?.close();await app.stop();await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});

function compare(id){
  const r=__js.scene.renderer, render=r.render, gl=r.getContext();
  return new Promise((resolve,reject)=>{
    r.render=function(s,c){
      const root=s.getObjectByName(id);
      if(!root||!c.isPerspectiveCamera||r.getRenderTarget())return render.call(this,s,c);
      r.render=render;
      const strength=window.leafMix;
      const {x,z}=__js.scene.debug.me();
      const draw=k=>{
        strength.value=k;render.call(r,s,c);
        const data=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
        gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,data);
        return {data,jpg:r.domElement.toDataURL('image/jpeg',.95).split(',')[1],calls:r.info.render.calls,tris:r.info.render.triangles};
      };
      try{
        const a=draw(0), b=draw(1);
        let brighter=0,darker=0;
        for(let i=0;i<a.data.length;i+=4){
          const diff=b.data[i+1]-a.data[i+1]; if(diff>8)brighter++;if(diff< -8)darker++;
        }
        resolve({x,z,before:a.jpg,after:b.jpg,gl:gl.getError(),changed:brighter+darker,brighter,darker,calls:[a.calls,b.calls],faces:[a.tris,b.tris]});
      }catch(e){reject(e)}finally{strength.value=1}
    };
  });
}
