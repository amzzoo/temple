import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const ARCHIVE='public/scene-data';
// 配方表改了，temple-front 的 scripts/geometry-version.mjs 也要一起改（预生成档放在那边，它的 CI 照那一份检查 manifest 的 version，#407）
const RECIPE=[
  'public/scene3d/temple.js', 'public/scene3d/build.js', 'public/scene3d/bevel.js',
  'public/scene3d/materials.js', 'public/scene3d/foliage.js', 'public/scene3d/geometry-data.js',
  'public/vendor/three.core.min.js', 'shared/world.js',
];
export const digest=buffer=>createHash('sha256').update(buffer).digest('hex');

export function geometryVersion(root){
  const signature=RECIPE.map(file=>[file,digest(fs.readFileSync(path.join(root,file)))]);
  return digest(JSON.stringify(signature));
}

export function loadGeometryArchive(root){
  const version=geometryVersion(root),worlds={},assets=new Map();
  let archive;
  try{archive=JSON.parse(fs.readFileSync(path.join(root,ARCHIVE,'manifest.json'),'utf8'));}
  catch{return {version,worlds,assets};}
  if(archive?.version!==version)return {version,worlds,assets};
  for(const [world,jobs] of Object.entries(archive.worlds||{})){
    if(!/^[0-9a-f]{64}$/.test(world)||!jobs||typeof jobs!=='object')continue;
    for(const [job,hash] of Object.entries(jobs)){
      if(!/^[0-9a-f]{64}$/.test(hash)||!/^(hall|court\d+|outside)$/.test(job))continue;
      if(!assets.has(hash)){
        try{
          const bytes=fs.readFileSync(path.join(root,ARCHIVE,hash+'.bin'));
          if(digest(bytes)!==hash)continue;
          assets.set(hash,bytes);
        }catch{continue;}
      }
      worlds[world]??={};
      worlds[world][job]=hash;
    }
  }
  return {version,worlds,assets};
}
