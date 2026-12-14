"""Run after import_ship.py and surface_audit.py. Avoid shader cost on ordinary surfaces."""
import json
from pathlib import Path
import unreal as u
lib=u.EditorAssetLibrary
ml=u.MaterialEditingLibrary
folder='/Game/Surface/'
layers=json.loads((Path(__file__).resolve().with_name('SurfaceLayers.json')).read_text())
base=lib.load_asset(folder+'M_Airship')
path=folder+'M_LayeredAirship'
if not lib.does_asset_exist(path):
    mat=lib.duplicate_asset(folder+'M_Airship',path)
else:
    mat=lib.load_asset(path)
if 'SurfaceBias' not in map(str,ml.get_scalar_parameter_names(mat)):
    param=ml.create_material_expression(mat,u.MaterialExpressionScalarParameter,-410,800)
    param.set_editor_property('parameter_name','SurfaceBias')
    if not ml.connect_material_property(param,'',u.MaterialProperty.MP_PIXEL_DEPTH_OFFSET):
        raise RuntimeError('Cannot connect depth')
    ml.recompile_material(mat)
    lib.save_loaded_asset(mat,False)
count=0
for key,bias in layers.items():
    mi=lib.load_asset(folder+key)
    parent=mi.get_editor_property('parent')
    if parent not in (base,mat):
        u.log('Skipped '+key)
        continue
    if bias==0 and parent==base: continue
    ml.set_material_instance_parent(mi,mat if bias else base)
    if bias and not ml.set_material_instance_scalar_parameter_value(mi,'SurfaceBias',bias):
        raise RuntimeError(key)
    ml.update_material_instance(mi)
    if not lib.save_loaded_asset(mi,False): raise RuntimeError(key)
    count+=1
u.log('SURFACE LAYERS SAVED '+str(count))
