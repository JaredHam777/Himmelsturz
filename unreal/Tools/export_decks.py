"""Stage the project's current airship geometry and export two static FBXs.

Run with Blender in background mode and --python-exit-code 1. Add --
--reuse-glb to convert existing staged files without running Chromium again.
Decks is the traversable mesh. Exterior carries the noncolliding shell and
port glazing. Both use the same origin and material manifest.
"""

import argparse
import json
from pathlib import Path
from struct import unpack
import subprocess
import sys


TOOLS = Path(__file__).resolve().parent
sys.path.insert(0, str(TOOLS))
from export_rooms import OUTPUT, export_room


def preserve_vertex_color_factors(name, materials):
    """Recover the original tint from GLTF materials with linked vertex colors."""
    with (OUTPUT / f"{name}.glb").open("rb") as staged:
        _, _, _, json_size, _ = unpack("<4sIIII", staged.read(20))
        scene = json.loads(staged.read(json_size))
    colored_slots = {
        part['material']
        for mesh in scene['meshes']
        for part in mesh['primitives']
        if 'COLOR_0' in part['attributes']
    }
    for slot in colored_slots:
        source = scene['materials'][slot]
        tint = source.get('pbrMetallicRoughness', {}).get('baseColorFactor', [1, 1, 1, 1])
        material = materials[f"{name}_{source['name']}"]
        material.update(base_color=tint[:3], use_vertex_color=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reuse-glb", action="store_true")
    options = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    if not options.reuse_glb:
        subprocess.run(["node", str(TOOLS / "stage_decks.mjs")], cwd=TOOLS.parents[1], check=True)

    materials = export_room("Decks")
    materials.update(export_room("Exterior"))
    preserve_vertex_color_factors("Decks", materials)
    preserve_vertex_color_factors("Exterior", materials)
    manifest = OUTPUT / "decks.json"
    manifest.write_text(json.dumps(materials, indent=2, sort_keys=True) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
