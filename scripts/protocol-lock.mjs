// 浏览器也用的规则档和 PROTOCOL 记在一起（#330，#144 D4）：改了这些档却没有加 PROTOCOL，旧页面不会被请去刷新，
// 会拿旧的地图、动作表、线上格式跟服务器对不上（CLAUDE.md「浏览器也用到的规则改了也要加 1」）。
// test/protocol-lock.test.js 照 test/protocol-lock.json 核对；确定这次改动相容（旧页面照旧对得上）才执行这支程序更新记录：
//   node scripts/protocol-lock.mjs "为什么相容"
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FILES = ['shared/rules.js', 'shared/room.js', 'shared/wire.js', 'shared/world.js', 'shared/crowd.js', 'shared/lectures.js', 'shared/cushions.js', 'shared/monks.js', 'shared/garden.js', 'shared/sweep.js', 'shared/bricks.js', 'shared/bamboo.js', 'shared/land.js', 'shared/sumeru.js', 'shared/trayastrimsa.js', 'shared/yama.js', 'shared/naga.js', 'shared/jeta.js', 'shared/tushita.js', 'shared/gijjhakuta.js', 'shared/foguang.js', 'shared/samye.js', 'shared/vimalakirti.js', 'shared/jingshansong.js', 'shared/nirmanarati.js', 'shared/paranirmita.js', 'shared/vaidurya.js', 'shared/mogao.js', 'shared/songyue.js', 'shared/sanchi.js', 'shared/ajanta.js', 'shared/toshodaiji.js', 'shared/borobudur.js', 'shared/thaiforest.js'];
export const LOCK = path.join(ROOT, 'test/protocol-lock.json');
// 换行一律当 \n：Windows 的工作目录（core.autocrlf）不算改动
export const digest = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex');
export const protocolOf = () => Number(/export const PROTOCOL = (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'shared/rules.js'), 'utf8'))[1]);

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const why = process.argv.slice(2).join(' ').trim();
  const old = fs.existsSync(LOCK) ? JSON.parse(fs.readFileSync(LOCK, 'utf8')) : null;
  const protocol = protocolOf();
  if (old && old.protocol === protocol && !why) { console.error('PROTOCOL 没变：要写一句为什么这次相容，例如 node scripts/protocol-lock.mjs "只改注释"'); process.exit(2); }
  const files = Object.fromEntries(FILES.map((f) => [f, digest(f)]));
  fs.writeFileSync(LOCK, JSON.stringify({ protocol, why: why || `PROTOCOL ${protocol}`, files }, null, 2) + '\n');
  console.log(`已更新 ${path.relative(ROOT, LOCK)}：PROTOCOL ${protocol}`);
}
