"""UE Python commandlet. Generate the first-person surface from the equipment atlas."""
from pathlib import Path
import unreal as u

lib = u.EditorAssetLibrary
ml = u.MaterialEditingLibrary
tools = u.AssetToolsHelpers.get_asset_tools()
dest = '/Game/Weather'
root = Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
task = u.AssetImportTask()
task.filename = str(root/'Intermediate/atlas.png')
task.destination_path = dest
task.automated = task.save = task.replace_existing = True
tools.import_asset_tasks([task])
atlas = lib.load_asset(dest+'/atlas')
name = 'M_Equipment'
mat = lib.load_asset(dest+'/'+name) if lib.does_asset_exist(dest+'/'+name) else tools.create_asset(name,dest,u.Material,u.MaterialFactoryNew())
ml.delete_all_material_expressions(mat)

def node(kind,x,y,**props):
    expr = ml.create_material_expression(mat,getattr(u,'MaterialExpression'+kind),x,y)
    for key,value in props.items():
        expr.set_editor_property(key,value)
    return expr

def wire(src,end,key,channel=''):
    assert ml.connect_material_expressions(src,channel,end,key)

def output(expr,key,channel=''):
    assert ml.connect_material_property(expr,channel,getattr(u.MaterialProperty,'MP_'+key))

color = node('VertexColor',-1050,0)
surface = node('Multiply',-640,0)
wire(color,surface,'A')
wire(node('TextureSample',-1050,260,texture=atlas),surface,'B','RGB')
output(surface,'BASE_COLOR')
output(color,'ROUGHNESS','A')
metal = node('Multiply',-430,-220,const_b=8.)
delta = node('Subtract',-670,-220,const_a=.45)
wire(color,delta,'B','A')
wire(delta,metal,'A')
output(metal,'METALLIC')
fill = node('Multiply',-320,300,const_b=.24)
wire(surface,fill,'A')
output(fill,'EMISSIVE_COLOR')
ml.recompile_material(mat)
lib.save_loaded_asset(mat,False)
