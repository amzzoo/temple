#!/usr/bin/env python3
"""V6.7.33 preview pose generator, extracted from actions_v33/idle_v32/pose_experiment.
Use the existing bake_monk.py Model from experiment/168-monk-handoff at 4bffca60d6cf2c469b821b0666fa5c9a60e76c82.
Run: python actions_v33_handoff.py /path/to/monk-1000mesh.glb /new/path/v33-poses.npz
Output: 24 frames per clip, position and normal arrays; not yet the production VAT or atlas.
Do not replace accepted 01/03/10/11. Rise preview has known floor penetration; prop contact not tested.
"""
import argparse, hashlib, math
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation, Slerp
from bake_monk import Model

CHAIN=['Spine','Spine1','Spine2','Neck','Head','HeadTop_End']
SIT='站立到打坐，注意腰背头要直，不要弯，手放在'
NAMES=['idle','incense','bell','lamp','rise']
DURS=[4,3,2,2.5,3]
def sample(name,t):
 d={k:v.copy() for k,v in m.defaults.items()}
 for i,k,typ,ts,vs in m.channels[name]:
  j=max(0,min(int(np.searchsorted(ts,t,side='right')-1),len(ts)-1));v=vs[j].astype(float)
  if typ=='LINEAR' and j+1<len(ts):
   f=float(np.clip((t-ts[j])/(ts[j+1]-ts[j]),0,1));b=vs[j+1].astype(float)
   v=Slerp([0,1],Rotation.from_quat([v,b]))([f]).as_quat()[0] if k=='rotation' else (1-f)*v+f*b
  d[k][i]=v
 return d
def world(d):
 local=np.tile(np.eye(4),(len(m.parents),1,1));local[:,:3,:3]=Rotation.from_quat(d['rotation']).as_matrix()*d['scale'][:,None,:];local[:,:3,3]=d['translation'];cache={}
 def get(i):
  if i not in cache:cache[i]=local[i] if m.parents[i]==-1 else get(m.parents[i])@local[i]
  return cache[i]
 return np.stack([get(i) for i in range(len(m.parents))])
def align(d,strength,segments=CHAIN,target=np.array([0.,1.,0.])):
 for a,b in zip(segments,segments[1:]):
  i,j=ids[a],ids[b];w=world(d);axis=w[j,:3,3]-w[i,:3,3];axis/=np.linalg.norm(axis);cross=np.cross(axis,target);length=np.linalg.norm(cross)
  if length<1e-10:continue
  delta=Rotation.from_rotvec(cross/length*math.atan2(length,np.clip(axis@target,-1,1))*strength);parent=Rotation.from_matrix(w[m.parents[i],:3,:3]);local=Rotation.from_quat(d['rotation'][i]);d['rotation'][i]=(parent.inv()*delta*parent*local).as_quat()
def skin(d):
 w=world(d);mats=w[m.joints]@m.ibm;blend=np.sum(mats[m.j]*m.w[:,:,None,None],axis=1);p=np.einsum('nij,nj->ni',blend[:,:3,:3],m.pos)+blend[:,:3,3];n=np.einsum('nij,nj->ni',blend[:,:3,:3],m.norm);n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12);return p,n
def unit(v):return v/np.linalg.norm(v)
def rot(d,k,r):
 i=ids[k];w=world(d);p=Rotation.from_matrix(w[m.parents[i],:3,:3]);d['rotation'][i]=(p.inv()*r*p*Rotation.from_quat(d['rotation'][i])).as_quat()
def aim(d,k,c,target,s=1):
 w=world(d);a=unit(w[ids[c],:3,3]-w[ids[k],:3,3]);b=unit(np.array(target,float));v=np.cross(a,b);l=np.linalg.norm(v)
 if l>1e-10:rot(d,k,Rotation.from_rotvec(v/l*math.atan2(l,np.clip(a@b,-1,1))*s))
def calm(phase):
 d=sample('bow.001',0);w0=world(d);aim(d,'Hips','Spine',[0,1,0],.7)
 w=world(d);a=unit(w[ids['LeftUpLeg'],:3,3]-w[ids['RightUpLeg'],:3,3]);v=np.cross(a,[1,0,0]);l=np.linalg.norm(v)
 if l>1e-10:rot(d,'Hips',Rotation.from_rotvec(v/l*math.atan2(l,a[0])))
 for side,s in [('Left',1),('Right',-1)]:
  aim(d,side+'UpLeg',side+'Leg',[s*.025,-1,.035]);aim(d,side+'Leg',side+'Foot',[s*.025,-1,-.025])
  i=ids[side+'Foot'];w=world(d);par=Rotation.from_matrix(w[m.parents[i],:3,:3]);d['rotation'][i]=(par.inv()*Rotation.from_matrix(w0[i,:3,:3])).as_quat()
  w=world(d);v=w[ids[side+'ToeBase'],:3,3]-w[i,:3,3];rot(d,side+'Foot',Rotation.from_euler('y',s*math.radians(7)-math.atan2(v[0],v[2])))
 align(d,1.,segments=['Spine','Spine1','Spine2','Neck','Head']);aim(d,'Head','HeadTop_End',[0,1,.045])
 for side,s in [('Left',1),('Right',-1)]:
  aim(d,side+'Arm',side+'ForeArm',[s*.14,-1,.035],.8);aim(d,side+'ForeArm',side+'Hand',[-s*.08,-1,.20],.8)
 w=world(d);feet=np.array([w[ids[s+'Foot'],:3,3] for s in ['Left','Right']]);p,_=skin(d);i=ids['Hips'];d['translation'][i]+=np.linalg.solve(w[m.parents[i],:3,:3],[-feet[:,0].mean(),-p[:,1].min(),-feet[:,2].mean()]);rot(d,'Spine2',Rotation.from_euler('x',.35*math.sin(phase*2*math.pi),degrees=True));return d
