"""Build a conventional editable level using UE's editor subsystems."""
import unreal as u
from pathlib import Path
import json
project=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
assets=u.EditorAssetLibrary
editor=u.get_editor_subsystem(u.LevelEditorSubsystem)
actors=u.get_editor_subsystem(u.EditorActorSubsystem)
level='/Game/Airship'
if assets.does_asset_exist(level):
    if not editor.load_level(level): raise RuntimeError('Cannot open Airship')
    for actor in actors.get_all_level_actors():
        if 'ShipBuilder' in actor.tags: actors.destroy_actor(actor)
elif not editor.new_level(level): raise RuntimeError('Cannot create Airship')

def spawn(cls,name,pos=(0,0,0),yaw=0):
    obj=actors.spawn_actor_from_class(cls,u.Vector(*pos),u.Rotator(0,0,yaw))
    obj.set_actor_label(name)
    obj.tags=['ShipBuilder',name]
    return obj

def configure(obj,**values):
    for k,v in values.items(): obj.set_editor_property(k,v)

for name,x,y,z,yaw in [
    ('Hall',0,0,0,0),('Engine',0,0,-600,0),('Lab',-3700,0,0,180),
    ('Lounge',-600,1100,0,180),('Bridge',3500,0,0,0),('Radio',1700,0,0,0),
    ('Decks',0,0,0,0),('Exterior',0,0,0,0),('Pennine',0,409600,0,0)]:
    mesh=assets.load_asset('/Game/Ship/'+name)
    if not mesh: raise ValueError(name)
    obj=spawn(u.StaticMeshActor,name,(x,y,z),yaw)
    c=obj.static_mesh_component
    c.set_static_mesh(mesh)
    c.set_mobility(u.ComponentMobility.MOVABLE if name=='Pennine' else u.ComponentMobility.STATIC)
    if name in ('Pennine','Exterior'):
        c.set_collision_profile_name('NoCollision')
        if name=='Pennine': c.set_cast_shadow(False)
    else:
        c.set_collision_profile_name('BlockAll')
    u.log('PLACED '+name+' '+str(obj.get_actor_bounds(False)))

spawn(u.PlayerStart,'Arrival',(-2400,0,99))
spawn(u.SkyAtmosphere,'Alpine sky')
cloud=spawn(u.VolumetricCloud,'Alpine front').get_component_by_class(u.VolumetricCloudComponent)
configure(cloud,layer_bottom_altitude=.85,layer_height=3.5,material=assets.load_asset('/Engine/EngineSky/VolumetricClouds/m_SimpleVolumetricCloud_Inst'))
sun=spawn(u.DirectionalLight,'December afternoon',(0,0,4800))
sun.set_actor_rotation(u.Rotator(0,-18,-116),False)
light=sun.get_component_by_class(u.DirectionalLightComponent)
light.set_mobility(u.ComponentMobility.MOVABLE)
light.set_intensity(6.5)
light.set_light_color(u.LinearColor(1,.80,.61,1))
configure(light,atmosphere_sun_light=True,light_source_angle=2.0)
sky=spawn(u.SkyLight,'Cloud bounce',(0,0,4300)).get_component_by_class(u.SkyLightComponent)
sky.set_mobility(u.ComponentMobility.MOVABLE)
sky.set_intensity(1.35)
configure(sky,real_time_capture=True)
fog=spawn(u.ExponentialHeightFog,'Snow haze',(0,0,-32000)).get_component_by_class(u.ExponentialHeightFogComponent)
configure(fog,fog_density=.012,fog_height_falloff=.07,enable_volumetric_fog=True,volumetric_fog_distance=8000.0)
volume=spawn(u.PostProcessVolume,'Flight exposure')
pp=volume.get_editor_property('settings')
for key,value in dict(auto_exposure_min_brightness=-1.6,auto_exposure_max_brightness=4.0,auto_exposure_bias=.65,bloom_intensity=.32,vignette_intensity=.31).items():
    configure(pp,**{'override_'+key:True,key:value})
configure(volume,unbound=True,settings=pp)
fixtures=[]
for src in ('rooms','decks'):
    fixtures+=json.loads((project/'Intermediate/Rooms'/(src+'_lights.json')).read_text())
for i,f in enumerate(fixtures):
    if not f['intensity']: continue
    a=spawn(u.PointLight,f['room']+' lamp %03d'%i,f['position'])
    l=a.get_component_by_class(u.PointLightComponent)
    l.set_mobility(u.ComponentMobility.MOVABLE)
    configure(l,intensity_units=u.LightUnits.CANDELAS,source_radius=7.0,soft_source_radius=16.0,
              attenuation_radius=max(260,min(1200,f['range'] or 800)),volumetric_scattering_intensity=.34)
    l.set_intensity(max(5,f['intensity']*2.1))
    l.set_light_color(u.LinearColor(*f['color'][:3],1))
    l.set_cast_shadows(f['intensity']>=85)
actors.select_nothing()
if not editor.save_current_level(): raise RuntimeError('Cannot save Airship')
u.log('AIRSHIP LEVEL COMPLETE')
