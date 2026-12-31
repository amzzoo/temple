# 静山寺 · 唐式比丘（#785）第一步：Tripo 的 tang-003 近档 → 对到现有比丘的骨架、尺寸（build.py 用）
#   身高 1.70 米；手臂平举的站姿照旧；去掉原来的手（每只六指），换成现有比丘的手；鞋转正；裙和袈裟的下半截改成跟着 skirt 骨头
import os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'bhikkhu')]
from read_glb import load
from rig import B, BONES, JOINT, smooth
TALL = 1.70
def turn_y(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rot_z(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def parts(F, V):                                                   # 同一个位置的点当成一个，分成一块一块
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _, i = np.unique(V.round(6), axis=0, return_inverse=True); f = i.ravel()[F]; k, l = connected_components(coo_matrix((np.ones(f.size), (f.ravel(), np.roll(f, 1, 1).ravel())), shape=(i.max() + 1,) * 2), False); return l[i.ravel()]
def build(glb):
    m = load(glb); V, N, F, UV = m['V'] * TALL, m['N'], m['F'], m['UV']; j = {n: p * TALL for n, p in zip(m['names'], m['J'])}; at = lambda n: m['W'][:, m['names'].index(n)]
    mid = (j['LeftFoot'][0] + j['RightFoot'][0]) / 2; V[:, 0] -= mid; j = {n: p - [mid, 0, 0] for n, p in j.items()}; CUFF = {'Left': .628, 'Right': -.628}
    for e, x in CUFF.items(): j[e + 'Hand'] = j[e + 'Hand'] * [0, 1, 1] + [x, 0, 0]          # 手腕露在袖口
    l = parts(F, V); body = l == np.bincount(l).argmax(); low = ~body & (V[:, 1] < .30)      # low：鞋、袜
    J = np.zeros((len(BONES), 3)); put = lambda n, p: J.__setitem__(B[n], p)
    put('pelvis', j['Hips']); put('spine', j['Spine']); put('chest', j['Spine1']); put('neck', j['Neck']); put('head', j['Head'])
    W = np.zeros((len(V), len(BONES))); add = lambda n, w: W.__setitem__((slice(None), B[n]), W[:, B[n]] + w)
    add('pelvis', at('Hips')); add('spine', at('Spine')); add('chest', at('Spine1') + at('Spine2') + at('LeftShoulder') + at('RightShoulder')); add('neck', at('Neck')); add('head', at('Head') + at('HeadTop_End'))
    cut = np.zeros(len(V), bool)
    for s, e, k in (('L', 'Left', 1), ('R', 'Right', -1)):
        H = j[e + 'Hand']; put('arm' + s, j[e + 'Arm']); put('fore' + s, j[e + 'ForeArm']); put('hand' + s, H); put('wrist' + s, (j[e + 'ForeArm'] + H) / 2)
        M = rot_z(k * np.pi / 2)                                    # 站直 → 平举
        for n in ('fing', 'tip', 'thumb'): put(n + s, H + M @ (JOINT[B[n + s]] - JOINT[B['hand' + s]]))
        fore = at(e + 'ForeArm') + sum(at(n) for n in m['names'] if n.startswith(e + 'Hand')); t = smooth(.35, .80, (V[:, 0] - j[e + 'ForeArm'][0]) / (H[0] - j[e + 'ForeArm'][0])); add('arm' + s, at(e + 'Arm')); add('fore' + s, fore * (1 - t)); add('wrist' + s, fore * t)
        put('thigh' + s, j[e + 'UpLeg']); put('shin' + s, j[e + 'Leg']); f = j[e + 'Foot'].copy(); f[1] = .0765; put('foot' + s, f); toe = j[e + 'ToeBase'] - j[e + 'Foot']; a = np.arctan2(toe[0], toe[2]); q = low & (V[:, 0] * k > 0)
        R = turn_y(-a); V[q] = (V[q] - f) @ R.T + f; N[q] = N[q] @ R.T; put('toe' + s, f + [0, .022 - .0765, .115]); put('skirtU' + s, J[B['thigh' + s]]); put('skirtL' + s, J[B['shin' + s]]); put('drape' + s, H)
        W[q] = 0; y, z = V[q, 1], V[q, 2] - f[2]; up = smooth(.075, .125, y); tz = smooth(.09, .135, z) * (1 - up); W[q, B['shin' + s]] = up; W[q, B['foot' + s]] = (1 - up) * (1 - tz); W[q, B['toe' + s]] = (1 - up) * tz
    # 腰以下的衣：腰 → 大腿那一段 → 小腿那一段，左右慢慢过渡（和 bhikkhu/dress.py 的 skirt_weights 同一个意思）
    y = V[:, 1]; t = smooth(1.00, .86, y) * body * (abs(V[:, 0]) < .45); a = smooth(.92, .62, y); b = smooth(.60, .34, y); wide = .05 + .09 * smooth(.9, .2, y); r = smooth(-wide, wide, V[:, 0] - J[0, 0]); S = np.zeros_like(W); S[:, B['pelvis']] = 1 - a
    for s, k in (('L', r), ('R', 1 - r)): S[:, B['skirtU' + s]] = a * (1 - b) * k; S[:, B['skirtL' + s]] = a * b * k
    leg = sum(at(e + n) for e in ('Left', 'Right') for n in ('UpLeg', 'Leg', 'Foot', 'ToeBase', 'Toe_End')); W[body, B['pelvis']] += leg[body]; W = W * (1 - t)[:, None] + S * t[:, None]; W /= W.sum(1, keepdims=True)
    return dict(V=V, N=N, F=F, UV=UV, W=W, J=J, body=body, low=low)
