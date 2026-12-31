# 静山寺 · 参数 → 人（#785）：MakeHuman 的 CC0 白模加形变，调出一个成年人。换脸、换胖瘦只改参数；肤色、衣、动作不在这里。
#   from person import Base;  b = Base(<fetch.py 的文件夹>);  V = b.shape({...})   # 米，脚在 y=0，面朝 +Z，本人的左边是 +X
# 参数：age 25–90 岁；muscle、weight 0–1（.5 平常）；race 三种的比例；height、ideal −1–1；其余是「档名: 多少」，−1–1，
#   例如 'nose/nose-hump': .4 用 -incr，负数用 -decr；两边都有的（l-、r-）写一次就好，skew 让左右差一点点
import os
import numpy as np
import scipy.sparse as sp

ENDS = (('incr', 'decr'), ('up', 'down'), ('out', 'in'), ('forward', 'backward'), ('convex', 'concave'), ('uncompress', 'compress'))
def three(v): lo, hi = max(0., 1 - 2 * v), max(0., 2 * v - 1); return {'min': lo, 'max': hi, 'average': 1 - lo - hi}
class Base:
    def __init__(self, folder):
        self.dir = folder; V, UV, F, T, G = [], [], [], [], []; g = ''
        for line in open(os.path.join(folder, '3dobjs', 'base.obj'), encoding='utf8'):
            q = line.split()
            if not q: continue
            if q[0] == 'v': V.append([float(x) for x in q[1:4]])
            elif q[0] == 'vt': UV.append([float(x) for x in q[1:3]])
            elif q[0] == 'g': g = q[1]
            elif q[0] == 'f': c = [x.split('/') for x in q[1:]]; c = c if len(c) == 4 else c + [c[-1]]; F.append([int(x[0]) - 1 for x in c]); T.append([int(x[1]) - 1 if len(x) > 1 and x[1] else 0 for x in c]); G.append(g)
        self.V, self.UV, self.F, self.T, self.G = np.array(V), np.array(UV), np.array(F), np.array(T), np.array(G); self.seen = {}
        self.at = {n[6:]: np.unique(self.F[self.G == n]) for n in np.unique(self.G) if n.startswith('joint-')}
    def target(self, name):
        if name not in self.seen:
            I, D = [], []
            for line in open(os.path.join(self.dir, 'targets', *name.split('/')) + '.target', encoding='utf8'):
                q = line.split()
                if len(q) == 4 and q[0][0] != '#': I.append(int(q[0])); D.append([float(x) for x in q[1:]])
            self.seen[name] = np.array(I, int), np.array(D).reshape(-1, 3)
        return self.seen[name]
    def has(self, name): return os.path.exists(os.path.join(self.dir, 'targets', *name.split('/')) + '.target')
    def recipe(self, p):                       # 参数 → [(形变档, 多少)]
        p = dict(p); old = np.clip((p.pop('age') - 25) / 65, 0, 1); ages = {'young': 1 - old, 'old': old}; mu, we = three(p.pop('muscle', .5)), three(p.pop('weight', .5)); race = p.pop('race'); s = sum(race.values()); skew = p.pop('skew', {}); out = []
        tall, ideal = p.pop('height', 0), p.pop('ideal', 0)
        for a, x in ages.items():
            out += [(f'macrodetails/{r}-male-{a}', x * k / s) for r, k in race.items()]
            for m, y in mu.items():
                for w, z in we.items():
                    k = x * y * z; n = f'male-{a}-{m}muscle-{w}weight'; out += [(f'macrodetails/universal-{n}', k), (f'macrodetails/height/{n}-{"max" if tall > 0 else "min"}height', k * abs(tall)), (f'macrodetails/proportions/{n}-{"ideal" if ideal > 0 else "uncommon"}proportions', k * abs(ideal))]
        for n, v in p.items():
            full = [n] if self.has(n) else next(([f'{n}-{a if v > 0 else b}'] for a, b in ENDS if self.has(f'{n}-{a}') or self.has(f'{n.split("/")[0]}/l-{n.split("/")[1]}-{a}')), None)
            if full is None and self.has(n.replace('/', '/l-', 1)): full = [n]
            assert full, f'没有这个形变：{n}'
            for f in full:
                if self.has(f): out.append((f, abs(v)))
                else: d, e = f.split('/', 1); out += [(f'{d}/{s}-{e}', abs(v) * (1 + (skew.get(n, 0) if s == 'l' else 0))) for s in 'lr']
        return [(f, k) for f, k in out if k > 1e-4]
    def shape(self, p):
        V = self.V.copy()
        for f, k in self.recipe(p): i, d = self.target(f); V[i] += d * k
        V = V * .1; body = np.unique(self.F[self.G == 'body']); V[:, 1] -= V[body, 1].min(); return V
    def joint(self, V, name): return V[self.at[name]].mean(0)
    def weights(self):                         # 骨头名 → 每一点的份量（也是 CC0）
        import json
        d = json.load(open(os.path.join(self.dir, 'rigs', 'default_weights.mhw'), encoding='utf8')); assert d['license'] == 'CC0'; W = {}
        for n, q in d['weights'].items(): w = np.zeros(len(self.V)); q = np.array(q); w[q[:, 0].astype(int)] = q[:, 1]; W[n] = w
        return W
