# 静山寺 · 唐式比丘（#785）：在原来的颜色上修袈裟。七条：一圈七条，每条两长一短，相邻两条长短错开（要览「即七條也」；条幅、长短的样子照袈裟通例，宽窄是设计）；
# 原来背后只有几段不接的横条，全部抹平重画。左肩的钩纽改成浅木色（要览上「惟許牙骨香木之屬」）。裙里露出来的红裤改成和裙一样的颜色。
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
from rig import smooth
COLUMNS = np.array([18, 62, 108, 157, 207, 258, 312, 378.])             # 一圈的七条，度；0 是正前，18 是前面那条衣缘
RING = np.array([.0822, 1.347]); BAND = .017; WOOD = np.array([.66, .50, .32])   # 环心；叶（条与条之间压的窄边）半宽；木色
def classes(C, P, low):                                                 # 0 皮肤 1 袈裟 2 偏衫、裙 3 鞋袜
    k = np.where((C[:, 0] - C[:, 2]) > .105, 1, 2); k[(C[:, 0] > .43) & ((P[:, 1] > 1.36) | (abs(P[:, 0]) > .5))] = 0; k[(P[:, 1] > 1.47) & (abs(P[:, 0]) < .10)] = 0
    k[(P[:, 1] < .30) & (k == 1)] = 2; pick = np.random.default_rng(5).choice(len(P), 160000, replace=False); t = cKDTree(P[pick]); D, I = t.query(P, k=24, workers=2); n = np.stack([(k[pick][I] == c).mean(1) for c in range(3)], 1); k = n.argmax(1); k[low] = 3; return k
def sky(P, N, V, F, rast, count=56, S=420, eps=.012):                             # 每一点看得到多少天：从许多方向各看一次
    i = np.arange(count) + .5; f = np.arccos(1 - 2 * i / count); t = np.pi * (1 + 5 ** .5) * i; R = np.stack([np.cos(t) * np.sin(f), np.cos(f), np.sin(t) * np.sin(f)], 1); a = np.zeros(len(P)); w = np.zeros(len(P))
    for z in R:
        x = np.cross([.01, 1, .02], z); x /= np.linalg.norm(x); y = np.cross(z, x); M = np.stack([x, y, z]); q = V @ M.T; lo = q.min(0); s = (S - 4) / (q.max(0) - lo)[:2].max(); zb = np.full((S, S), -1e9); rast(np.stack([(q[:, 0] - lo[0]) * s + 2, (q[:, 1] - lo[1]) * s + 2, q[:, 2]], 1), F, zb, -np.ones((S, S), int), np.zeros((S, S, 3)))
        p = (P + N * eps) @ M.T; c = np.clip(N @ z, 0, 1); u = np.clip(((p[:, 0] - lo[0]) * s + 2).astype(int), 0, S - 1); v = np.clip(((p[:, 1] - lo[1]) * s + 2).astype(int), 0, S - 1); a += c * (zb[v, u] < p[:, 2] + eps); w += c
    return a / np.maximum(w, 1e-6)
def mend(src, V, F, rast):
    P, C = src['P'], src['C'].copy(); k = classes(C, P, src['low']); th = np.degrees(np.arctan2(P[:, 0], P[:, 2] + .02)) % 360; th = np.where(th < 18, th + 360, th); r = np.hypot(P[:, 0], P[:, 2] + .02); robe = (k == 1); y = P[:, 1]
    # 能重画的：腰、胸以下的整幅；上面卷起来的边、肩上的带子照原样
    zone = robe & (y < 1.215) & (y > .27); free = zone * smooth(1.215, 1.13, y); roll = robe & (C.mean(1) < .30)
    # 抹掉旧的窄边：附近不是窄边的颜色填进去，只留一点细纹
    lum = C.mean(1); plain = robe & (lum > .235) & (lum < .36) & ((C[:, 0] - C[:, 2]) > .20); rng = np.random.default_rng(3); g = np.nonzero(plain)[0]; g = rng.choice(g, min(len(g), 60000), replace=False); t = cKDTree(P[g]); z = np.nonzero(zone)[0]; D, I = t.query(P[z], k=40, workers=2); w = 1 / (D + .012) ** 2; base = (C[g][I] * w[:, :, None]).sum(1) / w.sum(1, keepdims=True); base = .5 * base + .5 * np.median(C[g], 0)
    fine = np.where(plain[z], np.clip(lum[z] / base.mean(1), .82, 1.12), 1.)[:, None]; new = base * fine
    # 下缘在哪里：每个方向最低的一点
    b = (th[z] - 18) / 3; n = 120; hem = np.array([np.percentile(y[z][b.astype(int) == i], 1) if (b.astype(int) == i).any() else .33 for i in range(n)]); hem = gaussian_filter1d(hem, 1.5, mode='wrap'); h = np.interp(b, np.arange(n) + .5, hem)
    col = np.clip(np.searchsorted(COLUMNS, th[z], side='right') - 1, 0, 6); v = (y[z] - h) / (1.20 - h); edge = np.minimum(th[z] - COLUMNS[col], COLUMNS[col + 1] - th[z]) * np.pi / 180 * r[z]
    bars = np.where((col % 2 == 0)[:, None], [[.24, .62]], [[.40, .78]]); across = abs(v[:, None] - bars).min(1) * (1.20 - h); d = np.minimum(np.minimum(edge, across), np.maximum(0, y[z] - h - .018)); on = smooth(BAND + .0015, BAND - .0015, d); stitch = np.exp(-((d - BAND - .003) / .0014) ** 2) * .30
    dark = new * np.array([.62, .66, .70]); new = new * (1 - on)[:, None] + dark * on[:, None]; new *= (1 - stitch * (1 - on))[:, None]; f = free[z][:, None]; C[z] = C[z] * (1 - f) + new * f
    tone = np.median(C[g], 0); tone = tone / tone.mean(); C[robe] = .35 * C[robe] + .65 * C[robe].mean(1, keepdims=True) * tone     # 左肩、背上有几块发绿发黄，拉回同一个木兰色
    q = P[:, :2] - RING; rad = np.hypot(*q.T); ang = np.degrees(np.arctan2(q[:, 1], q[:, 0])); m = smooth(.0150, .0168, rad) * smooth(.0315, .0290, rad) * (P[:, 2] > .02) * (src['N'][:, 2] > -.5) * ~((ang > 62) & (ang < 118)) * ~((ang < -95) & (ang > -140) & (rad > .024)); C = C * (1 - m)[:, None] + WOOD * np.clip(lum / .28, .75, 1.15)[:, None] * m[:, None]
    red = (y < .30) & (k == 2) & ((src['C'][:, 0] - src['C'][:, 2]) > .105); C[red] = np.array([.26, .235, .225]) * np.clip(lum[red] / .25, .6, 1.2)[:, None]
    cuff = (abs(P[:, 0]) > .50) & (src['C'][:, 0] > .42); C[cuff] = np.array([.275, .235, .225]) * .9
    a = sky(P, src['N'], V, F, rast); return C * (.62 + .38 * np.clip(a * 1.15, 0, 1))[:, None], k, a
