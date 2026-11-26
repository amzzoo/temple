import {PointLight, Vector3} from '../vendor/three.module.min.js';

export function createTempleLights(scene, world, limit) {
  const lanterns = Object.entries(world.blocks)
    .filter(([key]) => key.startsWith('lantern'))
    .map(([,poly]) => ({
      x: poly.reduce((sum, p) => sum + p[0], 0) / poly.length,
      z: poly.reduce((sum, p) => sum + p[1], 0) / poly.length,
      y: 1.22,
    }));
  const stand = world.objects.lampstand;
  const pool = Array.from({length:limit}, () => new PointLight(0xffb874,0,7,2));
  let shown = false;
  function update(viewer, glow, litCount, {on, strength}) {
    const active=on && strength>0 && (glow>0.02 || (stand && litCount>0));
    if(Boolean(active)!==shown){
      for(const light of pool){
        if(active)scene.add(light);
        else scene.remove(light);
      }
      shown=Boolean(active);
    }
    if(!shown)return;
    const lamps=glow>0.02 ? lanterns.map(p=>({...p,intensity:4.5*glow})) : [];
    if(stand && litCount>0)lamps.push({...stand,y:1.05,intensity:Math.min(4,1+litCount*.35)*(0.3+0.7*glow)});
    const dist=p=>(p.x-viewer.x)**2+(p.z-viewer.z)**2;
    lamps.sort((a,b)=>dist(a)-dist(b));
    for(const [i,light] of pool.entries()){
      const p=lamps[i];
      light.intensity=p && dist(p)<=8**2 ? p.intensity*strength : 0;
      if(p)light.position.set(p.x,p.y,p.z);
    }
  }
  return {update};
}

export function createSunShadows(scene, sun) {
  scene.add(sun.target);
  const camera=sun.shadow.camera;
  Object.assign(camera,{left:-16,right:16,top:16,bottom:-16,near:1,far:60});
  camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(512,512);
  sun.shadow.normalBias=0.035;
  sun.shadow.bias=-0.0002;
  const direction=new Vector3();
  return {
    setDirection(x,y,z){direction.set(x,y,z);},
    update(viewer,on,daylight){
      sun.castShadow=on && daylight;
      if(sun.castShadow)sun.target.position.set(Math.round(viewer.x),0,Math.round(viewer.z));
      else sun.target.position.set(0,0,0);
      sun.position.copy(sun.target.position).addScaledVector(direction,30);
    },
  };
}
