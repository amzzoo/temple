// art/figures/<key>/model.glb → public/models/figure-<key>.bin（网格）、figure-<key>.webp（贴图），画面由 public/scene3d/figures.js 读（#698）
//   node scripts/figures.mjs [key…]      不写就全部重做。贴图转 webp 要本机有 Python 和 Pillow
// GLB 的约定：单网格、单材质、一张贴图、没有压缩扩展（Tripo 的先解压）；脚底在 y=0，连冠约 1 高，正面 +Z；正面不是 +Z 的写进 TURN
// 立像（有远、中、近三档的，figures.js 的 STATUES）不走这里，走 art/figures/kings/statue.py；.bin 的写法一样
// .bin：uint32 表头长度、JSON 表头 { v 顶点数, i 索引数, unit }（补空格到 4 的倍数）、uint16 索引、int16 位置 × unit、uint16 贴图坐标 / 65535、int8 法线 / 127
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const TURN = {}; // 绕 Y 转几度，正面才朝 +Z
const SIZE = 1024, QUALITY = 80, UNIT = 1 / 20000;
const KIND = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

export function readGlb(file) {
  const n = file.readUInt32LE(12), gltf = JSON.parse(file.subarray(20, 20 + n)), bin = file.subarray(28 + n);
  const need = gltf.extensionsRequired || [], prims = gltf.meshes.flatMap((m) => m.primitives), node = gltf.nodes.filter((o) => o.mesh !== undefined);
  if (need.length) throw new Error('要先解掉压缩：' + need);
  if (prims.length !== 1 || node.length !== 1) throw new Error('要合成一个网格、一个材质');
  if (['matrix', 'rotation', 'scale', 'translation'].some((k) => node[0][k])) throw new Error('位移、旋转、缩放要先套用进网格');
  const read = (id) => {
    const a = gltf.accessors[id], v = gltf.bufferViews[a.bufferView], K = KIND[a.componentType], w = WIDTH[a.type], size = K.BYTES_PER_ELEMENT, step = v.byteStride || w * size, at = (v.byteOffset || 0) + (a.byteOffset || 0);
    const max = a.normalized ? 2 ** (size * 8 - (K.name[0] === 'I' ? 1 : 0)) - 1 : 1, out = new Float64Array(a.count * w), view = new DataView(bin.buffer, bin.byteOffset), get = 'get' + K.name.replace('Array', '');
    for (let i = 0; i < a.count; i++) for (let j = 0; j < w; j++) out[i * w + j] = view[get](at + i * step + j * size, true) / max;
    return out;
  };
  const p = prims[0], image = gltf.bufferViews[gltf.images[0].bufferView];
  return { index: read(p.indices), position: read(p.attributes.POSITION), normal: read(p.attributes.NORMAL), uv: read(p.attributes.TEXCOORD_0), image: bin.subarray(image.byteOffset || 0, (image.byteOffset || 0) + image.byteLength) };
}

export function pack({ index, position, normal, uv }, turn = 0) {
  const n = position.length / 3, c = Math.round(Math.cos(turn * Math.PI / 180) * 1e9) / 1e9, s = Math.round(Math.sin(turn * Math.PI / 180) * 1e9) / 1e9;
  if (n > 65535) throw new Error('顶点太多');
  const spin = (a, k) => Int32Array.from(a, (v, i) => { const o = i - i % 3; return Math.round(k * (i % 3 === 0 ? a[o] * c + a[o + 2] * s : i % 3 === 2 ? a[o + 2] * c - a[o] * s : v)); });
  let head = JSON.stringify({ v: n, i: index.length, unit: UNIT }); head = head.padEnd(Math.ceil(head.length / 4) * 4);
  const size = Buffer.alloc(4); size.writeUInt32LE(head.length);
  return Buffer.concat([size, Buffer.from(head), ...[Uint16Array.from(index), Int16Array.from(spin(position, 1 / UNIT)),
    Uint16Array.from(uv, (v) => Math.round((v < 0 || v > 1 ? v - Math.floor(v) : v) * 65535)), Int8Array.from(spin(normal, 127))].map((a) => Buffer.from(a.buffer))]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), art = path.join(root, 'art/figures');
  const keys = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(art).filter((k) => fs.existsSync(path.join(art, k, 'model.glb')));
  for (const key of keys) {
    const m = readGlb(fs.readFileSync(path.join(art, key, 'model.glb'))), out = path.join(root, `public/models/figure-${key}`), b = pack(m, TURN[key]);
    fs.writeFileSync(out + '.bin', b);
    const kb = execFileSync('python', ['-c', `import sys,io,os
from PIL import Image
im=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGB'); im.thumbnail((${SIZE},${SIZE}),Image.LANCZOS); im.save(sys.argv[1],quality=${QUALITY},method=6); print(im.size,round(os.path.getsize(sys.argv[1])/1024),'KB')`, out + '.webp'], { input: m.image }).toString().trim();
    console.log(key, m.index.length / 3, '面', m.position.length / 3, '点', Math.round(b.length / 1024), 'KB，贴图', kb);
  }
}
