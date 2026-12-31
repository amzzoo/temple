# 静山寺 · 比丘的身体 → public/models/bhikkhu-body.bin（手机、远）、bhikkhu-body-near.bin（近），各套衣共用（#785）。站直的姿势；手脚只存左边
#   python art/figures/bhikkhu/body_pack.py <工作目录> <blender> <白模数据的文件夹（art/figures/base/fetch.py 取的）> [han]
#   han：另外两张脸（white.py 的 HAN），写成 bhikkhu-han.bin、bhikkhu-han-near.bin；身体、面、次序和原来的一样，各套衣照穿
import two  # noqa: 先限线数
import os, subprocess, sys
import numpy as np
import body, rig, white, squeeze as code
from rig import smooth
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../../public/models'); UNIT = 8000
AIM = {'head': (6600, 1640, 200), 'arm': (1700, 440, 62), 'foot': (700, 200, 28)}
def nails(P, info):                        # 五个指甲在哪里：指尖往回一点、手背那一面
    q = []
    for i in range(1, 6): a, b = (info[50][f'l-finger-{i}-{k}'] for k in (3, 4)); q.append(b + (a - b) * .10 + body.HM[0] * .0045)
    return smooth(.0078, .0050, np.linalg.norm(P[:, None] - np.array(q)[None], axis=2).min(1))
def main(work, blender, mh, who=''):
    name = 'bhikkhu-' + (who or 'body'); parts, info = white.build(mh, white.SETS[who]); job = {'names': list(AIM)}; on = {k: white.On(p) for k, p in parts.items()}
    for k in AIM: raw = 'raw' if k == 'head' else ''; job.update({k + '_V': parts[k][raw + 'V'], k + '_F': parts[k][raw + 'F'], k + '_aim': AIM[k], k + '_soft': -1. if raw else 0.})   # 头里面（口腔、眼窝后面）看不到的先删
    V = parts['head']['rawV']; x, y, z = abs(V[:, 0]), V[:, 1] - 1.492, V[:, 2]; g = lambda a, b, c, r, s, t: np.exp(-(((x - a) / r) ** 2 + ((y - b) / s) ** 2 + ((z - c) / t) ** 2) ** 2)
    job['head_trim'] = parts['head']['trim']; job['head_even'] = 1; job['head_keep'] = np.maximum.reduce([.36 * smooth(.04, .08, z) * smooth(-.02, .0, y) * smooth(.150, .130, y), .30 * smooth(.02, .05, y), .93 * g(.030, .104, .115, .021, .013, .03), .97 * g(0, .036, .125, .034, .013, .03), .60 * smooth(.110, .135, y) * smooth(.14, .12, x), .62 * g(0, .064, .13, .022, .014, .03), .40 * smooth(.09, .13, x) * smooth(-.25, -.19, y), .80 * g(.078, .085, .0, .016, .040, .03)])
    V = parts['arm']['V']; job['arm_keep'] = smooth(.10, .02, np.linalg.norm(V - rig.JOINT[rig.B['fingL']], axis=1)) * .7
    a, b = os.path.join(work, 'thin-body-in.npz'), os.path.join(work, 'thin-body.npz'); np.savez(a, **job); os.environ.get('SKIP') or subprocess.run([blender, '-b', '-t', '2', '--factory-startup', '--python-exit-code', '1', '-P', os.path.join(HERE, 'thin.py'), '--', a, b], check=True)
    t = np.load(b); low = {}; files = ([], []); unit = lambda n: n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
    for lod in range(3):
        pack = []; full = []
        for k in AIM:
            P, F = t[f'{k}_{lod}_V'].astype(float), t[f'{k}_{lod}_F']; bad = (np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]) * on[k](P)('N')[F].sum(1)).sum(1) < 0; bad &= (k != 'head') | (lod == 0); F = np.where(bad[:, None], F[:, ::-1], F); print(k, lod, '翻回来', bad.sum())  # 减面时耳褶、唇缝里翻了的面：网站照面的朝向翻法线，不翻回来就是一块黑
            F, o = code.order(F, len(P)); at = on[k](P[o]); H = at('V'); P = np.round(P[o] * UNIT) / UNIT; N = unit(at('N')); W = at('W')
            if k == 'head' and lod:                               # 粗档的头没有开口，朝向本来就对；嘴角、眼角的点会取到里层的法线，换成自己这几面的
                f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); g = np.zeros_like(P); [np.add.at(g, F[:, j], f) for j in range(3)]; g = unit(g); off = (g * N).sum(1) < .6; N[off] = g[off]; print('换法线', off.sum())
            W /= W.sum(1, keepdims=True); full.append((k, P, F, N, W)); ids, w = code.four(W); mark = nails(P, info) if k == 'arm' else at('eye') if k == 'head' else np.zeros(len(P))
            cols = [(np.round(P * UNIT), 'mid'), (np.round(N * 127), 'mid'), (np.round(mark * 63), 'same'), (ids, 'same'), (w, 'same')]
            if k == 'head':
                for age in (35, 65): cols += [(np.round((at(f'V{age}') - H) * UNIT / 2), 'mid'), (np.round((unit(at(f'N{age}')) - N) * 24), 'mid')]
            pack.append(({'v': len(P), 'f': len(F)}, code.level(F, cols)))
        mir = lambda W: W[:, [rig.B[n[:-1] + {'L': 'R', 'R': 'L'}[n[-1]]] if n[-1] in 'LR' else i for i, n in enumerate(rig.BONES)]]
        full += [(k + 'R', P * [-1, 1, 1], F[:, ::-1], N * [-1, 1, 1], mir(W)) for k, P, F, N, W in full if k in ('arm', 'foot')]; n = 0
        low.update({f'{lod}_V': np.concatenate([x[1] for x in full]), f'{lod}_N': np.concatenate([x[3] for x in full]), f'{lod}_W': np.concatenate([x[4] for x in full]), f'{lod}_K': np.concatenate([np.full(len(x[1]), i) for i, x in enumerate(full)])}); fs = []
        for x in full: fs.append(x[2] + n); n += len(x[1])
        low[f'{lod}_F'] = np.concatenate(fs); print('第', lod, '档身体', len(low[f'{lod}_V']), '点', len(low[f'{lod}_F']), '面'); files[0 if lod == 0 else 1].append(pack)
    for name, levels in ((name + '-near.bin', files[0]), (name + '.bin', files[1])): code.save(os.path.join(OUT, name), {'unit': 1 / UNIT, 'parts': list(AIM), 'levels': [[h for h, _ in p] for p in levels]}, b''.join(b for p in levels for _, b in p))
    if not who: np.savez(os.path.join(work, 'low.npz'), **low)
if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'): sys.stdout.reconfigure(encoding='utf8')
    main(*sys.argv[1:5])
