// 静山寺 · 画面。
// 不常变的部分（天空、远山、近山与寺庙）画到缓存画布里，时辰变化时才重画；
// 每帧只画会动的东西：星、雾、钟、灯、香、烟、人。光晕用预先画好的贴图。
import { SEATS, ACTIONS } from './shared/rules.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const hx = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };

// ---------- 一天的色彩（关键帧之间平滑过渡） ----------
const KEYS = [
  [0, { s0: '#070b12', s1: '#172031', far: '#1e2834', mid: '#161e27', near: '#10171d', ground: '#151b20', fog: '#8a9aab', fogA: 0.07, glow: 1, stars: 1, day: 0.1 }],
  [4.5, { s0: '#0a0f1a', s1: '#222a3c', far: '#232c38', mid: '#1a222b', near: '#131a20', ground: '#171d22', fog: '#8d9aab', fogA: 0.09, glow: 1, stars: 0.9, day: 0.12 }],
  [5.6, { s0: '#1d2840', s1: '#6a5a6e', far: '#4a4f60', mid: '#353b48', near: '#262c34', ground: '#2a2f33', fog: '#c9bfc4', fogA: 0.2, glow: 0.8, stars: 0.35, day: 0.32 }],
  [6.6, { s0: '#4d6688', s1: '#e7b08f', far: '#7d8495', mid: '#5b6373', near: '#3e4651', ground: '#4b4d4e', fog: '#f1e2d8', fogA: 0.28, glow: 0.4, stars: 0.03, day: 0.6 }],
  [8.2, { s0: '#7ea6c9', s1: '#dfe7e6', far: '#93a5ad', mid: '#6f8486', near: '#4c605d', ground: '#6b6c66', fog: '#f3f5f3', fogA: 0.16, glow: 0.08, stars: 0, day: 0.9 }],
  [12, { s0: '#6aa2d0', s1: '#cfe3ec', far: '#8ea9b3', mid: '#688488', near: '#46605b', ground: '#76766e', fog: '#f6f8f8', fogA: 0.08, glow: 0, stars: 0, day: 1 }],
  [15.5, { s0: '#7aa0c2', s1: '#e9dcbc', far: '#9aa2a0', mid: '#727d77', near: '#515c54', ground: '#77736a', fog: '#f4eee0', fogA: 0.09, glow: 0.04, stars: 0, day: 0.92 }],
  [17.6, { s0: '#4f557a', s1: '#e8955d', far: '#7a6670', mid: '#574c58', near: '#3c3540', ground: '#4e4540', fog: '#f0c9a8', fogA: 0.15, glow: 0.55, stars: 0, day: 0.58 }],
  [18.9, { s0: '#252b4a', s1: '#8a5a68', far: '#45404f', mid: '#322f3c', near: '#24232c', ground: '#2a272b', fog: '#b99aa8', fogA: 0.13, glow: 0.88, stars: 0.3, day: 0.28 }],
  [20.5, { s0: '#0b1120', s1: '#1d2639', far: '#202a37', mid: '#182029', near: '#11181e', ground: '#161c21', fog: '#8e9caf', fogA: 0.08, glow: 1, stars: 0.9, day: 0.12 }],
  [24, null],
];
KEYS[KEYS.length - 1][1] = KEYS[0][1];
const KC = KEYS.map(([h, o]) => { const r = { h }; for (const k in o) r[k] = typeof o[k] === 'string' ? hx(o[k]) : o[k]; return r; });
export function palette(h) {
  h = ((h % 24) + 24) % 24;
  let i = 0; while (KC[i + 1].h <= h) i++;
  const a = KC[i], b = KC[i + 1], t = ease((h - a.h) / (b.h - a.h)), r = {};
  for (const k in a) if (k !== 'h') r[k] = Array.isArray(a[k]) ? mixc(a[k], b[k], t) : lerp(a[k], b[k], t);
  return r;
}
const NIGHT = hx('#0a0e13'), WARM = hx('#ffb867'), WARM2 = hx('#ffd59a'), EMBER = hx('#ff8a4a');
const ROBES = ['#7a5b3a', '#5d6670', '#8a6d4a', '#4f5b52', '#6b4e57', '#8b7a5c', '#4d5566', '#7d6a58'];

