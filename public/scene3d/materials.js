import * as THREE from '../vendor/three.module.min.js';
import {normalMap} from './normal-map.js';
import {terrainTexture} from './terrain.js';
import {seeded} from './effects-config.js';
// 世界坐标的米制 UV，整面墙合并后砖缝仍连续。
export function worldUV(g,scale=1,scaleV=scale){const p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i));uv[i*2]=(y>=Math.max(x,z)?p.getX(i):x>z?p.getZ(i):p.getX(i))/scale;uv[i*2+1]=(y>=Math.max(x,z)?p.getZ(i):p.getY(i))/scaleV;}
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g;
}
export function createSurfaces(maxAnisotropy=1){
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
  const textures=[brick,normal,grain,terrain];
  function material(kind='stone'){if(!mats.has(kind))mats.set(kind,new THREE.MeshStandardMaterial({vertexColors:kind!=='ground',roughness:.94,metalness:0,color:kind==='ground'?0xb8ad93:0xffffff}));return mats.get(kind);}
  function configure(options){
    const filter=options.anisotropy;
    const anisotropy=filter.on ? Math.min(maxAnisotropy,Math.round(filter.samples)) : 1;
    for(const texture of textures){
      if(texture.anisotropy===anisotropy)continue;
      texture.anisotropy=anisotropy;
      texture.needsUpdate=true;
    }
    for(const [kind,m]of mats){const map=kind==='brick'?(options.bricks.on?brick:null):kind==='ground'&&options.terrain.on?terrain:null;
      const nm=options.normals.on?(kind==='brick'?normal:grain):null;const flat=!options.smooth.on;
      if(m.map!==map||m.normalMap!==nm||m.flatShading!==flat){m.map=map;m.normalMap=nm;m.flatShading=flat;m.needsUpdate=true;}
      m.normalScale.setScalar(options.normals.strength);if(kind==='ground')m.color.setScalar(options.terrain.on?1-options.terrain.strength*.3:.67);
    }}
  return {material,configure,dispose(){for(const m of mats.values())m.dispose();for(const t of textures)t.dispose();}};
}
