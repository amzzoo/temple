#!/usr/bin/env python3
"""Approved V6.7.34 one-cycle prostration sampler for issue #168.
Dependency: actions_v33_handoff.py at 9a3ed64b070f1c724760906c59ed52809c524270.
Use the original 1000 Mesh GLB and bake_monk.py from the fixed V6.7.28 handoff.
Usage: python worship_v34_handoff.py /path/monk-1000mesh.glb /new/worship-v34.npz
Output: 48 sampled positions and normals; not production VAT or atlas.
"""
import argparse, hashlib, math
from pathlib import Path
import numpy as np
import actions_v33_handoff as h

EXPECTED_SOURCE = 'c15aa662c1b43271c216da162b6527a5748fb5de20a9c27750e3e805e136e784'
EXPECTED_POS = '26c263e5afe752d89a9620448906562888d052c74f5870defc4ddd70c6a3bce9'

def translate(d, vec):
    w=h.world(d); i=h.ids['Hips']
    d['translation'][i]+=np.linalg.solve(w[h.m.parents[i],:3,:3],vec)

def ground(d):
    p,_=h.skin(d); translate(d,[0,-p[:,1].min(),0]); return d

def palms(d):
    rest=h.sample('合掌鞠躬 和尚那样的.001',.76)
    for k,i in h.ids.items():
        if k.startswith(('LeftShoulder','RightShoulder','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand')):
            d['rotation'][i]=rest['rotation'][i]
    return d

def standing():
    return palms({k:v.copy() for k,v in h.BASE.items()})

def kneeling():
    return ground(palms(h.seated(2.5)))

def down():
    d=kneeling()
    for k,c,angle in [('Spine','Spine1',70),('Spine1','Spine2',80),('Spine2','Neck',92),('Neck','Head',103),('Head','HeadTop_End',100)]:
        h.aim(d,k,c,[0,math.cos(math.radians(angle)),math.sin(math.radians(angle))])
    w=h.world(d); head=w[h.ids['Head'],:3,3]
    for side,s in [('Left',1),('Right',-1)]:
        h.wrist(d,side,[s*.105,.025,head[2]-.025],[s*.20,.15,head[2]-.12])
        h.fingers(d,side,[0,-.08,1])
    return ground(d)

def sample_poses(glb):
    assert hashlib.sha256(glb.read_bytes()).hexdigest()==EXPECTED_SOURCE
    h.m=h.Model(glb)
    assert len(h.m.pos)==1189 and len(h.m.idx)==5454
    h.ids={n['name'].split(':')[-1]:i for i,n in enumerate(h.m.g['nodes'])}
    h.BASE=h.idle()
    keys=[(0,h.BASE),(.12,standing()),(.30,kneeling()),(.50,down()),(.62,down()),(.78,kneeling()),(.93,standing()),(1,h.BASE)]
    def worship(t):
        for (a,p),(b,q) in zip(keys,keys[1:]):
            if t<=b:
                return ground(h.blend(p,q,h.sm((t-a)/(b-a))))
        return h.BASE
    poses=[h.skin(worship(f/47)) for f in range(48)]
    p=np.stack([x[0] for x in poses]); n=np.stack([x[1] for x in poses])
    assert np.isfinite(p).all() and np.isfinite(n).all()
    assert p[:,:,1].min()>-1e-7 and np.max(abs(p[0]-p[-1]))<1e-7
    sha=hashlib.sha256(p.astype('<f2').tobytes()).hexdigest()
    print('position float16 SHA256:',sha)
    assert sha==EXPECTED_POS, 'Preview hash differs; investigate before publishing'
    return p,n

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('glb',type=Path); ap.add_argument('out',type=Path)
    a=ap.parse_args()
    if a.out.exists(): raise FileExistsError(a.out)
    p,n=sample_poses(a.glb)
    with a.out.open('xb') as f: np.savez_compressed(f,worship_p=p,worship_n=n,duration_s=6.)
    print('frames:',len(p),'minimum_y:',float(p[:,:,1].min()))
if __name__=='__main__': main()
