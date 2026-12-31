"""blender -b --factory-startup --python lods.py -- <east|south|west> <near|mid|far> <输出夹>：hi_<名>.npz、hi_*_<名>.png → 减面、摊贴图、烘焙、配上 gear.py 的东西。改自 duowen-001/scripts/klods.py；看不到的里面先删掉。正面 +Z，脚底在 0，一尊 = 1。"""
import bpy,bmesh,sys,os,math,numpy as np;from mathutils import Vector as V,Matrix;from mathutils.bvhtree import BVHTree
sys.path.insert(0,os.getcwd());from gear import gear
KEY,lv,out=sys.argv[sys.argv.index('--')+1:][:3];WHO=dict(east='dhrtarastra',south='virudhaka',west='virupaksha')[KEY];out=os.path.abspath(out);os.makedirs(out,exist_ok=True);N,TX=dict(near=(20800,2048),mid=(6600,1024),far=(1100,512))[lv]
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;d=np.load(f'hi_{KEY}.npz');nm=open('names.txt').read().split()
def mesh(name): 
    me=bpy.data.meshes.new(name);me.from_pydata(d['v'].tolist(),[],d['f'].tolist());l=me.uv_layers.new(name='uv');l.data.foreach_set('uv',d['uv'].astype(np.float32).ravel());me.shade_smooth();o=bpy.data.objects.new(name,me);S.collection.objects.link(o);return o
hi=mesh('hi');lo=mesh(WHO)
def load(f,cs): i=bpy.data.images.load(os.path.abspath(f));i.colorspace_settings.name=cs;return i
m=bpy.data.materials.new('src');m.use_nodes=True;nt=m.node_tree;T={}
for k,f,cs in (('b',f'hi_base_{KEY}.png','sRGB'),('m',f'hi_mr_{KEY}.png','Non-Color'),('n',f'hi_nor_{KEY}.png','Non-Color')): T[k]=nt.nodes.new('ShaderNodeTexImage');T[k].image=load(f,cs)
pb=nt.nodes['Principled BSDF'];om=nt.nodes['Material Output'];em=nt.nodes.new('ShaderNodeEmission');nn=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(T['n'].outputs[0],nn.inputs['Color']);nt.links.new(nn.outputs[0],pb.inputs['Normal']);hi.data.materials.append(m)
# inner sides that no view reaches are dropped
b=bmesh.new();b.from_mesh(lo.data);b.faces.ensure_lookup_table();BT=BVHTree.FromBMesh(b);n=len(b.faces);D=[]
for i in range(120):
    z=1-2*(i+.5)/120
    if z>-.5: a=i*2.399963;s=math.sqrt(1-z*z);D.append(V((s*math.cos(a),s*math.sin(a),z)))
D=[D[i] for i in np.random.default_rng(1).permutation(len(D))];seen=[any(f.normal.dot(q)>.05 and BT.ray_cast(f.calc_center_median()+f.normal*2e-4,q)[0] is None for q in D) for f in b.faces];gr=[seen[f.index] or any(seen[x.index] for v in f.verts for x in v.link_faces) for f in b.faces]
lab=d['lab'];LV=b.verts.layers.float_vector.new('v0');b.verts.ensure_lookup_table()
for q,p in zip(b.verts,d['v0'].tolist()): q[LV]=p
bmesh.ops.delete(b,geom=[f for f in b.faces if not gr[f.index]],context='FACES');b.to_mesh(lo.data);b.free();print('INFO hidden faces dropped',n-len(lo.data.polygons))
g=lo.vertex_groups.new(name='k');v=np.empty(len(lo.data.vertices)*3);lo.data.attributes['v0'].data.foreach_get('vector',v);v=v.reshape(-1,3);lo.data.attributes.remove(lo.data.attributes['v0']);face=(v[:,2]>.80)&(v[:,2]<.882)&(v[:,0]>.015)&(abs(v[:,1]-.007)<.05);hand=((v[:,1]>.14)&(v[:,2]>.735)&(v[:,0]>.06))|((v[:,1]<-.06)&(v[:,2]>.52)&(v[:,2]<.585)&(v[:,0]>.05));ear=(v[:,2]>.81)&(v[:,2]<.885)&(abs(abs(v[:,1]-.002)-.055)<.012);w=np.where(hand,.02 if lv!='far' else .3,np.where(ear,.12,np.where(face,.3 if lv!='far' else .6,np.where(v[:,2]>.88,.55,np.where(v[:,2]<.09,1.,.8)))))
for q in np.unique(w): g.add(np.nonzero(w==q)[0].tolist(),float(q),'REPLACE')
bpy.context.view_layer.objects.active=lo;lo.select_set(True)
for it in range(4):
    c=len(lo.data.polygons)
    if c<=N*1.02: break
    q=lo.modifiers.new('d','DECIMATE');q.ratio=N/c;q.vertex_group='k';q.invert_vertex_group=False;q.vertex_group_factor=1.;bpy.ops.object.modifier_apply(modifier='d')
