// 小和尚先用的那一小份（#758）：完整的 monk-vat.bin 压好还有 1.4 MB，第一次打开要等五六秒，人才出得来。
// 这里只取站（1 格）、坐（1 格）、走（隔一格取一格）的顶点，照每个顶点逐格相减、高低位元组分开放，压好约 90 KB。浏览器在 monk-vat.js 的 unpackFirst 里还原。
//   node scripts/monk-first.mjs   写 public/models/monk-first.bin（monk-vat.bin 换了要重跑；test/first-visit.test.js 会比对）
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import '../test/_browser-paths.js'; const { FIRST_FRAMES, VAT } = await import('../public/scene3d/monk-vat.js');
const file = (n) => new URL('../public/models/' + n, import.meta.url);
export function packFirst(bytes) {
  const u = new Uint16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)), row = VAT.width * 12, n = FIRST_FRAMES.length, half = n * VAT.verts * 6, out = new Uint8Array(half * 2); let k = 0;
  for (let c = 0; c < 6; c++) for (let v = 0; v < VAT.verts; v++) for (let f = 0; f < n; f++) { const at = v * 8 + (c < 3 ? c : c + 1), d = u[FIRST_FRAMES[f] * row + at] - (f ? u[FIRST_FRAMES[f - 1] * row + at] : 0) & 65535; out[k] = d & 255; out[half + k++] = d >> 8; }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const b = packFirst(fs.readFileSync(file('monk-vat.bin'))); fs.writeFileSync(file('monk-first.bin'), b); console.log('monk-first.bin', b.length); }
