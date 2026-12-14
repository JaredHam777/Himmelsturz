"""Convert the current room GLBs into static, origin-pivoted FBX meshes.

Run Blender in background mode with --python-exit-code 1 --python
unreal/Tools/export_rooms.py. Optional arguments after -- select room names
or a separate --manifest filename for another batch.
"""

import argparse
import json
from pathlib import Path
import re
import struct
import sys

import bpy


ROOMS = ("Hall", "Engine", "Radio", "Bridge", "Lab", "Lounge")
OUTPUT = Path(__file__).resolve().parents[1] / "Intermediate" / "Rooms"


def save_image(socket, slot, channel):
    if socket is None or not socket.is_linked:
        return None

    pending = [link.from_node for link in socket.links]
    visited = set()
    while pending:
        node = pending.pop()
        if node in visited:
            continue
        visited.add(node)
        if node.type == "TEX_IMAGE" and node.image and node.image.packed_file:
            extension = {"PNG": "png", "JPEG": "jpg"}.get(node.image.file_format)
            if not extension:
                return None
            relative = Path("Textures") / f"{slot}_{channel}.{extension}"
            target = OUTPUT / relative
            target.parent.mkdir(exist_ok=True)
            target.write_bytes(node.image.packed_file.data)
            return relative.as_posix()
        pending.extend(link.from_node for entry in node.inputs for link in entry.links)
    return None


def gltf_materials(path):
    with path.open("rb") as stream:
        magic, version, _ = struct.unpack("<4sII", stream.read(12))
        length, chunk = struct.unpack("<I4s", stream.read(8))
        if (magic, version, chunk) != (b"glTF", 2, b"JSON"):
            raise RuntimeError(f"Unrecognized GLB header in {path}")
        materials = json.loads(stream.read(length)).get("materials", [])
    return {material["name"]: material for material in materials if "name" in material}


def describe_material(material, slot, source):
    settings = {
        "base_color": list(material.diffuse_color[:3]),
        "metallic": material.metallic,
        "roughness": material.roughness,
        "emission_color": [0, 0, 0],
        "emission_strength": 0,
        "opacity": material.diffuse_color[3],
    }
    if material.node_tree is None:
        return settings
    nodes = material.node_tree.nodes
    principal = next((node for node in nodes if node.type == "BSDF_PRINCIPLED"), None)
    emission = next((node for node in nodes if node.type == "EMISSION"), None)
    if principal:
        inputs = principal.inputs
        base = inputs["Base Color"]
        glow = inputs["Emission Color"]
        settings.update(
            base_color=list(base.default_value[:3]),
            metallic=inputs["Metallic"].default_value,
            roughness=inputs["Roughness"].default_value,
            emission_color=list(glow.default_value[:3]),
            emission_strength=inputs["Emission Strength"].default_value,
            opacity=inputs["Alpha"].default_value,
        )
        texture = save_image(base, slot, "base")
        if texture:
            settings["base_color_texture"] = texture
    elif emission:
        glow = emission.inputs["Color"]
        settings.update(
            base_color=list(glow.default_value[:3]),
            metallic=0,
            roughness=0.6,
            emission_color=list(glow.default_value[:3]),
            emission_strength=emission.inputs["Strength"].default_value,
        )
    else:
        return settings
    texture = save_image(glow, slot, "emission")
    if texture:
        settings["emission_texture"] = texture
    if source:
        # Linked Blender sockets report their unused defaults. The GLB
        # retains the actual factors even when a texture or vertex tint is linked.
        pbr = source.get("pbrMetallicRoughness", {})
        color = pbr.get("baseColorFactor", [1, 1, 1, 1])
        extensions = source.get("extensions", {})
        settings.update(
            base_color=color[:3],
            opacity=color[3],
            double_sided=source.get("doubleSided", False),
            alpha_mode=source.get("alphaMode", "OPAQUE"),
        )
        if "KHR_materials_unlit" in extensions:
            settings.update(emission_color=color[:3], emission_strength=1.0)
        else:
            emission_color = source.get("emissiveFactor", [0, 0, 0])
            emission = extensions.get("KHR_materials_emissive_strength", {})
            settings.update(
                metallic=pbr.get("metallicFactor", 1.0),
                roughness=pbr.get("roughnessFactor", 1.0),
                emission_color=emission_color,
                emission_strength=emission.get("emissiveStrength", 1.0) if any(emission_color) else 0,
            )
    return settings


