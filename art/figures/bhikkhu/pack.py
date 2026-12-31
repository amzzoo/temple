# 静山寺 · 比丘 → 网站用的档（#785）：public/models/bhikkhu-<套>.bin（中、远）、bhikkhu-<套>-near.bin（近）、bhikkhu-<套>.webp（布的法线，站着那个姿势里的方向）
#   python art/figures/bhikkhu/pack.py <哪一套> <工作目录> <blender>       先跑 dress.py
# .bin：uint32 表头长度、JSON 表头（补空格到 4 的倍数）、每一档：uint16 索引、int16 位置 / 16000、int8 法线、uint8 [遮蔽, 是什么, 边, 指甲和唇]、uint16 贴图坐标、uint8 骨头×4、uint8 轻重×4；一种一种分开放
import json, os, subprocess, sys
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
import rig
from rig import B, BONES, smooth
from dress import body_parts, posed, tri, grid_normal
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../../public/models')
AIM = {  # 每件三档的面数：近、中（手机）、远
    'head': (5000, 1180, 150), 'trunk': (640, 190, 40), 'armR': (2300, 650, 80), 'armL': (1700, 480, 50), 'footL': (700, 200, 28), 'footR': (700, 200, 28), 'robe': (5300, 1160, 330), 'skirt': (560, 190, 50)}
TEX = 1024; ROBE = (0, 0, 1024, 580); SKIRT = (0, 592, 1024, 432)      # 贴图里各占哪一块（左、上、宽、高）
def grid_mesh(S, closed):               # 接成一圈的在背后多叠两列，减面以后不会裂开
    if closed: S = np.concatenate([S, S[:3]])
    n, m, _ = S.shape; i = np.arange(n * m).reshape(n, m); q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); u, v = np.meshgrid(np.arange(n), np.arange(m), indexing='ij'); return S.reshape(-1, 3), tri(q), np.stack([u.ravel(), v.ravel()], 1).astype(float)
def bil(G, uv, closed):                 # 在布的格子上取值
    n, m = G.shape[:2]; x, y = uv.T; i = np.floor(x).astype(int); j = np.clip(np.floor(y).astype(int), 0, m - 2); a = (x - i)[:, None]; b = (y - j)[:, None]; w = (lambda k: k % n) if closed else (lambda k: np.clip(k, 0, n - 1))
    return (G[w(i), j] * (1 - a) + G[w(i + 1), j] * a) * (1 - b) + (G[w(i), j + 1] * (1 - a) + G[w(i + 1), j + 1] * a) * b
def four(W):                            # 每点最多四根骨头，加起来 255
    k = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, k, 1); w /= w.sum(1, keepdims=True); q = np.floor(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); k = np.where(q > 0, k, 0); return k.astype(np.uint8), q.astype(np.uint8)
