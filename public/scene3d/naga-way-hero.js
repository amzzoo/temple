// 静山寺 · 龙宫主路两边的幢幡、大殿里的座和座前的几：高精度件怎么装（#783 第 20、21 件）。形体在 naga-way-carve.js，材质是龙宫自己的（native-hero.js）。
import * as T from '../vendor/three.module.min.js';
import { native } from './native-hero.js';
import { BANNERS, ROWS, HALL, FLOOR } from '../shared/naga.js';

const HY = FLOOR + HALL.high, TAU = Math.PI * 2, BIG = 1.6, GAP = 2.3, topOf = (r) => (r.high ? .62 : .26); // 同 naga-scene.js 摆的、naga-parts.js 的 seatRow
const put = (x, y, z, a = 0, s = 1) => new T.Matrix4().makeRotationY(a).scale(new T.Vector3(s, s, s)).setPosition(x, y, z), FILE = 'naga-way-carve.js';
// 龙宫的材质照每一件的原点把明暗差开一点（naga-water.js 的 vC）。座原来一排是一件，现在一座一件，补回同一个明暗
const vary = (x, z) => { const s = Math.sin(x * 12.9 + z * 78.2) * 43.7; return .88 + .2 * (s - Math.floor(s)); };
const turn = (r) => (r.x > 0 ? Math.PI : 0), five = (r) => [-2, -1, 0, 1, 2].map((i) => ({ x: r.x - .35 * Math.cos(turn(r)), z: r.z + i * GAP * Math.cos(turn(r)) }));
export const banners = () => BANNERS.map(({ x, z }) => ({ x, y: FLOOR, z, mid: 5, size: 5.4, boxes: [[x, FLOOR, z, .1, .1, .1]] }));
export const rows = () => ROWS.map((r) => ({ x: r.x, y: HY, z: r.z, row: r, kind: r.high ? '外排' : '里排', mid: 1.1, size: 6, area: [r.x - r.hw, r.z - r.hd, r.x + r.hw, r.z + r.hd], boxes: [[r.x, HY + .3, r.z, r.hw, .6, r.hd]] }));
export const place = {
  banner: (s) => [put(s.x, FLOOR, s.z, 0, BIG)], high: ({ row: r }) => (r.high ? [put(r.x, HY, r.z, turn(r))] : []), low: ({ row: r }) => (r.high ? [] : [put(r.x, HY, r.z, turn(r))]),
  seat: ({ row: r }) => five(r).map(({ x, z }) => put(x, HY + topOf(r), z, turn(r))), meal: ({ row: r }) => [-2, -1, 0, 1, 2].map((i) => put(r.x - Math.sign(r.x) * .98, HY + topOf(r), r.z + i * GAP, TAU / 4, .95)),
};
const dye = ({ row: r }, i) => { const p = five(r)[i]; return vary(r.x, r.z) / vary(p.x, p.z); };
// mat：场景的材质，cut 会在人被挡住的时候挖洞（同原来的 -cut）；was(名字) → 原来那几个网格
// 装好的那几件每格叫一次 tend（naga-scene.js）：挡住人的才换成会挖洞的
export const pieces = ({ mat, was, kits = new Set() }) => { const kept = (kit) => { const { dispose } = kit; kits.add(kit); kit.dispose = () => { kits.delete(kit); dispose(); }; return kit; }; return [
  { key: '幢幡', near: 13, far: 16.5, fade: 900, tiers: { hero: { slots: 2, faces: 2 * 10000 }, mid: { slots: 2, faces: 2 * 3200 } }, spots: banners(),
    load: async ({ tier, slots, uniforms, away }) => kept(native({ parts: [{ name: 'banner', made: (await away(FILE, 'carve', tier !== 'hero')).banner, max: slots, material: mat.thin, cut: { material: mat.cut, r: 5.2, y: 6 }, tint: true, at: place.banner }], was: was(/^banner(-cut)?$/), uniforms })) },
  { key: '大殿的座', near: 7.6, far: 10, fade: 900, tiers: { hero: { slots: 2, faces: 2 * 30000 }, mid: { slots: 2, faces: 2 * 12400 } }, spots: rows(),
    load: async ({ tier, slots, uniforms, away }) => { const made = await away(FILE, 'seats', tier !== 'hero'); return kept(native({ parts: [...['high', 'low', 'seat', 'meal'].map((k) => ({ name: `seats-${k}`, made: made[k], max: slots * (k === 'seat' || k === 'meal' ? 5 : 1), material: mat.solid, tint: true, at: place[k], ...(k === 'seat' && { dye, cut: { material: mat.cut, r: 3.4, y: .8 } }) }))], was: was(/^(seats-high|seats-low|meal)(-cut)?$/), uniforms })); } },
]; };
