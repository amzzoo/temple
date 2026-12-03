import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {syncPatch} from '../scripts/sync-front.mjs';

function fixture(t) {
  const root=mkdtempSync(join(tmpdir(),'front-sync-test-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
  const put=(p,v)=>writeFileSync(join(root,p),v);
  git('init','-q');git('config','core.autocrlf','false');git('config','user.name','test');git('config','user.email','test@example.com');
  for(const p of ['public/shared','public/scene3d','public/models','shared'])mkdirSync(join(root,p),{recursive:true});
  const text='first\nsecond\nthird\nfourth\nfifth\n';
  put('public/app.js',text);put('public/shared/rules.js','old\n');put('public/models/monk-vat.bin',Buffer.from([0,1,2]));put('public/scene3d/grass.js','old\n');
  git('add','.');git('commit','-qm','public base');const base=git('rev-parse','HEAD');
  put('public/app.js',text.replace('fifth','render'));put('public/shared/rules.js','new\n');put('public/models/monk-vat.bin',Buffer.from([0,3,4]));put('public/scene3d/sky.js','new\n');rmSync(join(root,'public/scene3d/grass.js'));
  git('add','-A');git('commit','-qm','public change');const source=git('rev-parse','HEAD');
  git('switch','--detach',base);git('mv','public/shared/rules.js','shared/rules.js');put('public/app.js',text.replace('first','network'));git('add','.');git('commit','-qm','private');
  return {root,git,put,base,source};
}
test('native three-way merge, mapped shared, binary, addition/deletion, and dry-run',t=>{
  const {root,git,base,source}=fixture(t);
  assert.equal(syncPatch(root,base,source).length,5);
  assert.equal(git('status','--porcelain'),'');
  assert.equal(syncPatch(root,base,source,true).length,5);
  assert.equal(readFileSync(join(root,'public/app.js'),'utf8'),'network\nsecond\nthird\nfourth\nrender\n');
  assert.equal(readFileSync(join(root,'shared/rules.js'),'utf8'),'new\n');
  assert.deepEqual(readFileSync(join(root,'public/models/monk-vat.bin')),Buffer.from([0,3,4]));
  assert.equal(existsSync(join(root,'public/scene3d/grass.js')),false);
  assert.equal(existsSync(join(root,'public/scene3d/sky.js')),true);
  assert.equal(syncPatch(root,source,source).length,0);
});
test('conflicting private change stops before worktree modification',t=>{
  const {root,git,put,base,source}=fixture(t);
  put('shared/rules.js','private\n');git('add','.');git('commit','-qm','conflict');
  assert.throws(()=>syncPatch(root,base,source,true));
  assert.equal(git('status','--porcelain'),'');
});
test('reject symlink and unknown path',t=>{
  const {root,git,base,source}=fixture(t);
  git('switch','--detach',source);
  // 直接在索引里放一个符号连结（120000），不在磁碟上建：Windows 一般用户不能建符号连结，Linux 上意思一样
  const blob=execFileSync('git',['hash-object','-w','--stdin'],{cwd:root,input:'app.js',encoding:'utf8'}).trim();
  git('update-index','--add','--cacheinfo','120000,'+blob+',public/scene3d/link.js');git('commit','-qm','link');
  assert.throws(()=>syncPatch(root,base,git('rev-parse','HEAD')),/Non-regular/);
});

test('#111 双佛 GLB：同步收 plaza-buddha.glb、background-buddha.glb，别的 .glb 整批拒绝', t => {
  const {root,git,put,base}=fixture(t);
  const priv=git('rev-parse','HEAD');
  git('switch','-q','--detach',base);
  put('public/models/plaza-buddha.glb',Buffer.from([1,2]));put('public/models/background-buddha.glb',Buffer.from([3,4]));
  git('add','.');git('commit','-qm','buddhas');const ok=git('rev-parse','HEAD');
  put('public/models/evil.glb',Buffer.from([5]));git('add','.');git('commit','-qm','evil');const evil=git('rev-parse','HEAD');
  git('switch','-q','--detach',priv);
  assert.throws(()=>syncPatch(root,base,evil),/Unknown publication path: public\/models\/evil\.glb/);
  assert.equal(syncPatch(root,base,ok,true).length,2);
  assert.deepEqual(readFileSync(join(root,'public/models/plaza-buddha.glb')),Buffer.from([1,2]));
});
