"""blender -b --factory-startup --python jlods.py -- <near|mid|far> <out folder> : hi.npz + hi_*.png -> one level, baked maps, pagoda and halberd fitted. Output faces +Z, feet on the ground, whole height with the demons = the statue's (crown to ground)."""
import bpy,bmesh,sys,os,math,numpy as np;from mathutils import Vector as V,Matrix;from mathutils.bvhtree import BVHTree
lv,out=sys.argv[sys.argv.index('--')+1:][:2];out=os.path.abspath(out);os.makedirs(out,exist_ok=True);N,TX=dict(near=(21600,2048),mid=(7000,1024),far=(1500,512))[lv]
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;d=np.load('hi.npz');nm=open('names.txt').read().split()
def mesh(name): 
    me=bpy.data.meshes.new(name);me.from_pydata(d['v'].tolist(),[],d['f'].tolist());l=me.uv_layers.new(name='uv');l.data.foreach_set('uv',d['uv'].astype(np.float32).ravel());me.shade_smooth();o=bpy.data.objects.new(name,me);S.collection.objects.link(o);return o
hi=mesh('hi');lo=mesh('kisshoten')
def load(f,cs): i=bpy.data.images.load(os.path.abspath(f));i.colorspace_settings.name=cs;return i
m=bpy.data.materials.new('src');m.use_nodes=True;nt=m.node_tree;T={}
for k,f,cs in (('b','hi_base.png','sRGB'),('m','hi_mr.png','Non-Color'),('n','hi_nor.png','Non-Color')): T[k]=nt.nodes.new('ShaderNodeTexImage');T[k].image=load(f,cs)
pb=nt.nodes['Principled BSDF'];om=nt.nodes['Material Output'];em=nt.nodes.new('ShaderNodeEmission');nn=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(T['n'].outputs[0],nn.inputs['Color']);nt.links.new(nn.outputs[0],pb.inputs['Normal']);hi.data.materials.append(m)
# inner sides that no view reaches are dropped
b=bmesh.new();b.from_mesh(lo.data);b.faces.ensure_lookup_table();BT=BVHTree.FromBMesh(b);n=len(b.faces);D=[]
for i in range(120):
    z=1-2*(i+.5)/120
    if z>-.5: a=i*2.399963;s=math.sqrt(1-z*z);D.append(V((s*math.cos(a),s*math.sin(a),z)))
D=[D[i] for i in np.random.default_rng(1).permutation(len(D))];seen=[any(f.normal.dot(q)>.05 and BT.ray_cast(f.calc_center_median()+f.normal*2e-4,q)[0] is None for q in D) for f in b.faces];gr=[seen[f.index] or any(seen[x.index] for v in f.verts for x in v.link_faces) for f in b.faces]
vis=[i for i in range(n) if gr[i]];lab=d['lab'];b.to_mesh(lo.data);b.free();print('INFO hidden faces dropped',n-len(lo.data.polygons))
if lv!='near':                                                                              # one closed skin first, so that ribbons and strings do not tear
    bpy.context.view_layer.objects.active=lo;q=lo.modifiers.new('r','REMESH');q.mode='VOXEL';q.voxel_size=.0021 if lv=='mid' else .0036;bpy.ops.object.modifier_apply(modifier='r')
    b=bmesh.new();b.from_mesh(lo.data);seen=set();P_=[]
    for f in b.faces:
        if f in seen: continue
        st=[f];seen.add(f)
        for x in st:
            for e_ in x.edges:
                for y in e_.link_faces:
                    if y not in seen: seen.add(y);st.append(y)
        P_.append(st)
    big=max(map(len,P_));bmesh.ops.delete(b,geom=[f for s_ in P_ if len(s_)<big*.002 for f in s_],context='FACES');bmesh.ops.triangulate(b,faces=b.faces[:]);b.to_mesh(lo.data);b.free();print('INFO skin',len(lo.data.polygons))
g=lo.vertex_groups.new(name='k');v=np.array([q.co[:] for q in lo.data.vertices]);face=(v[:,2]>.76)&(v[:,2]<.865)&(v[:,0]>.04)&(abs(v[:,1]+.011)<.05);hand=((v[:,1]>.185)&(v[:,2]>.66))|((v[:,1]<-.11)&(v[:,1]>-.2)&(v[:,2]>.29)&(v[:,2]<.43)&(v[:,0]>.03));w=np.where(hand,.05 if lv!='far' else .4,np.where(face,.3 if lv!='far' else .6,np.where(v[:,2]>.875,.5,.8)))
for q in np.unique(w): g.add(np.nonzero(w==q)[0].tolist(),float(q),'REPLACE')
bpy.context.view_layer.objects.active=lo;lo.select_set(True)
for it in range(4):
    c=len(lo.data.polygons)
    if c<=N*1.02: break
    q=lo.modifiers.new('d','DECIMATE');q.ratio=N/c;q.vertex_group='k';q.invert_vertex_group=False;q.vertex_group_factor=1.;bpy.ops.object.modifier_apply(modifier='d')
