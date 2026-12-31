"""blender -b --factory-startup --python fix_hands.py -- <rigged fbx> <texture folder> <out.blend>
Cut the fused fingers of the #785 attendant apart, close the cuts, clean the finger weights. Geometry elsewhere is untouched."""
import bpy,sys,pathlib,math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
fbx,texd,out=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.fbx(filepath=fbx)
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE');m=next(o for o in bpy.data.objects if o.type=='MESH')
bpy.context.view_layer.update()
old=m.copy();old.data=m.data.copy();old.name='orig'          # source for UVs and weights
nv0=len(m.data.vertices)
B={b.name.split(':')[-1]:b for b in arm.pose.bones};W=lambda n:arm.matrix_world@B[n].head
Mi=m.matrix_world.inverted();tree=BVHTree.FromPolygons([m.matrix_world@v.co for v in m.data.vertices],[p.vertices[:] for p in m.data.polygons])
F=('Index','Middle','Ring','Pinky');cut=[];line={};up=Vector((0,0,1))
def at(f,s,y):                                               # point of a finger's bone chain at arm coordinate y
    P=[W(s+'Hand%s%d'%(f,k)) for k in(1,2,3,4)]
    for a,b in zip(P,P[1:]):
        if min(a.y,b.y)<=y<=max(a.y,b.y): return a.lerp(b,(y-a.y)/(b.y-a.y))
    return P[-1] if abs(y)>abs(P[-1].y) else P[0]
for s in('Left','Right'):
    sg=1 if s=='Left' else -1
    for a,b in zip(F,F[1:]):
        web=max(sg*W(s+'Hand'+f+'1').lerp(W(s+'Hand'+f+'2'),.5).y for f in(a,b))
        tip=max(sg*W(s+'Hand'+f+'4').y for f in(a,b))+.012
        ys=np.linspace(web,tip,9);cen=[]
        for y in ys:
            p,q=at(a,s,sg*y),at(b,s,sg*y);best=None
            for t in np.linspace(.2,.8,25):
                c=p.lerp(q,t);c.y=sg*y
                u=tree.ray_cast(c+up*.03,-up,.06);d=tree.ray_cast(c-up*.03,up,.06)
                th=(u[0].z-d[0].z) if u[0] and d[0] else 0
                k=(max(th,0)+.004*abs(t-.5),c.x)             # thinnest place between the two fingers
                if best is None or k<best: best=k
            cen.append((best[1],sg*y,(p.z+q.z)/2))
        x=np.array([c[0] for c in cen]);co=np.polyfit(ys,x,2);x=np.polyval(co,ys);line[s,a]=(co,web)
        V=[];n=len(ys)
        for i in range(n):
            w=.0004+(.0022-.0004)*i/(n-1)
            for dx in(-w/2,w/2):
                for dz in(-.03,.03): V.append((x[i]+dx,cen[i][1],cen[i][2]+dz))
        Q=[];q=lambda i,j:4*i+j
        for i in range(n-1): Q+=[(q(i,0),q(i+1,0),q(i+1,1),q(i,1)),(q(i,2),q(i,3),q(i+1,3),q(i+1,2)),(q(i,0),q(i,2),q(i+1,2),q(i+1,0)),(q(i,1),q(i+1,1),q(i+1,3),q(i,3))]
        Q+=[(0,1,3,2),(q(n-1,0),q(n-1,2),q(n-1,3),q(n-1,1))]
        me=bpy.data.meshes.new('w');me.from_pydata(V,[],Q);import bmesh;bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
        o=bpy.data.objects.new('wedge',me);bpy.context.collection.objects.link(o);cut.append(o)
        print(s,a,b,'web',round(web,4),'tip',round(tip,4),'x',x.round(4)[[0,4,8]])
o0=set(tuple(np.round(v.co,6)) for v in m.data.vertices)
col=bpy.data.collections.new('cut');[col.objects.link(o) for o in cut]
for x in m.modifiers: x.show_viewport=False
md=m.modifiers.new('cut','BOOLEAN');md.operand_type='COLLECTION';md.collection=col;md.solver='EXACT';md.operation='DIFFERENCE';md.use_hole_tolerant=True
bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();nm=bpy.data.meshes.new_from_object(m.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)
m.modifiers.remove(md);m.data=nm;[bpy.data.objects.remove(o) for o in cut]
for x in m.modifiers: x.show_viewport=True
print('verts',nv0,'->',len(nm.vertices),'faces',len(old.data.polygons),'->',len(nm.polygons),'groups',len(m.vertex_groups))
# new faces: flat skin colour from the nearest original surface. new vertices: weights from the nearest original one.
new=np.array([tuple(np.round(v.co,6)) not in o0 for v in nm.vertices]);uv=nm.uv_layers[0].data;ouv=old.data.uv_layers[0].data
from mathutils.kdtree import KDTree
kd=KDTree(nv0);[kd.insert(v.co,v.index) for v in old.data.vertices];kd.balance()
vuv={}
for p in old.data.polygons:
    for li,vi in zip(p.loop_indices,p.vertices): vuv.setdefault(vi,ouv[li].uv[:])
