// 静山寺 · 九色鹿本生的模型档怎么解开（#794）。只算数，不碰 three。写档的是 scripts/deerking/pack.mjs。
// 一个档 = 4 字节标头长、JSON 标头、每一档远近的几列数。数字按列、按高低字节分开放，只记和前一点差多少，压得小。
// 列：位置、法线、什么料（kind）、颜色、跟着哪四根骨头、各占几成、每个姿势的修正、三角形。
export const KIND = Object.freeze({ coat: 0, hoof: 1, horn: 2, eye: 3, lash: 4, skin: 5, cloth: 6, hair: 7, gold: 8, look: 9, gem: 10, wood: 11, dyed: 12 });
const zag = (v) => v >> 1 ^ -(v & 1), zig = (v) => (v << 1 ^ v >> 31) & 0xffff;
export function writeColumn(a, width) { // Int 数组 → 字节：每一列各自减前一个，低字节一段、高字节一段
  const n = a.length / width, out = new Uint8Array(a.length * 2); let at = 0; for (let k = 0; k < width; k++) { let last = 0; for (let i = 0; i < n; i++) { const v = zig(a[i * width + k] - last); last = a[i * width + k]; out[at + i] = v & 255; out[at + n + i] = v >> 8; } at += n * 2; } return out;
}
function readColumn(b, at, n, width) { const o = new Int32Array(n * width); for (let k = 0; k < width; k++) { let last = 0; for (let i = 0; i < n; i++) { last += zag(b[at + i] | b[at + n + i] << 8); o[i * width + k] = last; } at += n * 2; } return o; }
export function readModel(buffer) {
  const size = buffer.byteLength > 8 ? new DataView(buffer).getUint32(0, true) : 0; if (size < 2 || size > buffer.byteLength - 4) throw new Error('九色鹿的模型档坏了');
  const b = new Uint8Array(buffer), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + size))); let at = 4 + size; const take = (n, w) => { if (at + n * w * 2 > b.length) throw new Error('九色鹿的模型档不够长'); const o = readColumn(b, at, n, w); at += n * w * 2; return o; };
  const lods = head.lods.map(({ v, f }) => {
    const pos = take(v, 3), nor = take(v, 3), kind = take(v, 1), col = take(v, 3), bone = take(v, 4), weight = take(v, 4), fix = head.fix.map(() => take(v, 3)), code = take(f, 3), index = v > 65535 ? new Uint32Array(f * 3) : new Uint16Array(f * 3); let hi = 0; for (let i = 0; i < code.length; i++) { index[i] = hi - code[i]; if (!code[i]) hi++; }
    return { v, f, position: Float32Array.from(pos, (q) => q * head.unit), normal: Int8Array.from(nor), kind: Uint8Array.from(kind), color: Uint8Array.from(col), bone: Uint8Array.from(bone), weight: Uint8Array.from(weight), fix: fix.map((d) => Float32Array.from(d, (q) => q * head.fine)), index };
  });
  if (at !== b.length) throw new Error('九色鹿的模型档长度不对'); return { head, lods };
}
