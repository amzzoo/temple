// Local Chrome. Node arguments: checkout, output directory, baseline checkout, optional low.
const {chromium}=require('playwright-core');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');

async function compare(low) {
  const old=await import('/scene3d/thaiforest-trees.js?old');
  const next=await import('/scene3d/thaiforest-trees.js');
  const T=await import('/vendor/three.module.min.js');
  const r=__js.scene.renderer, draw=r.render, gl=r.getContext();
  let main;
  try {
    r.render=function(s,c){
      if(!r.getRenderTarget() && c.isPerspectiveCamera && s.getObjectByName('crown0-1'))main=[s,c];
      return draw.call(this,s,c);
    };
    await new Promise(done=>setTimeout(done,500));
  } finally {r.render=draw}
  if(!main)throw Error('missing forest');
  const kinds=[0,1,2].map(i=>{
    const mesh=main[0].getObjectByName('crown'+i+'-1'), b=mesh.geometry, a=old.crown(i,false,low);
    if(a.index.count!==b.index.count)throw Error('different budget or quality');
    a.setAttribute('swap',b.getAttribute('swap'));
    return {mesh,a,b,near:next.crown(i,true,low)};
  });
  function capture(key){
    for(const x of kinds)x.mesh.geometry=x[key];
    draw.call(r,...main);
    return {image:r.domElement.toDataURL('image/jpeg',.95).split(',')[1],calls:r.info.render.calls,tris:r.info.render.triangles};
  }
  const a=capture('a'),b=capture('b');
  if(a.calls!==b.calls||a.tris!==b.tris)throw Error('draw budget mismatch');

  // A separate diagnostic pass on the actual leaf atlas. Measure projected coverage
  // without shadows, neighbouring trees or wind. Never move the visitor camera.
  const N=256, rt=new T.WebGLRenderTarget(N,N);
  const scene=new T.Scene(), eye=new T.PerspectiveCamera(55,1,.1,90);
  const mat=new T.ShaderMaterial({uniforms:{atlas:{value:kinds[0].mesh.material.uniforms.leafMap.value}},
    side:T.DoubleSide,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D atlas; varying vec2 u; void main(){if(texture2D(atlas,u,-.8).a<.45)discard;gl_FragColor=vec4(1.);}'});
  const mesh=new T.Mesh(kinds[0].near,mat);scene.add(mesh);
  scene.background=new T.Color(0);
  const stats=[];
  const mask=g=>{
    mesh.geometry=g;r.setRenderTarget(rt);r.render(scene,eye);
    const px=new Uint8Array(N*N*4);r.readRenderTargetPixels(rt,0,0,N,N,px);return px;
  };
  try{
    for(const [id,x] of kinds.entries()){
      const score=[0,0],size=[0,0,0];
      for(let i=0;i<8;i++){
        const angle=i*Math.PI/4,d=low?15:21.5;
        eye.position.set(Math.sin(angle)*d,1.6,Math.cos(angle)*d);eye.lookAt(0,[19,21,10.5][id],0);
        const ref=mask(x.near);
        for(const [j,g] of [x.a,x.b].entries()){
          const far=mask(g);
          let both=0,any=0;
          for(let k=0;k<far.length;k+=4){
            const f=far[k]>0,n=ref[k]>0;
            both+=f&&n;any+=f||n;size[j+1]+=f;if(!j)size[0]+=n;
          }
          if(!both||any>=N*N)throw Error('invalid mask');
          score[j]+=both/any/8;
        }
      }
      stats.push({id,overlap:score.map(x=>+x.toFixed(3)),area:size.map(x=>Math.round(x/8))});
    }
    if(gl.getError()!==gl.NO_ERROR)throw Error('GL error');
  } finally {
    r.setRenderTarget(null);rt.dispose();mat.dispose();
    for(const x of kinds){x.a.dispose();x.near.dispose()}
  }
  return {a:a.image,b:b.image,stats:{tris:b.tris,calls:b.calls,kinds:stats}};
}
(async()=>{
  const [repo,out,baseline,mode]=process.argv.slice(2);
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'temple-leaf-'));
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
    await p.route(base+'/scene3d/thaiforest-trees.js?old',r=>r.fulfill({path:path.join(baseline,'public/scene3d/thaiforest-trees.js'),contentType:'text/javascript'}));
    p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
    p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,500));process.exitCode=1}});
    for(const id of ['thaiforest']){
      await p.goto(base+'/?enter&debug&lang=zh&hour=12&go='+id,{waitUntil:'domcontentloaded'});
      await p.waitForFunction(id=>window.__js?.S.status==='live'&&__js.S.map===id,id);
      await p.evaluate(async()=>{await __js.scene.ready; await Promise.race([__js.scene.complete,new Promise((_,fail)=>setTimeout(()=>fail(Error('incomplete scene')),45000))])});
      await p.waitForTimeout(1600);
      const {a,b,stats}=await p.evaluate(compare,phone);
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
      console.log('walk',moved.toFixed(2));
      await p.screenshot({path:path.join(out,'walk.jpg'),quality:92});
    }
  } finally {await browser?.close();await app.stop();await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
