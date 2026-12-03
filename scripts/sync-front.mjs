// Use native Git binary patches and three-way merge; never run public code.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const PUBLIC = 'https://github.com/amzzoo/temple-front.git';
const STATE = 'docs/FRONT-SYNC.json';
const SHA = /^[0-9a-f]{40}$/;

function targetPath(p) {
  if (/^public\/shared\/(?:crowd|lectures|room|rules|world)\.js$/.test(p)) return p.slice(7);
  if (/^public\/(?:app\.js|audio\.js|commands\.js|cooldown\.js|demo\.js|i18n\.js|icon\.svg|index\.html|lecture\.js|lectures\.json|manifest\.webmanifest|steer\.js|walk\.js)$/.test(p)
    || /^public\/scene3d\/[a-z0-9-]+\.js$/.test(p)
    || /^public\/models\/(?:README\.md|monk2?-(?:vat\.bin|uv\.bin|index\.bin|color\.jpg|impostor-atlas\.(?:png|webp))|monk2-manifest\.json)$/.test(p)
    || /^public\/models\/(?:plaza-buddha|background-buddha)\.glb$/.test(p) // 双佛（#111）：只收这两个确切的档名，不收别的 .glb
    || /^public\/scene-data\/(?:manifest\.json|[a-f0-9]{64}\.bin)$/.test(p)
    || /^public\/textures\/(?:README\.md|(?:brick|ground|stone|paving|wood)-(?:color|normal|rough|ao)\.webp)$/.test(p)
    || /^public\/vendor\/(?:README\.md|three\.(?:module\.min\.js|core\.min\.js|LICENSE))$/.test(p)) return p;
  throw new Error('Unknown publication path: ' + p);
}

function git(root,args,env=process.env,binary=false) {
  return execFileSync('git',args,{cwd:root,env,encoding:binary?null:'utf8',maxBuffer:128*1024*1024,timeout:120000});
}

// Git's raw diff lists modes and paths without quoting or rename ambiguity.
function paths(root,args,env=process.env) {
  const entries=git(root,['diff','--raw','--no-renames','-z',...args],env).split('\0');
  entries.pop();
  const result=[];
  for(let i=0;i<entries.length;i+=2) {
    if(!/^:(?:000000|100644) (?:000000|100644) [0-9a-f]+ [0-9a-f]+ [AMD]$/.test(entries[i])) throw new Error('Non-regular or unsupported change: '+entries[i+1]);
    result.push(entries[i+1]);
  }
  return result;
}

export function syncPatch(root,previous,source,apply=false) {
  if(!SHA.test(previous)||!SHA.test(source)) throw new Error('Expected full SHA');
  git(root,['merge-base','--is-ancestor',previous,source]);
  const changed=paths(root,[previous,source,'--','public']);
  const allowed=new Set(changed.map(targetPath));
  if(!changed.length) return [];
  const temp=mkdtempSync(join(tmpdir(),'temple-sync-'));
  try {
    const common=['diff','--binary','--full-index','--no-renames','--no-ext-diff','--no-textconv','--src-prefix=a/','--dst-prefix=b/'];
    const patches=[
      git(root,[...common,previous,source,'--','public',':(exclude)public/shared'],process.env,true),
      git(root,[...common,'--relative=public',previous,source,'--','public/shared'],process.env,true)
    ].filter(p=>p.length).map((p,i)=>{const file=join(temp,i+'.patch');writeFileSync(file,p);return file;});
    const env={...process.env,GIT_INDEX_FILE:join(temp,'index')};
    git(root,['read-tree','HEAD'],env);
    git(root,['apply','--cached','--3way','--whitespace=nowarn',...patches],env);
    const actual=paths(root,['--cached','HEAD'],env);
    if(actual.some(p=>!allowed.has(p))) throw new Error('Unexpected destination');
    if(apply) {
      // Work on a disposable sync branch; any failure aborts before push.
      git(root,['apply','--index','--3way','--whitespace=nowarn',...patches]);
      if(git(root,['write-tree']).trim()!==git(root,['write-tree'],env).trim()) throw new Error('Applied tree differs from checked tree');
    }
    return actual;
  } finally {rmSync(temp,{recursive:true,force:true});}
}

function main(args) {
  const apply=args.includes('--apply'), main=args.includes('--main'), pinned=args[args.indexOf('--source')+1];
  if(args.length!==(apply?1:0)+(main?1:2)||(!main&&(!args.includes('--source')||!SHA.test(pinned||'')))) throw new Error('Usage: sync-front.mjs (--main | --source FULL_SHA) [--apply]');
  const root=git(process.cwd(),['rev-parse','--show-toplevel']).trim();
  if(git(root,['status','--porcelain','--untracked-files=all']).trim()) throw new Error('Private worktree is not clean');
  const head=git(root,['rev-parse','HEAD']).trim(),state=JSON.parse(readFileSync(join(root,STATE),'utf8'));
  if(state.repository!=='amzzoo/temple-front'||!SHA.test(state.source)) throw new Error('Invalid sync state');
  git(root,['fetch','--quiet','--no-tags','--no-recurse-submodules',PUBLIC,'refs/heads/main']);
  const latest=git(root,['rev-parse','FETCH_HEAD']).trim(),source=main?latest:pinned;
  git(root,['merge-base','--is-ancestor',source,latest]);
  if(apply&&git(root,['branch','--show-current']).trim()!=='sync/front-'+source) throw new Error('Expected dedicated sync branch');
  const changes=syncPatch(root,state.source,source,apply);
  if(apply&&changes.length) writeFileSync(join(root,STATE),JSON.stringify({...state,source},null,2)+'\n');
  console.log(JSON.stringify({source,target:head,needed:changes.length>0,changes},null,2));
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  try {main(process.argv.slice(2));} catch(e){console.error(e.message);process.exitCode=1;}
}
