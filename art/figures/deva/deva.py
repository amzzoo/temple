# 静山寺 · 白模（art/figures/base/）→ 忉利天天人的身体（#785）：男、女各一，成年；骨头的次序和比丘一样，动作共用，关节各有一套。佛像不做，不照任何真实的人
#   who = deva.build(<白模数据的文件夹>)   → {'man': {...}, 'woman': {...}}：V、F（四边形）、N、eye、arm、J（关节）
#   女身没有用 MakeHuman 的女性形变（手上的数据没有）：从同一个中性的底子，用下面的 slim 自己收肩、收颌、收四肢【设计】
import os, sys
import numpy as np
sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', d) for d in ('bhikkhu', 'base')]
import two  # noqa: 先限线数
import white as monk, rig
from person import Base, subdivide, normals
from rig import B, smooth

CALM = {'expression/units/caucasian/eye-left-closure': .2, 'expression/units/caucasian/eye-right-closure': .2, 'expression/units/caucasian/mouth-compression': .15}
PEOPLE = {
    'man': {'age': 28, 'muscle': .60, 'weight': .47, 'race': {'caucasian': 6, 'african': 2, 'asian': 2}, 'height': 0, 'ideal': .8, **CALM,
            'head/head-oval': .70, 'head/head-scale-horiz': -.30, 'eyes/eye-scale': .45, 'eyes/eye-corner2': .30, 'eyebrows/eyebrows-trans': .20, 'nose/nose-scale-horiz': -.35, 'nose/nose-width3': -.30, 'nose/nose-greek': .25,
            'mouth/mouth-angles': .35, 'mouth/mouth-upperlip-volume': .35, 'mouth/mouth-lowerlip-volume': .35, 'mouth/mouth-scale-horiz': -.15, 'cheek/cheek-bones': .20, 'chin/chin-width': .05, 'chin/chin-prominent': .15, 'ears/ear-lobe': .30},
    'woman': {'age': 25, 'muscle': .22, 'weight': .47, 'race': {'caucasian': 6, 'african': 2, 'asian': 2}, 'height': 0, 'ideal': .5, **CALM,
              'head/head-oval': .90, 'head/head-invertedtriangular': .35, 'head/head-scale-horiz': -.30, 'head/head-age': -.15, 'forehead/forehead-nubian': .70, 'eyes/eye-scale': .95, 'eyes/eye-corner2': .40, 'eyebrows/eyebrows-trans': .60, 'nose/nose-scale-horiz': -.40, 'nose/nose-scale-vert': -.35, 'nose/nose-hump': -.50, 'nose/nose-width3': -.30, 'nose/nose-volume': -.25, 'nose/nose-scale-depth': -.35,
              'mouth/mouth-angles': .35, 'mouth/mouth-upperlip-volume': .75, 'mouth/mouth-lowerlip-volume': .60, 'mouth/mouth-scale-horiz': -.20, 'cheek/cheek-volume': .25, 'chin/chin-width': -.55, 'chin/chin-height': -.35, 'chin/chin-prominent': -.10, 'chin/chin-bones': -.50, 'chin/chin-jaw-drop': -.50, 'neck/neck-scale-horiz': -.90, 'neck/neck-scale-depth': -.70, 'ears/ear-lobe': .25, 'ears/ear-scale': -.35},
}
OPEN = {'man': .0078, 'woman': .0090}                              # 眼睁多高（米）：安静看着前面。经：天目不眴（不眨眼）
CHIN = 1.492
def slim(P):                                                       # 女身：每一点往里收多少。网格和关节都过这一步
    Q = P.copy(); x, y, z = Q.T; s = np.where(x < 0, -1., 1.); a = abs(x); up = smooth(1.05, 1.30, y) * smooth(1.52, 1.43, y)
    Q[:, 0] = s * (a - .026 * smooth(.07, .17, a) * smooth(.80, 1.30, y) * smooth(1.52, 1.44, y)); waist = np.exp(-((y - 1.10) / .11) ** 2) * smooth(.20, .15, a); Q[:, 0] *= 1 - .10 * waist
    Q[:, 2] = (Q[:, 2] + .012) * (1 - .10 * up * smooth(.24, .16, a)) - .012; Q[:, 0] *= 1 + .05 * np.exp(-((y - .93) / .10) ** 2) * (a < .17)
    jaw = smooth(1.60, 1.50, y) * smooth(1.455, 1.480, y); Q[:, 0] *= 1 - .055 * jaw * (a < .10); return Q
