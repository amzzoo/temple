import * as THREE from '../vendor/three.module.min.js';
import {part,merge} from './build.js';
import {worldUV} from './materials.js';
import {beveledBox} from './bevel.js';
import {bounds,seeded} from './effects-config.js';
import {lift} from './relief.js';
export function createPaving(scene,world,material,options,heightAt=()=>0){
 const b=bounds(world.walk),north=world.regions?.hall?.door.z??b.z0;let mesh=null;
 function configure(o){if(mesh){scene.remove(mesh);mesh.geometry.dispose();mesh=null;}if(!o.on)return;const ps=[],r=seeded(731),size=o.size;
  for(let z=north+.5;z<b.z1-1;z+=size)for(const x of [-.8,.8])ps.push(part(beveledBox(1.55,.018,size-.045,.012),new THREE.Color(0xa59a86).multiplyScalar(.9+r()*.15),{x,y:.011,z}));
  mesh=new THREE.Mesh(worldUV(lift(merge(ps),heightAt)),material);mesh.receiveShadow=true;ps.forEach(g=>g.dispose());scene.add(mesh);
 }configure(options);return {configure,dispose(){if(mesh){scene.remove(mesh);mesh.geometry.dispose();}}};
}
