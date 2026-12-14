"""Find coplanar rectangle overlaps in Blender room exports and UE runtime boxes.
Reports candidates, including concealed faces. Inspect the corresponding camera views.
"""
import csv
import json
from collections import defaultdict,Counter
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'Saved'
planes=defaultdict(list)
boxes={}
def add(label,lo,hi,axis,depth):
    a,b=(axis+1)%3,(axis+2)%3
    if hi[a]-lo[a]>.05 and hi[b]-lo[b]>.05:
        planes[axis,round(depth,2)].append((lo[a],hi[a],lo[b],hi[b],label))
for file in ('RoomFaces','SurfaceBoxes'):
    path=root/(file+'.csv')
    if not path.exists():
        raise FileNotFoundError(path)
    with path.open(encoding='utf-8-sig') as f:
        for obj,slot,*coords in csv.reader(f):
            bounds=list(map(float,coords))
            lo,hi=bounds[:3],bounds[3:]
            if file=='SurfaceBoxes':
                boxes[obj+'/'+slot]=(lo,hi)
            for axis in range(3):
                if file=='SurfaceBoxes':
                    for point in [lo,hi]: add(obj+'/'+slot,lo,hi,axis,point[axis])
                elif hi[axis]-lo[axis]<.005:
                    add(obj+'/'+slot,lo,hi,axis,lo[axis])
hits=[]
for (axis,depth),rects in planes.items():
    active=[]
    for x,X,y,Y,label in sorted(rects):
        active=[r for r in active if r[1]>x+.05]
        for _,u,b,v,name in active:
            dy=min(Y,v)-max(y,b)
            if dy<=.05: continue
            area=(min(X,u)-x)*dy
            hits.append((round(area,2),'XYZ'[axis],depth,x,max(y,b),min(X,u),min(Y,v),name,label))
        active.append((x,X,y,Y,label))
with (root/'SurfaceOverlaps.csv').open('w',newline='') as f:
    writer=csv.writer(f)
    writer.writerow(['cm2','axis','depth','a0','b0','a1','b1','first','second'])
    writer.writerows(sorted(hits,reverse=True))
diff=[r for r in hits if r[-1]!=r[-2]]
print(sum(map(len,planes.values())),'faces',len(hits),'candidate pairs',len(diff),'cross-material or runtime pairs')
print(Counter((r[-2].split('/')[0].split('_')[0],r[-1].split('/')[0].split('_')[0]) for r in diff).most_common(15))
# Adjacent slabs share a hidden end face. Prioritize the faces looking the same way.
exposed=[]
for row in diff:
    area,axis,depth,*_,a,b=row
    if a not in boxes or b not in boxes: continue
    dim='XYZ'.index(axis)
    if any(round(boxes[a][i][dim],2)==depth==round(boxes[b][i][dim],2) for i in (0,1)):
        exposed.append(row)
print(len(exposed),'same-facing runtime pairs')
for row in sorted(exposed,reverse=True)[:8]:print(*row)
# Separate opaque layers only. Keep large backing surfaces behind fine inlays.
graph=defaultdict(set)
areas=Counter()
for faces in planes.values():
    for x,X,y,Y,key in faces: areas[key]+=(X-x)*(Y-y)
available={p.stem for p in (root.parent/'Content/Surface').glob('MI_*.uasset')}
for *_,a,b in diff:
    if all('MI_'+s.replace('/','_') in available for s in (a,b)):
        graph[a].add(b)
        graph[b].add(a)
layers={}
for key in sorted(graph,key=lambda k:(areas[k],k)):
    reserved={layers[b] for b in graph[key] if b in layers}
    layers[key]=next(i for i in range(len(reserved)+1) if i not in reserved)
if layers:
    manifest={'MI_'+k.replace('/','_'):round(i*.05,3) for k,i in layers.items()}
    (root/'SurfaceLayers.json').write_text(json.dumps(manifest,indent=2,sort_keys=True))
    print('Material layer counts',Counter(layers.values()))

reviewed=json.loads(Path(__file__).with_name('SurfaceLayers.json').read_text())
def offset(key):
    return reviewed.get('MI_'+key.replace('/','_'),0)
conflicts=Counter(tuple(sorted((a,b))) for *_,a,b in diff
                  if a not in boxes and b not in boxes and offset(a)==offset(b))
print('Cross-material ship pairs without distinct assigned depths:',sum(conflicts.values()))
for pair,count in conflicts.most_common(10): print(count,*pair)
