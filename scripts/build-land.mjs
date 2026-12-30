// node scripts/build-land.mjs [path/to/blender] [--land-only | --sutra-only]
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { elevation, STOPS, eastDrop, westRise, northRise } from '../shared/land.js';
import { buildMountain } from '../shared/land.js';
import { writeModels } from './split-models.mjs';
const WORLD = buildMountain();

const tmp = mkdtempSync(join(tmpdir(), 'jingshan-'));
const grid = [];
for (let z = -80; z <= 72; ++z) {
  const row = [];
  for (let x = -128; x <= 208; ++x) row.push(+(elevation(x, z) - (x < -14 ? westRise(x, z) : northRise(x, z)) + eastDrop(x, z)).toFixed(4)) /* temple.py 自己加山坡、减湖边的坡 */;
  grid.push(row);
}
const file = join(tmp, 'land.json');
writeFileSync(file, JSON.stringify({ grid, stops: STOPS, world: WORLD }));
const blender = process.argv.slice(2).find(arg => !arg.startsWith('--')) || (process.platform === 'darwin' ? '/Applications/Blender.app/Contents/MacOS/Blender' : 'blender');
const extra = process.argv.includes('--land-only') ? [] : ['--sutra'];
if (process.argv.includes('--sutra-only')) extra.push('--sutra-only');
const result = spawnSync(blender, ['-b','--factory-startup','--python-exit-code','1','-P','scripts/temple.py','--',...extra,file], { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
if (result.status === 0) writeModels(...(process.argv.includes('--land-only') ? ['land'] : process.argv.includes('--sutra-only') ? ['sutra'] : ['land', 'sutra']));
