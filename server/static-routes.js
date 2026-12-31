// 静山寺 · 对外给的静态档：固定路由表（#329：一份清单，Node 和 Nginx 都照它）。
// Node（本机开发、测试，以及还没装 Nginx 直接给的机器）照它把档读进内存；
// scripts/build-static.mjs 照它在部署时做出 Nginx 直接给的静态发布（<release>/static/）。
// 只认精确路径：不在表里的就是 404（不会因为档在 public/ 里就给出去，例如 README、lecture-media）。
// 这个档只读档名、不执行 public/ 的程序（#317，test/boundary.test.js）。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { loadGeometryArchive } from './geometry-archive.js';

export const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.json': 'application/json' };
export const IMMUTABLE = 'public, max-age=31536000, immutable';
// 安全标头：Node 每个回应都带；Nginx 直接给的每个位置也一样带（deploy/setup-ec2.sh，部署时比对两边，#329）
export const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
};

// root = 发布目录（里面有 public/、shared/）。照片贴图照 public/textures/ 的档名列，所以要读目录
export const MODEL_FILE = /^(?:land-[A-Za-z0-9_-]+\.bin|sutra\.json|(?:sutra|sumeru)-[A-Za-z0-9]+\.bin|figure-[a-z]+\.(?:bin|webp)|bhikkhu-[a-z]+(?:-near)?\.bin|bhikkhu-[a-z]+(?:-near)?(?:-folds)?\.webp|monk\d*-(?:first\.(?:bin|webp)|acts\.bin|vat\.bin|uv\.bin|index\.bin|color\.jpg|impostor-atlas(?:-half)?\.(?:png|webp))|deerking-[a-z]+(?:-near)?\.(?:bin|webp)|plaza-buddha\.glb|background-buddha\.glb)$/; // 双佛（#111）：两个确切的档名，不收别的 .glb； // -half：一半解析度的远景图集（#481，前台画质选项）
const modelRoutes = (root) => Object.fromEntries(fs.readdirSync(path.join(root, 'public/models')).filter((f) => MODEL_FILE.test(f)).sort().map((f) => [`/models/${f}`, `public/models/${f}`]));
// 扫地、上香两个新动作的资料（temple-front#143）：只收这三个确切的档名；还没同步进来时没有这个文件夹，就没有路由
export const COURT_FILE = /^(?:actions\.json|(?:sweep|incense)\.bin)$/;
const courtRoutes = (root) => { const d = path.join(root, 'public/court'); return fs.existsSync(d) ? Object.fromEntries(fs.readdirSync(d).filter((f) => COURT_FILE.test(f)).sort().map((f) => [`/court/${f}`, `public/court/${f}`])) : {}; };
export function staticRoutes(root) {
  return {
    '/': 'public/index.html', '/index.html': 'public/index.html',
    '/app.js': 'public/app.js', '/go.js': 'public/go.js', '/audio.js': 'public/audio.js',
    '/i18n.js': 'public/i18n.js', '/demo.js': 'public/demo.js', '/walk.js': 'public/walk.js', '/conn.js': 'public/conn.js', '/watch.js': 'public/watch.js', '/httpwatch.js': 'public/httpwatch.js', '/cooldown.js': 'public/cooldown.js', '/reload-mark.js': 'public/reload-mark.js', '/hold.js': 'public/hold.js', '/edge.js': 'public/edge.js', '/steer.js': 'public/steer.js', '/commands.js': 'public/commands.js',
    '/manifest.webmanifest': 'public/manifest.webmanifest', '/icon.svg': 'public/icon.svg',
    '/shared/land.js': 'shared/land.js', '/shared/sumeru.js': 'shared/sumeru.js', '/shared/trayastrimsa.js': 'shared/trayastrimsa.js', '/shared/yama.js': 'shared/yama.js', '/shared/naga.js': 'shared/naga.js', '/shared/jeta.js': 'shared/jeta.js', '/shared/tushita.js': 'shared/tushita.js', '/shared/gijjhakuta.js': 'shared/gijjhakuta.js', '/shared/foguang.js': 'shared/foguang.js', '/shared/samye.js': 'shared/samye.js', '/shared/jingshansong.js': 'shared/jingshansong.js', '/shared/nirmanarati.js': 'shared/nirmanarati.js', '/shared/paranirmita.js': 'shared/paranirmita.js', '/shared/vaidurya.js': 'shared/vaidurya.js', '/shared/deerking.js': 'shared/deerking.js', '/shared/mogao.js': 'shared/mogao.js', '/shared/songyue.js': 'shared/songyue.js', '/shared/sanchi.js': 'shared/sanchi.js', '/shared/ajanta.js': 'shared/ajanta.js', '/shared/toshodaiji.js': 'shared/toshodaiji.js', '/shared/borobudur.js': 'shared/borobudur.js', '/shared/thaiforest.js': 'shared/thaiforest.js',
    '/shared/lectures.js': 'shared/lectures.js',
    '/lecture.js': 'public/lecture.js', '/scene3d/lecture.js': 'public/scene3d/lecture.js',
    '/shared/rules.js': 'shared/rules.js', '/shared/room.js': 'shared/room.js', '/shared/wire.js': 'shared/wire.js', '/shared/world.js': 'shared/world.js', '/shared/crowd.js': 'shared/crowd.js', '/shared/cushions.js': 'shared/cushions.js', '/shared/monks.js': 'shared/monks.js', '/shared/garden.js': 'shared/garden.js', '/shared/sweep.js': 'shared/sweep.js', '/shared/bricks.js': 'shared/bricks.js', '/shared/bamboo.js': 'shared/bamboo.js',
    '/scene3d/materials.js': 'public/scene3d/materials.js',
    '/scene3d/geometry-data.js': 'public/scene3d/geometry-data.js',
    '/scene3d/geometry-stream.js': 'public/scene3d/geometry-stream.js',
    '/scene3d/geometry-worker.js': 'public/scene3d/geometry-worker.js',
    '/scene3d/horizon.js': 'public/scene3d/horizon.js',
    '/scene3d/foliage.js': 'public/scene3d/foliage.js',
    '/scene3d/photo-textures.js': 'public/scene3d/photo-textures.js',
    '/scene3d/lighting.js': 'public/scene3d/lighting.js',
    '/scene3d/clouds.js': 'public/scene3d/clouds.js',
    '/scene3d/pbr-distance.js': 'public/scene3d/pbr-distance.js',
    // 照片贴图：只读 public/textures/ 里的档名列路由，不 import public/ 的程序（#317：public/ 来自公开仓库，服务器不执行它）
    ...Object.fromEntries(fs.readdirSync(path.join(root, 'public/textures')).filter((f) => /^[a-z0-9-]+\.webp$/.test(f)).map((f) => ['/textures/' + f, 'public/textures/' + f])),
    // 3D 画面的模组：一样照 public/scene3d/ 的档名列（只认小写字母、数字、连字号的 .js，不进子目录）。公开仓库加了新的模组，同步进来就有路由，
    // 不用另外改这张表（#366：同步 PR 只带 public/，表里没有的新档测试过不了、画面也载入不到）。这些档本来就在公开仓库里
    ...Object.fromEntries(fs.readdirSync(path.join(root, 'public/scene3d')).filter((f) => /^[a-z0-9-]+\.js$/.test(f)).map((f) => ['/scene3d/' + f, 'public/scene3d/' + f])),
    '/scene3d/effects-panel.js': 'public/scene3d/effects-panel.js',
    '/scene3d/terrain.js': 'public/scene3d/terrain.js',
    '/scene3d/monk-lod.js': 'public/scene3d/monk-lod.js',
    '/scene3d/render-test.js': 'public/scene3d/render-test.js',
    '/scene3d/monk-impostors.js': 'public/scene3d/monk-impostors.js',
    '/scene3d/monk-vat.js': 'public/scene3d/monk-vat.js', // 人物低模（#168）和它的资料
    ...courtRoutes(root),
    ...modelRoutes(root), // 人物资料：照 public/models 里实际有的档（monk、monk2 …；远景图集 png 或 webp 都可以，换格式时两边的同步先后都不会少档）
    '/scene3d/crowd.js': 'public/scene3d/crowd.js', '/scene3d/ground-tiling.js': 'public/scene3d/ground-tiling.js', '/scene3d/height.js': 'public/scene3d/height.js', '/scene3d/relief.js': 'public/scene3d/relief.js',
    '/scene3d/effects.js': 'public/scene3d/effects.js',
    '/scene3d/paving.js': 'public/scene3d/paving.js',
    '/scene3d/effects-config.js': 'public/scene3d/effects-config.js',
    '/scene3d/contact.js': 'public/scene3d/contact.js',
    '/scene3d/walls.js': 'public/scene3d/walls.js',
    '/scene3d/normal-map.js': 'public/scene3d/normal-map.js',
    '/scene3d/bevel.js': 'public/scene3d/bevel.js',
    '/scene3d/gravel.js': 'public/scene3d/gravel.js',
    '/scene3d/variation.js': 'public/scene3d/variation.js',
    '/scene3d/grass.js': 'public/scene3d/grass.js',
    '/scene3d/leaves.js': 'public/scene3d/leaves.js',
    '/scene3d/scatter.js': 'public/scene3d/scatter.js',
    // 3D 画面（#30）和 three.js
    '/scene3d/environment.js': 'public/scene3d/environment.js', '/scene3d/weather.js': 'public/scene3d/weather.js',
    '/scene3d/index.js': 'public/scene3d/index.js', '/scene3d/geom.js': 'public/scene3d/geom.js', '/scene3d/people.js': 'public/scene3d/people.js', '/scene3d/build.js': 'public/scene3d/build.js', '/scene3d/temple.js': 'public/scene3d/temple.js', '/scene3d/sky.js': 'public/scene3d/sky.js', '/scene3d/anim.js': 'public/scene3d/anim.js',
    '/vendor/three.module.min.js': 'public/vendor/three.module.min.js', '/vendor/three.core.min.js': 'public/vendor/three.core.min.js',
  };
}

