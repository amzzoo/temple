// 静山寺 · 成年比丘的模型档怎么解开（#785）。只算数，不碰 three。写档的是 art/figures/bhikkhu/squeeze.py、body_pack.py、pack.py。
// 身体（站直，手脚只存左边）各套衣共用；一套衣存布、站姿的骨头、身体每一点的遮蔽、哪些面被衣盖住。合起来是一位比丘的网格，绑在那套衣的站姿上。
function open(buffer) {
  const n = new DataView(buffer).getUint32(0, true); if (n < 2 || n > buffer.byteLength - 4) throw new Error('比丘的档坏了');
  const b = new Uint8Array(buffer); let at = 4 + n;
  const plane = (k) => { const o = new Uint16Array(k); if (at + k * 2 > b.length) throw new Error('比丘的档不够长'); for (let i = 0; i < k; i++) o[i] = b[at + i] | b[at + k + i] << 8; at += k * 2; return o; };
  const bytes = (k) => { const o = b.subarray(at, at += k); if (o.length !== k) throw new Error('比丘的档不够长'); return o; };
  return { head: JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), plane, bytes, done: () => { if (at !== b.length) throw new Error('比丘的档长度不对'); } };
}
// 一档网格：v 点、f 面；cols：每一栏宽多少、是不是照同一个三角形前两点的中间猜（正数宽 = 猜中间，负数宽 = 照前一点）
function level(file, v, f, cols) {
  const code = file.plane(f * 3), index = new Uint16Array(f * 3), a = new Int32Array(v), c = new Int32Array(v); let hi = 0;
  for (let i = 0; i < code.length; i++) { const k = index[i] = hi - code[i], j = i % 3; if (k === hi) { a[k] = j ? index[i - 1] : k - 1; c[k] = j === 2 ? index[i - 2] : a[k]; hi++; } }
  if (hi !== v) throw new Error('比丘的点数不对');
  return { index, cols: cols.map((width) => {
    const w = Math.abs(width), o = new Int32Array(v * w);
    for (let k = 0; k < w; k++) { const z = file.plane(v); for (let i = 0; i < v; i++) { const p = a[i] < 0 ? 0 : o[a[i] * w + k], q = c[i] < 0 ? 0 : o[c[i] * w + k]; o[i * w + k] = (z[i] >> 1 ^ -(z[i] & 1)) + (width < 0 ? p : (p + q) >> 1); } }
    return o;
  }) };
}
// 身体：每一档 { position, normal, nail, bone, weight, index, older }；右边的手脚照镜子。faces：35 岁、65 岁两张脸和底子（50 岁）差多少
export function readBody(buffer, bones) {
  const file = open(buffer), { head } = file, mirror = bones.map((n) => bones.indexOf(n.replace(/([LR])$/, (s) => (s === 'L' ? 'R' : 'L'))));
  const levels = head.levels.map((parts) => {
    const list = parts.map(({ v, f }, i) => { const face = head.parts[i] === 'head', { index, cols } = level(file, v, f, [3, 3, -1, -4, -4, ...(face ? [3, 3, 3, 3] : [])]); return { v, f, index, cols }; });
    const both = [...list, ...list.filter((_, i) => /^(arm|foot)$/.test(head.parts[i])).map((p) => ({ ...p, right: true }))], V = both.reduce((n, p) => n + p.v, 0), F = both.reduce((n, p) => n + p.f, 0);
    const o = { index: new Uint16Array(F * 3), position: new Float32Array(V * 3), normal: new Float32Array(V * 3), nail: new Float32Array(V), bone: new Uint8Array(V * 4), weight: new Float32Array(V * 4), young: new Float32Array(V * 6), old: new Float32Array(V * 6) }; let v0 = 0, f0 = 0;
    for (const { v, f, index, cols: [p, n, nail, bone, weight, ...face], right } of both) {
      const s = right ? -1 : 1;
      for (let i = 0; i < v; i++) {
        const k = v0 + i; for (let c = 0; c < 3; c++) { const m = c ? 1 : s; o.position[k * 3 + c] = p[i * 3 + c] * head.unit * m; o.normal[k * 3 + c] = n[i * 3 + c] / 127 * m; }
        o.nail[k] = nail[i] / 63; for (let c = 0; c < 4; c++) { const w = weight[i * 4 + c]; o.bone[k * 4 + c] = w ? (right ? mirror[bone[i * 4 + c]] : bone[i * 4 + c]) : 0; o.weight[k * 4 + c] = w / 63; }
        if (face.length) for (let c = 0; c < 3; c++) { o.young[k * 6 + c] = face[0][i * 3 + c] * head.unit * 2; o.young[k * 6 + 3 + c] = face[1][i * 3 + c] / 24; o.old[k * 6 + c] = face[2][i * 3 + c] * head.unit * 2; o.old[k * 6 + 3 + c] = face[3][i * 3 + c] / 24; }
      }
      for (let i = 0; i < f; i++) { const t = f0 + i; o.index[t * 3] = v0 + index[i * 3 + (right ? 2 : 0)]; o.index[t * 3 + 1] = v0 + index[i * 3 + 1]; o.index[t * 3 + 2] = v0 + index[i * 3 + (right ? 0 : 2)]; }
      v0 += v; f0 += f;
    }
    return o;
  });
  file.done(); return levels;
}
// 一套衣：表头里有 joints（站姿的关节）、bind（站直 → 站姿）、cloth（贴图上的位置换成布上的米）
export function readDress(buffer) {
  const file = open(buffer), { head } = file;
  const levels = head.levels.map(({ v, f, bv, bf }) => { const { index, cols } = level(file, v, f, [3, -3, 2, 1, -1, -4, -4]), see = file.bytes(Math.ceil(bf / 8)), code = file.bytes(bv), shade = new Float32Array(bv); let a = 0; for (let i = 0; i < bv; i++) { a += code[i] >> 1 ^ -(code[i] & 1); shade[i] = a / 63; } return { index, cols, see, shade }; });
  file.done(); return { head, levels };
}
// 身体和衣是一整个网格的（唐式比丘）：回传 { head, levels: [{ index, position, uv, bone, weight, share }] }。share：皮肤、袈裟各占多少，其余是里面的衣
export function readWhole(buffer) {
  const file = open(buffer), { head } = file, levels = head.levels.map(({ v, f, bare }) => { const { index, cols: [p, uv, bone, weight, share] } = level(file, v, f, [3, 2, -4, -4, -2]); return { index, bare, position: Float32Array.from(p, (x) => x * head.unit), uv: Float32Array.from(uv, (x) => x * head.uv), bone: Uint8Array.from(bone), weight: Uint8Array.from(weight), share: Uint8Array.from(share, (x) => x * 17) }; });
  file.done(); return { head, levels };
}
// 身体穿上衣：回传画得出来的一个网格。kind：0 身体，1 起是布（1 + 布的号码 × 2，布边再加 1）
export function wear(body, { head, levels }, i) {
  const { index: ci, cols: [p, n, uv, ao, kind, bone, weight], see, shade } = levels[i], bv = shade.length, cv = p.length / 3, V = bv + cv, bind = head.bind; if (body.position.length !== bv * 3) throw new Error('身体和衣对不上');
  const o = { position: new Float32Array(V * 3), rest: new Float32Array(V * 3), normal: new Int8Array(V * 4), uv: new Float32Array(V * 2), mark: new Uint8Array(V * 4), bone: new Uint8Array(V * 4), weight: new Uint8Array(V * 4), young: new Int16Array(V * 4), old: new Int16Array(V * 4), youngN: new Int8Array(V * 4), oldN: new Int8Array(V * 4) };
  const M = new Float64Array(12), turn = (a, at, move) => { const x = a[at], y = a[at + 1], z = a[at + 2]; return [0, 4, 8].map((r) => M[r] * x + M[r + 1] * y + M[r + 2] * z + (move ? M[r + 3] : 0)); };
  for (let k = 0; k < bv; k++) { // 站直的身体先摆成这套衣的站姿
    M.fill(0); for (let c = 0; c < 4; c++) { const w = body.weight[k * 4 + c]; if (w) for (let j = 0; j < 12; j++) M[j] += w * bind[body.bone[k * 4 + c] * 12 + j]; o.bone[k * 4 + c] = body.bone[k * 4 + c]; o.weight[k * 4 + c] = Math.round(w * 63); }
    o.position.set(turn(body.position, k * 3, true), k * 3); o.rest.set(body.position.subarray(k * 3, k * 3 + 3), k * 3); o.normal.set(turn(body.normal, k * 3).map((v) => Math.round(Math.max(-1, Math.min(1, v)) * 127)), k * 4);
    for (const [f, a, b] of [['young', o.young, o.youngN], ['old', o.old, o.oldN]]) { a.set(turn(body[f], k * 6).map((v) => Math.round(v * 8000)), k * 4); b.set(turn(body[f], k * 6 + 3).map((v) => Math.round(Math.max(-2, Math.min(2, v)) * 63)), k * 4); }
    o.mark.set([Math.round(shade[k] * 255), 0, Math.round(body.nail[k] * 255), 0], k * 4);
  }
  for (let i = 0, k = bv; i < cv; i++, k++) {
    for (let c = 0; c < 3; c++) { o.position[k * 3 + c] = o.rest[k * 3 + c] = p[i * 3 + c] * head.unit; o.normal[k * 4 + c] = Math.max(-127, Math.min(127, n[i * 3 + c])); }
    for (let c = 0; c < 4; c++) { o.bone[k * 4 + c] = weight[i * 4 + c] ? bone[i * 4 + c] : 0; o.weight[k * 4 + c] = weight[i * 4 + c]; }
    o.uv[k * 2] = uv[i * 2] * head.uv; o.uv[k * 2 + 1] = uv[i * 2 + 1] * head.uv; o.mark.set([Math.round(ao[i] / 63 * 255), 1 + kind[i], 0, 0], k * 4);
  }
  const skin = []; for (let t = 0; t < body.index.length / 3; t++) if (see[t >> 3] >> (t & 7) & 1) skin.push(body.index[t * 3], body.index[t * 3 + 1], body.index[t * 3 + 2]);
  o.index = new Uint16Array(skin.length + ci.length); o.index.set(skin); for (let i = 0; i < ci.length; i++) o.index[skin.length + i] = ci[i] + bv; return o;
}
// 汉地各处换脸（people: 'han'）：唐式比丘自己的头颈拿掉，换上 bhikkhu-han 的头颈。头绕着自己的关节照 k 缩放，搬到 to；颈子越往下越贴那身衣原来的颈子，领口才合得上
const HEAD = { from: [0, 1.535, 0], k: [.95, .89, .93], to: [-.0033, 1.527, -.018] };
const NECK = { x: -.003, z: -.02, y: 1.39, step: .015, r: [ // 原来的颈子：从脑后起一圈十六个方向，每 1.5 厘米高一圈，离中间几毫米
  [74, 78, 85, 79, 66, 48, 46, 57, 59, 53, 47, 42, 61, 76, 79, 77], [75, 79, 87, 80, 67, 49, 47, 53, 57, 53, 48, 43, 62, 77, 81, 78], [76, 81, 88, 82, 68, 50, 47, 49, 52, 49, 49, 44, 63, 79, 82, 79], [78, 82, 89, 83, 69, 50, 48, 45, 44, 44, 49, 44, 64, 80, 83, 81],
  [79, 83, 91, 84, 70, 51, 49, 46, 47, 42, 44, 45, 65, 81, 84, 82], [80, 84, 92, 85, 71, 51, 47, 53, 54, 45, 43, 46, 66, 82, 86, 83], [78, 81, 82, 80, 59, 54, 51, 60, 62, 55, 44, 47, 51, 71, 76, 77], [69, 72, 75, 63, 58, 54, 60, 62, 64, 60, 52, 48, 50, 54, 70, 69], [59, 61, 61, 58, 57, 58, 60, 62, 64, 60, 52, 51, 50, 50, 55, 58]] };
