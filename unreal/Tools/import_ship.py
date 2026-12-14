"""UE Python commandlet. Import original art and author reusable PBR surface instances."""
from pathlib import Path
import json
import unreal as u
folder=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))/'Intermediate/Rooms'
tools=u.AssetToolsHelpers.get_asset_tools()
lib=u.EditorAssetLibrary
ml=u.MaterialEditingLibrary
def load(path):
    return lib.load_asset(path) if lib.does_asset_exist(path) else None

def import_one(f, dest, mesh=False):
    asset=load(dest+'/'+f.stem)
    if asset and not (folder/'reimport').exists(): return asset
    t=u.AssetImportTask()
    t.filename=str(f)
    t.destination_path=dest
    t.automated=True
    t.replace_existing=True
    t.save=True
    if mesh:
        t.factory=u.FbxFactory()
        o=u.FbxImportUI()
        o.set_editor_property('automated_import_should_detect_type',False)
        o.set_editor_property('mesh_type_to_import',u.FBXImportType.FBXIT_STATIC_MESH)
        o.import_materials=False
        o.import_textures=False
        o.import_as_skeletal=False
        s=o.static_mesh_import_data
        for k,v in dict(combine_meshes=True,auto_generate_collision=False,convert_scene=False,convert_scene_unit=False,generate_lightmap_u_vs=False,build_nanite=False).items():
            s.set_editor_property(k,v)
        t.options=o
    tools.import_asset_tasks([t])
    if not t.imported_object_paths: raise RuntimeError('Import failed '+str(f))
    return lib.load_asset(t.imported_object_paths[0])

def master(glass):
    name='M_Glass' if glass else 'M_Airship'
    m=load('/Game/Surface/'+name)
    if m: return m
    m=tools.create_asset(name,'/Game/Surface',u.Material,u.MaterialFactoryNew())
    m.set_editor_property('two_sided',True)
    def node(cls,x,y,**kw):
        n=ml.create_material_expression(m,cls,x,y)
        for k,v in kw.items(): n.set_editor_property(k,v)
        return n
    def scalar(param,y,default):
        return node(u.MaterialExpressionScalarParameter,-440,y,parameter_name=param,default_value=default)
    def connect(n,prop):
        if not ml.connect_material_property(n,'',getattr(u.MaterialProperty,'MP_'+prop)): raise ValueError(prop)
    if glass:
        m.set_editor_property('blend_mode',u.BlendMode.BLEND_TRANSLUCENT)
        opacity=scalar('Alpha',60,.2)
    else:
        connect(scalar('Metal',80,.3),'METALLIC')
        # Fine oxidation breaks up the specular reflection on painted steel and brass.
        grain=node(u.MaterialExpressionNoise,-1020,80,scale=.085,levels=3,quality=1,output_min=-.09,output_max=.14)
        variation=node(u.MaterialExpressionAdd,-200,140)
        ml.connect_material_expressions(grain,'',variation,'A')
        ml.connect_material_expressions(scalar('Wear',220,.52),'',variation,'B')
        connect(variation,'ROUGHNESS')
    for key,y,prop in [('Albedo',-420,'BASE_COLOR'),('Glow',420,'EMISSIVE_COLOR')]:
        tex=node(u.MaterialExpressionTextureSampleParameter2D,-950,y,parameter_name=key+'Map',texture=lib.load_asset('/Engine/EngineResources/WhiteSquareTexture'))
        vec=node(u.MaterialExpressionVectorParameter,-950,y+260,parameter_name=key,default_value=u.LinearColor(1,1,1,1))
        mul=node(u.MaterialExpressionMultiply,-310,y)
        ml.connect_material_expressions(tex,'RGB',mul,'A')
        ml.connect_material_expressions(vec,'',mul,'B')
        connect(mul,prop)
        if glass and key=='Albedo':
            mask=node(u.MaterialExpressionMultiply,-220,90)
            ml.connect_material_expressions(tex,'A',mask,'A')
            ml.connect_material_expressions(opacity,'',mask,'B')
            connect(mask,'OPACITY')
    ml.recompile_material(m)
    lib.save_loaded_asset(m)
    return m

def instance(name,d):
    key='MI_'+name
    mi=load('/Game/Surface/'+key) or tools.create_asset(key,'/Game/Surface',u.MaterialInstanceConstant,u.MaterialInstanceConstantFactoryNew())
    alpha=d.get('opacity',1)
    ml.set_material_instance_parent(mi,master(alpha<.98 or d.get('alpha_mode')=='BLEND'))
    for k,v in [('Metal',d.get('metallic',0)),('Wear',max(.19,d.get('roughness',.7))),('Alpha',alpha)]:
        ml.set_material_instance_scalar_parameter_value(mi,k,v)
    for k,key,value in [('Albedo','base_color',1),('Glow','emission_color',d.get('emission_strength',0)*3)]:
        tex=d.get(key.replace('_color','')+'_texture') or d.get(key+'_texture')
        if tex:
            image=import_one(folder/tex,'/Game/Labels')
            ml.set_material_instance_texture_parameter_value(mi,k+'Map',image)
        rgb=d.get(key,[0,0,0])[:3]
        if tex and max(rgb)<.01: rgb=[1]*3
        ml.set_material_instance_vector_parameter_value(mi,k,u.LinearColor(*[c*value for c in rgb],1))
    ml.update_material_instance(mi)
    lib.save_loaded_asset(mi)
    return mi

slots={**json.loads((folder/'materials.json').read_text()),**json.loads((folder/'decks.json').read_text()),
       'Snow':dict(base_color=[.62,.72,.82]),'Granite':dict(base_color=[.105,.13,.16])}
for source in sorted(folder.glob('*.fbx')):
    mesh=import_one(source,'/Game/Ship',True)

    info=mesh.get_editor_property('static_materials')
    names=[str(slot.get_editor_property('material_slot_name')) for slot in info]
    u.log('SHIP '+source.stem+' '+str(mesh.get_bounding_box())+' '+str(names[:3]))
    for i,key in enumerate(names):
        if key not in slots: raise ValueError('Unmapped '+key)
        info[i].set_editor_property('material_interface',instance(key,slots[key]))
    # Rebuild the distance field once for all slots.
    mesh.set_editor_property('static_materials',info)
    body=mesh.get_editor_property('body_setup')
    body.set_editor_property('collision_trace_flag',u.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
    lib.save_loaded_asset(mesh,False)

for source in sorted((folder/'Audio').glob('*.wav')): import_one(source,'/Game/Audio')
u.log('SHIP IMPORT COMPLETE')
