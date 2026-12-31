"""blender -b -P grid.py -- <fbx> <prefix> [labels.npy]: big clay views with a ruler in thousandths of the model height; view v: h to the right, z up."""
import bpy,sys,os,math,numpy as np;from mathutils import Vector as V
A=sys.argv[sys.argv.index('--')+1:];src,out=A[:2]
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.fbx(filepath=os.path.abspath(src));S=bpy.context.scene;o=[x for x in S.objects if x.type=='MESH'][0]
S.render.engine='BLENDER_WORKBENCH';sh=S.display.shading;sh.light='STUDIO';sh.color_type='SINGLE';sh.single_color=(.7,.68,.64);sh.show_cavity=True;sh.cavity_type='BOTH';sh.cavity_ridge_factor=1.5;sh.cavity_valley_factor=2;S.display.render_aa='8';S.world=bpy.data.worlds.new('w');S.view_settings.view_transform='Standard'
if len(A)>2:
    L=np.load(A[2]);C=np.load(A[2].replace('.npy','_c.npy'));me=o.data;a=me.color_attributes.new('lab','BYTE_COLOR','CORNER');a.data.foreach_set('color_srgb',np.repeat(np.c_[C[L],np.ones(len(L))],3,0).astype(np.float32).ravel());me.color_attributes.active_color=a;sh.color_type='VERTEX'
c=bpy.data.cameras.new('c');c.type='ORTHO';c.clip_end=100;co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co
for az in (0,90,180,270):
    for part,z in (('u',.765),('l',.265)):
        d=V((math.cos(math.radians(az)),math.sin(math.radians(az)),0));co.location=d*4+V((0,0,z));co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();c.ortho_scale=.53;S.render.resolution_x=1000;S.render.resolution_y=1250;S.render.image_settings.file_format='JPEG';S.render.filepath=os.path.abspath(f'{out}_{az}{part}.jpg');bpy.ops.render.render(write_still=True)
