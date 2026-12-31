# 静山寺 · 比丘的一套衣 → 网站用的档（#785）：public/models/bhikkhu-<套>.bin（手机、远）、-near.bin（近）、.webp（布的法线，站着那个姿势里的方向）
#   python art/figures/bhikkhu/pack.py <哪一套> <工作目录> <blender>       先跑 body_pack.py、dress.py
# 一套里存：站姿的关节和「站直 → 这个站姿」的骨头、每件布的三档网格、身体每一点的遮蔽、身体哪些面被衣盖住不用画
import two  # noqa: 先限线数
import os, subprocess, sys
import numpy as np
from PIL import Image
import rig, squeeze as code
from rig import BONES
from dress import tri
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../../public/models'); UNIT = 8000; UV = 4000; TEX = 1024
# 每件布三档的面数；在贴图里占哪一块（左、上、宽、高）；布的号码
PLAN = {'open': {'robe': ((5300, 1500, 330), (0, 0, 1024, 580), 0), 'skirt': ((560, 190, 50), (0, 592, 1024, 432), 1)},
        'cover': {'robe': ((2900, 760, 170), (0, 0, 1024, 420), 0), 'mantle': ((3000, 800, 190), (0, 428, 640, 420), 2), 'skirt': ((520, 170, 50), (0, 856, 1024, 168), 1)},
        'work': {'skirt': ((3000, 820, 200), (0, 0, 1024, 600), 1), 'sash': ((2100, 560, 130), (0, 608, 1024, 416), 0)}}
HARD = {'skirt': .05, 'robe': .12, 'mantle': .12, 'sash': .04}          # 离看得见的地方多近就留着，免得走动时露出洞
def grid_mesh(S, closed):               # 接成一圈的在背后多叠两列，减面以后不会裂开
    if closed: S = np.concatenate([S, S[:3]])
    n, m, _ = S.shape; i = np.arange(n * m).reshape(n, m); q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); u, v = np.meshgrid(np.arange(n), np.arange(m), indexing='ij'); return S.reshape(-1, 3), tri(q), np.stack([u.ravel(), v.ravel()], 1).astype(float)
def bil(G, uv, closed):                 # 在布的格子上取值
    n, m = G.shape[:2]; x, y = uv.T; i = np.floor(x).astype(int); j = np.clip(np.floor(y).astype(int), 0, m - 2); a = (x - i)[:, None]; b = (y - j)[:, None]; w = (lambda k: k % n) if closed else (lambda k: np.clip(k, 0, n - 1))
    return (G[w(i), j] * (1 - a) + G[w(i + 1), j] * a) * (1 - b) + (G[w(i), j + 1] * (1 - a) + G[w(i + 1), j + 1] * a) * b
def edges(F): e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); s = np.sort(e, 1); _, i, c = np.unique(s, axis=0, return_index=True, return_counts=True); return e[i[c == 1]]
def span(S): return [round(float(np.linalg.norm(np.diff(S, axis=0), axis=2).sum(0).mean()), 3), round(float(np.linalg.norm(np.diff(S, axis=1), axis=2).sum(1).mean()), 3)]
def facing(S): n = np.cross(np.gradient(S, axis=0), np.gradient(S, axis=1)); return n / (np.linalg.norm(n, axis=2, keepdims=True) + 1e-12)
def settle(S, N, W):                    # 袒右：左腕前面那一片布本来是往前立着的，正面看只剩一条细边，像拿着棍子；手腕以下让它越往下越往里弯，贴着前面的衣面落下来，也跟着腿走
    n, m = S.shape[:2]; y = S[..., 1]; low = np.clip((1.10 - y) / .75, 0, 1); a = 1.45 * rig.smooth(n - 19, n - 9, np.arange(n))[:, None] * low; c, s = np.cos(a), np.sin(a); spin = lambda v: np.stack([v[..., 0] * c - v[..., 2] * s, v[..., 1], v[..., 0] * s + v[..., 2] * c], -1)
    out = S.copy(); step = spin(np.diff(S, axis=0, prepend=S[:1])); out[n - 20:] = S[n - 20] + np.cumsum(step[n - 20:], 0) - step[n - 20]; g = facing(S); g = spin(g * np.sign((g * N).sum(2, keepdims=True))); M = spin(N); h = facing(out); h = h * np.sign((h * g).sum(2, keepdims=True)); M = M + (h - g); M /= np.linalg.norm(M, axis=2, keepdims=True)
    out[..., 2] += .014 * rig.smooth(n - 19, n - 9, np.arange(n))[:, None] * low   # 别和里面那一层贴在一起
    W = W.reshape(n, m, -1).copy(); inner = np.arange(n) < n - 40; P = S[inner].reshape(-1, 3); Q = W[inner].reshape(len(P), -1); front = P[:, 2] > .03; P, Q = P[front], Q[front]
    for i in range(n - 19, n):
        for j in np.nonzero(low[i] > .01)[0]: k = low[i, j] * rig.smooth(n - 19, n - 9, i) * .85; W[i, j] = W[i, j] * (1 - k) + Q[((P - out[i, j]) ** 2).sum(1).argmin()] * k
    return out, M, W.reshape(n * m, -1)
