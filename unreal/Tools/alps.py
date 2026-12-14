"""Blender background job. Original Pennine elevation field in metres."""
import bpy, zlib, numpy as np
from pathlib import Path
root = Path(__file__).resolve().parents[2]
data=zlib.decompress((root/'public/pennine.bin').read_bytes())
h=np.frombuffer(data,dtype='<i2',count=2048**2).reshape(2048,2048).cumsum(axis=1,dtype=np.int16)*0.5
step=4
n=2048//step
bpy.ops.wm.read_factory_settings(use_empty=True)
mesh=bpy.data.meshes.new('Pennine')
vertices=[((x-1024)*16,(1024-z)*16,float(h[z,x])) for z in range(0,2048,step) for x in range(0,2048,step)]
faces=[(i,i+n,i+n+1,i+1) for i in range(n*(n-1)) if (i+1)%n]
mesh.from_pydata(vertices,[],faces)
snow=bpy.data.materials.new('Snow')
rock=bpy.data.materials.new('Granite')
mesh.materials.append(snow)
mesh.materials.append(rock)
mesh.update()
for p in mesh.polygons:
    p.material_index=int(p.normal.z<0.77 or p.center.z < -940)
    p.use_smooth=True
obj=bpy.data.objects.new('Pennine',mesh)
bpy.context.collection.objects.link(obj)
bpy.ops.export_scene.fbx(filepath=str(root/'unreal/Intermediate/Rooms/Pennine.fbx'),axis_forward='X',axis_up='Z',bake_space_transform=True,mesh_smooth_type='FACE',bake_anim=False)
