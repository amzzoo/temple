# 静山寺 · 天人整身的本机预览（#785）：CPU 画，不开浏览器。材质的写法以后照搬到着色器：肤、发、天衣（没有织纹）、金、宝石、虹色腰带
#   python art/figures/deva/view.py <man|woman> <工作目录（attire.py 写的）> <出图的开头>
import sys, os, pickle
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../bhikkhu')); import two  # noqa: 先限线数
import deva
import numpy as np
from math import sin, cos, pi
from PIL import Image, ImageFilter
import draft
from draft import smoothN, paint, hairy, landmarks, noise
from preview import rast, light_map
from adorn import *
from rig import smooth
from looks import WHO
from low import bil, person
RAINBOW = np.array([(.30, .105, .085), (.46, .37, .22), (.13, .23, .20), (.10, .14, .24)])      # 四色，压低饱和【设计】
SCALED = False                                                     # 龙宫的几位：外裙织成鳞的样子
def cat(X):
    g = {k: [] for k in 'PNCHETKSUGBI'}; n = 0; g['maps'] = {}
    for i, x in enumerate(X):
        m = len(x['P']); one = np.ones(m); g['P'].append(x['P']); g['T'].append(x['T'] + n); n += m; g['N'].append(x['N'] if x.get('N') is not None and (x['kind'] in (BEAD, BLOOM) or 'G' in x or 'U' in x or x.get('low')) else smoothN(x['P'], x['T'])); g['C'].append(np.broadcast_to(x['col'], (m, 3))); g['H'].append(x['H']); g['E'].append(x['E']); g['K'].append(one * x['kind']); g['S'].append(one * (x['name'] in ('shawl', 'swathe')) - one * (x['name'] == 'over' and SCALED)); g['U'].append(x.get('U', np.zeros((m, 2)))); g['G'].append(x.get('G', np.zeros((m, 3)))); g['B'].append(x.get('B', np.zeros((m, 3)))); g['I'].append(one * i)
        if x.get('map') is not None: g['maps'][i] = x['map']
    return {k: np.concatenate(v) if k != 'maps' else v for k, v in g.items()}
def frame3(n, t): t = t - n * (t * n).sum(1, keepdims=True); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9; return t, np.cross(n, t)
def bead(h, e, c, b, n, t):                                         # 珠串的贴图写法：第几颗、离珠心多远 → 透不透、法线、颜色、是什么
    s, v, every = h.T; k = np.round(s); m = every // 2; near = np.round((s - m) / every) * every + m; big = (every < 900) & (abs((s - near) * e) < 1.45) & (np.hypot((s - near) * e, v) < 1.45); k = np.where(big, near, k); q = np.mod(k, every); gold = (every < 900) & (abs(q - m) == 1); rr = np.where(big, 1.45, 1.); dx = (s - k) * e / rr; dy = v / rr; d = np.hypot(dx, dy); T, S = frame3(n, t); z = np.sqrt(np.clip(1 - d * d, 0, 1)); N = T * dx[:, None] + S * dy[:, None] + n * z[:, None]; return d < 1, N, np.where(big[:, None], b, np.where(gold[:, None], np.array(G), c)), np.where(gold, GOLD, GEM)
