// 不开浏览器看场景（#787）：在 Node 里建场景，用 CPU 把三角形画成 PNG，几个机位拼成一张。看得出形体、疏密、远近、明暗、面数；没有花纹、反光、实时影子、着色器里改的形状。
// node scripts/shots/soft.mjs <场景> <输出.png> [机位,…] [low] [white] [gray] [prev=上一版.png] [each=文件夹]
//   场景   public/scene3d/ 下的名字（gijjhakuta、borobudur、naga、trayastrimsa 可写 traya …）
//   机位   不写就用 6 个：同名 scripts/shots/<场景>.mjs 的 VIEWS，场景自己输出的 views，不够的自动补俯视、斜看
//   white  白模；low 手机版；gray 拼图转灰度再缩一半（看构图：缩到拇指大还分得出主次、远近吗）；prev= 左边放上一版、右边本版；each= 另外每个机位存一张原大的
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import '../../test/_browser-paths.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const T = await load('public/vendor/three.module.min.js');

// ---- 颜色和 PNG ----
const srgb = (v) => 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055), unit = (v) => Math.min(1, Math.max(0, v)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * unit(t));
const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (b) => { let c = ~0; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function encode({ w, h, px }) {
  const chunk = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length, 0); o.write(t, 4); d.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length); return o; }, head = Buffer.alloc(13), raw = Buffer.alloc((w * 3 + 1) * h);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 2], 8); for (let y = 0; y < h; y++) px.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
// 8 位 RGB、RGBA、不交错的 PNG（自己存的和 Chrome 截图都是）
export function decode(file) {
  const data = []; let w, h, n;
  for (let at = 8; at < file.length; at += 12 + file.readUInt32BE(at)) {
    const type = file.toString('latin1', at + 4, at + 8), d = file.subarray(at + 8, at + 8 + file.readUInt32BE(at));
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); n = d[9] === 6 ? 4 : 3; if (d[8] !== 8 || (d[9] !== 2 && d[9] !== 6) || d[12]) throw new Error('只读 8 位 RGB / RGBA 的 PNG'); }
    if (type === 'IDAT') data.push(d);
  }
  const raw = inflateSync(Buffer.concat(data)), line = w * n, full = Buffer.alloc(line * h), px = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) for (let i = 0, f = raw[y * (line + 1)]; i < line; i++) {
    const a = i < n ? 0 : full[y * line + i - n], b = y ? full[(y - 1) * line + i] : 0, c = y && i >= n ? full[(y - 1) * line + i - n] : 0, p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    full[y * line + i] = raw[y * (line + 1) + 1 + i] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
  }
  for (let i = 0; i < w * h; i++) full.copy(px, i * 3, i * n, i * n + 3);
  return { w, h, px };
}
const blank = (w, h) => { const px = Buffer.alloc(w * h * 3, 24); return { w, h, px }; };
const paste = (to, im, x, y) => { for (let j = 0; j < im.h; j++) im.px.copy(to.px, ((y + j) * to.w + x) * 3, j * im.w * 3, (j + 1) * im.w * 3); };
export const half = ({ w, h, px }) => { const o = blank(w >> 1, h >> 1); for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) for (let k = 0; k < 3; k++) { const a = (j * 2 * w + i * 2) * 3 + k; o.px[(j * o.w + i) * 3 + k] = (px[a] + px[a + 3] + px[a + w * 3] + px[a + w * 3 + 3] + 2) >> 2; } return o; };
// 灰度（按人眼看到的亮度）
export const gray = ({ w, h, px }) => { const o = blank(w, h); for (let i = 0; i < w * h * 3; i += 3) o.px.fill(Math.round(.2126 * px[i] + .7152 * px[i + 1] + .0722 * px[i + 2]), i, i + 3); return o; };
// 拼图：三个一排，竖的机位放在格子正中
export function sheet(cells, gap = 6) {
  const cols = Math.min(3, cells.length), cw = Math.max(...cells.map((c) => c.w)), ch = Math.max(...cells.map((c) => c.h)), o = blank(cols * (cw + gap) - gap, Math.ceil(cells.length / cols) * (ch + gap) - gap);
  cells.forEach((c, i) => paste(o, c, (i % cols) * (cw + gap) + ((cw - c.w) >> 1), Math.floor(i / cols) * (ch + gap) + ((ch - c.h) >> 1)));
  return o;
}
export function beside(prev, now, gap = 16) { const o = blank(prev.w + gap + now.w, Math.max(prev.h, now.h)); paste(o, prev, 0, 0); paste(o, now, prev.w + gap, 0); return o; }

