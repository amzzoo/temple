# 静山寺 · 天人的低模（#785）：近、中、远三档。大件在 Blender 里减面；珠串、花、冠换成带贴图的片；布的褶进法线贴图
#   python art/figures/deva/low.py <谁> <工作目录> <白模数据的文件夹> <blender>      写 <工作目录>/<谁>-low.pkl
import os, sys, pickle, subprocess
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../bhikkhu')); import two  # noqa: 先限线数
import deva, rig
import numpy as np
import adorn as ad
from adorn import *
from attire import outside
from draft import smoothN
from white import On
from rig import smooth
from looks import WHO
HERE = os.path.dirname(os.path.abspath(__file__))
# 每一档要多少面（同名的每一件平分）；0 是这一档不画
AIM = {'skin': (6150, 1330, 205), 'hair': (600, 220, 40), 'coil': (2080, 480, 70), 'top': (800, 260, 60), 'skirt': (1800, 440, 84), 'over': (1200, 330, 70), 'sleeve': (1000, 300, 56), 'shawl': (1500, 370, 74), 'ribbon': (360, 120, 16),
       'tail': (200, 110, 12), 'belt': (380, 110, 24), 'collar': (290, 110, 14), 'shoe': (560, 160, 20), 'ring': (380, 170, 0), 'tassel': (330, 80, 0), 'cord': (40, 0, 0), 'medal': (60, 20, 0), 'swathe': (640, 200, 50), 'buckle': (70, 24, 0), 'knot': (40, 0, 0)}
DIRECT = (BEAD, BLOOM, CROWN, GEM, SCALE)
def lap(S, closed):                                                 # 布的格子；接成一圈的在背后多叠两列，减面以后不会裂开
    if closed: S = np.concatenate([S, S[:3]])
    n, m = S.shape[:2]; i = np.arange(n * m).reshape(n, m); q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); u, v = np.meshgrid(np.arange(n), np.arange(m), indexing='ij'); return S.reshape(-1, 3), tri(q), np.c_[u.ravel(), v.ravel()].astype(float)
def bil(G, uv, closed):
    n, m = G.shape[:2]; x, y = uv.T; i = np.floor(x).astype(int); j = np.clip(np.floor(y).astype(int), 0, m - 2); a = (x - i)[:, None]; b = np.clip(y - j, 0, 1)[:, None]; w = (lambda k: k % n) if closed else (lambda k: np.clip(k, 0, n - 1)); return (G[w(i), j] * (1 - a) + G[w(i + 1), j] * a) * (1 - b) + (G[w(i), j + 1] * (1 - a) + G[w(i + 1), j + 1] * a) * b
def outer(P, T, c=(0, 1.62, .02), half=.20, size=1000):             # 从二十几个方向看头，看不到的面（口腔、眼窝里面）不要；往里多留两圈
    from preview import rast
    on = np.zeros(len(T), bool); dirs = [(y, p) for p in (-.75, -.35, 0, .35, .75) for y in np.linspace(-pi, pi, 9)[:-1] + p] + [(y, p) for y in (-.35, -.18, 0, .18, .35) for p in (-.2, .1)]
    for y, p in dirs: R = np.array([[cos(y), 0, -sin(y)], [-sin(y) * sin(p), cos(p), -cos(y) * sin(p)], [sin(y) * cos(p), sin(p), cos(y) * cos(p)]]); q = (P - c) @ R.T * size / 2 / half; zb = np.full((size, size), -1e9); ob = -np.ones((size, size), int); rast(np.stack([size / 2 + q[:, 0], size / 2 - q[:, 1], q[:, 2]], 1), T, zb, ob, np.zeros((size, size, 3))); on[np.unique(ob[ob >= 0])] = True
    on |= (P[T].mean(1)[:, 1] < c[1] - half * .85) | (abs(P[T].mean(1)[:, 0]) > half * .9)
    for _ in range(2): v = np.zeros(len(P), bool); v[T[on]] = True; on = v[T].any(1)
    return on