def bloom(h, c, b, n, t):                                           # 一朵宝花：外八瓣、内六瓣、花心
    x, y = h[:, 0], h[:, 1]; r = np.hypot(x, y); a = np.arctan2(y, x); T, S = frame3(n, t); out = []
    def ring(k, ph, c0, l, w): j = np.round((a - ph) / (2 * pi / k)) * 2 * pi / k + ph; u = (x * np.cos(j) + y * np.sin(j) - c0) / l; v = (-x * np.sin(j) + y * np.cos(j)) / w; return u, v, j, u * u + v * v < 1
    N = n.copy(); on = np.zeros(len(h), bool); col = c.copy()
    for k, ph, c0, l, w in ((8, 0., .60, .50, .34), (6, .3, .33, .36, .245)): u, v, j, ok = ring(k, ph, c0, l, w); q = .62 * u[:, None] * (T * np.cos(j)[:, None] + S * np.sin(j)[:, None]) + .75 * v[:, None] * (-T * np.sin(j)[:, None] + S * np.cos(j)[:, None]) + n * np.sqrt(np.clip(1 - u * u - v * v, .05, 1))[:, None]; N[ok] = q[ok]; on |= ok
    ok = r < .27; q = T * (x / .27)[:, None] + S * (y / .27)[:, None] + n * np.sqrt(np.clip(1 - (r / .27) ** 2, 0, 1))[:, None]; N[ok] = q[ok]; col[ok] = b[ok]; return on | ok, N, col, np.full(len(h), GEM)
def crown_at(g, h, n, t):                                           # 冠：读烘好的贴图
    tex = g['tex'].astype(float); W, Hh = tex.shape[:2]; q = bil(tex, np.c_[np.clip(abs(h[:, 2]) / g['half'] * W - .5, 0, W - 1.001), np.clip((h[:, 1] + .001) / (g['top'] + .001) * Hh - .5, 0, Hh - 1.001)], False) / 255; T, S = frame3(n, t); nx, ny = (q[:, 0] * 2 - 1) * np.sign(h[:, 2]), q[:, 1] * 2 - 1; S = S * np.sign(S[:, 1:2] + 1e-9); return (q[:, 3] > .5), T * nx[:, None] + S * ny[:, None] + n * np.sqrt(np.clip(1 - nx * nx - ny * ny, .05, 1))[:, None], np.array(G) * (.62 + .38 * q[:, 2:3]), np.full(len(h), CROWN)
def scales(u, v, k):                                                # 一片压一片的鳞：回传离鳞边多近（1 是边）、第几片的深浅
    r = np.floor(v / (k * .5)); best = np.zeros(len(u)); tone = np.zeros(len(u))
    for d in (1, 0): j = r + d - 1; x = (u / k + .5 * (j % 2)) % 1 - .5; y = v / k - j * .5; q = np.hypot(x * 1.9, np.maximum(y, 0) * 1.05); on = q < 1; best = np.where(on, q, best); tone = np.where(on, (np.sin(j * 12.9 + np.floor(u / k + .5 * (j % 2)) * 78.2) * .5 + .5), tone)
    return best, tone
def cloth_look(c, u, v, vh, both, px, full, scaled=False):                              # 天衣：没有经纬、没有接缝；边上一道宝相花，底上疏疏的小花【设计】
    gold = np.array(G) * .92; e = np.minimum(vh, np.where(both, np.minimum(v, np.minimum(u, full - u)), 9)); w = np.where(both, .022, .034); s = px * .7; ln = lambda a, b: smooth(a - s, a + s, e) * smooth(b + s, b - s, e)
    band = ln(0, w); out = c * (1 - .50 * band)[:, None]; pe = .040; cu = (u / pe % 1 - .5) * pe; cv = e - w / 2; r = np.hypot(cu, cv); a = np.arctan2(cv, cu); fl = smooth(.0012, -.0004, r - w * .30 * (.72 + .28 * np.cos(a * 6))) * smooth(.0010, .0026, abs(r - w * .13)) * band; vine = smooth(.0011, .0002, abs(cv - .0045 * np.sin(u / pe * 2 * pi + pi / 2))) * (r > w * .34) * band
    m = np.maximum.reduce([fl, vine * .8, ln(.0010, .0046), ln(w - .0004, w + .0028)]); k = .105; row = np.floor(v / k); a0 = ((u / k + .5 * (row % 2)) % 1 - .5) * k; b0 = (v / k % 1 - .5) * k; r = np.hypot(a0, b0); t = np.arctan2(b0, a0); star = smooth(.0010, -.0006, r - .0085 * (.55 + .45 * np.cos(4 * t))) * (1 - band) * (e > w + .01) * .55 * (1 - both * 1.); q, tone = scales(u, v, .046); on = scaled * (1 - band); out = out * (1 + on * (.45 * smooth(.2, 1., q) - .25 + .16 * tone))[:, None]; star = np.where(scaled, .8 * smooth(.88, .95, q) * (1 - band) * (e > w + .004), star); return out, np.maximum(m, star), gold
