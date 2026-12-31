// 静山寺 · 泰国东北森林道场（#782）的画面：二十世纪前半，雨安居中段，雨后的清晨，托钵以前。位置和尺寸只从 shared/thaiforest.js 读；哪些有依据、哪些是设计见 docs/sutra/places/thai-forest.md。
// 光、雾、贴图 thaiforest-look.js，草木 thaiforest-trees.js，房舍用具 thaiforest-huts.js，地面、光柱、水珠在 thaiforest-land.js。地方全部是程序算的，没有下载；只有比丘要下载（bhikkhu.js，主景之后）。
// 镜头、访客、点地面由 realm.js 做。三位比丘（经行、打水、洗钵）在 thaiforest-monks.js，看不到大家时不画，只留钵、扫帚、晾着的袈裟。
import * as T from '../vendor/three.module.min.js';
import { reseed } from './foguang-kit.js';
import { pacer } from './warm.js';
import { HAZE, SUN, materials, stain, sunAt, textures, uniforms } from './thaiforest-look.js';
import { Kit, SITES } from './thaiforest-huts.js';
import { dew, shafts, shaftSpots, sky, terrain } from './thaiforest-land.js';
import { createStand, grow, planting } from './thaiforest-trees.js';
import { createBhikkhus } from './bhikkhu.js';
import { FLAT, MONKS, THINGS, play } from './thaiforest-monks.js';
import { elevation, toWorld, HALL, KUTI, KUTIS, THAI_ID, buildThaiForest } from '../shared/thaiforest.js';

const { abs, min, max, hypot } = Math, START = buildThaiForest().spawn;

export async function buildScene({ scene, renderer, lowPower: low, signal, first, more }) {
  signal?.throwIfAborted(); let tex = null, mat = null; const pause = pacer(signal), root = new T.Group(); root.name = THAI_ID;
  const old = { background: scene.background, fog: scene.fog }, free = () => { root.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); o.material?.dispose(); }); for (const x of [...Object.values(tex || {}), ...Object.values(mat || {})]) x.dispose(); };
  try {
    tex = await pause.run(textures(low)); const U = uniforms(tex); mat = materials(U, low); await pause();
    const add = (name, g, m, order = 0) => { const o = new T.Mesh(g, m); o.name = name; o.renderOrder = order; o.matrixAutoUpdate = false; root.add(o); return o; };
    // 访客的光：天光青，太阳金；人走到树荫里就暗（update）。地和房舍自己算，不看这两盏灯
    const hemi = new T.HemisphereLight(0xcfe0d6, 0x6c6a44, 1.9), sun = new T.DirectionalLight(0xffdca4, 3.4); sun.position.copy(SUN).multiplyScalar(60); root.add(hemi, sun, sun.target);
    const kept = renderer && { tone: renderer.toneMapping, exposure: renderer.toneMappingExposure, on: renderer.shadowMap.enabled };
    if (renderer) { renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.shadowMap.enabled = false; }
    scene.background = null; scene.fog = new T.FogExp2(HAZE, .010); scene.add(root);
    add('land', await pause.run(terrain(low)), mat.ground, 2); root.add(sky(U)); await pause();

    const K = KUTI, front = KUTIS[0], [sx] = toWorld(front, 0, K.front), step = K.rise / (K.n + 1); // 第一间朝东：梯子沿 x 下来
    const rungs = Array.from({ length: K.n }, (_, i) => ({ x0: sx + K.run * i / K.n, x1: sx + K.run * (i + 1) / K.n, z0: front.z - K.step, z1: front.z + K.step, y: K.rise - step * (i + 1) }));
    scene.userData.ground = { elevation, pads: rungs, light: { dir: SUN.toArray(), cast: .35, soft: .2 }, flights: [{ axis: 'x', from: HALL.hw, to: HALL.hw + HALL.run, y0: HALL.rise * (1 - .5 / HALL.n), y1: HALL.rise * .5 / HALL.n, n: HALL.n, half: HALL.step }] };
    // 镜头不钻进房里：掩着门的五间；在会堂里，镜头停在草顶底下，不穿到屋顶上面去
    const solids = KUTIS.slice(1).map((k) => { const [a, b] = toWorld(k, -K.hw, K.back), [c, d] = toWorld(k, K.hw, K.wall); return { x0: min(a, c), x1: max(a, c), z0: min(b, d), z1: max(b, d), y0: K.rise, y1: K.rise + 2.2 }; });
    { const h = HALL, w = h.hw + h.out, d = h.hd + h.out * .8, n = 6; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const y = h.eave + .12 + (h.ridge - h.eave) * i / n, a = s * w * (1 - i / n), b = s * w * (1 - (i + 1.3) / n); solids.push({ x0: min(a, b), x1: max(a, b), z0: -d, z1: d, y0: y, y1: y + (h.ridge - h.eave) / n }); } }
    const stand = createStand(root), p = await pause.run(planting(low)), spots = shaftSpots(tex, low); await pause(); let lit = 1, dim = 0, open = 1;
    await pause.run(stain(tex.light, p.grass, 1.0, .42)); await pause.run(stain(tex.light, p.turf, .7, .20)); // 光柱先挑好地方，草脚的暗不算挡太阳
    const monks = createBhikkhus({ monks: MONKS, things: THINGS, play: (t) => { const r = play(t); r.monks[2].seen = 0; r.things.fill(null, 5); return r; }, lowPower: low, flat: FLAT, light: (x, z) => { let s = 0; for (const [a, b] of [[0, 0], [.25, 0], [-.25, 0], [0, .25], [0, -.25]]) s += sunAt(tex.light, x + a, 1, z + b) / 5; return Math.min(1.1, (.35 + 3.6 * s) / sun.intensity); } }); root.add(monks.group); // 灯跟着访客的树荫变，比丘按自己站的地方算
    const place3d = {
      root, sun, npcs: monks.group, solids, pitch: .02, far: 260, birds: .75, // 刚到时平着看出去，树干往上走出画面
      update(tms, f) {
        U.tick.value = tms * .001 % 3600; if (!f) return; const { x, z } = f; open += ((hypot(x - front.x, z - front.z) < 1.9 ? 1.9 : 1) - open) * .08; monks.update(tms, f); U.peek.value.set(x, 1.1 + max(0, elevation(x, z)), z, open); stand.update(f);
        let s = 0; for (const [a, b] of [[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4]]) s += sunAt(tex.light, x + a, 1, z + b) / 5;
        const inside = abs(x) < HALL.hw && abs(z) < HALL.hd || hypot(x - front.x, z - front.z) < 1.6 ? 1 : 0;
        lit += (s * (1 - inside) - lit) * .05; dim += (inside - dim) * .05; sun.intensity = .35 + 3.6 * lit; hemi.intensity = 1.9 - .75 * dim;
      },
      dispose() { monks.dispose(); root.removeFromParent(); free(); Object.assign(scene, old); delete scene.userData.ground; if (kept) { renderer.toneMapping = kept.tone; renderer.toneMappingExposure = kept.exposure; renderer.shadowMap.enabled = kept.on; } },
    };
    first?.(place3d); await pause();
    for (const [i, [name, make]] of SITES.entries()) { reseed(100 + i * 7); const S = new Kit(low); await pause.run(make(S)); add(name, S.build(), mat.solid).userData.together = name; await pause(); if (i === 1) more?.(); }
    await pause.run(grow(stand, mat, low, p)); stand.update(START, true); await pause();
    root.add(shafts(U, spots), dew(U, tex, p, low)); return place3d;
  } catch (e) { root.removeFromParent(); free(); throw e; }
}
