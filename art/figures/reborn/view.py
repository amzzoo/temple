# 本机预览（CPU）：python view.py <档.pkl> <出.jpg>。图上从左到右：正面、四分之三、侧面
import sys, os, pickle
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'bhikkhu'))
from preview import rast
from PIL import Image
def draw(P, T, N, C, turn, size=620, box=None, lift=.12, paint=None):  # C：每点颜色（线性）；paint(位置, 颜色)：逐像素再画
    c, s = np.cos(turn), np.sin(turn); R = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]); e = np.array([[1, 0, 0], [0, np.cos(lift), -np.sin(lift)], [0, np.sin(lift), np.cos(lift)]]); R = e @ R; q = P @ R.T; lo, hi = box or (q.min(0), q.max(0)); m = (np.array(lo) + hi) / 2; k = size * .94 / max(hi[0] - lo[0], hi[1] - lo[1])
    S = np.stack([(q[:, 0] - m[0]) * k + size / 2, size / 2 - (q[:, 1] - m[1]) * k, q[:, 2] * k], 1); zb = np.full((size, size), -1e9); ob = np.full((size, size), -1); bar = np.zeros((size, size, 3)); rast(S, T, zb, ob, bar); on = ob >= 0; f = T[ob[on]]; w = bar[on][:, :, None]
    n = (N[f] * w).sum(1) @ R.T; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; n *= np.where(n[:, 2:] < 0, -1, 1); col = (C[f] * w).sum(1); pos = (P[f] * w).sum(1)
    if paint: col = paint(pos, col, f)
    L = np.array([-.35, .62, .70]); L = L / np.linalg.norm(L); d = np.clip(n @ L * .75 + .25, 0, 1)[:, None]; sky = (.55 + .45 * n[:, 1:2]); out = col * (d * [.98, .90, .80] + sky * [.34, .36, .40]); img = np.full((size, size, 3), .62) ** 2.2; img[on] = out; return (np.clip(img, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
def tri(F): return F if F.shape[1] == 3 else np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
if __name__ == '__main__':
    d = pickle.load(open(sys.argv[1], 'rb')); C = np.tile([.78, .52, .40], (len(d['P']), 1)); C[d['eye'] > .5] = [.9, .9, .88]
    Image.fromarray(np.concatenate([draw(d['P'], tri(d['F']), d['N'], C, t) for t in (0, -.7, -1.5)], 1)).save(sys.argv[2], quality=90)
