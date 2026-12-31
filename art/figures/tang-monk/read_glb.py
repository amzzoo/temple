# 读一个 GLB：点、面、权重、骨头；pictures 把里面的贴图取出来，存成 near-basecolor.jpg、near-normal.jpg
import json, os, numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; N={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(f):
    b=open(f,'rb').read(); n=int.from_bytes(b[12:16],'little'); j=json.loads(b[20:20+n]); o=28+n
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; k=N[a['type']]; return np.frombuffer(b,CT[a['componentType']],a['count']*k,o+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)
    p=j['meshes'][0]['primitives'][0]; A=p['attributes']; s=j['skins'][0]; names=[j['nodes'][i]['name'].replace('mixamorig:','') for i in s['joints']]
    ib=acc(s['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1); J=np.linalg.inv(ib.astype(float))[:,:3,3]
    W=np.zeros((len(acc(A['POSITION'])),len(names))); 
    for c in range(4): np.add.at(W,(np.arange(len(W)),acc(A['JOINTS_0'])[:,c]),acc(A['WEIGHTS_0'])[:,c])
    return dict(V=acc(A['POSITION']).astype(float),N=acc(A['NORMAL']).astype(float),UV=acc(A['TEXCOORD_0']).astype(float),F=acc(p['indices']).reshape(-1,3).astype(int),W=W,names=names,J=J)
def pictures(f, folder):
    b = open(f, 'rb').read(); n = int.from_bytes(b[12:16], 'little'); j = json.loads(b[20:20 + n]); o = 28 + n; m = j['materials'][0]; os.makedirs(folder, exist_ok=True)
    for name, ref in (('basecolor', m['pbrMetallicRoughness']['baseColorTexture']), ('normal', m['normalTexture'])):
        v = j['bufferViews'][j['images'][j['textures'][ref['index']]['source']]['bufferView']]; s = o + v.get('byteOffset', 0)
        with open(os.path.join(folder, f'near-{name}.jpg'), 'wb') as g: g.write(b[s:s + v['byteLength']])