def shade(g, X, n, c, h, e, K, S, E, L, sh, px, lm, B_):
    gloss = np.zeros(len(X)); metal = np.zeros(len(X)); gem = K == GEM; soft = np.zeros(len(X)); n = n.copy(); c = c.copy(); gold = np.array(G)
    i = K == SKIN; c[i] = paint(h[i], n[i], e[i], c[i], lm, g['who'], px); eye = i & (e > .5); n[eye] = n[eye] * .25 + g.get('look', np.array([0, .10, 1.])) * .75; q = h[i]; warm = np.exp(-((abs(q[:, 0]) - .043) / .018) ** 2 - ((q[:, 1] - .068) / .018) ** 2) * (q[:, 2] > .04); c[i] *= 1 + warm[:, None] * np.array([.10, -.06, -.06]); n[i], c[i], a = hairy(h[i], n[i], c[i], 'man', px, False); gloss[i] = a * .16; soft[i] = 1 - a
    i = K == HAIR; n[i], c[i], a = hairy(h[i], n[i], c[i], 'man', px, True); gloss[i] = .16
    i = K == COIL; f = np.sin(h[i][:, 0] * 11 + h[i][:, 1] * 260) * .5 + .5 * np.sin(h[i][:, 0] * 23 + h[i][:, 1] * 180); c[i] = c[i] * (1 + .38 * f)[:, None]; gloss[i] = .16
    i = K == CLOTH; col, m, gd = cloth_look(c[i], *h[i].T, S[i] > .5, px, e[i], S[i] < -.5); c[i] = col * (1 - m[:, None]) + gd * m[:, None]; metal[i] = m
    i = K == TOP; d, left, _ = lapel(h[i]); s = px * .7; ln = lambda a, b: smooth(a - s, a + s, d) * smooth(b + s, b - s, d); w1, r1, w2 = ln(-1, .0100), ln(.0100, .029), ln(.029, .045); q = c[i]; q = q * (1 - w1 - r1 - w2)[:, None] + w1[:, None] * np.array([.80, .75, .64]) + r1[:, None] * np.array([.55, .13, .06]) * .9 + w2[:, None] * q * .45; m = np.maximum.reduce([ln(.0090, .0112), ln(.0278, .0302), ln(.0438, .0466)]); al = np.where(left, 1, -1) * h[i][:, 0] * .78 + h[i][:, 1] * -.62; dot = smooth(.0032 + s, .0032 - s, np.hypot((al / .017 % 1 - .5) * .017, d - .0370)); m = np.maximum(m, dot); c[i] = q * (1 - m[:, None]) + gold * m[:, None]; metal[i] = m
    i = K == BELT; tail = h[i][:, 2] > .5; v = np.where(tail, .06 + .88 * h[i][:, 0], h[i][:, 1]) * 4 - .5; j = np.clip(np.floor(v).astype(int), 0, 2); t = smooth(0, 1, np.clip(v - j, 0, 1)); q = RAINBOW[j] * (1 - t)[:, None] + RAINBOW[j + 1] * t[:, None]; m = np.maximum(smooth(.055, .035, h[i][:, 1]), smooth(.945, .965, h[i][:, 1])); c[i] = (q * .88 + np.array([.045, .035, .022])) * (1 - m[:, None]) + gold * m[:, None]; metal[i] = m; gloss[i] = .05
    i = K == SCALE; H_ = h[i]; q, tone = scales(H_[:, 0] + 9, H_[:, 1], .017); belly = smooth(-.1, .2, H_[:, 2]); plate = smooth(.0022, .0008, abs((H_[:, 1] / .011 % 1 - .5) * .011)); c[i] = c[i] * ((.62 + .75 * smooth(.95, .3, q) + .25 * tone) * (1 - belly))[:, None] + B_[i] * (belly * (1 - .45 * plate))[:, None]; gloss[i] = .30
    i = K == SHOE; m = smooth(.0075, .0055, e[i]) + smooth(.0125, .0145, h[i][:, 1]) * smooth(.0185, .0165, h[i][:, 1]); m = np.clip(m, 0, 1); q = np.where((h[i][:, 1] < .013)[:, None], np.array([.75, .70, .60]), RAINBOW[2 if g['who'] == 'woman' else 0] * .8 + .03); c[i] = q * (1 - m[:, None]) + gold * m[:, None]; metal[i] = m
    i = K == CROWN; fade = np.clip(1.7 - px / .00028, 0, 1); q = np.sin(h[i][:, 0] * 2 * pi / .0011); c[i] *= (1 - .07 * fade * (q < -.2))[:, None]; metal[i] = 1; n[i] += (np.cos(h[i][:, 0] * 2 * pi / .0011) * .10 * fade)[:, None] * np.array([.5, .8, 0])
    i = K == RIBBON; m = smooth(.74, .84, abs(h[i][:, 1])) * smooth(1., .97, abs(h[i][:, 1])); m = np.maximum(m, smooth(.955, .965, h[i][:, 0]) * smooth(.99, .98, h[i][:, 0])); c[i] = c[i] * (1 - m[:, None]) + gold * m[:, None]; metal[i] = m; gloss[i] = .05
    metal[K == GOLD] = 1; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    v = sh(X + n * .004)[:, None]; nl = n @ L; hv = L + E; hv /= np.linalg.norm(hv); nh = np.clip(n @ hv, 0, 1); ne = np.clip(n @ E, 0, 1); sun = np.array([1., .94, .83]) * 1.75; sky = np.array([.33, .36, .42]); gr = np.array([.25, .20, .14])
    wrap = np.where(soft[:, None] > 0, np.array([.34, .25, .20]), .12); d = np.clip((nl[:, None] + wrap) / (1 + wrap), 0, 1) * (.12 + .88 * v); hemi = gr + (sky - gr) * (.5 + .5 * n[:, 1:2]); out = c * (d * sun + hemi)
    R = 2 * (n @ E)[:, None] * n - E; env = .22 + .95 * smooth(-.15, .55, R[:, 1]) + .9 * np.clip(R @ L, 0, 1) ** 18 - .35 * smooth(.10, -.05, abs(R[:, 1] - .05)); met = c * np.clip(env, .10, 9)[:, None] * 1.15 * (.45 + .55 * v) + c * hemi * .25; out = out * (1 - metal[:, None]) + met * metal[:, None]
    fr = (1 - ne) ** 4; j = np.where(gem)[0]; out[j] = c[j] * (.55 + .65 * d[j] + .55 * np.clip(-(n[j] @ L), 0, 1)[:, None]) + (np.clip(R[j] @ L, 0, 1) ** 50 * .75 + .16 * fr[j])[:, None] * v[j]
    out += (gloss * nh ** 26 + soft * (nh ** 14 * .055 + fr * .05))[:, None] * v * sun; out[eye] += (nh[eye] ** 120 * .5)[:, None]
    out += ((1 - ne) ** 2.6 * np.where(K == CLOTH, .15, .09))[:, None] * (c * .7 + .3) * np.array([1., .93, .78]); return out   # 身光：每一处边上淡淡亮一点【经：身有光明】
