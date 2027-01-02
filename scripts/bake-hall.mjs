// Run offline from the project root. Red = visible sky, green = unobstructed directions to sunlit ground.
import '../test/_browser-paths.js';
import * as T from '../public/vendor/three.module.min.js';
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { HALL, FLOOR } from '../shared/foguang.js';
import { KONDO } from '../shared/toshodaiji.js';

const cell = .36, N = 512, scale = 6, rays = 64;
globalThis.fetch = async () => { throw Error('offline'); };

function triangles(root, filter, center) {
  const result = [], matrix = new T.Matrix4(), point = new T.Vector3();
  root.updateMatrixWorld(true);
  for (const mesh of root.children) {
    if (!mesh.isMesh || !filter.test(mesh.name)) continue;
    const { index, attributes: { position } } = mesh.geometry;
    for (let k = 0; k < (mesh.isInstancedMesh ? mesh.count : 1); k++) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(k, matrix); else matrix.identity();
      matrix.premultiply(mesh.matrixWorld);
      for (let i = 0; i < (index?.count ?? position.count); i++) {
        point.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix).sub(center);
        result.push(point.x,point.y,point.z);
      }
    }
  }
  if (!result.length || result.length % 9) throw Error('incomplete hall');
  return Float32Array.from(result);
}

// Shear each ray onto the floor. Keep both ends of the blocked column.
function project(tris, dx, dz) {
  const depth = new Float32Array(N*N), low = new Float32Array(N*N).fill(Infinity);
  for (let i=0;i<tris.length;i+=9) {
    const a=tris[i+1], b=tris[i+4], c=tris[i+7];
    if (Math.max(a,b,c)<.16) continue;
    const x=(tris[i]-a*dx)*scale+N/2, z=(tris[i+2]-a*dz)*scale+N/2;
    const u=(tris[i+3]-b*dx)*scale+N/2-x, v=(tris[i+5]-b*dz)*scale+N/2-z;
    const s=(tris[i+6]-c*dx)*scale+N/2-x, t=(tris[i+8]-c*dz)*scale+N/2-z;
    const det=u*t-v*s;
    if (Math.abs(det)<1e-6) continue;
    const x0=Math.max(0,Math.ceil(x+Math.min(0,u,s))), x1=Math.min(N-1,x+Math.max(0,u,s));
    const z0=Math.max(0,Math.ceil(z+Math.min(0,v,t))), z1=Math.min(N-1,z+Math.max(0,v,t));
    for (let j=z0;j<=z1;j++) for (let k=x0;k<=x1;k++) {
      const f=((k-x)*t-(j-z)*s)/det, g=((j-z)*u-(k-x)*v)/det;
      if (f>=0 && g>=0 && f+g<=1) {
        const y=a+(b-a)*f+(c-a)*g;
        if (y<.13) continue;
        depth[j*N+k]=Math.max(depth[j*N+k],y);
        low[j*N+k]=Math.min(low[j*N+k],y);
      }
    }
  }
  return {depth,low};
}

function bake(tris, sun, nx, ny, nz) {
  const count=nx*ny*nz, light=new Uint8Array(2*count);
  const direct=project(tris,sun.x/sun.y,sun.z/sun.y).depth;
  for (let n=0;n<rays;n++) {
    const mu=.12+.88*(n+.5)/rays, slope=Math.sqrt(1-mu*mu)/mu, phi=n*2.39996323;
    const dx=slope*Math.cos(phi), dz=slope*Math.sin(phi);
    const {depth,low}=project(tris,dx,dz);
    // Walk the same column from the floor up. Before the first obstruction, light can return from the ground.
    for (let j=0;j<ny;j++) {
      const y=(j+.5)*cell;
      for (let z=0;z<nz;z++) {
        const row=Math.round(N/2+((z+.5-nz/2)*cell-y*dz)*scale);
        for (let x=0;x<nx;x++) {
          const col=Math.round(N/2+((x+.5-nx/2)*cell-y*dx)*scale);
          const i=2*((z*ny+j)*nx+x);
          if (col<0 || col>=N || row<0 || row>=N) { light[i]++;continue; }
          const k=row*N+col;
          if (depth[k]<y+.05) light[i]++;
          if (direct[k]<.1 && low[k]>y-.05) light[i+1]++;
        }
      }
    }
  }
  for (let i=0;i<light.length;i++) light[i]=Math.round(light[i]/rays*31)*8;
  return gzipSync(Buffer.concat([Buffer.from([nx,ny,nz,Math.round(cell*100)]),light]),{level:9});
}

// --trial writes an optional, local-only comparison volume outside public/.
for (const id of process.argv.includes('--trial') ? ['toshodaiji'] : ['foguang']) {
  const fog=id==='foguang';
  const { buildScene }=await import('../public/scene3d/'+id+'-scene.js');
  const { SUN }=await import('../public/scene3d/'+id+'-look.js');
  const b=await buildScene({scene:new T.Scene(),renderer:null,lowPower:false});
  const tris=triangles(b.root,fog?/^(hall-|column|inner-column|bracket|base$|rafter|chiwei)/:/^kondo-/,new T.Vector3(fog?HALL.x:0,fog?FLOOR:KONDO.y,0));
  const data=bake(tris,SUN,...(fog?[84,32,132]:[112,32,80]));
  writeFileSync(fog ? 'public/models/hall-foguang.bin' : 'trial-toshodaiji.bin',data);
  console.log(id,tris.length/9,'triangles',data.length,'bytes');
  b.dispose();
}
