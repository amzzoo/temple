import './_posix-shell.js'; // Windows 的 PowerShell 里也找得到 bash（Git for Windows 自带的）
// 前端同步自动合并的白名单（#318，#144 e）：只有画面的档自动合并，联网入口和执行面留给人看
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/front-sync.sh', import.meta.url));
const denied = (paths) => execFileSync('bash', [script, 'allow'], { input: paths.join('\n') + '\n', encoding: 'utf8', env: { PATH: process.env.PATH } }).split('\n').filter(Boolean);

test('#318 画面的档自动合并', () => {
  assert.deepEqual(denied([
    'public/scene3d/crowd.js', 'public/scene3d/monk-vat.js', 'public/models/monk-vat.bin', 'public/models/monk-color.jpg',
    'public/court/actions.json', 'public/court/sweep.bin', 'public/court/incense.bin',
    'public/textures/brick-color.webp', 'public/scene-data/manifest.json',
    'public/scene-data/0e3caee6e1911a60167381692e30dd0ac5ff3b69afcc561c9599578b78fc0931.bin',
    'public/audio.js', 'public/steer.js', 'public/models/README.md',
  ]), []);
});

test('#318 联网入口、翻译、HTML、讲经、vendor 和白名单以外的都留给人看', () => {
  const human = [
    'public/app.js', 'public/conn.js', 'public/watch.js', 'public/httpwatch.js', 'public/reload-mark.js', 'public/hold.js', 'public/edge.js', 'public/i18n.js',
    'public/index.html', 'public/manifest.webmanifest', 'public/icon.svg', 'public/lectures.json',
    'public/lecture-media/lotus/lotus-text.json', 'public/vendor/three.module.min.js',
    'public/court/other.bin', 'public/court/sub/sweep.bin', 'public/court/x.js',
    'public/scene3d/sub/x.js', 'public/scene3d/X.js', 'public/scene3d/a.mjs', 'public/textures/x.png',
    'public/scene-data/notahash.bin', 'shared/rules.js', 'server/main.js', '.github/workflows/deploy.yml', 'public/../server/main.js',
  ];
  assert.deepEqual(denied(human), human);
});
