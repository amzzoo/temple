"""blender -b --factory-startup --python lods.py -- <fixed .blend | obj folder> <name> <out folder> [texture folder that replaces the base colour]
Three levels for the web: near 28k faces / 2K, mid 8k / 1K, far 1.5k / 512 (base colour only). Mid and far get new UVs and baked maps. Faces +Z, feet centred on the origin, height 1, plain GLB."""
import bpy,sys,pathlib,json,struct,collections
import numpy as np
from mathutils import Matrix
a=sys.argv[sys.argv.index('--')+1:];src,name,out=pathlib.Path(a[0]).resolve(),a[1],pathlib.Path(a[2]).resolve();out.mkdir(exist_ok=True,parents=True)
if src.suffix=='.blend': bpy.ops.wm.open_mainfile(filepath=str(src))
else:
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.wm.obj_import(filepath=str(next(src.rglob('*.obj'))),forward_axis='NEGATIVE_Z',up_axis='Y')
    m=bpy.context.selected_objects[0];mt=bpy.data.materials.new('body');mt.use_nodes=True;nt=mt.node_tree;pb=nt.nodes['Principled BSDF']
    def tex(k,cs='sRGB'):
        n=nt.nodes.new('ShaderNodeTexImage');n.image=bpy.data.images.load(str(next(src.rglob('*%s*'%k))));n.image.colorspace_settings.name=cs;return n
    nt.links.new(tex('basecolor').outputs[0],pb.inputs['Base Color']);nt.links.new(tex('roughness','Non-Color').outputs[0],pb.inputs['Roughness']);nt.links.new(tex('metallic','Non-Color').outputs[0],pb.inputs['Metallic'])
    nn=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(tex('normal','Non-Color').outputs[0],nn.inputs['Color']);nt.links.new(nn.outputs[0],pb.inputs['Normal']);m.data.materials.clear();m.data.materials.append(mt)
shoes={o.name[6:]:o for o in bpy.data.objects if o.name.startswith('shoes-')}                     # made for each level, not simplified
m=max((o for o in bpy.data.objects if o.type=='MESH'),key=lambda o:len(o.data.polygons));arm=next((o for o in bpy.data.objects if o.type=='ARMATURE'),None)
for o in list(bpy.data.objects):
    if o not in(m,arm,*shoes.values()): bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='DESELECT');root=arm or m
bpy.context.view_layer.update();P=np.array([o.matrix_world@v.co for o in(m,*shoes.values()) for v in o.data.vertices]);lo,hi=P.min(0),P.max(0)
ft=P[P[:,2]<lo[2]+.05*(hi[2]-lo[2])]                                       # centre on the feet, not on the arms or robe
c=(ft.min(0)+ft.max(0))/2;c[1]=(lo[1]+hi[1])/2
root.matrix_world=Matrix.Scale(1/(hi[2]-lo[2]),4)@Matrix.Rotation(-np.pi/2,4,'Z')@Matrix.Translation((-c[0],-c[1],-lo[2]))@root.matrix_world
for o in(m,arm,*shoes.values()):
    if o: o.select_set(True)
bpy.context.view_layer.objects.active=root;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);[o.select_set(False) for o in shoes.values()];bpy.context.view_layer.update()
import bmesh,math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
def prune():                                                                # drop the inner side of thick cloth: faces no eye level or higher view can reach
    b=bmesh.new();b.from_mesh(m.data);b.faces.ensure_lookup_table();T=BVHTree.FromBMesh(b);n=len(b.faces)
    D=[]
    for i in range(160):
        z=1-2*(i+.5)/160
        if z>-.45: a=i*2.399963;s=math.sqrt(1-z*z);D.append(Vector((s*math.cos(a),s*math.sin(a),z)))
    D=[D[i] for i in np.random.default_rng(1).permutation(len(D))];seen=[False]*n
    for f in b.faces:
        c=f.calc_center_median();k=f.normal
        o=c+k*2e-4
        seen[f.index]=any(d.dot(k)>.05 and T.ray_cast(o,d)[0] is None for d in D)
    grow=[f.index for f in b.faces if not seen[f.index] and any(seen[x.index] for v in f.verts for x in v.link_faces)]   # one ring of margin
    for i in grow: seen[i]=True
    bmesh.ops.delete(b,geom=[f for f in b.faces if not seen[f.index]],context='FACES')
    b.to_mesh(m.data);m.data.update();print('pruned inner faces',n-len(b.faces),'left',len(b.faces));b.free()
def unflip(T,N):                                                            # faces turned over by the simplifier
    b=bmesh.new();b.from_mesh(m.data);b.normal_update();bad=[]
    for f in b.faces:
        q=T.find_nearest(f.calc_center_median())
        if q[0] is not None and N[q[2]].dot(f.normal)<-.2: bad.append(f)
    bmesh.ops.reverse_faces(b,faces=bad);b.to_mesh(m.data);m.data.update();print('unflipped',len(bad));b.free()
