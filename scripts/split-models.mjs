// 山水、经景的模型拆成一个构件一个档（#676、#693），格式不变（每档只有一个构件，画面照旧用 unpack 读）。走到哪里只下载那里用到的构件。
//   art/sutra.bin    → public/models/sutra-<构件>.bin
//   art/jingshan.bin → public/models/land-<构件>.bin，另外写 public/scene3d/land-list.js（每个构件在哪里、多大，画面照它决定先载什么）
// scripts/build-land.mjs 做完模型会自己跑；单独跑：node scripts/split-models.mjs [land] [sutra]（不写就两个都做）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = { land: 'art/jingshan.bin', sutra: 'art/sutra.bin' };

export function split(buf) {
  const n = buf.readUInt32LE(0), out = new Map();
  let at = 4 + n;
  for (const row of JSON.parse(buf.subarray(4, 4 + n).toString('utf8'))) {
    const size = row[5] * 10 + row[6] * 4, head = Buffer.from(JSON.stringify([row])), len = Buffer.alloc(4);
    if (!/^[A-Za-z0-9_-]+$/.test(row[0]) || out.has(row[0])) throw new Error('构件名字不能当档名：' + row[0]);
    len.writeUInt32LE(head.length);
    out.set(row[0], Buffer.concat([len, head, buf.subarray(at, at + size)])); at += size;
  }
  if (at !== buf.length) throw new Error('模型档长度不对');
  if (new Set([...out.keys()].map((k) => k.toLowerCase())).size !== out.size) throw new Error('只差大小写的名字，在 Windows、Mac 上会互相覆盖');
  return out;
}

// 每个构件：[原点 x, 最小 x, y, z, 最大 x, y, z]，单位米，往外取到厘米
export function landList(parts) {
  const rows = [...parts].map(([name, b]) => {
    const n = b.readUInt32LE(0), [[, x, y, z, unit, nv]] = JSON.parse(b.subarray(4, 4 + n).toString('utf8'));
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < nv; i++) for (let j = 0; j < 3; j++) {
      const v = b.readInt16LE(4 + n + i * 10 + j * 2) * unit + [x, y, z][j];
      lo[j] = Math.min(lo[j], v); hi[j] = Math.max(hi[j], v);
    }
    return `  ${JSON.stringify(name)}: ${JSON.stringify([x, ...lo.map((v) => Math.floor(v * 100) / 100), ...hi.map((v) => Math.ceil(v * 100) / 100)])},`;
  });
  return `// 由 scripts/split-models.mjs 照 art/jingshan.bin 生成，不要手改。构件：[原点 x, 最小 x, y, z, 最大 x, y, z]，单位米\nexport const LAND = {\n${rows.join('\n')}\n};\n`;
}

export function writeModels(...kinds) {
  const dir = path.join(root, 'public/models');
  for (const kind of kinds) {
    const parts = split(fs.readFileSync(path.join(root, SOURCE[kind])));
    for (const f of fs.readdirSync(dir)) if (f.startsWith(kind + '-') && f.endsWith('.bin')) fs.unlinkSync(path.join(dir, f));
    for (const [k, b] of parts) fs.writeFileSync(path.join(dir, `${kind}-${k}.bin`), b);
    if (kind === 'land') fs.writeFileSync(path.join(root, 'public/scene3d/land-list.js'), landList(parts));
    console.log(`${kind} 拆成 ${parts.size} 个档`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const kinds = process.argv.slice(2);
  if (kinds.some((k) => !SOURCE[k])) throw new Error('只认得 land、sutra');
  writeModels(...(kinds.length ? kinds : Object.keys(SOURCE)));
}