b=bmesh.new();b.from_mesh(lo.data);b.normal_update();bad=[]
HB=BVHTree.FromPolygons(d['v'].tolist(),d['f'][vis].tolist())
for f in b.faces:
    q=HB.find_nearest(f.calc_center_median())
    if q[1] is not None and q[1].dot(f.normal)<-.2: bad.append(f)
bmesh.ops.reverse_faces(b,faces=bad);bmesh.ops.delete(b,geom=[x for x in b.verts if not x.link_faces],context='VERTS');b.to_mesh(lo.data);b.free();lo.data.shade_smooth();lo.data.set_sharp_from_angle(angle=math.radians(62));print('INFO',lv,'faces',len(lo.data.polygons),'unflipped',len(bad))
while lo.data.uv_layers: lo.data.uv_layers.remove(lo.data.uv_layers[0])
lo.data.uv_layers.new(name='uv');bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=2.5/TX,area_weight=.3);bpy.ops.object.mode_set(mode='OBJECT')
def overlap():                                                                               # faces of the atlas that lie on top of others
    U=np.empty(len(lo.data.loops)*2,np.float32);lo.data.uv_layers[0].data.foreach_get('uv',U);U=U.reshape(-1,3,2)*4096-.5;own=np.full((4096,4096),-1,np.int32);bad=set()
    for i,t in enumerate(U):
        a=np.maximum(np.floor(t.min(0)).astype(int),0);c=np.minimum(np.ceil(t.max(0)).astype(int)+1,4096);w,h=c-a
        if w<1 or h<1: continue
        X,Y=np.meshgrid(np.arange(a[0],c[0]),np.arange(a[1],c[1]));D=(t[1,0]-t[0,0])*(t[2,1]-t[0,1])-(t[1,1]-t[0,1])*(t[2,0]-t[0,0])
        if abs(D)<1e-6: continue
        u=((X-t[0,0])*(t[2,1]-t[0,1])-(Y-t[0,1])*(t[2,0]-t[0,0]))/D;v_=((t[1,0]-t[0,0])*(Y-t[0,1])-(t[1,1]-t[0,1])*(X-t[0,0]))/D;m_=(u>.03)&(v_>.03)&(u+v_<.97);S_=own[a[1]:c[1],a[0]:c[0]];q=S_[m_];z=q[q>=0]
        if len(z)>1: bad.add(i);bad.update(np.unique(z).tolist())
        S_[m_]=i
    return bad
