// Trusted private-side planner. Never check out or execute public repository code.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, lstatSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const PUBLIC = 'https://github.com/amzzoo/temple-front.git';
const STATE = 'docs/FRONT-SYNC.json';
const SHA = /^[0-9a-f]{40}$/;

function targetPath(p) {
  if (/^public\/shared\/(?:crowd|lectures|room|rules|world)\.js$/.test(p)) return p.slice(7);
  if (/^public\/(?:app\.js|audio\.js|commands\.js|cooldown\.js|demo\.js|i18n\.js|icon\.svg|index\.html|lecture\.js|lectures\.json|manifest\.webmanifest|steer\.js|walk\.js)$/.test(p)
    || /^public\/scene3d\/[a-z0-9-]+\.js$/.test(p)
    || /^public\/models\/(?:README\.md|monk-(?:vat\.bin|uv\.bin|index\.bin|color\.jpg|impostor-atlas\.png))$/.test(p)
    || /^public\/scene-data\/(?:manifest\.json|[a-f0-9]{64}\.bin)$/.test(p)
    || /^public\/textures\/(?:README\.md|(?:brick|ground|stone|paving|wood)-(?:color|normal|rough|ao)\.webp)$/.test(p)
    || /^public\/vendor\/(?:README\.md|three\.(?:module\.min\.js|core\.min\.js|LICENSE))$/.test(p)) return p;
  throw new Error('Unknown publication path: ' + p);
}

function regular(e) { return e && e.mode === '100644' && e.type === 'blob'; }

function isText(p) { return /\.(?:js|json|html|md|svg|webmanifest|LICENSE)$/.test(p); }

export function planChanges(previous, source, target) {
  const changes = [];
  for (const path of [...new Set([...previous.keys(), ...source.keys()])].sort()) {
    if (!path.startsWith('public/')) continue;
    const a = previous.get(path), b = source.get(path);
    if (a && b && a.sha === b.sha && a.mode === b.mode && a.type === b.type) continue;
    const dest = targetPath(path), t = target.get(dest);
    if ([a,b,t].some(e => e && !regular(e))) throw new Error('Non-regular file: '+path);
    let action;
    if (!a && b) {
      if (!t) action='add';
      else if (t.sha === b.sha) action='already';
      else throw new Error('Private-side add conflict: '+path);
    } else if (a && !b) {
      if (!t) action='already';
      else if (t.sha === a.sha) action='delete';
      else throw new Error('Private-side delete conflict: '+path);
    } else if (!t) {
      throw new Error('Private-side removal conflict: '+path);
    } else if (t.sha === b.sha) action='already';
    else if (t.sha === a.sha) action='copy';
    else if (isText(path)) action='merge';
    else throw new Error('Private-side binary conflict: '+path);
    changes.push({path,dest,base:a?.sha??null,before:t?.sha??null,after:b?.sha??null,action});
  }
  return changes;
}

function git(cwd, args, binary = false) {
  return execFileSync('git', args, {cwd, encoding: binary ? null : 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000});
}
function tree(cwd, ref) {
  if (!SHA.test(ref)) throw new Error('Expected full commit SHA');
  const map = new Map();
  for (const line of git(cwd, ['ls-tree','-r','-z',ref]).split('\0').filter(Boolean)) {
    const m = /^([0-9]+) (blob|commit) ([0-9a-f]{40})\t([^\r\n\t]+)$/.exec(line);
    if (!m || map.has(m[4])) throw new Error('Unexpected Git tree entry');
    map.set(m[4], {mode:m[1], type:m[2], sha:m[3]});
  }
  return map;
}
function blobHash(bytes) {
  return createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
}
function checkedFile(root, change) {
  if (targetPath(change.path) !== change.dest) throw new Error('Unexpected write path');
  const parts = change.dest.split('/');
  let p = root;
  for (let i = 0; i < parts.length; i++) {
    p = join(p, parts[i]);
    const last = i === parts.length - 1;
    let stat;
    try { stat = lstatSync(p); } catch(e) {
      if (last && e.code === 'ENOENT' && change.before === null) return p;
      throw e;
    }
    if (last ? !stat.isFile() || change.before === null : !stat.isDirectory()) {
      throw new Error('Unexpected path type: ' + change.dest);
    }
  }
  return p;
}
function readBlob(cwd, sha) {
  const size = Number(git(cwd,['cat-file','-s',sha]).trim());
  if (!Number.isSafeInteger(size) || size < 0 || size > 16*1024*1024) throw new Error('Unsupported blob size');
  const bytes = git(cwd,['cat-file','blob',sha],true);
  if (bytes.length !== size || blobHash(bytes) !== sha) throw new Error('Blob verification failed');
  return bytes;
}
export function mergeText(current, base, incoming) {
  const tmp = mkdtempSync(join(tmpdir(),'temple-merge-'));
  try {
    for (const [name,bytes] of [['current',current],['base',base],['incoming',incoming]]) {
      if (bytes.includes(0)) throw new Error('Binary content in text merge');
      writeFileSync(join(tmp,name),bytes);
    }
    const m = spawnSync('git',['merge-file','-p','--','current','base','incoming'],{cwd:tmp,maxBuffer:64*1024*1024,timeout:120000});
    if (m.error || m.status !== 0) throw new Error('Three-way merge conflict');
    return m.stdout;
  } finally { rmSync(tmp,{recursive:true,force:true}); }
}
function prepare(root,tmp,changes) {
  return changes.map(c=>{
    const file=checkedFile(root,c);
    if (c.before !== null && blobHash(readFileSync(file)) !== c.before) throw new Error('Worktree differs: '+c.dest);
    let bytes=null;
    if (c.action==='copy'||c.action==='add') bytes=readBlob(tmp,c.after);
    else if(c.action==='merge') {
      try { bytes=mergeText(readBlob(root,c.before),readBlob(tmp,c.base),readBlob(tmp,c.after)); }
      catch(e){throw new Error(c.path+': '+e.message);}
    }
    return {file,bytes,change:c};
  });
}

