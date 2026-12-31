# 静山寺 · 善财：发髻、璎珞、颜色 → 换孩子的比例 → 减面 → public/models/figure-sudhana.bin（#794）
#   python art/figures/sudhana/build.py <工作目录（attitude.py 写的）> <blender> [look]      look 另出 CPU 预览图，不开浏览器
import os, sys, json, pickle, struct, subprocess
import youth
from youth import deva, small
import numpy as np
from math import sin, cos, pi
import adorn as ad, draft
from adorn import SKIN, HAIR, COIL, CLOTH, GOLD, GEM, BELT, SHOE, TOP, G, PEARL, CORAL, JADE, LAPIS
from attire import tube, curve, outside, rig
from draft import tri, smoothN
from low import hug, gather
from white import On
from preview import light_map
from rig import smooth
HERE = os.path.dirname(os.path.abspath(__file__)); SHAWL = 10; RIBBON = 11
PAL = dict(skin=(.80, .575, .440), top=(.76, .70, .56), over=(.56, .135, .075), skirt=(.80, .66, .40), shawl=(.050, .270, .285), sash=(.62, .10, .08), gem=LAPIS)   # 颜色是设计：米白上衣、朱裙、石青披帛
AIM = {'skin': (7400, 330), 'hair': (900, 40), 'coil': (1500, 70), 'top': (1500, 50), 'skirt': (2600, 80), 'over': (2300, 70), 'sleeve': (1900, 60), 'shawl': (2600, 110), 'belt': (360, 20), 'collar': (420, 16), 'ring': (360, 0), 'medal': (120, 0), 'buckle': (120, 0), 'knot': (260, 24), 'tail': (420, 16), 'cord': (60, 0), 'tassel': (300, 0), 'fillet': (320, 0)}
real = ad.ball_
def ball(c, r, n=10, m=7, stretch=(1, 1, 1)): return real(c, r, *((9, 6) if np.max(np.asarray(r) * np.array(stretch)) > .009 else (6, 4)), stretch)
def strand(A, name, path, r=.0046, gap=2.05, cols=(PEARL,), every=9, big=CORAL, out=None, cross=False):  # 珠大一点、疏一点；裙上那两重璎珞不要，孩子身上轻
    if name != 'swag': keep(A, name, path, r * 1.45, 2.3, cols, 7, big)
