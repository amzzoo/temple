import {test} from 'node:test';
import assert from 'node:assert/strict';
import './_browser-paths.js';
import * as THREE from '../public/vendor/three.module.min.js';
import {WORLD} from '../shared/rules.js';
import {defaults,normalizeEffects,inPolygon} from '../public/scene3d/effects-config.js';
import {beveledBox} from '../public/scene3d/bevel.js';
import {wallChunks,selectChunks,createWalls} from '../public/scene3d/walls.js';
import {scatterPoints} from '../public/scene3d/scatter.js';
import {createPaving} from '../public/scene3d/paving.js';
import {createSurfaces} from '../public/scene3d/materials.js';

test('画面设置读取异常值时回退，手机默认关闭重效果，选择不修改共享规则',()=>{
 const before=JSON.stringify(WORLD),d=defaults(true);
 assert.equal(d.grass.on,false);assert.equal(d.normals.on,false);assert.equal(defaults(false).grass.on,true);
 const n=normalizeEffects({bevel:{on:false,amount:500},bricks:{distance:NaN},contact:{strength:-10}});
 assert.equal(n.bevel.on,false);assert.equal(n.bevel.amount,.12);assert.equal(n.bricks.distance,16);assert.equal(n.contact.strength,0);
 assert.deepEqual(n.anisotropy,{on:true,samples:4});
 assert.equal(JSON.stringify(WORLD),before);
});
test('材质过滤默认 4×，受设备限制，关闭回到 1× 并保留贴图',()=>{
 const surfaces=createSurfaces(8);
 const brick=surfaces.material('brick'),ground=surfaces.material('ground');
 surfaces.configure(defaults());
 const textures=[brick.map,ground.map,brick.normalMap,ground.normalMap];
 assert.equal(textures.length,new Set(textures).size);
 for(const texture of textures){
  assert.equal(texture.anisotropy,4);
  assert.equal(texture.minFilter,THREE.LinearMipmapLinearFilter);
  assert.equal(texture.magFilter,THREE.LinearFilter);
 }
 const version=brick.map.version;
 surfaces.configure(defaults());
 assert.equal(brick.map.version,version);
 surfaces.configure(normalizeEffects({anisotropy:{samples:16}}));
 for(const texture of textures)assert.equal(texture.anisotropy,8);
 assert.ok(brick.map.version>version);
 assert.equal(brick.map,textures[0]);
 surfaces.configure(normalizeEffects({anisotropy:{on:false,samples:16}}));
 for(const texture of textures)assert.equal(texture.anisotropy,1);
 surfaces.dispose();
});
test('倒角保持米制外尺寸，不把装饰扩大到碰撞占地之外',()=>{
 for(const amount of [0,.04,.5]){const g=beveledBox(2,1,.4,amount);g.computeBoundingBox();const b=g.boundingBox;
  for(const [value,expected]of [[b.max.x,1],[b.min.x,-1],[b.max.y,.5],[b.max.z,.2],[b.min.z,-.2]])assert.ok(Math.abs(value-expected)<1e-6);
  g.dispose();}
});
test('砖墙按当前地图和距离选择，切换关闭释放实例且不提前释放共享几何',()=>{
 const original=JSON.stringify(WORLD),parts=wallChunks(WORLD);assert.ok(parts.length>0);
 assert.equal(selectChunks(parts,{x:1000,z:1000},16).length,0);
 const scene=new THREE.Scene(),mat=new THREE.MeshLambertMaterial(),walls=createWalls(scene,WORLD,mat);
 for(let n=0;n<32;n++)walls.update({x:-22,z:-22},{on:true,distance:16});
 assert.ok(walls.debug().active>0&&walls.debug().active<=24);assert.ok(scene.children.every(m=>m.isInstancedMesh));
 const tint=new THREE.Color();scene.children[0].getColorAt(0,tint);assert.ok(tint.r>tint.g&&tint.r<.5,'近景沿用红砖颜色');
 walls.update({x:-22,z:-22},{on:true,distance:16},0);const uniform=new THREE.Color();scene.children[0].getColorAt(1,uniform);scene.children[0].getColorAt(0,tint);assert.ok(tint.equals(uniform),'关闭色差后砖色一致');
 const geo=scene.children[0].geometry;let disposed=0;geo.addEventListener('dispose',()=>disposed++);
 walls.update({x:1000,z:1000},{on:false,distance:16});assert.equal(scene.children.length,0);assert.equal(disposed,0);
 walls.dispose();assert.equal(disposed,1);mat.dispose();assert.equal(JSON.stringify(WORLD),original);
});
test('散布结果可复现，避开道路、区域内部和现有障碍',()=>{
 const points=scatterPoints(WORLD,100,735);assert.equal(points.length,100);assert.deepEqual(points,scatterPoints(WORLD,100,735));
 for(const {x,z}of points){assert.ok(Math.abs(x)>=2.5);assert.ok(inPolygon(x,z,WORLD.walk));assert.ok(!Object.values(WORLD.regions).some(r=>inPolygon(x,z,r.poly)));assert.ok(!Object.values(WORLD.blocks).some(p=>inPolygon(x,z,p)));}
});
test('石板不遮住人物脚下光圈，有材质 UV，关闭时释放独有几何',()=>{
 const scene=new THREE.Scene(),mat=new THREE.MeshLambertMaterial(),paving=createPaving(scene,WORLD,mat,{on:true,size:1});
 assert.equal(scene.children.length,1);const g=scene.children[0].geometry;g.computeBoundingBox();assert.ok(g.boundingBox.max.y<.025);assert.ok(g.attributes.uv);
 let disposed=false;g.addEventListener('dispose',()=>disposed=true);paving.configure({on:false,size:1});assert.equal(scene.children.length,0);assert.equal(disposed,true);paving.dispose();mat.dispose();
});
