# 衣的本机预览（CPU）：python robe_view.py <工作文件夹> <图.jpg>
import os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'deva'))
import deva, numpy as np
from math import sin, cos
from PIL import Image
from preview import rast, light_map
def main(W, f, k='near'):
    d = np.load(os.path.join(W, 'robe.npz')); D = json.load(open(os.path.join(W, 'sage-pose.json'), encoding='utf8')); B = np.array(D['P']); BN = np.array(D['N']); BF = np.array(D['F']).reshape(-1, 3); import robe_skin; use, BF = robe_skin.faces(B, np.array(D['W']), BF, np.array(D['bones']['neck'])); B, BN = B[use], BN[use]; P = np.concatenate([d[k + '_P'], B]); N = np.concatenate([d[k + '_N'], BN]); F = np.concatenate([d[k + '_F'], BF + len(d[k + '_P'])]); C = np.concatenate([np.array([[.74, .71, .65], [.62, .57, .49], [.45, .38, .30]])[d[k + '_C'].astype(int)] * (.35 + .65 * d[k + '_O'][:, None]), np.tile([.55, .30, .20], (len(B), 1))]); ims = []
    for yaw, pitch, cx, cy, half in ((0, .1, 0, .7, .62), (.7, .15, 0, .7, .62), (-.8, .15, 0, .7, .62), (0, .1, 0, 1.0, .30)):
        S = 1300; R = np.array([[cos(yaw), 0, -sin(yaw)], [-sin(yaw) * sin(pitch), cos(pitch), -cos(yaw) * sin(pitch)], [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)]]); s = S / 2 / half; q = (P - [cx, cy, -.2]) @ R.T; p = np.stack([S / 2 + q[:, 0] * s, S / 2 - q[:, 1] * s, q[:, 2]], 1); zb = np.full((S, S), -1e9); ob = -np.ones((S, S), int); bar = np.zeros((S, S, 3)); rast(p, F, zb, ob, bar); L = R.T @ np.array([-.5, .6, .62]); L /= np.linalg.norm(L); sh = light_map(P, F, L); im = np.ones((S, S, 3)) * .22; m = ob >= 0; t = F[ob[m]]; w = bar[m][:, :, None]; X, n, c = ((v[t] * w).sum(1) for v in (P, N, C)); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; n = np.where((n @ R[2] < 0)[:, None], -n, n); v = sh(X + n * .004); im[m] = c * (np.clip(n @ L, 0, 1) * (.1 + .9 * v) * 1.5 + .35 + .15 * n[:, 1])[:, None]; ims.append(Image.fromarray((np.clip(im, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).resize((650, 650), Image.LANCZOS))
    A = Image.new('RGB', (1300, 1300)); [A.paste(i, ((j % 2) * 650, j // 2 * 650)) for j, i in enumerate(ims)]; A.save(f, quality=88)
main(*sys.argv[1:])
