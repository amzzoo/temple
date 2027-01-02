// CHROME=/path/to/chrome node scripts/shots/tushita-orb.cjs . /tmp/orb [standard|phone]
// Read only the two original modules from git. No remote requests or main-branch edits.
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright-core');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');

(async()=>{
  const [repo,out,mode]=process.argv.slice(2);
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'temple-orb-'));
  await fs.mkdir(out,{recursive:true});
  const {start}=await import(pathToFileURL(path.resolve(repo,'server/main.js')));
  const app=start({PORT:'39682',HOST:'127.0.0.1',ADMIN_PORT:'off',QUIET:'1',DATA_DIR:dir});
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROME,headless:true});
    const phone=mode==='phone';
    const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:960,height:540},hasTouch:phone});
    if(mode==='standard'||phone)await p.addInitScript(cores=>{
      Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>cores});
    },phone?4:8);
    const base='http://127.0.0.1:39682';
    const previous=new Map(['forms','light'].map(k=>{
      const name='tushita-'+k+'.js';
      const body=execFileSync('git',['show','f7cd8dd3f1df09904e192000aaac74b0a318578c:public/scene3d/'+name],
        {cwd:process.env.BASE_REPO||repo,encoding:'utf8'});
      return ['/scene3d/prior-'+name,body];
    }));
    await p.route('**/*',r=>{
      const url=new URL(r.request().url());
      if(url.origin!==base)return r.abort();
      if(previous.has(url.pathname))return r.fulfill({contentType:'text/javascript',body:previous.get(url.pathname)});
      return r.continue();
    });
    p.on('console',m=>{if(/GL_INVALID|WebGL: INVALID/.test(m.text())){console.warn(m.text().slice(0,155));process.exitCode=1}});
    p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
    p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,500));process.exitCode=1}});
    {
      const id='tushita';
      await p.goto(base+'/?enter&debug&lang=zh&hour=12&go='+id,{waitUntil:'domcontentloaded'});
      await p.waitForFunction(id=>window.__js?.S.status==='live'&&__js.S.map===id,id);
      await p.evaluate(async()=>{await __js.scene.ready; await Promise.race([__js.scene.complete,new Promise((_,fail)=>setTimeout(()=>fail(Error('incomplete scene')),80000))])});
      const me=await p.evaluate(async()=>{
        const [F,L,{createFinish}]=await Promise.all([import('/scene3d/prior-tushita-forms.js'),
          import('/scene3d/prior-tushita-light.js'),import('/scene3d/finish.js')]);
        window.prior={F,L,createFinish};
        return __js.S.me;
      });
      // Hover by the basin and above the bank using the normal player controls.
      const {solidAt}=await import(pathToFileURL(path.resolve(repo,'shared/room.js')));
      const {buildTushita}=await import(pathToFileURL(path.resolve(repo,'shared/tushita.js')));
      const world=buildTushita();
      for(const [label,x,z,h,yaw,pitch,dist] of [
        ['south',25,-135,12.08,0,.02,8],
        ['east',43,-144,12.08,Math.PI/2,.02,8],
        ['bank',25,-121,6,0,-.16,8]
      ]){
        if(solidAt(x,z,h,world,.8))throw Error('Blocked hover point: '+label);
        const loc={x,z,dx:x,dz:z,h,dh:h,fly:h>0,land:false,mt:Date.now()};
        Object.assign(app.room.people.get(me),loc);
        await p.evaluate(({loc,yaw,pitch,dist})=>{
          Object.assign(__js.S.people.get(__js.S.me),loc);
          Object.assign(__js.scene.debug.cam,{yaw,pitch,dist});
        },{loc,yaw,pitch,dist});
        await p.waitForTimeout(1700);
        const {before,after,...stats}=await p.evaluate(compare,id);
        console.log(label,stats);
        for(const [k,v] of Object.entries({before,after}))await fs.writeFile(path.join(out,label+'-'+k+'.jpg'),Buffer.from(v,'base64'));
        if(stats.gl||stats.changed<100||stats.calls[0]!==stats.calls[1]||
          stats.faces[1]-stats.faces[0] !== (stats.low?288:1280))process.exitCode=1;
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
      const ends=root.getObjectByName('tower-ends'), m=ends.material, current=ends.geometry;
      const low=m.fragmentShader.includes('#define FIN_LOW');
      if(!prior.geometry){
        const fin=prior.createFinish({lowPower:low,bevel:.09});
        prior.geometry=fin.polish(prior.F.towerEnds(fin,low),{pack:['shine',0,4],ground:null,refine:0,shade:.5,voxels:2.5e5});
        prior.material=prior.L.materials(m.uniforms,low).mani;
      }
      const draw=enabled=>{
        ends.material=enabled?m:prior.material;
        ends.geometry=enabled?current:prior.geometry;
        render.call(r,s,c);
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
        resolve({low,before:a.jpg,after:b.jpg,gl:gl.getError(),changed:brighter+darker,brighter,darker,calls:[a.calls,b.calls],faces:[a.tris,b.tris]});
      }catch(e){reject(e)}finally{ends.geometry=current;ends.material=m}
    };
  });
}
