// #446：上下文清空以后（auto-clear.mjs 自动清，或有人按 /clear）马上把会话叫起来接续。SessionStart（matcher clear）的 asyncRewake hook。
// 登记里有 clear 的 job 才做；没登记、没开 clear 的会话什么都不做。2026-12-02 在一次性会话实测：清空后 exit 2 的话会马上送进会话（#446 7357049893）。
// 清空会停掉会话里的后台命令（监看、闹钟），所以接续的话要它照交接档重开。
import fs from 'node:fs';
import path from 'node:path';
import { resolve, HOME } from './resolve.mjs';

let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch {}
const r = resolve(input);
const cfg = r && JSON.parse(fs.readFileSync(path.join(HOME(), 'config.json'), 'utf8')).jobs?.[r.job]?.clear;
if (!r || !cfg) process.exit(0);
const msg = cfg.boot || `上下文刚清空（安全断点自动清，或有人按了 /clear）。先读交接档 ${cfg.handoff || '（没登记）'} 和待办档 ${r.todo}，` +
  '照交接重开监看、闹钟这些后台命令（清空时停掉了），然后接着做；没有能做的事就照待办档等。不要停下来问。';
fs.appendFileSync(path.join(r.dir, 'clear.log'), `${new Date().toISOString()} boot job=${r.job} session=${input.session_id || '?'} source=${input.source || '?'}\n`);
setTimeout(() => { process.stderr.write(msg); process.exit(2); }, Number(process.env.BOOT_DELAY_MS || 2000));
