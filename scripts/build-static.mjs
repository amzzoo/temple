// 静山寺 · 部署时做出 Nginx 直接给的静态发布（#329，#144 D2，#315 更正 1–2）
//   node scripts/build-static.mjs <发布目录> [输出目录，默认 <发布目录>/static]
// 在服务器上、npm ci 之后、切换 current 之前执行（deploy/jingshan-deploy.sh）。
//
// 做出来的：
//   static/PREFIX          这一版的前缀 P（照内容算，见 prefixOf）
//   static/r/<P>/…         照网址放的每个档（server/static-routes.js 的表 + 几何清单与预算好的几何），可以压缩的另有 .gz（Nginx gzip_static）
//                          网址不可变：Nginx 给一年的 immutable 快取；部署脚本把它搬进 /opt/jingshan/static/r/<P>，留有界的几个旧前缀
//   static/live/…          同样的档、不带前缀（旧页面、直接打网址的人）；live/index.html 里的相对网址改成 /r/<P>/…，
//                          入口指到哪个前缀，整张模块图和晚载入的资源（import.meta.url 相对的）就都在那个前缀下，不会新旧混版
//
// 只把档当资料读，不执行 public/ 的程序（#317，test/boundary.test.js）。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { staticFiles } from '../server/static-routes.js';

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
// 网址只能是这几种字元、不能有 . / .. 段：照网址写档，不会写到输出目录外面
const SAFE = /^\/(?:[A-Za-z0-9_-][A-Za-z0-9._-]*\/)*[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

// 前缀 P = 对外给的档（网址 + 内容）的杂凑。内容一样前缀就一样：只改服务器的部署不让访客的快取作废（#315 更正 1）
export function prefixOf(files) {
  const list = [...files].filter(([url]) => url !== '/').map(([url, f]) => [url, sha(f.body)]).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return sha(JSON.stringify(list)).slice(0, 16);
}

// index.html 里的相对网址（href / src）改成 /r/<P>/…。CSP 是 base-uri 'none'，不能用 <base>。
// 相对网址指到表里没有的档就报错（部署失败），不会留下一个拿不到的网址
export function rewriteIndex(html, prefix, has) {
  return html.replace(/(\s(?:href|src)=)(["'])([^"']*)\2/g, (all, attr, q, url) => {
    if (!url || /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(url)) return all; // 绝对、带协议、锚点：不动
    const p = new URL(url, 'http://x/').pathname;
    if (!has(p)) throw new Error(`index.html 的 ${url} 不在静态路由表里`);
    return `${attr}${q}/r/${prefix}${p}${q}`;
  });
}

function put(dir, url, body) {
  if (!SAFE.test(url)) throw new Error(`不安全的网址：${url}`);
  const file = path.join(dir, ...url.slice(1).split('/'));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body, { flag: 'wx', mode: 0o644 });
  return file;
}
// live 和 r/<P> 内容一样的档用硬连结，不多占磁碟（连结不了就复制）
function link(from, dir, url) {
  const file = path.join(dir, ...url.slice(1).split('/'));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try { fs.linkSync(from, file); } catch { fs.copyFileSync(from, file, fs.constants.COPYFILE_EXCL); }
}
const gzOf = (body) => { const gz = body.length > 1024 ? zlib.gzipSync(body, { level: 9 }) : null; return gz && gz.length < body.length ? gz : null; };

export function buildStatic(root, out = path.join(root, 'static')) {
  const files = staticFiles(root);
  const prefix = prefixOf(files);
  fs.rmSync(out, { recursive: true, force: true });
  const r = path.join(out, 'r', prefix), live = path.join(out, 'live');
  fs.mkdirSync(r, { recursive: true }); fs.mkdirSync(live, { recursive: true });
  for (const [url, f] of files) {
    if (url === '/') continue; // 目录；首页是 /index.html
    const file = put(r, url, f.body);
    const gzFile = f.gz ? put(r, url + '.gz', f.gz) : null;
    if (url === '/index.html') continue;
    link(file, live, url);
    if (gzFile) link(gzFile, live, url + '.gz');
  }
  const index = Buffer.from(rewriteIndex(files.get('/index.html').body.toString('utf8'), prefix, (p) => p !== '/' && files.has(p)));
  put(live, '/index.html', index);
  const gz = gzOf(index); if (gz) put(live, '/index.html.gz', gz);
  fs.writeFileSync(path.join(out, 'PREFIX'), prefix + '\n', { mode: 0o644 });
  return { prefix, count: files.size - 1 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [root, out] = process.argv.slice(2);
  if (!root) { console.error('用法：node scripts/build-static.mjs <发布目录> [输出目录]'); process.exit(2); }
  const { prefix, count } = buildStatic(path.resolve(root), out && path.resolve(out));
  console.log(`静态发布：${count} 个档，前缀 /r/${prefix}/`);
}
