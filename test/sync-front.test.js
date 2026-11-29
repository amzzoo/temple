import test from 'node:test';
import assert from 'node:assert/strict';
import { planChanges } from '../scripts/sync-front.mjs';

const p='public/scene3d/materials.js';
const tree=(path,sha,mode='100644',type='blob')=>new Map([[path,{sha,mode,type}]]);
test('sync exact increment and skip already applied changes',()=>{
  assert.deepEqual(planChanges(tree(p,'a'),tree(p,'b'),tree(p,'a')),[{path:p,before:'a',after:'b',action:'copy'}]);
  assert.equal(planChanges(tree(p,'a'),tree(p,'b'),tree(p,'b'))[0].action,'already');
  assert.deepEqual(planChanges(tree(p,'a'),tree(p,'a'),tree(p,'private')),[]);
});
test('reject conflict, additions, removals, changed file type',()=>{
  assert.throws(()=>planChanges(tree(p,'a'),tree(p,'b'),tree(p,'c')),/conflict/);
  assert.throws(()=>planChanges(tree(p,'a'),new Map(),tree(p,'a')),/Manual/);
  assert.throws(()=>planChanges(new Map(),tree(p,'b'),new Map()),/Manual/);
  assert.throws(()=>planChanges(tree(p,'a'),tree(p,'b','120000'),tree(p,'a')),/Manual/);
  assert.throws(()=>planChanges(tree(p,'a'),tree(p,'b','160000','commit'),tree(p,'a')),/Manual/);
});
test('block demo, rules, protocol, model and new dependencies; ignore public-repository infrastructure',()=>{
  for(const p of ['public/app.js','public/shared/rules.js','public/scene3d/monk-vat.js','public/scene3d/geometry-worker.js','public/models/monk-vat.bin','public/../server/main.js']){
    assert.throws(()=>planChanges(tree(p,'a'),tree(p,'b'),tree(p,'a')),/Manual/);
  }
  assert.deepEqual(planChanges(tree('README.md','a'),tree('README.md','b'),new Map()),[]);
});
test('one unapproved public path blocks the entire batch',()=>{
  const old=tree(p,'a'),next=tree(p,'b'),target=tree(p,'a');
  for(const [k,v] of tree('public/app.js','old')) old.set(k,v);
  for(const [k,v] of tree('public/app.js','new')) next.set(k,v);
  assert.throws(()=>planChanges(old,next,target),/Manual/);
});
