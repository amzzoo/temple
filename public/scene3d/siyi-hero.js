// 静山寺 · 龙宫海边欣乐园的思夷华树走近时换上的高精度件（#783 第 16 件）。形体 siyi-carve.js（worker 里算），材质 siyi-material.js。接线照 docs/sutra/places/naga.md「高精度的思夷华树」。
//   load(T, { air, low, slots, uniforms, fade, made }) → hero.js 要的 { meshes, textures, place(spots), dispose }：四次画完。spot = { x, y, z, turn?, scale? }；air：naga-water.js 的 WATER；made：worker 里先算好的 carve(low)。
//   场景里的花（blossom）每一簇一个实例，原点散在枝头，圈要圈得住整个树冠：BOXES。
import { TREE } from '../shared/naga.js';
import { plant } from './nirmana-hero.js';
import { PARTS, carve } from './siyi-carve.js';
import { siyiMaterial } from './siyi-material.js';

export const WORK = ['siyi-carve.js', 'carve'], REPLACES = ['tree', 'blossom'], BOXES = [[0, 5, 0, 7.5, 6.5, 7.5]];
export const SPOTS = [{ x: TREE.x, y: 0, z: TREE.z, boxes: BOXES }];
export const load = (T, { air, low = false, slots = 1, uniforms = {}, fade = null, made = carve(low) } = {}) => plant(T, { name: 'siyi-hero', parts: PARTS, made, slots, reach: [7.5, 11], paint: (part) => siyiMaterial(T, { part, air, uniforms, fade }) });
