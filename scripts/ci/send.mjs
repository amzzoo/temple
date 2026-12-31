// 送一份清单到 GitHub 上拍，等它拍完、取回来（docs/ci-shots.md）。不用另开工作树，不动现在的分支：
//   node scripts/ci/send.mjs <名字> <清单.json> <放图的文件夹> [--no-wait]      要有 git、gh
// 做法：拿 origin/ci/shots 那一棵树，只换掉 scripts/ci/list.json，提交后推到 ci/shots-<名字>（同名的旧的直接换掉）
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const [name, list, out] = process.argv.slice(2); if (!/^[\w-]+$/.test(name || '') || !out) { console.error('用法：node scripts/ci/send.mjs <名字> <清单.json> <放图的文件夹>'); process.exit(1); }
const text = fs.readFileSync(list, 'utf8'); JSON.parse(text); const repo = path.resolve(import.meta.dirname, '../..'), index = path.join(os.tmpdir(), `ci-shots-${process.pid}.index`), R = 'amzzoo/temple', branch = `ci/shots-${name}`;
const git = (args, input) => execFileSync('git', ['-C', repo, ...args], { input, env: { ...process.env, GIT_INDEX_FILE: index }, stdio: ['pipe', 'pipe', 'inherit'] }).toString().trim(), gh = (...a) => execFileSync('gh', a, { stdio: ['ignore', 'pipe', 'inherit'] }).toString().trim(), sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
git(['fetch', '-q', 'origin', 'ci/shots']); const base = git(['rev-parse', 'FETCH_HEAD']); git(['read-tree', base]);
git(['update-index', '--add', '--cacheinfo', `100644,${git(['hash-object', '-w', '--stdin'], text)},scripts/ci/list.json`]);
const commit = git(['commit-tree', git(['write-tree']), '-p', base, '-m', `拍图清单：${name}`]); fs.rmSync(index, { force: true }); git(['push', '-q', '--force', 'origin', `${commit}:refs/heads/${branch}`]); console.log('已推', branch, commit.slice(0, 8));
if (process.argv.includes('--no-wait')) process.exit(0);
let run = null; for (let i = 0; i < 20 && !run; i++) { await sleep(5); run = JSON.parse(gh('run', 'list', '-R', R, '--branch', branch, '--commit', commit, '--limit', '1', '--json', 'databaseId,status,conclusion,url'))[0]; } if (!run) throw new Error('GitHub 上没有开始跑：看清单有没有写错');
console.log(run.url); for (; run.status !== 'completed'; run = JSON.parse(gh('run', 'view', String(run.databaseId), '-R', R, '--json', 'databaseId,status,conclusion,url'))) await sleep(20);
fs.mkdirSync(out, { recursive: true }); const dir = fs.mkdtempSync(path.join(path.resolve(out), `${name}-`)); try { gh('run', 'download', String(run.databaseId), '-R', R, '-D', dir); } catch { console.log('没有东西可以取'); }
console.log(run.conclusion === 'success' ? '拍好了' : `有没拍成的（${run.conclusion}）：gh run view ${run.databaseId} -R ${R} --log-failed`, dir); process.exit(run.conclusion === 'success' ? 0 : 1);