def face_map(x, W=384, Hh=480):                                     # 脸的正面投影：高模的法线（R G B）和眼珠（A）。范围 x ±.07、y -.01...17（头的坐标）
    from preview import rast
    H, T = x['H'], x['T']; p = np.stack([(H[:, 0] + .07) / .14 * W, (H[:, 1] + .01) / .18 * Hh, H[:, 2]], 1); T = T[(H[T][:, :, 2] > 0).all(1) & (abs(H[T][:, :, 0]) < .08).all(1) & (H[T][:, :, 1] > -.03).all(1)]; zb = np.full((Hh, W), -1e9); ob = -np.ones((Hh, W), int); bar = np.zeros((Hh, W, 3)); rast(p, T, zb, ob, bar); out = np.zeros((Hh, W, 4)); m = ob >= 0; f = T[ob[m]]; w = bar[m][:, :, None]; n = (x['n'][f] * w).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; out[m] = np.c_[n * .5 + .5, (x['E'][f] * bar[m]).sum(1)]; return np.round(np.clip(out, 0, 1) * 255).astype(np.uint8).transpose(1, 0, 2)
def bake(pat, top, W=1024, Hh=384):                                 # 冠的贴图：半圈（另一边照镜子）。R G 法线，B 凹处暗一点，A 离边多远（一半是边）
    u, h = np.meshgrid((np.arange(W) + .5) / W * pat.half, -.001 + (np.arange(Hh) + .5) / Hh * (top + .001), indexing='ij'); f, z, t = pat(u.ravel(), h.ravel()); f, z = f.reshape(W, Hh), z.reshape(W, Hh); gx = np.gradient(z, pat.half / W, axis=0); gy = np.gradient(z, (top + .001) / Hh, axis=1); n = np.stack([-gx, -gy, np.ones_like(gx)], -1); n[f < 0] = (0, 0, 1); n /= np.linalg.norm(n, axis=2, keepdims=True); return np.round(np.clip(np.stack([n[:, :, 0] * .5 + .5, n[:, :, 1] * .5 + .5, np.clip(z / .0022, 0, 1), .5 + f / .003], -1), 0, 1) * 255).astype(np.uint8)
def gather(S):                                                      # 垂布在肘弯和后领揉成一团的地方：照原来的走向理成顺着长的几道褶（肘弯），平铺着绕过后领（背后）
    from scipy.ndimage import gaussian_filter1d as soft
    n, m, _ = S.shape; j = np.linspace(-1, 1, m)[None, :, None]; r = np.arange(n); half = np.minimum(r, n - 1 - r); unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
    C = soft(S.mean(1), 3.5, axis=0); T = unit(np.gradient(C, axis=0)); X = unit(S[:, -1] - S[:, 0]); neck = np.array([0, 1.50, -.03]) - C
    arm = smooth(46, 54, half) * smooth(90, 82, half); back = smooth(97, 104, half)
    for a, b in ((48, 88), (n - 1 - 88, n - 1 - 48)):               # 横向：从一头沿路搬过去，和另一头差多少角度就一路匀着转
        x = [unit(X[a] - T[a] * (X[a] @ T[a]))]
        for i in range(a + 1, b + 1): v = x[-1] - T[i] * (x[-1] @ T[i]); x.append(unit(v))
        x = np.array(x); t = T[a:b + 1]; e = unit(X[b] - T[b] * (X[b] @ T[b])); g = np.arctan2(np.cross(x[-1], e) @ T[b], x[-1] @ e) * np.linspace(0, 1, b - a + 1)[:, None]; X[a:b + 1] = x * np.cos(g) + np.cross(t, x) * np.sin(g)
    X = X * (1 - back[:, None]) + unit(neck) * back[:, None]; X = unit(soft(X, 4, axis=0)); X = unit(X - T * (X * T).sum(1, keepdims=True)); N = np.cross(T, X); w = (.052 + .006 * back)[:, None, None]
    q = C[:, None] + X[:, None] * j * w + N[:, None] * (.0075 * arm[:, None, None] * np.sin(j * 8.6 + .6)); k = np.maximum(arm, back)[:, None, None]; return S * (1 - k) + q * k
