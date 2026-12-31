"""blender -b --factory-startup --python klods.py -- <near|mid|far> <out folder> : hi.npz + hi_*.png -> one level, baked maps, pagoda and halberd fitted. Output faces +Z, feet on the ground, whole height with the demons = the statue's (crown to ground)."""
import bpy,bmesh,sys,os,math,numpy as np;from mathutils import Vector as V,Matrix;from mathutils.bvhtree import BVHTree
lv,out=sys.argv[sys.argv.index('--')+1:][:2];out=os.path.abspath(out);os.makedirs(out,exist_ok=True);N,TX=dict(near=(20800,2048),mid=(6600,1024),far=(1300,512))[lv]
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;d=np.load('hi.npz');nm=open('names.txt').read().split()
def mesh(name): 
    me=bpy.data.meshes.new(name);me.from_pydata(d['v'].tolist(),[],d['f'].tolist());l=me.uv_layers.new(name='uv');l.data.foreach_set('uv',d['uv'].astype(np.float32).ravel());me.shade_smooth();o=bpy.data.objects.new(name,me);S.collection.objects.link(o);return o
hi=mesh('hi');lo=mesh('vaisravana')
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
lab=d['lab'];b.to_mesh(lo.data);b.free();print('INFO hidden faces dropped',n-len(lo.data.polygons))
g=lo.vertex_groups.new(name='k');v=np.array([q.co[:] for q in lo.data.vertices]);face=(v[:,2]>.80)&(v[:,2]<.882)&(v[:,0]>.015)&(abs(v[:,1]-.007)<.05);hand=((v[:,1]>.14)&(v[:,2]>.735)&(v[:,0]>.06))|((v[:,1]<-.06)&(v[:,2]>.52)&(v[:,2]<.585)&(v[:,0]>.05));ear=(v[:,2]>.81)&(v[:,2]<.885)&(abs(abs(v[:,1]-.002)-.055)<.012);w=np.where(hand,.02 if lv!='far' else .3,np.where(ear,.12,np.where(face,.3 if lv!='far' else .6,np.where(v[:,2]>.88,.55,np.where(v[:,2]<.09,1.,.8)))))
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
k=bpy.data.materials.new('vaisravana');k.use_nodes=True;kn=k.node_tree;lo.data.materials.clear();lo.data.materials.append(k);kt=kn.nodes.new('ShaderNodeTexImage');kn.nodes.active=kt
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
# pagoda on the left palm, halberd in the right fist with its butt on the demon, leaning as on the statue
K=.87;fit={}
for n in('pagoda','halberd'):
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(f'../props/{n}.glb'));o=bpy.context.selected_objects[0];o.name=n;o.rotation_mode='XYZ';o.data.transform(o.matrix_world);o.matrix_world=Matrix()
    r={'near':.985,'mid':.42,'far':.1}[lv]
    if r<1: bpy.context.view_layer.objects.active=o;q=o.modifiers.new('d','DECIMATE');q.ratio=r;bpy.ops.object.modifier_apply(modifier='d')
    if lv=='far' and n=='halberd':                                                                      # too thin to simplify: a plain one, same outline
        s=.0066;V_=[(s*x,s*y,z) for z in(-.935,.11) for x,y in((1,0),(-.5,.87),(-.5,-.87))]+[(0,-.004,.21),(-.016,-.002,.185),(.016,-.002,.185),(0,-.004,.05),(-.009,-.004,.12),(.009,-.004,.12)];F_=[(0,1,4,3),(1,2,5,4),(2,0,3,5),(6,7,8),(7,10,9),(6,10,11),(9,10,11),(6,8,7),(6,11,10),(9,11,10)];k_=[0]*3+[1]*7
        for g_ in(-1,1): b_=len(V_);V_+=[(g_*.030,0,.170),(g_*.026,0,.147),(g_*.044,0,.152),(g_*.042,0,.108),(0,0,.153),(0,0,.143)];F_+=[(b_,b_+1,b_+2),(b_,b_+2,b_+1),(b_+1,b_+3,b_+2),(b_+1,b_+2,b_+3),(b_+1,b_+4,b_+5),(b_+1,b_+5,b_+4)];k_+=[1]*6
        W_=[m_ for m_ in o.data.materials if m_.name.startswith('shaft')][0];G_=[m_ for m_ in o.data.materials if m_.name=='gold' or m_.name.startswith('gold.')][0];me_=bpy.data.meshes.new('halberd');me_.from_pydata(V_,[],F_);me_.materials.append(W_);me_.materials.append(G_);me_.polygons.foreach_set('material_index',k_);o.data=me_
    fit[n]=o
pc=V((.113,.166,0));hit=HB.ray_cast(V((pc.x,pc.y,.85)),V((0,0,-1)));print('INFO palm z',hit[0].z);fit['pagoda'].matrix_world=Matrix.Translation(V((pc.x,pc.y,hit[0].z-.0012)))@Matrix.Rotation(math.radians(90),4,'Z')@Matrix.Scale(K,4)
gr=V((.0775,-.0805,.552));bx=V((.090,-.113,0));h=HB.ray_cast(V((bx.x,bx.y,.3)),V((0,0,-1)));bt=V((bx.x,bx.y,h[0].z-.002));ax=(gr-bt).normalized();print('INFO butt',tuple(round(x,3) for x in bt),'top z',round((bt+ax*1.148*K).z,3));R=ax.to_track_quat('Z','Y').to_matrix().to_4x4();fit['halberd'].matrix_world=Matrix.Translation(bt+ax*.94*K)@R@Matrix.Rotation(math.radians(90),4,'Z')@Matrix.Scale(K,4)
for o in fit.values(): o.data.transform(o.matrix_world);o.matrix_world=Matrix()
Z=Matrix.Rotation(-math.pi/2,4,'Z')
for o in(lo,*fit.values()): o.data.transform(Z);o.select_set(True)
print('INFO',lv,'total',sum(len(q.vertices)-2 for o in(lo,*fit.values()) for q in o.data.polygons));S.render.image_settings.file_format='PNG'
f=os.path.join(out,f'vaisravana-{lv}.glb');bpy.ops.export_scene.gltf(filepath=f,export_format='GLB',use_selection=True,export_yup=True,export_image_format='WEBP' if 0 else 'JPEG',export_image_quality=88,export_animations=False,export_materials='EXPORT');print('INFO',lv,os.path.getsize(f)//1024,'KB');bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out,f'{lv}.blend'))