// ---- 每个场景怎么上色 ----
// naga、traya 照原来的 naga-soft.mjs、traya-soft.mjs（画出来一个像素不差）；别的用 generic。
export const LOOKS = {
  naga: {
    w: 1024, h: 576, fov: 50, far: 700, L: [.3, .84, .45], six: ['stairs', 'gate', 'front', 'side', 'high', 'inside'],
    skip: (o) => ['sky', 'sea-surface', 'rays', 'petals', 'fish', 'waterline'].includes(o.name), farName: 'far-palaces',
    sky: (y) => mix([.006, .06, .17], [.03, .26, .34], (y + .1) / .7),
    amb: .40, key: .55, lamp: true, nets: true,
    fog: (s, y, lamp, far) => [(1 - Math.exp(-((s * .005) ** 1.5))) * (1 - .45 * Math.min(1, lamp + (far ? .3 : 0))), -.05],
  },
  trayastrimsa: {
    w: 960, h: 600, fov: 55, far: 300, L: [-.62, .62, .5], six: ['arrive', 'over', 'gate', 'enter', 'city', 'hall'],
    skip: (o) => ['sky', 'cloud-dip', 'cloud-sea', 'billows', 'veils', 'nets', 'backdrop-horizon', 'backdrop-clouds'].includes(o.name), farName: 'backdrop-city',
    sky: (y) => mix(mix(mix([.96, .79, .53], [.55, .67, .76], (y - .05) / .15), [.15, .35, .65], (y - .13) / .37), [.035, .125, .41], (y - .42) / .53),
    amb: .42, key: .8, cull: true, mark: true, ranged: true,
    fog: (s, y, lamp, far, eye) => [far ? 1 - Math.exp(-((s / 950) ** 1.4)) : (1 - Math.exp(-((s * .0028 * (1 - .4 * unit((eye.y - 12) / 68))) ** 1.55))) * .94 * (1 - .4 * unit(y / 90)), .03],
  },
};
function generic(scene, built) {
  let sun = null; scene.updateMatrixWorld(true);
  scene.traverse((o) => { if (o.isDirectionalLight && (!sun || o.intensity > sun.intensity)) sun = o; });
  const dir = sun ? new T.Vector3().setFromMatrixPosition(sun.matrixWorld).sub(new T.Vector3().setFromMatrixPosition(sun.target.matrixWorld)) : new T.Vector3(.3, .84, .45);
  const fog = scene.fog, base = fog?.color || (scene.background?.isColor ? scene.background : null), low = base ? [base.r, base.g, base.b] : [.6, .66, .72], high = [low[0] * .45, low[1] * .6, low[2] * .9];
  return {
    w: 960, h: 600, fov: 55, far: Math.max(built.far || 330, 700), L: dir.toArray(), materials: true, clip: true, cull: true,
    skip: (o) => /^(sky|mist|clouds?|rays|veils)(\b|-)|(^|-)sky$/i.test(o.name), sky: (y) => mix(low, high, y / .6), amb: .42, key: .8,
    fog: (s) => [Math.min(.9, !fog ? 0 : fog.isFogExp2 ? 1 - Math.exp(-((fog.density * s) ** 2)) : unit((s - fog.near) / (fog.far - fog.near))), .03],
  };
}
const unseen = (m) => !m || !m.visible || (m.transparent && m.opacity < .35) || m.blending === T.AdditiveBlending || (m.isShaderMaterial && m.side === T.BackSide);

