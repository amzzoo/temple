// node experiments/783-h10/check.mjs
import * as T from '../../public/vendor/three.module.min.js';
import {buildHero,build,buildFar} from './model.js';
import assert from 'node:assert/strict';
for(const [make,limit] of [[buildHero,80000],[build,10000],[buildFar,910]]){
 const g=make(T);g.updateMatrixWorld(true);
 let triangles=910;
 for(const m of g.children){
   const a=m.geometry.attributes.position;
   triangles+=a.count/3;
   for(let i=0;i<a.count;i++){
     const x=Math.abs(a.getX(i)),y=a.getY(i),z=Math.abs(a.getZ(i)-205);
     assert(x<=15.05 && z<=13.25 && y>=0 && y<=58.085);
     if(y<12.6)assert(x>=4.5);
     if(y>=12.6&&y<18)assert(Math.hypot(x,y-13.425)>=4.575);
   }
 }
 assert(triangles<=limit);
 for(let i=-4;i<=4;i++)for(const y of [.12,1.65,3.3,12.5,13.4+Math.sqrt(4.575**2-(1.123*i)**2)-.21]){
   const ray=new T.Raycaster(new T.Vector3(i*1.123,y,221),new T.Vector3(0,0,-1),0,32);
   assert.equal(ray.intersectObject(g,true).length,0);
 }
 console.log(make.name,triangles,'triangles including base, 45 clear rays');
 g.userData.dispose()
}
