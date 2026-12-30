// 静山寺 · 祇陀太子的树林：芒果（果树）、娑罗（叶树）、开白花的树（花树）、菩提。树干、大枝是真的形体，叶子是一簇簇的贴图卡片。
// 叶子的法线照树冠的圆，不照卡片，所以一棵树是一整团圆的光影；背光的叶子透出黄绿。
import * as T from '../vendor/three.module.min.js';
import { rnd, span, reseed } from './naga-parts.js';
import { seeded } from './effects-config.js';
import { Form } from './jeta-forms.js';

const PI = Math.PI, V = (x, y, z) => new T.Vector3(x, y, z);
// 每一种：第一根枝多高、树冠多宽多高、几团叶、一团几片、一片多大、叶色、干的颜色和粗细
export const KINDS = [
  { name: 'mango', fork: 4.2, spread: 4.5, top: 10.8, blobs: 8, cards: 22, size: 2, tones: [0x6d8848, 0x5b7840, 0x86944e], bark: 0x6d5743, r: .62 },
  { name: 'sal', fork: 6.2, spread: 3.7, top: 15.2, blobs: 8, cards: 21, size: 1.95, tones: [0x84994f, 0x6e8b49, 0x9ba65c], bark: 0x7c6a58, r: .54 },
  { name: 'flower', fork: 3.9, spread: 4.1, top: 9.6, blobs: 7, cards: 21, size: 1.9, tones: [0xa3b072, 0x90a263, 0xb5bb85], bark: 0x8a7a66, r: .52 },
  { name: 'bodhi', fork: 4, spread: 6, top: 13, blobs: 11, cards: 24, size: 2.1, tones: [0x8aa556, 0x76954d, 0x9fb066], bark: 0x8b7c6c, r: .95 },
];

