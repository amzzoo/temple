# 维摩诘的衣和手、脚、胸口 → public/models/figure-sagerobe.bin（一般）、figure-sagerobelow.bin（手机）
#   python art/figures/vimalakirti/robe_pack.py <工作文件夹>        先跑 pose.mjs、robe.py
# 自己的方向里：脚下是原点，面朝 +z。小端：表头长度、表头 JSON，后面依次 位置 int16（1/16000 米）、法线 int8、明暗和种类 uint8、三角 uint16（都按 4 对齐）
import os, sys, json
import numpy as np
W = sys.argv[1]; d = np.load(os.path.join(W, 'robe.npz')); D = json.load(open(os.path.join(W, 'sage-pose.json'), encoding='utf8')); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'public', 'models', 'figure-sagerobe')
B, BN, BW, BF = np.array(D['P']), np.array(D['N']), np.array(D['W']), np.array(D['F']).reshape(-1, 3); neck = np.array(D['bones']['neck'])
import robe_skin; use, skin = robe_skin.faces(B, BW, BF, neck)
for name, end in (('near', ''), ('low', 'low')):
    P, N, O, C, F = (d[f'{name}_{k}'] for k in 'PNOCF'); N = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9); F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; body = b''; head = {'unit': 16000, 'parts': []}
    def put(a, t):
        global body; b = np.asarray(np.round(a)).astype(t).tobytes(); at = len(body); body += b + b'\0' * (-len(b) % 4); return at
    for kind, p, n, m, f in (('robe', P, N, np.c_[O.clip(0, 1) * 255, C], F), ('skin', B[use] - BN[use] * (np.linalg.norm(B[use] - neck, axis=1) < .2)[:, None] * .004, BN[use], np.c_[BW[use, 4].clip(0, 1) * 255, BW[use, 3].clip(0, 1) * 255], skin)): assert len(p) < 65536; head['parts'].append({'kind': kind, 'v': len(p), 'f': len(f), 'at': [put(p * 16000, '<i2'), put(np.clip(n, -1, 1) * 127, 'i1'), put(m, 'u1'), put(f, '<u2')]})
    j = json.dumps(head).encode(); j += b' ' * (-(len(j) + 4) % 4); open(OUT + end + '.bin', 'wb').write(np.array([len(j)], '<u4').tobytes() + j + body); print(end or 'near', [(p['kind'], p['f']) for p in head['parts']], len(body))
