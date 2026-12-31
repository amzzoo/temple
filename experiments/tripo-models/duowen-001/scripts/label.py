"""blender -b -P label.py -- <fbx>: seeds grow over the mesh, slowed by carved grooves; writes k_v.npy (vertices), k_f.npy (triangles), lab.npy (per triangle), names.txt"""
import bpy,sys,os,numpy as np,math;sys.path+=[r'C:\Users\User\AppData\Local\Programs\Python\Python312\Lib\site-packages'] if 0 else [];from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
A=sys.argv[sys.argv.index('--')+1:];bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.fbx(filepath=os.path.abspath(A[0]));o=[x for x in bpy.context.scene.objects if x.type=='MESH'][0]
bpy.context.view_layer.update();me=o.data;me.transform(o.matrix_world);n=len(me.vertices);v=np.empty(n*3);me.vertices.foreach_get('co',v);v=v.reshape(-1,3);print('INFO tris',set(p.loop_total for p in me.polygons));f=np.empty(len(me.polygons)*3,int);me.loops.foreach_get('vertex_index',f);f=f.reshape(-1,3)
uv=np.empty(len(f)*6);me.uv_layers[0].data.foreach_get('uv',uv);T=BVHTree.FromPolygons(v.tolist(),f.tolist());S=[];names=[];miss=0
for l in open('seeds.txt'):
    p=l.split();az=math.radians(int(p[0]));d=V((math.cos(az),math.sin(az),0));r=V((-math.sin(az),math.cos(az),0))
    if p[1] not in names: names.append(p[1])
    for q in p[2:]:
        h,z=[float(x)/1000 for x in q.split(',')];hit=T.ray_cast(r*h+V((0,0,z))+d*2,-d)
        if hit[0] is None: miss+=1;print('INFO miss',p[0],p[1],q);continue
        S.append((hit[2],names.index(p[1])))
np.savez('k.npz',v=v,f=f,uv=uv.reshape(-1,3,2),s=np.array(S));open('names.txt','w').write(' '.join(names));print('INFO seeds',len(S),'missed',miss)
