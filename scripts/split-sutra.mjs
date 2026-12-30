// 经景模型拆成一个构件一个档（#676）：scripts/sutra.py 做出 art/sutra.bin（全部构件）以后跑这支，
// 做出 public/models/sutra-<构件>.bin，格式不变（每档只有一个构件，画面照旧用 unpack 读）。看一景只下载它用到的构件，共用的不重复下载。
//   node scripts/split-sutra.mjs [来源 bin]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function split(buf) {
  const n = buf.readUInt32LE(0), out = new Map();
  let at = 4 + n;
  for (const row of JSON.parse(buf.subarray(4, 4 + n).toString('utf8'))) {
    const size = row[5] * 10 + row[6] * 4, head = Buffer.from(JSON.stringify([row])), len = Buffer.alloc(4);
    if (!/^[A-Za-z0-9]+$/.test(row[0]) || out.has(row[0])) throw new Error('构件名字不能当档名：' + row[0]);
    len.writeUInt32LE(head.length);
    out.set(row[0], Buffer.concat([len, head, buf.subarray(at, at + size)])); at += size;
  }
  if (at !== buf.length) throw new Error('模型档长度不对');
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(root, 'public/models');
  const parts = split(fs.readFileSync(process.argv[2] || path.join(root, 'art/sutra.bin')));
  if (new Set([...parts.keys()].map((k) => k.toLowerCase())).size !== parts.size) throw new Error('只差大小写的名字，在 Windows、Mac 上会互相覆盖');
  for (const f of fs.readdirSync(dir)) if (/^sutra-.*\.bin$/.test(f)) fs.unlinkSync(path.join(dir, f));
  for (const [k, b] of parts) fs.writeFileSync(path.join(dir, `sutra-${k}.bin`), b);
  console.log(`拆成 ${parts.size} 个档`);
}
