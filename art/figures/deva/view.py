# 静山寺 · 天人整身的本机预览（#785）：CPU 画，不开浏览器。材质的写法以后照搬到着色器：肤、发、天衣（没有织纹）、金、宝石、虹色腰带
#   python art/figures/deva/view.py <man|woman> <工作目录（attire.py 写的）> <出图的开头>
import sys, os, pickle
import deva
import numpy as np
from math import sin, cos, pi
from PIL import Image, ImageFilter
import draft
from draft import smoothN, paint, hairy, landmarks, noise
from preview import rast, light_map
from adorn import *
from rig import smooth
PALETTE = {  # 肤色：经「身隨意色，好青則青，好黃則黃，赤、白眾色」，挑哪几种是设计
    'man': dict(skin=(.66, .455, .300), top=(.055, .175, .30), over=(.47, .125, .060), skirt=(.70, .62, .47), shawl=(.10, .36, .31), gem=LAPIS),
    'woman': dict(skin=(.74, .535, .405), top=(.50, .165, .175), over=(.13, .33, .27), skirt=(.74, .67, .55), shawl=(.17, .27, .46), gem=JADE)}
RAINBOW = np.array([(.40, .07, .06), (.50, .19, .06), (.55, .38, .12), (.17, .30, .15), (.09, .25, .32), (.10, .13, .32), (.25, .11, .27)])
def cat(A):
    g = {k: [] for k in 'PNCHET'}; g['K'] = []; g['S'] = []; n = 0
    for x in A.x: g['P'].append(x['P']); g['T'].append(x['T'] + n); n += len(x['P']); g['N'].append(smoothN(x['P'], x['T'])); g['C'].append(x['col']); g['H'].append(x['H']); g['E'].append(x['E']); g['K'].append(np.full(len(x['P']), x['kind'])); g['S'].append(np.full(len(x['P']), x['name'] == 'shawl'))
    return {k: np.concatenate(v) for k, v in g.items()}
def cloth_look(c, u, v, vh, both, px, full):                              # 天衣：没有经纬、没有接缝；边上一道宝相花，底上疏疏的小花【设计】
    gold = np.array(G) * .92; e = np.minimum(vh, np.where(both, np.minimum(v, np.minimum(u, full - u)), 9)); w = np.where(both, .022, .034); s = px * .7; ln = lambda a, b: smooth(a - s, a + s, e) * smooth(b + s, b - s, e)
    band = ln(0, w); out = c * (1 - .50 * band)[:, None]; pe = .040; cu = (u / pe % 1 - .5) * pe; cv = e - w / 2; r = np.hypot(cu, cv); a = np.arctan2(cv, cu); fl = smooth(.0012, -.0004, r - w * .30 * (.72 + .28 * np.cos(a * 6))) * smooth(.0010, .0026, abs(r - w * .13)) * band; vine = smooth(.0011, .0002, abs(cv - .0045 * np.sin(u / pe * 2 * pi + pi / 2))) * (r > w * .34) * band
    m = np.maximum.reduce([fl, vine * .8, ln(.0010, .0046), ln(w - .0004, w + .0028)]); k = .105; row = np.floor(v / k); a0 = ((u / k + .5 * (row % 2)) % 1 - .5) * k; b0 = (v / k % 1 - .5) * k; r = np.hypot(a0, b0); t = np.arctan2(b0, a0); star = smooth(.0010, -.0006, r - .0085 * (.55 + .45 * np.cos(4 * t))) * (1 - band) * (e > w + .01) * .55 * (1 - both * 1.); return out, np.maximum(m, star), gold
