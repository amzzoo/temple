# 静山寺 · 善财合掌站着（#794）：解出两臂的转动，衣照这个姿势垂，再换上孩子的比例
#   python art/figures/sudhana/attitude.py <白模数据的文件夹> <工作目录>
import os, sys, pickle
import youth
from youth import deva
import numpy as np
import attire, rig
from rig import B, rot
from scipy.optimize import least_squares
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
def solve(o):                                                       # 左手：掌心朝里、指尖朝上略往前，肘往下略往外；右手照镜子
    J = o['J']; V, W = o['V'], attire.weights(o); left = V[:, 0] > 0; tip = left & (W[:, B['tipL']] > .9); q = left & (W[:, B['handL']] > .9)
    pt, pq = V[tip].mean(0), V[q].mean(0); n0 = np.linalg.svd(V[q | tip] - V[q | tip].mean(0), full_matrices=False)[2][2]; Vh = V[q | tip]
    if n0 @ (-np.sign(pq) * [1, 0, 0]) < 0: n0 = -n0                # 掌的平面，朝身体那一面
    def R(v): return {'armL': rot(Z, v[2]) @ rot(X, v[0]) @ rot(Y, v[1]), 'foreL': rot(Y, v[3]) @ rot(X, v[4]), 'handL': rot(X, v[5]) @ rot(Y, v[6]) @ rot(Z, v[7]), 'fingL': rot(Z, v[8]), 'tipL': rot(Z, v[9]), 'thumbL': rot(Y, 8 * np.pi / 180)}
    def go(v):
        M, K = attire.pose(J, R(v)); hand = M[B['handL']]; t = M[B['tipL']]; P = pq @ hand[:, :3].T + hand[:, 3]; T = pt @ t[:, :3].T + t[:, 3]; d = (T - P) / np.linalg.norm(T - P); n = n0 @ hand[:, :3].T; e = K[B['foreL']]; w = K[B['handL']]; f = (P - w) / np.linalg.norm(P - w)
        return np.r_[(P - [.0125, 1.285, .225]) * 14, (d - [-.02, .955, .29]) * 2.2, (n - [-1, 0, 0]) * 2.0, (f - d) * .8, (e - [.215, 1.115, .045]) * 2.5, np.array(v[8:]) * .3, np.array(v[5:8]) * .10]
    best = min((least_squares(go, np.r_[a, np.zeros(5)], max_nfev=300) for a in ((-.4, 0, .1, -.6, -1.9), (-.5, .4, .1, -.3, -2.1), (-.3, -.5, .2, -1., -1.7))), key=lambda r: r.cost); print('合掌', round(best.cost, 4), np.round(best.x, 3)); r = R(best.x); m = np.diag([-1., 1, 1]); return {**r, **{k[:-1] + 'R': m @ v @ m for k, v in r.items()}}
def tight(o):                                                       # 五指并拢
    W = attire.weights(o); V = o['V']
    for s, m in (('L', 1), ('R', -1)):
        f = W[:, B['fing' + s]] + W[:, B['tip' + s]]; q = f > .5; c = V[q].mean(0); a = V[q] - c; u = np.array([m * .12, -1, .0]); u /= np.linalg.norm(u); z = (V[:, 2] - c[2]) * f; far = np.clip((V - o['J'][B['hand' + s]]) @ u / .17, 0, 1); V[:, 2] -= z * .22 * far
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8'); mh, work = sys.argv[1:3]; os.makedirs(work, exist_ok=True); g = os.path.join(work, 'body.pkl')
    if not os.path.exists(g): pickle.dump(deva.build(mh, 0., 'man')['man'], open(g, 'wb'))
    o = pickle.load(open(g, 'rb')); tight(o); attire.STAND = solve(o)
    if 'look' in sys.argv:
        from draft import smoothN, tri; from preview import rast; import draft
        M, K = attire.pose(o['J'], attire.STAND); V, N = rig.skin(M, attire.weights(o), o['V'], o['N']); print(np.round(K[[B[n] for n in ('armL', 'foreL', 'handL')]], 3)); a = o['arm']; g = dict(P=V, F=tri(o['F']), N=N, C=np.full((len(V), 3), .5), K=np.zeros(len(V)), L=draft.landmarks(o), who='man', H=o['H'], E=o['eye']); from PIL import Image; ims = [draft.draw(g, y, p, 0, 1.25, .32, 520, 520) for y, p in ((0, 0), (.7, 0), (1.57, 0), (0, .9))]; out = Image.new('RGB', (2080, 520)); [out.paste(im, (520 * i, 0)) for i, im in enumerate(ims)]; out.save(os.path.join(work, 'pose.jpg')); sys.exit()
    real = deva.build; deva.build = lambda *a: {'man': o}; attire.dress('man', mh, work)
