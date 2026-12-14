"""Blender 5.2 background authoring. Coordinates below use forward, right, up."""
import bpy as b
from mathutils import Vector, Quaternion
from math import sin, cos, pi
from pathlib import Path
import struct

root = Path(__file__).resolve().parents[1]
dest = root/'Intermediate/Equipment'
dest.mkdir(exist_ok=True,parents=True)
b.ops.wm.read_factory_settings(use_empty=True)
hide = (.046,.024,.014,.56)
dark = (.057,.025,.016,.68)
edge = (.117,.065,.037,.58)
flax = (.43,.277,.14,.78)
wool = (.028,.042,.058,.89)


def vec(p):
    return Vector((p[0],-p[1],p[2]))

def smooth(x):
    t=max(0,min(1,x))
    return t*t*(3-2*t)

def build(name):
    right=name=='Right'
    brace=name=='Brace'
    s=1 if right else -1
    wrist=Vector((-1.009,.165,-1.149) if right else
                 (-.729,-.892,-1.227) if brace else (-.45,-.89,-1.04))
    elbow=wrist+Vector((-2.9,2.0 if right else -3.85,-2.68))
    palm=Vector((-.27,.29,-.88) if right else
                (.19,-.68,-1.01) if brace else (0,-.22,-.59))
    bones=[('Forearm',elbow,wrist,None,0),('Palm',wrist,palm,'Forearm',-.13 if right else .33)]
    vertices,faces,attrs,weights=[],[],[],[]


    def sweep(points,radii,color,aspect=1,fold=0,n=16):
        # Parallel transport holds the elliptical cross section through tight bends.
        points=list(map(Vector,points))
        start=len(vertices)
        axis=None
        for i,(p,r) in enumerate(zip(points,radii,strict=True)):
            t=i/(len(points)-1)
            tangent=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
            if axis is None:
                axis=Vector((0,0,1)) if abs(tangent.z)<.93 else Vector((0,1,0))
            axis=(axis-tangent*axis.dot(tangent)).normalized()
            across=tangent.cross(axis)
            f=smooth(((p-wrist).dot((palm-wrist).normalized())+.42)/.81)
            w={'Forearm':1-f,'Palm':f}
            for j in range(n):
                a=2*pi*j/n
                ripple=fold*(sin(5*a+6*t)+.55*cos(9*a-7*t)+.4*sin(24*t+3*a))
                v=p+(axis*(aspect*cos(a))+across*sin(a))*r*(1+ripple)
                vertices.append(vec(v))
                weights.append(w)
                shade=(.83+.14*cos(a)+ripple*2)
                attrs.append((.503+.242*j/n,.003+.242*t,*(c*shade for c in color[:3]),color[3]))
                if i:
                    k=start+(i-1)*n+j
                    q=start+(i-1)*n+(j+1)%n
                    faces.extend([(k,k+n,q),(q,k+n,q+n)])
        # Close both ends before merging the organic volumes.
        end=len(vertices)-n
        for j in range(1,n-1):
            faces.extend([(start,start+j,start+j+1),(end,end+j+1,end+j)])
    arm=lambda t: elbow.lerp(wrist,t)
    def band(ts,rs,c,fold=.008):
        sweep([arm(t) for t in ts],rs,c,.88,fold,32)
    band([0,.28,.49,.58,.62,.68,.73,.76,.8,.83,.89,.93],
         [.91,.86,.81,.86,.74,.82,.73,.72,.62,.57,.48,.41],wool,.048)
    band([.77,.782,.79,.85,.87,.92,.98,1.04,1.08],
         [.65,.804,.814,.76,.727,.67,.586,.493,.408],hide)
    for t,r in [(.79,.818),(.86,.759),(.95,.649)]:
        band([t-.008,t,t+.008],[r-.02,r+.014,r-.021],edge)
    band([.87,.88,.90,.935,.945],[.705,.75,.733,.703,.67],dark)
    # Waxed stitches following the cuff roll.
    axis=(wrist-elbow).normalized()
    up=Vector((0,0,1))
    up=(up-axis.dot(up)*axis).normalized()
    side=axis.cross(up)
    for i in range(34):
        def stitch_point(a):
            return arm(.835)+(.88*cos(a)*up+sin(a)*side)*.778
        a=2*pi*i/34
        sweep([stitch_point(a+t) for t in (0,.02,.10,.12)],[.004,.012,.012,.004],flax,n=6)
    # The CC0 MakeHuman right hand is stored in wrist space. Fit its original
    # quads and joint weights to the three poses before adding glove thickness.
    import numpy as np
    import bmesh
    base=np.load(root/'Art/HandBase.npz')
    joints=base['joints']
    skin=base['weights']
    def norm(v):
        return v/np.linalg.norm(v)
    def frame(direction,lateral):
        x=norm(direction)
        z=norm(np.cross(x,lateral))
        return np.column_stack([x,np.cross(z,x),z])
    if right:
        knuckle=np.array([.221,.5,-.917])
        lateral=np.array([.103,0,1.])
        thumb=[[-.83,.054,-.881],[-.754,-.231,-.718],[-.414,-.448,-.514],[-.061,-.437,-.497]]
    elif brace:
        knuckle=np.array([.389,-.69,-1.092])
        lateral=np.array([.106,0,1.])
        thumb=[[-.53,-.798,-1.01],[-.397,-.737,-.745],[.034,-.687,-.611],[.307,-.621,-.559]]
    else:
        knuckle=np.array([0,.102,-.63])
        lateral=np.array([1.,0,.09])
        thumb=[[-.258,-.754,-.859],[-.374,-.627,-.501],[-.169,-.531,-.205],[.177,-.467,-.125]]
    origin=np.array(wrist)
    basis=np.column_stack([(knuckle-origin)/.915,lateral*1.34,
            norm(np.cross(knuckle-origin,lateral))*(-s)*1.35])
    # The source's third axis points out of the back of the hand.
    targets=[np.array(thumb)]
    for i in range(4):
        k=[.018,.06,.015,-.089][i]
        reach=[.136,.072,.113,.253][i]
        z=[-.531,-.797,-1.054,-1.295][i]
        if right:
            line=[[.193+k,.486,z],[.565+k,.284,z+.037],[.532+k,-.146,z+.019],[reach,-.361,z-.026]]
        elif brace:
            z-=.211
            line=[[.368+k,-.678,z],[.737+k,-.394,z+.036],[.778+k,.037,z+.042],[.536+k,.385-reach*.55,z]]
        else:
            x=[.381,.117,-.149,-.383][i]
            line=[[x,.078,-.61],[x,.467+k,-.414],[x,.532+k,-.134],[x,.382+k,.16-reach*.53]]
        targets.append(np.array(line))
    points=base['points']
    mapped=origin+points@basis.T
    # Crossfade the palm into the knuckle fan. Respect the interdigital webs.
    for i in range(1,5):
        delta=targets[i][0]-origin-basis@joints[i,0]
        falloff=np.exp(-np.square((points[:,1]-joints[i,0,1])/.132))*np.clip((points[:,0]-.3)/.55,0,1)
        mapped+=falloff[:,None]*delta
    # Fit a continuous leather wrist under the turned cuff.
    for idx,point in enumerate(points):
        a=smooth((.38-point[0])/.52)
        local=point[0]*1.31*(wrist-elbow).normalized()
        mapped[idx]=(1-a)*mapped[idx]+a*(origin+np.array(local)+basis[:,1:]@point[1:]*1.23)
    mapped*=np.maximum(0,1-skin.sum(axis=(1,2)))[:,None]
    digits=['Thumb','Index','Middle','Ring','Little']
    for i,(src,dst) in enumerate(zip(joints,targets)):
        finger=digits[i]
        for j in range(3):
            start,end=dst[j:j+2]
            key=finger+str(j)
            turn=(-1 if right else 1)
            if not i and not brace: turn=-turn
            angle=turn*([.12,.12,.05] if not i else [.19,.32,.19])[j]
            bones.append((key,Vector(start),Vector(end),'Palm' if j==0 else finger+str(j-1),angle))
            ray=src[j+1]-src[j]
            ref=np.array([0.,1.,0.]) if i else np.array([0.,0.,1.])
            srcframe=frame(ray,ref)
            dstframe=frame(end-start,lateral if i else basis[:,2])
            dstframe[:,2]*=-s
            local=(points-src[j])@srcframe
            local[:,0]*=np.linalg.norm(end-start)/np.linalg.norm(ray)
            local[:,1:]*=1.4
            mapped+=skin[:,i,j,None]*(start+local@dstframe.T)
    # One subdivision pass and a lining over the nail detail form the leather shell.
    raw=b.data.meshes.new('Hand')
    raw.from_pydata([vec(v) for v in mapped],[],base['quads'][:,::s].tolist())
    shell=b.data.objects.new('Lining',raw)
    b.context.collection.objects.link(shell)
    for key,*_ in bones:
        shell.vertex_groups.new(name=key)
    for idx,(pt,w) in enumerate(zip(points,skin)):
        forearm=1-smooth((pt[0]+.18)/.57)
        rem=max(0.,1.-w.sum())
        values=[forearm*rem,(1-forearm)*rem,*w.flatten()]
        for group,value in zip(shell.vertex_groups,values):
            if value>.0001: group.add([idx],float(value),'REPLACE')
    sub=shell.modifiers.new('Glove surface','SUBSURF')
    sub.levels=1
    b.context.view_layer.update()
    evaluated=shell.evaluated_get(b.context.evaluated_depsgraph_get())
    bm=bmesh.new()
    bm.from_mesh(evaluated.data)
    for _ in range(5):
        bmesh.ops.smooth_vert(bm,verts=list(bm.verts),factor=.48,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bm.faces.index_update()
    bm.verts.index_update()
    bm.normal_update()
    offset=len(vertices)
    layer=bm.verts.layers.deform.active
    for v in bm.verts:
        w={bones[i][0]:a for i,a in v[layer].items()}
        weights.append(w)
        p=v.co
        d=(vec(p)-wrist).dot((palm-wrist).normalized())
        crease=sin(d*28+p.z*4)*max(0,1-abs(d-.45)*3)
        vertices.append(p+v.normal*(.042+.005*crease))
        shade=.79+.11*v.normal.z+.123*sin(145*p.x+73*p.y+181*p.z)+.07*crease
        thumb=sum(w.get('Thumb'+str(i),0.) for i in range(3))
        shade*=1-.32*smooth((thumb-.15)/.44)
        if .22<thumb<.36: shade*=.51
        if d<.44: shade*=.65
        if abs(d-.44)<.022: shade*=1.42
        attrs.append((.875,.12,*(c*shade for c in hide[:3]),.68))
    # Trace the leather thumb reinforcement over the fitted surface. Barycentric
    # interpolation gives the stitched thread the same deformation as its backing.
    from mathutils.bvhtree import BVHTree
    from mathutils.geometry import barycentric_transform
    V=Vector
    bm.faces.ensure_lookup_table()
    surface=BVHTree.FromBMesh(bm)
    def pin(point):
        loc,no,face,_=surface.find_nearest(point)
        tri=bm.faces[face].verts
        factors=barycentric_transform(loc,*(v.co for v in tri),V((1,0,0)),V((0,1,0)),V((0,0,1)))
        skinning={}
        for vertex,factor in zip(tri,factors):
            for key,value in weights[offset+vertex.index].items():
                skinning[key]=skinning.get(key,0)+max(0,factor)*value
        return loc+no*.043,skinning
    def thread(a,c,r,color):
        pa,wa=pin(a)
        pc,wc=pin(c)
        if (pc-pa).length<.001 or (pc-pa).length>.145: return
        begin=len(weights)
        sweep([vec(pa),vec(pa.lerp(pc,.18)),vec(pa.lerp(pc,.82)),vec(pc)],[r*.6,r,r,r*.6],color,n=7)
        for j in range(28):
            t=(j//7)/3
            weights[begin+j]={key:wa.get(key,0)*(1-t)+wc.get(key,0)*t for key in wa.keys()|wc.keys()}
    guide=([(-.969,-.182,-1.175),(-.978,-.286,-.934),(-.856,-.365,-.768),(-.641,-.491,-.573),(-.393,-.615,-.467),(-.117,-.626,-.486)]
        if right else [(-.725,-1.196,-1.21),(-.531,-1.135,-.998),(-.384,-.992,-.742),(-.247,-.883,-.622),(.061,-.822,-.566),(.253,-.778,-.562)]
        if brace else [(-.687,-.985,-1.01),(-.611,-.833,-.737),(-.571,-.738,-.451),(-.408,-.709,-.29),(-.146,-.655,-.142),(.158,-.649,-.1)])
    for a,c in zip(guide,guide[1:]):
        for j in range(4):
            a0=vec(a).lerp(vec(c),j/4)
            a1=vec(a).lerp(vec(c),(j+1)/4)
            thread(a0,a1,.011,dark)
            thread(a0,a0.lerp(a1,.55),.012,edge)
    faces.extend(tuple(offset+v.index for v in f.verts) for f in bm.faces)
    bm.free()
    b.data.objects.remove(shell,do_unlink=True)
    data=b.data.armatures.new(name)
    rig=b.data.objects.new(name+' armature',data)
    b.context.collection.objects.link(rig)
    rig.show_in_front=True
    rig.data.display_type="STICK"
    b.context.view_layer.objects.active=rig
    b.ops.object.mode_set(mode='EDIT')
    for key,a,c,parent,angle in bones:
        bone=data.edit_bones.new(key)
        bone.head,bone.tail=vec(a),vec(c)
        if parent: bone.parent=data.edit_bones[parent]
    b.ops.object.mode_set(mode='OBJECT')
    mesh=b.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    obj=b.data.objects.new(name,mesh)
    b.context.collection.objects.link(obj)
    for f in mesh.polygons: f.use_smooth=True
    for key,*_ in bones:
        group=obj.vertex_groups.new(name=key)
        for i,w in enumerate(weights):
            if w.get(key,0)>0: group.add([i],w[key],'REPLACE')
    mod=obj.modifiers.new('Weighted glove','ARMATURE')
    mod.object=rig
    mod.use_deform_preserve_volume=True
    def sample():
        b.context.view_layer.update()
        evaluated=obj.evaluated_get(b.context.evaluated_depsgraph_get())
        return [(*vec(v.co),*vec(v.normal)) for v in evaluated.data.vertices]
    rest=sample()
    for key,a,c,parent,angle in bones:
        pb=rig.pose.bones[key]
        pb.keyframe_insert('rotation_quaternion',frame=1)
        axis=Vector((0,1,0) if key=='Palm' else (1,0,0) if name=='Left' else (0,0,1))
        pb.rotation_quaternion=Quaternion(pb.bone.matrix_local.to_3x3().inverted() @ axis,angle)
        pb.keyframe_insert('rotation_quaternion',frame=16)
    b.context.scene.frame_set(16)
    opened=sample()
    assert max((Vector(a[:3])-Vector(c[:3])).length for a,c in zip(rest,opened))>.1
    with (dest/(name+'.bin')).open('wb') as out:
        out.write(struct.pack('<II',len(rest),len(faces)*3))
        for v,col in zip(rest,attrs): out.write(struct.pack('<12f',*v,*col))
        for tri in faces: out.write(struct.pack('<3I',*tri))
        for v in opened: out.write(struct.pack('<6f',*v))
    b.context.scene.frame_set(1)
    obj.location.x=rig.location.x={'Right':0,'Brace':6,'Left':12}[name]
    print(name,len(rest),len(faces),'triangles')

for part in ('Right','Brace','Left'): build(part)
b.context.scene.frame_end=16
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(root/'Intermediate/FlightGloves.blend'))