// ---------- 叶子的图：2×2 格，每格一簇 ----------
export function atlas() {
  if (typeof document === 'undefined') return null;
  const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n * 2; const c = cv.getContext('2d'), r = seeded(7150);
  const leaf = { // 从叶柄往外画；l 长 w 宽
    mango: (l, w) => { c.moveTo(0, 0); c.bezierCurveTo(l * .3, -w, l * .7, -w * .9, l, 0); c.bezierCurveTo(l * .7, w * .9, l * .3, w, 0, 0); },
    sal: (l, w) => { c.moveTo(0, 0); c.bezierCurveTo(l * .05, -w * 1.25, l * .75, -w * 1.2, l, 0); c.bezierCurveTo(l * .75, w * 1.2, l * .05, w * 1.25, 0, 0); },
    bodhi: (l, w) => { c.moveTo(l * .06, 0); c.bezierCurveTo(-l * .12, -w * 1.5, l * .55, -w * 1.25, l * .74, -w * .16); c.quadraticCurveTo(l * .85, -w * .04, l, 0); c.quadraticCurveTo(l * .85, w * .04, l * .74, w * .16); c.bezierCurveTo(l * .55, w * 1.25, -l * .12, w * 1.5, l * .06, 0); },
  };
  KINDS.forEach(({ name }, k) => {
    c.save(); c.translate((k % 2) * n, Math.floor(k / 2) * n); c.beginPath(); c.rect(4, 4, n - 8, n - 8); c.clip();
    const shape = leaf[name] || leaf.sal, [L, W, count] = { mango: [66, 9.5, 21], sal: [50, 17, 19], flower: [40, 10, 22], bodhi: [48, 17, 19] }[name];
    for (let b = 0; b < count; b++) { // 一根根小枝，枝头一圈叶
      const a = b * 2.4 + r() * .5, q = 178 * Math.sqrt((b + .4) / count), x = n / 2 + Math.cos(a) * q, y = n / 2 + Math.sin(a) * q * .92; c.strokeStyle = 'rgba(96,82,54,1)'; c.lineWidth = 3; c.beginPath(); c.moveTo(n / 2 + (x - n / 2) * .35, n / 2 + (y - n / 2) * .35 + 14); c.quadraticCurveTo((x + n / 2) / 2, (y + n / 2) / 2 - 8, x, y); c.stroke();
      const m = name === 'mango' ? 10 : 9;
      for (let i = 0; i < m; i++) {
        const t = i / m * PI * 2 + r() * .7, droop = name === 'mango' || name === 'bodhi' ? .55 : .15, l = L * (.72 + r() * .45), v = 150 + r() * 95, dy = Math.sin(t) + droop, g = Math.atan2(dy, Math.cos(t)); c.save(); c.translate(x + Math.cos(g) * 5, y + Math.sin(g) * 5); c.rotate(g); c.beginPath(); shape(l, W * (.8 + r() * .4)); c.fillStyle = `rgb(${v * .96},${v},${v * .78})`; c.fill();
        c.strokeStyle = `rgba(255,255,225,.34)`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(l * .92, 0); c.stroke(); c.fillStyle = 'rgba(20,34,10,.16)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(l, 0); c.quadraticCurveTo(l * .5, W * 1.1, 0, 0); c.fill(); c.restore();
      }
      if (name === 'flower' && b % 3 !== 1) for (let i = 0; i < 8; i++) { const t = r() * 6.3, d = 26 * Math.sqrt(r()), X = x + Math.cos(t) * d, Y = y + Math.sin(t) * d - 6; for (let p = 0; p < 5; p++) { const e = p * 1.257 + t; c.fillStyle = p % 2 ? '#fffdf2' : '#fff4dc'; c.beginPath(); c.ellipse(X + Math.cos(e) * 5.5, Y + Math.sin(e) * 5.5, 6, 3.6, e, 0, 7); c.fill(); } c.fillStyle = '#f0c040'; c.beginPath(); c.arc(X, Y, 2.6, 0, 7); c.fill(); }
      if (name === 'mango' && b % 5 === 2) { c.fillStyle = '#ffd56a'; c.beginPath(); c.ellipse(x + 6, y + 30, 10, 13, .2, 0, 7); c.fill(); c.strokeStyle = 'rgba(90,80,40,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 5, y + 18); c.stroke(); }
      if (name === 'sal' && b % 4 === 1) for (let i = 0; i < 9; i++) { c.fillStyle = '#f3ecc4'; c.beginPath(); c.arc(x + (r() - .5) * 34, y - 8 + (r() - .5) * 26, 3 + r() * 2, 0, 7); c.fill(); }
    }
    c.restore();
  });
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function leafMaterial(map, shade) {
  const m = shade(new T.MeshLambertMaterial({ map, side: T.DoubleSide, alphaTest: .4, shadowSide: T.DoubleSide }), { key: 'leaf',
    vert: 'vNormal=normalize(normalMatrix*round_); vCard=round_; { float s=clock*.9+instanceMatrix[3].x*.3+instanceMatrix[3].z*.2; transformed.x+=sin(s)*.012; transformed.y+=sin(s*1.3)*.009; }', // 微微地摇
    body: 'float lv=max(0.,log2(max(length(dFdx(vMapUv)),length(dFdy(vMapUv)))*1024.)); diffuseColor.rgb/=max(diffuseColor.a,.25); diffuseColor.a*=1.+lv*.28; vec3 cn=normalize(cross(dFdx(wpos),dFdy(wpos))); diffuseColor.a*=smoothstep(.1,.36,abs(dot(cn,normalize(cameraPosition-wpos))));' }); // 侧对镜头的卡片淡掉，不会像一根根刺
  const base = m.onBeforeCompile; m.onBeforeCompile = (s) => {
    base(s); s.vertexShader = 'attribute vec3 round_; varying vec3 vCard;\n' + s.vertexShader;
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]*;/, 'float faceDirection = 1.;'))
      .replace('#include <lights_lambert_pars_fragment>', T.ShaderChunk.lights_lambert_pars_fragment.replace(/vec3 irradiance = dotNL \* directLight.color;/, `float raw=dot(geometryNormal,directLight.direction); float back=pow(saturate(dot(-geometryViewDir,directLight.direction)),2.); dotNL=saturate(raw*.62+.38);
      vec3 irradiance=dotNL*directLight.color; reflectedLight.directDiffuse+=directLight.color*vec3(.85,1.,.28)*material.diffuseColor*(.08+.45*back)*.6;`));
    s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', T.ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0[\s\S]*?\) \* 0\.2;/, 'shadow = texture( shadowMap, shadowCoord.xyz );')); // 叶子上的影子取一次就够，地面照旧五次
  }; return m;
}

