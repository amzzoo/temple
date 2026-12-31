// 壁画一格画多少，照份量数，不照钟：电脑忙的时候（几套测试一起跑），照钟量的一格会从几毫秒变成一百毫秒，没有改坏也失败（2026-12-31）。
// 画的时候 performance.now 换成照份量走的钟：一笔要看多少个像素、排了几笔，算出「几毫秒」。画家（wallPainter）照这个钟停，所以一格画多少每次都一样。
import { Brush } from '../public/scene3d/cave-kit.js';
const { max, min, floor, ceil, round } = Math;
export const PIXELS = 20000, STROKES = 400; // 一毫秒看两万个像素、排四百笔：比开发机慢一些
export function paintClock() {
  const real = performance.now, { stroke, fill, draw } = Brush.prototype; let ms = 0;
  Brush.prototype.stroke = function (x0, y0, x1, y1, ...rest) { const w = min(this.w - 1, ceil(x1 * this.kx) + 1) - max(0, floor(x0 * this.kx) - 1) + 1, h = min(this.h - 1, ceil(y1 * this.ky) + 1) - max(0, floor(y0 * this.ky) - 1) + 1; ms += max(0, w) * max(0, h) / PIXELS; return stroke.call(this, x0, y0, x1, y1, ...rest); };
  Brush.prototype.fill = function (c, y0 = 0, y1 = this.mh) { const out = fill.call(this, c, y0, y1), f = this.q.pop(); this.q.push(() => { ms += this.w * max(0, min(this.h, round(y1 * this.ky)) - max(0, round(y0 * this.ky))) / PIXELS; f(); }); return out; };
  Brush.prototype.draw = function (...a) { ms += 1 / STROKES; return draw.apply(this, a); };
  performance.now = () => ms;
  return { get ms() { return ms; }, stop() { performance.now = real; Object.assign(Brush.prototype, { stroke, fill, draw }); } };
}
