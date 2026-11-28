#!/usr/bin/env python3
"""Reproduce the approved upright Sit A preview in the existing 86-frame V6 layout.
Inputs: original handoff assets directory; outputs: new directory. Never writes main.
"""
import argparse, gzip, hashlib, io, json, math
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.spatial.transform import Rotation, Slerp
from bake_monk import Model, raster
SIT='站立到打坐，注意腰背头要直，不要弯，手放在'
CHAIN=['Spine','Spine1','Spine2','Neck','Head','HeadTop_End']

def sha(b): return hashlib.sha256(b).hexdigest()
def world(m,d):
    local=np.tile(np.eye(4),(len(m.parents),1,1))
    local[:,:3,:3]=Rotation.from_quat(d['rotation']).as_matrix()*d['scale'][:,None,:]
    local[:,:3,3]=d['translation']; cache={}
    def get(i):
        if i not in cache: cache[i]=local[i] if m.parents[i]==-1 else get(m.parents[i])@local[i]
        return cache[i]
    return np.stack([get(i) for i in range(len(m.parents))])
def corrected(m,t):
    d={k:v.copy() for k,v in m.defaults.items()}
    for i,k,typ,ts,vs in m.channels[SIT]:
        j=max(0,min(int(np.searchsorted(ts,t,side='right')-1),len(ts)-1));v=vs[j].astype(float)
        if typ=='LINEAR' and j+1<len(ts):
            f=float(np.clip((t-ts[j])/(ts[j+1]-ts[j]),0,1));b=vs[j+1].astype(float)
            v=Slerp([0,1],Rotation.from_quat([v,b]))([f]).as_quat()[0] if k=='rotation' else (1-f)*v+f*b
        d[k][i]=v
    ids={n['name'].split(':')[-1]:i for i,n in enumerate(m.g['nodes'])};before=world(m,d)
    for a,b in zip(CHAIN,CHAIN[1:]):
        i,j=ids[a],ids[b];w=world(m,d);axis=w[j,:3,3]-w[i,:3,3];axis/=np.linalg.norm(axis)
        target=np.array([0.,1.,0.]);dot=np.clip(axis@target,-1,1);cross=np.cross(axis,target);length=np.linalg.norm(cross)
        if length<1e-10: continue
        delta=Rotation.from_rotvec(cross/length*math.atan2(length,dot));parent=Rotation.from_matrix(w[m.parents[i],:3,:3]);local=Rotation.from_quat(d['rotation'][i]);d['rotation'][i]=(parent.inv()*delta*parent*local).as_quat()
    w=world(m,d)
    for name in ['Hips','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot']:
        assert np.allclose(before[ids[name]],w[ids[name]],atol=1e-9)
    mats=w[m.joints]@m.ibm;blend=np.sum(mats[m.j]*m.w[:,:,None,None],axis=1)
    p=np.einsum('nij,nj->ni',blend[:,:3,:3],m.pos)+blend[:,:3,3];n=np.einsum('nij,nj->ni',blend[:,:3,:3],m.norm);n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
    assert np.isfinite(p).all() and np.isfinite(n).all()
    assert np.max(abs(p))<2
    return p,n

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('assets',type=Path);ap.add_argument('out',type=Path);a=ap.parse_args();src=a.assets;out=a.out;out.mkdir(parents=True,exist_ok=False)
    glb=src/'monk-1000mesh.glb'; assert sha(glb.read_bytes())=='c15aa662c1b43271c216da162b6527a5748fb5de20a9c27750e3e805e136e784'
    old=gzip.decompress((src/'vat.rgba16f.gz').read_bytes());assert sha(old)=='a026dfea4021d7f048aed8fe0b9575fb75e659a4c3f7f44dbf9986e3baa44f2f'
    old_atlas=(src/'impostor-atlas.png').read_bytes();assert sha(old_atlas)=='c51ee982bfca6f273bbef82968821d0bef9437152a3879af29f0fe3af8bf20b4'
    m=Model(glb);assert len(m.pos)==1189 and len(m.idx)==5454
    vat=np.frombuffer(old,dtype='<f2').reshape(86,3072,4).copy();atlas=Image.open(io.BytesIO(old_atlas)).convert('RGBA');left=atlas.crop((0,0,28*96,1536)).tobytes();tex=np.array(Image.open(io.BytesIO(m.image)).convert('RGB'));min_y=[]
    for f in range(12):
        p,n=corrected(m,2.5+2.4*f/12);vat[74+f,:2*len(p):2,:3]=p;vat[74+f,1:2*len(p):2,:3]=n;min_y.append(float(p[:,1].min()))
    for f in range(4):
        p,n=corrected(m,2.5+2.4*f/4)
        for ei,deg in enumerate([10,40]):
            phi=math.radians(deg)
            for ai in range(8):
                theta=math.pi*ai/4;right=np.array([math.cos(theta),0,-math.sin(theta)]);up=np.array([-math.sin(theta)*math.sin(phi),math.cos(phi),-math.cos(theta)*math.sin(phi)]);view=np.cross(right,up);xy=np.column_stack((48+75*(p@right),84-75*(p@up)))
                assert xy.min()>=0 and xy.max()<=96, (f,deg,ai,xy.min(),xy.max())
                im=Image.fromarray(raster(xy*2,p@view,m.uv,n,m.idx,tex,192),'RGBA').resize((96,96),Image.Resampling.BOX)
                atlas.paste(im,((28+f)*96,(ei*8+ai)*96))
    raw=vat.tobytes();assert raw[:74*3072*8]==old[:74*3072*8];assert atlas.crop((0,0,28*96,1536)).tobytes()==left
    (out/'monk-vat.bin').write_bytes(raw);atlas.save(out/'monk-impostor-atlas.png');report={'source_sha256':sha(glb.read_bytes()),'unchanged_vat_frames':74,'unchanged_atlas_columns':28,'sit_frames':12,'sit_atlas_cells':64,'minimum_y':min_y,'files':{p.name:{'bytes':p.stat().st_size,'sha256':sha(p.read_bytes())} for p in sorted(out.iterdir())}};(out/'report.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
if __name__=='__main__':main()
