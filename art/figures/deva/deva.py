# 静山寺 · 白模（art/figures/base/）→ 忉利天天人的身体（#785）：男、女各一，成年；骨头的次序和比丘一样，动作共用，关节各有一套。不做佛像，不照任何真实的人
#   who = deva.build(<白模数据的文件夹：base/fetch.py，再 fetch_female.py>)   → {'man': {...}, 'woman': {...}}
#   V、F（四边形）、N、eye、arm、hand、J（关节）；H：头的坐标（下巴 y=0，没有缩过，画眉眼发际用）；V0：改比例以前的位置
import os, sys
import numpy as np
sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', d) for d in ('bhikkhu', 'base')]
import two  # noqa: 先限线数
import white as monk, rig
from person import Base, subdivide, normals
from rig import B, smooth
CHIN = 1.492
CALM = ('expression/units/caucasian/eye-left-closure', 'expression/units/caucasian/eye-right-closure'); SHUT = {'expression/units/caucasian/mouth-compression': .35}
PEOPLE = {
    'man': {'age': 25, 'muscle': .47, 'weight': .38, 'race': {'caucasian': 6, 'african': .6, 'asian': 3.4}, 'height': 0, 'ideal': .8,
            'head/head-oval': .8, 'head/head-scale-horiz': -.45, 'head/head-fat': -.15, 'eyes/eye-scale': .85, 'eyes/eye-corner2': .35, 'eyes/eye-bag': -.6, 'nose/nose-scale-horiz': -.30, 'nose/nose-width3': -.30, 'nose/nose-greek': .35, 'nose/nose-hump': -.1,
            'mouth/mouth-angles': .45, 'mouth/mouth-upperlip-volume': .05, 'mouth/mouth-lowerlip-volume': .0, 'mouth/mouth-scale-horiz': -.45, 'mouth/mouth-trans-backward': .35, 'mouth/mouth-laugh-lines': -.2, 'cheek/cheek-bones': -.25, 'cheek/cheek-volume': .40, 'chin/chin-width': .05, 'head/head-square': .30, 'chin/chin-prominent': .20, 'chin/chin-height': -.35, 'chin/chin-bones': .15, 'ears/ear-lobe': .30, 'ears/ear-wing': -.3},
    'woman': {'age': 25, 'muscle': .40, 'weight': .42, 'race': {'caucasian': 6, 'african': .6, 'asian': 3.4}, 'height': 0, 'ideal': .4,
              'head/head-oval': .7, 'head/head-scale-horiz': -.30, 'eyes/eye-scale': .85, 'eyes/eye-corner2': .35, 'eyes/eye-bag': -.6, 'nose/nose-scale-horiz': -.20, 'nose/nose-hump': -.1, 'nose/nose-greek': .25,
              'mouth/mouth-angles': .45, 'mouth/mouth-upperlip-volume': -.05, 'mouth/mouth-lowerlip-volume': -.20, 'mouth/mouth-scale-horiz': -.25, 'mouth/mouth-trans-backward': .60, 'mouth/mouth-laugh-lines': -.2, 'cheek/cheek-bones': -.20, 'cheek/cheek-volume': .30, 'chin/chin-width': -.55, 'chin/chin-height': -.10, 'chin/chin-bones': -.3, 'head/head-invertedtriangular': .30, 'ears/ear-lobe': .20, 'ears/ear-wing': -.3},
}
# 变体【设计】：同一个身体、同一套布，只换脸（和发、冠、颜色，见 looks.py）。数字盖在底子的参数上
KIN = {'man2': 'man', 'woman2': 'woman', 'woman3': 'woman'}
PEOPLE['man2'] = {**PEOPLE['man'], 'head/head-oval': .35, 'head/head-round': .45, 'nose/nose-scale-horiz': -.05, 'nose/nose-greek': .15, 'nose/nose-hump': .15, 'cheek/cheek-volume': .65, 'eyes/eye-corner2': .10, 'mouth/mouth-scale-horiz': -.20, 'chin/chin-width': .30}
PEOPLE['woman2'] = {**PEOPLE['woman'], 'head/head-oval': .25, 'head/head-round': .60, 'head/head-invertedtriangular': .10, 'cheek/cheek-volume': .60, 'nose/nose-scale-horiz': -.05, 'nose/nose-greek': .05, 'eyes/eye-corner2': .55, 'chin/chin-width': -.30}
PEOPLE['woman3'] = {**PEOPLE['woman'], 'head/head-oval': 1., 'head/head-scale-horiz': -.45, 'nose/nose-scale-horiz': -.30, 'nose/nose-greek': .45, 'eyes/eye-corner2': .10, 'eyes/eye-scale': .70, 'cheek/cheek-volume': .10, 'mouth/mouth-scale-horiz': -.40}
# 天子（lord）：「臂如象鼻洪圓纖長，胸則平正……上下身麁，中身則細……背骨平直」（法苑珠林2，T2122）→ 肩宽、腰收、长圆的臂；上身袒着，胸腹不作一块块的肌肉【设计】
KIN['lord2'] = 'lord'
PEOPLE['lord'] = {**PEOPLE['man'], 'age': 27, 'muscle': .66, 'weight': .44, 'head/head-oval': .55, 'head/head-scale-horiz': -.25, 'head/head-square': .55, 'nose/nose-greek': .55, 'nose/nose-scale-horiz': -.15, 'eyes/eye-corner2': .25, 'eyes/eye-scale': .80, 'cheek/cheek-volume': .20, 'cheek/cheek-bones': .05, 'mouth/mouth-scale-horiz': -.20, 'chin/chin-width': .30, 'chin/chin-height': -.15, 'chin/chin-prominent': .30}
PEOPLE['lord2'] = {**PEOPLE['lord'], 'head/head-oval': .10, 'head/head-round': .70, 'head/head-square': .20, 'cheek/cheek-volume': .75, 'nose/nose-greek': .10, 'nose/nose-scale-horiz': .10, 'nose/nose-hump': .20, 'eyes/eye-corner2': .55, 'eyes/eye-scale': .95, 'mouth/mouth-scale-horiz': -.35, 'chin/chin-width': .05, 'chin/chin-prominent': .10}
# 龙女、龙宫的侍者：身体和衣照天女，脸另做两张
KIN.update(naga='woman', naga2='woman')
PEOPLE['naga'] = {**PEOPLE['woman'], 'head/head-oval': .55, 'head/head-invertedtriangular': .50, 'head/head-scale-horiz': -.30, 'cheek/cheek-bones': -.10, 'cheek/cheek-volume': .42, 'eyes/eye-corner2': .85, 'eyes/eye-scale': .95, 'nose/nose-greek': .55, 'nose/nose-scale-horiz': -.40, 'mouth/mouth-scale-horiz': -.10, 'chin/chin-width': -.80, 'chin/chin-height': .10}
PEOPLE['naga2'] = {**PEOPLE['woman'], 'head/head-oval': .10, 'head/head-round': .85, 'head/head-invertedtriangular': .0, 'head/head-scale-horiz': -.10, 'cheek/cheek-volume': .80, 'eyes/eye-corner2': .30, 'eyes/eye-scale': 1.05, 'nose/nose-greek': -.05, 'nose/nose-scale-horiz': .05, 'mouth/mouth-scale-horiz': -.45, 'chin/chin-width': -.10, 'chin/chin-height': -.30}
# 比例【设计】：头缩多少、颈长多少、肩往外（负是往里）和往上、胸背厚、腰宽、颈粗、臂长、臂收细、头往后（耳在肩的正上方）、躯干宽、胸前收平多少
SHAPE = {'man': dict(head=.925, lift=.024, dx=.012, up=.004, thick=.86, waist=.95, trunk=.85, flat=.6, neck=.82, reach=.945, thin=.20, back=.022),
         'lord': dict(head=.905, lift=.026, dx=.026, up=.004, thick=.90, waist=.88, trunk=.88, flat=.62, neck=.90, reach=.965, thin=.06, back=.020),
         'woman': dict(head=.915, lift=.028, dx=-.020, up=-.004, thick=.84, waist=.90, trunk=.86, flat=.32, neck=.86, reach=.935, thin=.10, back=.022)}
