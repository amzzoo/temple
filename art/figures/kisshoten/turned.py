"""blender -b --factory-startup --python turned.py -- <放 kisshoten-*.glb 的文件夹>：找出朝里的三角（背面看得到、正面看不到），写 turned.json"""
import bpy,sys,os,math,json;from mathutils import Vector as V;from mathutils.bvhtree import BVHTree
out={}
for lv in('near','mid','far'):
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=os.path.join(sys.argv[-1],f'kisshoten-{lv}.glb'));o=[x for x in bpy.data.objects if x.name.startswith('kisshoten')][0];me=o.data;v=[p.co[:] for p in me.vertices];f=[tuple(p.vertices) for p in me.polygons];T=BVHTree.FromPolygons(v,f);D=[]
    for i in range(48):
        z=1-2*(i+.5)/48
        if z>-.6: a=i*2.39996;s=math.sqrt(1-z*z);D.append(V((s*math.cos(a),s*math.sin(a),z)))
    bad=[];
    for p in me.polygons:
        c,n=p.center,p.normal;q=[sum(1 for d in D if (d.dot(n)*s>.15) and T.ray_cast(c+n*s*3e-4,d)[0] is None) for s in(1,-1)]
        if q[1]>q[0]+1: bad.append((p.index,q,tuple(x*1000 for x in c)))
    out[lv]=[[round(b[2][0]),round(b[2][2]),-round(b[2][1])] for b in bad];print('INFO',lv,len(bad),len(f))
json.dump(out,open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'turned.json'),'w'),separators=(',',':'))
