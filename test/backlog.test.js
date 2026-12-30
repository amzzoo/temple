import './_static-cache.js'; // 起服务器的共用压好的静态档
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { start } from '../server/main.js';
import { SETTINGS } from '../shared/settings.js';

// listen 队列（#200 第二十四次：很多人同一刻连进来、服务器正忙时，排不下的连线被系统丢掉）。要重启的设定，环境变量 LISTEN_BACKLOG
test('listen 队列：设定表的默认 4096（Node 自己的默认 511 会丢连线，第二十五次），环境变量 LISTEN_BACKLOG 优先，保留 NODE_BACKLOG；要重启，不是马上生效', async (t) => {
  const row = SETTINGS.find((s) => s.key === 'listen.backlog');
  assert.equal(row.def, 4096); assert.ok(!row.live);
  for (const env of [{ LISTEN_BACKLOG: '1234', NODE_BACKLOG: '5432' }, { NODE_BACKLOG: '1234' }]) {
    await t.test(Object.keys(env).join(' + '), async () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'js-bl-'));
      const s = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir, ...env });
      try {
        await new Promise((r) => s.server.once('listening', r));
        assert.equal(s.cfg['listen.backlog'], 1234);
        const port = s.server.address().port;
        // Linux 的 ss：听着的 socket 的 Send-Q 就是队列的大小（还受 net.core.somaxconn 限制）。没有 ss 就只查设定
        let q = null; try { q = execFileSync('ss', ['-ltnH', `sport = :${port}`], { encoding: 'utf8' }).trim().split(/\s+/)[2]; } catch {}
        if (q) { const max = Number(fs.readFileSync('/proc/sys/net/core/somaxconn', 'utf8')); assert.equal(Number(q), Math.min(1234, max)); }
        assert.equal((await fetch(`http://127.0.0.1:${port}/cfg.json`)).status, 200);
      } finally { await s.stop(); fs.rmSync(dir, { recursive: true, force: true }); }
    });
  }
});