// 对外给的每个档：网址 → {body, type, gz?, cache?}。Node 的 loadFiles 和部署时的 build-static 都用这一份，两边给的内容一定一样。
// 几何清单（/scene-data/manifest.json）照配方档算（#315 更正 2）：和程序是同一版，配方改了、预算好的几何对不上就不带
export const compressible = (rel) => !/\.(webp|jpg|png)$/.test(rel);
// 压一份约要 3 秒（gzip 9）。线上每次启动只压一次，照旧。测试一趟要起一百多个服务器，都是同样的内容：测试设 STATIC_GZ_CACHE（test/_static-cache.js），
// 压好的照内容的 sha256 存在那个文件夹，下一个服务器直接拿。内容差一个字就是另一个名字，不会拿到旧的；没设就完全不走这里
const pressed = new Map(); // 只在设了 STATIC_GZ_CACHE 时用：同一个进程起好几个服务器，连读档都省了
const gzip9 = (body) => zlib.gzipSync(body, { level: 9 });
function press(body) {
  const dir = process.env.STATIC_GZ_CACHE;
  if (!dir) return gzip9(body);
  const file = path.join(dir, crypto.createHash('sha256').update(body).digest('hex') + '.gz');
  let gz = pressed.get(file); if (gz) return gz;
  try { gz = fs.readFileSync(file); } catch { /* 还没有 */ }
  if (gz) { pressed.set(file, gz); return gz; }
  gz = gzip9(body); pressed.set(file, gz); const part = `${file}.${process.pid}`;
  try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(part, gz); fs.renameSync(part, file); } catch { /* 存不了就算了，照样有压好的 */ } // 写完才改名：别的进程不会读到一半的
  return gz;
}
export function staticFiles(root) {
  const out = new Map();
  for (const [url, rel] of Object.entries(staticRoutes(root))) {
    const body = fs.readFileSync(path.join(root, rel));
    const gz = body.length > 1024 && compressible(rel) ? press(body) : null;
    out.set(url, { body, type: TYPES[path.extname(rel)], gz: gz && gz.length < body.length ? gz : null });
  }
  const { version, worlds, assets } = loadGeometryArchive(root);
  out.set('/scene-data/manifest.json', { body: Buffer.from(JSON.stringify({ version, worlds })), type: TYPES['.json'], gz: null });
  for (const [hash, body] of assets) out.set('/scene-data/' + hash + '.bin', { body, type: TYPES['.bin'], gz: null, cache: IMMUTABLE });
  return out;
}
