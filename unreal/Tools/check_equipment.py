"""Validate the runtime equipment files before cooking. Requires NumPy."""
from pathlib import Path
import numpy as np

root = Path(__file__).resolve().parents[1]/'Content/Equipment'
for name in [*map(str, range(12)), 'Right', 'Left', 'Brace']:
    data = (root/(name+'.bin')).read_bytes()
    count, indices = map(int, np.frombuffer(data, '<u4', 2))
    mesh = np.frombuffer(data, '<f4', 12*count, 8).reshape(count, 12)
    assert np.isfinite(mesh).all(), name
    assert ((mesh[:, 6:8] >= 0) & (mesh[:, 6:8] <= 1)).all(), name
    triangles = np.frombuffer(data, '<u4', indices, 8+count*48)
    assert indices % 3 == 0 and triangles.max() < count, name
    end = 8+count*48+indices*4
    if name.isdecimal():
        assert len(data) == end, name
        # Only first-row surface swatches are used. Browser labels occupied rows 2–4.
        assert (mesh[:, 7] < .25).all(), name
        continue
    target = np.frombuffer(data, '<f4', offset=end).reshape(count, 6)
    assert np.isfinite(target).all(), name
    # Both normals are interpolated during play. Opposing endpoints would
    # cancel at midpose and leave an unlit spot on a bending glove.
    for normal in (mesh[:, 3:6], target[:, 3:6]):
        assert np.allclose(np.linalg.norm(normal, axis=1), 1., atol=.001), name
    assert (np.linalg.norm(mesh[:, 3:6]+target[:, 3:6], axis=1) > .001).all(), name
    distance = np.linalg.norm(target[:, :3]-mesh[:, :3], axis=1)
    assert distance.max() > .1 and (distance < .0001).any(), name
    print(name, count, 'vertices,', sum(distance > .001), 'deformed')
print('All 15 equipment files passed')
