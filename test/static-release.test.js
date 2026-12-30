import './_static-cache.js'; // 起服务器的共用压好的静态档
import './_posix-shell.js'; // Windows 的 PowerShell 里也找得到 bash（Git for Windows 自带的）
// 纯前端免重启（#329，#144 D2，#315 更正 1–2）：Nginx 直接给的静态发布
// - 照路由表做（一份清单）、照内容的前缀、首页指到前缀、几何清单和 Node 给的一样、表外的档不发布
// - Nginx 设定：每个静态 location 带和 Node 一样的安全标头（HTTPS 时还有 HSTS），动态路径照旧给 Node
// - 部署脚本：只改 public/ 不重启（讲经除外）、切换前做好静态发布、旧前缀有界
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import net from 'node:net';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildStatic, brOf, brQuality, prefixOf, rewriteIndex } from '../scripts/build-static.mjs';
import { staticRoutes, staticFiles, SECURITY, TYPES, MODEL_FILE } from '../server/static-routes.js';
import { loadGeometryArchive } from '../server/geometry-archive.js';
import { start } from '../server/main.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const walk = (dir) => fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => fs.statSync(path.join(dir, f)).isFile()).map((f) => '/' + f.split(path.sep).join('/')).sort();
// 发布目录的样子：只要 public/ 和 shared/（build-static 只读这两个）；server/ 放一个档，用来证明只改服务器不换前缀
function release(dir) {
  for (const d of ['public', 'shared']) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true });
  fs.mkdirSync(path.join(dir, 'server'), { recursive: true }); fs.writeFileSync(path.join(dir, 'server/main.js'), '// a');
  return dir;
}

// 这个仓库的静态发布整份只做一次，下面几项都读它、不改它。brotli 用质量 5：整份压到部署用的 11 在 GitHub 上要一分多钟。
// 「解开一样、比 .gz 小、VAT 小一半以上」对 5 都成立，更高的只会更小；部署用的质量和它压出来的，另有一项测（见「部署用的 brotli 质量」）
const FAST = { quality: () => 5 };
let whole = null;
const built = () => { if (!whole) { const out = tmp('js-static-'); whole = { out }; whole.prefix = buildStatic(ROOT, out, FAST).prefix; } return whole; };
after(() => { if (whole) fs.rmSync(whole.out, { recursive: true, force: true }); });

test('#329 静态发布：路由表里的每个档都在（前缀和不带前缀两份），表外的不发布，.gz 解开一样', () => {
  const { out, prefix } = built();
  assert.match(prefix, /^[0-9a-f]{16}$/);
  assert.equal(fs.readFileSync(path.join(out, 'PREFIX'), 'utf8').trim(), prefix);
  const files = staticFiles(ROOT), urls = [...files.keys()].filter((u) => u !== '/').sort();
  const r = path.join(out, 'r', prefix), live = path.join(out, 'live');
  for (const dir of [r, live]) {
    const got = walk(dir);
    assert.deepEqual(got.filter((f) => !/\.(gz|br)$/.test(f)), urls, '只有路由表里的档');
    for (const f of got.filter((f) => f.endsWith('.br'))) { // brotli（#354）：解开一样，而且比 .gz 小
      const body = f === '/index.html.br' && dir === live ? fs.readFileSync(path.join(live, 'index.html')) : files.get(f.slice(0, -3)).body;
      assert.deepEqual(zlib.brotliDecompressSync(fs.readFileSync(path.join(dir, f))), body, f);
      const gz = path.join(dir, f.slice(0, -3) + '.gz');
      assert.ok(fs.existsSync(gz) && fs.statSync(path.join(dir, f)).size < fs.statSync(gz).size, f + ' 比 .gz 小');
    }
    for (const f of got.filter((f) => f.endsWith('.gz'))) {
      assert.ok(files.has(f.slice(0, -3)), f);
      const body = f === '/index.html.gz' && dir === live ? fs.readFileSync(path.join(live, 'index.html')) : files.get(f.slice(0, -3)).body;
      assert.deepEqual(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))), body, f);
    }
    for (const bad of ['/README.md', '/textures/README.md', '/lectures.json', '/models/README.md', '/scene3d/geometry-worker.js.map']) assert.ok(!got.includes(bad), bad);
    assert.ok(!got.some((f) => f.startsWith('/lecture-media/') || f.startsWith('/server/') || f.startsWith('/data/')), '讲经素材、服务器、存档不发布');
  }
  for (const u of urls) {
    assert.deepEqual(fs.readFileSync(path.join(r, u)), files.get(u).body, u);
    if (u !== '/index.html') assert.deepEqual(fs.readFileSync(path.join(live, u)), files.get(u).body, u);
  }
  assert.ok(fs.existsSync(path.join(r, 'app.js.gz')) && fs.existsSync(path.join(r, 'vendor/three.module.min.js.gz')), 'JS 预压给 gzip_static');
  assert.ok(!fs.existsSync(path.join(r, 'models/monk-color.jpg.gz')), '图片不压');
  assert.ok(!fs.existsSync(path.join(r, 'models/monk-color.jpg.br')), '图片不压（brotli 也是）');
  const vat = path.join(r, 'models/monk2-vat.bin');
  assert.ok(fs.statSync(vat + '.br').size < fs.statSync(vat + '.gz').size / 2, 'V4.1 的 VAT：brotli 比 gzip 小一半以上（#354：5.3 MB → 约 1.6 MB）');
});

