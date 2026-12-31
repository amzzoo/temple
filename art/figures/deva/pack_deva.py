# 静山寺 · 天人 → 网站用的档（#785）：public/models/figure-deva<man|woman>.bin（手机、中、远）、…near.bin（近）、figure-deva.webp（法线：布、冠、脸）
#   python art/figures/deva/pack_deva.py <工作目录> <白模文件夹> [lord|naga]      先跑过那几位的 low.py
# 天子、龙宫的几位各是另一份（<哪一份> 写 lord、naga）：figure-devalord*.bin/.webp、figure-devanaga*.bin/.webp，只有放了他们的地方才下载
# 同性别的几位共用身体和衣；每位自己的只有脸的差别、发、冠、冠缯。颜色不写进网格：每一件只记「用哪一格颜色」（looks.py、public/scene3d/deva-looks.js），换色不用重打包
import os, sys, pickle, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../bhikkhu')); import two  # noqa
import deva, rig
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from adorn import *
from attire import outside
from white import On
from dress import diffuse
from rig import B, BONES, smooth
from low import bil, person
from looks import WHO
import squeeze as code
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/models'); UNIT = 5000; FINE = 2047
OWN = ('hair', 'coil', 'ribbon', 'knot', 'crown', 'rim', 'pendant', 'bloom', 'crowngem', 'serpent', 'serpenteye')
PACKS = {'': {'man': ('man', ('man', 'man2')), 'woman': ('woman', ('woman', 'woman2', 'woman3'))}, 'lord': {'lord': ('lord', ('lord', 'lord2'))}, 'naga': {'naga': ('woman', ('naga', 'naga2'))}}   # 贴图一份：{ 档名: (身体和衣用谁的, 哪几位) }
def skirt_weights(P):                                               # 裙长及地：从胯到脚慢慢交给下半截，迈步时一路斜下来，不在膝那里折
    x, y, _ = P.reshape(-1, 3).T; w = np.zeros((len(x), len(BONES))); a = smooth(1.00, .80, y); b = np.clip((.84 - y) / .80, 0, 1) ** 1.25; l = smooth(-.10, .10, x); w[:, B['pelvis']] = 1 - a
    for s, k in (('L', l), ('R', 1 - l)): w[:, B['skirtU' + s]] = a * (1 - b) * k; w[:, B['skirtL' + s]] = a * b * k
    return w
SLOTS = ('skin', 'top', 'over', 'skirt', 'shawl', 'sash', 'gem', 'jewel')
unit = lambda n: n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
def slot(c, me, prefer):                                            # 颜色是哪一格；都不是就直接记三个数
    c = np.asarray(c, float); pal = {**me['palette'], 'jewel': me['look']['jewel']}
    for k in prefer:
        if np.allclose(c, pal[k], atol=1e-6): return k
    return np.round(c, 4).tolist()