prune()
g=m.vertex_groups.new(name='_keep')                                         # 0 = keep detail, 1 = free to simplify
keep=[];Q=np.array([m.matrix_world@v.co for v in m.data.vertices])
for i,q in enumerate(Q):
    hd=np.clip((q[2]-.80)/.05,0,1);fr=np.clip((.02-q[1])/.03,0,1)            # head, front of the head; faded so no crease at the chin
    # head, hands, and the shoulders and armpits that fold when the arm comes down
    keep.append(float(min(1-hd*(.68+.22*fr),.3 if abs(q[0])>.36 else .35 if .05<abs(q[0])<.17 and q[2]>.66 else 1)));g.add([i],keep[-1],'REPLACE')
mt=m.data.materials[0]
im=next(l.from_node.image for l in mt.node_tree.links if l.to_socket.name=='Base Color');px=np.empty(im.size[0]*im.size[1]*4,np.float32);im.pixels.foreach_get(px);px=px.reshape(im.size[1],im.size[0],4)
vc=np.zeros((len(Q),3))                                                     # a loose scarf over a skirt: keep both dense there or the skirt pokes through
for l,d in zip(m.data.loops,m.data.uv_layers[0].data): vc[l.vertex_index]=px[min(int(d.uv[1]%1*im.size[1]),im.size[1]-1),min(int(d.uv[0]%1*im.size[0]),im.size[0]-1),:3]
blue=[i for i in np.nonzero((vc[:,2]>vc[:,0]+.12)&(Q[:,2]<.8)&(abs(Q[:,0])<.12))[0]]
if len(blue)>400:
    from mathutils.kdtree import KDTree
    kd=KDTree(len(blue));[kd.insert(Q[i],k) for k,i in enumerate(blue)];kd.balance()
    near=[i for i,q in enumerate(Q) if q[2]<.8 and kd.find(q)[2]<.014]
    print('scarf zone vertices',len(near))
else: near=[i for i,q in enumerate(Q) if q[2]<.2]                             # hems and shoes
full=m.data.copy()                                                          # near level: head and hands only
def join(o,k):                                                              # add a copy of the shoes of this level to o
    c=k.copy();c.data=k.data.copy();sc=bpy.context.scene;sc.collection.objects.link(c)
    with bpy.context.temp_override(object=o,active_object=o,selected_objects=[o,c],selected_editable_objects=[o,c]): bpy.ops.object.join()
for i in range(len(Q)): g.add([i],keep[i]*(.3 if Q[i][2]>.8 else 1),'REPLACE')
for i in near: g.add([i],min(keep[i],.4 if len(blue)>400 else .7),'REPLACE')
m.data.update();dfar=m.data.copy()                                         # far: more for the head, less for the hem
for i in range(len(Q)): g.add([i],keep[i],'REPLACE')
for i in near: g.add([i],min(keep[i],.4),'REPLACE')
m.data.update();HT=BVHTree.FromPolygons([v.co for v in full.vertices],[p.vertices[:] for p in full.polygons]);HN=[p.normal.copy() for p in full.polygons];dense=m.data.copy()                                         # mid and far: the scarf zone as well
hi=bpy.data.objects.new('hi',full.copy());bpy.context.scene.collection.objects.link(hi);hi.matrix_world=m.matrix_world.copy();hi.hide_render=True
if shoes: join(hi,shoes['near'])
for p in hi.data.polygons: p.use_smooth=True
em=bpy.data.materials.new('em');em.use_nodes=True;en=em.node_tree;e=en.nodes.new('ShaderNodeEmission');ti=en.nodes.new('ShaderNodeTexImage')
ti.image=next(l.from_node.image for l in mt.node_tree.links if l.to_socket.name=='Base Color');en.links.new(ti.outputs[0],e.inputs[0]);en.links.new(e.outputs[0],en.nodes['Material Output'].inputs[0])
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=8;sc.render.threads_mode='FIXED';sc.render.threads=6
def fill(im,S,kind):                                                       # texels whose ray missed: take the colour around them
    a=np.empty(S*S*4,np.float32);im.pixels.foreach_get(a);a=a.reshape(S,S,4);w=(a[...,:3].max(2)>.004 if kind=='EMIT' else a[...,2]>.62).astype(np.float32)   # a normal facing away = the ray hit the back of a cloth
    lv=[(a[...,:3]*w[...,None],w)]
    while lv[-1][1].shape[0]>1:
        c,q=lv[-1];s=c.shape[0]//2;c=c.reshape(s,2,s,2,3).sum((1,3));q=q.reshape(s,2,s,2).sum((1,3));d=np.maximum(q,1e-6);lv.append((c/d[...,None]*(q>0)[...,None],(q>0).astype(np.float32)))
    o=lv[-1][0]
    for c,q in lv[-2::-1]: o=np.where(q[...,None]>0,c,o.repeat(2,0).repeat(2,1))
    print('filled',kind,int((w==0).sum()));a[...,:3]=o;a[...,3]=1;im.pixels.foreach_set(a.ravel());im.update()
