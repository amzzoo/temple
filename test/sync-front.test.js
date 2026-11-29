import test from 'node:test';
import assert from 'node:assert/strict';
import {planChanges,mergeText} from '../scripts/sync-front.mjs';
const p='public/scene3d/materials.js', app='public/app.js', model='public/models/monk-vat.bin';
const tree=(path,sha,mode='100644',type='blob')=>new Map([[path,{sha,mode,type}]]);
test('ordinary files and models copy exact content; already applied is idempotent',()=>{
  assert.equal(planChanges(tree(p,'a'),tree(p,'b'),tree(p,'a'))[0].action,'copy');
  assert.equal(planChanges(tree(model,'a'),tree(model,'b'),tree(model,'a'))[0].action,'copy');
  assert.equal(planChanges(tree(p,'a'),tree(p,'b'),tree(p,'b'))[0].action,'already');
  assert.deepEqual(planChanges(tree(p,'a'),tree(p,'a'),tree(p,'private')),[]);
});
test('shared rules map back to shared; divergent text enters three-way merge',()=>{
  const q='public/shared/rules.js';
  assert.deepEqual(planChanges(tree(q,'a'),tree(q,'b'),tree('shared/rules.js','c')),[{path:q,dest:'shared/rules.js',base:'a',before:'c',after:'b',action:'merge'}]);
  assert.equal(planChanges(tree(app,'a'),tree(app,'b'),tree(app,'c'))[0].action,'merge');
});
test('addition, deletion and conflict detection',()=>{
  assert.equal(planChanges(new Map(),tree(p,'b'),new Map())[0].action,'add');
  assert.equal(planChanges(tree(p,'a'),new Map(),tree(p,'a'))[0].action,'delete');
  assert.throws(()=>planChanges(tree(p,'a'),new Map(),tree(p,'c')),/conflict/);
  assert.throws(()=>planChanges(new Map(),tree(p,'b'),tree(p,'c')),/conflict/);
  assert.throws(()=>planChanges(tree(model,'a'),tree(model,'b'),tree(model,'c')),/binary conflict/);
});
test('reject symlink, gitlink and traversal; ignore public repo infrastructure',()=>{
  assert.throws(()=>planChanges(tree(p,'a'),tree(p,'b','120000'),tree(p,'a')),/Non-regular/);
  assert.throws(()=>planChanges(tree(p,'a'),tree(p,'b','160000','commit'),tree(p,'a')),/Non-regular/);
  assert.throws(()=>planChanges(new Map(),tree('public/../server/main.js','b'),new Map()),/Unknown/);
  assert.deepEqual(planChanges(tree('README.md','a'),tree('README.md','b'),new Map()),[]);
});
test('real git three-way merge preserves production-only code and rejects conflicts',()=>{
  const b=Buffer.from('first\nsecond\nthird\nfourth\nfifth\n');
  const c=Buffer.from('network\nsecond\nthird\nfourth\nfifth\n');
  const i=Buffer.from('first\nsecond\nthird\nfourth\nrender\n');
  assert.equal(mergeText(c,b,i).toString(),'network\nsecond\nthird\nfourth\nrender\n');
  assert.throws(()=>mergeText(c,b,Buffer.from('demo\nsecond\nthird\nfourth\nfifth\n')),/conflict/);
});
