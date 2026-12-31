# 静山寺 · 比丘的衣（#785）：身体摆好 → 裙垂下来 → 上衣披上去 → 每一点跟着哪几根骨头走。约三四分钟一套
#   python art/figures/bhikkhu/dress.py <哪一套> <工作目录>      写 <工作目录>/dress-<套>.npz；身体的细网格存在 body.npz，删掉就重做
import two  # noqa: 先限线数
import os, sys, time
import numpy as np
from scipy.spatial import cKDTree
import rig, sheet, cloth
from body import build
from rig import B, smooth, BONES
def tri(F): return F if F.shape[1] == 3 else np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
def grid_normal(S, closed=False):
    d = np.roll(S, -1, 0) - np.roll(S, 1, 0) if closed else np.gradient(S, axis=0); q = np.cross(d, np.gradient(S, axis=1)); q /= np.linalg.norm(q, axis=2, keepdims=True) + 1e-9; return q
def outside(S, closed=False):            # 朝外的法线；衣的行向下、列往右手转，叉乘方向固定，这里只查一次正负
    q = grid_normal(S, closed); m = S.shape[1]; k = slice(m // 2, None); return q if (q[:, k, [0, 2]] * S[:, k][:, :, [0, 2]]).sum() > 0 else -q
def body_parts(work):
    f = os.path.join(work, 'body.npz')
    if not os.path.exists(f): np.savez(f, **{f'{k}_{c}': a for k, v in build().items() for c, a in zip('VFN', v)})
    d = np.load(f); return {k: tuple(d[f'{k}_{c}'] for c in 'VFN') for k in ('head', 'trunk', 'arm', 'foot', 'legs')}
def posed(parts, M):
    out = []
    for k, s, V, F, N, W in rig.sides(parts): p, n = rig.skin(M, W, V, N); out.append((k, s, p, F, n, W))
    return out
def skirt_weights(P):                     # 腰以下的衣：腰 → 大腿那一段 → 小腿那一段，左右慢慢过渡
    x, y, z = P.reshape(-1, 3).T; w = np.zeros((len(x), len(BONES))); a = smooth(1.00, .80, y); b = smooth(.62, .36, y); l = smooth(-.085, .085, x)
    w[:, B['pelvis']] = (1 - a)
    for s, k in (('L', l), ('R', 1 - l)): w[:, B['skirtU' + s]] = a * (1 - b) * k; w[:, B['skirtL' + s]] = a * b * k
    return w
def diffuse(W, n, m, closed, times):      # 权重沿着布抹平
    W = W.reshape(n, m, -1)
    for _ in range(times):
        q = np.concatenate([W[-1:], W, W[:1]]) if closed else np.concatenate([W[:1], W, W[-1:]]); q = (q[:-2] + q[2:]) * .25 + W * .5; r = np.concatenate([q[:, :1], q, q[:, -1:]], 1); W = (r[:, :-2] + r[:, 2:]) * .25 + q * .5
    return W.reshape(n * m, -1)
def upper_weights(P, near, joint, outer, side):  # 上衣：腰以上跟着最近的身体，前臂上垂下来的那一片跟着 drape
    W = near.copy(); y = P[:, 1]; s = skirt_weights(P); t = smooth(1.10, .98, y)[:, None]; W = W * (1 - t) + s * t
    for s in 'LR':
        for b in ('hand', 'wrist', 'fing', 'tip', 'thumb'): W[:, B['fore' + s]] += W[:, B[b + s]]; W[:, B[b + s]] = 0
    E, H = joint[B['fore' + side]], joint[B['hand' + side]]; d = H - E; d[1] = 0; k = ((P - E) @ d) / (d @ d); hang = smooth(E[1] + .02, E[1] - .05, y) * smooth(-.05, .75, k) * outer * (1 - .25 * smooth(.7, .3, y)); W = W * (1 - hang)[:, None]; W[:, B['drape' + side]] += hang; return W
def pusher(D, o, gap):
    @cloth.njit
    def go(P, D, o, gap):
        for i in range(len(P)):
            for _ in range(40):
                x, y, z = P[i]; d = cloth.samp(D, o, x, y, z)
                if d >= gap: break
                e = .004; g = [cloth.samp(D, o, x + e, y, z) - cloth.samp(D, o, x - e, y, z), cloth.samp(D, o, x, y + e, z) - cloth.samp(D, o, x, y - e, z), cloth.samp(D, o, x, y, z + e) - cloth.samp(D, o, x, y, z - e)]; l = (g[0] ** 2 + g[1] ** 2 + g[2] ** 2) ** .5 + 1e-9
                for k in range(3): P[i, k] += g[k] / l * min(gap - d + .0005, .008)
        return P
    return lambda P: go(P.copy(), D, o, gap)
def dress(kind, work):
    """写 dress-<套>.npz：每一件布 <名>_S 点、_N 法线、_W 骨头的轻重、_closed；cloths 是有哪几件"""
    t = time.time(); parts = body_parts(work); M, joint = rig.pose(rig.POSES[kind]); P = posed(parts, M); V = np.concatenate([p[2] for p in P]); N = np.concatenate([p[4] for p in P]); W = np.concatenate([p[5] for p in P]); out = {'joint': joint, 'M': M}; cloths = []
    tag = np.concatenate([np.full(len(p[2]), 1 if p[0] != 'arm' else 2 if p[1] == 'L' else 3) for p in P]); lite = np.arange(0, len(V), 7); SV, SN, OV, OT = [V[::3]], [N[::3]], [V[lite]], [tag[lite]]; tree = cKDTree(V[::2])
    near = lambda q: W[::2][tree.query(q, workers=2)[1]]
    def add(name, S, w, closed): n = outside(S, closed); cloths.append(name); out.update({f'{name}_S': S, f'{name}_N': n, f'{name}_W': w, f'{name}_closed': closed}); SV.append(S.reshape(-1, 3) + n.reshape(-1, 3) * .002); SN.append(n.reshape(-1, 3)); OV.append(S.reshape(-1, 3)); OT.append(np.ones(S.shape[0] * S.shape[1], int)); print(name, round(time.time() - t), 's')
    def solid(): return cloth.solid(np.concatenate(SV), np.concatenate(SN))
    if kind == 'work':
        D, o = solid(); S = sheet.sash(pusher(D, o, .010)); pin = np.zeros(S.shape[:2]); pin[:, 0] = 1; pin[:, -3:] = S[:, -3:, 1] < 1.06; S = cloth.drape(S, pin, D, o, True, 700, log=False); q = S.reshape(-1, 3); w = near(q)
        for s in 'LR':
            for b in ('fore', 'wrist', 'hand', 'fing', 'tip', 'thumb'): w[:, B['arm' + s]] += w[:, B[b + s]]; w[:, B[b + s]] = 0
        add('sash', S, diffuse(w, *S.shape[:2], True, 10), True)
    D, o = solid(); A = sheet.skirt(np.concatenate(OV), np.concatenate(OT) == 1); pin = np.zeros(A.shape[:2]); pin[:, :3] = 1; A = cloth.drape(A, pin, D, o, True, 1400, log=False); add('skirt', A, diffuse(skirt_weights(A), *A.shape[:2], True, 12), True)
    hide = (V[:, 1] < 1.03) & (tag == 1); SV[0] = V[~hide][::3]; SN[0] = N[~hide][::3]
    def upper(name, S, deg, side):       # 上衣的一片
        nonlocal W
        D, o = solid(); pin = np.zeros(S.shape[:2]); pin[:, 0] = 1; pin[:, 1] = deg < 235; S = cloth.drape(S, pin, D, o, False, 1600, log=False); q = S.reshape(-1, 3); n, m = S.shape[:2]; outer = np.repeat(smooth(225, 262, deg), m)
        add(name, S, diffuse(upper_weights(q, near(q), joint, outer, side), n, m, False, 40), False)
    if kind != 'work':
        S, a, _ = sheet.robe_open(np.concatenate(OV), np.concatenate(OT) == 1, np.concatenate(OT) == 2, cover=kind == 'cover'); upper('robe', S, np.degrees(a), 'L')
        if kind == 'cover': S, a, _ = sheet.mantle(np.concatenate(OV), np.concatenate(OT) == 1, np.concatenate(OT) == 3); upper('mantle', S, np.degrees(a), 'R')
        out['skirt_S'] = A - out['skirt_N'] * (.012 * smooth(.20, .32, A[:, :, 1:2]))     # 裙在上衣里面收一点
    np.savez(os.path.join(work, f'dress-{kind}.npz'), cloths=cloths, **out); print('好', round(time.time() - t), 's')
if __name__ == '__main__': dress(sys.argv[1], sys.argv[2])
