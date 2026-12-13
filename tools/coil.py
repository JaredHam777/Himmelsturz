"""Regenerate the editable resonance tower and its runtime mesh from project root."""
import bpy, math, os
bpy.ops.wm.read_factory_settings(use_empty=True)
def material(name, rgb, metal=.65):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.metallic = metal
    m.roughness = .31
    return m
iron = material("Gunmetal", (.075,.088,.125))
brass = material("Bronze", (.44,.22,.09))
glass = material("Resonance", (.66,.28,1), 0)
def part(mat):
    obj = bpy.context.object
    obj.data.materials.append(mat)
    return obj
def drum(z, r, height, mat, x=0, y=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48 if r>.3 else 12, radius=r,depth=height,location=(x,y,z))
    part(mat)
for z,r,h,m in [(1.4,2.8,2.8,iron),(3,2.45,.45,brass),(3.6,1.85,.9,iron),(6.8,.79,5.6,glass),(9.6,1,.38,brass)]:
    drum(z,r,h,m)
for i in range(17):
    z = 4.1+i*.32
    drum(z,1.31-i*.022,.135,iron)
    drum(z+.07,1.315-i*.022,.029,brass)
for i in range(24):
    a = math.tau*i/24
    x,y = math.cos(a),math.sin(a)
    drum(1.45,.112,2.9,brass,2.78*x,2.78*y)
    if i%3==0:
        drum(3.9,.14,1.62,iron,2.23*x,2.23*y)
        for j in range(5):
            drum(3.45+j*.22,.22,.09,brass,2.23*x,2.23*y)
        drum(4.73,.09,.14,glass,2.23*x,2.23*y)
for z in [.1,.35,2.5,2.78,3.94]:
    drum(z,2.92 if z<3 else 1.96,.12,brass)
for i in range(72):
    a = math.tau*i/72
    bpy.ops.mesh.primitive_torus_add(major_segments=24,minor_segments=8,major_radius=.68,minor_radius=.098,location=(1.86*math.cos(a),1.86*math.sin(a),10.35),rotation=(math.pi/2,0,a))
    part(brass)
bpy.ops.mesh.primitive_torus_add(major_radius=1.86,minor_radius=.64,location=(0,0,10.35))
part(glass)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.join()
bpy.context.object.name = 'Resonanz'
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('art/Resonanz.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/coil.glb'),export_format='GLB')

