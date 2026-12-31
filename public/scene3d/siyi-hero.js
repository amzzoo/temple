// 静山寺 · 龙宫海边欣乐园的思夷华树走近时换上的高精度件（#783 第 16 件）。形体 siyi-carve.js（worker 里算），材质 siyi-material.js。接线照 docs/sutra/places/naga.md「高精度的思夷华树」。
//   load(T, { air, low, slots, uniforms, fade, made, less }) → hero.js 要的 { meshes, textures, place(spots), dispose }：四次画完。spot = { x, y, z, turn?, scale? }；air：naga-water.js 的 WATER；made：worker 里先算好的 carve(low)。
//   场景里的花（blossom）每一簇一个实例，原点散在枝头，圈要圈得住整个树冠：BOXES。
import { TREE } from '../shared/naga.js';
import { plant } from './nirmana-hero.js';
import { PARTS, carve } from './siyi-carve.js';
import { siyiMaterial } from './siyi-material.js';

export const WORK = ['siyi-carve.js', 'carve'], REPLACES = ['tree', 'blossom'], BOXES = [[0, 5, 0, 7.5, 6.5, 7.5]];
export const SPOTS = [{ x: TREE.x, y: 0, z: TREE.z, boxes: BOXES.map(([x, y, z, ...r]) => [x + TREE.x, y, z + TREE.z, ...r]) }];
const CLOSE = 3.2, LEAVE = 4.2, SWAP = 800; // 镜头离最近的一朵不到 CLOSE 米换成少的，过了 LEAVE 米换回来，SWAP 毫秒换完
//   less：再给一份 carve(true)，镜头贴着花、花占满画面的时候花叶换成手机那一档（那时最费，每格多 2.4 毫秒）；要每一帧叫 tend(毫秒, 镜头)
export function load(T, { air, low = false, slots = 1, uniforms = {}, fade = null, made = carve(low), less: rough = null } = {}) {
  const less = rough && { value: 0 }, kit = (parts, m, few) => plant(T, { name: few ? 'siyi-less' : 'siyi-hero', parts, made: m, slots, reach: [7.5, 11], paint: (part) => siyiMaterial(T, { part, air, uniforms, fade, less, few }) }), full = kit(PARTS, made, false);
  if (!rough) return full;
  const few = kit(PARTS.filter((p) => p !== 'wood'), rough, true), crown = full.meshes.filter((m) => !m.name.endsWith('wood')), at = made.crowds.bloom.at; let now = [], want = 0, last = null;
  const show = () => { if (!now.length) return; for (const m of crown) m.visible = less.value < 1; for (const m of few.meshes) m.visible = less.value > 0; };
  const gap = ({ x, y, z }) => { let d = 1e9; for (const s of now) for (let i = 0; i < at.length; i += 16) d = Math.min(d, Math.hypot(at[i + 12] + s.x - x, at[i + 13] + s.y - y, at[i + 14] + s.z - z)); return d; };
  return { meshes: [...full.meshes, ...few.meshes], textures: [], less,
    place(spots) { now = spots; full.place(spots); few.place(spots); show(); },
    tend(tms, eye) { const dt = last === null ? 0 : Math.min(60, Math.max(0, tms - last)); last = tms; if (!now.length || !eye) return; const d = gap(eye); want = d < (want ? LEAVE : CLOSE) ? 1 : 0; if (less.value === want) return; less.value = want ? Math.min(1, less.value + dt / SWAP) : Math.max(0, less.value - dt / SWAP); show(); },
    dispose() { full.dispose(); few.dispose(); } };
}
