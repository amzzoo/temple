#!/usr/bin/env python3
"""V6.7.30 experimental animation data; preserve legacy crowd assets."""
import argparse, base64, gzip, json
from pathlib import Path
import numpy as np
from bake_monk import Model

SIT_A='站立到打坐，注意腰背头要直，不要弯，手放在'
SIT_B='站立到打坐，注意腰背头要直，不要弯，手.001'
BOW='合掌鞠躬 和尚那样的.001'

def bake(source):
    m=Model(source); idle=m.pose('wait.001',0); frames=[]; clips=[]
    def blend(a,b,t):
        t=float(np.clip(t,0,1)); t=t*t*(3-2*t)
        p=a[0]*(1-t)+b[0]*t; n=a[1]*(1-t)+b[1]*t
        return p,n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
    def add(name,seconds,loop,fn):
        start=len(frames); count=round(seconds*20)+(not loop)
        for i in range(count):
            t=seconds*i/(count if loop else count-1); p,n=fn(t)
            assert np.isfinite(p).all() and np.isfinite(n).all()
            f=np.zeros((3072,4),dtype='<f2'); f[:2*len(p):2,:3]=p; f[1:2*len(p):2,:3]=n; frames.append(f)
        clips.append(dict(name=name,start=start,frames=count,seconds=seconds,loop=loop))
    def sit(k,t):
        if t<.5:return blend(idle,m.pose(k,0),t/.5)
        if t<=3:return m.pose(k,t-.5)
        if t<=4:return m.pose(k,2.5)
        if t<=6.5:return m.pose(k,6.5-t)
        return blend(m.pose(k,0),idle,(t-6.5)/.5)
    add('sit_a',7,False,lambda t:sit(SIT_A,t))
    add('sit_b',7,False,lambda t:sit(SIT_B,t))
    add('bow',5,False,lambda t:m.pose(BOW,t))
    def prayer(t):
        pose=m.pose(BOW,.7)
        if t<.7:return m.pose(BOW,t)
        if t<2.4:return pose
        return blend(pose,idle,(t-2.4)/.6)
    add('prayer_candidate',3,False,prayer)
    def walk(t):
        p,n=m.pose('walk.001',t); return p-np.array([0,0,.543016])*t,n
    add('walk',2.375,True,walk)
    add('idle',6.0416665,True,lambda t:m.pose('wait.001',t))
    raw=np.stack(frames).tobytes(); meta=dict(width=1024,height=len(frames)*3,vertices=len(m.pos),triangles=len(m.idx)//3,clips=clips)
    assert len(raw)==1024*meta['height']*8 and meta['height']<=4096
    return meta,gzip.compress(raw,mtime=0),m.uv.astype('<f4').tobytes(),m.idx.astype('<u2').tobytes(),m.image

def main():
    ap=argparse.ArgumentParser();ap.add_argument('glb');ap.add_argument('--template',required=True);ap.add_argument('--out',required=True);a=ap.parse_args()
    meta,vat,uv,indices,jpg=bake(a.glb)
    enc=lambda b:base64.b64encode(b).decode('ascii')
    data=dict(meta=meta,vat=enc(vat),uv=enc(uv),indices=enc(indices),jpg=enc(jpg))
    template=Path(a.template).read_text();assert template.count('/*__DATA__*/null')==1
    Path(a.out).write_text(template.replace('/*__DATA__*/null',json.dumps(data,ensure_ascii=False,separators=(',',':'))))
    print(json.dumps(meta,ensure_ascii=False));print('gzip bytes',len(vat))
if __name__=='__main__':main()