def subdivide(F, n):                           # Catmull–Clark 一次：回传（细点 = S × 粗点）、细的四边形。边上开口的地方照边走
    m = len(F); e = np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)]); f = np.tile(np.arange(m), 4); E, i = np.unique(np.sort(e, 1), axis=0, return_inverse=True); i = i.ravel(); k = len(E)
    fp = sp.csr_matrix((np.full(m * 4, .25), (np.repeat(np.arange(m), 4), F.ravel())), (m, n)); ne = np.bincount(i, minlength=k); edge = ne < 2
    mid = sp.csr_matrix((np.full(k * 2, .5), (np.repeat(np.arange(k), 2), E.ravel())), (k, n)); toF = sp.csr_matrix((np.ones(len(i)), (i, f)), (k, m)); inner = sp.diags((~edge).astype(float))
    ep = inner @ (mid * .5 + sp.diags(.5 / np.maximum(ne, 1)) @ toF @ fp) + sp.diags(edge.astype(float)) @ mid
    val = np.bincount(F.ravel(), minlength=n).astype(float); used = val > 0; v = np.maximum(val, 1); vf = sp.csr_matrix((np.ones(m * 4), (F.ravel(), np.repeat(np.arange(m), 4))), (n, m)); ve = sp.csr_matrix((np.ones(k * 2), (E.ravel(), np.repeat(np.arange(k), 2))), (n, k))
    rim = np.zeros(n, bool); rim[E[edge].ravel()] = True; de = np.asarray(ve.sum(1)).ravel(); de = np.maximum(de, 1)
    smooth = sp.diags(1 / v ** 2) @ vf @ fp + sp.diags(2 / v / de) @ ve @ mid + sp.diags((v - 3) / v); open_ = ve @ sp.diags(edge * .5) @ mid * .5 + sp.eye(n) * .5; inn = used & ~rim
    vp = sp.diags(inn.astype(float)) @ smooth + sp.diags((rim & used).astype(float)) @ open_ + sp.diags((~used).astype(float)); ei = n + i.reshape(4, m); fi = n + k + np.arange(m)
    Q = np.concatenate([np.stack([F[:, a], ei[a], fi, ei[(a - 1) % 4]], 1) for a in range(4)]); return sp.vstack([vp, ep, fp]).tocsr(), Q
def normals(V, F):
    n = np.zeros_like(V); f = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, 3]] - V[F[:, 1]])
    for k in range(4): np.add.at(n, F[:, k], f)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
