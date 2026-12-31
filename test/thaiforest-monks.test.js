// 泰国森林道场清晨的三位比丘（#785）：经行、打水、洗钵；清晨不扫落叶
import assert from 'node:assert/strict';
import { monksKeep } from './_monks.js';
import { buildThaiForest, land } from '../shared/thaiforest.js';
const place = await import('../public/scene3d/thaiforest-monks.js'); assert.ok(!place.THINGS.includes('broom'), '清晨不扫落叶');
monksKeep('森林道场', place, { blocks: buildThaiForest().blocks, elevation: land, whole: Math.max(...Object.values(place.TIMES)) + 20, spots: [[8, 6], [-27, 33], [12, 18]], skip: (i, k) => i === 1 && k === 'well', also: (all) => { for (const { pose } of all) assert.ok(Math.abs(land(pose.x, pose.z)) < .002, '脚下的沙地要是平的'); } });
