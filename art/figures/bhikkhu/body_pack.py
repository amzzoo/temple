# 静山寺 · 比丘的身体 → public/models/bhikkhu-body.bin（手机、远）、bhikkhu-body-near.bin（近），各套衣共用（#785）。站直的姿势；手脚只存左边
#   python art/figures/bhikkhu/body_pack.py <工作目录> <blender>
import two  # noqa: 先限线数
import os, subprocess, sys
import numpy as np
import body, rig, squeeze as code
from rig import smooth
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../../public/models'); UNIT = 8000
AIM = {'head': (4900, 1180, 150), 'trunk': (900, 220, 40), 'arm': (2250, 560, 70), 'foot': (700, 200, 28)}; KIND = {'head': 0, 'trunk': 1, 'arm': 2, 'foot': 3}
def face(V): return np.clip(smooth(.03, .075, V[:, 2]) * smooth(1.47, 1.50, V[:, 1]) * smooth(1.66, 1.62, V[:, 1]) + smooth(.070, .078, abs(V[:, 0])) * smooth(1.54, 1.56, V[:, 1]) * smooth(1.65, 1.63, V[:, 1]) * .8, 0, 1)
def nails(P):
    from body import FA, J, HM
    from math import sin, cos
    q = []
    for p in FA:
        a = np.array(p[:3]); bend = p[9] * .55
        for i in range(3): a = a + np.array([-sin(bend), -cos(bend) * cos(p[8]), cos(bend) * sin(p[8])]) * p[3 + i]; last = bend; bend += p[9] * (1. if i == 0 else .7)
        q.append(a + [cos(last) * p[7] * .55, 0, 0])
    q.append(np.array([-.0215, -.105, .063])); q = np.array(J['hand']) + np.array(q) @ HM; return smooth(.0075, .0040, np.linalg.norm(P[:, None] - q[None], axis=2).min(1))
def morph(P, age):                       # 点沿着表面的法线挪到另一张脸上；颈根以下不动
    Q = P.copy(); C = body.ctl(age); fade = smooth(1.425, 1.465, P[:, 1])[:, None]
    for _ in range(6): d = body.near(0, Q, C); n = body.normals(0, Q, C); Q -= n * np.clip(d, -.002, .002)[:, None]
    Q = P + (Q - P) * fade; n = body.normals(0, Q, C); return Q, n
def main(work, blender):
    f = os.path.join(work, 'body.npz')
    if not os.path.exists(f): np.savez(f, **{f'{k}_{c}': a for k, v in body.build().items() for c, a in zip('VFN', v)})
    d = np.load(f); job = {'names': list(AIM)}
    for k in AIM:
        V, F = d[k + '_V'], d[k + '_F']; F = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
        if k == 'trunk': F = F[(V[F][:, :, 1] > .99).all(1)]
        job.update({k + '_V': V, k + '_F': F, k + '_aim': AIM[k], k + '_soft': False})
    V = d['head_V']; eyes = np.exp(-((np.linalg.norm((np.c_[abs(V[:, 0]), V[:, 1:]] - [.0318, 1.599, .102]) / [1, .8, 1.4], axis=1)) / .017) ** 4); mouth = np.exp(-((V[:, 0] / .034) ** 4 + ((V[:, 1] - 1.537) / .018) ** 4)) * (V[:, 2] > .07)
    job['head_keep'] = np.maximum.reduce([face(V) * .5, .30 * smooth(1.55, 1.60, V[:, 1]), eyes * .76, mouth * .72]); V = d['arm_V']; job['arm_keep'] = smooth(.10, .02, np.linalg.norm(V - rig.JOINT[rig.B['fingL']], axis=1)) * .7
    a, b = os.path.join(work, 'thin-body-in.npz'), os.path.join(work, 'thin-body.npz'); np.savez(a, **job); subprocess.run([blender, '-b', '-t', '2', '--factory-startup', '--python-exit-code', '1', '-P', os.path.join(HERE, 'thin.py'), '--', a, b], check=True)
    t = np.load(b); low = {}; files = ([], [])
    for lod in range(3):
        pack = []; full = []
        for k in AIM:
            P, F = t[f'{k}_{lod}_V'].astype(float), t[f'{k}_{lod}_F']; F, o = code.order(F, len(P)); P = np.round(P[o] * UNIT) / UNIT; N = body.normals(KIND[k], P, body.ctl()); W = rig.weights(k, P); full.append((k, P, F, N, W)); ids, w = code.four(W); cols = [(np.round(P * UNIT), 'mid'), (np.round(N * 127), 'mid'), (np.round(nails(P) * 63) if k == 'arm' else np.zeros(len(P)), 'same'), (ids, 'same'), (w, 'same')]
            if k == 'head':
                for age in (35, 65): Q, n = morph(P, age); cols += [(np.round((Q - P) * UNIT), 'mid'), (np.round((n - N) * 60), 'mid')]
            pack.append(({'v': len(P), 'f': len(F)}, code.level(F, cols)))
        full += [(k + 'R', P * [-1, 1, 1], F[:, ::-1], N * [-1, 1, 1], rig.weights(k, P * [-1, 1, 1], 'R')) for k, P, F, N, W in full if k in ('arm', 'foot')]; n = 0
        low.update({f'{lod}_V': np.concatenate([x[1] for x in full]), f'{lod}_N': np.concatenate([x[3] for x in full]), f'{lod}_W': np.concatenate([x[4] for x in full])}); fs = []
        for x in full: fs.append(x[2] + n); n += len(x[1])
        low[f'{lod}_F'] = np.concatenate(fs); print('第', lod, '档身体', len(low[f'{lod}_V']), '点', len(low[f'{lod}_F']), '面'); files[0 if lod == 0 else 1].append(pack)
    for name, levels in (('bhikkhu-body-near.bin', files[0]), ('bhikkhu-body.bin', files[1])): code.save(os.path.join(OUT, name), {'unit': 1 / UNIT, 'parts': list(AIM), 'levels': [[h for h, _ in p] for p in levels]}, b''.join(b for p in levels for _, b in p))
    np.savez(os.path.join(work, 'low.npz'), **low)
if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf8')
    main(*sys.argv[1:3])
