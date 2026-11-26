// 静山寺 · 服务器 → 浏览器的线上格式（PROTOCOL 8，#72）。服务器、浏览器、压测程序、测试共用这一份。
//
// 一条 WebSocket 消息：
//   - 文字：一个 JSON 对象。只有 bye 这样发（版本不对的旧页面也看得懂 bye:version，会请访客刷新）。
//   - 二进制：好几笔记录接在一起（服务器每 100 ms 合并一次，server/outbox.js），按顺序拆开。每笔开头一个类型码：
//       0 JSON   u32 长度 + UTF-8 的 JSON 对象（和以前一样的消息）
//       1 move   id + i32 x + i32 z                              → {t:'ev', a:'move', id, x, z}
//       2 join   id + u16 seat + u8 color + u16 n + u8 旗标（1 静坐、2 暂离）+ i32 x, z, dx, dz → {t:'ev', a:'join', p:{…}}
//       3 leave  id                                                → {t:'ev', a:'leave', id}
//     id = u8 长度 + ASCII；坐标是公分（规则本来就只到公分：room.js 的 r2），所以拆开后和 JSON 的数字完全一样。
//     放不进紧凑格式的（例如 join 带着进行中的动作 act、数字超出范围、多了别的栏位）就用 0 JSON，意思不变。
// 为什么：1,000 人时 join、leave、move 占了下行的八成（docs/loadtest.md 第六次）。一条 move 的 JSON 约 58 字节，这里 18 字节。
export const REC = { JSON: 0, MOVE: 1, JOIN: 2, LEAVE: 3 };
const enc = new TextEncoder(), dec = new TextDecoder();
const I32 = 2 ** 31 - 1;
const cm = (v) => (typeof v === 'number' && Number.isFinite(v) && Math.round(v * 100) / 100 === v && Math.abs(v * 100) <= I32 ? Math.round(v * 100) : null);
// id 只收 ASCII（一个字一个字节）。不用 TextEncoder / TextDecoder：每笔记录只有 8 个字，它们的固定开销比字本身还大
const idBytes = (id) => {
  if (typeof id !== 'string' || id.length > 64) return null;
  const b = new Uint8Array(id.length);
  for (let i = 0; i < id.length; i++) { const c = id.charCodeAt(i); if (c > 127) return null; b[i] = c; }
  return b;
};
const ascii = (b, from, to) => { let s = ''; for (let i = from; i < to; i++) s += String.fromCharCode(b[i]); return s; };
const keysAre = (o, keys) => { const k = Object.keys(o); return k.length === keys.length && keys.every((x) => x in o); };

export function jsonRecord(text) {
  const b = enc.encode(text), out = new Uint8Array(5 + b.length);
  out[0] = REC.JSON; new DataView(out.buffer).setUint32(1, b.length); out.set(b, 5);
  return out;
}

// 一个消息对象 → 一笔记录（能紧凑就紧凑，否则 JSON）。text：已经序列化好的 JSON（有的话就不用再 stringify）
export function record(o, text) {
  if (o && o.t === 'ev') {
    if (o.a === 'move' && keysAre(o, ['t', 'a', 'id', 'x', 'z'])) {
      const id = idBytes(o.id), x = cm(o.x), z = cm(o.z);
      if (id && x !== null && z !== null) { const r = new Uint8Array(2 + id.length + 8), v = new DataView(r.buffer); r[0] = REC.MOVE; r[1] = id.length; r.set(id, 2); v.setInt32(2 + id.length, x); v.setInt32(6 + id.length, z); return r; }
    } else if (o.a === 'leave' && keysAre(o, ['t', 'a', 'id'])) {
      const id = idBytes(o.id);
      if (id) { const r = new Uint8Array(2 + id.length); r[0] = REC.LEAVE; r[1] = id.length; r.set(id, 2); return r; }
    } else if (o.a === 'join' && keysAre(o, ['t', 'a', 'p']) && o.p && keysAre(o.p, ['id', 'seat', 'color', 'n', 'sitting', 'away', 'x', 'z', 'dx', 'dz'])) {
      const p = o.p, id = idBytes(p.id), xs = [p.x, p.z, p.dx, p.dz].map(cm);
      const u = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
      if (id && xs.every((v) => v !== null) && u(p.seat, 65535) && u(p.color, 255) && u(p.n, 65535) && typeof p.sitting === 'boolean' && typeof p.away === 'boolean') {
        const at = 2 + id.length, r = new Uint8Array(at + 6 + 16), v = new DataView(r.buffer);
        r[0] = REC.JOIN; r[1] = id.length; r.set(id, 2);
        v.setUint16(at, p.seat); r[at + 2] = p.color; v.setUint16(at + 3, p.n); r[at + 5] = (p.sitting ? 1 : 0) | (p.away ? 2 : 0);
        xs.forEach((c, i) => v.setInt32(at + 6 + 4 * i, c));
        return r;
      }
    }
  }
  return jsonRecord(text ?? JSON.stringify(o));
}

// 几笔记录 → 一条二进制消息
export function concat(records) {
  if (records.length === 1) return records[0];
  let n = 0; for (const r of records) n += r.length;
  const out = new Uint8Array(n); let at = 0;
  for (const r of records) { out.set(r, at); at += r.length; }
  return out;
}

// 一条 WebSocket 消息 → 消息对象的列表。binary：是不是二进制消息（浏览器：typeof data !== 'string'；Node 的 ws：isBinary）。
// 坏掉的部分丢掉：JSON 不是对象就略过；二进制拆到一半对不上，就停在那里（前面拆好的照样回传）。
export function decode(data, binary = typeof data !== 'string') {
  if (!binary) {
    let m; try { m = JSON.parse(typeof data === 'string' ? data : dec.decode(data)); } catch { return []; }
    return (Array.isArray(m) ? m : [m]).filter((x) => x && typeof x === 'object' && !Array.isArray(x));
  }
  const b = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [];
  let at = 0;
  const id = () => { const n = b[at + 1]; if (at + 2 + n > b.length) throw 0; const s = ascii(b, at + 2, at + 2 + n); at += 2 + n; return s; };
  try {
    while (at < b.length) {
      const t = b[at];
      if (t === REC.JSON) {
        if (at + 5 > b.length) break;
        const n = v.getUint32(at + 1); if (at + 5 + n > b.length) break;
        let m; try { m = JSON.parse(dec.decode(b.subarray(at + 5, at + 5 + n))); } catch { m = null; }
        at += 5 + n;
        if (m && typeof m === 'object' && !Array.isArray(m)) out.push(m);
      } else if (t === REC.MOVE) {
        const i = id(); if (at + 8 > b.length) break;
        out.push({ t: 'ev', a: 'move', id: i, x: v.getInt32(at) / 100, z: v.getInt32(at + 4) / 100 }); at += 8;
      } else if (t === REC.LEAVE) {
        out.push({ t: 'ev', a: 'leave', id: id() });
      } else if (t === REC.JOIN) {
        const i = id(); if (at + 22 > b.length) break;
        const f = b[at + 5], c = (k) => v.getInt32(at + 6 + 4 * k) / 100;
        out.push({ t: 'ev', a: 'join', p: { id: i, seat: v.getUint16(at), color: b[at + 2], n: v.getUint16(at + 3), sitting: !!(f & 1), away: !!(f & 2), x: c(0), z: c(1), dx: c(2), dz: c(3) } });
        at += 22;
      } else break; // 不认得的类型：后面没法对齐，停下
    }
  } catch { /* 拆到一半对不上：前面拆好的照样回传 */ }
  return out;
}
