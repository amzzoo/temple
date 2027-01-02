// Read the actual uniform from each revision's controller, then replay both in one Chrome frame.
const {pathToFileURL}=require('node:url');
const path=require('node:path');
module.exports=async function sample(repo,fade) {
  const file=name=>pathToFileURL(path.resolve(repo,name));
  const {createHeroes}=await import(file('public/scene3d/hero.js'));
  const {Scene}=await import(file('public/vendor/three.module.min.js'));
  const h=createHeroes({root:new Scene()}), near={x:5,y:0,z:0};
  const settle=()=>new Promise(resolve=>setImmediate(resolve));
  try {
    h.add({key:'probe',spots:[{x:0,y:0,z:0,boxes:[[0,0,0,1,1,1]]}],near:10,far:14,fade,
      tiers:{hero:{slots:1,faces:1}},load:async()=>({meshes:[],place(){},dispose(){}})});
    await settle();h.update(1000,near);await settle();h.update(1200,near);
    if (!h.state()[0].on) throw Error('Transition unavailable');
    for(let ms=100;ms<=fade;ms+=100)h.update(1200+ms,near);
    return h.uniforms.uHeroAt.value[0].w;
  } finally { h.dispose(); }
};