def limb(P, W, J, k, bones):                                       # 手臂、腿绕着自己的骨头收细
    Q = P.copy()
    for a, b in bones:
        for m in (1, -1):
            A, E = J[B[a + 'L']] * [m, 1, 1], J[B[b + 'L']] * [m, 1, 1]; u = E - A; L = np.linalg.norm(u); u = u / L; t = (P - A) @ u; d = P - A - np.outer(t, u); r = np.linalg.norm(d, axis=1)
            w = smooth(-.02, .06, t) * smooth(L + .03, L - .03, t) * smooth(.12, .085, r) * W * (P[:, 0] * m > 0); Q -= d * (k * w)[:, None]
    return Q
def build(folder):
    b = Base(folder); G = monk.groups(b); on = np.isin(b.G, ['body', 'helper-l-eye', 'helper-r-eye']); S, Q = subdivide(b.F[on], len(b.V)); eye = np.zeros(len(b.V)); eye[np.unique(b.F[np.isin(b.G, ['helper-l-eye', 'helper-r-eye'])])] = 1
    fine = {k: np.clip(S @ w, 0, 1) for k, w in G.items()}; arm = sum(fine[k] for k in fine if k[:-1] in ('arm', 'fore', 'wrist', 'hand', 'f1', 'f2', 'f3', 'f4', 'f5')); hand = sum(fine[k] for k in fine if k[:-1] in ('hand', 'f1', 'f2', 'f3', 'f4', 'f5')); leg = sum(fine[k] for k in fine if k[:-1] in ('thigh', 'shin'))
    tri = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); ec = S @ eye; out = {}
    for who, p in PEOPLE.items():
        lo, hi = -.2, .8
        for _ in range(9):
            c = (lo + hi) / 2; q = {k: v for k, v in p.items() if 'closure' not in k}; q.update({k: max(c, 0) for k in CALM if 'closure' in k}); P = monk.fit(b, b.shape(q), G); o = monk.gap(S @ P, tri, ec, b.joint(P, 'l-eye')); lo, hi = (c, hi) if o > OPEN[who] else (lo, c)
        V = monk.skull(S @ P, .55); J = rig.JOINT.copy()
        if who == 'woman':
            V = limb(V, arm * (1 - hand), J, .14, (('arm', 'fore'), ('fore', 'hand'))); V = limb(V, leg, J, .06, (('thigh', 'shin'), ('shin', 'foot')))
            for s in 'LR': h = J[B['hand' + s]]; w = (hand * (V[:, 0] * h[0] > 0))[:, None]; V = V + (h - V) * .08 * w
            for i, n in enumerate(rig.BONES):
                if n[:-1] in ('fing', 'tip', 'thumb', 'drape'): h = J[B['hand' + n[-1]]]; J[i] += (h - J[i]) * .08
            V, J = slim(V), slim(J)
        out[who] = {'V': V, 'F': Q, 'N': normals(V, Q), 'eye': ec, 'arm': arm, 'hand': hand, 'J': J}; y = V[:, 1]; print(who, '眼睁', round(o * 1000, 2), '毫米，高', round(np.ptp(y), 3), '肩宽', round(np.ptp(V[(abs(y - 1.36) < .02), 0]), 3), '头高', round(y.max() - CHIN, 3), flush=True)
    return out