def spin(a, j, n): return np.einsum('vij,vj->vi', a['Q'][j].reshape(-1, 3, 3), n) if 'Q' in a else n      # 站姿里的法线 → 摆好姿势以后
def draw(g, yaw, pitch, cx, cy, half, W, H, lm, k=2):
    W *= k; H *= k; R = np.array([[cos(yaw), 0, -sin(yaw)], [-sin(yaw) * sin(pitch), cos(pitch), -cos(yaw) * sin(pitch)], [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)]]); s = H / 2 / half; P, F = g['P'], g['T']; q = (P - [cx, cy, 0]) @ R.T; p = np.stack([W / 2 + q[:, 0] * s, H / 2 - q[:, 1] * s, q[:, 2]], 1)
    KF = g['K'][F[:, 0]]; clear = np.isin(KF, (BEAD, BLOOM)) | (KF == CROWN) & ('tex' in g); L = R.T @ np.array([-.42, .56, .72]); L /= np.linalg.norm(L); sh = light_map(P, F[~clear], L, 1600)
    def layer(F): zb = np.full((H, W), -1e9); ob = -np.ones((H, W), int); bar = np.zeros((H, W, 3)); rast(p, F, zb, ob, bar); return zb, ob, bar
    def fetch(F, ob, bar, m):
        f = F[ob[m]]; w = bar[m][:, :, None]; a = {k: (g[k][f] * w).sum(1) for k in 'PNCHUGB' + ('Q' if 'Q' in g else '')}; a['E'] = (g['E'][f] * bar[m]).sum(1); a['K'] = g['K'][f[:, 0]]; a['S'] = g['S'][f[:, 0]]; I = g['I'][f[:, 0]]; a['N'] = a['N'] / (np.linalg.norm(a['N'], axis=1, keepdims=True) + 1e-9)
        for i, (mp, closed) in g['maps'].items():                   # 布的褶从 8 位的法线贴图来
            j = I == i
            if j.any(): q = bil(mp.astype(float), a['U'][j], closed) / 127.5 - 1; a['N'][j] = spin(a, j, q)
        if 'face' in g:                                             # 脸的细处从正面投影的小图来，侧过去的地方退回顶点的法线
            j = (a['K'] == SKIN) & (a['H'][:, 2] > .02) & (abs(a['H'][:, 0]) < .068) & (a['H'][:, 1] > -.008) & (a['H'][:, 1] < .168)
            if j.any(): h = a['H'][j]; q = bil(g['face'].astype(float), np.c_[(h[:, 0] + .07) / .14 * 384 - .5, (h[:, 1] + .01) / .18 * 480 - .5], False) / 255; n = spin(a, j, q[:, :3] * 2 - 1); nz = (q[:, 2] * 2 - 1); l = np.linalg.norm(n, axis=1); k = smooth(.30, .55, nz) * (1 if g.get('lod', 0) else smooth(.25, .45, (a['N'][j] * spin(a, j, np.tile([0, 0, 1.], (j.sum(), 1)))).sum(1))) * smooth(.7, .9, l) * smooth(.068, .060, abs(h[:, 0])) * smooth(-.008, .002, h[:, 1]); a['N'][j] = a['N'][j] * (1 - k[:, None]) + n / (l[:, None] + 1e-9) * k[:, None]; a['E'][j] = a['E'][j] * (1 - k) + q[:, 3] * k
        a['N'] = np.where((a['N'] @ R[2] < 0)[:, None], -a['N'], a['N']); return a
    F0 = F[~clear]; zb, ob, bar = layer(F0); m = ob >= 0; A = fetch(F0, ob, bar, m); keys = [k for k in A if k not in 'UGQ']; buf = {k: np.zeros((H, W) + A[k].shape[1:]) for k in keys}; [buf[k].__setitem__(m, A[k]) for k in keys]
    F1 = F[clear]; I1, back = g['I'][F1[:, 0]], ((P[F1].mean(1) - np.array([0, 0, -.02])) @ R[2] < 0) if len(F1) else 0; far = P[F1].mean(1)[:, 1] > 1.60 if len(F1) else 0
    for i in np.unique(I1):
        for s_ in (True, False):
            f = F1[(I1 == i) & ((back & far) == s_)]
            if not len(f): continue
            z1, o1, b1 = layer(f); q = (o1 >= 0) & (z1 > zb)
            if not q.any(): continue
            a = fetch(f, o1, b1, q); kd = a['K'][0]; on, N, c, K = bead(a['H'], a['E'], a['C'], a['B'], a['N'], a['G']) if kd == BEAD else bloom(a['H'], a['C'], a['B'], a['N'], a['G']) if kd == BLOOM else crown_at(g, a['H'], a['N'], a['G']); a.update(N=N, C=c, K=K); a['H'] = a['H'] * 0 + (np.c_[a['H'][:, 2], a['H'][:, 1], a['H'][:, 2]] if kd == CROWN else 0); y, x = np.nonzero(q); y, x = y[on], x[on]; zb[y, x] = z1[y, x]; m[y, x] = True
            for j in keys: buf[j][y, x] = a[j][on]
    X, n, c, h, e, K, Sh, B_ = (buf[k][m] for k in ('P', 'N', 'C', 'H', 'E', 'K', 'S', 'B')); n = n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
    ys = np.linspace(0, 1, H)[:, None, None]; img = np.ones((H, W, 1)) * (np.array([.27, .35, .42]) * (1 - ys) + np.array([.50, .47, .40]) * ys); mask = Image.fromarray((m * 255).astype(np.uint8)); glow = sum(np.asarray(mask.filter(ImageFilter.GaussianBlur(.95 * s * b)), float) / 255 * a for b, a in ((.012, .10), (.045, .16))); img += glow[:, :, None] * np.array([.62, .54, .38])
    img[m] = shade(g, X, n, c, h, e, K, Sh, R[2], L, sh, 1 / s, lm, B_); x = img * .60; img = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2); return Image.fromarray((img * 255).astype(np.uint8)).resize((W // k, H // k), Image.LANCZOS)
def main(who, work, out):                                         # who 后面加 -0、-1、-2 看近、中、远那一档
    global SCALED; who, _, lod = who.partition('-'); SCALED = who.startswith('naga')
    if lod: q = pickle.load(open(os.path.join(work, who + '-low.pkl'), 'rb')); X = [dict(x, low=True) for x in q['levels'][int(lod)]]; g = cat(X); g.update(tex=q['tex'], face=q['face'], lod=int(lod), half=q['half'], top=q['top']); o = q['o']
    else: d, me = person(who, work, os.path.join(work, '../mh')); o = d['o']; g = cat(adorn(d, me['sex'], me['palette'], me['look']).x)
    g['who'] = WHO[who]['sex']; lm = landmarks(o); lm['beard'] = WHO[who]['look']['beard']; print(who, '面', len(g['T']), flush=True)
    jobs = {'front': (0, .0, 0, .93, 1.00, 640, 1150), 'three': (.62, .0, 0, .93, 1.00, 640, 1150), 'face': (0, .0, 0, 1.655, .205, 760, 800), 'face3': (.62, .0, 0, 1.655, .205, 760, 800), 'eyes': (0, .0, 0, 1.655, .075, 900, 700), 'shoulder': (.5, .15, .15, 1.38, .22, 800, 800), 'back': (2.6, .0, 0, .93, 1.00, 640, 1150), 'top': (.45, .0, 0, 1.83, .17, 800, 800), 'arm': (.35, .1, .18, 1.28, .26, 800, 800)}
    for n in sys.argv[4:] or jobs: draw(g, *jobs[n], lm).save(f'{out}{who}{"-" + lod if lod else ""}-{n}.png'); print(n, flush=True)
if __name__ == '__main__': sys.stdout.reconfigure(encoding='utf8'); main(*sys.argv[1:4])
