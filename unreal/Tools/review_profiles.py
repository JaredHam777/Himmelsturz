"""Blender contact sheet of staged gameplay geometry. Profile and player projection."""
import bpy as b
from pathlib import Path
import numpy as np
from mathutils import Euler
from math import radians
root=Path(__file__).resolve().parents[1]
scene=b.context.scene
for o in scene.objects: o.hide_render=True
items=[0,1,3,6,9]
for row,i in enumerate(items):
    off=[0,3.72,4.66,4.58,0,4.09,5.01,4.77,4.69,4.92,4.93,4.94][i]
    for name,shift in [(str(i),0),('Right',0),('Left' if off else 'Brace',off)]:
        data=(root/'Intermediate/Equipment'/(name+'.bin')).read_bytes()
        n,m=map(int,np.frombuffer(data,'<u4',2))
        p=np.frombuffer(data,'<f4',n*12,8).reshape(-1,12)[:,:3].copy()
        p[:,0]+=shift
        if name=="Left": p[:,2]+=[0,.397,.202,.07,0,.397,.202,.07,.202,.344,.202,.344][i]
        f=np.frombuffer(data,'<u4',m,8+48*n).reshape(-1,3)
        for col in range(2):
            if col:
                rot=Euler((radians(3),radians(-3 if off else -6),radians(-16 if off else -18))).to_matrix()
                x,y,z=(p@np.array(rot).T*(6 if off else 6.6)+([48,17,-10.4] if off else [52,13,-9.1])).T
                pts=np.array([y/x*13+5.6,z/x*13+3.2,-x*.02]).T
            else:
                pts=np.column_stack([p[:,0]-12,p[:,2]+.4,p[:,1]*-1])
            pts[:,1]+=(2-row)*6.4
            keep=(abs(pts[:,1]-(2-row)*6.4)<3.16)&(pts[:,0]>(1.72 if col else -15.8))&(pts[:,0]<(15.9 if col else 1.7))
            tris=f[keep[f].all(axis=1)]
            if col: tris=tris[:,::-1]
            mesh=b.data.meshes.new(name)
            mesh.from_pydata(pts.tolist(),[],tris.tolist())
            obj=b.data.objects.new(name,mesh)
            scene.collection.objects.link(obj)
            obj.color=(.25,.24,.225,1) if name.isdecimal() else (.57,.461,.351,1)
            for t in mesh.polygons:t.use_smooth=True
cam=b.data.cameras.new('Comparison')
cam.type='ORTHO'
cam.ortho_scale=32
scene.camera=b.data.objects.new('Camera',cam)
scene.collection.objects.link(scene.camera)
scene.camera.location=(0,0,25)
scene.render.engine='BLENDER_WORKBENCH'
sh=scene.display.shading
sh.color_type='OBJECT'
sh.show_cavity=True
sh.cavity_type='BOTH'
scene.render.resolution_x=1280
scene.render.resolution_y=1280
scene.render.resolution_percentage=100
scene.render.filepath=str(root/'Intermediate/Profiles.png')
b.ops.render.render(write_still=True)