def shade(g, X, n, c, h, e, K, S, E, L, sh, px, lm):
    gloss = np.zeros(len(X)); metal = np.zeros(len(X)); gem = K == GEM; soft = np.zeros(len(X)); n = n.copy(); c = c.copy(); gold = np.array(G)
    i = K == SKIN; c[i] = paint(h[i], n[i], e[i], c[i], lm, g['who'], px); eye = i & (e > .5); q = h[i]; warm = np.exp(-((abs(q[:, 0]) - .043) / .018) ** 2 - ((q[:, 1] - .068) / .018) ** 2) * (q[:, 2] > .04); c[i] *= 1 + warm[:, None] * np.array([.10, -.06, -.06]); n[i], c[i], a = hairy(h[i], n[i], c[i], 'man', px, False); gloss[i] = a * .16; soft[i] = 1 - a
    i = K == HAIR; n[i], c[i], a = hairy(h[i], n[i], c[i], 'man', px, True); gloss[i] = .16
    i = K == COIL; f = np.sin(h[i][:, 0] * 11 + h[i][:, 1] * 260) * .5 + .5 * np.sin(h[i][:, 0] * 23 + h[i][:, 1] * 180); c[i] = c[i] * (1 + .38 * f)[:, None]; gloss[i] = .16
    i = K == CLOTH; col, m, gd = cloth_look(c[i], *h[i].T, S[i] > .5, px, e[i]); c[i] = col * (1 - m[:, None]) + gd * m[:, None]; metal[i] = m
    i = K == TOP; d, left, _ = lapel(h[i]); s = px * .7; ln = lambda a, b: smooth(a - s, a + s, d) * smooth(b + s, b - s, d); w1, r1, w2 = ln(-1, .0100), ln(.0100, .029), ln(.029, .045); q = c[i]; q = q * (1 - w1 - r1 - w2)[:, None] + w1[:, None] * np.array([.80, .75, .64]) + r1[:, None] * np.array([.55, .13, .06]) * .9 + w2[:, None] * q * .45; m = np.maximum.reduce([ln(.0090, .0112), ln(.0278, .0302), ln(.0438, .0466)]); al = np.where(left, 1, -1) * h[i][:, 0] * .78 + h[i][:, 1] * -.62; dot = smooth(.0032 + s, .0032 - s, np.hypot((al / .017 % 1 - .5) * .017, d - .0370)); m = np.maximum(m, dot); c[i] = q * (1 - m[:, None]) + gold * m[:, None]; metal[i] = m
    i = K == BELT; tail = h[i][:, 2] > .5; v = np.where(tail, .06 + .88 * h[i][:, 0], h[i][:, 1]) * 7 - .5; j = np.clip(np.floor(v).astype(int), 0, 5); t = smooth(0, 1, np.clip(v - j, 0, 1)); q = RAINBOW[j] * (1 - t)[:, None] + RAINBOW[j + 1] * t[:, None]; m = np.maximum(smooth(.055, .035, h[i][:, 1]), smooth(.945, .965, h[i][:, 1])); c[i] = (q * .80 + np.array([.09, .07, .045])) * (1 - m[:, None]) + gold * m[:, None]; metal[i] = m; gloss[i] = .05
    i = K == SHOE; m = smooth(.0075, .0055, e[i]) + smooth(.0125, .0145, h[i][:, 1]) * smooth(.0185, .0165, h[i][:, 1]); m = np.clip(m, 0, 1); q = np.where((h[i][:, 1] < .013)[:, None], np.array([.75, .70, .60]), RAINBOW[4 if g['who'] == 'woman' else 0] * .8 + .03); c[i] = q * (1 - m[:, None]) + gold * m[:, None]; metal[i] = m
    metal[K == GOLD] = 1; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    v = sh(X + n * .004)[:, None]; nl = n @ L; hv = L + E; hv /= np.linalg.norm(hv); nh = np.clip(n @ hv, 0, 1); ne = np.clip(n @ E, 0, 1); sun = np.array([1., .94, .83]) * 1.75; sky = np.array([.33, .36, .42]); gr = np.array([.25, .20, .14])
    wrap = np.where(soft[:, None] > 0, np.array([.34, .25, .20]), .12); d = np.clip((nl[:, None] + wrap) / (1 + wrap), 0, 1) * (.12 + .88 * v); hemi = gr + (sky - gr) * (.5 + .5 * n[:, 1:2]); out = c * (d * sun + hemi)
    R = 2 * (n @ E)[:, None] * n - E; env = .22 + .95 * smooth(-.15, .55, R[:, 1]) + .9 * np.clip(R @ L, 0, 1) ** 18 - .35 * smooth(.10, -.05, abs(R[:, 1] - .05)); met = c * np.clip(env, .10, 9)[:, None] * 1.15 * (.45 + .55 * v) + c * hemi * .25; out = out * (1 - metal[:, None]) + met * metal[:, None]
    fr = (1 - ne) ** 4; j = np.where(gem)[0]; out[j] = c[j] * (.55 + .65 * d[j] + .55 * np.clip(-(n[j] @ L), 0, 1)[:, None]) + (np.clip(R[j] @ L, 0, 1) ** 50 * .75 + .16 * fr[j])[:, None] * v[j]
    out += (gloss * nh ** 26 + soft * (nh ** 14 * .055 + fr * .05))[:, None] * v * sun; out[eye] += (nh[eye] ** 120 * .5)[:, None]
    out += ((1 - ne) ** 2.6 * np.where(K == CLOTH, .15, .09))[:, None] * (c * .7 + .3) * np.array([1., .93, .78]); return out   # 身光：每一处边上淡淡亮一点【经：身有光明】