names=[g.name for g in m.vertex_groups]
handtex=bpy.data.images.load(str(next(pathlib.Path(texd).rglob('*basecolor*')).resolve()));px=np.array(handtex.pixels[:],dtype=np.float32).reshape(handtex.size[1],handtex.size[0],4)
fixed=0
for p in nm.polygons:
    us=np.array([uv[l].uv[:] for l in p.loop_indices]);isnew=all(new[v] for v in p.vertices)
    if isnew or np.ptp(us,axis=0).max()>.05 and any(new[v] for v in p.vertices) or np.abs(us).sum()==0:
        c=sum((nm.vertices[v].co for v in p.vertices),Vector())/len(p.vertices)
        best=max(kd.find_n(c,40),key=lambda r:px[int(vuv[r[1]][1]*(px.shape[0]-1)),int(vuv[r[1]][0]*(px.shape[1]-1)),:3].sum()-30*r[2])
        for l in p.loop_indices: uv[l].uv=vuv[best[1]]
        fixed+=1
print('new verts',int(new.sum()),'recoloured faces',fixed)
gi={g.name.split(':')[-1]:g for g in m.vertex_groups}
for v in nm.vertices:
    c=m.matrix_world@v.co
    if new[v.index]:
        for g in list(v.groups): m.vertex_groups[g.group].remove([v.index])
        for g in old.data.vertices[kd.find(v.co)[1]].groups: m.vertex_groups[g.group].add([v.index],g.weight,'REPLACE')
    s='Left' if c.y>0 else 'Right'
    if abs(c.y)<abs(W(s+'HandIndex1').y)*.97: continue
    f=next((a for a in F[:3] if c.x>np.polyval(line[s,a][0],abs(c.y))),'Pinky')   # which side of the cuts
    k1,k2=W(s+'Hand'+f+'1'),W(s+'Hand'+f+'2')
    i=F.index(f)
    if abs(c.y)<min(line[s,g][1] for g in F[max(i-1,0):i+1] if (s,g) in line)-1e-4: continue
    thumb=sum(g.weight for g in v.groups if 'Thumb' in names[g.group])
    if thumb>.5: continue
    mv=0
    for g in list(v.groups):
        n=names[g.group]
        if 'Hand' in n and any(o in n for o in F+('Thumb',)) and f not in n: mv+=g.weight;m.vertex_groups[g.group].remove([v.index])
    if mv:                                                  # give the stray weight to the right finger, same joint
        t=abs(c.y);k=max([1]+[j for j in(1,2,3) if t>=abs(W(s+'Hand%s%d'%(f,j)).y)]);gi[s+'Hand%s%d'%(f,k)].add([v.index],mv,'ADD')
b=bmesh.new();b.from_mesh(nm);print('nonmanifold',sum(not e.is_manifold for e in b.edges))
bpy.data.objects.remove(old)
mt=bpy.data.materials.new('body');mt.use_nodes=True;nt=mt.node_tree;pb=nt.nodes['Principled BSDF']
def tex(k,cs='sRGB'):
    n=nt.nodes.new('ShaderNodeTexImage');n.image=bpy.data.images.load(str(next(pathlib.Path(texd).rglob('*%s*'%k)).resolve()));n.image.colorspace_settings.name=cs;return n
nt.links.new(tex('basecolor').outputs[0],pb.inputs['Base Color']);nt.links.new(tex('roughness','Non-Color').outputs[0],pb.inputs['Roughness']);nt.links.new(tex('metallic','Non-Color').outputs[0],pb.inputs['Metallic'])
nn=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(tex('normal','Non-Color').outputs[0],nn.inputs['Color']);nt.links.new(nn.outputs[0],pb.inputs['Normal'])
nm.materials.clear();nm.materials.append(mt);bpy.data.images.remove(handtex)
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(pathlib.Path(out).resolve()))
