import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as T from '../public/vendor/three.module.min.js';
import { hallSky } from '../public/scene3d/hall-sky.js';

const data = id => readFileSync(new URL('../public/models/hall-'+id+'.bin',import.meta.url));
test('佛光寺：檐下能见天光少，向外开敞，地面反光随位置变化',()=>{
  const field=gunzipSync(data('foguang')), [nx,ny,nz,cm]=field, step=cm*.01;
  assert.equal(field.length,4+nx*ny*nz*2);
  const at=(q,y)=>{
    const [x,z]=[-q,1];
    const index=(Math.floor(z/step+nz/2)*ny+Math.floor(y/step))*nx+Math.floor(x/step+nx/2);
    return field.subarray(4+index*2,6+index*2);
  };
  const center=at(0,3), edge=at(12,3);
  assert.ok(edge[0]>center[0]+70);
  assert.ok(edge[1]>center[1]+70);
  assert.notEqual(edge[0],edge[1]);
});

test('已经使用的占位图要换新，失败或离开保留旧材质路径',async t=>{
  const tex={}, U={}, where=new T.Vector3();
  const mock=t.mock.method(globalThis,'fetch',async ()=>new Response(data('foguang')));
  const ready=hallSky('foguang',where,tex,U);
  assert.equal(U.hallStrength.value,0);
  const first=tex.hallSky; let released=0;
  first.addEventListener('dispose',()=>released++);
  await ready;
  assert.equal(released,1);
  assert.equal(U.hallStrength.value,1);
  assert.notEqual(tex.hallSky,first);
  assert.equal(U.hallField.value,tex.hallSky);
  assert.equal(tex.hallSky.image.width,84);
  tex.hallSky.dispose();
  const cancel=hallSky('foguang',where,tex,U);
  tex.hallSky.dispose(); await cancel;
  assert.equal(U.hallStrength.value,0);
  mock.mock.mockImplementation(async ()=>new Response('unavailable',{status:404}));
  await hallSky('toshodaiji',where,tex,U);
  assert.equal(U.hallStrength.value,0);
  tex.hallSky.dispose();
});