def draw(g, yaw, pitch, cx, cy, half, W, H, lm, k=2):
    W *= k; H *= k; R = np.array([[cos(yaw), 0, -sin(yaw)], [-sin(yaw) * sin(pitch), cos(pitch), -cos(yaw) * sin(pitch)], [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)]]); s = H / 2 / half; P, F = g['P'], g['T']; q = (P - [cx, cy, 0]) @ R.T; p = np.stack([W / 2 + q[:, 0] * s, H / 2 - q[:, 1] * s, q[:, 2]], 1)
    zb = np.full((H, W), -1e9); ob = -np.ones((H, W), int); bar = np.zeros((H, W, 3)); rast(p, F, zb, ob, bar); L = R.T @ np.array([-.42, .56, .72]); L /= np.linalg.norm(L); sh = light_map(P, F, L, 1600); m = ob >= 0; f = F[ob[m]]; w = bar[m][:, :, None]; X, n, c, h = ((g[a][f] * w).sum(1) for a in 'PNCH'); e = (g['E'][f] * bar[m]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; n = np.where((n @ R[2] < 0)[:, None], -n, n); K = g['K'][f[:, 0]]
    ys = np.linspace(0, 1, H)[:, None, None]; img = np.ones((H, W, 1)) * (np.array([.27, .35, .42]) * (1 - ys) + np.array([.50, .47, .40]) * ys); mask = Image.fromarray((m * 255).astype(np.uint8)); glow = sum(np.asarray(mask.filter(ImageFilter.GaussianBlur(.95 * s * b)), float) / 255 * a for b, a in ((.012, .10), (.045, .16))); img += glow[:, :, None] * np.array([.62, .54, .38])
    img[m] = shade(g, X, n, c, h, e, K, g['S'][f[:, 0]], R[2], L, sh, 1 / s, lm); x = img * .60; img = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2); return Image.fromarray((img * 255).astype(np.uint8)).resize((W // k, H // k), Image.LANCZOS)
def main(who, work, out):
    d = pickle.load(open(os.path.join(work, who + '.pkl'), 'rb')); A = adorn(d, who, PALETTE[who]); g = cat(A); g['who'] = who; lm = landmarks(d['o']); print(who, '预览用的面', len(g['T']), flush=True)
    jobs = {'front': (0, .0, 0, .93, 1.00, 640, 1150), 'three': (.62, .0, 0, .93, 1.00, 640, 1150), 'face': (0, .0, 0, 1.655, .205, 760, 800), 'face3': (.62, .0, 0, 1.655, .205, 760, 800)}
    for n in sys.argv[4:] or jobs: draw(g, *jobs[n], lm).save(f'{out}{who}-{n}.png'); print(n, flush=True)
if __name__ == '__main__': sys.stdout.reconfigure(encoding='utf8'); main(*sys.argv[1:4])
