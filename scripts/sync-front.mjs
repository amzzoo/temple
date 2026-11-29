// Trusted private-side planner. Never check out or execute public repository code.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, lstatSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const PUBLIC = 'https://github.com/amzzoo/temple-front.git';
const STATE = 'docs/FRONT-SYNC.json';
const SHA = /^[0-9a-f]{40}$/;

function allowedPath(p) {
  return /^public\/scene3d\/(?:bevel|clouds|contact|effects-config|effects-panel|effects|environment|foliage|geom|grass|gravel|ground-tiling|horizon|leaves|lighting|materials|normal-map|paving|pbr-distance|relief|scatter|sky|variation|weather)\.js$/.test(p)
    || /^public\/textures\/(?:brick|ground|stone|paving|wood)-(?:color|normal|rough|ao)\.webp$/.test(p);
}

export function planChanges(previous, source, target) {
  const changes = [];
  for (const path of [...new Set([...previous.keys(), ...source.keys()])].sort()) {
    if (!path.startsWith('public/')) continue;
    const a = previous.get(path), b = source.get(path);
    if (a && b && a.sha === b.sha && a.mode === b.mode && a.type === b.type) continue;
    if (!allowedPath(path) || !a || !b || [a,b].some(x => x.mode !== '100644' || x.type !== 'blob')) {
      throw new Error('Manual integration required: ' + path);
    }
    const t = target.get(path);
    if (!t || t.mode !== '100644' || t.type !== 'blob' || (t.sha !== a.sha && t.sha !== b.sha)) {
      throw new Error('Private-side conflict: ' + path);
    }
    changes.push({path, before:a.sha, after:b.sha, action:t.sha === b.sha ? 'already' : 'copy'});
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
function checkedFile(root, path) {
  if (!allowedPath(path)) throw new Error('Unexpected write path');
  const parts = path.split('/');
  let p = root;
  for (let i = 0; i < parts.length; i++) {
    p = join(p, parts[i]);
    const stat = lstatSync(p);
    if (i === parts.length - 1 ? !stat.isFile() : !stat.isDirectory()) {
      throw new Error('Non-regular path: ' + path);
    }
  }
  return p;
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
    const report = {source, previous:state.source, target:head, needed:changes.length > 0, changes};
    if (apply && changes.length) {
      const pending = [];
      for (const c of changes) {
        const file = checkedFile(root,c.path);
        const expected = c.action === 'already' ? c.after : c.before;
        if (blobHash(readFileSync(file)) !== expected) throw new Error('Worktree differs from verified blob: '+c.path);
        if (c.action === 'already') continue;
        const size = Number(git(tmp,['cat-file','-s',c.after]).trim());
        if (!Number.isSafeInteger(size) || size < 0 || size > 16 * 1024 * 1024) throw new Error('Unsupported blob size: '+c.path);
        const bytes = git(tmp,['cat-file','blob',c.after],true);
        if (bytes.length !== size || blobHash(bytes) !== c.after) throw new Error('Source blob verification failed');
        pending.push({file,bytes});
      }
      // No file is written before all paths, conflicts and bytes have been checked.
      if (git(root,['rev-parse','HEAD']).trim() !== head || git(root,['status','--porcelain','--untracked-files=all']).trim()) throw new Error('Private checkout changed');
      for (const {file,bytes} of pending) writeFileSync(file,bytes);
      const statePath = join(root,STATE);
      if (!lstatSync(dirname(statePath)).isDirectory() || !lstatSync(statePath).isFile()) throw new Error('Invalid state path');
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