function main(args) {
  const apply = args.includes('--apply');
  const sourceIndex = args.indexOf('--source');
  const pinned = sourceIndex < 0 ? null : args[sourceIndex + 1];
  const useMain = args.includes('--main');
  if (args.length !== (apply ? 1 : 0) + (useMain ? 1 : 2) ||
      (useMain ? sourceIndex !== -1 : !SHA.test(pinned || ''))) {
    throw new Error('Usage: node scripts/sync-front.mjs (--main | --source FULL_SHA) [--apply]');
  }
  const root = git(process.cwd(), ['rev-parse','--show-toplevel']).trim();
  if (git(root,['status','--porcelain','--untracked-files=all']).trim()) throw new Error('Private worktree is not clean');
  const head = git(root,['rev-parse','HEAD']).trim();
  const state = JSON.parse(readFileSync(join(root, STATE),'utf8'));
  if (state.repository !== 'amzzoo/temple-front' || !SHA.test(state.source)) throw new Error('Invalid sync state');
  if (apply && !/^sync\/front-[0-9a-f]{40}$/.test(git(root,['branch','--show-current']).trim())) {
    throw new Error('Apply only on a dedicated sync/front-FULL_SHA branch');
  }

  const remote = git(root,['ls-remote',PUBLIC,'refs/heads/main']).trim().split(/\s+/)[0];
  if (!SHA.test(remote)) throw new Error('Cannot resolve public main');
  const source = pinned || remote;
  if (apply && git(root,['branch','--show-current']).trim() !== 'sync/front-' + source) {
    throw new Error('Branch does not match source SHA');
  }
  if (source === state.source) {
    console.log(JSON.stringify({source, target:head, needed:false, changes:[]},null,2));
    return;
  }

  const tmp = mkdtempSync(join(tmpdir(),'temple-front-'));
  try {
    git(tmp,['init','--bare','--quiet']);
    git(tmp,['fetch','--quiet','--no-tags','--no-recurse-submodules',PUBLIC,'refs/heads/main:refs/heads/public-main']);
    const fetched = git(tmp,['rev-parse','refs/heads/public-main']).trim();
    if (fetched !== remote) throw new Error('Public main moved; retry from a fresh snapshot');
    // Both the reviewed source and previous source must be in the public main history.
    git(tmp,['merge-base','--is-ancestor',source,fetched]);
    git(tmp,['merge-base','--is-ancestor',state.source,source]);
    const changes = planChanges(tree(tmp,state.source),tree(tmp,source),tree(root,head));
    // Dry-run also verifies all bytes and attempts text merges, without writing target files.
    const pending = prepare(root,tmp,changes);
    const report = {source, previous:state.source, target:head, needed:changes.length>0, changes:pending.map(({bytes,change})=>({...change,result:bytes===null?(change.action==='delete'?null:change.before):blobHash(bytes)}))};
    if (apply && changes.length) {
      const statePath = join(root,STATE);
      if (!lstatSync(dirname(statePath)).isDirectory() || !lstatSync(statePath).isFile()) throw new Error('Invalid state path');
      if (git(root,['rev-parse','HEAD']).trim() !== head || git(root,['status','--porcelain','--untracked-files=all']).trim()) throw new Error('Private checkout changed');
      // All content was validated before the first write; conflict aborts the entire batch.
      for (const {file,bytes,change} of pending) {
        if(change.action==='delete') unlinkSync(file);
        else if(bytes!==null) writeFileSync(file,bytes,{flag:change.action==='add'?'wx':'w'});
      }
      writeFileSync(statePath,JSON.stringify({...state,source},null,2)+'\n');
    }
    console.log(JSON.stringify(report,null,2));
  } finally {
    rmSync(tmp,{recursive:true,force:true});
  }
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode=1; }
}