OPEN = {'man': .0053, 'lord': .0055, 'woman': .0057}                              # 眼睁多高（米）：细长，上睑略垂。经：天目不眴（不眨眼）
class Both(Base):                                                  # 女身：把配方里的 male 换成 female
    def recipe(self, p): p = dict(p); g = p.pop('sex'); return [(f.replace('male', g) if f.startswith('macro') else f, k) for f, k in super().recipe(p)]
def limb(P, on, J, k):                                             # 手臂绕自己的骨头收细
    Q = P.copy()
    for a, b in (('arm', 'fore'), ('fore', 'hand')):
        for m in (1, -1):
            A, E = J[B[a + 'L']] * [m, 1, 1], J[B[b + 'L']] * [m, 1, 1]; u = E - A; L = np.linalg.norm(u); u = u / L; t = (P - A) @ u; d = P - A - np.outer(t, u); w = smooth(-.07, .02, t) * smooth(L + .03, L - .03, t) * on * (P[:, 0] * m > 0); Q -= d * (k * w)[:, None]
    return Q
def shape(P, head, arm, s, J0, swing):                             # 改比例：head、arm 是每一点跟着头、手臂的份量。网格和关节都过这里
    x, y, z = P.T; a = abs(x); sg = np.where(x < 0, -1., 1.); T = P.copy()
    T[:, 1] += s['up'] * smooth(.09, .17, a) * smooth(1.22, 1.38, y); w = s['waist']; T[:, 0] = sg * (a + s['dx'] * smooth(.04, .17, a) * smooth(1.10, 1.32, y)) * (1 + (w - 1) * np.exp(-((y - 1.10) / .13) ** 2)) * (1 + (s['trunk'] - 1) * smooth(.45, .80, y) * smooth(1.40, 1.28, y))
    k = (1 - s['thick']) * smooth(.93, 1.06, y) * smooth(1.47, 1.40, y); T[:, 2] = z - (z + .008) * k; f = np.maximum(T[:, 2] - .055, 0) * smooth(1.10, 1.18, y) * smooth(1.44, 1.38, y); T[:, 2] -= f * (1 - s['flat'])
    n = (1 - s['neck']) * smooth(1.42, 1.455, y) * smooth(1.55, 1.50, y) * smooth(.060, .035, z) * (a < .11) * smooth(.105, .07, a); T[:, 0] *= 1 - n; T[:, 2] -= (T[:, 2] + .020) * n
    c = np.array([0, CHIN, .0]); H = c + (P - c) * s['head'] + [0, s['lift'], -s['back']]; H[:, 0] *= np.where(y < 1.53, 1 - n, 1); T = T + (H - T) * head[:, None]
    A = J0[B['armL']]; E = J0[B['foreL']]; u = (E - A) / np.linalg.norm(E - A); G = monk.along(u, s['reach']); cs, sn = np.cos(swing), np.sin(swing); G = np.array([[cs, sn, 0], [-sn, cs, 0], [0, 0, 1.]]) @ G; q = (P * np.c_[sg, sg * 0 + 1, sg * 0 + 1] - A) @ G.T + A + [s['dx'], s['up'], 0]; q[:, 0] *= sg
    return T + (q - T) * arm[:, None]