// ---- 画一个机位 ----
const NEAR = .12;
// 伸到镜头后面的三角形切掉后面那截（generic 才切；naga、traya 照原来整个丢掉）
function clip(V) {
  const out = [];
  V.forEach((a, i) => { const b = V[(i + 1) % V.length]; if (a[2] >= NEAR) out.push(a); if ((a[2] >= NEAR) !== (b[2] >= NEAR)) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push(a.map((v, k) => v + (b[k] - v) * t)); } });
  return out;
}
export function render({ scene, root = scene, look, view, white = false }) {
  const w = view.tall ? 300 : look.w, H = look.h, camera = new T.PerspectiveCamera(look.fov, w / H, .1, view.far || look.far), depth = new Float32Array(w * H).fill(1e9), px = Buffer.alloc(w * H * 3), d = new T.Vector3(), M = new T.Matrix4(), corner = new T.Vector4(), n = new T.Vector3(), L = new T.Vector3(...look.L).normalize(); let count = 0;
  camera.position.set(...view.cam); camera.lookAt(...view.look); camera.updateMatrixWorld(); view.update?.(camera); camera.updateProjectionMatrix();
  const VP = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), eye = camera.position;
  for (let j = 0; j < H; j++) for (let i = 0; i < w; i++) { d.set((i + .5) / w * 2 - 1, 1 - (j + .5) / H * 2, .5).unproject(camera).sub(eye).normalize(); look.sky(d.y).forEach((c, k) => { px[(j * w + i) * 3 + k] = srgb(c); }); }
  root.traverseVisible((o) => {
    if (!o.isMesh || look.skip(o)) return;
    const { position, normal, color, uv, mat, mark } = o.geometry.attributes, ix = o.geometry.index, total = ix ? ix.count : position.count, far = !!look.farName && o.name === look.farName, dye = o.instanceColor?.array;
    const range = look.materials ? o.geometry.drawRange : null, first = range?.start || 0, end = range ? Math.min(total, first + range.count) : total, groups = look.materials && Array.isArray(o.material) ? o.geometry.groups : null;
    for (let q = 0; q < (o.isInstancedMesh ? o.count : 1); q++) {
      if (o.isInstancedMesh) { o.getMatrixAt(q, M); if (look.materials) M.premultiply(o.matrixWorld); if (look.ranged) { const e = M.elements, r = Math.hypot(e[12] - eye.x, e[13] - eye.y, e[14] - eye.z); if (r < o.userData.from || r >= o.userData.to) continue; } } else M.copy(o.matrixWorld);
      for (let t = first; t + 2 < end; t += 3) {
        let m = null;
        if (look.materials) { m = groups ? o.material[groups.find((g) => t >= g.start && t < g.start + g.count)?.materialIndex] : [o.material].flat()[0]; if (unseen(m)) continue; }
        const V = [], rgb = [0, 0, 0]; n.set(0, 0, 0); count++;
        for (let k = 0; k < 3; k++) {
          const i = ix ? ix.getX(t + k) : t + k; corner.set(position.getX(i), position.getY(i), position.getZ(i), 1).applyMatrix4(M); const y = corner.y; corner.applyMatrix4(VP); if (corner.w < NEAR && !look.clip) break;
          V.push([corner.x, corner.y, corner.w, y]); if (normal) n.add(d.fromBufferAttribute(normal, i));
          const tint = dye && (!look.mark || !mark || mark.getX(i) > 49.5);
          const own = m ? (m.vertexColors && color ? [color.getX(i), color.getY(i), color.getZ(i)] : [1, 1, 1]).map((c, u) => c * (m.color ? [m.color.r, m.color.g, m.color.b][u] : color ? [color.getX(i), color.getY(i), color.getZ(i)][u] : .75)) : [color?.getX(i) ?? .75, color?.getY(i) ?? .75, color?.getZ(i) ?? .75];
          own.forEach((c, u) => { rgb[u] += (far ? c * [.62, .44, .2][u] : white ? .72 : tint ? c * dye[q * 3 + u] : c) / 3; });
        }
        if (V.length < 3) continue;
        const P = (V.every((v) => v[2] >= NEAR) ? V : clip(V)).map(([x, y, cw, wy]) => [(x / cw + 1) * w / 2, (1 - y / cw) * H / 2, cw, wy]); if (P.length < 3) continue;
        if (!normal && look.materials) { const at = (k) => new T.Vector3().fromBufferAttribute(position, ix ? ix.getX(t + k) : t + k), a = at(0); n.crossVectors(at(1).sub(a), at(2).sub(a)); }
        n.transformDirection(M); const lamp = look.lamp && mat ? mat.getZ(ix ? ix.getX(t) : t) : 0; if (look.nets && uv && !far && uv.getY(ix ? ix.getX(t) : t) > 1.5) continue;
        const lit = far || (!white && m?.isMeshBasicMaterial) ? 1 : look.amb + .16 * n.y + look.key * Math.max(0, n.dot(L)) + lamp;
        for (let v = 2; v < P.length; v++) {
          const A = P[0], B = P[v - 1], C = P[v], area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(area) < .02) continue;
          const lo = (k) => Math.max(0, Math.floor(Math.min(A[k], B[k], C[k]))), hi = (k, size) => Math.min(size - 1, Math.ceil(Math.max(A[k], B[k], C[k])));
          for (let j = lo(1), j1 = hi(1, H); j <= j1; j++) for (let i = lo(0), i1 = hi(0, w); i <= i1; i++) {
            const a = ((B[0] - i - .5) * (C[1] - j - .5) - (B[1] - j - .5) * (C[0] - i - .5)) / area, b = ((C[0] - i - .5) * (A[1] - j - .5) - (C[1] - j - .5) * (A[0] - i - .5)) / area, c = 1 - a - b; if (a < 0 || b < 0 || c < 0) continue;
            const s = 1 / (a / A[2] + b / B[2] + c / C[2]), at = j * w + i; if (s >= depth[at]) continue; depth[at] = s; const y = a * A[3] + b * B[3] + c * C[3], [fog, up] = view.fog === false ? [0, 0] : look.fog(s, y, lamp, far, eye);
            mix(rgb.map((g) => g * lit), look.sky(up), fog).forEach((g, k) => { px[at * 3 + k] = srgb(unit(g)); });
          }
        }
      }
    }
  });
  return { w, h: H, px, count };
}

