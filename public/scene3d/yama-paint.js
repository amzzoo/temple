// 静山寺 · 夜摩天的画：枝叶、璎珞、幡的画册，和地上描的云气纹、莲花纹。画在画布上，不下载；颜色由材质上（yama-light.js）。
// 画册的红＝叶的明暗、绿＝金、蓝＝花；地纹的红＝描线、绿＝纹里的底、蓝＝嵌的宝石和落花。
const TAU = Math.PI * 2;
export const CELLS = { broad: [0, 0], willow: [1, 0], bloom: [2, 0], clump: [0, 1], jewels: [1, 1], banner: [2, 1] }; // 画册三列两行
const blank = (T, px) => { const t = new T.DataTexture(new Uint8Array(px), 1, 1); t.needsUpdate = true; return t; };
const red = (v) => `rgb(${Math.round(v * 255)},0,0)`, gold = (v) => `rgb(0,${Math.round(v * 255)},0)`, rose = (v) => `rgb(0,0,${Math.round(v * 255)})`;
const dice = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };

export function paintLeaves(T, low) {
  if (typeof document === 'undefined') return blank(T, [180, 0, 0, 255]);
  const k = low ? .5 : 1, cv = document.createElement('canvas'); cv.width = 1536 * k; cv.height = 1024 * k; const c = cv.getContext('2d'), rnd = dice(5), span = (a, b) => a + (b - a) * rnd(); c.lineCap = 'round';
  // 一片叶：里深外亮，中脉、侧脉、描边；从叶柄 (0,0) 往 -y 长
  const leaf = (x, y, a, l, w, v) => {
    c.save(); c.translate(x, y); c.rotate(a); const out = () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-w * 1.15, -l * .12, -w * .95, -l * .62, 0, -l); c.bezierCurveTo(w * .95, -l * .62, w * 1.15, -l * .12, 0, 0); };
    const g = c.createLinearGradient(-w * .8, -l * .1, w * .7, -l * .9); g.addColorStop(0, red(v * .62)); g.addColorStop(.5, red(v * .8)); g.addColorStop(1, red(Math.min(1, v * 1.04))); out(); c.fillStyle = g; c.fill();
    c.save(); out(); c.clip(); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -l); c.lineTo(w * 1.5, -l); c.lineTo(w * 1.5, 0); c.fillStyle = 'rgba(255,0,0,.13)'; c.fill();
    c.strokeStyle = red(Math.min(1, v * 1.25)); c.lineWidth = Math.max(1, l * .018); for (let i = 1; i < 6; i++) for (const s of [-1, 1]) { const q = -l * (.08 + i * .14); c.beginPath(); c.moveTo(0, q); c.quadraticCurveTo(s * w * .4, q - l * .05, s * w * .85, q - l * .17); c.stroke(); } c.restore();
    c.strokeStyle = `rgb(${Math.round(v * 150)},${Math.round(v * 150)},0)`; c.lineWidth = Math.max(1.2, l * .03); c.beginPath(); c.moveTo(0, l * .06); c.lineTo(0, -l * .93); c.stroke(); out(); c.lineWidth = Math.max(1, l * .016); c.stroke(); c.restore();
  };
  const flower = (x, y, r, n = 8, a0 = 0) => { for (const [q, v] of [[1, .72], [.68, .95]]) for (let i = 0; i < n; i++) { c.save(); c.translate(x, y); c.rotate(a0 + (i + (q < 1 ? .5 : 0)) / n * TAU); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-r * .42 * q, -r * .4 * q, -r * .3 * q, -r * .85 * q, 0, -r * q); c.bezierCurveTo(r * .3 * q, -r * .85 * q, r * .42 * q, -r * .4 * q, 0, 0); const g = c.createLinearGradient(0, 0, 0, -r * q); g.addColorStop(0, rose(v * .55)); g.addColorStop(1, rose(v)); c.fillStyle = g; c.fill(); c.strokeStyle = rose(v * .5); c.lineWidth = r * .03; c.stroke(); c.restore(); } c.beginPath(); c.arc(x, y, r * .2, 0, TAU); c.fillStyle = gold(1); c.fill(); };
  const cell = (key, draw) => { const [i, j] = CELLS[key]; c.save(); c.setTransform(k, 0, 0, k, i * 512 * k, j * 512 * k); c.beginPath(); c.rect(3, 3, 506, 506); c.clip(); draw(); c.restore(); };
  const stem = (pts, w) => { c.strokeStyle = red(.45); c.lineWidth = w; c.beginPath(); c.moveTo(...pts[0]); c.quadraticCurveTo(...pts[1], ...pts[2]); c.stroke(); };
  const spray = (n, size, v0) => { for (let row = 0; row < 2; row++) { for (const [ex, b] of [[95, -.75], [417, .75], [256, 0]]) { stem([[256, 508], [256, 330], [ex, b ? 190 : 60]], 7); for (let i = 0; i < n; i++) { const t = (i + 1) / n, u = 1 - t, x = 256 * u * u + 2 * 256 * u * t + ex * t * t, y = 508 * u * u + 2 * 330 * u * t + (b ? 190 : 60) * t * t; for (const s of i === n - 1 ? [0] : [-1, 1]) leaf(x, y, b * t * 1.1 + s * span(.75, 1.15) + span(-.12, .12), size * span(.85, 1.1), size * .33, Math.min(.98, v0 * (.6 + .3 * row + .28 * t))); } } } };
  cell('broad', () => spray(5, 118, .95));
  cell('bloom', () => { spray(4, 96, .8); for (const [x, y, r] of [[256, 92, 74], [120, 200, 66], [395, 205, 68], [205, 270, 58], [320, 300, 60], [256, 180, 50]]) flower(x, y, r, 8, rnd()); });
  cell('willow', () => { for (let i = 0; i < 7; i++) { const x = 40 + i * 72 + span(-10, 10), l = span(330, 500), b = span(-26, 26); stem([[x * .6 + 102, 2], [x, 90], [x + b, l]], 3.5); for (let y = 26; y < l; y += 21) { const t = y / l, q = x * .6 + 102, px = q * (1 - t) ** 2 + 2 * x * t * (1 - t) + (x + b) * t * t, s = (y / 21 | 0) % 2 ? 1 : -1; leaf(px, y * (.98), Math.PI - s * span(.35, .75), span(40, 56), 9.5, span(.55, .98)); } } });
  cell('clump', () => { for (let i = 0; i < 230; i++) { const t = Math.sqrt(1 - i / 230), a = i * 2.39996, r = 205 * t * span(.9, 1.06), x = 256 + Math.cos(a) * r, y = 262 + Math.sin(a) * r * .92; leaf(x, y, a + Math.PI / 2 + span(-.7, .7), span(44, 66), 17, (.42 + .5 * (1 - (y - 50) / 420)) * span(.8, 1.12)); } });
  cell('jewels', () => { // 璎珞：两串珠、宝牌、铃、流苏
    const bead = (x, y, r, f) => { const g = c.createRadialGradient(x - r * .3, y - r * .3, 0, x, y, r); g.addColorStop(0, f(1)); g.addColorStop(1, f(.5)); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
    for (const s of [-1, 1]) for (let i = 0; i <= 22; i++) { const t = i / 22, a = t * Math.PI; bead(256 + s * (Math.sin(a) * 120 + 6), 14 + t * 250, i % 4 ? 8 : 13, i % 4 ? rose : gold); }
    for (let i = 0; i < 9; i++) bead(256, 20 + i * 24, i % 3 ? 7 : 11, i % 3 ? gold : rose); bead(256, 272, 34, gold); bead(256, 272, 22, rose);
    c.fillStyle = gold(.9); c.beginPath(); c.moveTo(236, 318); c.quadraticCurveTo(232, 370, 200, 392); c.lineTo(312, 392); c.quadraticCurveTo(280, 370, 276, 318); c.closePath(); c.fill(); c.fillStyle = gold(.55); c.fillRect(200, 384, 112, 9); bead(256, 402, 12, gold);
    for (let i = -3; i <= 3; i++) { c.strokeStyle = i % 2 ? gold(.8) : rose(.8); c.lineWidth = 6; c.beginPath(); c.moveTo(256, 410); c.quadraticCurveTo(256 + i * 9, 440, 256 + i * 11, 500); c.stroke(); } });
  cell('banner', () => { // 幡：三节，镶边，中间莲花，底下三条带
    c.fillStyle = red(.75); c.fillRect(150, 6, 212, 330); for (const x of [150, 230, 310]) { c.beginPath(); c.moveTo(x, 330); c.lineTo(x + 52, 330); c.lineTo(x + 52, 480); c.lineTo(x + 26, 506); c.lineTo(x, 480); c.fill(); }
    c.strokeStyle = gold(1); c.lineWidth = 9; c.strokeRect(158, 12, 196, 318); c.lineWidth = 4; c.strokeRect(173, 27, 166, 288); for (const y of [118, 225]) { c.lineWidth = 8; c.beginPath(); c.moveTo(154, y); c.lineTo(358, y); c.stroke(); } for (const x of [150, 230, 310]) { c.lineWidth = 5; c.beginPath(); c.moveTo(x + 4, 334); c.lineTo(x + 4, 478); c.lineTo(x + 26, 500); c.lineTo(x + 48, 478); c.lineTo(x + 48, 334); c.stroke(); }
    for (const y of [70, 171, 272]) flower(256, y, 38, 8, 0); });
  const t = new T.CanvasTexture(cv); t.premultiplyAlpha = true; t.anisotropy = 4; t.colorSpace = T.NoColorSpace; return t;
}

