# 静山寺 · 极乐世界莲花里化生的童子：头（#794）。取成年 CC0 白模的头，照孩子的比例改：额高、眼低、颊圆、下巴短。不下载、不用孩童的身体形变；身体做成衣（dress.py）。
#   坐标：米，脸朝 +z，本人左边 +x，下巴 y=0，耳孔 z≈0
import os, sys
import numpy as np
sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', d) for d in ('bhikkhu', 'base')]
import two  # noqa: 先限线数
from person import Base, subdivide, normals
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
FACE = {'age': 25, 'muscle': .30, 'weight': .62, 'race': {'caucasian': 2.5, 'african': .5, 'asian': 7}, 'head/head-round': .9, 'head/head-fat': .05, 'cheek/cheek-volume': .55, 'cheek/cheek-bones': -.6, 'nose/nose-scale-horiz': -.60, 'nose/nose-hump': -.35, 'nose/nose-greek': -.2,
        'mouth/mouth-scale-horiz': -.75, 'mouth/mouth-angles': .60, 'mouth/mouth-laugh-lines': -.5, 'mouth/mouth-upperlip-volume': .2, 'chin/chin-height': -.6, 'chin/chin-width': -.3, 'chin/chin-bones': -.6, 'chin/chin-prominent': -.2, 'eyes/eye-bag': -.8, 'eyes/eye-scale': .6, 'eyes/eye-corner2': .25, 'ears/ear-lobe': .4}
def even(P, F, w, n):                                                # 抹匀：只动 w 大的地方
    import scipy.sparse as sp
    e = np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)]); e = np.concatenate([e, e[:, ::-1]]); A = sp.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(P), len(P))); A.data[:] = 1; d = np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    for _ in range(n): P = P + ((A @ P) / d[:, None] - P) * w[:, None] * .6
    return P
def child(P, eye):                                                   # 成年的头 → 孩子的头。P 已经是头的坐标
    x, y, z = P.T.copy(); a = abs(x); front = smooth(.0, .05, z)
    y2 = np.interp(y, [-.20, -.03, 0, .040, .068, .104, .128, .170, .235, .30], [-.17, -.022, .006, .037, .058, .090, .114, .168, .246, .32])
    y2 = y2 * front + (y * 1.02 - .002) * (1 - front)
    # 眼睛放大一点：绕自己的中心
    c = np.array([.0318, .0905]); d = np.hypot((a - c[0]) / .026, (y2 - c[1]) / .021); k = .30 * np.exp(-d ** 2) * front * smooth(.0, .016, a); a = a + (a - c[0]) * k; y2 = y2 + (y2 - c[1]) * k * 2.0
    wide = 1 + .035 * np.exp(-((y2 - .062) / .030) ** 2) * smooth(-.02, .03, z) * smooth(.018, .05, a) + .085 * smooth(.10, .17, y2) + .02; a = a * wide
    z = z * (1 + .05 * smooth(.09, .16, y2)) + .006 * np.exp(-((y2 - .150) / .035) ** 2) * front                          # 额头鼓
    nose = np.exp(-(a / .017) ** 2 - ((y2 - .066) / .022) ** 2) * smooth(.085, .115, z); z = z - .0105 * nose; a = a * (1 - .10 * nose)
    z = z + .0035 * np.exp(-((a - .045) / .020) ** 2 - ((y2 - .048) / .020) ** 2) * front                                  # 颊
    return np.stack([np.sign(x) * a, y2, z], 1)
def head(folder):
    b = Base(folder); V = b.shape(FACE); on = np.isin(b.G, ['body', 'helper-l-eye', 'helper-r-eye']); S, Q = subdivide(b.F[on], len(b.V)); S2, Q = subdivide(Q, S.shape[0]); S = S2 @ S
    eye = np.zeros(len(b.V)); eye[np.unique(b.F[np.isin(b.G, ['helper-l-eye', 'helper-r-eye'])])] = 1; eye = S @ eye; P = S @ V; near = abs(P[:, 0]) < .012; top = P[:, 1].max()
    ys = np.arange(.80, .90, .002) * top; zf = np.array([P[near & (abs(P[:, 1] - y) < .003)][:, 2].max(initial=-1) for y in ys]); chin = ys[np.nonzero(zf > zf.max() - .022)[0][0]]  # 从颈往上，前面的轮廓突然往前：下巴
    ear = P[(abs(P[:, 0]) > abs(P[P[:, 1] > chin][:, 0]).max() - .004) & (P[:, 1] > chin)].mean(0); P = P - [0, chin, ear[2]]
    keep = (P[Q][:, :, 1] > -.075).all(1) & (abs(P[Q][:, :, 0]) < .13).all(1); Q = Q[keep]; u, q = np.unique(Q, return_inverse=True); Q = q.reshape(-1, 4); P, eye = P[u], eye[u]
    y, a, z = P[:, 1], abs(P[:, 0]), P[:, 2]; lips = (a / .026) ** 2 + ((y - .040) / .0135) ** 2; nose = (a / .021) ** 2 + ((y - .076) / .022) ** 2
    soft = smooth(-.01, .012, y) * smooth(.098, .086, y) * smooth(-.03, .0, z) * (eye < .01) * smooth(1., 1.7, lips) * smooth(1., 1.7, nose) * (1 - smooth(.082, .090, y) * smooth(.055, .048, a)); P = even(P, Q, soft, 60)
    print('头高', round(top - chin - 0, 3), '点', len(P)); P = child(P, eye); return {'P': P, 'F': Q, 'eye': eye, 'N': normals(P, Q)}
if __name__ == '__main__':
    import pickle; pickle.dump(head(sys.argv[1]), open(sys.argv[2], 'wb'))
