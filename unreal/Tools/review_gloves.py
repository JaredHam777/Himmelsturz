"""Run in Blender on FlightGloves.blend. Rows show right, bracing and supporting hands."""
import bpy as b
import bmesh
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parents[1]
scene=b.context.scene
for obj in scene.objects: obj.hide_render=True
for row,name in enumerate(('Right','Brace','Left')):
    obj=b.data.objects[name]
    centre=Vector((-.27,.02,-.91) if row==0 else (-.11,.51,-1) if row==1 else (-.12,.18,-.51))
    for col,(frame,eye) in enumerate([(1,(-.6,1,.55)),(1,(1.4,-1,.36)),(8,(1,.4,-.25)),(16,(.2,1,.54))]):
        scene.frame_set(frame)
        dg=b.context.evaluated_depsgraph_get()
        mesh=b.data.meshes.new_from_object(obj.evaluated_get(dg))
        bm=bmesh.new()
        bm.from_mesh(mesh)
        arm=b.data.objects[name+' armature'].data.bones['Forearm']
        point=arm.head_local.lerp(arm.tail_local,.74)
        section=bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),
            plane_co=point,plane_no=arm.tail_local-arm.head_local,clear_inner=True)
        boundary=[e for e in section['geom_cut'] if isinstance(e,bmesh.types.BMEdge) and e.is_valid and e.is_boundary]
        if boundary: bmesh.ops.holes_fill(bm,edges=boundary)
        bm.to_mesh(mesh)
        bm.free()
        part=b.data.objects.new(name+str(col),mesh)
        scene.collection.objects.link(part)
        rotation=Vector(eye).to_track_quat('Z','Y').inverted()
        part.rotation_euler=rotation.to_euler()
        part.location=Vector(((col-1.5)*4.35,(1-row)*4.1,0))-rotation@centre
camera=b.data.cameras.new('Orthographic')
camera.type='ORTHO'
camera.ortho_scale=17.4
scene.camera=b.data.objects.new('Camera',camera)
scene.collection.objects.link(scene.camera)
scene.camera.location=(0,0,15)
scene.render.engine='BLENDER_WORKBENCH'
sh=scene.display.shading
sh.light='STUDIO'
sh.color_type='SINGLE'
sh.single_color=(.55,.51,.44)
sh.show_cavity=True
sh.cavity_type='BOTH'
sh.show_shadows=True
scene.render.resolution_x=1320
scene.render.resolution_y=934
scene.render.resolution_percentage=100
scene.render.filepath=str(root/'Intermediate/GloveAngles.png')
b.ops.render.render(write_still=True)
