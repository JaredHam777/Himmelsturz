"""Bake numerical Mapzen Terrarium elevation tiles into the offline flight pass.
Run from repository root with numpy, scipy and Pillow. No network in the game.
See ASSET_REGISTRY.md for sources. Pixel axes are east and south.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen
import json
import subprocess
import zlib

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, maximum_filter, zoom

cache = Path("review/dem")
cache.mkdir(parents=True, exist_ok=True)


def tile(coords):
    x, y = coords
    dest = cache / f"{x}_{y}.png"
    if not dest.exists():
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/{x}/{y}.png"
        with urlopen(url, timeout=30) as src:
            dest.write_bytes(src.read())
    rgb = np.asarray(Image.open(dest), dtype=np.float32)
    assert rgb.shape == (256, 256, 3)
    return rgb[:, :, 0]*256 + rgb[:, :, 1] + rgb[:, :, 2]/256 - 32768


def smooth(t):
    u = np.clip(t, 0, 1)
    return u*u*(3-2*u)


with ThreadPoolExecutor(6) as pool:
    tiles = list(pool.map(tile, [(x, y) for y in range(1452, 1461) for x in range(2133, 2142)]))
dem = np.block([tiles[i:i+9] for i in range(0, 81, 9)])
assert 4300 < dem.max() < 4900
# Shorten the geographic distances. Retain steep massifs and lift the lower
# ridgelines so that the entire route passes through a high alpine landscape.
size, step = 2048, 16
dem = dem[30:30+size, 64:64+size]
base = zoom(gaussian_filter(dem[::8, ::8], 18), 8, order=3)
h = (dem - .70 * base - 1030) * .91
# Lift the lower passes at the southern end of the route to keep summits
# visible throughout the loop. The correction is broad relative to a ridge.
uplift = gaussian_filter(maximum_filter(h[::8, ::8], size=27, mode="wrap"), 12, mode="wrap")
h += zoom(np.maximum(0, 790-uplift), 8, order=3)
# Reintroduce smaller fractured spurs lost to the DEM's sampling filter.
rng = np.random.default_rng(1947)
relief = h - gaussian_filter(h, 4, mode="wrap")
h += .53*relief
rough = smooth((np.hypot(*np.gradient(h))-4)/15)
for scale, amplitude in [(6, 17), (3, 9), (1, 4.8)]:
    n = rng.standard_normal((size, size), dtype=np.float32)
    field = gaussian_filter(n, scale, mode="wrap")
    h += (.27+.73*rough) * amplitude * (field / field.std())
# Sample the runtime track at sub-pixel spacing. A distance transform
# cuts the pass around the actual bends while retaining the central peaks.
track = subprocess.check_output([
    "node", "--input-type=module", "-e",
    "import {flightAt,lapSeconds} from './src/circuit.js';"
    "console.log(JSON.stringify(Array.from({length:8192},(_,i)=>flightAt(i*lapSeconds/8192))))"
])
outside = np.ones_like(h, dtype=bool)
for pos in json.loads(track):
    outside[round(pos["z"]/step)+size//2, round(pos["x"]/step)+size//2] = False
distance = gaussian_filter(distance_transform_edt(outside)*step, 3)
h -= (1-smooth((distance-480)/1830))*np.maximum(h+930, 0)
# Sink the finite map edges into the inversion, beyond the flight corridor.
border = np.minimum(np.arange(size), np.arange(size)[::-1])
h -= (1-smooth(np.minimum.outer(border, border)/96))*np.maximum(h+930, 0)
h = np.clip(h, -2200, 1640).astype(np.float32)
# Horizon search supplies broad cast shadows from the NW and local sky
# visibility. Bake once, instead of marching shadow rays for each fragment.
def horizon(dx, dz, samples):
    slope = np.full_like(h, -2)
    for radius in samples:
        offsets = round(radius*dz), round(radius*dx)
        other = np.roll(h, offsets, axis=(0, 1))
        np.maximum(slope, (other-h)/(step*np.hypot(*offsets)), out=slope)
    return slope


shadow = horizon(.746, .666, [2, 4, 7, 10, 14, 19, 26, 36, 48, 62, 85, 115, 155, 210, 300])
sun = gaussian_filter(1-smooth((shadow-.45)/.18), .9, mode="wrap")
sky = np.zeros_like(h)
for angle in np.arange(8)*np.pi/4:
    slope = horizon(np.sin(angle), np.cos(angle), [2, 6, 14, 30, 67])
    sky += 1/8 / (1 + np.maximum(slope, 0)**2)
# Quantize height to half metres. Delta code scanlines, then deflate.
elevation = np.rint(h*2).astype("<i2")
delta = np.diff(elevation, axis=1, prepend=np.zeros((size, 1), dtype="<i2"))
lighting = (np.rint(sky*15)*16 + np.rint(sun*15)).astype("u1")
data = zlib.compress(delta.tobytes()+lighting.tobytes(), 9)
Path("public/pennine.bin").write_bytes(data)
print(len(data), "bytes", h.min(), h.max(), np.percentile(h, [25,50,75,95,99]))


# Periodic curl and fracture fields. The billow field is a warped stack of
# overlapping domes with local self-shadowing. The last two channels hold
# anisotropic rock gradients at scales below one terrain sample.
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree

n = 1024
coords = np.indices((n, n), dtype=np.float32)


def noise(radius):
    a = gaussian_filter(rng.standard_normal((n, n), dtype=np.float32), radius, mode='wrap')
    return a/a.std()


curl = sum(np.stack([noise(r), noise(r)])*a for r, a in [(42, 17), (14, 6), (5, 2.7), (2, 1.4), (.6, .63)])
clouds = noise(85)*.19
for freq, gain in [(8, .54), (16, .32), (32, .21), (64, .12), (128, .064), (256, .032)]:
    points = rng.uniform(0, n, (freq*freq, 2))
    distance = cKDTree(points, boxsize=n).query(coords.reshape(2, -1).T)[0].reshape(n,n)
    clouds += gain*np.exp(-2.3*(distance*freq/n)**2)
clouds = map_coordinates(clouds, coords+curl, order=1, mode='grid-wrap')
clouds = (clouds-clouds.mean())/clouds.std()
illumination = np.zeros_like(clouds)
for stride in [3, 8, 18, 39, 74]:
    higher = np.roll(clouds, (stride, stride), (0,1))-clouds
    illumination += .2*smooth(.62-higher/(stride**.65*.4))
cliff = np.zeros_like(clouds)
for r in [38, 19, 9, 4, 2, .85]:
    cliff -= abs(noise(r))*r**.83
cliff = map_coordinates(cliff, coords+curl*.37, order=1, mode='grid-wrap')
dy, dx = np.gradient(cliff)
fields = np.stack([.5+clouds*.17, illumination, .5+.17*dx/dx.std(), .5+.17*dy/dy.std()], axis=2)
Path("public/alpine-detail.bin").write_bytes(np.rint(255*fields.clip(0, 1)).astype("u1").tobytes())
