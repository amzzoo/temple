#!/usr/bin/env python3
"""Check baked files, with optional original V6.7.28 comparison."""
import argparse,gzip,hashlib,json
from pathlib import Path
import numpy as np
from PIL import Image

def read(p):
    m=json.loads((p/'manifest.json').read_text()); n=m['vertices']; v=m['vat']; a=m['atlas']
    for name,f in m['files'].items():
        d=(p/name).read_bytes(); assert len(d)==f['bytes'] and hashlib.sha256(d).hexdigest()==f['sha256'],name
    x=np.frombuffer(gzip.decompress((p/'vat.rgba16f.gz').read_bytes()),'<f2').astype(np.float32).reshape(v['frames'],v['width']*v['rows_per_frame'],4); assert np.isfinite(x).all(); assert 2*n<=x.shape[1]; assert np.max(abs(np.linalg.norm(x[:,1:2*n:2,:3],axis=2)-1))<.002
    uv=np.fromfile(p/'uv.f32le',dtype='<f4'); idx=np.fromfile(p/'indices.u16le',dtype='<u2'); assert uv.size==2*n and np.isfinite(uv).all() and idx.size==3*m['triangles'] and idx.max()<n
    im=np.array(Image.open(p/'impostor-atlas.png').convert('RGBA')); assert im.shape==(a['height'],a['width'],4); cell=a['cell']; count=sum(np.any(im[y:y+cell,z:z+cell,3]>100) for y in range(0,a['height'],cell) for z in range(0,a['width'],cell)); assert count==a['rows']*a['columns']; print(p,'PASS',n,'vertices;',v['frames'],'VAT frames;',count,'atlas cells'); return m,x[:,:2*n,:3],im
if __name__=='__main__':
    ap=argparse.ArgumentParser(); ap.add_argument('output',type=Path); ap.add_argument('--reference',type=Path); a=ap.parse_args(); m,x,im=read(a.output)
    if a.reference:
        old,y,jm=read(a.reference); assert x.shape==y.shape and im.shape==jm.shape
        for c in m['vat']['clips']:
            sl=slice(c['start'],c['start']+c['frames']); d=x[sl,::2]-y[sl,::2]; print(c['name'],'position RMSE',np.sqrt(np.mean(d*d)),'max',abs(d).max()); print('normal RMSE',np.sqrt(np.mean((x[sl,1::2]-y[sl,1::2])**2)))
        aa=im[:,:,3]>100;bb=jm[:,:,3]>100; print('atlas silhouette IoU',np.count_nonzero(aa&bb)/np.count_nonzero(aa|bb)); print('texture / UV / index byte identity',all((a.output/f).read_bytes()==(a.reference/f).read_bytes() for f in ['monk-color.jpg','uv.f32le','indices.u16le']))