def open_boarding_gate(mesh):
    # The original hall has two horizontal bars across the new hangar entry.
    # Match only the east end of the forward gallery in Blender metres.
    import bmesh
    bm=bmesh.new()
    bm.from_mesh(mesh)
    for z in (.53,1.05):
        bars=[f for f in bm.faces if mesh.materials[f.material_index].name=='Surface_04'
              and all(abs(v.co.x-12.5)<.051 and abs(v.co.y-10)<1.501 and
                      abs(v.co.z-z)<.051 for v in f.verts)]
        if not bars or not any(f.calc_area()>.01 for f in bars):
            raise RuntimeError(f'Check boarding rail at {z} before export')
        print('Boarding entrance',z,len(bars),flush=True)
        bmesh.ops.delete(bm,geom=bars,context='FACES')
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def export_room(room):
    print(f"Importing {room}", flush=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1.0
    path = OUTPUT / f"{room}.glb"
    source_materials = gltf_materials(path)
    result = bpy.ops.import_scene.gltf(
        filepath=str(path),
        import_pack_images=True,
    )
    if result != {"FINISHED"}:
        raise RuntimeError(f"Could not import {room}: {result}")

    bpy.ops.object.select_all(action="DESELECT")
    meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    if not meshes:
        raise RuntimeError(f"No geometry in {room}")
    print(f"Joining {len(meshes)} meshes for {room}", flush=True)
    mesh = bpy.data.meshes.new(room)
    combined = bpy.data.objects.new(room, mesh)
    bpy.context.collection.objects.link(combined)
    for obj in meshes:
        obj.select_set(True)
    combined.select_set(True)
    bpy.context.view_layer.objects.active = combined
    if bpy.ops.object.join() != {"FINISHED"}:
        raise RuntimeError(f"Could not join {room}")
    if room=="Hall": open_boarding_gate(mesh)
    if not len(mesh.polygons):
        raise RuntimeError(f"No faces after joining {room}")

    materials = {}
    for material in mesh.materials:
        if material is None:
            continue
        original_name = material.name
        source_name = re.sub(r"[^a-zA-Z0-9_]", "_", original_name).strip("_")
        slot = f"{room}_{source_name or 'Surface'}"
        suffix = 1
        while slot in materials:
            suffix += 1
            slot = f"{room}_{source_name}_{suffix}"
        material.name = slot
        materials[material.name] = describe_material(
            material, material.name, source_materials.get(original_name)
        )

    print(f"Exporting {room}: {len(mesh.polygons):,} faces, {len(materials)} materials", flush=True)
    # Blender imported glTF (x, y, z) as (x, -z, y). Bake FBX +X forward as
    # (-z, -x, y) and centimeters. UE flips FBX Y when reading vertices.
    result = bpy.ops.export_scene.fbx(
        filepath=str(OUTPUT / f"{room}.fbx"),
        use_selection=True,
        object_types={"MESH"},
        axis_forward="X",
        axis_up="Z",
        bake_space_transform=True,
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_NONE",
        mesh_smooth_type="FACE",
        bake_anim=False,
    )
    if result != {"FINISHED"}:
        raise RuntimeError(f"Could not export {room}: {result}")
    return materials


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("rooms", nargs="*", default=ROOMS)
    parser.add_argument("--manifest", default="materials.json")
    arguments = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    args = parser.parse_args(arguments)
    manifest_path = OUTPUT / args.manifest
    materials = {}
    if args.rooms != ROOMS and manifest_path.exists():
        prefixes = tuple(f"{room}_" for room in args.rooms)
        materials = {
            slot: value
            for slot, value in json.loads(manifest_path.read_text(encoding="utf-8")).items()
            if not slot.startswith(prefixes)
        }
    for room in args.rooms:
        materials.update(export_room(room))
    manifest_path.write_text(
        json.dumps(materials, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
