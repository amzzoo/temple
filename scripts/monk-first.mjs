// 小和尚先用的两小份（#758）：完整的 monk-vat.bin 压好还有 1.4 MB，第一次打开要等五六秒，人才出得来。
// monk-first.bin 只有站、坐、走（压好约 40 KB），monk-acts.bin 是礼拜、鞠躬、上香等动作（约 140 KB）；走路每一格都有，其他隔一格取一格，逐格相减。浏览器在 monk-vat.js 的 unpackFirst、unpackActs 里还原。
//   node scripts/monk-first.mjs   写 public/models/ 的这两个档（monk-vat.bin 换了要重跑；test/first-visit.test.js 会比对）
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
import '../test/_browser-paths.js'; const { ACT_FRAMES, FINE, FIRST_FRAMES, ROW, VAT, channel } = await import('../public/scene3d/monk-vat.js'), { DataUtils } = await import('../public/vendor/three.module.min.js');
const file = (n) => new URL('../public/models/' + n, import.meta.url);
export function pack(bytes, frames) {
  const u = new Uint16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)), n = frames.length, half = n * VAT.verts * 6, out = new Uint8Array(half * 2); let k = 0;
  for (let c = 0; c < 6; c++) for (let v = 0; v < VAT.verts; v++) { let was = 0; for (const f of frames) { const now = Math.round(DataUtils.fromHalfFloat(u[f * ROW + v * 8 + channel(c)]) * FINE[c]), d = now - was, z = d << 1 ^ d >> 31; was = now; out[k] = z & 255; out[half + k++] = z >> 8; } }
  return out;
}
export const both = (bytes) => ({ 'monk-first.bin': pack(bytes, FIRST_FRAMES), 'monk-acts.bin': pack(bytes, ACT_FRAMES) });
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const [n, b] of Object.entries(both(fs.readFileSync(file('monk-vat.bin'))))) { fs.writeFileSync(file(n), b); console.log(n, b.length); }
