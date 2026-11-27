#!/usr/bin/env python3
"""CPU-rendered three-angle preview of the V6.7.30 experimental VAT."""
import argparse,base64,gzip,io,json,math
from pathlib import Path
import numpy as np
from PIL import Image
from bake_monk import Model,raster
from pose_lab import bake

def preview(source):
    m=Model(source);meta,vat,_,_,jpg=bake(source)
    data=np.frombuffer(gzip.decompress(vat),dtype='<f2').reshape(-1,3072,4)
    tex=np.asarray(Image.open(io.BytesIO(jpg)).convert('RGB'))
    size=144; cols=16; frames=[]; clips=[]
    for c in meta['clips']:
        samples=list(range(0,c['frames'],2))
        if samples[-1]!=c['frames']-1:samples.append(c['frames']-1)
        clips.append(dict(c,previewStart=len(frames),samples=samples));frames.extend(c['start']+i for i in samples)
    rows=math.ceil(len(frames)/cols); images=[]
    for az in [0,90,180]:
        a=math.radians(az); e=math.radians(10); right=np.array([math.cos(a),0,-math.sin(a)]);up=np.array([-math.sin(a)*math.sin(e),math.cos(e),-math.cos(a)*math.sin(e)]);view=np.cross(right,up)
        atlas=Image.new('RGB',(cols*size,rows*size),'#e8ddc9')
        for i,f in enumerate(frames):
            p=data[f,:2*len(m.pos):2,:3].astype(float);n=data[f,1:2*len(m.pos):2,:3].astype(float)
            xy=np.column_stack((size/2+100*(p@right),size*.86-100*(p@up)))
            im=Image.fromarray(raster(xy,p@view,m.uv,n,m.idx,tex,size),'RGBA');atlas.paste(im,((i%cols)*size,(i//cols)*size),im)
        stream=io.BytesIO();atlas.save(stream,format='JPEG',quality=90);images.append(base64.b64encode(stream.getvalue()).decode())
    return dict(size=size,cols=cols,clips=clips,images=images)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('glb');p.add_argument('--template',required=True);p.add_argument('--out',required=True);a=p.parse_args()
    data=preview(a.glb);template=Path(a.template).read_text();assert template.count('/*__DATA__*/null')==1
    Path(a.out).write_text(template.replace('/*__DATA__*/null',json.dumps(data,separators=(',',':')))); print('preview generated')
