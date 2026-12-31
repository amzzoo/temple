// 静山寺 · 兜率天听法的五位天众（#785）：在七宝大师子座前的两边，坐花座或立着合掌。座是弥勒的，空着，只加一点光（tushita-scene.js）。
// 依据见 docs/sutra/figures/scene-people.md 第 2 节：上生经「與諸天子各坐花座，晝夜六時，常說不退轉地法輪之行」。各在哪里、几位坐几位立是设计：让开座前正中的路，左右不对称，不排成一条线。
import { THRONE, DEVA, elevation } from '../shared/tushita.js';
import { listening, seated } from './deva-acts.js';
import { lotus } from './deva-props.js';
import { AIR } from './tushita-light.js';
import { createDevas } from './deva.js';

export const TALL = DEVA / 1.75; // 兜率天人 10.3 米（shared/tushita.js）
const spot = (dx, dz) => { const x = THRONE.x + dx, z = THRONE.z + dz; return [{ x: x / TALL, z: z / TALL, y: elevation(x, z) / TALL }, Math.atan2(-dx, -dz)]; };
export const DEVAS = [
  { who: 'lord', loop: seated(...spot(-16.5, 9)), thing: 'lotus' },
  { who: 'woman2', loop: seated(...spot(17.6, 7.4), { whole: 52 }), from: 19, thing: 'lotus' },
  { who: 'lord2', loop: listening(...spot(-14.2, 18.6)), from: 6 },
  { who: 'woman3', loop: listening(...spot(20.8, 16.2), { whole: 39 }), from: 21 },
  { who: 'lord2b', loop: seated(...spot(12.4, 20.2), { whole: 57 }), from: 33, thing: 'lotus' },
];
export const createTushitaDevas = (opts) => createDevas({ devas: DEVAS, things: { lotus }, tall: TALL, reach: [24, 90, 190], air: { name: 'tushita', head: AIR, body: 'gl_FragColor.rgb=veil(gl_FragColor.rgb,wpos);' }, ...opts });