def rim(P, F, thick=.006):              # 布边：往里折一道，看得到厚薄
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); s = np.sort(e, 1); _, i, c = np.unique(s, axis=0, return_index=True, return_counts=True); return e[i[c == 1]]
def main(kind, work, blender):
    d = np.load(os.path.join(work, f'dress-{kind}.npz')); M, joint = rig.pose(rig.POSES[kind]); parts = posed(body_parts(work), M); job = {}; src = {}
    face = lambda V: np.clip(smooth(.03, .075, V[:, 2]) * smooth(1.47, 1.50, V[:, 1]) * smooth(1.66, 1.62, V[:, 1]) + smooth(.070, .078, abs(V[:, 0])) * smooth(1.54, 1.56, V[:, 1]) * smooth(1.65, 1.63, V[:, 1]) * .8, 0, 1)
    h = {k: [] for k in 'VFNWK'}; n = 0
    for name, side, V, F, N, W in parts:
        F = tri(F)
        if name in ('head', 'trunk', 'legs'):
            if name == 'legs': continue
            src.setdefault('body', []).append((V, N, W)); job[name + '_V'] = V; job[name + '_F'] = F; job[name + '_aim'] = AIM[name]; job[name + '_soft'] = True
            if name == 'head':
                f = face(V); eyes = np.exp(-((np.linalg.norm((np.c_[abs(V[:, 0]), V[:, 1:]] - [.0318, 1.599, .102]) / [1, .8, 1.4], axis=1)) / .017) ** 4); job['head_keep'] = np.maximum(np.maximum(f * .5, .30 * smooth(1.55, 1.60, V[:, 1])), np.maximum(eyes * .78, .70 * np.exp(-((V[:, 0] / .030) ** 4 + ((V[:, 1] - 1.539) / .013) ** 4)) * (V[:, 2] > .07)))
            src[name] = (V, N, W)
        else: k = name + side; job[k + '_V'] = V; job[k + '_F'] = F; job[k + '_aim'] = AIM[k]; job[k + '_soft'] = True; src[k] = (V, N, W)
        if name == 'arm': wrist = joint[B['hand' + side]]; job[k + '_keep'] = smooth(.10, .02, np.linalg.norm(V - joint[B['fing' + side]], axis=1)) * .7
    cl = {'robe': (d['S'], d['Sn'], d['Sw'], False), 'skirt': (d['A'], d['An'], d['Aw'], True)}; cv, cf, k = [], [], 0
    for c, (S, N, W, closed) in cl.items(): V, F, uv = grid_mesh(S, closed); job[c + '_V'] = V; job[c + '_F'] = F; job[c + '_uv'] = uv; job[c + '_aim'] = AIM[c]; job[c + '_soft'] = True; cv.append(V); cf.append(F + k); k += len(V)
    job['skirt_top'] = .40 if kind in ('open', 'cover') else 9; job['names'] = [k[:-2] for k in job if k.endswith('_V')]; job['cloth_V'] = np.concatenate(cv); job['cloth_F'] = np.concatenate(cf); a, b = os.path.join(work, f'thin-{kind}-in.npz'), os.path.join(work, f'thin-{kind}.npz'); np.savez(a, **job)
    if not os.environ.get('SKIP'): subprocess.run([blender, '-b', '--factory-startup', '--python-exit-code', '1', '-P', os.path.join(HERE, 'thin.py'), '--', a, b], check=True, stdout=sys.stdout)
    t = np.load(b); levels = []
    tips = np.concatenate([tip_points(M, s) for s in 'LR'])
    for lod in range(3):
        G = {k: [] for k in 'PNAUBWF'}; base = 0
        for name in [str(x) for x in job['names']]:
            P, F, ao = t[f'{name}_{lod}_V'].astype(float), t[f'{name}_{lod}_F'], t[f'{name}_{lod}_ao']
            if not len(F): continue
            A = np.zeros((len(P), 4)); A[:, 0] = ao * 255; U = np.zeros((len(P), 2))
            if name in cl:
                S, N, W, closed = cl[name]; uv = t[f'{name}_{lod}_uv']; no = bil(N, uv, closed); no /= np.linalg.norm(no, axis=1, keepdims=True); w = bil(W.reshape(*S.shape[:2], -1), uv, closed); A[:, 1] = 100 if name == 'robe' else 200
                fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
                if (fn * no[F].mean(1)).sum(1).mean() < 0: F = F[:, ::-1]
                x, y, wd, hg = ROBE if name == 'robe' else SKIRT; nn, mm = S.shape[:2]; U = np.stack([(x + 1 + uv[:, 0] / (nn - 1 + (2 if closed else 0)) * (wd - 2)) / TEX, (y + 1 + uv[:, 1] / (mm - 1) * (hg - 2)) / TEX], 1)
                if lod < 2:           # 布边
                    e = rim(P, F); e = e[(uv[e][:, :, 1] > 1e-3).all(1) | (name == 'robe')]
                    if name == 'skirt': e = e[(uv[e][:, :, 1] > mm - 1.6).all(1)]
                    else: r = lambda q: (uv[q][:, :, 1] < .6).all(1) | (uv[q][:, :, 1] > mm - 1.6).all(1) | (uv[q][:, :, 0] < .6).all(1) | (uv[q][:, :, 0] > nn - 1.6).all(1); e = e[r(e)]
                    u, i = np.unique(e, return_inverse=True); i = i.reshape(-1, 2); k = len(u); c = np.zeros((len(P), 3)); np.add.at(c, F[:, 0], P[F].mean(1)); np.add.at(c, F[:, 1], P[F].mean(1)); np.add.at(c, F[:, 2], P[F].mean(1)); cnt = np.bincount(F.ravel(), minlength=len(P)); inw = c[u] / cnt[u, None] - P[u]; inw -= (inw * no[u]).sum(1, keepdims=True) * no[u]; inw /= np.linalg.norm(inw, axis=1, keepdims=True) + 1e-9; n0 = len(P)
                    P = np.concatenate([P, P[u] - inw * .0015, P[u] - no[u] * .0062 + inw * .002]); no = np.concatenate([no, -inw * .8 + no[u] * .6, -inw * .6 - no[u] * .8]); w = np.concatenate([w, w[u], w[u]]); U = np.concatenate([U, U[u], U[u]]); X = A[u].copy(); X[:, 2] = 255; X[:, 0] *= .92; A = np.concatenate([A, X, X])
                    F = np.concatenate([F, *[np.stack(q, 1) for q in ((e[:, 1], e[:, 0], n0 + i[:, 0]), (e[:, 1], n0 + i[:, 0], n0 + i[:, 1]), (n0 + i[:, 1], n0 + i[:, 0], n0 + k + i[:, 0]), (n0 + i[:, 1], n0 + k + i[:, 0], n0 + k + i[:, 1]))]])
            else:
                V, N, W = src[name]; _, i = cKDTree(V).query(P, k=3); no = N[i].mean(1); w = W[i].mean(1); 
                if name.startswith('arm'): A[:, 3] = 255 * nails(P, tips)
            no /= np.linalg.norm(no, axis=1, keepdims=True) + 1e-9; k, q = four(w)
            for c, v in zip('PNAUBWF', (P, no, A, U, k, q, F + base)): G[c].append(v)
            base += len(P)
        G = {k: np.concatenate(v) for k, v in G.items()}; print('第', lod, '档', len(G['P']), '点', len(G['F']), '面', flush=True); levels.append(G)
    os.makedirs(OUT, exist_ok=True); size = {'robe': span(d['S']), 'skirt': span(d['A'])}
    for f, ls in ((f'bhikkhu-{kind}-near.bin', [0]), (f'bhikkhu-{kind}.bin', [1, 2])): write(os.path.join(OUT, f), [levels[i] for i in ls], joint, size)
    img = np.full((TEX, TEX, 3), 128, np.uint8)
    for c, (S, N, W, closed) in cl.items():
        x, y, wd, hg = ROBE if c == 'robe' else SKIRT; n, m = S.shape[:2]; i, j = np.meshgrid(np.clip((np.arange(wd) - .5) / (wd - 2), 0, 1) * (n - 1 + (2 if closed else 0)), np.clip((np.arange(hg) - .5) / (hg - 2), 0, 1) * (m - 1), indexing='ij')
        q = bil(N, np.stack([i.ravel(), j.ravel()], 1), closed); q /= np.linalg.norm(q, axis=1, keepdims=True); img[y:y + hg, x:x + wd] = np.round(q.reshape(wd, hg, 3).transpose(1, 0, 2) * 127.5 + 127.5)
    f = os.path.join(OUT, f'bhikkhu-{kind}.webp'); Image.fromarray(img).save(f, quality=90, method=6); print('贴图', os.path.getsize(f) // 1024, 'KB')
def span(S): return [round(float(np.linalg.norm(np.diff(S, axis=0), axis=2).sum(0).mean()), 3), round(float(np.linalg.norm(np.diff(S, axis=1), axis=2).sum(1).mean()), 3)]
def tip_points(M, s):                   # 五个指甲的中心
    from body import FA, J, HM
    from math import sin, cos
    out = []
    for p in FA:
        a = np.array(p[:3]); bend = p[9] * .55
        for i in range(3): v = np.array([-sin(bend), -cos(bend) * cos(p[8]), cos(bend) * sin(p[8])]); a = a + v * p[3 + i]; last = bend; bend += p[9] * (1. if i == 0 else .7)
        out.append((a + [cos(last) * p[7] * .55, 0, 0], 'tip'))
    out.append((np.array([-.0215, -.105, .063]), 'thumb')); m = 1 if s == 'L' else -1; q = []
    for a, b in out: w = (np.array(J['hand']) + HM.T @ a) * [m, 1, 1]; Q = M[B[b + s]]; q.append(Q[:, :3] @ w + Q[:, 3])
    return np.array(q)
def nails(P, tips): return smooth(.0075, .0040, cKDTree(tips).query(P)[0])
def write(file, levels, joint, size):
    head = {'unit': 1 / 16000, 'bones': BONES, 'joints': np.round(joint, 5).tolist(), 'size': size, 'levels': [{'v': len(g['P']), 'i': int(g['F'].size)} for g in levels]}; h = json.dumps(head, separators=(',', ':')); h = h.ljust(-(-len(h) // 4) * 4); body = b''
    for g in levels:
        for a, k in ((g['F'].ravel(), np.uint16), (np.round(g['P'] * 16000), np.int16), (np.round(g['N'] * 127), np.int8), (np.clip(np.round(g['A']), 0, 255), np.uint8), (np.round(np.clip(g['U'], 0, 1) * 65535), np.uint16), (g['B'], np.uint8), (g['W'], np.uint8)):
            b = a.astype(k).tobytes(); body += b + b'\0' * (-len(b) % 4)
    with open(file, 'wb') as f: f.write(len(h).to_bytes(4, 'little') + h.encode() + body)
    import gzip; print(os.path.basename(file), (len(body) + len(h)) // 1024, 'KB，压缩后', len(gzip.compress(body)) // 1024, 'KB')
if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf8')
    main(*sys.argv[1:4])
