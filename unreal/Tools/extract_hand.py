from pathlib import Path
import json,numpy as np
from hashlib import sha256
root=Path(__file__).resolve().parents[1]
d=root/'Intermediate'
# Place the three MakeHuman data files listed in ASSET_REGISTRY.md here.
# Joint indices must match the exact mesh revision.
for file,digest in (
    ('base.obj','8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c'),
    ('default.mhskel','99f179bce0aa850b45d4191a1d0d234c5851f881c057439470ded3bddf729a24'),
    ('default_weights.mhw','0f3641d651ae3d00ad6b4ccee43142edb109d3bd909d27d9e4139ef1beed8625')):
    if sha256((d/file).read_bytes()).hexdigest()!=digest:
        raise ValueError('Unexpected source revision for '+file)

src=(d/'base.obj').read_text().splitlines()
v=np.array([list(map(float,l.split()[1:4])) for l in src if l.startswith('v ')])
faces=np.array([[int(x.split('/')[0])-1 for x in l.split()[1:]] for l in src[src.index('g body'):src.index('g helper-tights')] if l.startswith('f ')])
r=json.loads((d/'default.mhskel').read_text())
def bone(name,end='head'):
 return v[r['joints'][r['bones'][name+'.R'][end]]].mean(0)
j=np.array([[bone(f'finger{i}-{k}') for k in range(1,4)]+[bone(f'finger{i}-3','tail')] for i in range(1,6)])
wrist=bone('wrist')
def unit(x):return x/np.linalg.norm(x)
x=unit(j[1:,0].mean(0)-wrist)
z=unit(np.cross(x,j[1,0]-j[4,0]))
y=np.cross(z,x)
mat=np.stack([x,y,z],axis=1)
q=(v-wrist)@mat
j=(j-wrist)@mat
w=json.loads((d/'default_weights.mhw').read_text())['weights']
weights=np.zeros((len(v),5,3))
for i in range(5):
 for k in range(3):
  for a,b in w[f'finger{i+1}-{k+1}.R']: weights[a,i,k]=b
mask=(q[:,0]>-.47)&(q[:,0]<2.3)&(np.abs(q[:,1])<1.24)&(np.abs(q[:,2])<.93)
f=faces[mask[faces].all(axis=1)]
idx,remap=np.unique(f,return_inverse=True)
print(len(idx),len(f),q[idx].min(0),q[idx].max(0),j.round(2))
np.savez_compressed(root/'Art/HandBase.npz',points=q[idx],quads=remap.reshape(f.shape),joints=j,weights=weights[idx])