def under(V, S, F, deep=.06, rim=4):    # 身体哪些面整个压在这件布的里头：每一点最近的布在 deep 以内，又离布边 rim 格以上
    n, m = S.shape[:2]; P = S.reshape(-1, 3); i = np.array([((P - v) ** 2).sum(1).argmin() for v in V]); u, w = i // m, i % m; on = (np.linalg.norm(P[i] - V, axis=1) < deep) & (u >= rim) & (u < n - rim) & (w >= rim) & (w < m - rim); return on[F].all(1)
def joined(V, K, ao):                   # 上臂的接口：两块叠着的那一圈，陷在对方下面的点会算得太暗，取附近最亮的
    o = ao.copy(); up = V[:, 1] > 1.15
    for i in np.nonzero(up)[0]: d = up & (K != K[i]) & (np.abs(V - V[i]).max(1) < .03); o[i] = max(ao[i], ao[d].max()) if d.any() else ao[i]
    return o
def main(kind, work, blender):
    d = np.load(os.path.join(work, f'dress-{kind}.npz')); low = np.load(os.path.join(work, 'low.npz')); (M, joint), plan = rig.pose(rig.POSES[kind]), PLAN[kind]; cl = {str(c): (d[f'{c}_S'], d[f'{c}_N'], d[f'{c}_W'], bool(d[f'{c}_closed'])) for c in d['cloths']}
    if kind == 'open': S, N, W, closed = cl['robe']; cl['robe'] = (*settle(S, N, W), closed)
    job = {'names': list(cl), 'skirt_top': .27 if kind != 'work' else 9}; cv, cf, k = [], [], 0; bodyP = []
    for l in range(3): P, N = rig.skin(M, low[f'{l}_W'], low[f'{l}_V'], low[f'{l}_N']); bodyP.append(P); job.update({f'low{l}_V': P, f'low{l}_F': low[f'{l}_F'], f'low{l}_N': N})
    for c, (S, N, W, closed) in cl.items(): V, F, uv = grid_mesh(S, closed); job.update({c + '_V': V, c + '_F': F, c + '_uv': uv, c + '_aim': plan[c][0], c + '_soft': HARD[c]}); cv.append(V); cf.append(F + k); k += len(V)
    job['cloth_V'] = np.concatenate(cv); job['cloth_F'] = np.concatenate(cf); a, b = os.path.join(work, f'thin-{kind}-in.npz'), os.path.join(work, f'thin-{kind}.npz'); np.savez(a, **job)
    if not os.environ.get('SKIP'): subprocess.run([blender, '-b', '-t', '2', '--factory-startup', '--python-exit-code', '1', '-P', os.path.join(HERE, 'thin.py'), '--', a, b], check=True)
    t = np.load(b); levels = []
    for lod in range(3):
        G = {k: [] for k in 'PNUAKWF'}; base = 0
        for name in cl:
            P, F, ao = t[f'{name}_{lod}_V'].astype(float), t[f'{name}_{lod}_F'], np.maximum(t[f'{name}_{lod}_ao'], .34); S, N, W, closed = cl[name]; uv = t[f'{name}_{lod}_uv']; nn, mm = S.shape[:2]; no = bil(N, uv, closed); no /= np.linalg.norm(no, axis=1, keepdims=True); w = bil(W.reshape(nn, mm, -1), uv, closed); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
            if (fn * no[F].mean(1)).sum(1).mean() < 0: F = F[:, ::-1]
            if name == 'sash': P = P + no * (.007 * rig.smooth(1.26, 1.34, P[:, 1]))[:, None]  # 肩上抬高一点，抬手时肩不会顶出来
            x, y, wd, hg = plan[name][1]; full = nn - 1 + (2 if closed else 0); U = np.stack([(x + 1 + uv[:, 0] / full * (wd - 2)) / TEX, (y + 1 + uv[:, 1] / (mm - 1) * (hg - 2)) / TEX], 1); K = np.full(len(P), plan[name][2] * 2); flat = np.zeros((len(P), 3))
            if lod < 2:                   # 布边往里折一道，看得到厚薄
                e = edges(F); q = uv[e]; e = e[((q[:, :, 1] < .6) & (name != 'skirt' or kind == 'work')).all(1) | (q[:, :, 1] > mm - 1.6).all(1) | (not closed and (q[:, :, 0] < .6).all(1)) | (not closed and (q[:, :, 0] > nn - 1.6).all(1))] if not closed else e[((q[:, :, 1] < .6) & (name != 'skirt' or kind == 'work')).all(1) | (q[:, :, 1] > mm - 1.6).all(1)]
                u, i = np.unique(e, return_inverse=True); i = i.reshape(-1, 2); c = np.zeros((len(P), 3)); mid = P[F].mean(1); [np.add.at(c, F[:, j], mid) for j in range(3)]; inw = c[u] / np.bincount(F.ravel(), minlength=len(P))[u, None] - P[u]; inw -= (inw * no[u]).sum(1, keepdims=True) * no[u]; inw /= np.linalg.norm(inw, axis=1, keepdims=True) + 1e-9; n0 = len(P); k = len(u)
                if lod == 0:
                    P = np.concatenate([P, P[u] - inw * .0015, P[u] - no[u] * .0062 + inw * .002]); flat = np.concatenate([flat, -inw * .8 + no[u] * .6, -inw * .6 - no[u] * .8]); w = np.concatenate([w, w[u], w[u]]); U = np.concatenate([U, U[u], U[u]]); K = np.concatenate([K, K[u] + 1, K[u] + 1]); ao = np.concatenate([ao, ao[u] * .92, ao[u] * .92])
                    F = np.concatenate([F, *[np.stack(q, 1) for q in ((e[:, 1], e[:, 0], n0 + i[:, 0]), (e[:, 1], n0 + i[:, 0], n0 + i[:, 1]), (n0 + i[:, 1], n0 + i[:, 0], n0 + k + i[:, 0]), (n0 + i[:, 1], n0 + k + i[:, 0], n0 + k + i[:, 1]))]])
                else: P = np.concatenate([P, P[u] - no[u] * .0055]); flat = np.concatenate([flat, -inw]); w = np.concatenate([w, w[u]]); U = np.concatenate([U, U[u]]); K = np.concatenate([K, K[u] + 1]); ao = np.concatenate([ao, ao[u] * .9]); F = np.concatenate([F, np.stack([e[:, 1], e[:, 0], n0 + i[:, 0]], 1), np.stack([e[:, 1], n0 + i[:, 0], n0 + i[:, 1]], 1)])
            flat /= np.linalg.norm(flat, axis=1, keepdims=True) + 1e-9
            for c, v in zip('PNUAKWF', (P, flat, U, ao, K, w, F + base)): G[c].append(v)
            base += len(P)
        G = {k: np.concatenate(v) for k, v in G.items()}; F, o = code.order(G['F'], base); ids, w = code.four(G['W'][o]); see = t[f'low{lod}_see'].copy()
        LV = low[f'{lod}_V'][low[f'{lod}_F']][:, :, 1]; see[(LV.mean(1) > .21) & (LV.max(1) < .88) & (low[f'{lod}_W'][low[f'{lod}_F']][:, :, [BONES.index(b) for b in ('thighL', 'thighR', 'shinL', 'shinR')]].sum(2).min(1) > .6)] = 0  # 膝和大腿总在裙里
        if kind == 'open':                # 左肩、左臂在衣里面：抬手合掌时会顶出来，只留腕子以下；肩上那一片也盖着
            W0 = low[f'{lod}_W']; arm = W0[:, [BONES.index(b) for b in ('armL', 'foreL', 'wristL')]].sum(1); hand = W0[:, [BONES.index(b) for b in ('handL', 'fingL', 'tipL', 'thumbL')]].sum(1)
            top = (low[f'{lod}_V'][:, 0] > .075) & (low[f'{lod}_V'][:, 1] > 1.30) & (low[f'{lod}_V'][:, 1] < 1.50) & (low[f'{lod}_N'][:, 1] > .2); see[((((arm > .45) & (hand < .03)) | top)[low[f'{lod}_F']]).all(1)] = 0
            calf = low[f'{lod}_V'][:, 1] < .60; see[calf[low[f'{lod}_F']].all(1)] = 1  # 礼塔跪着，小腿从衣后面露出来；站着走的时候 bhikkhu.js 让它缩进去一点
            trunk = (bodyP[lod][:, 1] > .92) & (bodyP[lod][:, 1] < 1.42) & (hand < .03); see[under(bodyP[lod], cl['robe'][0], low[f'{lod}_F']) & trunk[low[f'{lod}_F']].all(1)] = 0  # 礼塔弯下去时，左背会顶出来
        print('第', lod, '档：布', len(F), '面，身体看得到', int(see.sum()), '面，合计', len(F) + int(see.sum()), flush=True)
        data = code.level(F, [(np.round(G['P'][o] * UNIT), 'mid'), (np.round(G['N'][o] * 127), 'same'), (np.round(G['U'][o] * UV), 'mid'), (np.round(G['A'][o] * 63), 'mid'), (G['K'][o], 'same'), (ids, 'same'), (w, 'same')]); ao = joined(low[f'{lod}_V'], low[f'{lod}_K'], t[f'low{lod}_ao']); ao = np.maximum(ao, .72 * (lod > 0) * (low[f'{lod}_V'][:, 1] > 1.50) * (low[f'{lod}_V'][:, 2] > .05));  # 粗档的脸：鼻孔、嘴角一个暗点会摊成一大片
        bao = np.round(np.maximum(ao, .55 * (low[f'{lod}_V'][:, 1] > 1.0) * (low[f'{lod}_V'][:, 1] < 1.52)) * 63).astype(int)  # 布底下的皮肤别太黑，不然会渗到布边外面
        levels.append(({'v': len(o), 'f': len(F), 'bv': len(bao), 'bf': len(see), 'draw': len(F) + int(see.sum())}, data + np.packbits(see, bitorder='little').tobytes() + code.zig(np.diff(bao, prepend=0)).astype(np.uint8).tobytes()))
    cloth = [None] * 3
    for c, (S, N, W, closed) in cl.items(): x, y, wd, hg = plan[c][1]; cloth[plan[c][2]] = [round(v, 5) for v in ((x + 1) / TEX, (y + 1) / TEX, *(np.array(span(S)) / (np.array([wd - 2, hg - 2]) / TEX)))] + [span(S)[1], 0 if c == 'skirt' and kind != 'work' else 1]
    head = {'unit': 1 / UNIT, 'uv': 1 / UV, 'bones': BONES, 'joints': np.round(joint, 5).tolist(), 'bind': np.round(M, 5).reshape(-1).tolist(), 'cloth': cloth}   # cloth：贴图里的起点、贴图 → 布上的米、布多高、上边也缝
    for f, ls in ((f'bhikkhu-{kind}-near.bin', levels[:1]), (f'bhikkhu-{kind}.bin', levels[1:])): code.save(os.path.join(OUT, f), {**head, 'levels': [h for h, _ in ls]}, b''.join(b for _, b in ls))
    img = np.full((TEX, TEX, 3), 128, np.uint8)
    for c, (S, N, W, closed) in cl.items():
        x, y, wd, hg = plan[c][1]; n, m = S.shape[:2]; i, j = np.meshgrid(np.clip((np.arange(wd) - .5) / (wd - 2), 0, 1) * (n - 1 + (2 if closed else 0)), np.clip((np.arange(hg) - .5) / (hg - 2), 0, 1) * (m - 1), indexing='ij'); q = bil(N, np.stack([i.ravel(), j.ravel()], 1), closed); q /= np.linalg.norm(q, axis=1, keepdims=True); img[y:y + hg, x:x + wd] = np.round(q.reshape(wd, hg, 3).transpose(1, 0, 2) * 127.5 + 127.5)
    f = os.path.join(OUT, f'bhikkhu-{kind}.webp'); Image.fromarray(img).save(f, quality=70, method=6); print('贴图', round(os.path.getsize(f) / 1024, 1), 'KB')
if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf8')
    main(*sys.argv[1:4])
