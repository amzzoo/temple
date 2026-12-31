// 静山寺 · 维摩诘的头、手里的麈尾（设计）。头是 art/figures/vimalakirti/head.py 从 CC0 白模调出来、烘好的：皮肤一张颜色一张皱纹，眼、巾、须各一个网格。
// 模型还没到，人先不出头也不出身子（people.js 等 ready）。
import * as T from '../vendor/three.module.min.js';
const KINDS = ['skin', 'eye', 'cap', 'beard'], url = (n) => new URL('../models/figure-sage' + n, import.meta.url).href;
export function readHead(buffer) {
  const n = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, n))), base = 4 + n;
  return { eye: head.eye, parts: head.parts.map((p) => { const [a, b, c, d, e] = p.at.map((v) => v + base), out = { kind: p.kind, position: Float32Array.from(new Int16Array(buffer, a, p.v * 3), (v) => v / 80000), normal: Float32Array.from(new Int8Array(buffer, b, p.v * 3), (v) => v / 127), uv: Float32Array.from(new Int16Array(buffer, c, p.v * 2), (v) => v / 32767 * p.uv), more: new Uint8Array(buffer, d, p.v * 2), index: new Uint16Array(buffer.slice(e, e + p.f * 6)) }; return out; }) };
}
// 眼珠：瞳、虹膜、眼白，正面看过去摊平的一小张
function iris() {
  const n = 128, d = new Uint8Array(n * n * 4), ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = ((i + .5) / n - .5) * .03, y = ((j + .5) / n - .5) * .03 + .0004, r = Math.hypot(x, y), a = Math.atan2(y, x), pupil = ss(.0029, .0024, r), ring = ss(.0066, .0060, r), k = .75 + .25 * Math.sin(a * 23 + Math.sin(a * 7) * 2), white = [206, 196, 184], brown = [96, 62, 38]; for (let c = 0; c < 3; c++) d[(j * n + i) * 4 + c] = Math.round((white[c] * (1 - ring) + brown[c] * k * (1 - .75 * ss(.0045, .0064, r)) * ring) * (1 - pupil) + 5 * pupil); d[(j * n + i) * 4 + 3] = 255; }
  const t = new T.DataTexture(d, n, n); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// 麈尾：短柄，上面一片扁扁的叶形，两边和顶上是一缕缕的毛
