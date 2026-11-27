import * as THREE from '../vendor/three.module.min.js';
import {normalMap} from './normal-map.js';
import {terrainTexture} from './terrain.js';
import {seeded} from './effects-config.js';
import {createPhotoTextures} from './photo-textures.js';
import {tilingUniforms,configureTiling,applyTiling} from './ground-tiling.js';
// UV repeat counts account for the scene's UV units and the physical tile sizes.
const photoRepeat={brick:[.56/2.5,.4/2.5],ground:[2.5,2.5],stone:[1/1.53,1/1.53],paving:[1/1.8,1/1.8],wood:[1,1]};
// 世界坐标的米制 UV，整面墙合并后砖缝仍连续。
export function worldUV(g,scale=1,scaleV=scale){const p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i));uv[i*2]=(y>=Math.max(x,z)?p.getX(i):x>z?p.getZ(i):p.getX(i))/scale;uv[i*2+1]=(y>=Math.max(x,z)?p.getZ(i):p.getY(i))/scaleV;}
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g;
}
export function createSurfaces(maxAnisotropy=1, loadImage=null, reportPhotos){
  const n=128,r=seeded(73),height=new Float32Array(n*n),pixels=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const row=Math.floor(y/32),xx=(x+(row%2)*32)%64,seam=xx<2||y%32<2,h=seam?.18:.75+r()*.12,i=y*n+x;height[i]=h;const v=seam?.65:.94+r()*.06;pixels.set([v*255,v*255,v*255,255],i*4);}
  const brick=new THREE.DataTexture(pixels,n,n);
  brick.colorSpace=THREE.SRGBColorSpace;
  brick.wrapS=brick.wrapT=THREE.RepeatWrapping;
  brick.generateMipmaps=true;
  brick.minFilter=THREE.LinearMipmapLinearFilter;
  brick.magFilter=THREE.LinearFilter;
  brick.needsUpdate=true;
  const normal=normalMap(height,n),grain=normalMap(Float32Array.from({length:n*n},()=>.5+r()*.1),n),terrain=terrainTexture(),mats=new Map();
  const textures=[brick,normal,grain,terrain],tiling=tilingUniforms();
  let options;
  const photos=loadImage && createPhotoTextures(async (url, channel, kind) => {
    const texture=await loadImage(url);
    if(channel==='color')texture.colorSpace=THREE.SRGBColorSpace;
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.repeat.set(...photoRepeat[kind]);
    return texture;
  }, apply, reportPhotos);
  function material(kind='stone'){
    if(!mats.has(kind)){
      const m=new THREE.MeshStandardMaterial({vertexColors:kind!=='ground',roughness:.94,metalness:0,color:kind==='ground'?0xb8ad93:0xffffff});
      if(kind==='ground')applyTiling(m,tiling,THREE.ShaderChunk); // 地面防重复（#74），照片 / 程序地面共用
      mats.set(kind,m);
      if(options)apply();
    }
    return mats.get(kind);
  }
  function apply(){
    const filter=options.anisotropy;
    const anisotropy=filter.on ? Math.min(maxAnisotropy,Math.round(filter.samples)) : 1;
    function filterTexture(texture) {
      if(!texture || texture.anisotropy===anisotropy)return;
      texture.anisotropy=anisotropy;
      texture.needsUpdate=true;
    }
    for(const texture of textures)filterTexture(texture);
    configureTiling(tiling,options);
    for(const [kind,m] of mats){
      const photo=photos?.get(kind);
      const showColor=kind==='ground' ? options.terrain.on : kind!=='brick'||options.bricks.on;
      const procedural=kind==='brick'?brick:kind==='ground'?terrain:null;
      const map=showColor ? photo?.color??procedural : null;
      const normalMap=options.normals.on ? photo?.normal??(kind==='brick'?normal:grain) : null;
      const aoMap=photo?.ao??null;
      for(const texture of [map,normalMap,aoMap])filterTexture(texture);
      const flatShading=!options.smooth.on;
      if(m.map!==map||m.normalMap!==normalMap||m.aoMap!==aoMap||m.flatShading!==flatShading){
        Object.assign(m,{map,normalMap,aoMap,flatShading});
        m.needsUpdate=true;
      }
      m.normalScale.setScalar(options.normals.strength);
      m.aoMapIntensity=.65;
      if(kind==='ground')m.color.setScalar(options.terrain.on?1-options.terrain.strength*.3:.67);
    }
  }
  function configure(next,loadPhotos=true){
    options=next;
    photos?.setEnabled(loadPhotos&&next.photo.on);
    apply();
  }
  return {material,configure,dispose(){
    photos?.setEnabled(false);
    for(const m of mats.values())m.dispose();
    for(const t of textures)t.dispose();
  }};
}
