// Compare the same draw with the original pigment and the jewelDepth treatment. Test page only.
const fs=require('node:fs/promises');
const path=require("node:path");

module.exports=async function pair(page,out,id){
  // Only the marked call changes. Keep the loaded geometry, animation, player and camera.
  const after=await page.evaluate(()=>import('/scene3d/jewel-depth.js').then(m=>m.JEWEL_DEPTH));
  const before='vec3 jewelDepth(vec3 c,float f,float n){return c;}\n';
  const result=await page.evaluate(async ([before,after])=>{
    const r=__js.scene.renderer,draw=r.render,gl=r.getContext();
    let best,largest=0;
    try{
      r.render=function(s,c){
        if(c.isPerspectiveCamera&&s.children.length>largest&&!r.getRenderTarget()){best=[s,c];largest=s.children.length}
        return draw.call(this,s,c);
      };
      await new Promise(done=>setTimeout(done,400));
    }finally{r.render=draw}
    if(!best)throw Error('no main draw');
    const [scene,camera]=best,mats=new Set();
    scene.traverse(o=>{for(const m of [o.material].flat())if(m?.fragmentShader?.includes(after))mats.add(m)});
    if(!mats.size)throw Error('no shader matched');
    const frame=()=>{
      r.render(scene,camera);
      const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return {pixels,jpg:r.domElement.toDataURL('image/jpeg',.95).split(',')[1],calls:r.info.render.calls};
    };
    const swap=(a,b)=>{for(const m of mats){m.fragmentShader=m.fragmentShader.replace(a,b);m.needsUpdate=true}};
    let a,b;
    try{swap(after,before);a=frame()}finally{swap(before,after)}
    b=frame();
    let changed=0,dark=0,light=0;
    for(let i=0;i<a.pixels.length;i+=4){
      const d=b.pixels[i+1]-a.pixels[i+1];
      if(Math.abs(d)>=8){changed++;if(d<0)dark++;else light++}
    }
    if(gl.getError()||a.calls!==b.calls)throw Error('different draw or GL error');
    return {a:a.jpg,b:b.jpg,changed,dark,light,calls:a.calls};
  },[before,after]);
  const {a,b,...stats}=result;
  for(const [label,data] of Object.entries({a,b}))await fs.writeFile(path.join(out,id+'-'+label+'.jpg'),Buffer.from(data,'base64'));
  console.log(id,JSON.stringify(stats));
};