test('部署用的 brotli 质量：超过 4 MB 用 10、其他 11；压出来的解开一样、比 .gz 小；测试共用的 .gz 和线上现压的一字不差', () => {
  assert.equal(brQuality(4e6), 11); assert.equal(brQuality(4e6 + 1), 10);
  const files = staticFiles(ROOT), level = (body, q) => zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: q, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: body.length } });
  for (const u of ['/index.html', '/app.js', '/go.js', '/shared/room.js', '/models/monk-first.bin']) {
    const { body, gz } = files.get(u), br = brOf(body, gz); // 不给质量，就是部署的做法
    assert.ok(br, u); assert.deepEqual(br, level(body, 11), u + ' 用的是 11');
    assert.deepEqual(zlib.brotliDecompressSync(br), body, u);
    assert.ok(br.length < gz.length && br.length <= level(body, 5).length, u + ' 比 .gz 小，也不比测试用的 5 大');
  }
  for (const [u, f] of files) if (f.gz && f.body.length < 4e5) assert.deepEqual(f.gz, zlib.gzipSync(f.body, { level: 9 }), u); // test/_static-cache.js 存的就是线上那种
});

test('#329 首页的相对网址都改成 /r/<P>/…，指到的档都在；表里没有的相对网址让部署失败', () => {
  const { out, prefix } = built();
  const src = read('public/index.html'), html = fs.readFileSync(path.join(out, 'live/index.html'), 'utf8');
  // 只看相对网址：带协议的外部链接（例如论坛 https://jingshan.discourse.group/，#313）、锚点照原样，不改写、不在静态档里
  const refs = (h) => [...h.matchAll(/\s(?:href|src)=["']([^"']*)["']/g)].map((m) => m[1]).filter((u) => !/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(u) && !(u.startsWith('/') && !u.startsWith('/r/')));
  assert.ok(refs(src).length >= 17, '现在 index.html 有 17 处以上的相对网址');
  assert.equal(refs(html).length, refs(src).length);
  for (const u of refs(html)) {
    assert.ok(u.startsWith(`/r/${prefix}/`), u);
    assert.ok(fs.existsSync(path.join(out, 'r', prefix, u.slice(`/r/${prefix}/`.length))), u);
  }
  assert.equal(html.replace(new RegExp(`/r/${prefix}/`, 'g'), ''), src, '只改网址，其他一个字不动');
  assert.throws(() => rewriteIndex('<script src="nope.js"></script>', 'p', () => false), /nope\.js/);
  assert.equal(rewriteIndex('<a href="https://x/a.js"></a><a href="/abs.js"></a><a href="#x"></a>', 'p', () => true), '<a href="https://x/a.js"></a><a href="/abs.js"></a><a href="#x"></a>');
});

test('#329 几何清单进静态发布：和 Node 给的、照配方档算的一样；每个档的内容和 Node 给的一样', async () => {
  const { out, prefix } = built(), data = tmp('js-data-');
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: data });
  await new Promise((r) => app.server.once('listening', r));
  try {
    const { version, worlds } = loadGeometryArchive(ROOT);
    const manifest = JSON.parse(fs.readFileSync(path.join(out, 'r', prefix, 'scene-data/manifest.json'), 'utf8'));
    assert.deepEqual(manifest, { version, worlds });
    const port = app.server.address().port;
    for (const u of [...staticFiles(ROOT).keys()].filter((u) => u !== '/' && u !== '/index.html')) {
      const res = await fetch(`http://127.0.0.1:${port}${u}`, { headers: { 'accept-encoding': 'identity' } });
      assert.equal(res.status, 200, u);
      assert.deepEqual(Buffer.from(await res.arrayBuffer()), fs.readFileSync(path.join(out, 'r', prefix, u)), u);
      const want = TYPES[path.extname(u)];
      assert.equal(res.headers.get('content-type'), want, `${u} 的类型和 Nginx 设定的一样`);
    }
  } finally { await app.stop(); fs.rmSync(data, { recursive: true, force: true }); }
});

