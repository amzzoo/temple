// CHROME=/path/to/chrome node scripts/shots/court-light.cjs . /tmp/court [local|broad]
const {chromium}=require('playwright-core');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');

(async()=>{
  const [repo,out,mode]=process.argv.slice(2);
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'temple-roof-'));
  await fs.mkdir(out,{recursive:true});
  const {start}=await import(pathToFileURL(path.resolve(repo,'server/main.js')));
  const app=start({PORT:'39681',HOST:'127.0.0.1',ADMIN_PORT:'off',QUIET:'1',DATA_DIR:dir});
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROME,headless:true});
    const local=mode!=='broad';
    const p=await browser.newPage({viewport:{width:960,height:540}});
    const base='http://127.0.0.1:39681';
    await p.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
    p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
    p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,500));process.exitCode=1}});
    for(const id of ['foguang','toshodaiji']){
      await p.goto(base+'/?enter&debug&lang=zh&hour=12&go='+id,{waitUntil:'domcontentloaded'});
      await p.waitForFunction(id=>window.__js?.S.status==='live'&&__js.S.map===id,id);
      await p.evaluate(async()=>{await __js.scene.ready; await Promise.race([__js.scene.complete,new Promise((_,fail)=>setTimeout(()=>fail(Error('incomplete scene')),80000))])});
      const me=await p.evaluate(()=>__js.S.me),[x,z]=id==='foguang'?[36,2]:[1.25,13];
      const loc={x,z,dx:x,dz:z,mt:Date.now()};
      Object.assign(app.room.people.get(me),loc);
      await p.evaluate(loc=>Object.assign(__js.S.people.get(__js.S.me),loc)&&true,loc);
      await p.waitForTimeout(2300);
      const {before,after,...stats}=await p.evaluate(compare,{id,local});
      console.log(id,stats);
      for(const [k,v] of Object.entries({before,after}))await fs.writeFile(path.join(out,id+'-'+k+'.jpg'),Buffer.from(v,'base64'));
      if(stats.gl||stats.changed===0)process.exitCode=1;
    }
  } finally {await browser?.close();await app.stop();await fs.rm(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});

// Diagnostic only. One static probe for the hall front. Do not change the player camera.
async function compare({id,local}){
  const T=await import('/vendor/three.module.min.js'), r=__js.scene.renderer, render=r.render, gl=r.getContext();
  return new Promise((resolve,reject)=>{
    r.render=function(s,c){
      const root=s.getObjectByName(id);
      if(!root||!c.isPerspectiveCamera||r.getRenderTarget())return render.call(this,s,c);
      r.render=render;
      const affected=new Set(), hidden=[], saved=new Map();
      root.traverse(o=>{const m=o.material;if(m?.isMeshStandardMaterial&&!m.alphaTest&&m.roughness>=.4)affected.add(m)});
      const draw=()=>{
        render.call(r,s,c);
        const data=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
        gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,data);
        return {data,jpg:r.domElement.toDataURL('image/jpeg',.95).split(',')[1],calls:r.info.render.calls};
      };
      let map,gen,rt;
      try{
        const a=draw(),start=performance.now();
        for(const o of s.children)if(o!==root&&o.visible){hidden.push(o);o.visible=false}
        rt=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType});
        const cam=new T.CubeCamera(.15,500,rt);
        cam.position.copy(c.position);cam.update(r,s);
        gen=new T.PMREMGenerator(r);map=gen.fromCubemap(rt.texture);
        for(const o of hidden)o.visible=true;
        const built=performance.now()-start;
        const wood=root.getObjectByName(id==='foguang'?'hall-timber':'kondo-wood').material;
        if(local) for(const m of affected)if(m!==wood&&m.roughness>.5)affected.delete(m);
        for(const m of affected){
          const old=m.onBeforeCompile, key=m.customProgramCacheKey;
          saved.set(m,{onBeforeCompile:old,customProgramCacheKey:key,roughness:m.roughness,envMap:m.envMap,envMapIntensity:m.envMapIntensity});
          m.envMap=map.texture;m.envMapIntensity=local ? .68 : .85;
          if(m===wood)m.roughness=.62;
          m.onBeforeCompile=function(shader,renderer){
            old.call(this,shader,renderer);
            if(local){
              // Keep diffuse fill. The measured courtyard supplies only the specular lobe.
              const maps=T.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );','');
              shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_maps>',maps)
                .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular*=pow(clamp(under(vW),0.,1.),3.);');
              if(m===wood)shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(.60+(cloudAt(vW,1.1)-.5)*.46,.40,.82);');
              return;
            }
            // Replace part of the diffuse sky fill, keeping the directional sun.
            shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_maps>','irradiance *= .38;\n#include <lights_fragment_maps>');
          };
          m.customProgramCacheKey=()=>key.call(m)+'-probe';m.needsUpdate=true;
        }
        const b=draw(); let changed=0,x=0,y=0;
        for(let i=0;i<a.data.length;i+=4){const v=a.data[i+1],w=b.data[i+1];if(Math.abs(v-w)>12)changed++;x+=v;y+=w}
        resolve({before:a.jpg,after:b.jpg,gl:gl.getError(),changed,calls:[a.calls,b.calls],mean:[x,y].map(n=>Math.round(n*4/a.data.length)),count:affected.size,setup:Math.round(built)});
      }catch(e){reject(e)}finally{
        for(const o of hidden)o.visible=true;
        for(const [m,props] of saved){Object.assign(m,props);m.needsUpdate=true}
        map?.dispose();gen?.dispose();rt?.dispose();
        render.call(r,s,c);
      }
    };
  });
}