keep = ad.strand; ad.ball = ball; ad.strand = strand
def hair(A, o, who, at, look):                                      # 双髻：两边各盘一个，红带束着；额前一小撮
    H = o['H']; F = tri(o['F']); a = o['arm']; f = np.where((H[:, 1] < -.02) | (a > .3) | (abs(H[:, 0]) > .0745) & (H[:, 1] < .122) & (H[:, 2] > -.015), -1, draft.inside(H)); th = (.0004 + .0085 * smooth(0, .035, f) * smooth(.02, .08, H[:, 1]) * np.maximum(smooth(.118, .150, H[:, 1]), smooth(-.012, -.040, H[:, 2])))[:, None]; Z, T = draft.clip(np.c_[o['V'] + o['N'] * th, H], F, f); A.add('hair', Z[:, :3], T, HAIR, (0, 0, 0), Z[:, 3:])
    D = (.050, .050, .062); q = H[(a < .1) & (abs(H[:, 0]) > .040) & (abs(H[:, 0]) < .062) & (abs(H[:, 2] + .012) < .02)]; top = q[:, 1].max()
    for m in (1, -1):
        c = np.array([.054 * m, top - .004, -.014]); lean = np.array([m * .50, .86, -.05]); lean /= np.linalg.norm(lean); e = np.cross(lean, [0, 0, 1.]); e /= np.linalg.norm(e); g = np.cross(lean, e); ring = lambda r, h, b: c + lean * h + np.cos(b)[:, None] * e * r + np.sin(b)[:, None] * g * r
        for k, (r, h, w) in enumerate(((.0235, .012, .0135), (.0215, .029, .0140), (.0115, .043, .0125))): b = np.linspace(0, 2 * pi, 40) + k * 1.7; P, T, hh = tube(ring(r, 0, b) + lean * (h + .004 * np.sin(b))[:, None], w, 14); A.add('coil', at(P), T, COIL, D, hh)
        P, T = real(np.zeros(3), 1, 16, 10, (1, 1, 1)); A.add('coil', at(c + lean * .026 + P * .020), T, COIL, D, P * 3)
        b = np.linspace(0, 2 * pi, 40); P, T, hh = tube(ring(.0265, .0005, b), .0062, 10, .8); A.add('fillet', at(P), T, RIBBON, PAL['sash'], np.c_[hh[:, 1] * 0 + .5, hh[:, 0] * 0, hh[:, 0] * 0]); A.add('buckle', *(lambda p, t: (at(p), t))(*real(c + lean * .004 + np.array([m * .004, .004, .0295]), .0072, 12, 8)), GOLD, G); A.add('buckle', *(lambda p, t: (at(p), t))(*real(c + lean * .004 + np.array([m * .004, .004, .0360]), .0040, 10, 6)), GEM, JADE)
        for k, (dx, l) in enumerate(((.010, .105), (.020, .085))):     # 带子两头垂到耳后
            p = curve([c + [m * .024, .000, -.006], c + [m * (.036 + dx), -.018, -.012], c + [m * (.034 + dx * 1.2), -.055, -.016 - k * .012], c + [m * (.030 + dx), -.055 - l * .6, -.022 - k * .014], c + [m * (.036 + dx), -.055 - l, -.018 - k * .016]], 40); t = np.linspace(0, 1, 40); Tn = np.gradient(p, axis=0); s = np.cross(Tn, [m * .9, 0, .4]); s /= np.linalg.norm(s, axis=1, keepdims=True); v = np.linspace(-1, 1, 5); P = p[:, None] + s[:, None] * (v[None, :, None] * (.0052 + .0045 * t)[:, None, None]); i, j = np.mgrid[0:39, 0:4]; A.add('knot', at(P.reshape(-1, 3)), tri(np.stack([i * 5 + j, i * 5 + j + 1, (i + 1) * 5 + j + 1, (i + 1) * 5 + j], -1).reshape(-1, 4)), RIBBON, PAL['sash'], np.c_[np.repeat(t, 5), np.tile(v, 40), np.zeros(200)])
    for x, l, w in ((-.021, .022, .0100), (-.011, .026, .0112), (0, .0275, .0116), (.011, .026, .0112), (.021, .022, .0100)):   # 额前一小撮，并在一起
        z = H[(a < .1) & (abs(H[:, 0] - x) < .006) & (abs(H[:, 1] - .186) < .008), 2].max(); p = curve([(x * .45, .214, z - .034), (x * .75, .205, z - .010), (x, .189, z + .0025), (x * 1.04, .189 - l * .55, z + .0070), (x * .92, .189 - l, z + .0062)], 24); P, T, hh = tube(p, w * np.interp(np.linspace(0, 1, 24), [0, .3, .75, 1], [.7, 1, 1.02, .50]), 12, .42); A.add('coil', at(P), T, COIL, D, hh)
def ring_at(A, V, a, *q, **k): real_ring(A, V[V[:, 0] * np.sign(a[0]) > .004], a, *q, **k)   # 两手合着：量腕围时不要量到另一只手
real_ring = ad.ring_at; ad.ring_at = ring_at
ad.hair = hair; ad.crown = lambda A, o, who, at, look: None; ad.ribbons = lambda *a: None; ad.shoes = lambda *a: None
def ears(A, o, at):                                                 # 耳珰
    H = o['H']
    for m in (1, -1): q = H[(H[:, 0] * m > .0735) & (H[:, 1] > .058) & (H[:, 1] < .11) & (o['arm'] < .1)]; p = q[q[:, 1].argmin()]; A.add('ear', *(lambda P, t: (at(P), t))(*real(p + [m * .001, -.004, .002], .0058, 10, 6)), GOLD, G); A.add('ear', *(lambda P, t: (at(P), t))(*real(p + [m * .001, -.0145, .002], .0046, 8, 6, (1, 1.4, 1))), GEM, CORAL)
