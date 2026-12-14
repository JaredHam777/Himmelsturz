"""Build the Pennine circuit mesh and its material maps from the bundled DEM.

Run Blender in background mode with --python unreal/Tools/peaks.py. Pass
-- --mesh or -- --textures to rebuild only one part of the export.
"""
import sys
import struct
import zlib
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "unreal/Intermediate/Peaks"
SIZE = 2048
SPACING = 16
TILE = 128
MAP_SIZE = 4096


def read_dem():
    raw = zlib.decompress((ROOT / "public/pennine.bin").read_bytes())
    delta = np.frombuffer(raw, "<i2", SIZE * SIZE).reshape(SIZE, SIZE)
    light = np.frombuffer(raw, np.uint8, SIZE * SIZE, SIZE * SIZE * 2).reshape(SIZE, SIZE)
    return delta.cumsum(axis=1, dtype=np.int16).astype(np.float32) * 0.5, light


def smooth(lo, hi, value):
    t = np.clip((value - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def sample(field, x, y, repeat=False):
    limit = field.shape[0]
    ix = np.floor(x).astype(np.int32)
    iy = np.floor(y).astype(np.int32)
    fx = x - ix.astype(np.float32)
    fy = y - iy.astype(np.float32)
    if repeat:
        x0, x1 = ix % limit, (ix + 1) % limit
        y0, y1 = iy % limit, (iy + 1) % limit
    else:
        x0, x1 = ix.clip(0, limit - 1), (ix + 1).clip(0, limit - 1)
        y0, y1 = iy.clip(0, limit - 1), (iy + 1).clip(0, limit - 1)
    top = field[y0, x0] + fx * (field[y0, x1] - field[y0, x0])
    bottom = field[y1, x0] + fx * (field[y1, x1] - field[y1, x0])
    return top + fy * (bottom - top)


def write_png(path, pixels):
    # The Blender Python distribution includes NumPy but does not require Pillow.
    def chunk(kind, payload):
        return struct.pack(">I", len(payload)) + kind + payload + struct.pack(">I", zlib.crc32(kind + payload))

    height, width = pixels.shape[:2]
    color_type = 2 if pixels.ndim == 3 else 0
    compressor = zlib.compressobj(level=4)
    temporary = path.with_suffix(".tmp")
    with temporary.open("wb") as stream:
        stream.write(b"\x89PNG\r\n\x1a\n")
        stream.write(chunk(b"IHDR", struct.pack(">2I5B", width, height, 8, color_type, 0, 0, 0)))
        if color_type == 2:
            stream.write(chunk(b"sRGB", b"\0"))
        for row in pixels:
            data = compressor.compress(b"\0" + row.tobytes())
            if data:
                stream.write(chunk(b"IDAT", data))
        stream.write(chunk(b"IDAT", compressor.flush()))
        stream.write(chunk(b"IEND", b""))
    temporary.replace(path)


def bake_textures(height, light):
    source = np.fromfile(ROOT / "public/alpine-detail.bin", np.uint8).reshape(1024, 1024, 4)
    detail = source.astype(np.float32) / 255
    gz, gx = np.gradient(height, SPACING)
    padded = np.pad(height, 3, mode="edge")
    curvature = (
        padded[3:-3, :-6] + padded[3:-3, 6:] + padded[:-6, 3:-3] + padded[6:, 3:-3]
    ) * 0.25 - height
    occlusion = (light >> 4).astype(np.float32) / 15
    sun = (light & 15).astype(np.float32) / 15

    albedo = np.empty((MAP_SIZE, MAP_SIZE, 3), dtype=np.uint8)
    relief = np.empty((MAP_SIZE, MAP_SIZE), dtype=np.uint8)
    grid = (np.arange(MAP_SIZE, dtype=np.float32) + 0.5) * (SIZE / MAP_SIZE)
    x = (grid[None] - SIZE / 2) * SPACING
    for start in range(0, MAP_SIZE, 128):
        rows = grid[start:start + 128, None]
        z = (rows - SIZE / 2) * SPACING
        h = sample(height, grid[None], rows)
        dx, dz = sample(gx, grid[None], rows), sample(gz, grid[None], rows)
        up = 1 / np.sqrt(1 + dx * dx + dz * dz)
        basin = sample(detail[:, :, 0], x * 0.77 + h * 0.28, z * 0.77, repeat=True)
        drift = sample(detail[:, :, 1], x * 1.66 + h * 0.29, z * 0.57 - h * 0.84, repeat=True)
        ridge = sample(curvature, grid[None], rows)
        wall = x + z * 0.75
        rise = h + x * 0.31 - z * 0.25
        cross_wall = z - x * 0.64
        cross_rise = h - x * 0.36 + z * 0.125
        flutes = sample(detail[:, :, 0], wall * 3.7 + 27 * basin, rise * 0.92, repeat=True)
        fracture = sample(detail[:, :, 2], wall * 1.81 + 32 * basin, rise * 0.58, repeat=True)
        splinters = sample(detail[:, :, 3], cross_wall * 3.53, cross_rise * 1.24 + 29 * drift, repeat=True)
        grit = sample(detail[:, :, 3], (x + h * 0.22) * 6.9, (z - h * 0.19) * 6.9, repeat=True)

        # Snow collects in gullies, and steep faces and convex shoulders expose rock.
        windward = (dx * 0.65 + dz * 0.76) * up
        retention = up + 0.50 * (flutes - 0.5) + 0.16 * (drift - 0.5)
        retention += np.clip(ridge / 104, -0.16, 0.16) - 0.16 * np.maximum(windward, 0)
        snow_line = 0.80 - 0.25 * smooth(-520, 820, h)
        cover = smooth(snow_line - 0.10, snow_line + 0.085, retention)
        strata = 0.56 * fracture + 0.30 * splinters + 0.14 * grit
        rock = 0.125 + 0.33 * smooth(0.23, 0.74, strata)
        powder = smooth(0.22, 0.80, drift * 0.7 + basin * 0.30)
        ice = smooth(0.57, 0.83, up) * smooth(1, 16, ridge) * smooth(0.43, 0.66, basin)
        crevasse = smooth(0.57, 0.85, splinters) * smooth(0.47, 0.70, fracture) * ice
        snow = 0.72 + 0.22 * powder - 0.31 * crevasse + 0.10 * (flutes - 0.5) * (1 - up)
        sky = sample(occlusion, grid[None], rows)
        direct = sample(sun, grid[None], rows)
        ambient = 0.78 + 0.14 * sky + 0.08 * direct
        rgb = np.stack(
            [
                rock * 0.95 * (1 - cover) + snow * (0.95 - 0.10 * ice) * cover,
                rock * 1.00 * (1 - cover) + snow * (0.99 - 0.041 * ice) * cover,
                rock * 1.10 * (1 - cover) + snow * 1.035 * cover,
            ],
            axis=-1,
        )
        albedo[start:start + len(rows)] = np.rint((rgb * ambient[..., None]).clip(0, 1) * 255).astype(np.uint8)
        surface = 0.50 + (strata - 0.5) * (0.88 - cover * 0.66) - crevasse * 0.52
        relief[start:start + len(rows)] = np.rint(surface.clip(0, 1) * 255).astype(np.uint8)

    write_png(OUTPUT / "PennineAlbedo.png", albedo)
    write_png(OUTPUT / "PennineRelief.png", relief)
    print("Pennine 4K albedo and relief maps written.", flush=True)


def sample_steps():
    # Match src/circuit.js, with samples distributed around the original track.
    t = np.linspace(0, 2 * np.pi, 4096, endpoint=False)
    route_x = -4096 * np.cos(t) + 380 * (1 - np.cos(2 * t))
    route_z = -6100 * np.sin(t) + 320 * np.sin(2 * t) + 540 * (np.cos(t) - 1)
    tile_count = SIZE // TILE
    steps = np.empty((tile_count, tile_count), dtype=np.int32)
    for j in range(tile_count):
        for i in range(tile_count):
            west, north = (np.array([i, j]) * TILE - SIZE / 2) * SPACING
            east, south = west + TILE * SPACING, north + TILE * SPACING
            dx = np.maximum(0, np.maximum(west - route_x, route_x - east))
            dz = np.maximum(0, np.maximum(north - route_z, route_z - south))
            distance = np.hypot(dx, dz).min()
            steps[j, i] = 1 if distance < 1160 else 2 if distance < 4300 else 4 if distance < 8200 else 8
    return steps


def triangulate(height):
    steps = sample_steps()
    # The outermost DEM sample extends to the end of the map by 16 metres.
    lattice = np.pad(height, ((0, 1), (0, 1)), mode="edge")
    contour = lattice.copy()
    tiles = []
    for (j, i), step in np.ndenumerate(steps):
        x, z = i * TILE, j * TILE
        offset = np.arange(0, TILE + step, step)
        # Where a coarse patch meets a fine patch, snap fine edge heights to the coarse contour.
        for dj, di in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nj, ni = j + dj, i + di
            if not (0 <= nj < steps.shape[0] and 0 <= ni < steps.shape[1]):
                continue
            adjacent = steps[nj, ni]
            if adjacent <= step:
                continue
            anchors = np.arange(0, TILE + adjacent, adjacent)
            if dj:
                row = z + (TILE if dj > 0 else 0)
                lattice[row, x + offset] = np.interp(offset, anchors, contour[row, x + anchors])
            else:
                col = x + (TILE if di > 0 else 0)
                lattice[z + offset, col] = np.interp(offset, anchors, contour[z + anchors, col])

        ids = (z + offset[:, None]) * (SIZE + 1) + x + offset[None]
        h = lattice[z + offset[:, None], x + offset[None]]
        a, b, c, d = ids[:-1, :-1], ids[:-1, 1:], ids[1:, :-1], ids[1:, 1:]
        ha, hb, hc, hd = h[:-1, :-1], h[:-1, 1:], h[1:, :-1], h[1:, 1:]
        visible = np.maximum(np.maximum(ha, hb), np.maximum(hc, hd)) >= -940
        across = np.abs(ha - hd) < np.abs(hb - hc)
        for mask, faces in (
            (visible & across, ((a, c, d), (a, d, b))),
            (visible & ~across, ((a, c, b), (b, c, d))),
        ):
            for first, second, third in faces:
                tiles.append(np.column_stack((first[mask], second[mask], third[mask])).astype(np.int32))

    indices = np.concatenate(tiles)
    ids, remap = np.unique(indices.reshape(-1), return_inverse=True)
    z, x = np.divmod(ids, SIZE + 1)
    vertices = np.column_stack(((x - SIZE / 2) * SPACING, (SIZE / 2 - z) * SPACING, lattice[z, x]))
    uv = np.column_stack((x / SIZE, 1 - z / SIZE)).astype(np.float32)
    return vertices.astype(np.float32), remap.astype(np.int32), uv


def export_mesh(height):
    import bpy

    vertices, loops, uv = triangulate(height)
    count = loops.size // 3
    print(f"Pennine terrain: {len(vertices):,} vertices, {count:,} triangles.", flush=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mesh = bpy.data.meshes.new("Pennine")
    mesh.vertices.add(len(vertices))
    mesh.vertices.foreach_set("co", vertices.reshape(-1))
    mesh.loops.add(loops.size)
    mesh.loops.foreach_set("vertex_index", loops)
    mesh.polygons.add(count)
    mesh.polygons.foreach_set("loop_start", np.arange(0, loops.size, 3, dtype=np.int32))
    mesh.polygons.foreach_set("use_smooth", np.ones(count, dtype=np.bool_))
    mesh.uv_layers.new(name="PennineUV").uv.foreach_set("vector", uv[loops].reshape(-1))
    mesh.materials.append(bpy.data.materials.new("PennineSurface"))
    mesh.update(calc_edges=True, calc_edges_loose=True)
    if mesh.validate(clean_customdata=False, verbose=False):
        raise RuntimeError("Generated terrain mesh needed validation repairs")
    obj = bpy.data.objects.new("Pennine", mesh)
    bpy.context.collection.objects.link(obj)
    options = dict(axis_forward="X", axis_up="Z", bake_space_transform=True, mesh_smooth_type="FACE", bake_anim=False)
    temporary = OUTPUT / "Pennine.partial.fbx"
    result = bpy.ops.export_scene.fbx(filepath=str(temporary), **options)
    if result != {"FINISHED"}:
        raise RuntimeError(f"Blender FBX export failed: {result}")
    temporary.replace(OUTPUT / "Pennine.fbx")
    print("Pennine FBX written.", flush=True)


if __name__ == "__main__":
    OUTPUT.mkdir(parents=True, exist_ok=True)
    flags = set(sys.argv[sys.argv.index("--") + 1:]) if "--" in sys.argv else set()
    height, light = read_dem()
    if not flags or "--textures" in flags:
        bake_textures(height, light)
    if not flags or "--mesh" in flags:
        export_mesh(height)