def face(P, on, who):                                              # 头的坐标里再收一点颧和腮、把嘴往后放【设计】
    Q = P.copy(); y = P[:, 1] - CHIN; k = {'man': .045, 'lord': .030, 'woman': .055}[who]; w = np.exp(-((y - .066) / .034) ** 2) * smooth(.0, .035, P[:, 2]) * on; Q[:, 0] *= 1 - k * w
    Q[:, 2] *= np.where(P[:, 2] < 0, 1 - .10 * smooth(.04, .10, y) * on, 1); w = np.exp(-((y - .035) / .030) ** 2) * smooth(.02, .05, P[:, 2]) * on; Q[:, 0] *= 1 - .05 * w; z = P[:, 2]; jaw = np.exp(-((y - .040) / .024) ** 2) * smooth(.034, .050, abs(P[:, 0])) * smooth(-.02, .02, z) * on; Q[:, 0] *= 1 - (.055 if who == 'woman' else .0) * jaw; Q[:, 1] += (.001 if who == 'woman' else .0065) * smooth(.034, .004, y) * smooth(-.01, .05, z) * on   # 腮骨收柔、男下颌收短
    tip = np.exp(-((y - .068) / .013) ** 2 - (P[:, 0] / .013) ** 2) * smooth(.095, .125, z) * on; Q[:, 2] -= .0038 * tip; Q[:, 1] += .0012 * tip   # 鼻尖收短
    Q[:, 2] -= (.0064 if who == 'woman' else .0030) * np.exp(-((y - .036) / .016) ** 2 - (P[:, 0] / .030) ** 2) * (P[:, 2] > .03) * on; return Q