const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
function seat(x, y, z, rim) { // rim：身体的档里，衣盖住的后颈没有面；最下面一圈拉到领子里去
  const q = [x, y, z].map((v, c) => (v - HEAD.from[c]) * HEAD.k[c] + HEAD.to[c]), line = 1.447 + .70 * Math.min(.10, Math.max(0, .025 - q[2])), t = step(line + .022, line - .012, q[1]), back = step(-.03, -.06, q[2]); if (rim && z < -.02) q[1] = Math.min(q[1], 1.450); else if (t <= 0) return q;
  const dx = q[0] - NECK.x, dz = q[2] - NECK.z, r = Math.hypot(dx, dz) || 1, a = (Math.atan2(dx, dz) / Math.PI + 1) * 8, h = Math.min(7.999, Math.max(0, (q[1] - NECK.y) / NECK.step)), i = Math.floor(a), j = Math.floor(h), at = (n) => { const k = (i + n) % 16; return NECK.r[j][k] + (NECK.r[j + 1][k] - NECK.r[j][k]) * (h - j); }, want = (at(0) + (at(1) - at(0)) * (a - i)) / 1000 + .001 + .003 * back - .010 * step(line - .010 - .012 * back, line - .034 - .012 * back, q[1]), k = (r + (want - r) * (rim ? 1 : t)) / r;
  return [NECK.x + dx * k, q[1], NECK.z + dz * k];
}
// bare（档里记的）：头颈的面，跳过几面、拿掉几面……；领口里的一圈留着
export function bald(g) { const keep = []; let at = 0; g.bare.forEach((n, i) => { if (i % 2 === 0) for (let t = at * 3; t < (at + n) * 3; t++) keep.push(g.index[t]); at += n; }); for (let t = at * 3; t < g.index.length; t++) keep.push(g.index[t]); return { ...g, index: new Uint16Array(keep) }; }
export function headOnly(body, bones) {
  const p = body.position, n = p.length / 3, see = new Uint8Array(Math.ceil(body.index.length / 24)), shade = new Float32Array(n);
  for (let i = 0; i < n; i++) shade[i] = (.30 + .70 * step(1.40, 1.51, p[i * 3 + 1] + .30 * Math.max(0, -p[i * 3 + 2]))) * (1 - .35 * step(.25, .9, -body.normal[i * 3 + 1])); // 领子里、下巴底下暗
  for (let t = 0; t < body.index.length / 3; t++) if ([0, 1, 2].every((c) => { const i = body.index[t * 3 + c]; return p[i * 3 + 1] > 1.395 && Math.abs(p[i * 3]) < .11; })) see[t >> 3] |= 1 << (t & 7);
  const none = new Int32Array(0), bind = bones.flatMap(() => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]), g = wear(body, { head: { bind, unit: 1, uv: 1 }, levels: [{ index: new Uint16Array(0), cols: [none, none, none, none, none, none, none], see, shade }] }, 0);
  const key = (i) => `${Math.round(p[i * 3] * 1e4)},${Math.round(p[i * 3 + 1] * 1e4)},${Math.round(p[i * 3 + 2] * 1e4)}`, name = Array.from({ length: n }, (_, i) => key(i)), edges = new Map(), rim = new Set();
  for (let t = 0; t < g.index.length; t += 3) for (let c = 0; c < 3; c++) { const a = name[g.index[t + c]], b = name[g.index[t + (c + 1) % 3]], e = a < b ? a + '|' + b : b + '|' + a; edges.set(e, (edges.get(e) ?? 0) + 1); } for (const [e, k] of edges) if (k === 1) for (const v of e.split('|')) rim.add(v);
  for (let i = 0; i < n; i++) { g.position.set(seat(...p.subarray(i * 3, i * 3 + 3), rim.has(name[i])), i * 3); for (const m of [g.young, g.old]) for (let c = 0; c < 3; c++) m[i * 4 + c] *= HEAD.k[c]; } return g; // rest 是站直时的位置，五官照它画
}
