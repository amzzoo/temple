// 龙宫的面数花在哪里：在 Node 里建场景，照件列出三角面、几份、一份多少面、离得最近的一份多远。node scripts/shots/naga-faces.mjs [low]
import { readFileSync } from 'node:fs';
import '../../test/_browser-paths.js';
globalThis.fetch = async (u) => { const b = readFileSync(new URL('../../public' + u, import.meta.url)); return { ok: true, blob: async () => ({}), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
const T = await import('../../public/vendor/three.module.min.js'), { buildScene } = await import('../../public/scene3d/naga-scene.js'), t0 = performance.now(), low = process.argv.includes('low'), b = await buildScene({ scene: new T.Scene(), renderer: null, lowPower: low }), rows = []; let draws = 0, all = 0;
b.root.traverse((o) => { if (!o.isMesh && !o.isPoints) return; draws++; if (!o.isMesh) return; const one = (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3, n = o.isInstancedMesh ? o.count : o.geometry.isInstancedBufferGeometry ? o.geometry.instanceCount : 1; rows.push([o.name, one * n, n, one]); all += one * n; });
for (const [name, sum, n, one] of rows.sort((a, c) => c[1] - a[1])) console.log(name.padEnd(18), String(Math.round(sum)).padStart(7), `${(sum / all * 100).toFixed(1)}%`.padStart(6), `${n} × ${Math.round(one)}`);
console.log(low ? '手机' : '一般', draws, '次', Math.round(all), '面，建场景', Math.round(performance.now() - t0), '毫秒');
