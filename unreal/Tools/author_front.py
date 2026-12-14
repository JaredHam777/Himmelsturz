"""Run with UE Python. Produces materials and terrain used by the native flight code."""
from pathlib import Path
import unreal as u
root=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
out=root/'Intermediate'
lib=u.EditorAssetLibrary
ml=u.MaterialEditingLibrary
tools=u.AssetToolsHelpers.get_asset_tools()
dest='/Game/Weather'
def setp(obj,**data):
    for k,v in data.items(): obj.set_editor_property(k,v)
    return obj
def ingest(file,mesh=False):
    path=dest+'/'+file.stem
    if lib.does_asset_exist(path): return lib.load_asset(path)
    task=setp(u.AssetImportTask(),filename=str(file),destination_path=dest,automated=True,save=True)
    if mesh:
        task.factory=u.FbxFactory()
        opt=setp(u.FbxImportUI(),automated_import_should_detect_type=False,mesh_type_to_import=u.FBXImportType.FBXIT_STATIC_MESH,import_materials=False,import_textures=False,import_as_skeletal=False)
        setp(opt.static_mesh_import_data,combine_meshes=True,auto_generate_collision=False,convert_scene=False,convert_scene_unit=False,generate_lightmap_u_vs=False,build_nanite=False)
        task.options=opt
    tools.import_asset_tasks([task])
    return lib.load_asset(task.imported_object_paths[0])
def linear(file):
    t=ingest(out/file)
    setp(t,srgb=False,compression_settings=u.TextureCompressionSettings.TC_MASKS)
    lib.save_loaded_asset(t,False)
    return t
def make(name,unlit=False):
    global mat
    key=dest+'/'+name
    if lib.does_asset_exist(key):
        mat=lib.load_asset(key)
        raise RuntimeError("A material already exists. Use an updated shader node or move its generated asset to a backup first.")
    else: mat=tools.create_asset(name,dest,u.Material,u.MaterialFactoryNew())
    setp(mat,two_sided=True)
    if unlit: setp(mat,shading_model=u.MaterialShadingModel.MSM_UNLIT)
def node(kind,x,y,**kw):
    return setp(ml.create_material_expression(mat,getattr(u,'MaterialExpression'+kind),x,y),**kw)
def wire(src,end,key='',channel=''):
    if not ml.connect_material_expressions(src,channel,end,key): raise RuntimeError(str((src,key,channel)))
def output(n,prop):
    if not ml.connect_material_property(n,'',getattr(u.MaterialProperty,'MP_'+prop)):raise RuntimeError(prop)
def finish():
    ml.recompile_material(mat)
    lib.save_loaded_asset(mat,False)
    u.log('AUTHORED '+mat.get_name())
surface=lib.load_asset('/Game/Surface/M_Airship')
setp(surface,used_with_instanced_static_meshes=True)
ml.recompile_material(surface)
lib.save_loaded_asset(surface,False)
weave=ingest(out/'Weave.png') if lib.does_asset_exist(dest+'/Weave') else linear('Weave.png')
for eye in (False,True):
    if lib.does_asset_exist(dest+('/M_Eyes' if eye else '/M_Crew')): continue
    make('M_Eyes' if eye else 'M_Crew',eye)
    vc=node('VertexColor',-650,0)
    mult=node('Multiply',-250,0)
    wire(vc,mult,'A')
    if eye:
        wire(node('Constant',-500,180,r=7.),mult,'B')
        output(mult,'EMISSIVE_COLOR')
    else:
        tex=node('TextureSample',-650,220,texture=weave,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_MASKS)
        wire(tex,mult,'B','RGB')
        output(mult,'BASE_COLOR')
        output(node('Constant',-270,250,r=.72),'ROUGHNESS')
    finish()
field=ingest(out/'Front.png') if lib.does_asset_exist(dest+'/Front') else linear('Front.png')
for terrain in (False,True):
    if terrain and not (out/'Peaks/PennineAlbedo.png').exists(): break
    key=dest+('/M_Pennine' if terrain else '/M_Front')
    if lib.does_asset_exist(key):
        mat=lib.load_asset(key)
        expr=ml.get_material_property_input_node(mat,u.MaterialProperty.MP_EMISSIVE_COLOR)
        code=(root/'Tools/front.hlsl').read_text()
        if terrain: code='#define TERRAIN_VIEW 1\n'+code+'\n#undef TERRAIN_VIEW'
        setp(expr,code=code)
        finish()
        continue
    make('M_Pennine' if terrain else 'M_Front',True)
    if not terrain: setp(mat,is_sky=True)
    args={
      'ViewRay':node('CameraVectorWS',-900,-500),
      'Field':node('TextureObject',-900,-300,texture=field,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_MASKS),
      'Seconds':node('Time',-900,0),
      'Flight':node('VectorParameter',-900,160,parameter_name='Flight',default_value=u.LinearColor(0,-4096,1,0)),
      'Flash':node('ScalarParameter',-900,450,parameter_name='Flash',default_value=0.)}
    if terrain:
        alpine=ingest(out/'Peaks/PennineAlbedo.png')
        args['Alpine']=node('TextureObject',-1100,750,texture=alpine)
        args['UV']=node('TextureCoordinate',-1100,1020)
        args['Slope']=node('PixelNormalWS',-1100,1180)
        dist=node('Distance',-850,1420)
        wire(node('WorldPosition',-1300,1370),dist,'A')
        wire(node('CameraPositionWS',-1300,1560),dist,'B')
        travel=node('Multiply',-630,1420,const_b=.01)
        wire(dist,travel,'A')
        args['Travel']=travel
    code=(root/'Tools/front.hlsl').read_text()
    if terrain: code='#define TERRAIN_VIEW 1\n'+code+'\n#undef TERRAIN_VIEW'
    expr=node('Custom',-360,0,code=code,output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,inputs=[setp(u.CustomInput(),input_name=k) for k in args])
    for k,v in args.items(): wire(v,expr,k,'RGBA' if k=='Flight' else '')

    output(expr,'EMISSIVE_COLOR')
    finish()
if (out/'Peaks/Pennine.fbx').exists() and not lib.does_asset_exist(dest+'/Pennine'):
    mesh=ingest(out/'Peaks/Pennine.fbx',True)
    mesh.set_material(0,lib.load_asset(dest+'/M_Pennine'))
    lib.save_loaded_asset(mesh,False)
    u.log('PEAKS READY '+str(mesh.get_bounding_box()))