def seam(x, S):                                                     # 接成一圈的布：背后多叠两列，花样接得上
    n, m = S.shape[:2]; Q = np.concatenate([S, S[:3]]); H = x['H'].reshape(n, m, 3); add = H[:3].copy(); add[:, :, 0] += H[1, 0, 0] * n; H = np.concatenate([H, add]); i = np.arange((n + 3) * m).reshape(n + 3, m); N = outside(S, True); N = np.concatenate([N, N[:3]]); return dict(x, P=Q.reshape(-1, 3), H=H.reshape(-1, 3), T=tri(np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)), E=np.full(len(Q) * m, x['E'][0]), col=np.repeat(x['col'][:1], len(Q) * m, 0), N=N.reshape(-1, 3))
def over(S, d, gap=.010):                                            # 披帛搭在袖子外面：陷进袖子的地方一点点推出来，推的量抹匀，不起刺
    from scipy.spatial import cKDTree
    from scipy.ndimage import gaussian_filter as soft
    V = np.concatenate([q.reshape(-1, 3) for q in d['sleeves']]); N = np.concatenate([outside(q, True).reshape(-1, 3) for q in d['sleeves']]); tree = cKDTree(V); half = np.minimum(np.arange(len(S)), len(S) - 1 - np.arange(len(S))); S = S.copy()
    for _ in range(40):
        r, i = tree.query(S, 12, workers=2); q = np.exp(-(r / .014) ** 2) + 1e-7; q /= q.sum(-1, keepdims=True); f = (N[i] * q[..., None]).sum(-2); f /= np.linalg.norm(f, axis=-1, keepdims=True) + 1e-9; h = (((S[..., None, :] - V[i]) * N[i]).sum(-1) * q).sum(-1); push = np.clip(gap - h, 0, .03) * (r[..., 0] < .05); print('披帛陷进袖子', int((push > .004).sum()), round(float(push.max()), 4)) if _ in (0, 39) else None
        S += soft(f * push[..., None], (1.6, 1.0, 0)) * 1.0
    return S
def make(d):
    o = d['o']; d['shawl'] = over(hug(gather(d['shawl']), d), d); s = deva.SHAPE['man']; at = lambda h: np.asarray(h) * s['head'] + [0, deva.CHIN + s['lift'], -s['back']]; A = ad.adorn(d, 'man', PAL, {}); ears(A, o, at); raw = {}; [raw.setdefault(n, []).append((S, c)) for n, S, c in A.raw]; got = {}; out = []
    for x in A.x:
        n = x['name']; k = got[n] = got.get(n, -1) + 1
        if n in raw and raw[n][k][1]: x = seam(x, raw[n][k][0])
        if n == 'shawl': x = dict(x, kind=SHAWL)
        if n == 'skin': t = x['T']; y = x['P'][t].mean(1)[:, 1]; t = t[(y > 1.0) | (y < .17)]; x = dict(x, T=t)   # 衣裙里面的不要
        out.append(dict(x, N=x['N'] if x.get('N') is not None else smoothN(x['P'], x['T'])))
    return o, out
