"""Generate periodic density and illumination fields for the Alpine front."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image
rng=np.random.default_rng(1947)
n=1024
y,x=np.mgrid[:n,:n]
def fbm(seed):
    total=0
    for i in range(8):
        k=8<<i
        grid=seed.normal(size=(k,k))
        total+=map_coordinates(grid,[y*k/n,x*k/n],order=3,mode='grid-wrap')*.61**i
    return total
def norm(a):
    return (a-a.mean())/a.std()
a=norm(fbm(rng))
b=norm(fbm(rng))
a=norm(map_coordinates(a,[y+17*b,x+24*a],order=1,mode='grid-wrap'))
# The light field carries shadows from nearby banks and fine eddies.
light=norm(sum((a-np.roll(a,(k,-k),axis=(0,1)))/k**.5 for k in (2,6,18,54)))
fine=norm(a-gaussian_filter(a,7,mode='wrap'))
pixels=np.stack([.5+.16*a,.5+.15*light,.5+.16*b,.5+.14*fine],axis=2)
Image.fromarray(np.uint8(np.clip(pixels*255,0,255))).save(Path(__file__).resolve().parents[1]/'Intermediate/Front.png')
