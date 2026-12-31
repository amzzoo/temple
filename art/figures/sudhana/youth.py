# 静山寺 · 善财童子的头和身（#794）：借忉利天天人（../deva/）的做法和同一份 CC0 白模。没有用孩子的身体数据：身体全在衣里，孩子的样子只来自脸（下脸短、额高、眼大、鼻小）和最后的比例（small）。不照任何真实的人
#   python art/figures/sudhana/youth.py <白模数据的文件夹> <出图的开头>      只看脸
import os, sys
sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', d) for d in ('deva', 'bhikkhu', 'base')]
import two  # noqa: 先限线数
import deva
import numpy as np
from rig import smooth
deva.PEOPLE = {'man': {'age': 25, 'muscle': .40, 'weight': .46, 'race': {'caucasian': 4, 'african': .4, 'asian': 5.6}, 'height': 0, 'ideal': .4, 'head/head-age': -1., 'head/head-round': .75, 'head/head-fat': .25, 'eyes/eye-scale': 1., 'eyes/eye-corner2': .15, 'eyes/eye-bag': -1.,
    'nose/nose-scale-horiz': -.55, 'nose/nose-scale-vert': -.45, 'nose/nose-scale-depth': -.5, 'nose/nose-hump': -.7, 'nose/nose-point': .35, 'nose/nose-volume': -.6, 'nose/nose-width3': -.3, 'mouth/mouth-angles': .55, 'mouth/mouth-scale-horiz': -.75, 'mouth/mouth-laugh-lines': -.6, 'mouth/mouth-trans-backward': .3,
    'cheek/cheek-bones': -.6, 'cheek/cheek-volume': .75, 'chin/chin-width': -.35, 'chin/chin-height': -.5, 'chin/chin-bones': -.6, 'chin/chin-prominent': -.2, 'ears/ear-lobe': .2, 'ears/ear-wing': -.2}}
deva.KIN = {}; deva.SHAPE['man'] = dict(head=.925, lift=.024, dx=-.006, up=.002, thick=.90, waist=.98, trunk=.86, flat=.3, neck=.82, reach=.945, thin=.16, back=.022); deva.OPEN['man'] = .0098
grown = deva.face
def face(P, on, who):                                               # 大人的脸 → 孩子的脸：眼以下压短、腮圆、额高、颌收
    Q = grown(P, on, who); y = Q[:, 1] - deva.CHIN; k = np.clip(on, 0, 1); f = smooth(-.03, .03, Q[:, 2])
    cut = .012 * smooth(-.004, .012, y) * (1 - smooth(.030, .100, y)) ; Q[:, 1] += cut * f * k                                  # 下巴往上
    up = smooth(.105, .175, y); Q[:, 1] += .007 * up * k; Q[:, 0] *= 1 + .035 * smooth(.09, .16, y) * k                               # 脑门高、圆
    Q[:, 2] += .0045 * np.exp(-((y - .150) / .026) ** 2 - (Q[:, 0] / .05) ** 2) * f * k                                       # 额鼓
    a = np.exp(-((y - .056) / .026) ** 2 - ((abs(Q[:, 0]) - .040) / .020) ** 2) * smooth(.02, .06, Q[:, 2]) * k; Q[:, 2] += .0050 * a; Q[:, 0] += np.sign(Q[:, 0]) * .0024 * a   # 腮
    big = np.exp(-(((abs(Q[:, 0]) - .0300) / .024) ** 2 + ((y - .108) / .017) ** 2) ** 2) * smooth(.04, .06, Q[:, 2]) * k; Q[:, 0] += np.sign(Q[:, 0]) * (abs(Q[:, 0]) - .0300) * .10 * big; Q[:, 1] += (y - .108) * .20 * big   # 眼大一点
    return Q
deva.face = face
S = .665; TURN = np.array([0., 1.462, -.012])                          # 身体缩到多少；从颈根往上慢慢回到头的原大
def small(P):                                                       # 大人的比例 → 八九岁：头约占身高六分之一。衣、饰、身体都过这一条，不会互相穿
    P = np.asarray(P, float); x, y, z = P.T; ys = np.linspace(1.30, 2.2, 901); k = S + (1 - S) * smooth(1.452, 1.520, ys); g = k * (1 - .52 * smooth(1.462, 1.480, ys) * smooth(1.516, 1.498, ys)); up = 1.30 * S + np.r_[0, np.cumsum((g[1:] + g[:-1]) / 2 * np.diff(ys))]      # 颈短一截
    w = np.interp(y, ys, k); near = np.where(y < 1.53, smooth(.17, .11, abs(x)), 1.); w = S + (w - S) * near; h = np.where(y < 1.30, y * S, np.interp(y, ys, up)); h = np.where(y < 1.30, h, h * near + (1 - near) * y * S)
    neck = 1 - .20 * smooth(1.452, 1.475, y) * smooth(1.525, 1.500, y) * near; return np.c_[x * w * neck, h, z * w * neck]
def marks(o):                                                       # 眼缝、眼珠、唇缝的位置（draft.landmarks）。孩子的唇比大人高一厘米，挪下去量完再挪回来
    H = o['H']; L = MEASURE({**o, 'H': H - [0, .010, 0]}); L['up'] = L['up'] + .010; L['dn'] = L['dn'] + .010; L['ball'] = L['ball'] + [0, .010, 0]; L['lip'] += .010; L['bend'] = L['bend'] + [0, 0, .010]; return L
import draft
MEASURE = draft.landmarks; draft.landmarks = marks
if __name__ == '__main__':
    from PIL import Image
    sys.stdout.reconfigure(encoding='utf8'); o = deva.build(sys.argv[1], .10)['man']; g = draft.figure(o, 'man'); g['P'] = small(g['P']); g['N'] = draft.smoothN(g['P'], g['F']); top = g['P'][:, 1].max(); c = small([[0, 1.60, 0]])[0, 1]; ims = [draft.draw(g, a, .0, 0, c, .16, 620, 640) for a in (0, .65, np.pi / 2)] + [draft.draw(g, 0, 0, 0, top / 2, top / 2 + .04, 380, 640)]
    out = Image.new('RGB', (sum(i.width for i in ims), 640)); x = 0
    for i in ims: out.paste(i, (x, 0)); x += i.width
    out.save(sys.argv[2] + 'face.jpg', quality=92); print('高', round(top, 3))