test('#329 前缀照内容：同样的内容同一个前缀；只改服务器、讲经素材、README 不变；改了画面的档就变', () => {
  const root = tmp('js-rel-');
  try {
    const a = release(path.join(root, 'a'));
    const p0 = prefixOf(staticFiles(a));
    assert.equal(prefixOf(staticFiles(a)), p0, '算两次一样');
    assert.equal(buildStatic(a, undefined, FAST).prefix, p0);
    fs.writeFileSync(path.join(a, 'server/main.js'), '// b');
    fs.appendFileSync(path.join(a, 'public/textures/README.md'), '\nx');
    fs.mkdirSync(path.join(a, 'public/lecture-media'), { recursive: true }); fs.writeFileSync(path.join(a, 'public/lecture-media/x.mp3'), 'x');
    assert.equal(prefixOf(staticFiles(a)), p0, '对外给的档没变，前缀就不变');
    for (const f of ['public/app.js', 'shared/rules.js', 'public/scene3d/temple.js', 'public/index.html']) { // 一次只改一个档，验完改回去：不用每一项都把整个 public/ 再抄一份
      const file = path.join(a, f), was = fs.readFileSync(file);
      fs.appendFileSync(file, '\n// 改一行注释');
      assert.notEqual(prefixOf(staticFiles(a)), p0, f);
      fs.writeFileSync(file, was);
    }
    assert.equal(prefixOf(staticFiles(a)), p0, '都改回去，前缀也回来：上面每一次只差那一个档');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

// ---------- Nginx 设定 ----------
const setup = read('deploy/setup-ec2.sh');
// 照安装脚本的程序生成 location（和 write_site 一样换 HSTS），不是只比对字串
function render(tls) {
  const seg = /^STATIC_LOCATIONS=\$\(cat[\s\S]*?^LOCATIONS="\$WATCH_LOCATIONS\$LOCATIONS"$/m.exec(setup);
  assert.ok(seg, '找得到安装脚本里生成 location 的那一段');
  const hsts = tls ? `'add_header Strict-Transport-Security "max-age=31536000" always;'` : `''`;
  return execFileSync('bash', ['-c', `WS_PER_IP=1 WS_REQ_BURST=1 WATCH_REQ_BURST=1 LEASE_REQ_BURST=1\n${seg[0]}\nprintf %s "\${LOCATIONS//'#js-hsts#'/${hsts}}"`], { encoding: 'utf8' });
}
// 顶层的 location（算括号）：名字 → 内容
function blocks(conf) {
  const out = {}; let i = 0;
  for (const m of conf.matchAll(/^ {4}location ([^{]+?) \{/gm)) {
    if (m.index < i) continue;
    let depth = 0, j = m.index + m[0].length - 1;
    for (; j < conf.length; j++) { if (conf[j] === '{') depth++; else if (conf[j] === '}' && --depth === 0) break; }
    out[m[1]] = conf.slice(m.index, j + 1); i = j + 1;
  }
  return out;
}

test('#329 Nginx：每个静态 location 带和 Node 一样的安全标头，HTTPS 时也带 HSTS；类型和 Node 一样', () => {
  for (const tls of [false, true]) {
    const b = blocks(render(tls));
    for (const loc of ['^~ /r/', '/']) {
      const s = b[loc]; assert.ok(s, loc);
      for (const [k, v] of Object.entries(SECURITY)) assert.ok(s.includes(`add_header ${k} "${v}" always;`), `${loc} 缺 ${k}`);
      assert.equal(s.includes('add_header Strict-Transport-Security "max-age=31536000" always;'), tls, `${loc} 的 HSTS`);
      // from 是字面的 root 路径：写 $document_root 的话 Ubuntu 的 brotli_static 整个不给 .br（#354，开发机上量过）
      const root = s.match(/\n\s*root ([^;]+);/)[1];
      assert.ok(s.includes(`disable_symlinks on from=${root};`), `${loc} 的 disable_symlinks from 要和 root 一样`);
      assert.ok(!s.includes('from=$document_root'), `${loc} 不用变量`);
      assert.match(s, /autoindex off;/);
      assert.match(s, /gzip_static on;\n\s+brotli_static on;/, 'brotli_static 和 gzip_static 一起开（#354）');
      assert.match(s, /location ~ \\\.\(gz\|br\)\$ \{ return 404; \}/, '.gz、.br 不能直接拿');
      for (const [ext, type] of Object.entries(TYPES)) {
        const [mime, cs] = type.split('; charset=');
        assert.match(s, new RegExp(`^\\s*${mime.replace(/[+.]/g, '\\$&')} ${ext.slice(1)};$`, 'm'), `${loc} 的 ${ext}`);
        // text/html 本来就在 Nginx charset_types 的预设里（再写一次会警告 duplicate MIME type，#365），其他要明写
        if (cs && mime !== 'text/html') assert.match(s, new RegExp(`charset_types [^;]*\\b${mime.replace('/', '\\/')}\\b`), `${ext} 带 charset`);
      }
    }
    assert.match(b['^~ /r/'], /root \/opt\/jingshan\/static;/);
    assert.match(b['^~ /r/'], /Cache-Control "public, max-age=31536000, immutable";/);
    assert.match(b['^~ /r/'], /try_files \$uri @strip;/);
    assert.match(b['/'], /root \/opt\/jingshan\/current\/static\/live;/);
    assert.match(b['/'], /Cache-Control "no-cache";/);
    assert.match(b['/'], /try_files \$uri \$uri\/index\.html @node;/, '首页 / 也照静态发布给，不掉到 Node');
    assert.match(setup, /grep -qF "\/r\/\$static_prefix\/" <<<"\$smoke_home"/, '安装时就核对首页 / 指到这一版的前缀（#365）');
    // 动态的照旧给 Node：/ws、/watch.json、/watch/lease 不动；/health 不对外
    for (const loc of ['= /ws', '= /watch.json', '= /watch/lease']) assert.match(b[loc], /proxy_pass http:\/\/(?:127\.0\.0\.1:3000|jingshan_watch);/, loc);
    assert.match(b['= /health'], /return 404;/);
    assert.match(b['@node'], /proxy_pass http:\/\/127\.0\.0\.1:3000;/);
    // @strip：只有讲经（模块相对自己拿的）去掉前缀给 Node；其他拿不到的前缀档是 404，不改给别一版
    assert.match(b['@strip'], /rewrite \^\/r\/\[\^\/\]\+\(\/lectures\\\.json\|\/lecture-media\/\.\+\)\$ \$1 break;\n\s*rewrite \^ \/r\/ break;/);
    assert.ok(!/add_header/.test(b['@node'] + b['@strip']), '转给 Node 的带 Node 自己的标头，不重复');
    // 讲经素材（最大 120 MB）不先写进 Nginx 的暂存档：否则每个听众开始听，Node 就要马上送完整档（#496，第四十九次）
    for (const loc of ['@node', '@strip']) assert.match(b[loc], /proxy_max_temp_file_size 0;/, loc);
  }
});

test('#329 安装脚本：建好放前缀的目录（deploy 拥有）；HTTPS 的站点套 HSTS 版；入口检查查静态档的标头和表外 404', () => {
  assert.match(setup, /install -d -o deploy -g deploy -m 755 [^\n]*\/opt\/jingshan\/static \/opt\/jingshan\/static\/r/);
  assert.match(setup, /^\$tls_locations$/m);
  assert.match(setup, /server_name _;%s\\n\}\\n' "\$BACKLOG" "\$BACKLOG" "\$http_locations"/);
  for (const p of ['/server/main.js', '/.env', '/app.js.gz', '/app.js.br', '/textures/README.md']) assert.ok(setup.includes(p), p);
  assert.match(setup, /apt-get install -y nginx libnginx-mod-http-brotli-static /, '装 brotli_static 模组（#354）');
  assert.match(setup, /strict-transport-security/);
});

// ---------- 部署脚本 ----------
const deploy = read('deploy/jingshan-deploy.sh');
const fn = (name) => { const m = new RegExp(`^${name}\\(\\) \\{[\\s\\S]*?^\\}`, 'm').exec(deploy); assert.ok(m, name); return m[0]; };
const sh = (body, ...args) => { try { return execFileSync('bash', ['-c', body, 'x', ...args], { encoding: 'utf8' }); } catch { return null; } };

test('#329 两个部署脚本的语法', () => {
  for (const f of ['deploy/jingshan-deploy.sh', 'deploy/setup-ec2.sh']) execFileSync('bash', ['-n', path.join(ROOT, f)]);
});

test('#329 Nginx 直接给静态档时：只改 public/ 不重启（讲经节目单、素材除外）；没装时照 #328', () => {
  const root = tmp('js-deploy-');
  const put = (dir, files) => { for (const [f, body] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), body); } return dir; };
  const same = (a, b, s) => sh(`${fn('same_runtime')}\nsame_runtime "$1" "$2" "$3"`, a, b, s) !== null;
  try {
    const base = { 'server/main.js': 'a', 'shared/rules.js': 'b', 'public/app.js': 'c', 'public/lectures.json': '{}', 'public/lecture-media/x.json': 'd', 'package.json': '{}', 'package-lock.json': '{}' };
    const A = put(path.join(root, 'a'), base);
    for (const [f, staticOk] of [['public/app.js', true], ['public/scene3d/temple.js', true], ['public/index.html', true], ['public/lectures.json', false], ['public/lecture-media/x.json', false], ['shared/rules.js', false], ['server/main.js', false]]) {
      const C = put(path.join(root, 'c' + f.replace(/\W/g, '_')), { ...base, [f]: 'z' });
      assert.equal(same(A, C, 'static'), staticOk, `Nginx 直接给：${f}`);
      assert.equal(same(A, C, ''), false, `没装：${f}`);
    }
    const site = path.join(root, 'site');
    fs.writeFileSync(site, 'location / { proxy_pass http://127.0.0.1:3000; }');
    const on = () => sh(`BASE=/opt/jingshan\n${fn('nginx_static')}\nnginx_static "$1"`, site) !== null;
    assert.equal(on(), false, '旧的站点设定');
    fs.writeFileSync(site, render(false));
    assert.equal(on(), true, '新的站点设定');
    assert.equal(sh(`BASE=/opt/jingshan\n${fn('nginx_static')}\nnginx_static "$1"`, path.join(root, 'none')), null, '没有站点设定');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('#329 部署顺序：切换前做好静态发布、放进共用的前缀目录；健康检查后比对标头，不一致就回滚', () => {
  const i = (s) => { const n = deploy.indexOf(s); assert.ok(n >= 0, s); return n; };
  assert.ok(i('npm ci') < i('node scripts/build-static.mjs "$NEW"'));
  assert.ok(i('node scripts/build-static.mjs "$NEW"') < i('cp -al -- "$NEW/static/r/$PREFIX"'));
  assert.ok(i('mv -T -- "$STORE/.$PREFIX.tmp" "$STORE/$PREFIX"') < i('phase=switching'));
  assert.ok(i('healthy "$(basename "$NEW")"') < i('static_parity "$PREFIX"') && i('static_parity "$PREFIX"') < i('phase=committed'), '比对失败时还在 switching，会回滚');
  assert.match(deploy, /same_runtime "\$NEW" "\$RUNDIR" "\$STATIC"/);
  // 比对的是同一组标头：大小写、\r、顺序不影响；少一个、值不同都算不一样
  const norm = (h) => sh(`${fn('sec_headers')}\nprintf '%s' "$1" | sec_headers`, h);
  const node = 'HTTP/1.1 200 OK\r\n' + Object.entries(SECURITY).map(([k, v]) => `${k}: ${v}\r\n`).join('') + 'ETag: "x"\r\n';
  const ngx = 'HTTP/2 200\r\n' + Object.entries(SECURITY).reverse().map(([k, v]) => `${k.toLowerCase()}: ${v}\r\n`).join('') + 'cache-control: no-cache\r\n';
  assert.equal(norm(node), norm(ngx));
  assert.equal(norm(node).trim().split('\n').length, 3);
  assert.notEqual(norm(node), norm(ngx.replace("frame-ancestors 'none'", "frame-ancestors *")));
  assert.notEqual(norm(node), norm(ngx.replace(/referrer-policy[^\n]*\n/, '')));
});

test('#329 旧前缀有界：一定留着的（这一版、上一版、进程那一版）以外，照时间留最近 6 个', () => {
  const store = tmp('js-store-');
  try {
    const names = Array.from({ length: 12 }, (_, k) => k.toString(16).padStart(16, '0'));
    names.forEach((n, k) => { fs.mkdirSync(path.join(store, n)); const t = new Date(Date.UTC(2026, 0, 1, 0, k)); fs.utimesSync(path.join(store, n), t, t); });
    fs.mkdirSync(path.join(store, '.tmpx.tmp'));
    assert.notEqual(sh(`${fn('prune_prefixes')}\nprune_prefixes "$1" "$2"`, store, `${names[0]} ${names[1]}`), null);
    const left = fs.readdirSync(store).sort();
    assert.deepEqual(left, ['.tmpx.tmp', names[0], names[1], ...names.slice(6)].sort());
  } finally { fs.rmSync(store, { recursive: true, force: true }); }
});

test('#329 路由表只有一份：Node 照它给，表外的 404', async () => {
  const dir = tmp('js-data-');
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: dir });
  await new Promise((r) => app.server.once('listening', r));
  try {
    const port = app.server.address().port;
    assert.ok(!/const ROUTES = \{/.test(read('server/main.js')), 'main.js 不再自己列一份');
    for (const u of Object.keys(staticRoutes(ROOT)).slice(0, 5)) assert.equal((await fetch(`http://127.0.0.1:${port}${u}`)).status, 200, u);
    for (const u of ['/server/main.js', '/.env', '/README.md', '/textures/README.md', '/app.js.gz', '/r/0000000000000000/app.js']) {
      const r = await fetch(`http://127.0.0.1:${port}${u}`);
      assert.equal(r.status, 404, u);
      assert.equal(r.headers.get('content-security-policy'), SECURITY['Content-Security-Policy'], `${u} 的 404 也带安全标头`);
    }
  } finally { await app.stop(); fs.rmSync(dir, { recursive: true, force: true }); }
});

// ---------- 真的 Nginx（机器上有 nginx 才跑；没有就跳过，安装脚本的 nginx -t 和入口检查照样会查） ----------
const hasNginx = (() => { try { execFileSync('nginx', ['-v'], { stdio: 'ignore' }); return true; } catch { return false; } })();
test('#329 真的 Nginx：照安装脚本的 location 给静态档，标头和 Node 一样，换 current 不用 reload 就生效', { skip: !hasNginx && '这台机器没有 nginx' }, async () => {
  const base = tmp('js-ngx-'), data = tmp('js-data-');
  const app = start({ ADMIN_PORT: 'off', PORT: '0', HOST: '127.0.0.1', QUIET: '1', DATA_DIR: data });
  await new Promise((r) => app.server.once('listening', r));
  let ngx;
  try {
    const nodePort = app.server.address().port;
    const free = await new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
    // 两个版本：a 是现在的档，b 的 app.js 多一行注释（纯前端的更新）
    const relA = path.join(base, 'releases/a'), relB = release(path.join(base, 'releases/b'));
    const pA = built().prefix;
    fs.cpSync(built().out, path.join(relA, 'static'), { recursive: true });
    fs.appendFileSync(path.join(relB, 'public/app.js'), '\n// 纯前端的更新\n');
    const { prefix: pB } = buildStatic(relB, undefined, FAST);
    assert.notEqual(pA, pB);
    for (const [rel, p] of [[relA, pA], [relB, pB]]) fs.cpSync(path.join(rel, 'static/r', p), path.join(base, 'static/r', p), { recursive: true });
    fs.symlinkSync(relA, path.join(base, 'current'));
    // brotli_static（#354）：机器上有模组就载入（安装脚本装的是 libnginx-mod-http-brotli-static），没有就拿掉那一行，其他照测
    const brMod = '/usr/lib/nginx/modules/ngx_http_brotli_static_module.so', hasBr = fs.existsSync(brMod);
    let locs = render(false).replaceAll('/opt/jingshan/', base + '/').replaceAll('127.0.0.1:3000', '127.0.0.1:' + nodePort);
    if (!hasBr) locs = locs.replace(/\n\s*brotli_static on;[^\n]*/g, '');
    const conf = path.join(base, 'nginx.conf');
    const zones = ['js_dynamic', 'js_asset', 'js_watch_req', 'js_lease_req', 'js_ws_req'].map((z) => `limit_req_zone $binary_remote_addr zone=${z}:1m rate=10000r/s;`).join('\n  ');
    fs.writeFileSync(conf, `${hasBr ? `load_module ${brMod};\n` : ''}pid ${base}/nginx.pid; error_log ${base}/error.log; events {}
http {
  access_log off; client_body_temp_path ${base}/t1; proxy_temp_path ${base}/t2; fastcgi_temp_path ${base}/t3; uwsgi_temp_path ${base}/t4; scgi_temp_path ${base}/t5;
  map $http_upgrade $connection_upgrade { default upgrade; '' close; }
  limit_conn_zone $binary_remote_addr zone=js_conn:1m;
  ${zones}
  proxy_cache_path ${base}/cache keys_zone=js_watch:1m;
  upstream jingshan_watch { server 127.0.0.1:${nodePort}; }
  server { listen 127.0.0.1:${free};${locs}
  }
}
`);
    execFileSync('nginx', ['-t', '-q', '-e', path.join(base, 'error.log'), '-p', base, '-c', conf], { stdio: 'pipe' });
    ngx = spawn('nginx', ['-e', path.join(base, 'error.log'), '-p', base, '-c', conf, '-g', 'daemon off;'], { stdio: 'ignore' });
    const url = `http://127.0.0.1:${free}`;
    for (let i = 0; i < 50; i++) { try { await fetch(url + '/app.js'); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
    const sec = (h) => Object.keys(SECURITY).map((k) => h.get(k));
    for (const [p, np] of [['/', '/'], ['/app.js', '/app.js'], [`/r/${pA}/app.js`, '/app.js'], [`/r/${pA}/scene-data/manifest.json`, '/scene-data/manifest.json'], [`/r/${pA}/models/monk-color.jpg`, '/models/monk-color.jpg']]) {
      const a = await fetch(url + p), b = await fetch(`http://127.0.0.1:${nodePort}${np}`);
      assert.equal(a.status, 200, p);
      assert.deepEqual(sec(a.headers), sec(b.headers), `${p} 的安全标头`);
      assert.equal(a.headers.get('content-type'), b.headers.get('content-type'), `${p} 的类型`);
    }
    assert.match((await fetch(`${url}/r/${pA}/app.js`)).headers.get('cache-control'), /immutable/);
    assert.equal((await fetch(url + '/app.js')).headers.get('cache-control'), 'no-cache');
    assert.match(await (await fetch(url + '/')).text(), new RegExp(`/r/${pA}/app\\.js`));
    assert.equal((await fetch(`${url}/r/${pA}/lectures.json`)).status, 200, '讲经节目单去掉前缀给 Node');
    if (hasBr) { // #354：能收 br 的给部署时压好的 .br，只收 gzip 的照旧 .gz
      const res = await fetch(`${url}/r/${pA}/app.js`, { headers: { 'Accept-Encoding': 'br' } });
      assert.equal(res.headers.get('content-encoding'), 'br');
      assert.equal(await res.text(), read('public/app.js'));
      assert.equal((await fetch(`${url}/r/${pA}/app.js`, { headers: { 'Accept-Encoding': 'gzip' } })).headers.get('content-encoding'), 'gzip');
    }
    for (const p of ['/server/main.js', '/.env', '/app.js.gz', '/app.js.br', `/r/${pA}/app.js.gz`, `/r/${pA}/app.js.br`, '/textures/README.md', '/r/0000000000000000/app.js', `/r/${pA}/server/main.js`, '/scene3d/']) {
      const res = await fetch(url + p);
      assert.ok(res.status === 404 || (p.endsWith('/') && res.status === 403), `${p} → ${res.status}`);
      if (res.status === 404) assert.equal(res.headers.get('content-security-policy'), SECURITY['Content-Security-Policy'], `${p} 的 404 也带 CSP`);
    }
    // 换 current（部署脚本做的事），不 reload：新开的页面马上指到新前缀，旧前缀的档照旧拿得到
    fs.symlinkSync(relB, path.join(base, 'current.tmp')); fs.renameSync(path.join(base, 'current.tmp'), path.join(base, 'current'));
    assert.match(await (await fetch(url + '/')).text(), new RegExp(`/r/${pB}/app\\.js`));
    assert.match(await (await fetch(url + '/app.js')).text(), /纯前端的更新/);
    assert.equal((await fetch(`${url}/r/${pA}/app.js`)).status, 200);
    // root 以下的符号链接不跟
    fs.symlinkSync('/etc/hostname', path.join(relB, 'static/live/leak.js'));
    assert.notEqual((await fetch(url + '/leak.js')).status, 200);
  } finally {
    ngx?.kill(); await app.stop();
    fs.rmSync(base, { recursive: true, force: true }); fs.rmSync(data, { recursive: true, force: true });
  }
});

test('扫地、上香的动作资料（temple-front#143）：只给三个确切的档名；没有这个文件夹也不出错', () => {
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'court-'));
  try {
    for (const d of ['public/models', 'public/textures', 'public/scene3d']) fs.mkdirSync(path.join(r, d), { recursive: true });
    assert.ok(!Object.keys(staticRoutes(r)).some((u) => u.startsWith('/court/')));
    fs.mkdirSync(path.join(r, 'public/court'));
    for (const f of ['actions.json', 'sweep.bin', 'incense.bin', 'evil.bin', 'README.md']) fs.writeFileSync(path.join(r, 'public/court', f), 'x');
    assert.deepEqual(Object.keys(staticRoutes(r)).filter((u) => u.startsWith('/court/')).sort(), ['/court/actions.json', '/court/incense.bin', '/court/sweep.bin']);
  } finally { fs.rmSync(r, { recursive: true, force: true }); }
});
test('public/models 里的人物资料（两种人物，#354）每一个都有路由：少了一个线上就是 404、那种人物画不出来', () => {
  const root = path.resolve(import.meta.dirname, '..'), routes = staticRoutes(root);
  const files = fs.readdirSync(path.join(root, 'public/models')).filter((f) => /^monk\d*-.+\.(?:bin|jpg|png|webp)$/.test(f));
  assert.ok(files.some((f) => f.startsWith('monk2-')), '有 V4.1 的资料');
  for (const f of files) assert.equal(routes[`/models/${f}`], `public/models/${f}`, f);
});

test('一半解析度的远景图集（#481）也有路由；名字随便的档照旧不放出去', () => {
  for (const f of ['monk-impostor-atlas-half.webp', 'monk2-impostor-atlas-half.webp']) assert.ok(MODEL_FILE.test(f), f);
  for (const f of ['monk-impostor-atlas-x.webp', 'monk-impostor-atlas-half.webp.bak', 'monk-secret.txt']) assert.ok(!MODEL_FILE.test(f), f);
});

test('#111 双佛 GLB：只有 plaza-buddha.glb、background-buddha.glb 有路由，类型 model/gltf-binary；别的 .glb 没有路由（404）', () => {
  for (const f of ['plaza-buddha.glb', 'background-buddha.glb']) assert.ok(MODEL_FILE.test(f), f);
  for (const f of ['evil.glb', 'plaza-buddha.glb.bak', 'x-plaza-buddha.glb', 'monk-vat.glb', 'background-buddha.gltf', 'plaza-buddha.GLB']) assert.ok(!MODEL_FILE.test(f), f);
  assert.equal(TYPES['.glb'], 'model/gltf-binary');
  const r = fs.mkdtempSync(path.join(os.tmpdir(), 'js-glb-'));
  try {
    for (const d of ['public/models', 'public/textures', 'public/scene3d']) fs.mkdirSync(path.join(r, d), { recursive: true });
    for (const f of ['plaza-buddha.glb', 'background-buddha.glb', 'evil.glb', 'monk-vat.bin']) fs.writeFileSync(path.join(r, 'public/models', f), 'x');
    const routes = staticRoutes(r);
    assert.equal(routes['/models/plaza-buddha.glb'], 'public/models/plaza-buddha.glb');
    assert.equal(routes['/models/background-buddha.glb'], 'public/models/background-buddha.glb');
    assert.equal(routes['/models/evil.glb'], undefined, '别的 .glb 没有路由，Node 和 Nginx 都回 404');
    assert.equal(routes['/models/monk-vat.bin'], 'public/models/monk-vat.bin', '原来的人物资料照旧');
  } finally { fs.rmSync(r, { recursive: true, force: true }); }
});

// 配方档（含 shared/world.js）改了没重建，服务器就整份不用预算好的几何、每个访客在浏览器里现算，而且没有别的测试会报（#407、temple-front#143）
test('预先算好的几何和配方档是同一版：整份用得上', () => {
  const { worlds, assets } = loadGeometryArchive(fileURLToPath(new URL('..', import.meta.url)));
  assert.ok(Object.keys(worlds).length > 0 && assets.size > 0, '几何失效了：跑 node scripts/prebuild-scene-geometry.mjs，把 public/scene-data 一起提交');
});
