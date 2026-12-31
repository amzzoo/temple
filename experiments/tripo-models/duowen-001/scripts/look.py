"""blender -b -P look.py -- <npz> <out.jpg> <az,el,h,z,span;...> [texture]: clay or textured close views with a ruler afterwards"""
import bpy,sys,os,math,numpy as np;from mathutils import Vector as V
A=sys.argv[sys.argv.index('--')+1:];d=np.load(A[0]);me=bpy.data.meshes.new('h');me.from_pydata(d['v'].tolist(),[],d['f'].tolist());bpy.ops.wm.read_factory_settings(use_empty=True);me=bpy.data.meshes.new('h');me.from_pydata(d['v'].tolist(),[],d['f'].tolist());me.shade_smooth();o=bpy.data.objects.new('h',me);S=bpy.context.scene;S.collection.objects.link(o)
S.render.engine='BLENDER_WORKBENCH';sh=S.display.shading;sh.light='STUDIO';sh.color_type='SINGLE';sh.single_color=(.7,.68,.64);S.display.render_aa='8';S.world=bpy.data.worlds.new('w');S.view_settings.view_transform='Standard'
if len(A)>3:
    l=me.uv_layers.new(name='uv');l.data.foreach_set('uv',d['uv'].astype(np.float32).ravel());m=bpy.data.materials.new('m');m.use_nodes=True;t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(os.path.abspath(A[3]));m.node_tree.nodes.active=t;me.materials.append(m);sh.color_type='TEXTURE'
else: sh.show_cavity=True;sh.cavity_type='BOTH'
c=bpy.data.cameras.new('c');c.type='ORTHO';c.clip_end=100;co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co
for i,q in enumerate(A[2].split(';')):
    az,el,h,z,s=[float(x) for x in q.split(',')];a,e=math.radians(az),math.radians(el);w=V((math.cos(a)*math.cos(e),math.sin(a)*math.cos(e),math.sin(e)));r=V((-math.sin(a),math.cos(a),0));co.location=r*h+V((0,0,z))+w*3;co.rotation_euler=(-w).to_track_quat('-Z','Y').to_euler();c.ortho_scale=s;S.render.resolution_x=S.render.resolution_y=900;S.render.image_settings.file_format='JPEG';S.render.filepath=os.path.abspath(A[1].replace('.jpg',f'_{i}.jpg'));bpy.ops.render.render(write_still=True)