// ---- 机位 ----
const nameOf = (scene) => (scene === 'traya' ? 'trayastrimsa' : scene);
const moduleOf = (scene) => ['place', 'scene'].map((k) => `public/scene3d/${scene}-${k}.js`).find((p) => existsSync(path.join(ROOT, p)));
// 场景自己有的机位：{ 名字: { cam, look, at } } 或走路镜头 [x, z, yaw, pitch, dist]
export async function viewsOf(scene) {
  const name = nameOf(scene), shots = `scripts/shots/${name === 'trayastrimsa' ? 'traya' : name}.mjs`, out = {};
  if (existsSync(path.join(ROOT, shots))) Object.assign(out, (await load(shots)).VIEWS);
  const own = `public/scene3d/${name}-scene.js`;
  if (!Object.keys(out).length && existsSync(path.join(ROOT, own))) for (const [k, v] of Object.entries((await load(own)).views || {})) out[k] = { cam: v.slice(0, 3), look: v.slice(3, 6), at: [v[0], v[2]] };
  return out;
}
const AUTO = { top: [0, 1.7, .05], south: [0, .55, 1.25], east: [1.25, .55, 0], north: [0, .55, -1.25], west: [-1.25, .55, 0], corner: [.9, .8, .9] };
export const pick = (views, look, want) => {
  if (want) return want.split(',').map((n) => { if (!views[n] && !AUTO[n]) throw new Error(`没有机位 ${n}；有：${[...Object.keys(views), ...Object.keys(AUTO)].join(' ')}`); return n; });
  const names = (look?.six || Object.keys(views)).filter((n) => views[n]).slice(0, 6);
  return [...names, ...Object.keys(AUTO).slice(0, 6 - names.length)];
};