def hug(S, d, gap=.009, w=.064):                                    # 两肩和后领：从中线往两边一步步贴着衣面走，边顺着肩滑下去，不翘成垫肩
    from scipy.spatial import cKDTree
    from scipy.ndimage import gaussian_filter1d as soft
    o = d['o']; on = (d['C'][:, 1] > 1.10) & (o['arm'] < 2); V = np.concatenate([d['C'][on], *[q.reshape(-1, 3) for q in d['sleeves'] + d.get('swathe', [])]]); N = np.concatenate([d['CN'][on], *[outside(q, True).reshape(-1, 3) for q in d['sleeves']], *[outside(q, False).reshape(-1, 3) for q in d.get('swathe', [])]]); tree = cKDTree(V); n, m, _ = S.shape; half = np.minimum(np.arange(n), n - 1 - np.arange(n)); k = smooth(80, 92, half)[:, None, None]
    def lay(p, times=3):                                            # 放到衣面外 gap 的地方；回传法线
        for _ in range(times): r, i = tree.query(p, 24, workers=2); q = np.exp(-(r / .020) ** 2) + 1e-6; q /= q.sum(1, keepdims=True); f = (N[i] * q[:, :, None]).sum(1); f /= np.linalg.norm(f, axis=1, keepdims=True) + 1e-9; h = (((p[:, None] - V[i]) * N[i]).sum(2) * q).sum(1); p = p + f * (gap - h)[:, None]
        return p, f
    C = soft(S.mean(1), 3, axis=0); c, f = lay(C); c = soft(c, 2.5, axis=0); X = S[:, -1] - S[:, 0]; X = soft(X / np.linalg.norm(X, axis=1, keepdims=True), 5, axis=0); T = np.gradient(c, axis=0); out = np.zeros_like(S); mid = (m - 1) / 2; steps = np.arange(m) - mid
    for sg in (-1, 1):
        p, f = lay(c, 1); dr = X * sg; far = 0.
        for j in sorted(np.where(steps * sg > 0)[0], key=lambda j: abs(steps[j])):
            dr = dr - f * (dr * f).sum(1, keepdims=True); dr /= np.linalg.norm(dr, axis=1, keepdims=True) + 1e-9; go = abs(steps[j]) / mid * w - far; far += go; p, f = lay(p + dr * go, 2); out[:, j] = p
    out = soft(soft(out, 2, axis=0), 1, axis=1, mode='nearest'); return S * (1 - k) + out * k
BARY = np.array([(a, b, 6 - a - b) for a in range(7) for b in range(7 - a)]) / 6
def lift(top, under, gap=.0055):                                    # 减面以后披帛的平面会切进底下的衣：一片一片量，切进去的往外推
    from scipy.spatial import cKDTree
    Q, NQ = [], []
    for x in under: t = x['P'][x['T']]; f = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); f /= np.linalg.norm(f, axis=1, keepdims=True) + 1e-12; Q.append(np.einsum('sk,tkd->std', BARY, t).reshape(-1, 3)); NQ.append(np.tile(f, (len(BARY), 1)))
    Q, NQ = np.concatenate(Q), np.concatenate(NQ); ok = Q[:, 1] > .92; Q, NQ = Q[ok], NQ[ok]; tree = cKDTree(Q); P, T = top['P'], top['T']
    for _ in range(14):
        p = np.einsum('sk,tkd->std', BARY, P[T]).reshape(-1, 3); d, i = tree.query(p, workers=2); h = ((p - Q[i]) * NQ[i]).sum(1); k = np.clip(gap - h, 0, .012) * (d < .035) * np.maximum(smooth(1.12, 1.20, p[:, 1]), smooth(.17, .21, abs(p[:, 0])) * smooth(.94, 1.0, p[:, 1]))
        if (k > .0005).sum() == 0: break
        q = k.reshape(len(BARY), -1); m = q.argmax(0); j = m * len(T) + np.arange(len(T)); push = NQ[i][j] * k[j][:, None]; move, cnt = np.zeros_like(P), np.zeros(len(P))
        for c in range(3): np.add.at(move, T[:, c], push); np.add.at(cnt, T[:, c], (k[j] > 0).astype(float))
        P += move / np.maximum(cnt, 1)[:, None]
    return (k > .0005).mean()
def person(who, work, mh):                                          # 换了脸的那一位：身体、布都用底子的，头换掉
    me = WHO[who]; d = pickle.load(open(os.path.join(work, me['sex'] + '.pkl'), 'rb'))
    if who in deva.KIN:
        g = os.path.join(work, who + '-face.pkl')
        if not os.path.exists(g): pickle.dump(deva.build(mh, 0., who)[who], open(g, 'wb'))
        o2 = pickle.load(open(g, 'rb')); o = dict(d['o']); k = smooth(-.075, -.030, o['H'][:, 1])[:, None] * (1 - o['arm'])[:, None]; d['V'] = d['V'] + (o2['V'] - o['V']) * k; d['N'] = deva.normals(d['V'], o['F']); o['H'] = o['H'] + (o2['H'] - o['H']) * k; d['o'] = o
    d['shawl'] = hug(gather(d['shawl']), d)
    if me['sex'] == 'lord': d['shawl'] = clear(d['shawl'], d['V'][d['o']['arm'] > .3], d['N'][d['o']['arm'] > .3])
    return d, me
