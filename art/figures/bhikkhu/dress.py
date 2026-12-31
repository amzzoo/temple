# 静山寺 · 比丘的衣（#785）：身体摆好 → 裙垂下来 → 上衣披上去 → 每一点跟着哪几根骨头走。约三四分钟一套
#   python art/figures/bhikkhu/dress.py <哪一套> <工作目录>      写 <工作目录>/dress-<套>.npz；身体的细网格存在 body.npz，删掉就重做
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
    x, y, z = P.reshape(-1, 3).T; w = np.zeros((len(x), len(BONES))); a = smooth(1.00, .80, y); b = smooth(.62, .36, y); l = smooth(-.065, .065, x)
    w[:, B['pelvis']] = (1 - a)
    for s, k in (('L', l), ('R', 1 - l)): w[:, B['skirtU' + s]] = a * (1 - b) * k; w[:, B['skirtL' + s]] = a * b * k
    return w
def diffuse(W, n, m, closed, times):      # 权重沿着布抹平
    W = W.reshape(n, m, -1)
    for _ in range(times):
        q = np.concatenate([W[-1:], W, W[:1]]) if closed else np.concatenate([W[:1], W, W[-1:]]); q = (q[:-2] + q[2:]) * .25 + W * .5; r = np.concatenate([q[:, :1], q, q[:, -1:]], 1); W = (r[:, :-2] + r[:, 2:]) * .25 + q * .5
    return W.reshape(n * m, -1)
def upper_weights(P, near, joint, outer):  # 上衣：腰以上跟着最近的身体，左前臂上垂下来的那一片跟着 drape
    W = near.copy(); y = P[:, 1]; s = skirt_weights(P); t = smooth(1.10, .98, y)[:, None]; W = W * (1 - t) + s * t
    for i in (B['handL'], B['wristL'], B['fingL'], B['tipL'], B['thumbL']): W[:, B['foreL']] += W[:, i]; W[:, i] = 0
    E, H = joint[B['foreL']], joint[B['handL']]; d = H - E; d[1] = 0; k = ((P - E) @ d) / (d @ d); hang = smooth(E[1] + .02, E[1] - .05, y) * smooth(-.05, .75, k) * outer * (1 - .25 * smooth(.7, .3, y)); W = W * (1 - hang)[:, None]; W[:, B['drape']] += hang; return W
def dress(kind, work):
    t = time.time(); parts = body_parts(work); M, joint = rig.pose(rig.POSES[kind]); P = posed(parts, M); V = np.concatenate([p[2] for p in P]); N = np.concatenate([p[4] for p in P]); W = np.concatenate([p[5] for p in P])
    tag = np.concatenate([np.full(len(p[2]), 1 if p[0] != 'arm' else 2 if p[1] == 'L' else 3) for p in P]); lite = np.arange(0, len(V), 7)
    D, o = cloth.solid(V[::3], N[::3]); A = sheet.skirt(V[lite], tag[lite] == 1); pin = np.zeros(A.shape[:2]); pin[:, :3] = 1; A = cloth.drape(A, pin, D, o, True, 1400); An = outside(A, True); print('裙', round(time.time() - t), 's')
    out = {'joint': joint, 'A': A, 'An': An, 'Aw': diffuse(skirt_weights(A), *A.shape[:2], True, 12)}
    hide = (V[:, 1] < 1.03) & (tag == 1); sk = A.reshape(-1, 3); sn = An.reshape(-1, 3); D, o = cloth.solid(np.concatenate([V[~hide][::3], sk + sn * .002]), np.concatenate([N[~hide][::3], sn]))
    VV = np.concatenate([V[lite], sk]); TT = np.concatenate([tag[lite], np.ones(len(sk), int)]); S, a, ty = getattr(sheet, 'robe_' + kind)(VV, TT == 1, TT == 2, joint[B['handL']]); deg = np.degrees(a); pin = np.zeros(S.shape[:2]); pin[:, 0] = deg < 300; pin[:, 1] = deg < 235
    S = cloth.drape(S, pin, D, o, False, 1600); print('衣', round(time.time() - t), 's'); n, m = S.shape[:2]; q = S.reshape(-1, 3); _, i = cKDTree(V[::2]).query(q, workers=4)
    outer = np.repeat(smooth(225, 262, deg), m); w = diffuse(upper_weights(q, W[::2][i], joint, outer), n, m, False, 40); 
    if kind in ('open', 'cover'): out['A'] = A - An * (.012 * smooth(.20, .32, A[:, :, 1:2]))     # 裙在上衣里面收一点
    out.update(S=S, Sn=outside(S), Sw=w, deg=deg); np.savez(os.path.join(work, f'dress-{kind}.npz'), **out); print('好', round(time.time() - t), 's')
if __name__ == '__main__': dress(sys.argv[1], sys.argv[2])
