import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,mkdirSync,writeFileSync,readFileSync,symlinkSync,existsSync} from 'node:fs';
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
// Windows 没开开发者模式时建不了符号连结（EPERM）：那就跳过这一项，照实说原因（Linux 的 CI 照样测）
const canLink=(()=>{const d=mkdtempSync(join(tmpdir(),'link-probe-'));try{symlinkSync('x',join(d,'l'));return true;}catch{return false;}finally{rmSync(d,{recursive:true,force:true});}})();
test('reject symlink and unknown path',{skip:!canLink&&'这台机器建不了符号连结'},t=>{
  const {root,git,base,source}=fixture(t);
  git('switch','--detach',source);
  symlinkSync('app.js',join(root,'public/scene3d/link.js'));git('add','.');git('commit','-qm','link');
  assert.throws(()=>syncPatch(root,base,git('rev-parse','HEAD')),/Non-regular/);
});
