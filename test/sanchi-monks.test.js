// 桑奇的三位比丘（#785）：两位右绕、一位供花礼塔
import assert from 'node:assert/strict';
import { monksKeep } from './_monks.js';
import { buildSanchi, elevation } from '../shared/sanchi.js';
const place = await import('../public/scene3d/sanchi-monks.js'); let last = null;
monksKeep('桑奇', place, { blocks: buildSanchi().blocks, elevation, whole: place.TIMES.circling, spots: [[8, 30], [0, 22.5], [22, 3], [14, 34]],
  also: (all, t) => { const now = all.slice(0, 2).map(({ pose }) => Math.atan2(pose.x, pose.z)); if (last && t) now.forEach((a, i) => { const d = Math.atan2(Math.sin(a - last[i]), Math.cos(a - last[i])); assert.ok(d < 1e-3, '要右绕：塔在右手'); }); last = now; const { pose: { x, z }, seen } = all[2]; if (seen) assert.ok(!(Math.abs(x) < 3 && z > 24), '南门口要空着'); } });
