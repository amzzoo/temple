import './_posix-shell.js'; // Windows 的 PowerShell 里也找得到 bash（Git for Windows 自带的）
// #374：同步 token 不上命令行。同一台机器上别的帐户（测试帐户 ghtest）读得到每个进程的命令行（/proc/<pid>/cmdline、ps）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fs.readFileSync(fileURLToPath(new URL('../scripts/front-sync.sh', import.meta.url)), 'utf8');
const fn = (name) => { const m = new RegExp(`^${name}\\(\\)\\{.*\\}$`, 'm').exec(script); assert.ok(m, name); return m[0]; };
const FAKE = 'ghp_FAKE_TOKEN_0123456789_shouldNeverLeak';

test('#374 api / g 跑的时候，token 不在任何进程的命令行参数里；标头照样送到', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'js-token-'));
  try {
    const log = path.join(dir, 'argv.log'), cfg = path.join(dir, 'cfg.log');
    // 假的 curl / git：把自己的参数记下来（别的帐户在 ps 里看得到的就是这些）；curl 另外把 -K 读到的设定记下来
    const w = (n, body) => { fs.writeFileSync(path.join(dir, n), `#!/bin/bash\n${body}\n`); fs.chmodSync(path.join(dir, n), 0o755); };
    w('curl', `printf '%s\\n' "curl $*" >> '${log}'; while [ $# -gt 0 ]; do if [ "$1" = -K ]; then cat "$2" >> '${cfg}'; shift; fi; shift; done; echo '{}'`);
    w('git', `printf '%s\\n' "git $*" >> '${log}'`);
    const bash = `${fn('api')}\n${fn('url')}\n${fn('g')}\nexport GH_TOKEN\napi https://api.github.com/repos/amzzoo/temple/pulls >/dev/null\ng fetch -q "$(url amzzoo/temple)" main\ng -C . push -qf "$(url amzzoo/temple-front)" shared-sync`;
    const r = spawnSync('bash', ['-c', bash], { env: { ...process.env, GH_TOKEN: FAKE, PATH: `${dir}${path.delimiter}${process.env.PATH}` }, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const argv = fs.readFileSync(log, 'utf8');
    assert.ok(argv.includes('curl ') && argv.includes('git '), '假的 curl、git 都被叫到了（不然这个测试没有意义）');
    assert.ok(!argv.includes(FAKE), `命令行参数里出现了 token：\n${argv}`);
    assert.ok(!argv.includes('x-access-token:'), '网址不能带帐密');
    assert.match(fs.readFileSync(cfg, 'utf8'), new RegExp(`Authorization: Bearer ${FAKE}`), 'curl 照样拿到标头（经 --config，不在参数里）');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('#374 credential helper 真的照环境变量给 token（用真的 git）', () => {
  const bash = `${fn('g')}\nexport GH_TOKEN\nprintf 'protocol=https\\nhost=github.com\\n\\n' | g credential fill`;
  const r = spawnSync('bash', ['-c', bash], { env: { ...process.env, GH_TOKEN: FAKE, GIT_TERMINAL_PROMPT: '0' }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /username=x-access-token/);
  assert.match(r.stdout, new RegExp(`password=${FAKE}`));
});