async function main(argv) {
  const flags = argv.filter((a) => a === 'low' || a === 'white' || a === 'gray'), opt = Object.fromEntries(argv.filter((a) => /^(prev|each)=/.test(a)).map((a) => [a.slice(0, 4), a.slice(5)])), [given, out, want] = argv.filter((a) => !flags.includes(a) && !/^(prev|each)=/.test(a));
  if (!given || !out?.endsWith('.png') || !moduleOf(nameOf(given))) { console.error('用法：node scripts/shots/soft.mjs <场景> <输出.png> [机位,…] [low] [white] [gray] [prev=上一版.png] [each=文件夹]'); process.exit(2); }
  const name = nameOf(given), white = flags.includes('white');
  // public/ 里的程序用网址或相对网站根的路径取模型、图
  globalThis.fetch = async (u) => { const s = String(u), b = readFileSync(s.startsWith('file:') ? fileURLToPath(s) : path.join(ROOT, 'public', s.split('?')[0])); return { ok: true, status: 200, headers: new Headers(), blob: async () => new Blob([b]), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), json: async () => JSON.parse(b), text: async () => String(b) }; };
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
  const { buildScene } = await load(moduleOf(name)), { elevation } = await load(`shared/${name}.js`), { orbit } = await load('public/scene3d/geom.js'), { eyeLevel, eyeFloor } = await load('public/scene3d/pilgrims.js');
  // 机位先读好，建完场景马上画；只给 scene、renderer、lowPower，和原来两份脚本一样（给了分批进场的那些参数，场景会接着换件）
  const views = await viewsOf(name), names = pick(views, LOOKS[name], want), scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: flags.includes('low') });
  const look = LOOKS[name] || generic(scene, built);
  // 自动机位要知道场景多大。只在用得到时量：量的时候会改矩阵、包围盒，不能影响场景自己的机位画出什么
  let around = null;
  const measure = () => {
    const box = new T.Box3(), one = new T.Box3(), size = new T.Vector3(); scene.updateMatrixWorld(true);
    (built.root || scene).traverseVisible((o) => { if (o.isMesh && !look.skip(o) && !unseen([o.material].flat()[0]) && one.setFromObject(o).getSize(size).length() < 400) box.union(one); });
    const mid = box.getCenter(new T.Vector3()); box.getSize(size); return { mid, R: Math.max(20, size.x, size.z) * .62 };
  };
  const resolve = (n) => {
    const v = views[n];
    if (!v) { const { mid, R } = around ??= measure(), cam = mid.clone().add(new T.Vector3(...AUTO[n]).multiplyScalar(R * 1.25)).toArray(); return { cam, look: mid.toArray(), at: [mid.x, mid.z], far: R * 8, fog: false }; }
    if (!Array.isArray(v)) return { ...v, cam: v.cam || [v.at[0], 2.35, v.at[1] + 6.4], look: v.look || [v.at[0], 1.2, v.at[1]] };
    const [x, z, yaw, pitch = .155, dist = 6.6] = v, focus = new T.Vector3(x, eyeLevel(dist) + elevation(x, z), z), c = orbit(focus, yaw, pitch, dist);
    c.y = Math.max(c.y, (built.floor || elevation)(c.x, c.z) + eyeFloor(dist));
    return { cam: [c.x, c.y, c.z], look: focus.toArray(), at: [x, z], focus, walk: { yaw, pitch, dist } };
  };
  if (opt.each) mkdirSync(opt.each, { recursive: true });
  const cells = [];
  for (const n of names) {
    const v = resolve(n), focus = v.focus || new T.Vector3(v.at[0], 1.2, v.at[1]);
    v.update = (camera) => {
      built.update?.(1, focus, look.materials ? camera : undefined); // naga、traya 照原来只给两个
      const own = v.walk && built.view?.(camera.position, focus, eyeLevel(v.walk.dist), v.walk, 0); if (own) { camera.lookAt(own.x, own.y, own.z); camera.updateMatrixWorld(); }
      if (look.cull) scene.onBeforeRender(null, scene, camera);
      if (look.materials) { scene.updateMatrixWorld(); scene.traverse((o) => { if (o.isLOD) o.update(camera); }); }
    };
    const im = render({ scene, root: built.root || scene, look, view: v, white });
    console.log(n, im.count, '面');
    if (opt.each) writeFileSync(path.join(opt.each, `${n}.png`), encode(im));
    cells.push(half(im));
  }
  const now = flags.includes('gray') ? half(gray(sheet(cells))) : sheet(cells);
  writeFileSync(out, encode(opt.prev ? beside(decode(readFileSync(opt.prev)), now) : now));
  console.log('拼图（从左到右、从上到下）：', names.join(' '), opt.prev ? '；左上一版，右本版' : '', '→', out);
  process.exit(0); // 有的场景留着计时器
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
