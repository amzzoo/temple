# 静山寺 · 比丘的档怎么存（#785）：三角形照邻居排，每个新的点只记「和同一个三角形里前两点的中间差多少」，数字小，gzip 压得动。解开的在 public/scene3d/bhikkhu-data.js
import json, gzip, os
import numpy as np
def order(F, n):                        # 三角形一个挨一个走；新的点放在三角形最后。回传排好的三角形、点的新次序
    edge = {}
    for t, f in enumerate(F.tolist()):
        for k in range(3): e = (f[k], f[(k + 1) % 3]); edge.setdefault((min(e), max(e)), []).append(t)
    done = np.zeros(len(F), bool); new = -np.ones(n, int); out, verts = [], []; L = F.tolist()
    for s in range(len(F)):
        if done[s]: continue
        queue = [s]; done[s] = True; at = 0
        while at < len(queue):
            f = L[queue[at]]; at += 1; fresh = [new[v] < 0 for v in f]; k = next((i for i in range(3) if not fresh[i] and fresh[(i + 2) % 3]), next((i for i in range(3) if fresh[(i + 2) % 3]), 0)); f = [f[(k + i) % 3] for i in range(3)]; out.append(f)
            for v in f:
                if new[v] < 0: new[v] = len(verts); verts.append(v)
            for i in range(3):
                e = (f[i], f[(i + 1) % 3])
                for t in edge[(min(e), max(e))]:
                    if not done[t]: done[t] = True; queue.append(t)
    return new[np.array(out)], np.array(verts)
def zig(a): a = np.asarray(a, np.int64); return (a << 1) ^ (a >> 63)
def level(F, cols):                     # cols：[(整数的一栏 [点, 宽], 'mid' 取中间 | 'same' 照前一点)]。F、cols 要已经照 order 排好
    hi = 0; code = np.empty(F.size, int); known = -np.ones((int(F.max()) + 1, 2), int)
    for t, f in enumerate(F.tolist()):
        for k in range(3):
            v = f[k]; code[t * 3 + k] = hi - v
            if v == hi: known[v] = (f[k - 1], f[k - 2]) if k == 2 else (f[k - 1], f[k - 1]) if k == 1 else (v - 1, v - 1); hi += 1
    a, b = known[:, 0], known[:, 1]; body = [planes(code)]
    for c, how in cols: c = np.asarray(c, np.int64).reshape(len(known), -1); z = np.concatenate([c, np.zeros((1, c.shape[1]), np.int64)]); p = z[a] if how == 'same' else (z[a] + z[b]) >> 1; body += [planes(zig(c[:, k] - p[:, k])) for k in range(c.shape[1])]
    return b''.join(body)
def planes(z): z = np.asarray(z); assert z.min() >= 0 and z.max() < 65536, (z.min(), z.max()); return (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()   # 低位、高位分开放
def save(file, head, body):
    h = json.dumps(head, separators=(',', ':')).encode(); raw = len(h).to_bytes(4, 'little') + h + body
    with open(file, 'wb') as f: f.write(raw)
    print(os.path.basename(file), len(raw) // 1024, 'KB，压缩后', round(len(gzip.compress(raw, 9)) / 1024, 1), 'KB', flush=True)
def four(W):                            # 每点最多四根骨头，加起来 255；照骨头的号码排，前后点才对得上
    k = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, k, 1); w /= w.sum(1, keepdims=True); q = np.floor(w * 63).astype(int); q[:, 0] += 63 - q.sum(1); k = np.where(q > 0, k, 0); o = np.argsort(np.where(q > 0, k, 99), 1); return np.take_along_axis(k, o, 1), np.take_along_axis(q, o, 1)
