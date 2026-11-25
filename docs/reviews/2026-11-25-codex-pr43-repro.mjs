import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const snapshot = process.env.TEMPLE_PR43_DIR;
if (!snapshot) throw new Error('Set TEMPLE_PR43_DIR to an isolated checkout of PR #43 at 65b6379.');
const { start } = await import(pathToFileURL(path.join(snapshot, 'server/main.js')));
const { effective } = await import(pathToFileURL(path.join(snapshot, 'shared/settings.js')));

const dirs = [];
const dir = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-pr43-')); dirs.push(d); return d; };
const boot = async (data, extra = {}) => {
  const app = start({ QUIET: '1', PORT: '0', HOST: '127.0.0.1', DATA_DIR: data, ADMIN_PORT: 'off', ...extra });
  await new Promise((resolve) => app.server.once('listening', resolve));
  if (app.admin && !app.admin.listening) await new Promise((resolve) => app.admin.once('listening', resolve));
  return app;
};
try {
  {
    const data = dir();
    fs.writeFileSync(path.join(data, 'settings.json'), JSON.stringify({ 'near.k': 90 }));
    const expected = effective({ 'near.k': 90 });
    assert.equal(expected.values['near.k'], 60);
    const app = await boot(data);
    try {
      assert.ok(expected.problems['near.exit']);
      assert.equal(app.cfg['near.k'], 90);
      assert.equal(app.cfg['near.exit'], 70);
      console.log('REPRODUCED: effective() falls back to near.k=60, but start() reinstates invalid saved near.k=90 with near.exit=70.');
    } finally { await app.stop(); }
  }
  {
    const data = dir();
    fs.writeFileSync(path.join(data, 'settings.json'), JSON.stringify({ maxPerIp: 3 }));
    const app = await boot(data, { MAX_PER_IP: '20', ADMIN_PORT: '0', onSettingsSaved: () => {} });
    try {
      assert.equal(app.cfg.maxPerIp, 3);
      const port = app.admin.address().port;
      const response = await fetch(`http://127.0.0.1:${port}/api/settings`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Origin: `http://localhost:${port}` },
        body: JSON.stringify({ values: { maxPerIp: 10 } }),
      });
      assert.equal(response.status, 200);
      const saved = JSON.parse(fs.readFileSync(path.join(data, 'settings.json'), 'utf8'));
      assert.equal(Object.hasOwn(saved, 'maxPerIp'), false);
    } finally { await app.stop(); }
    const restarted = await boot(data, { MAX_PER_IP: '20' });
    try {
      assert.equal(restarted.cfg.maxPerIp, 20);
      console.log('REPRODUCED: explicitly saving maxPerIp=10 reports success, removes the override, and restarts with MAX_PER_IP=20.');
    } finally { await restarted.stop(); }
  }
} finally {
  for (const d of dirs) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