export function createScene(cv, opts) {
  const { S, hour, label, selected, fps, lowPower } = opts;
  const g = cv.getContext('2d');
  const M = 48; // 视差留边
  let W = 0, H = 0, DPR = 1, L = null, P = palette(12), builtHour = -99, builtAt = 0;
  let stars = [], fogs = [], layers = {}, fogSprite = null, FONT = 'serif';
  let px = 0, pxT = 0, lastDraw = 0, lastT = performance.now();
  const FINE = matchMedia('(pointer:fine)').matches;
  const FX = { bell: null, ripples: [], smoke: [], arcs: [], flares: [], veil: 1, entered: false, meLabelUntil: 0 };
  const lit = (base, floor = 0.18) => mixc(mixc(NIGHT, hx(base), floor + (1 - floor) * P.day), P.s1, 0.1);

  // ---------- 预先画好的光晕贴图 ----------
  function sprite(col, size = 64) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d'), gr = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(0.5, rgba(col, 0.45)); gr.addColorStop(1, rgba(col, 0));
    x.fillStyle = gr; x.fillRect(0, 0, size, size); return c;
  }
  const GLOW = { warm: sprite(WARM), warm2: sprite(WARM2), ember: sprite(EMBER, 32) };
  function glow(c, x, y, r, sp, a) { if (a <= 0.003) return; c.globalAlpha = Math.min(1, a); c.drawImage(sp, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }

  // ---------- 布局 ----------
  function layout() {
    const portrait = H > W * 1.15;
    const gy = Math.round(H * (portrait ? 0.46 : 0.52));
    const tw = portrait ? W * 0.8 : Math.min(W * 0.5, H * 0.85);
    const ground = H - gy, unit = Math.min(W, H);
    const barTop = H - (portrait ? 92 : 96);
    return {
      portrait, gy, tw, cx: W / 2, unit, ground, templeB: gy + tw * 0.03,
      bell: { x: W * (portrait ? 0.13 : 0.15), y: gy + ground * (portrait ? 0.14 : 0.19), s: unit * 0.17 },
      lamp: { x: W * (portrait ? 0.86 : 0.85), y: gy + ground * (portrait ? 0.14 : 0.19), w: unit * (portrait ? 0.21 : 0.22) },
      burner: { x: W / 2, y: gy + ground * (portrait ? 0.21 : 0.27), s: unit * (portrait ? 0.095 : 0.08) },
      seats: seatLayout(gy + ground * (portrait ? 0.33 : 0.41), barTop - 4, portrait),
    };
  }
  function seatLayout(y0, y1, portrait) {
    const cols = portrait ? 9 : clamp(Math.round(W / 64), 7, 13), rows = Math.ceil(SEATS / cols), out = [];
    const rowH = (y1 - y0) / Math.max(1, rows - 1 + 0.6);
    for (let i = 0; i < SEATS; i++) {
      const row = Math.floor(i / cols), col = i % cols, inRow = Math.min(cols, SEATS - row * cols);
      const t = rows > 1 ? row / (rows - 1) : 1, sc = 0.8 + 0.2 * t;
      const spread = Math.min(W * (portrait ? 0.82 + 0.1 * t : 0.6 + 0.3 * t), inRow * 92);
      const x = W / 2 + (inRow > 1 ? ((col - (inRow - 1) / 2) * spread) / (inRow - 1) : 0) + (row % 2 ? (spread / cols) * 0.25 : 0);
      out.push({ x, y: y0 + rowH * (row + 0.3), r: Math.min(rowH * 0.5, (spread / cols) * 0.36, 22) * sc });
    }
    return out;
  }
  function resize() {
    DPR = Math.min(lowPower ? 1.5 : 2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    L = layout();
    stars = Array.from({ length: Math.round((W * H) / 6000) }, () => ({ x: Math.random() * W, y: Math.random() * L.gy * 0.8, r: Math.random() * 1.1 + 0.3, p: Math.random() * 6 }));
    fogs = [];
    for (let b = 0; b < 3; b++) for (let i = 0; i < (lowPower ? 5 : 8); i++) fogs.push({ b, x: Math.random() * W * 1.4 - W * 0.2, dy: (Math.random() - 0.5) * H * 0.04, r: (0.18 + Math.random() * 0.22) * W, v: ((0.004 + Math.random() * 0.008) * W) / 60 });
    FONT = getComputedStyle(document.body).fontFamily;
    builtHour = -99;
  }

  // ---------- 缓存层 ----------
  function layer(name, draw) {
    let c = layers[name];
    if (!c) c = layers[name] = document.createElement('canvas');
    c.width = Math.round((W + 2 * M) * DPR); c.height = Math.round(H * DPR);
    const x = c.getContext('2d'); x.setTransform(DPR, 0, 0, DPR, M * DPR, 0); x.clearRect(-M, 0, W + 2 * M, H);
    draw(x);
  }
  function ridge(x, base, amp, seed, col, detail = 1) {
    x.fillStyle = rgba(col); x.beginPath(); x.moveTo(-M, H);
    for (let X = -M; X <= W + M; X += 6) {
      const u = X / Math.max(W, 700);
      x.lineTo(X, base - amp * (Math.sin(u * 5.1 + seed) * 0.55 + Math.sin(u * 11.3 + seed * 2.1) * 0.28 * detail + Math.sin(u * 27 + seed * 3.7) * 0.1 * detail + 0.35));
    }
    x.lineTo(W + M, H); x.closePath(); x.fill();
  }
  function rebuild(h) {
    P = palette(h); builtHour = h; builtAt = performance.now();
    layer('sky', (x) => {
      const gr = x.createLinearGradient(0, 0, 0, L.gy);
      gr.addColorStop(0, rgba(P.s0)); gr.addColorStop(1, rgba(P.s1));
      x.fillStyle = gr; x.fillRect(-M, 0, W + 2 * M, L.gy + 2);
      const body = (u, col, r, halo) => {
        if (u < -0.05 || u > 1.05) return;
        const X = W * (0.08 + 0.84 * u), Y = L.gy - L.gy * 0.78 * Math.sin(Math.PI * clamp(u, 0, 1)) + L.gy * 0.06;
        const a = clamp(Math.sin(Math.PI * clamp(u, 0, 1)) * 3, 0, 1);
        const gr2 = x.createRadialGradient(X, Y, 0, X, Y, r * 4.5); gr2.addColorStop(0, rgba(col, 0.16 * a * halo)); gr2.addColorStop(1, rgba(col, 0));
        x.fillStyle = gr2; x.beginPath(); x.arc(X, Y, r * 4.5, 0, 7); x.fill();
        x.fillStyle = rgba(col, 0.92 * a); x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill();
      };
      body((h - 5.8) / 13, mixc(hx('#ffd29c'), hx('#fff8e6'), P.day), L.unit * 0.028, 1.3);
      const mu = ((h - 18.6 + 24) % 24) / 11.5;
      if (mu <= 1.05) body(mu, hx('#efe8d2'), L.unit * 0.022, 1);
    });
    layer('far', (x) => ridge(x, L.gy - H * 0.16, H * 0.11, 1.3, P.far));
    layer('mid', (x) => ridge(x, L.gy - H * 0.07, H * 0.075, 4.1, P.mid));
    layer('near', (x) => {
      ridge(x, L.gy - H * 0.005, H * 0.035, 7.7, P.near, 0.6);
      const pc = mixc(P.near, NIGHT, 0.15);
      pine(x, L.cx - L.tw * 0.62, L.gy + 4, L.tw * 0.42, pc); pine(x, L.cx - L.tw * 0.72, L.gy + 4, L.tw * 0.3, pc); pine(x, L.cx + L.tw * 0.64, L.gy + 4, L.tw * 0.38, pc);
      drawGround(x); drawTemple(x);
    });
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const fx = c.getContext('2d'), gr = fx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, rgba(P.fog, 1)); gr.addColorStop(0.6, rgba(P.fog, 0.5)); gr.addColorStop(1, rgba(P.fog, 0));
    fx.fillStyle = gr; fx.fillRect(0, 0, 128, 128); fogSprite = c;
  }
  function pine(x, X, by, h, col) {
    x.fillStyle = rgba(col); x.fillRect(X - h * 0.025, by - h * 0.25, h * 0.05, h * 0.25);
    for (let i = 0; i < 5; i++) {
      const t = i / 5, w = h * (0.36 - t * 0.26), y = by - h * 0.18 - t * h * 0.72;
      x.beginPath(); x.moveTo(X - w, y); x.quadraticCurveTo(X, y - h * 0.05, X + w, y); x.lineTo(X + w * 0.15, y - h * 0.2); x.lineTo(X - w * 0.15, y - h * 0.2); x.closePath(); x.fill();
    }
  }
  function roof(x, cx, yb, hw, h, col, edge) {
    const path = () => {
      x.beginPath(); x.moveTo(cx - hw, yb - h * 0.34);
      x.quadraticCurveTo(cx - hw * 0.86, yb + h * 0.04, cx - hw * 0.6, yb); x.lineTo(cx + hw * 0.6, yb);
      x.quadraticCurveTo(cx + hw * 0.86, yb + h * 0.04, cx + hw, yb - h * 0.34);
    };
    x.fillStyle = rgba(col); path();
    x.quadraticCurveTo(cx + hw * 0.74, yb - h * 0.44, cx + hw * 0.6, yb - h); x.lineTo(cx - hw * 0.6, yb - h);
    x.quadraticCurveTo(cx - hw * 0.74, yb - h * 0.44, cx - hw, yb - h * 0.34); x.fill();
    if (edge) { x.strokeStyle = rgba(edge, 0.55); x.lineWidth = Math.max(1, h * 0.05); path(); x.stroke(); }
  }
  function drawGround(x) {
    const gr = x.createLinearGradient(0, L.gy, 0, H);
    gr.addColorStop(0, rgba(P.ground)); gr.addColorStop(1, rgba(mixc(P.ground, NIGHT, 0.35)));
    x.fillStyle = gr; x.fillRect(-M, L.gy, W + 2 * M, H - L.gy);
    const pc = mixc(P.ground, hx('#c9c3b5'), 0.14 + 0.1 * P.day), topW = L.tw * 0.22, botW = W * (L.portrait ? 0.55 : 0.36);
    x.fillStyle = rgba(pc, 0.55); x.beginPath();
    x.moveTo(L.cx - topW / 2, L.templeB); x.lineTo(L.cx + topW / 2, L.templeB); x.lineTo(L.cx + botW / 2, H); x.lineTo(L.cx - botW / 2, H); x.closePath(); x.fill();
    x.strokeStyle = rgba(mixc(P.ground, NIGHT, 0.5), 0.35); x.lineWidth = 1;
    for (let k = 1; k <= 12; k++) {
      const y = L.templeB + ((H - L.templeB) * (k * k)) / 144, t = (y - L.templeB) / (H - L.templeB), half = lerp(topW, botW, t) / 2;
      x.beginPath(); x.moveTo(L.cx - half, y); x.lineTo(L.cx + half, y); x.stroke();
    }
    if (P.glow > 0.05) { x.save(); x.scale(1, 0.3); glow(x, L.cx, (L.templeB + L.ground * 0.12) / 0.3, L.tw * 0.55, GLOW.warm, 0.13 * P.glow); x.restore(); }
  }
  function drawTemple(x) {
    const cx = L.cx, B = L.templeB, w = L.tw;
    const stone = lit('#8b877c'), wall = lit('#8e4536', 0.22), pillar = lit('#6e2a21', 0.2), roofC = lit('#2e3338', 0.3), roofEdge = lit('#5a6066', 0.3), wood = lit('#4a2a20', 0.2), gold = mixc(lit('#b8914d', 0.35), WARM2, P.glow * 0.5);
    const platH = w * 0.045, platTop = B - platH;
    x.fillStyle = rgba(mixc(stone, NIGHT, 0.15)); x.fillRect(cx - w * 0.46, platTop, w * 0.92, platH);
    x.fillStyle = rgba(stone); x.fillRect(cx - w * 0.47, platTop - w * 0.008, w * 0.94, w * 0.01);
    x.fillStyle = rgba(mixc(stone, hx('#ffffff'), 0.06)); x.beginPath();
    x.moveTo(cx - w * 0.08, platTop); x.lineTo(cx + w * 0.08, platTop); x.lineTo(cx + w * 0.11, B + w * 0.012); x.lineTo(cx - w * 0.11, B + w * 0.012); x.closePath(); x.fill();
    x.strokeStyle = rgba(mixc(stone, NIGHT, 0.4), 0.5); x.lineWidth = 1;
    for (let i = 1; i < 5; i++) { const y = platTop + ((B + w * 0.012 - platTop) * i) / 5, hw = lerp(w * 0.08, w * 0.11, i / 5); x.beginPath(); x.moveTo(cx - hw, y); x.lineTo(cx + hw, y); x.stroke(); }
    const bodyL = cx - w * 0.36, bodyR = cx + w * 0.36, bodyTop = platTop - w * 0.17;
    x.fillStyle = rgba(wall); x.fillRect(bodyL, bodyTop, bodyR - bodyL, platTop - bodyTop - w * 0.008);
    const xs = []; for (let i = 0; i < 6; i++) xs.push(lerp(bodyL + w * 0.012, bodyR - w * 0.012, i / 5));
    const doorCol = mixc(wood, WARM, P.glow * 0.78);
    for (let i = 1; i < 4; i++) {
      const x0 = xs[i] + w * 0.016, x1 = xs[i + 1] - w * 0.016, y0 = bodyTop + w * 0.03, y1 = platTop - w * 0.01;
      x.fillStyle = rgba(doorCol); x.fillRect(x0, y0, x1 - x0, y1 - y0);
      x.strokeStyle = rgba(mixc(wood, NIGHT, 0.3), 0.55 + 0.2 * P.glow); x.lineWidth = Math.max(0.6, w * 0.002);
      for (let k = 1; k < 4; k++) { const xx = lerp(x0, x1, k / 4); x.beginPath(); x.moveTo(xx, y0); x.lineTo(xx, y1); x.stroke(); }
      for (let k = 1; k < 6; k++) { const yy = lerp(y0, y1, k / 6); x.beginPath(); x.moveTo(x0, yy); x.lineTo(x1, yy); x.stroke(); }
    }
    for (const i of [0, 4]) { const x0 = xs[i] + w * 0.02, x1 = xs[i + 1] - w * 0.02; x.fillStyle = rgba(mixc(wood, WARM, P.glow * 0.55)); x.fillRect(x0, bodyTop + w * 0.045, x1 - x0, w * 0.055); }
    x.fillStyle = rgba(pillar); for (const X of xs) x.fillRect(X - w * 0.009, bodyTop, w * 0.018, platTop - bodyTop);
    x.fillStyle = rgba(wood); x.fillRect(bodyL - w * 0.01, bodyTop - w * 0.012, bodyR - bodyL + w * 0.02, w * 0.02);
    const yb = bodyTop + w * 0.004, h1 = w * 0.1;
    roof(x, cx, yb, w * 0.52, h1, roofC, roofEdge);
    const ub = yb - h1 * 0.98, uh = w * 0.07;
    x.fillStyle = rgba(wall); x.fillRect(cx - w * 0.2, ub - uh, w * 0.4, uh);
    x.fillStyle = rgba(mixc(wood, WARM, P.glow * 0.6)); x.fillRect(cx - w * 0.17, ub - uh * 0.78, w * 0.34, uh * 0.5);
    x.fillStyle = rgba(pillar); for (let i = 0; i < 4; i++) x.fillRect(lerp(cx - w * 0.19, cx + w * 0.19, i / 3) - w * 0.006, ub - uh, w * 0.012, uh);
    const pw = w * 0.115, ph = w * 0.036;
    x.fillStyle = rgba(mixc(wood, NIGHT, 0.2)); x.fillRect(cx - pw / 2, ub - uh * 0.9, pw, ph);
    x.strokeStyle = rgba(gold, 0.8); x.lineWidth = Math.max(0.8, w * 0.002); x.strokeRect(cx - pw / 2 + 2, ub - uh * 0.9 + 2, pw - 4, ph - 4);
    x.fillStyle = rgba(gold); x.font = `${Math.max(9, ph * 0.58)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(label('plaque'), cx, ub - uh * 0.9 + ph / 2 + 0.5);
    const yb2 = ub - uh + w * 0.004, h2 = w * 0.085;
    roof(x, cx, yb2, w * 0.33, h2, roofC, roofEdge);
    x.fillStyle = rgba(mixc(roofC, NIGHT, 0.3)); x.fillRect(cx - w * 0.2, yb2 - h2 - w * 0.012, w * 0.4, w * 0.014);
    for (const sd of [-1, 1]) { x.beginPath(); x.moveTo(cx + sd * w * 0.2, yb2 - h2 + w * 0.002); x.quadraticCurveTo(cx + sd * w * 0.215, yb2 - h2 - w * 0.03, cx + sd * w * 0.19, yb2 - h2 - w * 0.04); x.lineTo(cx + sd * w * 0.19, yb2 - h2 - w * 0.01); x.closePath(); x.fill(); }
    for (const sd of [-1, 1]) {
      const lx = cx + sd * w * 0.3, ly = yb + w * 0.03;
      x.strokeStyle = rgba(wood); x.lineWidth = 1; x.beginPath(); x.moveTo(lx, yb - w * 0.005); x.lineTo(lx, ly - w * 0.02); x.stroke();
      if (P.glow > 0.05) glow(x, lx, ly, w * 0.085, GLOW.warm, 0.3 * P.glow);
      x.fillStyle = rgba(mixc(lit('#a8352a', 0.35), hx('#ff7a4a'), P.glow * 0.7)); x.beginPath(); x.ellipse(lx, ly, w * 0.017, w * 0.022, 0, 0, 7); x.fill();
      x.fillStyle = rgba(mixc(wood, NIGHT, 0.2)); x.fillRect(lx - w * 0.009, ly - w * 0.025, w * 0.018, w * 0.005); x.fillRect(lx - w * 0.009, ly + w * 0.02, w * 0.018, w * 0.005);
    }
    if (P.glow > 0.05) glow(x, cx, platTop - w * 0.08, w * 0.35, GLOW.warm, 0.07 * P.glow);
  }

  // ---------- 每帧画的东西 ----------
  function fogBand(b, y, alpha, dt) {
    if (alpha <= 0.003 || !fogSprite) return;
    g.globalAlpha = Math.min(1, alpha * 1.6);
    for (const f of fogs) {
      if (f.b !== b) continue;
      f.x += f.v * dt; if (f.x - f.r > W) f.x = -f.r;
      g.drawImage(fogSprite, f.x + px * (6 + b * 6) - f.r, y + f.dy - f.r * 0.2, f.r * 2, f.r * 0.4);
    }
    g.globalAlpha = 1;
  }
  const serverNow = () => Date.now() + S.offset;

  function drawBell(dt, tms) {
    const { x, y, s } = L.bell, wood = lit('#4a3426', 0.22), roofC = lit('#2e3338', 0.3), bronze = lit('#6f6040', 0.28);
    g.fillStyle = rgba(lit('#7d796f')); g.fillRect(x - s * 0.55, y - s * 0.03, s * 1.1, s * 0.05);
    g.fillStyle = rgba(wood);
    g.fillRect(x - s * 0.45, y - s * 1.08, s * 0.06, s * 1.06); g.fillRect(x + s * 0.39, y - s * 1.08, s * 0.06, s * 1.06);
    const beamY = y - s * 1.08; g.fillRect(x - s * 0.56, beamY - s * 0.05, s * 1.12, s * 0.07);
    roof(g, x, beamY - s * 0.04, s * 0.74, s * 0.3, roofC, lit('#5a6066', 0.3));
    let ang = 0;
    if (FX.bell) { const e = (tms - FX.bell.t0) / 1000; ang = FX.bell.amp * Math.sin(e * 2 * Math.PI * 0.85) * Math.exp(-e / 1.6); if (e > 8) FX.bell = null; }
    g.save(); g.translate(x, beamY + s * 0.02); g.rotate(ang);
    g.fillStyle = rgba(bronze); g.fillRect(-s * 0.03, 0, s * 0.06, s * 0.05);
    g.beginPath();
    g.moveTo(-s * 0.12, s * 0.12); g.quadraticCurveTo(-s * 0.12, s * 0.045, 0, s * 0.045); g.quadraticCurveTo(s * 0.12, s * 0.045, s * 0.12, s * 0.12);
    g.lineTo(s * 0.15, s * 0.5); g.quadraticCurveTo(s * 0.16, s * 0.555, s * 0.195, s * 0.575); g.lineTo(-s * 0.195, s * 0.575); g.quadraticCurveTo(-s * 0.16, s * 0.555, -s * 0.15, s * 0.5); g.closePath(); g.fill();
    g.strokeStyle = rgba(mixc(bronze, NIGHT, 0.35), 0.8); g.lineWidth = Math.max(1, s * 0.012);
    for (const yy of [0.22, 0.42]) { const hw = lerp(0.125, 0.15, (yy - 0.12) / 0.38) * s; g.beginPath(); g.moveTo(-hw, s * yy); g.lineTo(hw, s * yy); g.stroke(); }
    g.restore();
    for (const r of FX.ripples) {
      r.r += L.unit * 0.0016 * dt; if (r.r <= 0) continue; r.a *= Math.pow(0.982, dt);
      g.strokeStyle = rgba(WARM2, r.a); g.lineWidth = 1; g.beginPath(); g.arc(x, beamY + s * 0.32, r.r, 0, 7); g.stroke();
    }
    FX.ripples = FX.ripples.filter((r) => r.a > 0.01);
  }
  function drawLamps(tms) {
    const { x, y, w } = L.lamp, h = w * 0.62, wood = lit('#5a2e24', 0.22), shelf = lit('#4a2a20', 0.2);
    g.fillStyle = rgba(mixc(wood, NIGHT, 0.2));
    g.fillRect(x - w * 0.51, y - h * 0.3, w * 0.035, h * 0.3); g.fillRect(x + w * 0.475, y - h * 0.3, w * 0.035, h * 0.3);
    g.fillRect(x - w * 0.3, y - h - h * 0.12, w * 0.03, h * 0.85); g.fillRect(x + w * 0.27, y - h - h * 0.12, w * 0.03, h * 0.85);
    g.fillRect(x - w * 0.34, y - h - h * 0.14, w * 0.68, h * 0.05);
    g.fillStyle = rgba(lit('#7d796f')); g.fillRect(x - w * 0.56, y - h * 0.02, w * 1.12, h * 0.05);
    const bySlot = new Map(); for (const l of S.offerings.lamp || []) bySlot.set(l.slot, l);
    const slots = ACTIONS.lamp.slots, rows = 4, per = Math.ceil(slots / rows), flick = tms / 120, now = serverNow(), ttl = ACTIONS.lamp.ttl;
    const unlit = mixc(lit('#8a7a5a', 0.3), NIGHT, 0.2), cup = mixc(lit('#b8914d', 0.4), WARM, 0.3 * P.glow);
    for (let i = 0; i < rows; i++) {
      const ty = y - h + (i + 1) * (h / rows), wi = w * (0.55 + (0.45 * i) / (rows - 1));
      g.fillStyle = rgba(shelf); g.fillRect(x - wi / 2, ty - h * 0.03, wi, h * 0.045);
      const ls = Math.min((wi / per) * 0.3, h * 0.045);
      for (let j = 0; j < per; j++) {
        const slot = i * per + j; if (slot >= slots) break;
        const lx = x - wi / 2 + (wi * (j + 0.5)) / per, ly = ty - h * 0.03, it = bySlot.get(slot);
        if (it) {
          const age = now - it.at, k = clamp(age / 1500, 0, 1) * clamp((ttl - age) / 60000, 0, 1);
          const fl = 1 + 0.12 * Math.sin(flick + slot * 1.7) + 0.06 * Math.sin(flick * 2.3 + slot);
          glow(g, lx, ly - ls * 1.2, ls * (6 + 2 * P.glow), GLOW.warm, (0.1 + 0.22 * P.glow) * k);
          g.fillStyle = rgba(WARM2, 0.95 * k); g.beginPath();
          g.moveTo(lx, ly - ls * 2.6 * fl); g.quadraticCurveTo(lx + ls * 0.7, ly - ls * 1.1, lx, ly - ls * 0.6); g.quadraticCurveTo(lx - ls * 0.7, ly - ls * 1.1, lx, ly - ls * 2.6 * fl); g.fill();
          g.fillStyle = rgba(cup);
        } else g.fillStyle = rgba(unlit, 0.8);
        g.beginPath(); g.ellipse(lx, ly - ls * 0.3, ls * 0.9, ls * 0.45, 0, 0, 7); g.fill();
      }
    }
    for (const f of FX.flares) { const k = 1 - (tms - f.t0) / 1500; if (k > 0 && f.kind === 'lamp') glow(g, x, y - h * 0.5, w * 0.7, GLOW.warm2, 0.25 * k); }
  }
  function drawBurner(dt, tms) {
    const { x, y, s } = L.burner, bronze = lit('#6b5636', 0.28), list = S.offerings.incense || [], now = serverNow(), ttl = ACTIONS.incense.ttl, slots = ACTIONS.incense.slots;
    if (list.length && P.glow > 0.05) glow(g, x, y - s * 0.7, s * 1.6, GLOW.warm, Math.min(0.25, 0.04 * list.length) * (0.4 + 0.6 * P.glow));
    g.fillStyle = rgba(mixc(bronze, NIGHT, 0.25));
    for (const dx of [-0.4, 0, 0.4]) g.fillRect(x + dx * s - s * 0.05, y - s * 0.12, s * 0.1, s * 0.14);
    g.fillStyle = rgba(bronze); g.beginPath();
    g.moveTo(x - s * 0.62, y - s * 0.55); g.quadraticCurveTo(x - s * 0.62, y - s * 0.08, x, y - s * 0.08); g.quadraticCurveTo(x + s * 0.62, y - s * 0.08, x + s * 0.62, y - s * 0.55); g.closePath(); g.fill();
    g.fillStyle = rgba(mixc(bronze, hx('#ffffff'), 0.08)); g.fillRect(x - s * 0.68, y - s * 0.61, s * 1.36, s * 0.08);
    g.fillStyle = rgba(bronze); for (const sd of [-1, 1]) { g.fillRect(x + sd * s * 0.5 - s * 0.05, y - s * 0.82, s * 0.1, s * 0.22); g.fillRect(x + sd * s * 0.5 - s * 0.1, y - s * 0.84, s * 0.2, s * 0.05); }
    const top = y - s * 0.61, spawn = lowPower ? 0.06 : 0.14;
    for (const it of list) {
      const age = now - it.at, frac = clamp(age / ttl, 0, 1), born = clamp(age / 1200, 0, 1);
      if (frac >= 1) continue;
      const off = (it.slot / Math.max(1, slots - 1) - 0.5) * 0.9 + (hash(it.id) - 0.5) * 0.04, sx = x + off * s * 0.55, ty = top - s * (0.95 - 0.6 * frac) * born;
      g.strokeStyle = rgba(lit('#8a3a28', 0.3)); g.lineWidth = Math.max(1.2, s * 0.025);
      g.beginPath(); g.moveTo(sx, top); g.lineTo(sx, ty); g.stroke();
      const ea = 0.7 + 0.3 * Math.sin(tms / 300 + off * 9);
      glow(g, sx, ty, s * 0.12, GLOW.ember, 0.5 * ea * born);
      g.fillStyle = `rgba(255,150,90,${ea * born})`; g.beginPath(); g.arc(sx, ty, Math.max(1.1, s * 0.022), 0, 7); g.fill();
      if (FX.smoke.length < (lowPower ? 160 : 360) && Math.random() < spawn * dt * born) FX.smoke.push({ x: sx, y: ty - 2, vx: (Math.random() - 0.5) * 0.08, vy: -(0.32 + Math.random() * 0.2) * L.unit / 700, a: 0.2 + Math.random() * 0.08, r: Math.max(1, s * 0.02), ph: Math.random() * 6, age: 0 });
    }
    for (const f of FX.flares) { const k = 1 - (tms - f.t0) / 1400; if (k > 0 && f.kind === 'incense') glow(g, x, y - s * 0.7, s * 2, GLOW.warm2, 0.3 * k); }
  }
  function drawSmoke(dt) {
    const col = mixc(hx('#cfd2d6'), hx('#e9e6df'), P.day);
    for (const p of FX.smoke) {
      p.age += dt; p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.age * 0.03 + p.ph) * 0.22 + 0.05) * dt;
      p.a *= Math.pow(0.989, dt); p.r += (0.045 * dt * L.unit) / 700;
      g.fillStyle = rgba(col, p.a * (0.55 + 0.45 * P.day)); g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
    }
    FX.smoke = FX.smoke.filter((p) => p.a > 0.012 && p.y > -20);
  }
  function poseOf(p, tms) {
    const a = p.anim; if (!a) return { b: 0, lx: 0 };
    const e = tms - a.t0;
    if (e > a.dur) { p.anim = null; return { b: 0, lx: 0 }; }
    if (a.type === 'worship') return { b: Math.pow(Math.sin(Math.PI * ((e % 2000) / 2000)), 1.4), lx: 0 };
    return { b: 0.8 * Math.pow(Math.sin((Math.PI * e) / a.dur), 1.2), lx: a.dir };
  }
  function drawPeople(tms) {
    const cush = lit('#6a4a2c', 0.25);
    g.fillStyle = rgba(cush, 0.32);
    for (const s of L.seats) { g.beginPath(); g.ellipse(s.x, s.y, s.r * 1.1, s.r * 0.36, 0, 0, 7); g.fill(); }
    if (S.status !== 'live' && S.status !== 'demo') return; // 看不到大家时，不画别人
    const sel = selected();
    for (const p of [...S.people.values()].sort((a, b) => a.seat - b.seat)) {
      const s = L.seats[p.seat]; if (!s) continue;
      let alpha = clamp((tms - p.born) / 1400, 0, 1); if (p.leaving) alpha *= clamp(1 - (tms - p.leaving) / 1400, 0, 1);
      if (p.away) alpha *= 0.38;
      if (alpha <= 0) continue;
      const { x, y, r } = s, { b, lx } = poseOf(p, tms), me = p.id === S.me;
      g.globalAlpha = alpha;
      g.fillStyle = rgba(cush, 0.95); g.beginPath(); g.ellipse(x, y, r * 1.12, r * 0.38, 0, 0, 7); g.fill();
      if (me) { g.strokeStyle = 'rgba(232,184,106,.75)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, y, r * 1.4, r * 0.5, 0, 0, 7); g.stroke(); }
      if (p === sel) { g.strokeStyle = 'rgba(236,229,211,.65)'; g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); g.ellipse(x, y, r * 1.5, r * 0.55, 0, 0, 7); g.stroke(); g.setLineDash([]); }
      const robe = mixc(lit(ROBES[p.color % 8], 0.38), WARM, 0.08 * P.glow);
      const shY = y - r * 1.55 + b * r * 0.6, shX = x + lx * b * r * 0.4, hY = y - r * 2.12 + b * r * 1.1, hX = x + lx * b * r * 0.7;
      if (p.sitting && !p.away) glow(g, hX, hY, r * 2.2, GLOW.warm2, 0.16 + 0.08 * Math.sin(tms / 1300 + p.seat));
      g.fillStyle = rgba(robe); g.beginPath();
      g.moveTo(x - r * 1.02, y - r * 0.05); g.quadraticCurveTo(x - r * 0.98, shY + r * 0.25, shX - r * 0.46, shY);
      g.lineTo(shX + r * 0.46, shY); g.quadraticCurveTo(x + r * 0.98, shY + r * 0.25, x + r * 1.02, y - r * 0.05); g.closePath(); g.fill();
      g.fillStyle = rgba(lit('#b59c82', 0.4)); g.beginPath(); g.arc(hX, hY, r * 0.42, 0, 7); g.fill();
      if (P.glow > 0.3) { g.strokeStyle = rgba(WARM2, 0.18 * P.glow); g.lineWidth = 1; g.beginPath(); g.arc(hX, hY, r * 0.42, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      if (me) {
        if (tms < FX.meLabelUntil) { g.fillStyle = `rgba(232,184,106,${clamp((FX.meLabelUntil - tms) / 1500, 0, 1)})`; g.font = `${Math.max(11, r * 0.8)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillText(label('me'), hX, hY - r * 0.7); }
        else { g.fillStyle = 'rgba(232,184,106,.8)'; g.beginPath(); g.arc(hX, hY - r * 0.85, Math.max(1.4, r * 0.1), 0, 7); g.fill(); }
      }
      g.globalAlpha = 1;
    }
    for (const a of FX.arcs) {
      const k = (tms - a.t0) / 2200; if (k > 1) continue;
      const p = S.people.get(a.from), q = S.people.get(a.to); if (!p || !q) continue;
      const s1 = L.seats[p.seat], s2 = L.seats[q.seat];
      const x1 = s1.x, y1 = s1.y - s1.r * 2.2, x2 = s2.x, y2 = s2.y - s2.r * 2.2, cx = (x1 + x2) / 2, cy = Math.min(y1, y2) - 30 - Math.abs(x2 - x1) * 0.12, fade = Math.sin(Math.PI * k);
      g.strokeStyle = rgba(WARM2, 0.35 * fade); g.lineWidth = 1; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(cx, cy, x2, y2); g.stroke(); g.setLineDash([]);
      const t = ease(clamp(k * 1.3, 0, 1)), bx = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cx + t * t * x2, by = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2;
      glow(g, bx, by, 9, GLOW.warm2, 0.7 * fade);
    }
    FX.arcs = FX.arcs.filter((a) => tms - a.t0 < 2200);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (now - lastDraw < 1000 / fps() - 2) return; // 帧率上限：平时 30，静坐时 10
    lastDraw = now;
    try { draw(now); } catch (e) { console.error(e); }
  }
  function draw(tms) {
    const dt = clamp((tms - lastT) / 16.67, 0, 6); lastT = tms;
    if (!FINE) pxT = Math.sin(tms / 9000) * 0.25;
    px += (pxT - px) * Math.min(1, 0.03 * dt);
    const h = hour();
    if (Math.abs(h - builtHour) > 0.02 || tms - builtAt > 60000) rebuild(h);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    const put = (name, par) => g.drawImage(layers[name], -M + px * par, 0, W + 2 * M, H);
    put('sky', 3);
    if (P.stars > 0.01) for (const s of stars) { g.fillStyle = `rgba(240,236,220,${P.stars * (0.45 + 0.4 * Math.sin(tms / 900 + s.p))})`; g.fillRect(s.x, s.y, s.r, s.r); }
    put('far', 4); fogBand(0, L.gy - H * 0.13, P.fogA * 0.9, dt);
    put('mid', 9); fogBand(1, L.gy - H * 0.05, P.fogA, dt);
    put('near', 12); fogBand(2, L.gy + L.ground * 0.06, P.fogA * 0.55, dt);
    drawBell(dt, tms); drawLamps(tms); drawBurner(dt, tms); drawSmoke(dt); drawPeople(tms);
    FX.flares = FX.flares.filter((f) => tms - f.t0 < 1600);
    if (FX.veil > 0.002) { if (FX.entered) FX.veil *= Math.pow(0.975, dt); g.fillStyle = rgba(mixc(P.fog, NIGHT, 0.55), FX.veil * 0.92); g.fillRect(0, 0, W, H); }
  }

  // ---------- 点击 ----------
  function personAt(x, y) {
    if (S.status !== 'live' && S.status !== 'demo') return null;
    let best = null, bd = 1e9;
    for (const p of S.people.values()) {
      if (p.leaving) continue; const s = L.seats[p.seat]; if (!s) continue;
      const d = Math.hypot(x - s.x, (y - (s.y - s.r * 1.1)) * 0.8);
      if (d < Math.max(s.r * 1.6, 18) && d < bd) { bd = d; best = p; }
    }
    return best;
  }
  function hit(x, y) {
    const p = personAt(x, y); if (p) return { kind: 'person', p };
    const b = L.bell; if (Math.abs(x - b.x) < b.s * 0.6 && y > b.y - b.s * 1.35 && y < b.y + 4) return { kind: 'bell' };
    const u = L.burner; if (Math.hypot(x - u.x, y - (u.y - u.s * 0.6)) < u.s * 1.1) return { kind: 'incense' };
    const l = L.lamp; if (Math.abs(x - l.x) < l.w * 0.52 && y > l.y - l.w * 0.7 && y < l.y + 4) return { kind: 'lamp' };
    return null;
  }

  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') pxT = (e.clientX / W - 0.5) * 2; });
  addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);

  return {
    FX, hit, palette: () => P,
    seat: (p) => L.seats[p.seat],
    invalidate() { builtHour = -99; FONT = getComputedStyle(document.body).fontFamily; },
    ring() { FX.bell = { t0: performance.now(), amp: 0.16 }; FX.ripples.push({ r: 6, a: 0.55 }, { r: -18, a: 0.45 }, { r: -44, a: 0.35 }); },
    flare(kind) { FX.flares.push({ kind, t0: performance.now() }); },
    arc(from, to) { FX.arcs.push({ from, to, t0: performance.now() }); },
    get width() { return W; },
  };
}
