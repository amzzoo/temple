// 远景的几何写成一个档，给 preview.py 在 Blender 里看（不用浏览器）：node --import ./test/_browser-paths.js art/vista/export.mjs <输出.bin>
import { writeFileSync } from 'node:fs';
import { Builder } from '../../public/scene3d/backdrop.js';
import { KIT, SIZE } from '../../public/scene3d/traya-vista-data.js';
import { GATE_KIT, GATE_SIZE, layout, porch, puffs } from '../../public/scene3d/traya-vista.js';
const save = (path, b, c) => { const g = b.geometry(), parts = [g.attributes.position.array, new Float32Array(b.uv), new Float32Array(b.c), new Float32Array(b.ix), new Float32Array(c)];
writeFileSync(path, Buffer.concat([Buffer.from(new Float32Array(parts.map((p) => p.length)).buffer), ...parts.map((p) => Buffer.from(p.buffer, p.byteOffset, p.byteLength))])); console.log('面', b.triangles, '云', c.length / 6); };
const city = new Builder(KIT, SIZE), gate = new Builder(GATE_KIT, GATE_SIZE); layout(city); porch(gate); save(process.argv[2], city, puffs().flat()); save(process.argv[2] + '.gate', gate, []);