def shrink(X, work, blender):                                       # 大件减面，珠子照原样；一档近看、一档远看
    count = {}; [count.__setitem__(x['name'], count.get(x['name'], 0) + len(x['T'])) for x in X]; job = {'names': []}; parts = []; seen = {}
    for x in X:
        n = x['name']; i = seen[n] = seen.get(n, -1) + 1; key = f'{n}{i}'
        if n not in AIM: parts.append((None, x)); continue
        _, u, inv = np.unique(np.round(x['P'], 6), axis=0, return_index=True, return_inverse=True); q = inv.ravel()[x['T']]; keepf = (q[:, 0] != q[:, 1]) & (q[:, 1] != q[:, 2]) & (q[:, 0] != q[:, 2])
        if n in ('skirt', 'over', 'sleeve'): u = np.arange(len(x['P'])); q = x['T']; keepf[:] = True
        job.update({key + '_V': x['P'][u], key + '_F': q[keepf], key + '_aim': [max(6, round(a * len(x['T']) / count[n])) if a else 0 for a in (AIM[n][0], 0, AIM[n][1])]}); job['names'].append(key); parts.append((key, x))
        if n == 'skin': h = x['H'][u]; hx, hy, hz = abs(h[:, 0]), h[:, 1], h[:, 2]; g = lambda a, b, c, r, s, t: np.exp(-(((hx - a) / r) ** 2 + ((hy - b) / s) ** 2 + ((hz - c) / t) ** 2) ** 2); job[key + '_keep'] = np.maximum.reduce([0 * hx + .10, .66 * smooth(.04, .08, hz) * smooth(-.01, .01, hy) * smooth(.155, .135, hy), .97 * g(.030, .108, .10, .024, .020, .04), .97 * g(0, .047, .11, .030, .014, .04), .96 * g(0, .073, .12, .020, .020, .045), .97 * g(.078, .095, .0, .018, .042, .03), .60 * (hy < -.12)])
    a, b = (os.path.join(work, f'thin{q}.npz') for q in ('-in', '')); np.savez(a, **job); subprocess.run([blender, '-b', '-t', '2', '--factory-startup', '--python-exit-code', '1', '-P', os.path.join(HERE, '..', 'deva', 'thin_deva.py'), '--', a, b], check=True, stdout=open(os.path.join(work, 'thin.log'), 'w')); t = np.load(b); levels = []
    for lod in (0, 2):                                                # 第 1 档空着：thin_deva.py 从第 2 档起才放掉脸上多留的点
        L = []
        for key, x in parts:
            if key is None: (lod == 0) and L.append(x); continue
            if f'{key}_{lod}_V' not in t: continue
            P, F = t[f'{key}_{lod}_V'].astype(float), t[f'{key}_{lod}_F']; turn = np.c_[np.cos(x['H'][:, 0]), np.sin(x['H'][:, 0])]; at = On({'V': x['P'], 'F': x['T'], 'H': x['H'], 'E': x['E'], 'n': x['N'], 'col': x['col'], 'turn': turn})(P); y = dict(name=x['name'], kind=x['kind'], P=P, T=F, H=at('H'), E=at('E'), N=at('n'), col=at('col'))
            y['N'] /= np.linalg.norm(y['N'], axis=1, keepdims=True) + 1e-9; fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); bad = (fn * y['N'][F].sum(1)).sum(1) < 0; y['T'] = np.where(bad[:, None], F[:, ::-1], F)
            if x['name'] == 'skin': own = smoothN(P, y['T']); k = smooth(.90, .70, (own * y['N']).sum(1))[:, None]; q = y['N'] * (1 - k) + own * k; y['N'] = q / (np.linalg.norm(q, axis=1, keepdims=True) + 1e-9)
            if x['kind'] == COIL and x['name'] == 'coil': r = at('turn'); y['H'][:, 0] = np.arctan2(r[:, 1], r[:, 0])
            L.append(y)
        levels.append(L)
    return levels
def join(L, full):                                                  # 合起来，换孩子的比例，算角落里多暗。full：细模，挡光用
    n = 0; g = {k: [] for k in 'PNCHEKT'}
    for x in L: m = len(x['P']); g['P'].append(x['P']); g['N'].append(x['N']); g['C'].append(np.broadcast_to(x['col'], (m, 3))); g['H'].append(x['H']); g['E'].append(x['E']); g['K'].append(np.full(m, x['kind'])); g['T'].append(x['T'] + n); n += m
    g = {k: np.concatenate(v).copy() for k, v in g.items()}; e = 1e-4; P = small(g['P']); J = [(small(g['P'] + e * np.eye(3)[i]) - P) / e for i in range(3)]; N = np.stack([(np.cross(J[1], J[2]) * g['N']).sum(1), (np.cross(J[2], J[0]) * g['N']).sum(1), (np.cross(J[0], J[1]) * g['N']).sum(1)], 1)
    M = np.stack(J, 2); N = np.einsum('vij,vj->vi', np.linalg.inv(M).transpose(0, 2, 1), g['N']); g['N'] = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12); g['N'][~np.isfinite(g['N']).all(1)] = (0, 1, 0); g['P'] = P; low = P[:, 1].min(); P[:, 1] -= low
    i = g['K'] == SKIN; g['C'][i, 0] = np.clip(.5 + np.where(g['H'][i, 1] < -.02, -1, draft.inside(g['H'][i])) / .04, 0, 1) ** 2                 # 皮肤的颜色都一样，红那一格改记离发际多远
    Q, T = full; rnd = np.random.default_rng(3); a = np.zeros(len(P)); w = np.zeros(len(P)); X = P + g['N'] * .006
    for i in range(40): y = 1 - (i + .5) / 40 * 1.15; r = np.sqrt(max(0, 1 - y * y)); L_ = np.array([r * cos(i * 2.39996), y, r * sin(i * 2.39996)]); k = np.maximum(0, g['N'] @ L_ + .15); a += light_map(Q - [0, low, 0], T, L_, 700)(X, .008) * k; w += k
    g['A'] = np.where(w > .5, a / np.maximum(w, 1e-6), .45); return g
