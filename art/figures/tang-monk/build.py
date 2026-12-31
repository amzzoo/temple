# 静山寺 · 唐式比丘（#785）第二步：减成三档、换手、重新摊开贴图、修袈裟和钩纽、写成网站的档
#   python build.py <tang-near.glb> <工作文件夹> <blender.exe> <白模数据的文件夹（art/figures/base/fetch.py 取的）>
import os, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'bhikkhu')]
from PIL import Image
from scipy.spatial import cKDTree
from prep import build, rot_z, parts
from read_glb import pictures
from rig import B, BONES, JOINT, smooth
glb, work, blender, mh = sys.argv[1:5]; at = lambda n: os.path.join(work, n)
def white_arm(W): W = W * np.array([n in ('foreL', 'wristL', 'handL', 'fingL', 'tipL', 'thumbL') for n in BONES]); return W / W.sum(1, keepdims=True)     # 白模有几点指尖沾着一点点腰的权重，手一转就飞出去
def close(X, F, far, tips):                                        # 四指并拢：白模的手指张着，合掌、叉手时指缝太大。一根一根找出来，指根不动，越到指尖靠得越紧
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    z = X[:, 2]; on = tips & (far > .108); e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]]]); e = e[on[e].all(1)]; g = connected_components(coo_matrix((np.ones(len(e)), e.T), (len(X),) * 2), False)[1]; big = [k for k in np.unique(g[on]) if (g == k)[on].sum() > 60]; big.sort(key=lambda k: z[on & (g == k)].mean()); print('手指', [(int((g == k).sum()), round(float(z[on & (g == k)].mean()), 4), round(float(far[g == k].max()), 3)) for k in big], flush=True); assert len(big) == 4
    ax, wide = [], []
    for k in big: i = on & (g == k); ax.append(np.polyfit(far[i], z[i], 1)); r = z[i] - np.polyval(ax[-1], far[i]); wide.append(np.percentile(abs(r), 96))
    wide = np.array(wide); at = np.r_[0, np.cumsum(wide[1:] + wide[:-1])] * 1.02; mid = np.polyval(ax[1], .108) * .5 + np.polyval(ax[2], .108) * .5; at += mid - (at[1] + at[2]) / 2
    c = np.stack([np.polyval(a, far) for a in ax], 1); near = np.exp(-((z[:, None] - c) / (wide * .8)) ** 2) + 1e-9; near /= near.sum(1, keepdims=True)
    for j, k in enumerate(big): near[on & (g == k)] = np.eye(4)[j]
    Y = X.copy(); Y[:, 2] += (near * (at - c)).sum(1) * smooth(.080, .128, far) * (tips | (far > .1)); return Y