def clear(S, V, N, gap=.007):                                       # 袒臂的：披帛贴着上臂走，臂不从布里穿出来
    from scipy.spatial import cKDTree
    from scipy.ndimage import gaussian_filter as soft
    tree = cKDTree(V); S = S.copy()
    for k in range(8): d, i = tree.query(S.reshape(-1, 3), 8, workers=2); w = np.exp(-(d / .014) ** 2) + 1e-9; w /= w.sum(1, keepdims=True); h = (((S.reshape(-1, 3)[:, None] - V[i]) * N[i]).sum(2) * w).sum(1); n = (N[i] * w[:, :, None]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; q = (np.clip(gap - h, 0, .03) * (d[:, 0] < .035)).reshape(S.shape[:2]); q = np.maximum(q, soft(q, 2.2)) if k < 7 else q; S = S + n.reshape(S.shape) * q[:, :, None]
    return S
def main(who, work, mh, blender):
    d, me = person(who, work, mh); args = (d, me['sex'], me['palette'], me['look']); ad.LOD = None; ad.SHEER = False; hi = adorn(*args); raw = {}; job = {'names': []}; parts = []
    for name, S, closed in hi.raw: raw.setdefault(name, []).append((S, closed))
    raw['tail'] = [(S, False) for S in d['tails']]
    most = dict(AIM, skin=(7300, 1600, 215)) if me['sex'] == 'lord' else dict(AIM, hair=(480, 170, 26), coil=(1000, 210, 20)) if me['look']['serpent'] else AIM;   # 头后有蛇的，面数从发里省
    count = {}; [count.__setitem__(x['name'], count.get(x['name'], 0) + len(x['T'])) for x in hi.x if x['kind'] not in DIRECT]; seen = {}
    for x in hi.x:
        n = x['name']
        if x['kind'] in DIRECT or n not in AIM: continue
        i = seen[n] = seen.get(n, -1) + 1; key = f'{n}{i}'; V, F, uv, mp = x['P'], x['T'], None, None
        if n in raw: S, closed = raw[n][i]; V, F, uv = lap(S, closed); job[key + '_uv'] = uv; mp = (np.round(outside(S, closed) * 127.5 + 127.5).astype(np.uint8), closed)
        if n == 'skirt': F = F[(V[F][:, :, 1] < .56).any(1)]          # 外裙盖着的那一截不要
        x = dict(x, n=smoothN(x['P'], x['T']))
        if n == 'skin': F = x['T'] = x['T'][outer(x['P'], x['T'])]; print('皮肤看得到', len(F), flush=True); face = face_map(x)
        if uv is None: _, u, inv = np.unique(np.round(V, 6), axis=0, return_index=True, return_inverse=True); q = inv.ravel()[F]; F = q[(q[:, 0] != q[:, 1]) & (q[:, 1] != q[:, 2]) & (q[:, 0] != q[:, 2])]; V = V[u]   # 收在一点上的地方焊起来，不然减不下去
        if n == 'skin': x['weld'] = u
        aim = [0 if not a else max(6, round(a * len(x['T']) / count[n])) for a in most[n]]; job.update({key + '_V': V, key + '_F': F, key + '_aim': aim}); job['names'].append(key); parts.append((key, n, x, uv is not None, mp))
        if n == 'skin': h = x['H'][x['weld']]; X, Y, Z = abs(h[:, 0]), h[:, 1], h[:, 2]; g = lambda a, b, c, r, s, t: np.exp(-(((X - a) / r) ** 2 + ((Y - b) / s) ** 2 + ((Z - c) / t) ** 2) ** 2); job[key + '_keep'] = np.maximum.reduce([0 * X + .10, .62 * smooth(.04, .08, Z) * smooth(-.02, .0, Y) * smooth(.150, .130, Y), .95 * g(.030, .107, .10, .023, .018, .04), .97 * g(0, .038, .11, .034, .013, .04), .96 * g(0, .070, .12, .021, .021, .045), .85 * g(.078, .085, .0, .016, .040, .03), .35 * (X > .13), (.34 if me['sex'] == 'lord' else 0) * (Y < -.03), .55 * smooth(-.13, -.10, Y) * smooth(.05, .02, Y) * (X < .075)])
    a, b = (os.path.join(work, f'{who}-thin{q}.npz') for q in ('-in', '')); np.savez(a, **job); os.environ.get('SKIP') or subprocess.run([blender, '-b', '-t', '2', '--factory-startup', '--python-exit-code', '1', '-P', os.path.join(HERE, 'thin_deva.py'), '--', a, b], check=True, stdout=open(os.path.join(work, who + '-thin.log'), 'w')); t = np.load(b); levels = []
    pat, fit = hi.pat, hi.fit; top = max((h for _, _, h, _ in KINDS[me['look']['crown']]), default=.016) * 1.1 + .004; tex = bake(pat, top)
    for lod in range(3):
        ad.LOD = lod; lo = adorn(*args); L = [x for x in lo.x if x['kind'] in DIRECT and len(x['T'])]
        for key, n, x, isgrid, mp in parts:
            if f'{key}_{lod}_V' not in t: continue
            P, F = t[f'{key}_{lod}_V'].astype(float), t[f'{key}_{lod}_F']; y = dict(name=n, P=P, T=F, kind=x['kind'], col=None)
            if isgrid: uv = t[f'{key}_{lod}_uv']; S, closed = raw[n][int(key[len(n):])]; q = (len(S), S.shape[1], -1); wrap = bil(x['H'].reshape(q), np.c_[np.minimum(uv[:, 0], len(S) - 1), uv[:, 1]], False); over_ = np.maximum(uv[:, 0] - (len(S) - 1), 0) * closed; wrap[:, 0] += over_ * (x['H'].reshape(q)[1, 0, 0] if n != 'tail' else 0); y.update(H=wrap, E=np.full(len(P), x['E'][0]), N=bil(outside(S, closed), uv, closed), U=uv, map=mp, col=np.broadcast_to(x['col'][0], P.shape))
            else: at = On({**x, 'V': x['P'], 'F': x['T'], 'turn': np.c_[np.cos(x['H'][:, 0]), np.sin(x['H'][:, 0])]})(P); y.update(H=at('H'), E=at('E'), N=at('n'), col=at('col'))
            y['N'] = y['N'] / (np.linalg.norm(y['N'], axis=1, keepdims=True) + 1e-9); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); bad = (fn * y['N'][F].sum(1)).sum(1) < 0; y['T'] = np.where(bad[:, None], F[:, ::-1], F); 
            if n == 'skin': own = smoothN(P, y['T']); k = smooth(.90, .70, (own * y['N']).sum(1))[:, None]; q = y['N'] * (1 - k) + own * k; l = np.linalg.norm(q, axis=1, keepdims=True); y['N'] = np.where(l > .05, q / np.maximum(l, .05), y['N'])   # 眼睑、唇缝：取到里面那一层的法线就换成自己的
            if n == 'coil':                                         # 绕一圈的角：跨过接缝的面多记一份点，发丝才不会糊
                r = at('turn'); y['H'][:, 0] = np.arctan2(r[:, 1], r[:, 0]) % (2 * np.pi); T = y['T']; q = y['H'][T, 0]; far = (q.max(1, keepdims=True) - q) > np.pi; old, new = np.unique(T[far], return_inverse=True); m = len(y['P']); T = T.copy(); T[far] = m + new; add = {k: y[k][old] for k in ('P', 'H', 'E', 'N', 'col')}; add['H'][:, 0] += 2 * np.pi; y.update({k: np.concatenate([y[k], add[k]]) for k in add}, T=T)
            L.append(y)
        print('披帛还切进衣的', round(float(np.mean([lift(x, [y for y in L if y['name'] in ('top', 'skin', 'sleeve', 'swathe') or y['name'] == 'collar' and lod < 2]) for x in L if x['name'] == 'shawl'])), 4)); levels.append(L); s = {}; [s.__setitem__(x['name'], s.get(x['name'], 0) + len(x['T'])) for x in L]; print(who, '第', lod, '档', sum(s.values()), '面', s, flush=True)
    ad.LOD = None; pickle.dump(dict(levels=levels, tex=tex, face=face, half=pat.half, top=top, o=d['o'], hi=hi if len(sys.argv) > 5 else None), open(os.path.join(work, who + '-low.pkl'), 'wb'))
if __name__ == '__main__': sys.stdout.reconfigure(encoding='utf8'); main(*sys.argv[1:5])
