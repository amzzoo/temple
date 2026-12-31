# 静山寺 · 唐式比丘（#785）：把原来 2K 的颜色、法线照位置搬到新摊开的贴图上。原来的贴图碎成几百块、脸只占一点点，所以重摊
import numpy as np
from numba import njit
from PIL import Image
from scipy.spatial import cKDTree
unit = lambda n: n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-12)
@njit
def paint(uv, H, W, face, bar):                                     # 贴图上每一格属于哪个三角形、在里面哪里
    for f in range(len(uv)):
        a, b, c = uv[f, 0], uv[f, 1], uv[f, 2]; ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(ar) < 1e-12: continue
        for y in range(max(0, int(min(a[1], b[1], c[1]) - 1)), min(H - 1, int(max(a[1], b[1], c[1]) + 1)) + 1):
            for x in range(max(0, int(min(a[0], b[0], c[0]) - 1)), min(W - 1, int(max(a[0], b[0], c[0]) + 1)) + 1):
                px, py = x + .5, y + .5; u = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / ar; v = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / ar; w = 1 - u - v; m = min(u, v, w)
                if m < -1e-6: continue
                face[y, x] = f; bar[y, x, 0] = u; bar[y, x, 1] = v; bar[y, x, 2] = w
def raster(uv, H, W): face = -np.ones((H, W), np.int64); bar = np.zeros((H, W, 3)); paint(uv * [W, H], H, W, face, bar); return face, bar
def source(d, drop, colour, normal):                                # 原来的贴图 → 一堆有颜色、有法线的点
    S = len(colour); keep = ~drop; F = d['F'][keep]; uv = d['UV'][F]; face, bar = raster(uv, S, S); o = face >= 0; f = F[face[o]]; b = bar[o][:, :, None]; P = (d['V'][f] * b).sum(1); N = unit((d['N'][f] * b).sum(1))
    e1, e2 = d['V'][F[:, 1]] - d['V'][F[:, 0]], d['V'][F[:, 2]] - d['V'][F[:, 0]]; u1, u2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; k = u1[:, 0] * u2[:, 1] - u1[:, 1] * u2[:, 0]; k = np.where(abs(k) < 1e-14, 1e-14, k)[:, None]; T = (e1 * u2[:, 1:] - e2 * u1[:, 1:]) / k; Bt = -(e2 * u1[:, :1] - e1 * u2[:, :1]) / k
    t, q = T[face[o]], Bt[face[o]]; t = unit(t - N * (t * N).sum(1, keepdims=True)); q = unit(q - N * (q * N).sum(1, keepdims=True)); n = normal[o] * 2 - 1; N2 = unit(t * n[:, :1] + q * n[:, 1:2] + N * np.maximum(n[:, 2:], .2)); low = d['low'][f[:, 0]]
    # 鞋袜几块共用同一小块贴图，不能照贴图反过来找：直接在面上取点
    g = F[d['low'][F].all(1)]; b = np.array([(i + .33, j + .33, 11.34 - i - j) for i in range(11) for j in range(11 - i)]) / 12; b /= b.sum(1, keepdims=True); on = lambda a: np.einsum('fkc,bk->fbc', a[g], b).reshape(-1, a.shape[1]); q = np.clip((on(d['UV']) * S).astype(int), 0, S - 1); n = unit(on(d['N'])); w = ~low
    P, N, N2, C, low = np.concatenate([P[w], on(d['V'])]), np.concatenate([N[w], n]), np.concatenate([N2[w], n]), np.concatenate([colour[o][w], colour[q[:, 1], q[:, 0]]]), np.concatenate([low[w], np.ones(len(n), bool)])
    return dict(P=P, N=N, N2=N2, C=C, low=low, tree=cKDTree(P))
def carry(src, P, N, k=8, soft=.0018):                               # 每一格去找最近、朝向一样的几点；回传颜色、法线、对到哪里
    C = np.zeros((len(P), 3)); M = np.zeros((len(P), 3)); near = np.zeros(len(P), int)
    for i in range(0, len(P), 200000):
        p, n = P[i:i + 200000], N[i:i + 200000]; D, I = src['tree'].query(p, k=k, workers=2); a = np.einsum('ijk,ik->ij', src['N'][I], n); w = np.exp(-((D - D[:, :1]) / soft) ** 2) * np.clip(a - .2, 0, 1) + 1e-9 * (a + 1.01); w /= w.sum(1, keepdims=True); C[i:i + 200000] = (src['C'][I] * w[:, :, None]).sum(1); M[i:i + 200000] = (src['N2'][I] * w[:, :, None]).sum(1); near[i:i + 200000] = I[np.arange(len(I)), w.argmax(1)]
    return C, unit(M), near
def spread(img, on):                                                # 边上往外铺，缩小的时候不会渗进背景
    from scipy.ndimage import distance_transform_edt
    i = distance_transform_edt(~on, return_distances=False, return_indices=True); return img[i[0], i[1]]