def bake(lv,S):                                                            # new UVs, colour and normals taken from the full mesh
    me=m.data
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    me.uv_layers.new(name='UVMap');bpy.ops.object.select_all(action='DESELECT');m.select_set(True);bpy.context.view_layer.objects.active=m
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=np.radians(66),island_margin=.004,area_weight=.3)
    bpy.ops.object.mode_set(mode='OBJECT')
    q=np.array([m.matrix_world@v.co for v in me.vertices]);uv=me.uv_layers[0].data
    n=bpy.data.materials.new('body-'+lv);n.use_nodes=True;T=n.node_tree;pb=T.nodes['Principled BSDF'];pb.inputs['Roughness'].default_value=.8;pb.inputs['Metallic'].default_value=0
    me.materials.clear();me.materials.append(n);hi.hide_render=False;hi.select_set(True)
    for kind in(('EMIT','NORMAL') if lv=='mid' else ('EMIT',)):
        im=bpy.data.images.new('%s_%s'%(lv,kind.lower()),S,S);im.colorspace_settings.name='sRGB' if kind=='EMIT' else 'Non-Color'
        x=T.nodes.new('ShaderNodeTexImage');x.image=im;T.nodes.active=x;hi.data.materials.clear();hi.data.materials.append(em if kind=='EMIT' else mt)
        bpy.ops.object.bake(type=kind,use_selected_to_active=True,cage_extrusion=.008 if lv=='mid' else .034,max_ray_distance=.05 if lv=='mid' else .09,margin=6)
        if kind=='EMIT': T.links.new(x.outputs[0],pb.inputs['Base Color'])
        else:
            nm=T.nodes.new('ShaderNodeNormalMap');T.links.new(x.outputs[0],nm.inputs['Color']);T.links.new(nm.outputs[0],pb.inputs['Normal'])
        fill(im,S,kind);im.pack()
    hi.select_set(False);hi.hide_render=True
    if arm: arm.select_set(True)
for lv,(N,S) in {'near':(28000,2048),'mid':(8000,1024),'far':(1500,512)}.items():
    m.data={'near':full,'mid':dense,'far':dfar}[lv].copy();md=m.modifiers.new('d','DECIMATE');md.ratio=min(1,(N-(len(shoes[lv].data.polygons) if shoes else 0))/len(full.polygons));md.vertex_group='_keep';md.vertex_group_factor=1.;md.use_collapse_triangulate=True
    while m.modifiers[0]!=md: bpy.ops.object.modifier_move_up({'object':m},modifier='d') if False else m.modifiers.move(len(m.modifiers)-1,0)
    bpy.context.view_layer.objects.active=m
    with bpy.context.temp_override(object=m,active_object=m): bpy.ops.object.modifier_apply(modifier='d')
    if arm:
        with bpy.context.temp_override(object=m,active_object=m):
            k=[x for x in m.vertex_groups if x.name!='_keep']
            for v in m.data.vertices:
                w=sorted(((e.weight,e.group) for e in v.groups if e.group!=g.index),reverse=True);s=sum(x[0] for x in w[:4]) or 1
                for j,(x,h) in enumerate(w):
                    if j<4: m.vertex_groups[h].add([v.index],x/s,'REPLACE')
                    else: m.vertex_groups[h].remove([v.index])
    unflip(HT,HN)
    for p in m.data.polygons: p.use_smooth=True
    m.data.set_sharp_from_angle(angle=math.radians(50))                       # averaged normals over a folded hem turn black
    if lv!='near':                                                          # the face stays smooth
        for ed in m.data.edges:
            if ed.use_edge_sharp and min((m.matrix_world@m.data.vertices[k].co).z for k in ed.vertices)>.845: ed.use_edge_sharp=False
    if shoes: join(m,shoes[lv])
    if lv!='near': bake(lv,S)
    f=out/f'{name}-{lv}.glb'
    bpy.ops.export_scene.gltf(filepath=str(f),export_format='GLB',use_selection=True,export_image_format='JPEG',export_jpeg_quality=86,export_animations=False,export_yup=True,export_def_bones=False,export_vertex_color='NONE',export_attributes=False)
    b=f.read_bytes();j=json.loads(b[20:20+struct.unpack('<I',b[12:16])[0]]);pr=j['meshes'][0]['primitives'];A=j['accessors']
    q=np.array([m.matrix_world@v.co for v in m.data.vertices])
    print('LOD',lv,'faces',sum(A[p['indices']]['count'] for p in pr)//3,'gltf verts',sum(A[p['attributes']['POSITION']]['count'] for p in pr),'head verts',int((q[:,2]>.84).sum()),'KB',len(b)//1024,'images',len(j.get('images',[])),'bones',[len(s['joints']) for s in j.get('skins',[])],'attrs',sorted(pr[0]['attributes']),'min',np.round(A[pr[0]['attributes']['POSITION']]['min'],3),'max',np.round(A[pr[0]['attributes']['POSITION']]['max'],3),'ext',j.get('extensionsRequired'))
