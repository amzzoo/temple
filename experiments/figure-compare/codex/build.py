"""Blender 4.5. Run paint.py first. All dimensions before final normalization are metres.
Coordinates below are glTF X (the king's left), Y (up), Z (toward the viewer).
"""
import bpy
from math import pi, cos, sin, atan2, sqrt
from mathutils import Vector as V
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
P=[]; F=[]; UV=[]; smooth=[]; counts=Counter()
def vert(p):
    P.append(tuple(p))
    return len(P)-1
def face(ids,t,uv=None,soft=True):
    if uv is None: uv=[(0,0),(1,0),(1,1),(0,1)][:len(ids)]
    def at(u,v):
        if t==11: v=.54+v*.45
        if t==16: v=.495*v
        cell=11 if t==16 else t
        return ((256*(cell%4)+5+246*u)/1024,1-(256*(cell//4)+5+246*(1-v))/1024)
    F.append(ids); UV.extend(at(*p) for p in uv); smooth.append(soft)
    counts[part]+=len(ids)-2
def cap(row,t,reverse=False):
    n=len(row)
    order=list(range(n))[::-1] if reverse else list(range(n))
    face([row[i] for i in order],t,[(.5+.49*sin(2*pi*i/n),.5+.49*cos(2*pi*i/n)) for i in order],False)
def rings(rows,n,t,repeat=2,ends=False,soft=True,phase=0,band=False):
    # Each row has (height, x radius, depth, x, z). The first seam is on the side.
    loop=[]
    for k,(y,w,r,x,z) in enumerate(rows):
        row=[vert((x+w*sin(a),y,z+r*cos(a))) for a in [phase+2*pi*i/n-pi/2 for i in range(n)]]
        if k:
            for i in range(n):
                j=(i+1)%n; u=(i*repeat%n)/n; b=u+repeat/n
                v,h=(0,1) if band else ((k-1)/(len(rows)-1),k/(len(rows)-1))
                face([loop[i],loop[j],row[j],row[i]],t[k-1] if isinstance(t,list) else t,[(u,v),(b,v),(b,h),(u,h)],soft)
        elif ends: cap(row,t[0] if isinstance(t,list) else t,True)
        loop=row
    if ends: cap(row,t[-1] if isinstance(t,list) else t)
def lathe(x,z,ys,n,t,**kw):
    rings([(y,r,r,x,z) for y,r in ys],n,t,**kw)
def tube(path,n,t,ends=True,soft=True,repeat=2,band=False,axis=(0,0,1)):
    # Parallel sections swept along a limb, with a seam away from the viewer.
    C=[V(p[:3]) for p in path]; first=C[-1]-C[0]; loop=[]
    for k,p in enumerate(path):
        a=(C[min(k+1,len(C)-1)]-C[max(k-1,0)]).normalized()
        x=a.cross(V(axis)).normalized(); z=x.cross(a)
        row=[vert(C[k]+x*(sin(q)*p[3])+z*(cos(q)*p[-1])) for q in [2*pi*i/n-pi/2 for i in range(n)]]
        if k:
            v,h=(0,1) if band else ((k-1)/(len(C)-1),k/(len(C)-1))
            for i in range(n):
                j=(i+1)%n; u=(i*repeat%n)/n; b=u+repeat/n
                face([loop[i],loop[j],row[j],row[i]],t[k-1] if isinstance(t,list) else t,[(u,v),(b,v),(b,h),(u,h)],soft)
        elif ends: cap(row,t[0] if isinstance(t,list) else t,True)
        loop=row
    if ends: cap(row,t[-1] if isinstance(t,list) else t)
def shield(x,y,z,w,h,depth,t,n=10,tilt=0):
    # Convex embossed disc. Double sided for small metal details.
    mid=vert((x,y,z+depth))
    ring=[(sin(i*2*pi/n),cos(i*2*pi/n)) for i in range(n)]
    ids=[vert((x+u*w,y+v*h,z-tilt*u*w)) for u,v in ring]
    uv=[(.5+.5*u,.5+.5*v) for u,v in ring]
    for i in range(n):face([mid,ids[i],ids[i-1]],t,[(.5,.5),uv[i],uv[i-1]])
def ribbon(path,t):
    for i,(x,y,z,dx,dy,dz) in enumerate(path):
        a,b=[vert((x+k*dx,y+k*dy,z+k*dz)) for k in (-1,1)]
        if i: face([c,d,b,a],t,[(0,0),(1,0),(1,1),(0,1)])
        c,d=a,b
part='portrait'
# Front of head. A short bridge and projecting nose, defined jaw and cheekbones.
# v measured from top of painted face. Each section shares vertices at its temples.
head=[(252,.038,.057,.046,.002),(227,.075,.089,.076,.004),
      (185,.095,.103,.094,.005),(153,.101,.105,.103,.027),
      (139,.105,.105,.103,.025),(115,.105,.100,.106,.013),
      (93,.108,.110,.105,.004),(55,.104,.095,.102,0),(14,.077,.065,.073,0)]
us=[-1,-.83,-.57,-.31,-.135,0,.135,.31,.57,.83,1]
for k,(v,w,f,b,nose) in enumerate(head):
    y=1.766-.001*v
    row=[]
    for a in us:
        z=f*sqrt(1-a*a)+nose*(1 if a==0 else .26 if abs(a)<.14 else 0)
        if v==115 and .18<abs(a)<.8:z-=.004
        if v==139 and abs(a)==.57:z+=.006
        row.append(vert((a*w,y-.002*abs(a),z+.011)))
    row.extend(vert((w*cos(a*pi/5),y,.011-b*sin(a*pi/5))) for a in range(1,5))
    if k:
        for i in range(len(row)):
            j=(i+1)%len(row)
            if i<10:u,q,t=(us[i]+1)/2,(us[j]+1)/2,0
            else:u,q,t=(i-10)/5,(i-9)/5,12
            face([prev[i],prev[j],row[j],row[i]],t,[(u,last),(q,last),(q,1-v/256),(u,1-v/256)])
    else: cap(row,11,True)
    prev=row;last=1-v/256
cap(row,12)
lathe(0,0,[(1.445,.082),(1.60,.076)],8,11)
for s in [-1,1]:
    rings([(1.557,.014,.014,.102*s,.018),(1.608,.023,.025,.106*s,.017),(1.636,.015,.015,.104*s,.017)],6,11)
    shield(.111*s,1.564,.045,.021,.027,.006,5,8,s*.4)
part='diadem'
rings([(1.697,.113,.115,0,.005),(1.742,.117,.118,0,.005),(1.79,.072,.067,0,.006)],12,[13,12],repeat=4,band=True)
for s in (0,-1,1):
    w,h=(.073,.174) if not s else (.055,.137)
    x,y,z=.09*s,1.722,.114 if not s else .063
    prev=None
    for v,b in [(0,.52),(.36,.79),(.64,1),(.84,.42),(1,.035)]:
        row=[vert((x+u*b*w*(1 if not s else .67)+v*.042*s,y+h*v,z-abs(u)*.014-u*b*w*s*.8-v*.013)) for u in (-1,0,1)]
        if prev:
            for i in range(2):face([prev[i],prev[i+1],row[i+1],row[i]],1,[(i/2,last),(.5+i/2,last),(.5+i/2,v),(i/2,v)])
        prev=row;last=v
shield(0,1.728,.129,.031,.026,.012,5)
part='armour'
rings([(.886,.173,.127,0,0),(1.055,.162,.118,0,0),(1.245,.212,.142,0,.004),
       (1.362,.244,.14,0,0),(1.435,.216,.113,0,-.01),(1.482,.093,.091,0,0)],12,[6,2,6,6,10],band=True)
lathe(0,0,[(1.455,.135),(1.50,.099),(1.51,.089)],12,[3,13],band=True)
for s in (-1,1):
    shield(.105*s,1.334,.137,.096,.097,.036,5,14,.42*s)
    # bell-shaped gilt shoulder pieces, with monster masks
    rings([(1.253,.12,.122,.269*s,.007),(1.318,.125,.134,.259*s,.003),
           (1.415,.104,.103,.225*s,-.01),(1.456,.054,.061,.217*s,-.021)],8,[15,2,3],band=True)
    shield(.283*s,1.347,.129,.083,.082,.026,4,10,.52*s)
part='waist'
rings([(1.005,.183,.142,0,.009),(1.04,.19,.15,0,.006),(1.127,.185,.15,0,.003),(1.151,.18,.142,0,.002)],12,[3,13,3],repeat=4,band=True)
shield(0,1.08,.16,.1,.086,.034,4,12)
rings([(.555,.307,.202,0,-.022),(.604,.301,.207,0,-.019),(.695,.282,.196,0,-.015),
       (.91,.231,.167,0,-.008),(1.046,.176,.131,0,0)],12,[15,13,2,2],repeat=4,band=True)
for s in (-1,1):
    ribbon([(.118*s,1.021,.112,.041,0,-s*.03),(.15*s,.89,.128,.046,0,-s*.03),(.185*s,.714,.146,.057,0,-s*.037),(.21*s,.565,.15,.064,0,-s*.042)],13)
ribbon([(0,1.027,.17,.082,0,0),(0,.86,.184,.095,0,0),(0,.645,.204,.101,0,0),(0,.533,.216,.09,0,0)],15)
shield(0,.785,.211,.072,.084,.017,5,10)
part='legs'
for s in (-1,1):
    rings([(.269,.058,.054,.177*s,.006),(.348,.108,.1,.17*s,.013),(.47,.119,.1,.158*s,.042),(.652,.112,.111,.132*s,.008)],8,7)
    rings([(.083,.065,.066,.19*s,.022),(.161,.058,.062,.185*s,.01),(.294,.077,.071,.176*s,.009),(.323,.082,.078,.176*s,.012)],8,[3,10,13],band=True)
    rings([(0,.086,.147,.214*s,.083),(.034,.092,.153,.214*s,.083),(.087,.083,.154,.214*s,.088),
           (.14,.067,.078,.19*s,.029)],8,[12,3,3],ends=True)
    shield(.246*s,.088,.237,.055,.046,.012,5,8,s*.18)
part='arms'
for s in (-1,1):
    # pose elbow back and away from the lamellar skirt
    elbow=V((s*.322,1.058,.034))
    wrist=V((.428,1.187,.223)) if s==1 else V((-.407,1.266,.251))
    tube([(*elbow,.078),(.304*s,1.147,.015,.088),(.281*s,1.31,.003,.099)],8,[13,2],band=True,ends=False)
    path=[(*(elbow.lerp(wrist,a)),r) for a,r in [(0,.076),(.23,.093),(.80,.055),(1.055,.054)]]
    tube(path,8,[3,10,3],band=True,ends=False)
part='hands'
# Curled fingers and thumb on the left. The right palm supports the lotus pedestal.
rings([(1.148,.036,.038,.444,.269),(1.172,.057,.058,.444,.267),(1.243,.054,.057,.443,.267),(1.26,.03,.037,.444,.262)],8,16,ends=True)
tube([(.402,1.17,.274,.026),(.393,1.206,.302,.023),(.425,1.229,.323,.016)],4,11)
tube([(-.402,1.248,.229,.045,.039),(-.42,1.289,.293,.057,.029),(-.42,1.303,.355,.049,.021)],8,11,axis=(0,1,0))
for i in range(4):
    x=-.42+(i-1.5)*.023
    tube([(x,1.305,.347,.015,.016),(x+.002,1.33,.398+[0,.013,.019,.01][i],.011,.011)],4,11,axis=(0,1,0))
tube([(-.379,1.273,.278,.022),(-.35,1.305,.30,.019),(-.352,1.336,.327,.013)],4,11)
part='pagoda'
x,z=-.42,.334
lathe(x,z,[(1.313,.047),(1.339,.086),(1.369,.053)],6,[5,3],band=True,ends=True)
for i in range(3):
    y=1.369+.079*i; r=.056-.008*i
    lathe(x,z,[(y,r),(y+.05,r),(y+.048,r+.035),(y+.065,r+.035),(y+.085,r*.55)],4,[14,12,3,3],phase=pi/4,band=True,soft=False)
lathe(x,z,[(1.602,.025),(1.642,.038),(1.664,.014),(1.69,.021),(1.733,.001)],6,3)
part='trident'
x,z=.444,.269
lathe(x,z,[(0,.019),(.064,.018),(.071,.012),(1.681,.012),(1.702,.031),(1.733,.019)],6,[3,3,12,13,3],band=True,ends=True)
lathe(x,z,[(1.72,.016),(1.803,.031),(1.978,.001)],6,3,soft=False)
for s in [-1,1]:
    tube([(x,1.747,z,.014),(x+s*.069,1.788,z,.013),(x+s*.073,1.852,z,.012),(x+s*.061,1.907,z,.001)],4,3,soft=False,ends=False)
shield(x,1.74,z+.023,.035,.042,.01,5,8)
part='silk'
for s in [-1,1]:
    ribbon([(s*a,b,c,s*dx,dy,dz) for a,b,c,dx,dy,dz in [
        (.105,1.727,-.046,.014,0,.006),(.17,1.685,-.109,.016,.009,0),
        (.148,1.562,-.149,.021,.002,.008),(.227,1.495,-.197,.018,.009,0),
        (.284,1.591,-.249,.015,-.008,0),(.264,1.703,-.227,.02,0,.008),
        (.305,1.758,-.198,.01,-.012,.01),(.358,1.824,-.225,.004,-.006,.006)]],9)
    ribbon([(s*a,b,c,s*dx,dy,dz) for a,b,c,dx,dy,dz in [
        (.058,1.445,-.099,.044,0,.013),(.193,1.484,-.07,.024,.013,.057),
        (.331,1.455,-.067,.028,.039,.05),(.406,1.329,-.041,.04,.013,.027),
        (.382,1.143,-.061,.041,0,.013),(.341,1.027,-.105,.046,.017,.025),
        (.325,.921,-.23,.049,.016,0),(.395,.799,-.293,.051,.021,.023),
        (.411,.643,-.254,.042,.003,.042),(.344,.53,-.211,.045,.021,.016),
        (.341,.406,-.154,.049,0,-.026),(.453,.292,-.257,.022,.058,.018),
        (.561,.315,-.319,-.017,.038,.033),(.637,.381,-.287,-.018,.015,.009)]],8)
# One continuous hanging sash, passing behind the knees.
ribbon([(x,y,z,-x*.145,.045*(1-abs(x)*2.3),.013) for x,y,z in [(-.34,.978,-.132),(-.331,.698,-.223),(-.24,.463,-.246),(-.11,.38,-.247),(.12,.365,-.257),(.248,.45,-.23),(.333,.71,-.219),(.343,.978,-.136)]],8)
print('BUDGET',sum(counts.values()),dict(counts),flush=True)
scale=.999511719/max(p[1] for p in P)
mesh=bpy.data.meshes.new('Vaisravana')
# Center the two boot soles, excluding the spear butt and the asymmetric arms.
soles=[(x,z) for x,y,z in P if y==0 and abs(x)<.35]
cx,cz=[(min(a)+max(a))/2 for a in zip(*soles)]
mesh.from_pydata([((x-cx)*scale,-(z-cz)*scale,y*scale) for x,y,z in P],[],F)
mesh.update()
uv=mesh.uv_layers.new(name='Atlas')
for i,p in enumerate(uv.data):p.uv=UV[i]
for p,v in zip(mesh.polygons,smooth):p.use_smooth=v
ob=bpy.data.objects.new('Vaisravana',mesh)
bpy.context.collection.objects.link(ob)
mat=bpy.data.materials.new('Gilt and silk')
mat.use_nodes=True
nodes=mat.node_tree.nodes
shader=nodes.get('Principled BSDF')
image=nodes.new('ShaderNodeTexImage')
image.image=bpy.data.images.load(str(ROOT/'atlas.jpg'))
mat.node_tree.links.new(image.outputs['Color'],shader.inputs['Base Color'])
shader.inputs['Roughness'].default_value=.67
mat.use_backface_culling=False
mesh.materials.append(mat)
ob.select_set(True)
bpy.context.view_layer.objects.active=ob
# Small glTF writer. No Blender add-ons or NumPy. Split UV seams, retain smooth normals.
import struct, json
mesh.calc_loop_triangles()
def gl(v): return (v.x,v.z,-v.y)
records={}; idx=[]
for tri in mesh.loop_triangles:
    for i in tri.loops:
        p=gl(mesh.vertices[mesh.loops[i].vertex_index].co)
        n=gl(mesh.corner_normals[i].vector)
        u,v=uv.data[i].uv
        idx.append(records.setdefault((*p,*n,u,1-v),len(records)))
assert 0 < len(idx) <= 2100*3 and len(records)<65536
blob=bytearray(); views=[]
def view(data,**opt):
    while len(blob)%4: blob.append(0)
    views.append(dict(buffer=0,byteOffset=len(blob),byteLength=len(data),**opt))
    blob.extend(data)
    return len(views)-1
view(b''.join(struct.pack('<8f',*rec) for rec in records),byteStride=32,target=34962)
view(struct.pack('<%dH'%len(idx),*idx),target=34963)
view((ROOT/'atlas.jpg').read_bytes())
acc=[dict(bufferView=0,byteOffset=off,componentType=5126,count=len(records),type=t) for off,t in [(0,'VEC3'),(12,'VEC3'),(24,'VEC2')]]
for op in (min,max):acc[0][op.__name__]=[op(row[k] for row in records) for k in range(3)]
acc.append(dict(bufferView=1,componentType=5123,count=len(idx),type='SCALAR'))
doc=dict(asset=dict(version='2.0',generator='Blender / Codex, temple 698'),scene=0,scenes=[dict(nodes=[0])],
    nodes=[dict(name=ob.name,mesh=0)],meshes=[dict(primitives=[dict(attributes=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2),indices=3,material=0)])],
    materials=[dict(name=mat.name,doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=.06,roughnessFactor=.65))],
    textures=[dict(source=0)],images=[dict(bufferView=2,mimeType='image/jpeg')],
    buffers=[dict(byteLength=len(blob))],bufferViews=views,accessors=acc)
def chunk(data,kind,pad):
    data+=pad*((-len(data))%4)
    return struct.pack('<I4s',len(data),kind)+data
payload=chunk(json.dumps(doc,separators=(',',':')).encode(),b'JSON',b' ')+chunk(bytes(blob),b'BIN\x00',b'\x00')
(ROOT/'model.glb').write_bytes(struct.pack('<4sII',b'glTF',2,len(payload)+12)+payload)
print('GLB',len(payload)+12,'bytes',len(idx)//3,'triangles',len(records),'vertices',acc[0])