// ---------- 一棵树：干和枝进 bark，叶簇的位置进 rows ----------
export function grow(bark, rows, { x, z, kind, s = 1, y = 0 }, density = 1, plain = false) { // plain：园外的树，枝少画几根
  const k = KINDS[kind], turn = rnd() * 6.3, lean = span(-.35, .35), H = k.top * s, F = k.fork * (.8 + .2 * s), R = k.spread * s, tone = new T.Color(k.tones[Math.floor(rnd() * 3)]), old = .9 + rnd() * .2, center = V(x, y + (F + H) / 2 + .6, z);
  bark.at(new T.Matrix4().makeRotationY(turn).setPosition(x, y, z), (f) => {
    const n = plain ? 6 : 9, r = k.r * s, rows = plain ? [[-.4, 1.6], [.6, 1.1], [F, .74]] : [[-.2, 1.75], [.12, 1.42], [.5, 1.12], [1.1, .96], [2.4, .84], [F, .74]], flute = (a) => 1 + (kind === 3 ? .16 : .09) * Math.sin(a * 5 + turn) + .05 * Math.sin(a * 3);
    f.skin(n, rows.length - 1, (u, v) => { const [h, q] = rows[Math.round(v * (rows.length - 1))], a = u * PI * 2, w = r * q * (1 + (flute(a) - 1) * (h < 1 ? 1.7 : .8)); return [Math.cos(a) * w + lean * h * .12, h, Math.sin(a) * w]; }, { wrap: true, flip: true, uv: (u, v) => [u * 3, rows[Math.round(v * (rows.length - 1))][0] * .4], tint: (u, v) => [k.bark, (.62 + .4 * Math.min(1, v * 2.2)) * old] });
    f.uvs = null; for (let i = 0; i < k.blobs - 2; i += plain ? 2 : 1) { const a = i / (k.blobs - 2) * PI * 2, e = R * span(.52, .68), t = F + (H - F) * (.3 + .3 * (i % 3) / 2); f.ink(k.bark, .95 * old).tube([V(lean * F * .12, F - .75 + .16 * (i % 3), 0), V(Math.cos(a) * e * .42, F + (t - F) * .45, Math.sin(a) * e * .42), V(Math.cos(a) * e, t, Math.sin(a) * e)], [r * .5, r * .3, r * .1], plain ? 4 : 6); }
    f.ink(k.bark, .95 * old).tube([V(lean * F * .12, F - .3, 0), V(.2, (F + H) / 2, .1), V(0, H * .9, 0)], [r * .72, r * .4, r * .08], plain ? 4 : 7);
  });
  for (let b = 0; b < k.blobs; b++) { // 一团团叶：外圈一圈，中间一团，顶上一团
    const rim = b < k.blobs - 2, a = turn * -1 + b / (k.blobs - 2) * PI * 2, e = rim ? R * .6 : R * .12, t = rim ? F + (H - F) * (.34 + .3 * (b % 3) / 2) : b === k.blobs - 2 ? F + (H - F) * .62 : H * .92, cx = x + Math.cos(a) * e, cz = z + Math.sin(a) * e, br = R * (rim ? .52 : .56), bh = (H - F) * (rim ? .26 : .24);
    for (let i = 0, n = Math.max(3, Math.round(k.cards * density)); i < n; i++) {
      const u = 1 - 1.75 * (i + .5) / n, q = Math.sqrt(1 - u * u), g = i * 2.4 + b, p = V(cx + Math.cos(g) * q * br, y + t + u * bh, cz + Math.sin(g) * q * br), nrm = p.clone().sub(center).divide(V(R, (H - F) * .55, R)).normalize().multiplyScalar(.6).add(V(Math.cos(g) * q, u, Math.sin(g) * q).multiplyScalar(.55)).normalize();
      const deep = Math.min(1, p.clone().sub(center).divide(V(R, (H - F) * .6, R)).length()), light = (.5 + .5 * deep) * (.82 + .18 * Math.max(-1, nrm.y)) * span(.88, 1.12) * old, c = tone.clone().multiplyScalar(light); if (rnd() < .07) c.lerp(new T.Color(0xc9a03e), .4);
      rows[kind].push({ p, n: nrm, c, s: k.size * s * span(.85, 1.2) * Math.min(1.8, density ** -.5) });
    }
  }
}
export function shrub(rows, x, y, z, s, kind = 1) { for (let i = 0; i < 5; i++) { const a = i * 2.4, n = V(Math.cos(a) * .6, .75, Math.sin(a) * .6).normalize(); rows[kind].push({ p: V(x + Math.cos(a) * s * .5, y + s * (.35 + .12 * (i % 3)), z + Math.sin(a) * s * .5), n, c: new T.Color([0x5d7d3c, 0x72904a, 0x4f7038][i % 3]).multiplyScalar(span(.75, 1)), s: s * span(1, 1.35) }); } }
export async function foliage(rows, material, breathe = () => {}) { // 每一种叶一个 InstancedMesh
  const o = new T.Object3D(), q = new T.Quaternion(), look = V(0, 0, 1);
  const out = []; for (const [k, all] of rows.entries()) {
    await breathe(); const list = [...all].sort((a, b) => cell(a.p) - cell(b.p));
    const g = new T.PlaneGeometry(1, 1), uv = g.attributes.uv, N = new Float32Array(list.length * 3), m = new T.InstancedMesh(g, material, list.length); for (let i = 0; i < 4; i++) uv.setXY(i, (uv.getX(i) + k % 2) / 2, (uv.getY(i) + 1 - Math.floor(k / 2)) / 2);
    list.forEach(({ p, n, c, s }, i) => { o.position.copy(p); o.quaternion.setFromUnitVectors(look, n.clone().add(V(span(-.7, .7), span(-.6, .3), span(-.7, .7))).normalize()).multiply(q.setFromAxisAngle(look, span(-.8, .8))); o.scale.set(s, s * .92, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c); N.set([n.x, n.y, n.z], i * 3); });
    g.setAttribute('round_', new T.InstancedBufferAttribute(N, 3)); m.computeBoundingSphere(); m.name = 'leaves-' + KINDS[k].name; m.castShadow = m.receiveShadow = true; m.userData.cells = list.reduce((a, r, i) => { const id = cell(r.p); if (a.at(-1)?.id !== id) a.push({ id, from: i, x: (Math.floor(r.p.x / CELL) + .5) * CELL, z: (Math.floor(r.p.z / CELL) + .5) * CELL }); a.at(-1).to = i + 1; return a; }, []); out.push(m);
  }
  return out;
}
const CELL = 8, cell = (p) => (Math.floor(p.x / CELL) + 50) * 200 + Math.floor(p.z / CELL) + 50;
// 近的叶子先画：后面被挡住的显卡就不用算。照 8 米一格排，走了 5 米才重排
export function nearFirst(meshes) {
  const own = meshes.map((m) => [m.instanceMatrix, m.instanceColor, m.geometry.attributes.round_].map((a) => ({ a: a.setUsage(T.DynamicDrawUsage), all: a.array.slice(), s: a.itemSize }))); let at = null;
  return (f) => {
    if (at && Math.hypot(f.x - at.x, f.z - at.z) < 5) return; at = { x: f.x, z: f.z };
    meshes.forEach((m, i) => { let n = 0; for (const c of [...m.userData.cells].sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))) { for (const { a, all, s } of own[i]) a.array.set(all.subarray(c.from * s, c.to * s), n * s); n += c.to - c.from; } for (const { a } of own[i]) a.needsUpdate = true; });
  };
}
export const barkForm = () => new Form();
export { reseed };
