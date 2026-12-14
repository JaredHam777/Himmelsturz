"""Rank changes across fixed-camera sequences. Animated objects need manual review."""
from pathlib import Path
import sys
import numpy as np
from PIL import Image
folder=Path(__file__).resolve().parents[1]/'Saved/Screenshots'
def measure(path,prefix):
    frames=[]
    for i in range(4):
        with Image.open(path/f'{prefix}{i}.png') as image:
            w,h=image.size
            # Exclude status bar, hands and objective text.
            frames.append(np.asarray(image.convert('RGB'),dtype=np.int16)[h//9:h//2,w//4:3*w//4])
    delta=np.abs(np.diff(frames,axis=0)).mean(axis=-1)
    return delta.mean(),(delta>12).mean()*100
if len(sys.argv)>1:
    print('Previous grate',measure(Path(sys.argv[1]),'Grate'))
for view in ('Grate','Helm','Lounge','Bay15_','Bay33_','Bay61_','Bay142_'):
    avg,large=measure(folder,view)
    print(f'{view:10} mean RGB change {avg:.3f}/255, changes over 12 levels {large:.3f}%')
