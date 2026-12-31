"""python -X utf8 -I statue.py <名字> <放 名字-near/mid/far.glb 的文件夹> <仓库根>：四天王立像三档 → public/models/figure-<名字>*（格式同 scripts/figures.mjs）
每档合成一个网格、一个材质：没有贴图的零件（塔、戟、刀……）在贴图最下面一条的左半边拿一格颜色。
  figure-<名字>.bin、.webp、-mr.webp            远，先下载
  figure-<名字>-mid.*、-near.*（多一张 -nor.webp）  走近才下载；near 手机不下载
mr：绿＝粗糙，蓝＝金属。要 numpy、Pillow。"""
import io, json, os, struct, sys
import numpy as np
from PIL import Image

KIND = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
UNIT = 1 / 20000; STRIP = 32; CELLS = 12     # 最下面 1/32 是色格
SIZE = {'near': dict(base=(2048, 82), nor=(1024, 82), mr=(1024, 74)), 'mid': dict(base=(1024, 82), nor=(512, 80), mr=(512, 72)), 'far': dict(base=(512, 80), mr=(256, 70))}

def glb(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); raw = b[28 + n:]
    def read(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; w = WIDTH[a['type']]; at = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        assert not v.get('byteStride') or v['byteStride'] == w * np.dtype(KIND[a['componentType']]).itemsize
        return np.frombuffer(raw, KIND[a['componentType']], a['count'] * w, at).reshape(-1, w)
    def image(t):
        v = g['bufferViews'][g['images'][g['textures'][t['index']]['source']]['bufferView']]; at = v.get('byteOffset', 0); return Image.open(io.BytesIO(raw[at:at + v['byteLength']])).convert('RGB')
    assert not any(k in o for o in g['nodes'] for k in ('matrix', 'rotation', 'scale', 'translation'))
    return g, read, image

def face():
    import importlib.util; at = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../kisshoten/face.py'); spec = importlib.util.spec_from_file_location('face', at); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

def pack(key, folder, root):
    out = os.path.join(root, 'public/models', 'figure-' + key); srgb = lambda c: 12.92 * c if c <= .0031308 else 1.055 * c ** (1 / 2.4) - .055
    strips = 8 if key == 'kisshoten' else STRIP                       # 最下面一条占几分之一：吉祥天的脸和莲瓣也放这里，所以高一点
    for level, sizes in SIZE.items():
        g, read, image = glb(os.path.join(folder, f'{key}-{level}.glb')); mats = g['materials']; cells = {}; extra = patch = None; V, N, U, I = [], [], [], []; n = 0; maps = {}
        for prim in (p for m in g['meshes'] for p in m['primitives']):
            at = prim['attributes']; pos, nor, ix = read(at['POSITION']), read(at['NORMAL']), read(prim['indices']).ravel().astype(int); m = mats[prim['material']]; pbr = m['pbrMetallicRoughness']
            if 'baseColorTexture' in pbr and maps:                       # 第二张贴图（莲瓣）：缩小了放在最下面一条的中间
                uv = read(at['TEXCOORD_0']).astype(float); extra = image(pbr['baseColorTexture']); uv = np.stack([.51 + .35 * np.clip(uv[:, 0], 0, 1), 1 - (1 - .03 - .94 * np.clip(uv[:, 1], 0, 1)) / strips], 1); rest = (255, round(pbr.get('roughnessFactor', 1) * 255), round(pbr.get('metallicFactor', 1) * 255))
            elif 'baseColorTexture' in pbr:
                uv = read(at['TEXCOORD_0']).astype(float) % 1.0000001
                maps = dict(base=image(pbr['baseColorTexture'])); rough = (pbr.get('roughnessFactor', 1), pbr.get('metallicFactor', 1))
                if 'metallicRoughnessTexture' in pbr: maps['mr'] = image(pbr['metallicRoughnessTexture'])
                if 'normalTexture' in m: maps['nor'] = image(m['normalTexture'])
                if key == 'kisshoten': pos, nor, uv, ix, patch = face().fix(level, maps, pos.astype(float), nor.astype(float), uv, ix, strips)
                uv = uv * [1, 1 - 1 / strips]
            else:
                look = (tuple(round(srgb(c) * 255) for c in pbr.get('baseColorFactor', [1, 1, 1])[:3]), (255, round(pbr.get('roughnessFactor', 1) * 255), round(pbr.get('metallicFactor', 1) * 255)))
                c = cells.setdefault(look, len(cells)); assert c < CELLS; uv = np.tile([(c + .5) / CELLS / 2, 1 - .5 / strips], (len(pos), 1))
            V.append(pos); N.append(nor); U.append(uv); I.append(ix + n); n += len(pos)
        V, N, U, I = (np.concatenate(a) for a in (V, N, U, I)); assert n < 65536
        if key == 'kisshoten': V = V / 1.108                          # 连莲座到冠顶算 1（圆光再高一点）
        head = json.dumps(dict(v=n, i=len(I), unit=UNIT), separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4); tail = '' if level == 'far' else '-' + level
        with open(out + tail + '.bin', 'wb') as f:
            for a in (struct.pack('<I', len(head)), head, I.astype('<u2'), np.rint(V / UNIT).astype('<i2'), np.rint(np.clip(U, 0, 1) * 65535).astype('<u2'), np.rint(N * 127).astype('i1')): f.write(a if isinstance(a, bytes) else a.tobytes())
        size = []
        for k, (px, q) in sizes.items():
            im = maps.get(k) or Image.new('RGB', (px, px), (255, round(rough[0] * 255), round(rough[1] * 255))); strip = px // strips; page = Image.new('RGB', (px, px), (128, 128, 255) if k == 'nor' else (120, 80, 50))
            page.paste(im.resize((px, px - strip), Image.LANCZOS), (0, 0))
            if k != 'nor':
                for (color, mr), c in cells.items(): page.paste(color if k == 'base' else mr, (c * px // CELLS // 2, px - strip, (c + 1) * px // CELLS // 2, px))
                if extra: page.paste(extra.resize((px * 3 // 8, strip), Image.LANCZOS) if k == 'base' else rest, (px // 2, px - strip, px * 7 // 8, px))
            if patch and k in patch: page.paste(patch[k].resize((strip, strip), Image.LANCZOS), (px - strip, px - strip))
            f = out + tail + ('' if k == 'base' else '-' + k) + '.webp'; page.save(f, quality=q - (12 if key == 'kisshoten' else 0), method=6); size.append(f'{k} {os.path.getsize(f) // 1024}')
        print(key, level, len(I) // 3, '面', n, '点', os.path.getsize(out + tail + '.bin') // 1024, 'KB', ' '.join(size), len(cells), '格')

if __name__ == '__main__': pack(*sys.argv[1:4])