class Weigh:                                                        # 每一件跟着哪几根骨头
    def __init__(s, d):
        o = d['o']; s.d, s.K = d, d['K']; F = tri(o['F']); s.on = On({'V': d['V'], 'F': F, 'W': d['W']}); s.tree = cKDTree(d['V'][d['o']['arm'] < 2]); s.W = d['W']; W = s.W.copy()
        for t in 'LR':
            for b in ('wrist', 'hand', 'fing', 'tip', 'thumb'): W[:, B['fore' + t]] += W[:, B[b + t]]; W[:, B[b + t]] = 0
        s.sleeve = []
        for S, t in zip(d['sleeves'], 'LR'):
            n, m, _ = S.shape; j = np.arange(m) / (m - 1); w = np.zeros((n, m, 33)); f = smooth(.40, .62, j)[None]; w[:, :, B['arm' + t]] = 1 - f; w[:, :, B['fore' + t]] = f; e, h = s.K[B['fore' + t]], s.K[B['hand' + t]]; axis = e + np.clip((S - e) @ (h - e) / ((h - e) @ (h - e)), -.4, 1)[..., None] * (h - e); g = .75 * smooth(.03, .16, axis[:, :, 1] - S[:, :, 1]) * f; w *= (1 - g)[..., None]; w[:, :, B['drape' + t]] += g; s.sleeve.append(diffuse(w, n, m, True, 8))
        s.sleeveW = W; S = d['shawl']; n, m, _ = S.shape; mid = S[:, m // 2]; s.hang = {}; cross = {}
        for t in 'LR': e, h = s.K[B['fore' + t]], s.K[B['hand' + t]]; q = e + (h - e) * .36; c = np.linalg.norm(mid - q, axis=1).argmin(); cross[t] = c; s.hang[t] = q
        bare = [] if d['sleeves'] else [1]; up = (d['C'][:, 1] > 1.05) & ((d['o']['arm'] < .5) | bool(bare)); tree = cKDTree(np.concatenate([d['C'][up], *[q.reshape(-1, 3) for q in d['sleeves']]])); has = np.concatenate([W[up], *[q.reshape(-1, 33) for q in s.sleeve]])   # 披在哪一层上就跟着哪一层：袖或上衣
        r, i = tree.query(S.reshape(-1, 3), 8, workers=2); k = 1 / (r + .003) ** 2; w = (has[i] * (k / k.sum(1, keepdims=True))[:, :, None]).sum(1).reshape(n, m, -1); i = np.arange(n)
        for t in 'LR':
            c = cross[t]; out = (c - i) if c < n / 2 else (i - c); fore = smooth(-44, -6, out)[:, None, None]; one = np.zeros(33); one[B['fore' + t]] = 1; w = w * (1 - fore) + one * fore; hang = smooth(-6, 20, out)[:, None, None]; one = np.zeros(33); one[B['drape' + t]] = 1; w = w * (1 - hang) + one * hang
        s.shawl = diffuse(w, n, m, False, 24)
    def near(s, P, W): d, i = s.tree.query(P, 6, workers=2); k = 1 / (d + .004); return (W[i] * (k / k.sum(1, keepdims=True))[:, :, None]).sum(1)
    def __call__(s, x, i):
        P, n = x['P'], x['name']; one = lambda b: np.eye(33)[np.full(len(P), B[b])]
        if n == 'skin': return s.on(P)('W')
        if n in OWN and n != 'ribbon': return one('head')
        if n == 'ribbon': k = smooth(1.62, 1.44, P[:, 1])[:, None]; return one('head') * (1 - k) + one('chest') * k
        if n == 'shawl': S = s.d['shawl']; return bil(s.shawl.reshape(*S.shape[:2], -1), x['U'], False)
        if n == 'sleeve': S = s.d['sleeves'][i]; return bil(s.sleeve[i].reshape(*S.shape[:2], -1), x['U'], True)
        if n in ('skirt', 'over', 'swag', 'drop', 'tail', 'tassel'): return skirt_weights(P)
        if n in ('belt', 'buckle', 'ringlet') and P[:, 1].mean() < 1.13: return one('pelvis') * .6 + one('spine') * .4
        if n == 'shoe':                                             # 鞋只跟脚，不跟小腿
            w = s.near(P, s.W)
            for t in 'LR': w[:, B['foot' + t]] += w[:, B['shin' + t]] + w[:, B['thigh' + t]]; w[:, B['shin' + t]] = w[:, B['thigh' + t]] = 0
            return w
        if n == 'ring':
            t = 'L' if P[:, 0].mean() > 0 else 'R'; a, e, h = (s.K[B[k + t]] for k in ('arm', 'fore', 'hand')); c = P.mean(0); return one('arm' + t) if np.linalg.norm(c - (a + e) / 2) < np.linalg.norm(c - h) else one('wrist' + t)
        w = s.near(P, s.sleeveW)
        if n in ('gem', 'medal', 'cord'): w[:] = w.mean(0)
        return w
def atlas(imgs, W=1024):                                            # 一块一块排进一张图：回传图和每块在哪里（0..1）
    y = x = row = 0; at = {}
    for k, im in sorted(imgs.items(), key=lambda q: -q[1].shape[1]):
        w, h = im.shape[:2]
        if x + w > W: x, y, row = 0, y + row, 0
        at[k] = (x, y); x += w; row = max(row, h)
    H = int(np.ceil((y + row) / 4) * 4); out = np.zeros((H, W, 3), np.uint8); out[:, :, :2] = 128
    for k, im in imgs.items(): x, y = at[k]; out[y:y + im.shape[1], x:x + im.shape[0]] = im.transpose(1, 0, 2)
    return out, {k: [round((at[k][0] + .5) / W, 6), round((at[k][1] + .5) / H, 6), round((im.shape[0] - 1) / W, 6), round((im.shape[1] - 1) / H, 6)] for k, im in imgs.items()}
def shrink(im, w, h): return np.stack([np.asarray(Image.fromarray(im[:, :, k].T).resize((w, h), Image.LANCZOS)).T for k in range(im.shape[2])], -1)
def main(work, mh, pack=''):
    imgs, sexes = {}, {}
    for sex, (kin, folk) in PACKS[pack].items():
        base = pickle.load(open(os.path.join(work, kin + '-low.pkl'), 'rb')); d, me = person(kin, work, mh); weigh = Weigh(d); body = On({'V': d['V'], 'F': tri(d['o']['F']), 'V_': d['V']}); looks = {}
        for name, Ss, closed in (('skirt', [d['skirt']], 1), ('over', [d['over']], 1), ('sleeve', d['sleeves'], 1), ('shawl', [d['shawl']], 0), ('tail', d['tails'], 0), ('swathe', d.get('swathe', []), 0)):
            for i, S in enumerate(Ss):
                n = np.round(outside(S, closed) * 127.5 + 127.5).astype(np.uint8); imgs[f'{sex}-{name}{i}'] = np.concatenate([n, n[:3]]) if closed else n
        for who in folk:
            q = pickle.load(open(os.path.join(work, who + '-low.pkl'), 'rb')); dv, mv = person(who, work, mh); looks[who] = (q, dv, mv); f = q['face']; f = shrink(f, 256, 320); imgs[who + '-face'] = np.stack([f[:, :, 0], f[:, :, 1], f[:, :, 3]], -1)
            t = q['tex']; h = 192 if q['top'] > .05 else 48; c = shrink(np.stack([t[:, :, 0], t[:, :, 1], t[:, :, 3]], -1), 512, h); key = 'crown-' + sex + mv['look']['crown']; imgs[key] = c
        sexes[sex] = (kin, base, d, me, weigh, body, looks)
    img, at = atlas(imgs); f = os.path.join(OUT, f'figure-deva{pack}.webp'); Image.fromarray(img).save(f, quality=82, method=6); print('贴图', img.shape, round(os.path.getsize(f) / 1024), 'KB', flush=True); total = os.path.getsize(f)
    for sex, (kin, base, d, me, weigh, body, looks) in sexes.items():
        s = deva.SHAPE[kin]; out = []
        for lod in range(3):
            def mesh(L, m2, q2, own):                               # 一堆件 → 一个网格和它的件表
                G = {k: [] for k in ('P', 'N', 'U', 'I', 'W', 'F')}; table = []; n0 = 0; seen = {}
                for x in L:
                    if (x['name'] in OWN) != own: continue
                    n, k, H = x['name'], x['kind'], x['H']; i = seen[n] = seen.get(n, -1) + 1; col = slot(x['col'][0], m2, ('skin',) if k == SKIN else (n if n not in ('sleeve', 'swathe') else 'top',) if k == CLOTH else ('top',) if k == TOP else ('sash',) if k == RIBBON else ('jewel',) if n in ('crowngem',) else ('gem',) if k == GEM else ('scale',) if k == SCALE else ()); bcol = slot(x['B'][0], m2, ('jewel', ) if n == 'pendant' else ('gem',)) if k in (BEAD, BLOOM) else 'belly' if k == SCALE else 0; par, rect = [0, 0, 0, 0], [0, 0, 0, 0]; H = H.copy()
                    if k == GOLD or k == GEM or k in (SKIN, HAIR): H = H * 0
                    elif k == CLOTH or n == 'tail':
                        S = {'skirt': [d['skirt']], 'over': [d['over']], 'sleeve': d['sleeves'], 'shawl': [d['shawl']], 'tail': d['tails'], 'swathe': d.get('swathe')}[n][i]; closed = n in ('skirt', 'over', 'sleeve'); full = len(S) - 1 + 3 * closed; rect = at[f'{sex}-{n}{i}']; lu, lv = x['E'][0], x['H'][:, 1].max() + 0.; v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S, axis=1), axis=2).mean(0))][-1]; H = np.c_[x['U'][:, 0] / full, x['U'][:, 1] / (S.shape[1] - 1), 0 * x['U'][:, 0]]; par = [round(float(lu) * full / (len(S) - 1), 4), round(float(v), 4), 1 if n == 'shawl' else .7 if n == 'swathe' else 0, int(n == 'tail' or n == 'over' and sex == 'naga')]
                    elif k == TOP: pass
                    elif k == COIL: H[:, 2] = 0
                    elif k == BELT: H = np.c_[H[:, 0] * 0, H[:, 1], H[:, 0] * 0]
                    elif k == SHOE: H = np.c_[H[:, 1], x['E'], 0 * H[:, 0]]
                    elif k == RIBBON: H = np.c_[H[:, 0], H[:, 1], 0 * H[:, 0]]
                    elif k == BEAD: par = [float(H[0, 2]), round(float(x['E'][0]), 4), 0, 0]; H = np.c_[H[:, 0], H[:, 1], 0 * H[:, 0]]
                    elif k == BLOOM: H[:, 2] = 0
                    elif k == CROWN: rect = at['crown-' + sex + m2['look']['crown']]; H = np.c_[H[:, 2], H[:, 1], 0 * H[:, 0]]; par = [round(q2['half'], 5), round(q2['top'] + .001, 5), 0, 0]
                    lo, hi = H.min(0), H.max(0); size = np.where(hi - lo < 1e-9, 1, hi - lo); row = [int(k), col, bcol, par, [round(v, 6) for v in rect], [round(float(v), 5) for v in lo], [round(float(v), 5) for v in size]]
                    if row in table: j = table.index(row)
                    else: j = len(table); table.append(row)
                    N = x['N'] if x.get('N') is not None else unit(x['P'] - 0); N = N if x.get('N') is not None else smoothN_(x); N = N * (0 if 'map' in x else 1); w = weigh(x, i);   # 布的法线都从贴图来
                    w = w / w.sum(1, keepdims=True)
                    for key, v in zip('PNUIWF', (x['P'], N, np.round((H - lo) / size * FINE), np.full(len(x['P']), j), w, x['T'] + n0)): G[key].append(v)
                    n0 += len(x['P'])
                G = {k: np.concatenate(v) for k, v in G.items()}; F, o = code.order(G['F'], n0); return {k: G[k][o] for k in 'PNUIW'}, F, table
            packs = []; heads = []
            G, F, table = mesh(base['levels'][lod], me, base, False); groups = [('', G, F, table)] + [(who, *mesh(q['levels'][lod], mv, q, True)) for who, (q, dv, mv) in looks.items()]
            for who, G, F, table in groups:
                ids, w = code.four(G['W']); three = [j for j, r in enumerate(table) if r[0] == TOP]; cols = [(np.round(G['P'] * UNIT), 'mid'), (np.round(unit(G['N']) * 48), 'mid'), (G['U'][:, :2], 'mid'), (G['U'][:, 2], 'mid'), (G['I'], 'same')]
                if not who: cols += [(ids, 'same'), (w, 'same')]
                head = {'who': who, 'v': len(G['P']), 'f': len(F), 'parts': table}
                if who: rib = [j for j, r in enumerate(table) if r[0] == RIBBON]
                else:                                               # 同性别别的几位：脸差多少
                    head['faces'] = [k for k in looks if k != kin]; isk = G['I'] == next(j for j, r in enumerate(table) if r[0] == SKIN); atp = body(G['P'])
                    for k in head['faces']: dv = looks[k][1]; body.p['dV'] = dv['V'] - d['V']; body.p['dN'] = dv['N'] - d['N']; cols += [(np.round(atp('dV') * isk[:, None] * UNIT), 'mid'), (np.round(atp('dN') * isk[:, None] * 24), 'mid')]
                packs.append((head, code.level(F, cols)))
            out.append(packs); print(sex, lod, [(h['who'], h['v'], h['f'], len(h['parts'])) for h, _ in packs], flush=True)
        top = {'unit': 1 / UNIT, 'fine': FINE, 'bones': BONES, 'joints': np.round(d['K'], 5).tolist(), 'bind': np.round(d['M'], 5).reshape(-1).tolist(), 'hem': round(float(d['skirt'][:, :, 1].min()), 4), 'hang': {k: np.round(v, 4).tolist() for k, v in weigh.hang.items()}, 'head': [s['head'], deva.CHIN + s['lift'], -s['back']], 'faces': {who: at[who + '-face'] for who in looks}, 'marks': {}}
        from draft import landmarks
        for who, (q, dv, mv) in looks.items(): lm = landmarks(dv['o']); xs = lm['xs']; k = np.linspace(xs[0], xs[-1], 8); top['marks'][who] = {'m': round(float(lm['m']), 5), 'bend': [round(float(v), 6) for v in lm['bend']], 'x': [round(float(xs[0]), 5), round(float(xs[-1]), 5)], 'up': np.round(np.interp(k, xs, lm['up']), 5).tolist(), 'dn': np.round(np.interp(k, xs, lm['dn']), 5).tolist(), 'ball': np.round(lm['ball'], 5).tolist()}
        for f, ls in ((f'figure-deva{sex}near.bin', out[:1]), (f'figure-deva{sex}.bin', out[1:])): code.save(os.path.join(OUT, f), {**top, 'levels': [[h for h, _ in p] for p in ls]}, b''.join(b for p in ls for _, b in p))
def smoothN_(x): from draft import smoothN; return smoothN(x['P'], x['T'])
if __name__ == '__main__': sys.stdout.reconfigure(encoding='utf8'); main(*sys.argv[1:4])
