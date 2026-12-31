// 泰国森林道场清晨的三位比丘（#785）：经行、打水、洗钵；清晨不扫落叶
import assert from 'node:assert/strict';
import { monksKeep } from './_monks.js';
import { buildThaiForest, land } from '../shared/thaiforest.js';
const place = await import('../public/scene3d/thaiforest-monks.js'); assert.ok(!place.THINGS.includes('broom'), '清晨不扫落叶');
monksKeep('森林道场', place, { blocks: buildThaiForest().blocks, elevation: land, whole: Math.max(...Object.values(place.TIMES)) + 20, spots: [[8, 6], [-27, 33], [12, 18]], skip: (i, k) => i === 1 && k === 'well', also: (all) => { for (const { pose } of all) assert.ok(Math.abs(land(pose.x, pose.z)) < .002, '脚下的沙地要是平的'); } });
if (!place.POURING) for (let t = 0; t < place.TIMES.drawing; t += .1) { const { monks, things } = place.play(t), p = monks[1].pose; assert.equal(things[place.THINGS.indexOf('stream')], null, '倒水先不做'); assert.ok(Math.hypot(p.x - place.AT_WELL.x, p.z - place.AT_WELL.z) < .01 && monks[1].seen === 1, '人留在井边'); assert.ok(things[0], '桶一直在'); }
