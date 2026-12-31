// 祇园里的四位比丘（#785）：经行、扫地、托钵归来、洗足
import assert from 'node:assert/strict';
import { monksKeep } from './_monks.js';
import { buildJeta, elevation } from '../shared/jeta.js';
const place = await import('../public/scene3d/jeta-monks.js');
monksKeep('祇园', place, { blocks: buildJeta().blocks, elevation, whole: Math.max(place.ROUND, place.TIMES.pacing, place.TIMES.sweeping), spots: [[12, -10], [-5, -26], [-20, 11], [40, 0], [0, -10]], also: (all, t) => { for (const { pose: { x, z }, seen } of all) if (seen) { assert.ok(!(x > -9 && x < 30 && Math.abs(z) < 2), `${t} 秒：阶道中间要空着`); assert.ok(!(Math.abs(x - 9) < 2 && z < -6 && z > -20), '讲堂前面要空着'); } } });
