// 唐招提寺的两位比丘（#785）：一位合掌立在前廊，一位在回廊里缓步
import assert from 'node:assert/strict';
import { monksKeep } from './_monks.js';
import { buildToshodaiji, elevation } from '../shared/toshodaiji.js';
const place = await import('../public/scene3d/toshodaiji-monks.js');
monksKeep('唐招提寺', place, { blocks: buildToshodaiji().blocks, elevation, whole: place.TIMES.strolling, spots: [[-4, 7], [22, 8], [28, 12], [0, 20]],
  also: (all) => { const [a, b] = all.map((m) => m.pose); assert.ok(a.x < -3, '不挡正中的一间'); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 20, '同一张脸不并排'); } });
