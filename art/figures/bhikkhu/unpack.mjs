// 静山寺 · 用网站自己的解档程式把一位比丘合起来，写成 preview.py 读得到的样子（#785）：node unpack.mjs <套> <档 0|1|2> <出档>
import fs from 'node:fs';
import { readBody, readDress, wear } from '../../../public/scene3d/bhikkhu-data.js';
const [,, kind, lod, out] = process.argv, near = lod === '0', dir = new URL('../../../public/models/', import.meta.url), read = (n) => { const b = fs.readFileSync(new URL(n, dir)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const dress = readDress(read(`bhikkhu-${kind}${near ? '-near' : ''}.bin`)), i = near ? 0 : lod - 1, g = wear(readBody(read(`bhikkhu-${process.env.BODY ?? 'body'}${near ? '-near' : ''}.bin`), dress.head.bones)[i], dress, i), list = Object.entries(g).map(([k, a]) => [k, a.constructor.name, a.length]);
const head = Buffer.from(JSON.stringify({ ...dress.head, arrays: list })), n = Buffer.alloc(4); n.writeUInt32LE(head.length); fs.writeFileSync(out, Buffer.concat([n, head, ...Object.values(g).map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength))]));
