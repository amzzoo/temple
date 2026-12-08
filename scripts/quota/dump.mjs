// 第一步：把本机会话记录里每个请求的用量读出来，存成 ~/.claude/quota/dump.json（只有统计字段）。
// node scripts/quota/dump.mjs [起始日期，默认 14 天前]
import fs from 'node:fs';
import path from 'node:path';
import { CLAUDE_DIR, DATA_DIR, readRequests } from './lib.mjs';

const since = process.argv[2] ? Date.parse(process.argv[2]) : Date.now() - 14 * 864e5;
if (Number.isNaN(since)) { console.error('起始日期看不懂：' + process.argv[2]); process.exit(1); }
const { requests, files } = readRequests(path.join(CLAUDE_DIR, 'projects'), since);
fs.mkdirSync(DATA_DIR, { recursive: true });
const out = path.join(DATA_DIR, 'dump.json');
fs.writeFileSync(out, JSON.stringify({ since, at: new Date().toISOString(), all: requests }));
console.log(`会话记录 ${files} 个档，${new Date(since).toISOString().slice(0, 10)} 起 ${requests.length} 个请求 → ${out}`);