// 地纹：接得起来的一块。clouds：祥云、小莲、散落的花瓣和宝石；lotus：莲花、缠枝
export function paintFloor(T, kind, low) {
  if (typeof document === 'undefined') return blank(T, [0, 0, 0, 255]);
  const N = 1024, k = low ? .5 : 1, cv = document.createElement('canvas'); cv.width = cv.height = N * k; const c = cv.getContext('2d'), rnd = dice(kind === 'clouds' ? 31 : 8), span = (a, b) => a + (b - a) * rnd(); c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, N, N); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
  const wrap = (x, y, r, draw) => { for (const i of [-N, 0, N]) for (const j of [-N, 0, N]) if (x + i > -r && x + i < N + r && y + j > -r && y + j < N + r) { c.save(); c.translate(x + i, y + j); draw(); c.restore(); } };
  const curl = (x, y, r, dir, w) => { c.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40, a = (dir > 0 ? Math.PI : 0) + dir * t * TAU * 1.35, q = r * (1 - t * .86), px = x + Math.cos(a) * q, py = y + Math.sin(a) * q; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.lineWidth = w; c.stroke(); };
  const petal = (n, r, w, fill, line, a0 = 0) => { for (let i = 0; i < n; i++) { c.save(); c.rotate(a0 + i / n * TAU); c.beginPath(); c.moveTo(0, -r * .16); c.bezierCurveTo(-w, -r * .4, -w * .9, -r * .8, 0, -r); c.bezierCurveTo(w * .9, -r * .8, w, -r * .4, 0, -r * .16); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = red(1); c.lineWidth = line; c.stroke(); } c.restore(); } };
  const gem = (r, v = 1) => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = rose(v); c.fill(); c.strokeStyle = red(1); c.lineWidth = r * .3; c.stroke(); };
  const cloud = (s, flip, turn) => { // 如意云头：几个圆并成一朵，后面拖一条越来越细的流云
    c.rotate(turn); c.scale(flip * s, s); const B = [[0, -44, 50], [-62, -6, 42], [62, -6, 42], [-22, 14, 38], [26, 14, 38]]; for (let i = 0; i <= 22; i++) { const t = i / 22; B.push([86 + 175 * t, 18 + Math.sin(t * 5) * 20 - 20 * t, 23 * (1 - t) ** .8 + 1.5]); } for (let i = 0; i <= 12; i++) { const t = i / 12; B.push([-86 - 66 * t, 14 + 16 * Math.sin(t * 3), 17 * (1 - t) + 1.5]); }
    c.globalCompositeOperation = 'source-over'; for (const [grow, col] of [[6, red(1)], [0, 'rgb(0,200,0)']]) { c.fillStyle = col; for (const [x, y, r] of B) { c.beginPath(); c.arc(x, y, r + grow, 0, TAU); c.fill(); } }
    c.strokeStyle = red(1); curl(0, -42, 32, 1, 5); curl(-64, -4, 27, -1, 5); curl(64, -4, 27, 1, 5); c.lineWidth = 3.5; c.beginPath(); for (let i = 2; i <= 18; i++) { const t = i / 22; c.lineTo(86 + 175 * t, 18 + Math.sin(t * 5) * 20 - 20 * t); } c.stroke(); c.globalCompositeOperation = 'lighter'; };
  if (kind === 'clouds') {
    for (const [x, y, s, f, t] of [[190, 170, 1, 1, .3], [740, 130, .85, -1, -.5], [540, 420, 1.15, 1, -.25], [150, 580, .95, -1, .7], [880, 610, 1.05, 1, 1.1], [420, 820, 1.1, -1, .15], [830, 900, .75, 1, -.6], [60, 900, .6, 1, 1.9], [930, 350, .65, -1, 2.4], [350, 330, .5, 1, 2.2]]) wrap(x, y, 290 * s, () => cloud(s, f, t));
    for (const [x, y, r] of [[475, 175, 52], [300, 400, 44], [650, 660, 52], [230, 960, 46], [1000, 160, 40], [620, 930, 40]]) wrap(x, y, r * 1.2, () => { petal(8, r, r * .3, gold(1), 4); petal(8, r * .55, r * .2, rose(.9), 3, .39); });
    for (let i = 0; i < 46; i++) { const x = rnd() * N, y = rnd() * N, r = span(6, 12), a = rnd() * TAU, pet = i % 3; wrap(x, y, 30, () => { c.rotate(a); if (pet) { c.beginPath(); c.moveTo(0, -r * 1.6); c.quadraticCurveTo(r * 1.1, 0, 0, r * 1.4); c.quadraticCurveTo(-r * 1.1, 0, 0, -r * 1.6); c.fillStyle = rose(.7); c.fill(); c.lineWidth = 2; c.strokeStyle = red(.6); c.stroke(); } else gem(r * .7); }); }
  } else {
    const lily = (r) => { petal(12, r, r * .24, gold(.45), 5, .13); petal(8, r * .76, r * .26, gold(.8), 5); petal(8, r * .46, r * .18, rose(.85), 4, .39); gem(r * .12); };
    wrap(512, 512, 330, () => { lily(250); c.beginPath(); c.arc(0, 0, 292, 0, TAU); c.strokeStyle = red(1); c.lineWidth = 7; c.stroke(); c.beginPath(); c.arc(0, 0, 312, 0, TAU); c.lineWidth = 3; c.stroke(); for (let i = 0; i < 24; i++) { c.save(); c.rotate(i / 24 * TAU); c.translate(0, -272); gem(6); c.restore(); } });
    wrap(0, 0, 200, () => { lily(150); c.beginPath(); c.arc(0, 0, 176, 0, TAU); c.strokeStyle = red(1); c.lineWidth = 5; c.stroke(); });
    c.strokeStyle = red(1); for (const [x, y, a] of [[512, 0, 0], [0, 512, Math.PI / 2]]) wrap(x, y, 340, () => { c.rotate(a); for (const s of [-1, 1]) { c.strokeStyle = red(1); c.beginPath(); c.moveTo(s * 330, 0); c.bezierCurveTo(s * 240, -90, s * 140, 90, s * 40, 0); c.lineWidth = 6; c.stroke(); curl(s * 236, -44, 40, s, 5); curl(s * 122, 44, 40, -s, 5); } petal(4, 64, 20, gold(.9), 4); gem(12); });
  }
  const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.colorSpace = T.NoColorSpace; return t;
}