export function whisk() {
  const P = [], N = [], C = [], I = [], quad = (a, b, c, d, n, col) => { const k = P.length / 3; for (const p of [a, b, c, d]) { P.push(...p); N.push(...n); C.push(...col); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const wood = [.12, .045, .02], gold = [.55, .32, .09], ring = 10; const tube = (r0, r1, y0, y1, col) => { for (let i = 0; i < ring; i++) { const a = i / ring * 6.2832, b = (i + 1) / ring * 6.2832, m = (a + b) / 2; quad([Math.cos(a) * r0, y0, Math.sin(a) * r0], [Math.cos(a) * r1, y1, Math.sin(a) * r1], [Math.cos(b) * r1, y1, Math.sin(b) * r1], [Math.cos(b) * r0, y0, Math.sin(b) * r0], [Math.cos(m), 0, Math.sin(m)], col); } };
  tube(.004, .011, -.135, -.125, gold); tube(.0095, .0085, -.125, .10, wood); tube(.012, .012, .10, .112, gold); tube(.010, .006, .112, .30, wood);
  for (let i = 0; i < 150; i++) { const h = (k) => { const s = Math.sin(i * 12.9 + k * 78.2) * 43758.5; return s - Math.floor(s); }, u = i / 149 * 2 - 1, side = Math.sign(u) || 1, t = 1 - Math.abs(u), y0 = .115 + .17 * t, a = side * (1.25 - 1.15 * t ** .8), l = (.085 + .06 * t) * (.85 + .3 * h(1)), z = (h(2) - .5) * .014, d = [Math.sin(a), Math.cos(a)], w = .0026, x1 = d[0] * l, y1 = y0 + d[1] * l + .012, sh = .55 + .45 * h(3), n = [d[0] * .2, .3, z > 0 ? .93 : -.93], col = [.50 * sh, .43 * sh, .33 * sh]; quad([-d[1] * w, y0 + d[0] * w, z * .5], [x1 * .6 - d[1] * w * 1.4, y0 + (y1 - y0) * .55 + d[0] * w * 1.4, z], [x1, y1, z * 1.5], [x1 * .6 + d[1] * w * 1.4, y0 + (y1 - y0) * .55 - d[0] * w * 1.4, z], n, col); quad([-d[1] * w, y0 + d[0] * w, z * .5], [x1 * .6 + d[1] * w * 1.4, y0 + (y1 - y0) * .55 - d[0] * w * 1.4, z], [d[1] * w, y0 - d[0] * w, z * .5], [d[1] * w, y0 - d[0] * w, z * .5], n, col); }
  const g = new T.BufferGeometry(); for (const [k, v] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(k, new T.Float32BufferAttribute(v, 3)); g.setIndex(I); return g;
}
export function sage({ signal, load = null }) {
  const group = new T.Group(), fan = new T.Mesh(whisk(), new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .75 })); group.name = 'vimalakirti-head'; fan.name = 'whisk'; fan.castShadow = fan.receiveShadow = true; group.matrixAutoUpdate = false; const junk = [fan.geometry, fan.material], base = new T.Matrix4(); let ready = false;
  const picture = async (n, srgb) => { const t = await new T.TextureLoader().loadAsync(url(n)); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.wrapS = T.RepeatWrapping; junk.push(t); return t; };
  // head、neck：站直的模型 → 摆好的姿势（已经乘了 bind）；hold：手握着的地方；yaw：人的朝向
  async function attach(head, neck, hold, yaw) {
    const [buffer, map, bump] = await Promise.all([load ? load() : fetch(url('.bin'), { signal }).then((r) => { if (!r.ok) throw new Error('head ' + r.status); return r.arrayBuffer(); }), picture('.webp', true), picture('bump.webp')]); if (signal?.aborted) return;
    const file = readHead(buffer), look = { skin: { color: new T.Color(1.32, 1.30, 1.30), map, bumpMap: bump, bumpScale: 1.1, roughness: .62 }, eye: { map: iris(), roughness: .10, envMapIntensity: 1.4 }, cap: { color: 0x3d363a, roughness: .93, side: T.DoubleSide }, beard: { color: 0xc9c2b6, roughness: .72, side: T.DoubleSide } }; junk.push(look.eye.map);
    const p = new T.Vector3(), q = new T.Vector3(), nh = new T.Matrix3().setFromMatrix4(head), nn = new T.Matrix3().setFromMatrix4(neck);
    for (const part of file.parts) {
      const n = part.position.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const w = part.kind === 'skin' ? part.more[i * 2] / 255 : 1; p.set(part.position[i * 3], part.position[i * 3 + 1] + 1.492, part.position[i * 3 + 2]); q.copy(p).applyMatrix4(neck); p.applyMatrix4(head).lerp(q, 1 - w).toArray(P, i * 3); p.fromArray(part.normal, i * 3); q.copy(p).applyMatrix3(nn); p.applyMatrix3(nh).lerp(q, 1 - w).normalize().toArray(N, i * 3); C.fill(part.more[i * 2 + 1] / 255, i * 3, i * 3 + 3); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(part.uv, 2)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(new T.BufferAttribute(part.index, 1));
      const m = new T.Mesh(g, new T.MeshStandardMaterial({ ...look[part.kind], vertexColors: true })); m.name = 'sage-' + part.kind; m.castShadow = part.kind === 'skin' || part.kind === 'cap'; m.receiveShadow = true; group.add(m); junk.push(g, m.material);
    }
    base.copy(head).invert(); fan.position.copy(hold); fan.rotation.set(.18, yaw + .5, .16, 'YXZ'); (group.parent ?? group).add(fan); ready = true;
  }
  return { group, fan, attach, get ready() { return ready; }, follow(head) { if (ready) { group.matrix.multiplyMatrices(head, base); group.matrixWorldNeedsUpdate = true; } }, dispose() { for (const j of junk) j.dispose(); fan.removeFromParent(); group.removeFromParent(); } };
}
