// 不开浏览器看忉利天的布局：在 Node 里建场景，用 CPU 把三角形画成 PNG。看得出形体、疏密、远近、明暗、面数；没有花纹、反光、云，远景只有颜色块。
// node scripts/shots/traya-soft.mjs <机位,…> <存到哪个文件夹> [low] [white]      机位在 traya.mjs 的 VIEWS；white = 白模
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import '../../test/_browser-paths.js';
import { VIEWS } from './traya.mjs';

const [want = 'arrive,over', out = '.', ...flags] = process.argv.slice(2), white = flags.includes('white'), W = 960, H = 600;
globalThis.fetch = async (u) => { const b = readFileSync(new URL('../../public' + u, import.meta.url)); return { ok: true, blob: async () => ({}), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const T = await import('../../public/vendor/three.module.min.js'), { buildScene } = await import('../../public/scene3d/trayastrimsa-scene.js');
const scene = new T.Scene(), built = await buildScene({ scene, renderer: null, lowPower: flags.includes('low') }), L = new T.Vector3(-.62, .62, .5).normalize(), SKIP = new Set(['sky', 'cloud-dip', 'cloud-sea', 'billows', 'veils', 'nets', 'backdrop-horizon', 'backdrop-clouds']);

const srgb = (v) => 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055), unit = (v) => Math.min(1, Math.max(0, v)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * unit(t));
const sky = (y) => mix(mix(mix([.96, .79, .53], [.55, .67, .76], (y - .05) / .15), [.15, .35, .65], (y - .13) / .37), [.035, .125, .41], (y - .42) / .53);
const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (b) => { let c = ~0; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
function png(file, w, h, px) {
  const chunk = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length, 0); o.write(t, 4); d.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length); return o; }, head = Buffer.alloc(13), raw = Buffer.alloc((w * 3 + 1) * h);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 2], 8); for (let y = 0; y < h; y++) px.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

for (const name of want.split(',')) {
  const v = VIEWS[name], w = v.tall ? 300 : W, camera = new T.PerspectiveCamera(55, w / H, .1, 300), [x, z] = v.at, depth = new Float32Array(w * H).fill(1e9), px = Buffer.alloc(w * H * 3), d = new T.Vector3(), M = new T.Matrix4(), corner = new T.Vector4(), n = new T.Vector3(); let count = 0;
  camera.position.set(...(v.cam || [x, 2.35, z + 6.4])); camera.lookAt(...(v.look || [x, 1.2, z])); camera.updateMatrixWorld(); built.update(1, new T.Vector3(x, 1.2, z)); scene.onBeforeRender(null, scene, camera); camera.updateProjectionMatrix();
  const VP = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), eye = camera.position, thin = 1 - .4 * unit((eye.y - 12) / 68);
  for (let j = 0; j < H; j++) for (let i = 0; i < w; i++) { d.set((i + .5) / w * 2 - 1, 1 - (j + .5) / H * 2, .5).unproject(camera).sub(eye).normalize(); sky(d.y).forEach((c, k) => { px[(j * w + i) * 3 + k] = srgb(c); }); }
  built.root.traverseVisible((o) => {
    if (!o.isMesh || SKIP.has(o.name)) return;
    const { position, normal, color, mark } = o.geometry.attributes, ix = o.geometry.index, total = ix ? ix.count : position.count, far = o.name === 'backdrop-city', dye = o.instanceColor?.array;
    for (let q = 0; q < (o.isInstancedMesh ? o.count : 1); q++) {
      if (o.isInstancedMesh) { o.getMatrixAt(q, M); const e = M.elements, r = Math.hypot(e[12] - eye.x, e[13] - eye.y, e[14] - eye.z); if (r < o.userData.from || r >= o.userData.to) continue; } else M.copy(o.matrixWorld);
      for (let t = 0; t < total; t += 3) {
        const P = [], rgb = [0, 0, 0]; n.set(0, 0, 0); count++;
        for (let k = 0; k < 3; k++) {
          const i = ix ? ix.getX(t + k) : t + k; corner.set(position.getX(i), position.getY(i), position.getZ(i), 1).applyMatrix4(M); const y = corner.y; corner.applyMatrix4(VP); if (corner.w < .12) break;
          P.push([(corner.x / corner.w + 1) * w / 2, (1 - corner.y / corner.w) * H / 2, corner.w, y]); if (normal) n.add(d.fromBufferAttribute(normal, i));
          const tint = dye && (!mark || mark.getX(i) > 49.5); [color?.getX(i) ?? .75, color?.getY(i) ?? .75, color?.getZ(i) ?? .75].forEach((c, u) => { rgb[u] += (far ? c * [.62, .44, .2][u] : white ? .72 : tint ? c * dye[q * 3 + u] : c) / 3; });
        }
        if (P.length < 3) continue; const [A, B, C] = P, area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(area) < .02) continue;
        n.transformDirection(M); const lit = far ? 1 : .42 + .16 * n.y + .8 * Math.max(0, n.dot(L)), lo = (k, m) => Math.max(0, Math.floor(Math.min(A[k], B[k], C[k]))), hi = (k, m) => Math.min(m - 1, Math.ceil(Math.max(A[k], B[k], C[k])));
        for (let j = lo(1), j1 = hi(1, H); j <= j1; j++) for (let i = lo(0), i1 = hi(0, w); i <= i1; i++) {
          const a = ((B[0] - i - .5) * (C[1] - j - .5) - (B[1] - j - .5) * (C[0] - i - .5)) / area, b = ((C[0] - i - .5) * (A[1] - j - .5) - (C[1] - j - .5) * (A[0] - i - .5)) / area, c = 1 - a - b; if (a < 0 || b < 0 || c < 0) continue;
          const s = 1 / (a / A[2] + b / B[2] + c / C[2]), at = j * w + i; if (s >= depth[at]) continue; depth[at] = s; const y = a * A[3] + b * B[3] + c * C[3], fog = far ? 1 - Math.exp(-((s / 950) ** 1.4)) : (1 - Math.exp(-((s * .0028 * thin) ** 1.55))) * .94 * (1 - .4 * unit(y / 90));
          mix(rgb.map((g) => g * lit), sky(.03), fog).forEach((g, k) => { px[at * 3 + k] = srgb(unit(g)); });
        }
      }
    }
  });
  png(`${out}/${name}.png`, w, H, px); console.log(name, count, '面');
}