def young(P, F, on, eye):                                            # 法令纹、嘴角纹、腮边的凹凸抹匀：天人没有老相。唇、鼻、眼不动
    x, y, z = abs(P[:, 0]), P[:, 1] - CHIN, P[:, 2]; k = smooth(.0, .012, y) * smooth(.098, .086, y) * smooth(-.03, .0, z) * on * (eye < .01); lips = (x / .0225) ** 2 + ((y - .040) / .0115) ** 2; nose = (x / .021) ** 2 + ((y - .078) / .022) ** 2; k = k * smooth(1., 1.7, lips) * smooth(1., 1.7, nose) * (1 - smooth(.082, .090, y) * smooth(.05, .045, x))
    return monk.even(P, F, np.clip(k, 0, 1), 80)
def build(folder, swing=0., only=None):
    from scipy.spatial import cKDTree
    b = Both(folder); G = monk.groups(b); on = np.isin(b.G, ['body', 'helper-l-eye', 'helper-r-eye']); S, Q = subdivide(b.F[on], len(b.V)); eye = np.zeros(len(b.V)); eye[np.unique(b.F[np.isin(b.G, ['helper-l-eye', 'helper-r-eye'])])] = 1
    far, pair = cKDTree(b.V).query(b.V * [-1, 1, 1]); print('左右对不上的点', int((far > 1e-3)[np.unique(b.F[on])].sum())); fine = {k: np.clip(S @ w, 0, 1) for k, w in G.items()}; some = lambda *q: sum(fine[k] for k in fine if k[:-1] in q)
    f5 = ('f1', 'f2', 'f3', 'f4', 'f5'); arm = np.clip(some('arm', 'fore', 'wrist', 'hand', *f5), 0, 1); hand = np.clip(some('hand', *f5), 0, 1); head = np.clip(fine['head'], 0, 1); tri = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); ec = S @ eye; WB = b.weights(); used = np.unique(Q); out = {}
    for who, p in PEOPLE.items():
        if only and who != only: continue
        lo, hi = 0., .8; kin = KIN.get(who, who)
        for _ in range(9):
            c = (lo + hi) / 2; P = monk.fit(b, b.shape({**p, 'sex': 'female' if kin == 'woman' else 'male', **SHUT, **{k: c for k in CALM}}), G); P = (P + P[pair] * [-1, 1, 1]) / 2; o = monk.gap(S @ P, tri, ec, b.joint(P, 'l-eye')); lo, hi = (c, hi) if o > OPEN[kin] else (lo, c)
        s = SHAPE[kin]; J0 = rig.JOINT; V0 = young(face(monk.skull(S @ P, .45), head, kin), Q, head, ec); V = limb(V0, arm * (1 - hand), J0, s['thin']); V = shape(V, head, arm, s, J0, swing)
        side = np.array([n[:-1] in ('arm', 'fore', 'wrist', 'hand', 'fing', 'tip', 'thumb', 'drape') for n in rig.BONES]) * 1.; J = shape(J0, np.array([{'neck': .3, 'head': 1.}.get(n, 0.) for n in rig.BONES]), side, s, J0, swing)
        fs = lambda *n: S @ sum(w for k, w in WB.items() if any(k.startswith(q) for q in n)); share = {'fing': fs('finger2-1', 'finger3-1', 'finger4-1', 'finger5-1'), 'tip': fs(*[f'finger{i}-{j}' for i in (2, 3, 4, 5) for j in (2, 3)]), 'thumb': fs('finger1')}
        out[who] = {'share': share, 'V': V, 'F': Q, 'N': normals(V, Q), 'eye': ec, 'arm': arm, 'hand': hand, 'J': J, 'V0': V0, 'H': V0 - [0, CHIN, 0]}; h = V[used, 1].max(); q = (head[used] > .95) & (V0[used, 2] > .07) & (abs(V0[used, 0]) < .01); chin = V[used][q][:, 1].min()
        print(who, '眼睁', round(o * 1000, 2), '毫米，高', round(h, 3), '头高', round(h - chin, 3), '几头身', round(h / (h - chin), 2), '肩宽', round(2 * J[B['armL'], 0], 3), flush=True)
    return out