def pack(levels, lm, top):                                          # 两档合成一个：头（JSON）、每档的点和面
    head = {'high': round(float(top), 4), 'eye': [round(float(v), 5) for v in lm['ball']], 'mouth': [round(float(lm['m']), 5), *[round(float(v), 5) for v in lm['bend']]], 'x': [round(float(lm['xs'][i]), 5) for i in (0, -1)], 'lids': [[round(float(np.interp(t, np.linspace(0, 1, len(lm['xs'])), lm[k])), 5) for t in np.linspace(0, 1, 9)] for k in ('up', 'dn')], 'lods': []}; body = b''
    for g in levels:
        n = len(g['P']); face = np.isin(g['K'], (SKIN, HAIR)); s = np.where(face, 32000 / .30, 32000 / 6.5)[:, None]; pos = np.round(g['P'] * 20000).astype(np.int16); H = np.clip(np.round(np.c_[g['H'], g['E'] * np.where(face, .3, 1)] * s), -32767, 32767).astype(np.int16); nor = np.round(g['N'] * 127).astype(np.int8); col = np.clip(np.round(np.sqrt(np.clip(g['C'], 0, 1)) * 255), 0, 255).astype(np.uint8); ao = np.clip(np.round(g['A'] * 255), 0, 255).astype(np.uint8)
        body += pos.tobytes() + b'\0' * (-len(body + pos.tobytes()) % 4); at = len(body) - len(pos.tobytes()); body += H.tobytes() + np.c_[nor.view(np.uint8), g['K'].astype(np.uint8)].tobytes() + np.c_[col, ao].tobytes() + g['T'].astype(np.uint16).tobytes(); body += b'\0' * (-len(body) % 4); head['lods'].append([n, len(g['T'])])
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4); return struct.pack('<I', len(j)) + j + body
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8'); work, blender = sys.argv[1:3]; d = pickle.load(open(os.path.join(work, 'man.pkl'), 'rb')); o, X = make(d); full = np.concatenate([small(x['P']) for x in X]); n = np.cumsum([0] + [len(x['P']) for x in X]); FT = np.concatenate([x['T'] + a for x, a in zip(X, n)]); levels = [join(L, (full, FT)) for L in shrink(X, work, blender)]; lm = draft.landmarks(o)
    b = pack(levels, lm, levels[0]['P'][:, 1].max()); f = os.path.join(HERE, '..', '..', '..', 'public', 'models', 'figure-sudhana.bin'); open(f, 'wb').write(b); print('面', [len(g['T']) for g in levels], '点', [len(g['P']) for g in levels], '高', round(levels[0]['P'][:, 1].max(), 3), len(b) // 1024, 'KB')
    if 'look' in sys.argv:
        import view; from PIL import Image
        for i, g in enumerate(levels):
            v = dict(P=g['P'], T=g['T'], N=g['N'], C=np.where((g['K'] == SKIN)[:, None], PAL['skin'], g['C']) * (.35 + .65 * g['A'][:, None]), H=g['H'], E=g['E'], K=np.where(g['K'] == SHAWL, CLOTH, np.where(g['K'] == RIBBON, ad.RIBBON, g['K'])), S=(g['K'] == SHAWL) * 1., U=np.zeros((len(g['P']), 2)), G=np.zeros((len(g['P']), 3)), B=np.zeros((len(g['P']), 3)), I=np.zeros(len(g['P'])), maps={}, who='man')
            ims = [view.draw(v, a, 0, 0, cy, hf, w, 860, lm) for a, cy, hf, w in ((0, .60, .66, 520), (.7, .60, .66, 520), (2.7, .60, .66, 520), (0, 1.07, .155, 860), (.6, 1.07, .155, 860))]; im = Image.new('RGB', (sum(q.width for q in ims), 860)); x = 0
            for q in ims: im.paste(q, (x, 0)); x += q.width
            im.save(os.path.join(work, f'look{i}.jpg'), quality=90)
