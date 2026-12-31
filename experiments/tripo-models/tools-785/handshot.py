import bpy,sys,math,pathlib
from mathutils import Matrix,Vector
blend,out=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.open_mainfile(filepath=str(pathlib.Path(blend).resolve()))
arm=next(o for o in bpy.data.objects if o.type=='ARMATURE');P={b.name.split(':')[-1]:b for b in arm.pose.bones}
W=lambda n:arm.matrix_world@P[n].head
def tw(n,a,ax):
    b=P[n];M=arm.matrix_world@b.matrix;h=M.translation.copy();b.matrix=arm.matrix_world.inverted()@(Matrix.Translation(h)@Matrix.Rotation(math.radians(a),4,ax)@Matrix.Translation(-h)@M);bpy.context.view_layer.update()
up=Vector((0,0,1))
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=20;s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=6
w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.83,.9,1);w.node_tree.nodes['Background'].inputs[1].default_value=.7;s.view_settings.view_transform='Standard'
l=bpy.data.objects.new('sun',bpy.data.lights.new('sun','SUN'));l.data.energy=2.2;l.data.angle=.1;s.collection.objects.link(l);l.rotation_euler=(math.radians(25),math.radians(25),0)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));s.collection.objects.link(cam);s.camera=cam;cam.data.type='ORTHO';cam.data.clip_start=.001;s.render.resolution_x=s.render.resolution_y=560
fs=[]
def shot(n,t,d,sc):
    cam.location=t+d.normalized();cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=sc;f=pathlib.Path(out).resolve().parent/('hs_'+n+'.png');s.render.filepath=str(f);bpy.ops.render.render(write_still=True);fs.append(f)
L=W('LeftHandMiddle2').copy()
shot('a',L,Vector((.01,0,1)),.13)
for f,a in(('Index',7),('Middle',2),('Ring',-4),('Pinky',-10)): tw('LeftHand'+f+'1',-a,up)
shot('b',L,Vector((.01,0,1)),.13);shot('c',L,Vector((.01,0,-1)),.13)
side=(W('RightHandIndex1')-W('RightHandPinky1')).normalized()
for f in('Index','Middle','Ring','Pinky'):
    for k,a in((1,55),(2,65),(3,40)): tw('RightHand%s%d'%(f,k),a,side)
R=W('RightHandMiddle1').copy();shot('d',R,Vector((.7,-.4,.7)),.12);shot('e',R,Vector((.8,-.3,-.7)),.12)
import numpy as np
A=[]
for f in fs:
    i=bpy.data.images.load(str(f));A.append(np.array(i.pixels[:]).reshape(560,560,4))
a=np.concatenate(A,1);i=bpy.data.images.new('s',a.shape[1],560);i.pixels=a.ravel().tolist();i.filepath_raw=str(pathlib.Path(out).resolve());i.file_format='PNG';i.save()