b=bmesh.new();b.from_mesh(lo.data);b.normal_update();bad=[]
HB=BVHTree.FromPolygons(d['v'].tolist(),d['f'].tolist())
for f in b.faces:
    q=HB.find_nearest(f.calc_center_median())
    if q[1] is not None and q[1].dot(f.normal)<-.2: bad.append(f)
bmesh.ops.reverse_faces(b,faces=bad);bmesh.ops.delete(b,geom=[x for x in b.verts if not x.link_faces],context='VERTS');b.to_mesh(lo.data);b.free();lo.data.shade_smooth();lo.data.set_sharp_from_angle(angle=math.radians(62));print('INFO',lv,'faces',len(lo.data.polygons),'unflipped',len(bad))
while lo.data.uv_layers: lo.data.uv_layers.remove(lo.data.uv_layers[0])
lo.data.uv_layers.new(name='uv');bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=2.5/TX,area_weight=.3);bpy.ops.object.mode_set(mode='OBJECT')
k=bpy.data.materials.new(WHO);k.use_nodes=True;kn=k.node_tree;lo.data.materials.clear();lo.data.materials.append(k);kt=kn.nodes.new('ShaderNodeTexImage');kn.nodes.active=kt
S.render.engine='CYCLES';S.cycles.samples=1;S.render.threads_mode='FIXED';S.render.threads=6;S.render.bake.use_selected_to_active=True;S.render.bake.cage_extrusion=.0035 if lv!='far' else .008;S.render.bake.max_ray_distance=.012 if lv!='far' else .03;S.render.bake.margin=6;hi.select_set(True)
def bake(name,ty,src=None,cs='sRGB',samples=1):
    im=bpy.data.images.new(name,TX,TX);im.colorspace_settings.name=cs;kt.image=im;S.cycles.samples=samples
    if src: nt.links.new(T[src].outputs[0],em.inputs[0]);nt.links.new(em.outputs[0],om.inputs[0])
    else: nt.links.new(pb.outputs[0],om.inputs[0])
    bpy.ops.object.bake(type=ty);a=np.empty(TX*TX*4,np.float32);im.pixels.foreach_get(a);return im,a.reshape(TX,TX,4)
base,B=bake('base','EMIT','b',samples=4);mr,_=bake('mr','EMIT','m','Non-Color',4);nor,_=bake('nor','NORMAL',cs='Non-Color',samples=4);S.world=bpy.data.worlds.new('w');S.world.light_settings.distance=.12;ao,A=bake('ao','AO',cs='Non-Color',samples=24)
s=A[...,:1];s=s**.8;B[...,:3]*=.42+.58*s;base.pixels.foreach_set(B.ravel());base.update()
for i,f in((base,'base'),(mr,'mr'),(nor,'nor')): i.filepath_raw=os.path.join(out,f'{WHO}-{lv}_{f}.png');i.file_format='PNG';i.save()
p=kn.nodes['Principled BSDF'];kt.image=base;kn.links.new(kt.outputs[0],p.inputs['Base Color'])
if lv!='far':
    t=kn.nodes.new('ShaderNodeTexImage');t.image=mr;sp=kn.nodes.new('ShaderNodeSeparateColor');kn.links.new(t.outputs[0],sp.inputs[0]);kn.links.new(sp.outputs[1],p.inputs['Roughness']);kn.links.new(sp.outputs[2],p.inputs['Metallic']);t=kn.nodes.new('ShaderNodeTexImage');t.image=nor;q=kn.nodes.new('ShaderNodeNormalMap');kn.links.new(t.outputs[0],q.inputs['Color']);kn.links.new(q.outputs[0],p.inputs['Normal'])
else: p.inputs['Roughness'].default_value=.6;p.inputs['Metallic'].default_value=.15
bpy.data.objects.remove(hi)
fit={o.name:o for o in gear(KEY,lv,d,HB)}
if lv=='far':
    for m_ in fit['gear'].data.materials: p_=m_.node_tree.nodes['Principled BSDF'];p_.inputs['Metallic'].default_value*=.4
Z=Matrix.Rotation(-math.pi/2,4,'Z')
for o in(lo,*fit.values()): o.data.transform(Z);o.select_set(True)
print('INFO',lv,'total',sum(len(q.vertices)-2 for o in(lo,*fit.values()) for q in o.data.polygons));S.render.image_settings.file_format='PNG'
f=os.path.join(out,f'{WHO}-{lv}.glb');bpy.ops.export_scene.gltf(filepath=f,export_format='GLB',use_selection=True,export_yup=True,export_image_format='WEBP' if 0 else 'JPEG',export_image_quality=88,export_animations=False,export_materials='EXPORT');print('INFO',lv,os.path.getsize(f)//1024,'KB');bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out,f'{WHO}-{lv}.blend'))
