#!/usr/bin/env python3
"""#168：把 GLB 里的鞠躬动作照原骨骼、原速逐帧画成正面 / 侧面 / 背面，做成一个独立网页（不用 WebGL）。
复用交接包 tools/bake_monk.py 的 Model（读 GLB、采样骨骼、线性蒙皮）和 raster（CPU 光栅化，这里只加 numba 加速，算法不变）。
不叠加整体倾斜、不套新版动作、不改正式资源。"""
import base64, hashlib, io, json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image
from numba import njit
sys.path.insert(0, str(Path(__file__).parent / 'experiments/temple-prototype/monk-handoff-v6.7.28/tools'))
from bake_monk import Model

@njit(cache=True)
def raster(xy, z, uv, normal, idx, tex, size):
    out = np.zeros((size, size, 4), np.uint8); depth = np.full((size, size), -1e20)
    th, tw = tex.shape[0], tex.shape[1]
    for i in range(0, len(idx), 3):
        a, b, c = idx[i], idx[i+1], idx[i+2]; ax, ay = xy[a, 0], xy[a, 1]; bx, by = xy[b, 0], xy[b, 1]; cx, cy = xy[c, 0], xy[c, 1]
        det = (by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
        if abs(det) < 1e-9: continue
        for y in range(max(0, int(math.floor(min(ay, by, cy)))), min(size, int(math.ceil(max(ay, by, cy)))+1)):
            for x in range(max(0, int(math.floor(min(ax, bx, cx)))), min(size, int(math.ceil(max(ax, bx, cx)))+1)):
                s = ((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/det; t = ((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/det; r = 1-s-t
                if min(s, t, r) < -1e-7: continue
                zz = s*z[a]+t*z[b]+r*z[c]
                if zz <= depth[y, x]: continue
                depth[y, x] = zz
                u = (s*uv[a, 0]+t*uv[b, 0]+r*uv[c, 0]) % 1; v = (s*uv[a, 1]+t*uv[b, 1]+r*uv[c, 1]) % 1
                tx = u*tw-.5; ty = v*th-.5; ix = int(math.floor(tx)); iy = int(math.floor(ty)); fx = tx-ix; fy = ty-iy
                nx = s*normal[a, 0]+t*normal[b, 0]+r*normal[c, 0]; ny = s*normal[a, 1]+t*normal[b, 1]+r*normal[c, 1]; nz = s*normal[a, 2]+t*normal[b, 2]+r*normal[c, 2]
                light = .90+.10*max(0., ny/max(1e-12, math.sqrt(nx*nx+ny*ny+nz*nz)))
                for k in range(3):
                    color = (1-fy)*((1-fx)*tex[iy % th, ix % tw, k]+fx*tex[iy % th, (ix+1) % tw, k])+fy*((1-fx)*tex[(iy+1) % th, ix % tw, k]+fx*tex[(iy+1) % th, (ix+1) % tw, k])
                    out[y, x, k] = min(255, max(0, int(color*light+.5)))
                out[y, x, 3] = 255
    return out

def main(glb, out, picks):
    m = Model(glb); names = [a['name'] for a in m.g['animations']]
    tex = np.ascontiguousarray(np.asarray(Image.open(io.BytesIO(m.image)).convert('RGB')).astype(np.float64))
    uv = np.ascontiguousarray(m.uv.astype(np.float64)); idx = np.ascontiguousarray(m.idx.ravel().astype(np.int64))
    size, ppu, fps = 240, 150, 12
    # 所有动作共用一个高度：取第 0 帧的待机姿势量身高，脚放在格子下方
    clips = []
    for no in picks:
        name = names[no]; dur = m.duration(name); n = int(round(dur*fps))+1
        sheets = []
        for az in (0, 90, 180):
            a = math.radians(az); e = math.radians(8)
            right = np.array([math.cos(a), 0, -math.sin(a)]); up = np.array([-math.sin(a)*math.sin(e), math.cos(e), -math.cos(a)*math.sin(e)]); view = np.cross(right, up)
            cols = 16; rows = math.ceil(n/cols); sheet = Image.new('RGB', (cols*size, rows*size), '#e8ddc9')
            for f in range(n):
                p, nn = m.pose(name, min(dur, f/fps))
                xy = np.ascontiguousarray(np.column_stack((size/2+ppu*(p@right), size*.93-ppu*(p@up))))
                im = Image.fromarray(raster(xy, np.ascontiguousarray(p@view), uv, np.ascontiguousarray(nn), idx, tex, size), 'RGBA')
                sheet.paste(im, ((f % cols)*size, (f//cols)*size), im)
            b = io.BytesIO(); sheet.save(b, format='JPEG', quality=85); sheets.append(base64.b64encode(b.getvalue()).decode())
            print(no, name, az, n, 'frames', file=sys.stderr)
        keys = max(len(c[3]) for c in m.channels[name])
        clips.append(dict(no=f'{no:02d}', name=name, seconds=round(dur, 4), keys=keys, frames=n, fps=fps, cols=16, sheets=sheets))
    sha = hashlib.sha256(Path(glb).read_bytes()).hexdigest()
    html = Path(__file__).with_name('bow-preview-template.html').read_text(encoding='utf-8')
    html = html.replace('/*DATA*/null', json.dumps(dict(size=size, sha=sha, all=[dict(no=f'{i:02d}', name=x, seconds=round(m.duration(x), 4)) for i, x in enumerate(names)], clips=clips), ensure_ascii=False))
    Path(out).write_text(html, encoding='utf-8')

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], [int(x) for x in sys.argv[3].split(',')])
