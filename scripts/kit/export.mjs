#!/usr/bin/env node
// 把省额度（#446）、叫醒（#444）、监看的通用部分复制到另一个项目，目录结构不变，测试照样能跑。
// 用法：node scripts/kit/export.mjs <目标文件夹>        （已有的同名档会被覆盖，别的档不动）
//       node scripts/kit/export.mjs --list               （只列出会复制哪些档）
// 说明和移植步骤：docs/CLAUDE-KIT.md（复制过去当 CLAUDE-KIT.md）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// 加新的通用档就加在这里；test/kit-export.test.js 会检查 scripts/wake/、scripts/sched/、scripts/quota/ 下的档都在清单里。
export const FILES = [
  'docs/CLAUDE-KIT.md',
  'scripts/kit/export.mjs',
  'scripts/quiet.mjs',
  'scripts/quota/README.md',
  'scripts/quota/carry.mjs',
  'scripts/quota/dump.mjs',
  'scripts/quota/fit.mjs',
  'scripts/quota/lib.mjs',
  'scripts/quota/report.mjs',
  'scripts/watch-github.ps1',
  'scripts/watch-guard.ps1',
  'scripts/sched/.claude-plugin/marketplace.json',
  'scripts/sched/README.md',
  'scripts/sched/collector.ps1',
  'scripts/sched/install.mjs',
  'scripts/sched/revive.mjs',
  'scripts/sched/reload.mjs',
  'scripts/sched/mod/.claude-plugin/.gitignore',
  'scripts/sched/mod/.claude-plugin/plugin.json',
  'scripts/sched/mod/hooks/decide.mjs',
  'scripts/sched/mod/hooks/hooks.json',
  'scripts/sched/mod/hooks/register.ts',
  'scripts/sched/mod/hooks/scheduler.mjs',
  'scripts/sched/mod/tsconfig.json',
  'scripts/wake/README.md',
  'scripts/wake/auto-clear.mjs',
  'scripts/wake/boot.mjs',
  'scripts/wake/idle-rewake.mjs',
  'scripts/wake/install.mjs',
  'scripts/wake/resolve.mjs',
  'scripts/wake/stop-guard.mjs',
  'scripts/wake/todo.mjs',
  'test/kit-export.test.js',
  'test/quiet.test.js',
  'test/quota.test.js',
  'test/sched.test.js',
  'test/wake.test.js',
];

// 故意不带的：scripts/wake/channel-plugin/（后台会话载入不了，只留作记录，见 scripts/wake/README.md）。
export const SKIP = ['scripts/wake/channel-plugin'];

export function exportTo(dest, files = FILES, root = ROOT) {
  for (const f of files) {
    const to = path.join(dest, f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(root, f), to);
  }
  return files.length;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const arg = process.argv[2];
  if (!arg) { console.error('用法：node scripts/kit/export.mjs <目标文件夹> | --list'); process.exit(2); }
  if (arg === '--list') { console.log(FILES.join('\n')); process.exit(0); }
  const n = exportTo(path.resolve(arg));
  console.log(`复制了 ${n} 个档到 ${path.resolve(arg)}；下一步看那里的 docs/CLAUDE-KIT.md「搬到新项目」。`);
}