if __name__ == '__main__':
    pictures(glb, at('src')); d = build(glb); V, F = d['V'], d['F']; J = d['J']
    tex = np.asarray(Image.open(at('src/near-basecolor.jpg')).convert('RGB')).astype(float) / 255; col = tex[np.clip((d['UV'][:, 1] * len(tex)).astype(int), 0, len(tex) - 1), np.clip((d['UV'][:, 0] * len(tex)).astype(int), 0, len(tex) - 1)]
    # 原来的手（六根手指）拿掉：袖口外面的；袖子里面剩下的一截腕也拿掉
    _, i, back = np.unique(V.round(6), axis=0, return_index=True, return_inverse=True); back = back.ravel(); P = V[i]; T = back[F]; skin = (col[F].mean(1)[:, 0] > .52); x = abs(V[F].mean(1)[:, 0]); T0 = T; ok = ~d['low'][F].any(1); hand = ok & (x > .50) & (skin | (x > .650)); drop = hand
    good = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T = T[good & ~drop]; low = d['low'][i]
    # 剪出来的袖口是锯齿：沿着那一圈磨平
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); have = set(map(tuple, e.tolist())); rim = np.array([(a, b) for a, b in e.tolist() if (b, a) not in have and abs(P[a, 0]) > .57 and abs(P[b, 0]) > .57]); near = {}
    for a, b in rim: near.setdefault(a, []).append(b); near.setdefault(b, []).append(a)
    k = np.array([v for v in near if len(near[v]) == 2]); two = np.array([near[v] for v in k]); P = P.copy()
    for _ in range(14): P[k] = .4 * P[k] + .3 * (P[two[:, 0]] + P[two[:, 1]])
    # 袜筒在裙里的一段收细：腿往前迈时不会顶出裙外
    for s in (1, -1): i = low & (P[:, 0] * s > 0); m = P[i & (abs(P[:, 1] - .19) < .03)][:, [0, 2]].mean(0); P[np.ix_(i, [0, 2])] += (m - P[np.ix_(i, [0, 2])]) * (.55 * smooth(.165, .235, P[i, 1]))[:, None]
    job = {'names': ['body', 'shoe', 'hand'], 'head_big': 2.1}
    def piece(n, sel, keep, aim, big): f = T[sel[T].all(1)]; u, f = np.unique(f, return_inverse=True); job.update({n + '_V': P[u], n + '_F': f.reshape(-1, 3), n + '_keep': keep(P[u]), n + '_aim': aim, n + '_big': big})
    face = lambda p: np.clip(smooth(1.43, 1.50, p[:, 1]) * (.45 + .5 * smooth(-.02, .05, p[:, 2])), 0, 1)
    piece('body', ~low, face, (14200, 3480, 610), 1.); piece('shoe', low, lambda p: np.zeros(len(p)), (1600, 480, 100), .8)
    # 最远一档的鞋袜：每只各一个鞋、一截袜的外壳，免得几十个面减成碎片
    from scipy.spatial import ConvexHull; qv, qf, n = [], [], 0; Q = P[np.unique(T[low[T].all(1)])]
    for s in (1, -1):
        for a, b in ((-1, .072), (.055, .30)):
            c = Q[(Q[:, 0] * s > 0) & (Q[:, 1] > a) & (Q[:, 1] < b)]; c = c if a < 0 else c[abs(c[:, 2] - c[c[:, 1] > .14][:, 2].mean()) < .06]; h = ConvexHull(c); g = h.simplices.copy(); m = c[h.vertices].mean(0); o = np.einsum('ij,ij->i', np.cross(c[g[:, 1]] - c[g[:, 0]], c[g[:, 2]] - c[g[:, 0]]), c[g].mean(1) - m) < 0; g[o] = g[o][:, ::-1]; u, g = np.unique(g, return_inverse=True); qv.append(c[u]); qf.append(g.reshape(-1, 3) + n); n += len(u)
    job.update(shoe2_V=np.concatenate(qv), shoe2_F=np.concatenate(qf))
    # 最远一档的头：几十个面减不出圆头，换成四十来个方向上最外面的点连成的壳
    t = T[~low[T].any(1)]; t = t[~((P[t][:, :, 1] > 1.505) & (abs(P[t][:, :, 0]) < .12)).all(1)]; u, t = np.unique(t, return_inverse=True); t = t.reshape(-1, 3); q = P[(P[:, 1] > 1.482) & (abs(P[:, 0]) < .12)]; i = np.arange(46) + .5; a, b = np.arccos(1 - 2 * i / 46), np.pi * (1 + 5 ** .5) * i; q = q[np.unique((q @ np.stack([np.cos(b) * np.sin(a), np.cos(a), np.sin(b) * np.sin(a)])).argmax(0))]; g = ConvexHull(q).simplices.copy(); m = q.mean(0); o = np.einsum('ij,ij->i', np.cross(q[g[:, 1]] - q[g[:, 0]], q[g[:, 2]] - q[g[:, 0]]), q[g].mean(1) - m) < 0; g[o] = g[o][:, ::-1]
    job.update(body2_V=np.concatenate([P[u], q]), body2_F=np.concatenate([t, g + len(u)]), body2_keep=np.r_[np.zeros(len(u)), np.ones(len(q))])
    # 手：和现有比丘同一双（MakeHuman 的 CC0 白模），从细的重新减，指尖多留；左手放到平举的手腕上，右手在 lods.py 里照镜子
    import white, body_pack; whole, info = white.build(mh); a = whole['arm']; h0 = JOINT[B['handL']]; near = a['V'] - h0; f = a['F']; f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]) if f.shape[1] == 4 else f; f = f[(near[f][:, :, 1] < .085).all(1)]; u, f = np.unique(f, return_inverse=True); f = f.reshape(-1, 3); X = a['V'][u]; far = -(X - h0)[:, 1]; X = close(X, f, far, white_arm(a['W'][u])[:, [B['fingL'], B['tipL']]].sum(1) > .5)
    hands = dict(X=X, F=f, N=a['N'][u], W=white_arm(a['W'][u]), nail=body_pack.nails(X, info)); M = rot_z(np.pi / 2); job.update(hand_V=J[B['handL']] + (X - h0) @ M.T, hand_F=f, hand_keep=.75 * smooth(.09, .14, far) + .15 * smooth(-.01, .03, far), mirror=J[B['handL']][0] + J[B['handR']][0])
    job.update(hand_aim=(1800, 420, 40), hand_big=1.25); np.savez(at('lods-in.npz'), **job); import pickle; pickle.dump(dict(d=d, hands=hands, drop=drop), open(at('prep.pkl'), 'wb'))
    subprocess.run([blender, '-b', '--factory-startup', '--python-exit-code', '1', '-P', os.path.join(HERE, 'lods.py'), '--', at('lods-in.npz'), at('lods.npz')], check=True, stdout=open(at('lods.txt'), 'w'))
    exec(open(os.path.join(HERE, 'pack.py'), encoding='utf8').read())
