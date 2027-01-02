// CHROME=/path/to/chrome node scripts/shots/palm-pair.cjs . /tmp/palm BASELINE [phone]
// Test only. Swap leaf geometry while keeping the scene and camera still.
const {chromium}=require('playwright-core');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');

async function compare() {
  const r=__js.scene.renderer, render=r.render, gl=r.getContext();
  let main;
  try {
    r.render=function(s,c) {
      if(!r.getRenderTarget() && c.isPerspectiveCamera && (s.getObjectByName('palm-leaf0'))) main=[s,c];
      return render.call(this,s,c);
    };
    await new Promise(done=>setTimeout(done,520));
  } finally { r.render=render }
  if(!main)throw Error('No outdoor scene');
  const [s,c]=main;
  const [scene]=main;
  const old=await import('/scene3d/borobudur-land.js?old');
  const pairs=[0,1].map(i=>{
    const mesh=scene.getObjectByName('palm-leaf'+i);
    const {leaf,bark}=old.palm(mesh.geometry.index.count===120,i);
    bark.dispose();
    if(leaf.index.count!==mesh.geometry.index.count)throw Error('unexpected budget');
    return {mesh,leaf,current:mesh.geometry};
  });
  const draw=()=>r.render(s,c);
  const px=new Uint8Array(4);
  const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
  const sample=()=>{
    draw();sync();
    const image=r.domElement.toDataURL('image/jpeg',.95).split(',')[1];
    const {calls,triangles}=r.info.render;
    const ms=[];
    for(let i=0;i<5;i++){
      const start=performance.now();
      for(let j=0;j<4;j++)draw();
      sync();ms.push((performance.now()-start)/4);
    }
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error');
    return {image,calls,triangles,ms:+ms.sort((a,b)=>a-b)[2].toFixed(2)};
  };
  let a;
  try{
    for(const item of pairs)item.mesh.geometry=item.leaf;
    a=sample();
  } finally {
    for(const item of pairs){item.mesh.geometry=item.current;item.leaf.dispose()}
  }
  const b=sample();
  if(a.calls!==b.calls || a.triangles!==b.triangles)throw Error('Geometry changed');
  return {a:a.image,b:b.image,stats:{calls:a.calls,triangles:a.triangles,ms:[a.ms,b.ms]}};
}

(async()=>{
  const [repo,out,baseline,mode]=process.argv.slice(2);
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'temple-palm-'));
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
    await p.route(base+'/scene3d/borobudur-land.js?old',r=>r.fulfill({path:path.join(baseline,'public/scene3d/borobudur-land.js'),contentType:'text/javascript'}));
    p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
    p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,500));process.exitCode=1}});
    for(const id of ['borobudur']){
      await p.goto(base+'/?enter&debug&lang=zh&hour=12&go='+id,{waitUntil:'domcontentloaded'});
      await p.waitForFunction(id=>window.__js?.S.status==='live'&&__js.S.map===id,id);
      await p.evaluate(async()=>{await __js.scene.ready; await Promise.race([__js.scene.complete,new Promise((_,fail)=>setTimeout(()=>fail(Error('incomplete scene')),45000))])});
      await p.waitForTimeout(1600);
      const {a,b,stats}=await p.evaluate(compare);
      for(const [label,data] of Object.entries({a,b}))await fs.writeFile(path.join(out,id+'-'+label+'.jpg'),Buffer.from(data,'base64'));
      console.log(id,JSON.stringify(stats));
      const position=()=>p.evaluate(()=>{const {people,me}=__js.S, {x,z}=people.get(me);return [x,z]});
      const start=await position();
      await p.keyboard.down('w');
      await p.waitForTimeout(1800);
      await p.keyboard.up('w');
      await p.waitForTimeout(800);
      const end=await position();
      const moved=Math.hypot(end[0]-start[0],end[1]-start[1]);
      if(moved<.5)throw Error(id+' did not walk');
      const walk=await p.evaluate(compare);
      await fs.writeFile(path.join(out,id+'-walk.jpg'),Buffer.from(walk.b,'base64'));
      console.log(id,'walk',moved.toFixed(2),JSON.stringify(walk.stats));
    }
  } finally {await browser?.close();await app.stop();await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
