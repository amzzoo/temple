#!/usr/bin/env python3
"""Offline GLB -> legacy Temple VAT + animated impostors. No network or GPU."""
import argparse, gzip, hashlib, io, json, math, struct
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.spatial.transform import Rotation

class Model:
    def __init__(self, path):
        raw=Path(path).read_bytes(); magic,ver,size=struct.unpack_from('<4sII',raw)
        if (magic,ver,size)!=(b'glTF',2,len(raw)): raise ValueError('Expected GLB 2.0')
        chunks={}; off=12
        while off<len(raw):
            n,typ=struct.unpack_from('<II',raw,off); off+=8; chunks[typ]=raw[off:off+n]; off+=n
        self.g=json.loads(chunks[0x4e4f534a]); self.buf=chunks[0x004e4942]; g=self.g
        if g.get('extensionsRequired'): raise ValueError('Required glTF extensions not supported')
        nodes=g['nodes']; found=[(i,n) for i,n in enumerate(nodes) if 'mesh' in n]
        if len(found)!=1 or 'skin' not in found[0][1]: raise ValueError('Require exactly one skinned mesh node')
        self.mesh,node=found[0]; prims=g['meshes'][node['mesh']]['primitives']
        if len(prims)!=1 or prims[0].get('mode',4)!=4 or prims[0].get('targets'): raise ValueError('Require one indexed triangle primitive, no morph targets')
        prim=prims[0]; a=prim['attributes']; self.pos=self.access(a['POSITION']); self.norm=self.access(a['NORMAL']); self.uv=self.access(a['TEXCOORD_0']); self.j=self.access(a['JOINTS_0']).astype(int); self.w=self.access(a['WEIGHTS_0']); self.w=self.w/self.w.sum(axis=1,keepdims=True); self.idx=self.access(prim['indices']).reshape(-1).astype(int)
        if len(self.pos)>65535 or self.idx.max()>=len(self.pos): raise ValueError('Unsupported indices')
        skin=g['skins'][node['skin']]; self.joints=skin['joints']; self.ibm=self.access(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
        mat=g['materials'][prim['material']]['pbrMetallicRoughness']; tex=mat['baseColorTexture'];
        if tex.get('texCoord',0)!=0 or tex.get('extensions') or mat.get('baseColorFactor',[1,1,1,1])!=[1,1,1,1]: raise ValueError('Unsupported material transform/factor')
        im=g['images'][g['textures'][tex['index']]['source']]; self.image=self.view(im['bufferView']); self.mime=im['mimeType']
        if self.mime!='image/jpeg': raise ValueError('Legacy output expects JPEG base color')
        self.parents=[-1]*len(nodes)
        for i,n in enumerate(nodes):
            if 'matrix' in n: raise ValueError('Matrix nodes not supported; export TRS')
            for c in n.get('children',[]): self.parents[c]=i
        self.defaults={k:np.array([n.get(k,d) for n in nodes],float) for k,d in [('translation',[0,0,0]),('rotation',[0,0,0,1]),('scale',[1,1,1])]}
        self.clips={a['name']:a for a in g['animations']}; self.channels={}
        for name,anim in self.clips.items():
            channels=[]
            for c in anim['channels']:
                s=anim['samplers'][c['sampler']]; typ=s.get('interpolation','LINEAR'); target=c['target']; key=target['path'];
                if typ not in ('LINEAR','STEP') or key not in self.defaults: raise ValueError('Unsupported animation channel')
                channels.append((target['node'],key,typ,self.access(s['input']).ravel(),self.access(s['output'])))
            self.channels[name]=channels
    def view(self,i):
        v=self.g['bufferViews'][i]; o=v.get('byteOffset',0); return self.buf[o:o+v['byteLength']]
    def access(self,i):
        a=self.g['accessors'][i]; v=self.g['bufferViews'][a['bufferView']]; dt=np.dtype({5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]); nc={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        if 'sparse' in a or v.get('buffer',0)!=0: raise ValueError('Sparse/external buffers unsupported')
        b=np.ndarray((a['count'],nc),dt,buffer=self.buf,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',nc*dt.itemsize),dt.itemsize)).copy()
        if a.get('normalized'): b=np.maximum(-1,b.astype(float)/np.iinfo(dt).max)
        return b
    def duration(self,name): return max(float(c[3][-1]) for c in self.channels[name])
    def pose(self,name,t):
        d={k:v.copy() for k,v in self.defaults.items()}
        for i,k,typ,ts,vs in self.channels[name]:
            j=int(np.searchsorted(ts,t,side='right')-1); j=max(0,min(j,len(ts)-1)); v=vs[j].astype(float)
            if typ=='LINEAR' and j+1<len(ts):
                f=float(np.clip((t-ts[j])/(ts[j+1]-ts[j]),0,1)); b=vs[j+1].astype(float)
                if k=='rotation':
                    dot=np.dot(v,b)
                    if dot<0: b=-b;dot=-dot
                    dot=np.clip(dot,-1,1)
                    if dot<.9995:
                        th=np.arccos(dot); v=(np.sin((1-f)*th)*v+np.sin(f*th)*b)/np.sin(th)
                    else: v=(1-f)*v+f*b
                else: v=(1-f)*v+f*b
            d[k][i]=v
        local=np.tile(np.eye(4),(len(self.parents),1,1)); local[:,:3,:3]=Rotation.from_quat(d['rotation']).as_matrix()*d['scale'][:,None,:]; local[:,:3,3]=d['translation']; world={}
        def get(i):
            if i not in world: world[i]=local[i] if self.parents[i]==-1 else get(self.parents[i])@local[i]
            return world[i]
        # glTF world space skin matrices: joint global * inverse bind. Mesh global cancels.
        mats=np.stack([get(i) for i in self.joints])@self.ibm
        blended=np.sum(mats[self.j]*self.w[:,:,None,None],axis=1)
        p=np.einsum('nij,nj->ni',blended[:,:3,:3],self.pos)+blended[:,:3,3]
        n=np.einsum('nij,nj->ni',blended[:,:3,:3],self.norm); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
        return p,n

def sha(path): return hashlib.sha256(Path(path).read_bytes()).hexdigest()

from numba import njit
@njit(cache=True)
def raster(xy,z,uv,normal,idx,tex,size):
    out=np.zeros((size,size,4),np.uint8); depth=np.full((size,size),-1e20)
    th,tw,_=tex.shape
    for i in range(0,len(idx),3):
        a,b,c=idx[i],idx[i+1],idx[i+2]; ax,ay=xy[a]; bx,by=xy[b]; cx,cy=xy[c]
        det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
        if abs(det)<1e-9: continue
        for y in range(max(0,int(math.floor(min(ay,by,cy)))),min(size,int(math.ceil(max(ay,by,cy)))+1)):
            for x in range(max(0,int(math.floor(min(ax,bx,cx)))),min(size,int(math.ceil(max(ax,bx,cx)))+1)):
                s=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/det; t=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/det; r=1-s-t
                if min(s,t,r)<-1e-7: continue
                zz=s*z[a]+t*z[b]+r*z[c]
                if zz<=depth[y,x]: continue
                depth[y,x]=zz
                u=(s*uv[a,0]+t*uv[b,0]+r*uv[c,0])%1; v=(s*uv[a,1]+t*uv[b,1]+r*uv[c,1])%1
                tx=u*tw-.5; ty=v*th-.5; ix=int(math.floor(tx)); iy=int(math.floor(ty)); fx=tx-ix; fy=ty-iy
                nx=s*normal[a,0]+t*normal[b,0]+r*normal[c,0]; ny=s*normal[a,1]+t*normal[b,1]+r*normal[c,1]; nz=s*normal[a,2]+t*normal[b,2]+r*normal[c,2]
                light=.90+.10*max(0.,ny/max(1e-12,math.sqrt(nx*nx+ny*ny+nz*nz)))
                for k in range(3):
                    color=(1-fy)*((1-fx)*tex[iy%th,ix%tw,k]+fx*tex[iy%th,(ix+1)%tw,k])+fy*((1-fx)*tex[(iy+1)%th,ix%tw,k]+fx*tex[(iy+1)%th,(ix+1)%tw,k]); out[y,x,k]=min(255,max(0,int(color*light+.5)))
                out[y,x,3]=255
    return out

def bake(model,source,config,out,ss=2):
    out=Path(out); out.mkdir(parents=True,exist_ok=True)
    if any((out/n).exists() for n in ['manifest.json','vat.rgba16f.gz','impostor-atlas.png','monk-color.jpg','uv.f32le','indices.u16le']): raise ValueError('Output already contains assets; use a fresh directory')
    clips=config['clips']; names=[c['name'] for c in clips]
    if names!=['idle','walk','bow','sit'] or [c['frames'] for c in clips]!=[16,24,34,12] or [c['atlas_frames'] for c in clips]!=[8,12,8,4]: raise ValueError('V6.7.28 renderer requires legacy 4-clip layout; update renderer before changing it')
    if len(model.pos)>1536: raise ValueError('Legacy shader allows <=1536 vertices (3 rows of 1024 texels)')
    tex=np.array(Image.open(io.BytesIO(model.image)).convert('RGB')); vat=np.zeros((86,3072,4),dtype='<f2'); atlas=Image.new('RGBA',(3072,1536)); records=[]; start=0; col=0; clipping=[]
    # Configured in-place translation is removed before both VAT and atlas sampling.
    def pose(c,phase):
        t=c.get('start_seconds',0)+c['seconds']*phase; p,n=model.pose(c['source'],t)
        p=p-np.array(c.get('root_velocity',[0,0,0]))*(t-c.get('start_seconds',0)); p=(p-np.array(config.get('origin',[0,0,0])))*config.get('scale',1)
        if not np.isfinite(p).all() or not np.isfinite(n).all() or abs(p).max()>65504: raise ValueError('Invalid pose')
        return p,n
    for c in clips:
        nframes=c['frames']; end=c.get('start_seconds',0)+c['seconds']
        if c['source'] not in model.clips or c['seconds']<=0 or end>model.duration(c['source'])+1e-4: raise ValueError('Clip name or time range invalid: '+c['name'])
        for f in range(nframes):
            p,n=pose(c,f/nframes); vat[start+f,:2*len(p):2,:3]=p; vat[start+f,1:2*len(p):2,:3]=n
        records.append({'name':c['name'],'source':c['source'],'start':start,'frames':nframes,'seconds':c['seconds'],'source_start_seconds':c.get('start_seconds',0),'root_velocity':c.get('root_velocity',[0,0,0])}); start+=nframes
        for f in range(c['atlas_frames']):
            p,n=pose(c,f/c['atlas_frames'])
            for ei,deg in enumerate(config['elevation_degrees']):
                phi=math.radians(deg)
                for ai in range(8):
                    theta=math.pi*ai/4; right=np.array([math.cos(theta),0,-math.sin(theta)]); up=np.array([-math.sin(theta)*math.sin(phi),math.cos(phi),-math.cos(theta)*math.sin(phi)]); view=np.cross(right,up)
                    xy=np.column_stack((48+75*(p@right),84-75*(p@up))); z=p@view
                    if xy.min()<0 or xy.max()>96: clipping.append([c['name'],f,ai,deg])
                    im=Image.fromarray(raster(xy*ss,z,model.uv,n,model.idx,tex,96*ss),'RGBA')
                    if ss>1: im=im.resize((96,96),Image.Resampling.BOX)
                    atlas.paste(im,((col+f)*96,(ei*8+ai)*96))
        col+=c['atlas_frames']; print('Baked',c['name'],flush=True)
    (out/'vat.rgba16f.gz').write_bytes(gzip.compress(vat.tobytes(),compresslevel=6,mtime=0)); (out/'uv.f32le').write_bytes(model.uv.astype('<f4').tobytes()); (out/'indices.u16le').write_bytes(model.idx.astype('<u2').tobytes()); (out/'monk-color.jpg').write_bytes(model.image); atlas.save(out/'impostor-atlas.png')
    manifest={'source':str(Path(source).name),'source_sha256':sha(source),'triangles':len(model.idx)//3,'vertices':len(model.pos),'indices':len(model.idx),'vat':{'width':1024,'height':258,'format':'RGBA16F little-endian','rows_per_frame':3,'frames':86,'layout':'two texels per vertex (position, normal)','clips':records},'atlas':{'width':3072,'height':1536,'cell':96,'columns':32,'rows':16,'azimuths':8,'elevations':2,'elevation_degrees':config['elevation_degrees'],'clip_columns':[8,12,8,4],'pixels_per_model_unit':75,'ground_anchor':[48,84],'cells_with_projected_vertices_outside_cell':clipping},'files':{p.name:{'bytes':p.stat().st_size,'sha256':sha(p)} for p in sorted(out.iterdir()) if p.is_file() and p.name in ['vat.rgba16f.gz','uv.f32le','indices.u16le','monk-color.jpg','impostor-atlas.png']}}
    (out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8'); print('Done; atlas potentially clipped cells:',len(clipping))

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__); ap.add_argument('glb'); ap.add_argument('--config',default=str(Path(__file__).with_name('monk-bake-config.json'))); ap.add_argument('--out'); ap.add_argument('--list-clips',action='store_true'); ap.add_argument('--supersampling',type=int,choices=[1,2,3],default=2); args=ap.parse_args(); model=Model(args.glb)
    if args.list_clips:
        for name in model.clips: print(f'{model.duration(name):.6f}s  {name}')
    else:
        if not args.out: ap.error('--out is required for baking')
        bake(model,args.glb,json.loads(Path(args.config).read_text(encoding='utf8')),args.out,args.supersampling)