for k_ in range(5):
    bad=overlap();print('INFO',lv,'overlapping faces',len(bad))
    if len(bad)<4: break
    if k_:                                                                                   # the last few: every face its own island
        u_=lo.data.uv_layers[0].data;h_=4/TX
        for j_,i in enumerate(sorted(bad)):
            q_=[lo.data.vertices[a].co for a in lo.data.polygons[i].vertices];e1=q_[1]-q_[0];e2=q_[2]-q_[0];l1=max(e1.length,1e-6);xx=e2.dot(e1)/l1;yy=max((e2-e1*(xx/l1)).length,l1*.05);s_=1/max(l1,abs(xx),yy)
            for a,(p_,r_) in zip(lo.data.polygons[i].loop_indices,((0,0),(l1*s_,0),(xx*s_,yy*s_))): u_[a].uv=(5+j_*3+p_,5+r_)
        bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(margin=2.5/TX,rotate=True);bpy.ops.object.mode_set(mode='OBJECT');continue
    lo.data.polygons.foreach_set('select',[i in bad for i in range(len(lo.data.polygons))]);bpy.context.tool_settings.mesh_select_mode=(False,False,True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.uv.smart_project(angle_limit=math.radians((45,30,20,12,6)[k_]),island_margin=2.5/TX);bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(margin=2.5/TX,rotate=True);bpy.ops.object.mode_set(mode='OBJECT')
k=bpy.data.materials.new('kisshoten');k.use_nodes=True;kn=k.node_tree;lo.data.materials.clear();lo.data.materials.append(k);kt=kn.nodes.new('ShaderNodeTexImage');kn.nodes.active=kt
S.render.engine='CYCLES';S.cycles.samples=1;S.render.threads_mode='FIXED';S.render.threads=6;S.render.bake.use_selected_to_active=True;S.render.bake.cage_extrusion=.0035 if lv!='far' else .008;S.render.bake.max_ray_distance=.012 if lv!='far' else .03;S.render.bake.margin=6;hi.select_set(True)
def bake(name,ty,src=None,cs='sRGB',samples=1):
    im=bpy.data.images.new(name,TX,TX);im.colorspace_settings.name=cs;kt.image=im;S.cycles.samples=samples
    if src: nt.links.new(T[src].outputs[0],em.inputs[0]);nt.links.new(em.outputs[0],om.inputs[0])
    else: nt.links.new(pb.outputs[0],om.inputs[0])
    bpy.ops.object.bake(type=ty);a=np.empty(TX*TX*4,np.float32);im.pixels.foreach_get(a);return im,a.reshape(TX,TX,4)
base,B=bake('base','EMIT','b',samples=16);mr,_=bake('mr','EMIT','m','Non-Color',4);nor,_=bake('nor','NORMAL',cs='Non-Color',samples=4);S.world=bpy.data.worlds.new('w');S.world.light_settings.distance=.12;ao,A=bake('ao','AO',cs='Non-Color',samples=128)
s=A[...,:1];s=s**.8;B[...,:3]*=.42+.58*s;base.pixels.foreach_set(B.ravel());base.update()
for i,f in((base,'base'),(mr,'mr'),(nor,'nor')): i.filepath_raw=os.path.join(out,f'{lv}_{f}.png');i.file_format='PNG';i.save()
p=kn.nodes['Principled BSDF'];kt.image=base;kn.links.new(kt.outputs[0],p.inputs['Base Color'])
if lv!='far':
    t=kn.nodes.new('ShaderNodeTexImage');t.image=mr;sp=kn.nodes.new('ShaderNodeSeparateColor');kn.links.new(t.outputs[0],sp.inputs[0]);kn.links.new(sp.outputs[1],p.inputs['Roughness']);kn.links.new(sp.outputs[2],p.inputs['Metallic']);t=kn.nodes.new('ShaderNodeTexImage');t.image=nor;q=kn.nodes.new('ShaderNodeNormalMap');kn.links.new(t.outputs[0],q.inputs['Color']);kn.links.new(q.outputs[0],p.inputs['Normal'])
else: p.inputs['Roughness'].default_value=.6;p.inputs['Metallic'].default_value=.15
bpy.data.objects.remove(hi)
# halo behind the head, jewel on the left palm, lotus seat below; everything lifted so that the seat stands on the ground
fit={}
for n in('halo','jewel','seat'):
    bpy.ops.import_scene.gltf(filepath=os.path.abspath('props/'+n+('-lo' if lv=='far' or (lv=='mid' and n=='halo') else '')+'.glb'));o=bpy.context.selected_objects[0];o.name=n;o.data.transform(o.matrix_world);o.matrix_world=Matrix();r=.5 if lv=='mid' and n=='seat' else 1
    if r<1 and not(n=='halo' and lv=='far'): bpy.context.view_layer.objects.active=o;q=o.modifiers.new('d','DECIMATE');q.ratio=r;bpy.ops.object.modifier_apply(modifier='d')
    fit[n]=o
pc=V((.116,.208,0));q=HB.ray_cast(V((pc.x,pc.y,.72)),V((0,0,-1)));print('INFO palm z',q[0].z);UP=.128;fit['jewel'].matrix_world=Matrix.Translation(V((pc.x,pc.y,q[0].z+.0178+UP)));fit['halo'].matrix_world=Matrix.Translation(V((-.046,-.011,.900+UP)));fit['seat'].matrix_world=Matrix.Translation(V((0,-.004,UP+.004)));lo.data.transform(Matrix.Translation(V((0,0,UP))))
for o in fit.values(): o.data.transform(o.matrix_world);o.matrix_world=Matrix()
Z=Matrix.Rotation(-math.pi/2,4,'Z')
for o in(lo,*fit.values()): o.data.transform(Z);o.select_set(True)
print('INFO',lv,'total',sum(len(q.vertices)-2 for o in(lo,*fit.values()) for q in o.data.polygons));S.render.image_settings.file_format='PNG'
f=os.path.join(out,f'kisshoten-{lv}.glb');bpy.ops.export_scene.gltf(filepath=f,export_format='GLB',use_selection=True,export_yup=True,export_image_format='WEBP' if 0 else 'JPEG',export_image_quality=88,export_animations=False,export_materials='EXPORT');print('INFO',lv,os.path.getsize(f)//1024,'KB');bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out,f'{lv}.blend'))
