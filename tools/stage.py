"""Prepare an editable Blender copy without creating thousands of objects in the live session."""
import bpy, os, sys
model=next((m for m in ['Engine','Bridge','Lounge','Lab','Radio'] if '--'+m.lower() in sys.argv),'Hall')
from collections import defaultdict
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath(f'review/{model}.glb'))
scene=bpy.context.scene
scene.name="Himmelsturz | "+dict(Hall="Resonance Hall",Lounge="Observation Lounge",Engine="Engine Room",Bridge="Command Bridge",Radio="Radio Room",Lab="Research Lab")[model]
groups=defaultdict(list)
for o in scene.objects:
    if o.type=='MESH':
        groups[o.data].append(o)
print(model,'objects',len(scene.objects),'meshes',len(groups))
# Collapse repeated parts by source mesh, keeping the cameras and lights editable.
import numpy as np
discard=[]
for data, objects in groups.items():
    if len(objects)<2: continue
    first=objects[0]
    # Transform linked instances together to avoid repeated dependency graph rebuilds.
    verts=np.array([v.co[:] + (1.,) for v in data.vertices])
    matrices=np.array([o.matrix_world for o in objects])
    coords=(matrices[:,:3,:] @ verts.T).transpose(0,2,1).reshape(-1,3)
    data.calc_loop_triangles()
    tris=np.array([t.vertices[:] for t in data.loop_triangles])
    indices=(tris[None,:,:]+np.arange(len(objects))[:,None,None]*len(verts)).reshape(-1,3)
    mesh=bpy.data.meshes.new('Batch '+data.name)
    mesh.from_pydata(coords.tolist(),[],indices.tolist())
    for m in data.materials: mesh.materials.append(m)
    first.data=mesh
    first.parent=None
    first.matrix_world=__import__('mathutils').Matrix.Identity(4)
    first.name=model+' | '+str(len(objects))+' repeated parts'
    discard.extend(objects[1:])
bpy.data.batch_remove(ids=discard)
cameras=[o for o in scene.objects if o.type=='CAMERA']
assert len(cameras)==(dict(Hall=12,Lounge=2,Engine=3,Bridge=5,Radio=1,Lab=1)[model])
scene.camera=next(o for o in cameras if o.name==('Approach' if model=='Hall' else model))
scene.render.resolution_x=2000 if model in ('Bridge','Engine') else 1500
scene.render.resolution_y=1000
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Alpine dusk')
scene.world.color=(.028,.048,.1)
print('Prepared',len(scene.objects),'objects')
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(f'art/{model}.blend'),compress=True)

