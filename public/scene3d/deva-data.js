// 静山寺 · 忉利天天人的模型档怎么解开（#785）。只算数，不碰 three。写档的是 art/figures/deva/pack_deva.py。
// 一个档是一种身体（男、女），里面几档远近；每档一份共用的身体和衣，加上每一位自己的发、冠、冠缯和脸的差别。
const zag = (v) => v >> 1 ^ -(v & 1);
export const KIND = Object.freeze({ skin: 1, hair: 2, coil: 3, cloth: 4, gold: 5, gem: 6, belt: 7, shoe: 8, top: 9, crown: 10, ribbon: 11, bead: 12, bloom: 13, scale: 14 });
function level(b, from, v, f, widths) { // 三角形照邻居排；数字只记和前两点的中间差多少（负的宽度：照前一点）
  let at = from; const plane = (k) => { const o = new Uint16Array(k); if (at + k * 2 > b.length) throw new Error('天人的档不够长'); for (let i = 0; i < k; i++) o[i] = b[at + i] | b[at + k + i] << 8; at += k * 2; return o; };
  const code = plane(f * 3), index = new Uint16Array(f * 3), a = new Int32Array(v), c = new Int32Array(v); let hi = 0;
  for (let i = 0; i < code.length; i++) { const k = index[i] = hi - code[i], j = i % 3; if (k === hi) { a[k] = j ? index[i - 1] : k - 1; c[k] = j === 2 ? index[i - 2] : a[k]; hi++; } }
  if (hi !== v) throw new Error('天人的点数不对');
  const cols = widths.map((width) => { const w = Math.abs(width), o = new Int32Array(v * w); for (let k = 0; k < w; k++) { const z = plane(v); for (let i = 0; i < v; i++) { const p = a[i] < 0 ? 0 : o[a[i] * w + k], q = c[i] < 0 ? 0 : o[c[i] * w + k]; o[i * w + k] = zag(z[i]) + (width < 0 ? p : (p + q) >> 1); } } return o; });
  return { index, cols, at };
}
export function readDevas(buffer) {
  const n = new DataView(buffer).getUint32(0, true); if (n < 2 || n > buffer.byteLength - 4) throw new Error('天人的档坏了');
  const b = new Uint8Array(buffer), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); let at = 4 + n;
  const levels = head.levels.map((groups) => groups.map((g) => { const own = !!g.who, got = level(b, at, g.v, g.f, own ? [3, 3, 2, 1, -1, -4, -4].slice(0, 5) : [3, 3, 2, 1, -1, -4, -4, ...g.faces.flatMap(() => [3, 3])]); at = got.at; return { ...g, index: got.index, cols: got.cols }; }));
  if (at !== b.length) throw new Error('天人的档长度不对'); return { head, levels };
}
// 一位：共用的身体和衣 + 自己的发冠。回传画得出来的一个网格；mark 是「第几件」，parts 是件表（什么料、哪一格颜色、参数）
export function person({ head, levels }, who, lod) {
  const [body, ...rest] = levels[lod], own = rest.find((g) => g.who === who); if (!own) throw new Error('没有这一位：' + who);
  const V = body.v + own.v, o = { position: new Float32Array(V * 3), normal: new Int8Array(V * 4), rest: new Float32Array(V * 3), mark: new Uint8Array(V * 4), bone: new Uint8Array(V * 4), weight: new Uint8Array(V * 4), index: new Uint16Array((body.f + own.f) * 3), parts: [...body.parts, ...own.parts] };
  const HEAD = head.bones.indexOf('head'), CHEST = head.bones.indexOf('chest'), face = body.faces.indexOf(who); let k = 0;
  for (const g of [body, own]) {
    const [p, nn, uv, more, part, bone, weight] = g.cols, d = g === body && face >= 0 ? g.cols[7 + face * 2] : null, dn = d && g.cols[8 + face * 2], first = g === body ? 0 : body.parts.length;
    for (let i = 0; i < g.v; i++, k++) {
      const row = g.parts[part[i]], [lo, size] = [row[5], row[6]]; o.mark[k * 4] = first + part[i];
      const N = [0, 1, 2].map((c) => nn[i * 3 + c] / 48 + (dn ? dn[i * 3 + c] / 24 : 0)), l = Math.hypot(...N);
      for (let c = 0; c < 3; c++) { o.position[k * 3 + c] = (p[i * 3 + c] + (d ? d[i * 3 + c] : 0)) * head.unit; o.normal[k * 4 + c] = l > .05 ? Math.round(N[c] / l * 127) : 0; }
      for (let c = 0; c < 3; c++) o.rest[k * 3 + c] = lo[c] + (c < 2 ? uv[i * 2 + c] : more[i]) / head.fine * size[c]; // 花样的坐标：布上的位置、珠串上第几颗……
      if (row[0] === KIND.skin || row[0] === KIND.hair) for (let c = 0; c < 3; c++) o.rest[k * 3 + c] = (o.position[k * 3 + c] - (c === 1 ? head.head[1] : c === 2 ? head.head[2] : 0)) / head.head[0]; // 头的坐标，下巴是 0
      if (bone) for (let c = 0; c < 4; c++) { o.bone[k * 4 + c] = weight[i * 4 + c] ? bone[i * 4 + c] : 0; o.weight[k * 4 + c] = weight[i * 4 + c]; }
      else if (row[0] === KIND.ribbon || row[0] === KIND.coil || row[0] === KIND.scale) { const t = Math.min(1, Math.max(0, (1.62 - o.position[k * 3 + 1]) / .18)), w = Math.round(t * t * (3 - 2 * t) * 63); o.bone.set([HEAD, CHEST, 0, 0], k * 4); o.weight.set([63 - w, w, 0, 0], k * 4); } // 垂到肩前的发、头后的蛇：上头跟着头，下头跟着胸
      else { o.bone[k * 4] = HEAD; o.weight[k * 4] = 63; }
    }
  }
  o.index.set(body.index); for (let i = 0; i < own.index.length; i++) o.index[body.index.length + i] = own.index[i] + body.v; return o;
}
