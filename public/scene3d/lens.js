// Apply the existing crowd budget to facial geometry. Projected face diameter
// drives the 29/23 px thresholds. Both levels keep the exact same joints.
import { createMonkLOD } from './monk-lod.js';
import { Vector3 } from '../vendor/three.module.min.js';
export function faceDetail(nearLimit) {
  const picker=createMonkLOD({ nearLimit }), center=new Vector3();
  const actors=[];
  function watch(mesh,far,d,offset=0){
    actors.push({id:mesh.uuid,mesh,near:mesh.geometry,far,d,offset,px:0});
  }
  function update(camera,height,time){
    const focal=height*.5*camera.projectionMatrix.elements[5];
    for (const a of actors) {
      const m=a.mesh;
      a.visible=m.visible && m.parent?.visible!==false;
      if (!a.visible)continue;
      m.updateWorldMatrix(true,false);
      const depth=-center.set(0,a.offset,0).applyMatrix4(m.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z;
      a.px=depth>0 ? a.d*focal/depth : 0;
      m.geometry=a.far;
    }
    for(const {actor,coverage} of picker.update(actors,time).near)
      if(coverage>=.5)actor.mesh.geometry=actor.near;
  }
  return {watch,update,clear(){actors.length=0;picker.reset();}};
}