def blend(a,b,t):
 t=float(np.clip(t,0,1));d={k:(1-t)*a[k]+t*b[k] for k in a};q=a['rotation'];r=b['rotation'];r=np.where((q*r).sum(axis=1,keepdims=True)<0,-r,r);d['rotation']=q*(1-t)+r*t;d['rotation']/=np.linalg.norm(d['rotation'],axis=1,keepdims=True);return d
def sm(t):t=np.clip(t,0,1);return float(t*t*(3-2*t))
def wrist(d,side,target,pole):
 w=world(d);a,b,c=[w[ids[side+k],:3,3] for k in ['Arm','ForeArm','Hand']];l1=np.linalg.norm(b-a);l2=np.linalg.norm(c-b);v=np.array(target)-a;dist=np.clip(np.linalg.norm(v),abs(l1-l2)+.002,l1+l2-.002);u=unit(v);v=np.array(pole)-a;v-=u*(u@v);v=unit(v);x=(l1*l1-l2*l2+dist*dist)/(2*dist);h=math.sqrt(max(0,l1*l1-x*x));e=a+u*x+v*h;end=a+u*dist;aim(d,side+'Arm',side+'ForeArm',e-a);w=world(d);aim(d,side+'ForeArm',side+'Hand',end-w[ids[side+'ForeArm'],:3,3])
def fingers(d,side,direction):aim(d,side+'Hand',side+'HandMiddle1',direction)
def idle():
 d=calm(0)
 for side,s in [('Left',1),('Right',-1)]:
  wrist(d,side,[s*.153,.507,.076],[s*.24,.56,-.02]);fingers(d,side,[0,-1,.12])
 return d
def seated(t):
 d=sample(SIT,t);align(d,1.);return d
def rise(t):
 if t<.12:return seated(2.5)
 if t<.73:return seated(2.5*(1-sm((t-.12)/.61)))
 return blend(seated(0),BASE,sm((t-.73)/.27))
def action(name,t):
 if name=='idle':return BASE
 if name=='rise':return rise(t)
 a=sm(t/.30)*sm((1-t)/.28);d={k:v.copy() for k,v in BASE.items()}
 if name=='incense':
  height=.64+.14*sm((t-.25)/.17)-.19*sm((t-.53)/.19)
  for side,s in [('Left',1),('Right',-1)]:
   w=world(d);start=w[ids[side+'Hand'],:3,3];target=np.array([s*.027,height,.15+.045*sm((t-.52)/.18)]);wrist(d,side,start*(1-a)+a*target,[s*.20,.57,.035]);fingers(d,side,[0,-1+2*a,.12+.6*a])
 elif name=='lamp':
  rot(d,'Spine',Rotation.from_euler('x',12*a,degrees=True));rot(d,'Head',Rotation.from_euler('x',7*a,degrees=True));w=world(d);start=w[ids['RightHand'],:3,3];wrist(d,'Right',start*(1-a)+a*np.array([-.055,.52,.22]),[-.22,.52,.04]);fingers(d,'Right',[0,-1+.7*a,.12+.88*a])
 elif name=='bell':
  pulse=math.sin(math.pi*np.clip((t-.30)/.35,0,1))**2;w=world(d);start=w[ids['RightHand'],:3,3];wrist(d,'Right',start*(1-a)+a*np.array([-.115,.65,.11+.105*pulse]),[-.24,.59,.0]);fingers(d,'Right',[0,-1+a,.12+.88*a])
 return d

def main():
 global m,ids,BASE
 ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('glb',type=Path);ap.add_argument('out',type=Path);a=ap.parse_args()
 assert hashlib.sha256(a.glb.read_bytes()).hexdigest()=='c15aa662c1b43271c216da162b6527a5748fb5de20a9c27750e3e805e136e784'
 if a.out.exists():raise FileExistsError(a.out)
 m=Model(a.glb);assert len(m.pos)==1189 and len(m.idx)==5454
 ids={n['name'].split(':')[-1]:i for i,n in enumerate(m.g['nodes'])};BASE=idle()
 output={}
 for name in NAMES:
  frames=[skin(action(name,k/23)) for k in range(24)]
  p,n=(np.stack(v) for v in zip(*frames))
  assert np.isfinite(p).all() and np.isfinite(n).all()
  output[name+'_p']=p;output[name+'_n']=n
  print(name,p.shape,float(p[:,:,1].min()),hashlib.sha256(p.astype('<f2').tobytes()).hexdigest())
 with a.out.open('xb') as f:np.savez_compressed(f,**output)
if __name__=='__main__':main()
