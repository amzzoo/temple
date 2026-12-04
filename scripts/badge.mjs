// 签一张测试 / 维护标识的一次性票（#579）：devbox 用现有的 ubuntu 钥匙 SSH 到网站机，在那边对后台（127.0.0.1:3001）送 POST /api/badge，不用开隧道。
//   node scripts/badge.mjs --ssh ubuntu@<网站机> --key <钥匙路径> [--kind test|maint] [--json]
//   也可以用环境变量 JINGSHAN_SSH、JINGSHAN_KEY（钥匙路径不进 GitHub）
// 印出票（--json：整个回应）。线上浏览器验收每跑一次就签一张，用 Playwright 的 addInitScript 写进 sessionStorage（前端照它在 hello 带上），
// 或开 https://jingshan.org/#badge=<票>。票 10 分钟内要用、只能用一次。
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export function parseArgs(argv, env = {}) {
  const o = { ssh: env.JINGSHAN_SSH || '', key: env.JINGSHAN_KEY || '', kind: 'test', json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') o.json = true;
    else if (a === '--ssh' || a === '--key' || a === '--kind') o[a.slice(2)] = argv[++i] ?? '';
    else throw new Error('不认得的参数：' + a);
  }
  if (!/^[A-Za-z0-9._-]+@[A-Za-z0-9.:-]+$/.test(o.ssh)) throw new Error('要给 --ssh ubuntu@<网站机>（或 JINGSHAN_SSH）');
  if (o.kind !== 'test' && o.kind !== 'maint') throw new Error('--kind 要是 test 或 maint');
  return o;
}
// 在网站机上跑的命令：只连本机的后台，kind 只能是那两个字（上面检查过），不拼别的输入
export const remoteCommand = (kind) => `curl -sS --fail-with-body --max-time 10 -X POST -H 'Content-Type: application/json' -d '{"kind":"${kind}"}' http://127.0.0.1:3001/api/badge`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let o;
  try { o = parseArgs(process.argv.slice(2), process.env); } catch (e) { console.error(e.message); process.exit(2); }
  const args = [...(o.key ? ['-i', o.key] : []), '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', '--', o.ssh, remoteCommand(o.kind)];
  let out;
  try { out = execFileSync('ssh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }); }
  catch (e) { console.error('签发失败：' + (e.stdout || e.message)); process.exit(1); }
  const d = JSON.parse(out);
  if (!d.ticket) { console.error('签发失败：' + out); process.exit(1); }
  console.log(o.json ? JSON.stringify(d) : d.ticket);
}
