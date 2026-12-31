# 静山寺 · 把 frames.mjs 算好的连拍画出来（#785）：读的是网站用的档和贴图，动作也是网站的，只有光和材质是预览的。不开浏览器
#   python art/figures/deva/frames.py <进.json> <出.jpg> [每格从哪边看，弧度] [只看上半身写 up]
import sys, os, json
from view import *
from draft import smoothN
from looks import WHO
def go(src, out, yaw=.5, up=False, size=(300, 560), view=None):
    d = json.load(open(src)); H0 = d['head']; me = WHO[d['who']]; pal = {**me['palette'], 'jewel': me['look']['jewel']}; colour = lambda c: np.array(pal[c] if isinstance(c, str) else c if isinstance(c, list) else (0, 0, 0), float); T = np.array(d['index']).reshape(-1, 3); H = np.array(d['rest']).reshape(-1, 3); I = np.array(d['mark']); parts = d['parts']; K = np.array([p[0] for p in parts])[I].astype(float); n = len(I)
    img = np.asarray(Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/models/figure-deva' + (d['sex'] if d['sex'] in ('lord', 'naga') else '') + '.webp')).convert('RGB')).astype(np.uint8).transpose(1, 0, 2); W, Hh = img.shape[:2]
    def cut(rect): x, y, w, h = rect; x0, y0 = round(x * W - .5), round(y * Hh - .5); return img[x0:x0 + round(w * W) + 1, y0:y0 + round(h * Hh) + 1]
    g = {'who': me['sex'], 'maps': {}, 'K': K, 'I': I.astype(float), 'C': np.array([colour(p[1]) for p in parts])[I], 'B': np.array([colour(p[2]) for p in parts])[I], 'E': np.zeros(n), 'S': np.zeros(n), 'U': np.zeros((n, 2)), 'T': T, 'lod': d['lod']}; h = H.copy()
    for j, p in enumerate(parts):
        m = I == j; k, par, rect = p[0], p[3], p[4]
        if k == CLOTH or k == BELT and par[3]:
            q = cut(rect); g['maps'][j] = (q, False); g['U'][m] = H[m, :2] * (np.array(q.shape[:2]) - 1)
            if k == CLOTH: u, v = H[m, 0] * par[0], H[m, 1] * par[1]; h[m] = np.c_[u, v, par[1] - v]; g['E'][m] = par[0]; g['S'][m] = -1 if par[3] else par[2]
            else: h[m] = np.c_[H[m, 1], H[m, 0], 1 + 0 * H[m, 0]]
        if k == SHOE: g['E'][m] = H[m, 1]; h[m] = np.c_[0 * H[m, 0], H[m, 0], 0 * H[m, 0]]
        if k == BEAD: g['E'][m] = par[1]; h[m, 2] = par[0]
        if k == CROWN: c = cut(rect); a = c[:, :, 2]; g['tex'] = np.stack([c[:, :, 0], c[:, :, 1], np.clip((a.astype(float) - 128) * 3.5, 0, 255).astype(np.uint8), a], -1); g['half'], g['top'] = par[0], par[1] - .001; h[m] = np.c_[0 * H[m, 0], H[m, 1], H[m, 0]]
    f = np.asarray(Image.fromarray(cut(H0['faces'][d['who']]).transpose(1, 0, 2)).resize((384, 480), Image.BILINEAR)).transpose(1, 0, 2).astype(float); nx, ny = f[:, :, 0] / 127.5 - 1, f[:, :, 1] / 127.5 - 1; g['face'] = np.round(np.stack([f[:, :, 0], f[:, :, 1], (np.sqrt(np.clip(1 - nx * nx - ny * ny, 0, 1)) * .5 + .5) * 255, f[:, :, 2]], -1)).astype(np.uint8); g['H'] = h
    mk = H0['marks'][d['who']]; xs = np.linspace(*mk['x'], 8); lm = dict(m=mk['m'], bend=np.array(mk['bend']), xs=xs, up=np.array(mk['up']), dn=np.array(mk['dn']), ball=np.array(mk['ball']), lip=mk['bend'][2], beard=me['look']['beard']); B4, W4 = np.array(d['bone']).reshape(-1, 4), np.array(d['weight']).reshape(-1, 4) / 63; tiles = []
    for fr in d['frames']:
        P = np.array(fr['P']).reshape(-1, 3); p0 = fr['pose']; P = P - [p0['x'], p0['y'], p0['z']]; N = np.array(fr['N'], float).reshape(-1, 3); M = np.array(fr['bones']).reshape(33, 3, 4); Q = np.einsum('vk,vkij->vij', W4, M[B4][:, :, :, :3]); z = np.linalg.norm(N, axis=1) < 1; N[z] = smoothN(P, T)[z]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        G_ = np.zeros((n, 3)); a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]; s = H[:, 0][T]; e = np.linalg.norm(np.cross(b - a, c - a), axis=1); t2 = H[:, 1][T]; det = (s[:, 1] - s[:, 0]) * (t2[:, 2] - t2[:, 0]) - (s[:, 2] - s[:, 0]) * (t2[:, 1] - t2[:, 0]); tg = ((b - a) * (t2[:, 2] - t2[:, 0])[:, None] - (c - a) * (t2[:, 1] - t2[:, 0])[:, None]) * np.sign(det)[:, None]; tg /= np.linalg.norm(tg, axis=1, keepdims=True) + 1e-12; [np.add.at(G_, T[:, k], tg) for k in range(3)]
        q = {**g, 'P': P, 'N': N, 'G': G_, 'Q': Q.reshape(-1, 9), 'look': M[H0['bones'].index('head')][:, :3] @ np.array([0, .1, 1.])}
        if d['thing'] and fr['hold']:                               # 手里的东西
            t = d['thing']; X = np.array(t['P']).reshape(-1, 3); XN = np.array(t['N']).reshape(-1, 3); C = np.array(t['C']).reshape(-1, 4); A = np.array(fr['hold']).reshape(3, 4); y = np.array([[cos(p0['yaw']), 0, sin(p0['yaw'])], [0, 1, 0], [-sin(p0['yaw']), 0, cos(p0['yaw'])]]); X = (X @ A[:, :3].T + A[:, 3]) @ y.T; XN = XN @ A[:, :3].T @ y.T; k = len(X); add = dict(P=X, N=XN, C=C[:, :3], K=np.where(C[:, 3] > .5, GOLD, 0.), H=np.zeros((k, 3)), E=np.zeros(k), S=np.zeros(k), U=np.zeros((k, 2)), G=np.zeros((k, 3)), B=np.zeros((k, 3)), I=np.full(k, 999.), Q=np.tile(np.eye(3).ravel(), (k, 1))); q = {**q, **{key: np.concatenate([q[key], add[key]]) for key in add}, 'T': np.concatenate([T, np.array(t['T']).reshape(-1, 3) + n])}
        tiles.append(draw(q, yaw, .0, *(view or ((0, 1.38, .44) if up else (0, .93, 1.02))), *size, lm))
    S = Image.new('RGB', (size[0] * len(tiles), size[1])); [S.paste(t, (i * size[0], 0)) for i, t in enumerate(tiles)]; S.save(out, quality=92); print(out, flush=True)
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8'); near = next(([float(v) for v in a[3:].split(',')] for a in sys.argv if a.startswith('at=')), None); up = 'up' in sys.argv      # at=横,高,半高：近看一处
    go(sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else .5, up, (420, 420) if up or near else (300, 560), near)
