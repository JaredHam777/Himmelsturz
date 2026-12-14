"""Blender background check of planar faces in the staged room GLBs.
Use the same object transforms as export_rooms.py and map.py. Units are cm.
"""
import bpy
import numpy as np
from pathlib import Path
import csv
root=Path(__file__).resolve().parents[1]
rooms={'Hall':(0,0,0,1),'Engine':(0,0,-600,1),'Lab':(-3700,0,0,-1),
       'Lounge':(-600,1100,0,-1),'Bridge':(3500,0,0,1),'Radio':(1700,0,0,1),
       'Decks':(0,0,0,1),'Exterior':(0,0,0,1)}

def joined(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(root/'Intermediate/Rooms'/(name+'.glb')))
    bpy.ops.object.select_all(action='DESELECT')
    for obj in bpy.context.scene.objects:
        if obj.type=='MESH': obj.select_set(True)
    combined=bpy.data.objects.new(name,bpy.data.meshes.new(name))
    bpy.context.collection.objects.link(combined)
    combined.select_set(True)
    bpy.context.view_layer.objects.active=combined
    bpy.ops.object.join()
    if name=='Hall':
        import sys
        sys.path.insert(0,str(root/'Tools'))
        from export_rooms import open_boarding_gate
        open_boarding_gate(combined.data)
    return combined.data

def rectangles(mesh):
    v=np.empty(len(mesh.vertices)*3,dtype=np.float32)
    mesh.vertices.foreach_get('co',v)
    p=v.reshape(-1,3)[:,[1,0,2]]*100
    f=np.empty(len(mesh.loop_triangles)*3,dtype=np.int32)
    mesh.loop_triangles.foreach_get('vertices',f)
    f=f.reshape(-1,3)
    mats=np.empty(len(f),dtype=np.int32)
    mesh.loop_triangles.foreach_get('material_index',mats)
    tris=p[f]
    minimum=tris.min(axis=1)
    maximum=tris.max(axis=1)
    # Only accept pairs of right triangles that cover an entire rectangle.
    corners=(np.abs(tris-minimum[:,None,:])<.003)|(np.abs(tris-maximum[:,None,:])<.003)
    flat=(maximum-minimum)<.003
    valid=(flat.sum(axis=1)==1)&corners.all(axis=(1,2))
    pairs={}
    for i in np.flatnonzero(valid):
        key=(*np.rint(minimum[i]*100).astype(int),*np.rint(maximum[i]*100).astype(int),mats[i])
        if key in pairs:
            j=pairs.pop(key)
            if len({tuple(x) for x in tris[[i,j]].reshape(-1,3)})==4:
                yield minimum[i],maximum[i],mats[i],f[[i,j]].flatten()
        else: pairs[key]=i

if __name__=='__main__':
    with (root/'Saved/RoomFaces.csv').open('w',newline='') as out:
        rows=csv.writer(out)
        for name,(x,y,z,s) in rooms.items():
            mesh=joined(name)
            for lo,hi,m,_ in rectangles(mesh):
                a=lo*[s,s,1]+[x,y,z]
                b=hi*[s,s,1]+[x,y,z]
                rows.writerow([name,mesh.materials[m].name,*np.minimum(a,b).round(3),*np.maximum(a,b).round(3)])
            print('AUDIT',name,mesh.name,flush=True)
