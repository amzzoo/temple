// CHROME=/path/to/chrome node scripts/shots/canopy-area.cjs . /tmp/canopy
const {chromium}=require('playwright-core');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');

(async()=>{
  const [repo,out,mode]=process.argv.slice(2);
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'temple-canopy-'));
  await fs.mkdir(out,{recursive:true});
  const {start}=await import(pathToFileURL(path.resolve(repo,'server/main.js')));
  const app=start({PORT:'39693',HOST:'127.0.0.1',ADMIN_PORT:'off',QUIET:'1',DATA_DIR:dir});
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROME,headless:true});
    const phone=mode==='phone';
    const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:960,height:540},hasTouch:phone});
    const base='http://127.0.0.1:39693';
    await p.route('**/*',async r=>{
      const u=new URL(r.request().url());
      if(u.origin!==base)return r.abort();
      return r.continue();
    });
    p.on('console',m=>{if(/GL_INVALID|WebGL: INVALID/.test(m.text())){console.warn(m.text().slice(0,155));process.exitCode=1}});
    p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
    p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,500));process.exitCode=1}});
    for(const id of ['ajanta','toshodaiji']){
      await p.goto(base+'/?enter&debug&lang=zh&hour=12&go='+id,{waitUntil:'domcontentloaded'});
      await p.waitForFunction(id=>window.__js?.S.status==='live'&&__js.S.map===id,id);
      await p.evaluate(async()=>{await __js.scene.ready; await Promise.race([__js.scene.complete,new Promise((_,fail)=>setTimeout(()=>fail(Error('incomplete scene')),80000))])});
      const places=id==='ajanta'?{start:null,walk:null}:{start:null,walk:null,court:[0,40],east:[66,-4],kaidan:[-50,12],north:[-30,-51]};
      for(const [where,pos] of Object.entries(places)){
        if(pos){
          const me=await p.evaluate(()=>__js.S.me);
          const [x,z]=pos;
          const loc={x,z,dx:x,dz:z,mt:Date.now()};
          Object.assign(app.room.people.get(me),loc);
          await p.evaluate(loc=>{Object.assign(__js.S.people.get(__js.S.me),loc)},loc);
          await p.waitForTimeout(1200);
        }
        if(where==='walk'){
          await p.keyboard.down('w');
          await p.waitForTimeout(4100);
          await p.keyboard.up('w');
        }
        await p.waitForTimeout(1000);
        const {original,black,...stats}=await p.evaluate(compare,id);
        console.log(id,where,JSON.stringify(stats));
        for(const [k,v] of Object.entries({original,black}))await fs.writeFile(path.join(out,id+'-'+where+'-'+k+'.jpg'),Buffer.from(v,'base64'));
        if(!stats.targets||stats.gl||stats.calls[0]!==stats.calls[1]||stats.faces[0]!==stats.faces[1])process.exitCode=1;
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
      const targets=[];
      root.traverse(o=>{if(/^(tree-leaf[01]|broad-leaf)$/.test(o.name))targets.push(o)});
      // Only darken broadleaf cards, preserving alpha cutouts, shadows and other users of the material.
      const materials=targets.map(o=>o.material);
      const dark=materials.map(m=>{const d=m.clone(); d.color.setRGB(0,0,0);d.onBeforeCompile=m.onBeforeCompile; d.customProgramCacheKey=m.customProgramCacheKey;return d});

      const restore=()=>targets.forEach((o,i)=>{o.material=materials[i];dark[i].dispose()});
      const {x,z}=__js.scene.debug.me();
      const draw=k=>{
        if(k)targets.forEach((o,i)=>o.material=dark[i]);
        render.call(r,s,c);
        const data=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
        gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,data);
        return {data,jpg:r.domElement.toDataURL('image/jpeg',.95).split(',')[1],calls:r.info.render.calls,tris:r.info.render.triangles};
      };
      try{
        const a=draw(0), b=draw(1);
        let strong=0,visible=0;
        for(let i=0;i<a.data.length;i+=4){
          const diff=Math.max(a.data[i]-b.data[i],a.data[i+1]-b.data[i+1],a.data[i+2]-b.data[i+2]);
          if(diff>2)visible++;
          if(diff>40)strong++;
        }
        resolve({x,z,original:a.jpg,black:b.jpg,targets:targets.length,gl:gl.getError(),visible,strong,total:a.data.length/4,calls:[a.calls,b.calls],faces:[a.tris,b.tris]});
      }catch(e){reject(e)}finally{restore()}
    };
  });
}
