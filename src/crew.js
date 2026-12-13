import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// One vertex-coloured mesh per rigid section. Only transforms are cloned per actor.
const uniforms = [0x434f5d, 0x756751, 0x59604b]
// A tile of pitted, stained canvas. Local planar UVs keep it attached to the joints.
function weave(){
  let seed=4723
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const n=256, data=new Uint8Array(n*n*4)
  const grid=Float32Array.from({length:n*n},random)
  function noise(x,y,period){
    const X=Math.floor(x),Y=Math.floor(y)
    const at=(i,j)=>grid[(i%period)+n*(j%period)]
    const mix=T.MathUtils.lerp
    return mix(mix(at(X,Y),at(X+1,Y),x-X),mix(at(X,Y+1),at(X+1,Y+1),x-X),y-Y)
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(x+y*n)
    const grunge=noise(x/32,y/32,8)*.42+noise(x/8,y/8,32)*.33+noise(x/2,y/2,128)*.25
    const fiber=210+random()*36+((x+y)%2)*9
    const stain=Math.min(1,grunge*2.25)
    data[i]=fiber*(.38+.62*stain)
    data[i+1]=data[i+2]=fiber*stain
    data[i+3]=255
  }
  const map=new T.DataTexture(data,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipMapLinearFilter
  map.needsUpdate=true
  return map
}
const cloth = new T.MeshStandardMaterial({ vertexColors:true,map:weave(),roughness:.72 })
const shine = new T.MeshBasicMaterial({ vertexColors:true, fog:false })
const leather=0x362724, boot=0x261f22, brass=0xce9655, skin=0x918c76
const bone=0xe1cc9d, decay=0x653b34, cavity=0x170f18, seam=0x24262a
const models=[]
const ball=new T.SphereGeometry(1,8,6), block=new T.BoxGeometry()
const pi=Math.PI

function section(parent,name,x,y,z,build,material=cloth) {
  const parts=[]
  function add(geo,color,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    geo.deleteAttribute('uv')
    const p=geo.attributes.position, base=new T.Color(color)
    const rgb=[],uv=[]
    for(let i=0;i<p.count;i++){
      const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i)
      uv.push((X+Z*.71)*2.7,(Y-Z*.33)*2.7)
      const mottling=.88+.12*Math.sin(p.getX(i)*445+p.getY(i)*157+p.getZ(i)*167)
      rgb.push(base.r*mottling,base.g*mottling,base.b*mottling)
    }
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    parts.push(geo)
  }
  const oval=(col,x,y,z,w,h,d,...r)=>add(ball.clone().scale(w,h,d),col,x,y,z,...r)
  const box=(col,x,y,z,w,h,d,...r)=>add(block.clone().scale(w,h,d),col,x,y,z,...r)
  // Elliptical cross sections from bottom to top: height, radii, forward offset, raggedness.
  function shape(color,rows,n=14){
    const vertices=[],indices=[]
    for(const [h,w,d,z=0,tear=0] of rows){
      const k=vertices.length/3
      for(let i=0;i<n;i++){
        const a=i*2*pi/n
        const fold=color===uniforms[0]||color===uniforms[1]||color===uniforms[2]||color===0x373e45||color===0x4c4944
        const ripple=fold ? .006*Math.sin(i*7.95+h*57):0
        vertices.push(Math.sin(a)*(w+ripple),h+tear*Math.sin(i*47.7)+ripple,z+Math.cos(a)*(d+ripple))
        if(k){
          const j=(i+1)%n
          indices.push(k+i-n,k+j-n,k+i,k+i,k+j-n,k+j)
        }
      }
    }
    const last=vertices.length/3-n
    for(let i=1;i<n-1;i++)indices.push(0,i+1,i,last,last+i,last+i+1)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    add(g,color)
  }
  // Tapered articulated segments, also used for thin piping and frayed edges.
  function strip(color,points,n=6){
    const coords=[],indices=[]
    const dirs=points.map(([x,y,z])=>new T.Vector3(x,y,z))
    const tangent=dirs[1].clone().sub(dirs[0]).normalize()
    const ref=Math.abs(tangent.z)>.9?new T.Vector3(1,0,0):new T.Vector3(0,0,1)
    for(const [j,point] of dirs.entries()){
      const axis=dirs[Math.min(j+1,dirs.length-1)].clone().sub(dirs[Math.max(0,j-1)]).normalize()
      const u=axis.clone().cross(ref).normalize(),v=axis.clone().cross(u)
      const r=points[j][3]
      for(let i=0;i<n;i++){
        const a=i*2*pi/n, k=j*n+i, next=j*n+(i+1)%n
        coords.push(...point.clone().addScaledVector(u,r*Math.cos(a)).addScaledVector(v,r*Math.sin(a)).toArray())
        if(j)indices.push(k-n,next-n,k,k,next-n,next)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    add(g,color)
  }
  build(oval,box,shape,strip,add)
  const mesh=new T.Mesh(mergeGeometries(parts),material)
  mesh.name=name
  mesh.position.set(x,y,z)
  mesh.castShadow=true
  parent.add(mesh)
  return mesh
}

function sculpt(v){
  const root=new T.Group(), uniform=uniforms[v], pants=v===1?0x4c4944:0x373e45
  const torso=section(root,'coat',0,.89,0,(oval,box,shape,strip)=>{
    shape(uniform,[[-.125,.194,.132,0,.038],[-.06,.19,.13],[.05,.164,.115],
      [.1,.158,.11],[.19,.18,.115,-.012],[.22,.175,.125,-.012],
      [.35,.207,.142],[.46,.225,.126],[.508,.183,.103],[.54,.085,.086]])
    // Layered lower coat, torn open at the front. Keep the belt proud of the folds.
    const hem=v===0?-.205:v===1?-.115:-.162
    shape(uniform,[[hem,.245,.157,-.01,.049],[hem+.073,.237,.148,-.01,.016],
      [.013,.198,.134],[.058,.175,.124]],27)
    shape(leather,[[.038,.189,.134],[.099,.178,.126]])
    shape(uniform,[[.101,.17,.116],[.119,.19,.126,0,.011],[.155,.17,.121],
      [.18,.177,.121,0,.015],[.212,.17,.113]],26)
    for(const s of [-1,1]){
      strip(seam,[[s*.095,.526,.084,.022],[s*.067,.452,.132,.021],[s*.011,.357,.145,.002]])
      strip(uniform,[[s*.104,.539,.066,.013],[s*.078,.47,.127,.026],[s*.018,.385,.146,.002]])
      strip(leather,[[s*.122,.495,.05,.004],[s*.104,.414,.13,.005],[s*.083,.312,.148,.003]])
      for(let i=0;i<4;i++){
        const z=(i-1.5)*.042
        strip(uniform,[[s*.18,.045,z,.019],[s*.235,hem+.022,z,.018],[s*(.226+i*.012),hem-.022*(1+i%3),z,.0001]])
      }
    }
    strip(seam,[[0,.041,.13,.005],[0,hem+.032,.151,.007],[.009,hem-.019,.151,.001]])
    if(v!==1){
      shape(v===0?0x4b4243:0x53523f,[[.486,.117,.13,.018,.02],[.534,.13,.115,.02],[.561,.092,.103,.034,.009]],22)
    }
    shape(skin,[[.49,.076,.074,.01],[.545,.061,.058,.034],[.608,.055,.055,.048]])
    shape(seam,[[.475,.102,.094],[.55,.092,.084,.02]])
    box(brass,0,.068,.134,.084,.05,.012)
    box(boot,0,.068,.141,.063,.03,.005)
    for(const s of [-1,1]){
      box(leather,.126*s,.054,.091,.091,.097,.058,0,.43*s)
      box(boot,.132*s,.083,.109,.093,.041,.044,0,.43*s)
      oval(brass,.136*s,.081,.132,.007,.007,.005)
      box(leather,.114*s,.32,.099,.043,.387,.019,-.01,.42*s,-s*.08)
      box(brass,.12*s,.401,.117,.055,.016,.011,0,.43*s)
      box(seam,.092*s,.459,.11,.057,.14,.026,.15,.3*s,-.57*s)
      box(uniform,.065*s,.31,.135,.076,.084,.014,0,.35*s)
      box(seam,.065*s,.34,.143,.077,.023,.009,0,.35*s)
      box(leather,.092*s,.307,-.122,.046,.421,.02,0,0,.28*s)
      box(seam,s*.17,.496,0,.11,.026,.092,0,0,-s*.16)
    }
    for(let i=0;i<5;i++)oval(brass,0,.153+i*.065,i===0?.107:i===1?.116:.143,.009,.009,.007)
    // Torn front, oil-streaked neckline and a loose diagonal strap.
    for(let i=0;i<5;i++){
      const x=.041+i*.013
      oval(0x512523,x,.402+.012*Math.cos(i*6),.143-x*.14,.008,.052-.008*i,.005,.03,.28,-.18)
    }
    for(let i=0;i<3;i++){
      box(cavity,.052,.386+i*.017,.144,.071-i*.011,.006,.005,.15,.21,.34)
    }
    if(v===1)box(leather,0,.285,.149,.052,.485,.02,0,0,.7)
    if(v===2){
      box(0x353429,-.008,.305,.163,.168,.118,.05,0,0,.07)
      box(leather,-.008,.323,.188,.163,.05,.013,0,0,.07)
      box(brass,0,.311,.194,.025,.02,.009)
    }
  })
  const head=section(torso,'skull',0,.552,.059,(oval,box,shape,strip,add)=>{
    // A single continuous facial surface with concave sockets, cheek hollows,
    // a broken nasal ridge and asymmetrical skin discolouration.
    const profile=[[.009,.019,.021,.052],[.022,.047,.047,.042],[.043,.061,.062,.028],
      [.067,.065,.076,.014],[.091,.068,.084,.008],[.112,.076,.092,0],
      [.128,.081,.098,-.004],[.151,.082,.1,-.008],[.177,.084,.104,-.008],
      [.209,.085,.1,-.01],[.232,.078,.09,-.012],[.252,.058,.068,-.014],
      [.265,.029,.041,-.014],[.267,.001,.001,-.014]]
    const coords=[],indices=[],tints=[],n=48
    const spot=(x,y)=>Math.exp(-x*x-y*y)
    for(let j=0;j<=39;j++){
      const k=Math.min(12,Math.floor(j/3)), t=j/3-k
      const [y,w,d,shift]=profile[k].map((a,i)=>T.MathUtils.lerp(a,profile[k+1][i],t))
      for(let i=0;i<n;i++){
        const a=i*2*pi/n, x=Math.sin(a)*w, X=Math.abs(x), front=Math.max(0,Math.cos(a))
        const eye=spot((X-.033)/.025,(y-.145)/.018)
        const cheek=spot((X-.048)/.023,(y-.085)/.026)
        const brow=spot((X-.034)/.032,(y-.166-.12*X)/.013)
        const ridge=spot(x/.012,(y-.13)/.032)
        const nose=spot(x/.019,(y-.113)/.011)
        const lip=spot(x/.036,(y-.067)/.022)
        const z=shift+Math.cos(a)*d+front*(.012*brow-.021*eye-.018*cheek+.02*ridge+.015*nose-.008*lip+
          .012*spot((X-.055)/.017,(y-.12)/.013)+.008*spot(x/.03,(y-.027)/.011))
        const blotch=spot((x+.041+.009*Math.cos(y*135))/.022,(y-.088)/.041)
        const noise=Math.sin(x*482+y*152)*Math.sin(z*314-y*85)
        const stain=front*(.87*eye+.58*cheek+.81*lip+.29*blotch+.24*nose)
        const tone=new T.Color(skin).lerp(new T.Color(0x643f3a),front*blotch*.96)
        tone.multiplyScalar(Math.max(.035,1-stain+noise*.25))
        coords.push(x,y+.002*Math.sin(a*3+v),z+.0009*noise)
        tints.push(tone.r,tone.g,tone.b)
        const m=j*n+i,next=j*n+(i+1)%n
        if(j)indices.push(m-n,next-n,m,m,next-n,next)
      }
    }
    const face=new T.BufferGeometry()
    face.setAttribute('position',new T.Float32BufferAttribute(coords,3))
    face.setIndex(indices)
    face.computeVertexNormals()
    add(face,skin)
    face.setAttribute('color',new T.Float32BufferAttribute(tints,3))
    oval(0x4b2927,0,.066,.089,.039,.028,.012)
    oval(cavity,0,.066,.093,.036,.02,.011)
    for(let i=-3;i<=3;i++){
      if(i!==2)box(0xb8aa82,i*.008,.08,.104-i*i*.0008,.007,.01+.003*Math.sin(i*5),.005,.08,i*.12)
      if(i!==-1)box(0xa49572,i*.007,.055,.103-i*i*.001,.006,.009,.003,0,i*.08)
    }
    for(const s of [-1,1]){
      oval(skin,.081*s,.124,-.009,.015,.032,.017)
      oval(0x533e38,.087*s,.126,.002,.009,.022,.01)
      oval(0x261c1e,.034*s,.145,.073,.03,.018,.014,0,.39*s,.09*s)
      oval(0x733c2a,.034*s,.145,.082,.016,.008,.008,0,.31*s,.08*s)
      oval(cavity,.009*s,.109,.112,.004,.004,.005,0,0,.26*s)
      strip(0x756957,[[s*.012,.14,.092,.0001],[s*.035,.132,.086,.004],[s*.06,.144,.064,.001]])
      strip(0x4d2c28,[[s*.019,.105,.101,.003],[s*.031,.087,.089,.003],[s*.043,.068,.072,.0001]])
      strip(0x603831,[[s*.028,.132,.089,.002],[s*.03,.118,.09,.003],[s*.039,.098,.081,.0001]])
      strip(0x7b715e,[[s*.07,.091,.033,.001],[s*.052,.047,.069,.009],[s*.024,.026,.081,.002]])
    }
    if(v===0){
      shape(seam,[[.193,.099,.113],[.234,.104,.115],[.265,.126,.135,.013],[.294,.115,.122,.019]])
      shape(uniform,[[.232,.109,.118],[.266,.13,.14,.015],[.292,.125,.133,.019],[.3,.081,.095,.02]])
      oval(boot,0,.194,.099,.101,.009,.069,.1)
      oval(brass,0,.246,.135,.021,.02,.006)
      box(brass,0,.217,.113,.093,.007,.007)
    }else if(v===1){
      shape(leather,[[.19,.099,.114],[.24,.096,.111],[.27,.072,.085],[.282,.032,.047]])
      for(const s of [-1,1]){
        oval(brass,.046*s,.207,.11,.039,.038,.022,0,.33*s)
        oval(0x23353b,.047*s,.207,.119,.032,.031,.022,0,.33*s)
        oval(leather,.089*s,.159,-.011,.021,.059,.037)
      }
    }else{
      oval(decay,.046,.223,.064,.034,.034,.018,.3,.51)
      oval(bone,.038,.228,.075,.023,.022,.01,.3,.51)
    }
  })
  section(head,'ember',0,0,0,(oval)=>{
    for(const s of [-1,1]){
      oval(0xff641f,.034*s,.145,.086,.01,.006,.006,0,.3*s,.07*s)
      oval(0xfff1a6,.033*s,.145,.09,.005,.004,.004)
    }
  },shine)
  for(const s of [-1,1]){
    const arm=section(torso,'arm'+s,s*.214,.426,0,(oval,box,shape)=>{
      shape(uniform,[[-.326,.062,.064],[-.259,.069,.065],[-.228,.061,.059],[-.203,.069,.065],
        [-.113,.077,.079],[-.028,.081,.087],[.032,.067,.07],[.063,.031,.045]])
      box(seam,s*.073,-.102,0,.017,.081,.08)
      for(let i=0;i<2;i++)box(brass,s*.083,-.112+i*.024,0,.007,.009,.061,.28)
    })
    section(arm,'hand'+s,0,-.288,0,(oval,box,shape,strip)=>{
      const cuff=(s===1&&v!==0)?-.106:-.217
      shape(uniform,[[cuff,.057,.057,0,.022],[cuff+.029,.062,.065],[-.052,.071,.066],[-.032,.064,.064],[.048,.06,.064]])
      shape(skin,[[-.335,.019,.043],[-.306,.026,.042],[-.26,.026,.031],[-.218,.035,.039],[-.071,.056,.054]])
      for(let i=0;i<3;i++){
        const z=(i-1)*.018
        strip(uniform,[[s*.052,cuff+.042,z,.009],[s*.045,cuff-.004,z,.008],[s*.04,cuff-.02-i*.017,z,.0001]])
        strip(0x6e6d60,[[s*.026,-.249,z*.65,.001],[s*.025,-.297,z,.003],[s*.021,-.327,z,.0001]])
      }
      strip(skin,[[-s*.012,-.278,.022,.015],[-s*.029,-.307,.052,.014],[-s*.045,-.322,.062,.011],[-s*.059,-.337,.056,.008],[-s*.062,-.34,.054,.001]])
      for(let i=0;i<4;i++){
        const z=(i-1.5)*.021, h=[.355,.37,.376,.374][i]
        const curl=.017+.009*Math.sin(i*2+v+s)
        strip(skin,[[0,-.324,z,.011],[s*.002,-h,z*1.3,.01],[-s*curl,-h-.026,z*1.58,.008],[-s*(curl+.015),-h-.035,z*1.67,.007],[-s*(curl+.019),-h-.036,z*1.67,.001]])
        strip(0x533a32,[[-s*curl,-h-.032,z*1.58,.005],[-s*(curl+.018),-h-.042,z*1.67,.002]])
      }
    })
    const thigh=section(root,'leg'+s,.105*s,.888,0,(oval,box,shape)=>{
      shape(pants,[[-.449,.075,.082],[-.363,.089,.095],[-.321,.083,.089],
        [-.203,.103,.107],[-.049,.108,.119],[.04,.083,.094]])
      if(s<0){
        box(seam,-.086,-.193,0,.055,.139,.131)
        box(pants,-.108,-.141,0,.028,.043,.136)
      }
    })
    const shin=section(thigh,'shin'+s,0,-.397,0,(oval,box,shape)=>{
      shape(pants,[[-.203,.078,.075,0,.034],[-.144,.088,.094,-.013],[-.09,.074,.086],[-.024,.083,.088],[.061,.076,.083]])
      shape(boot,[[-.41,.061,.078],[-.358,.071,.079],[-.31,.064,.07],[-.139,.082,.082]])
      shape(leather,[[-.201,.084,.083],[-.167,.087,.088]])
      box(brass,.079*s,-.183,0,.011,.024,.038)
    })
    section(shin,'foot'+s,0,-.396,0,(oval,box)=>{
      oval(boot,0,-.031,.049,.073,.06,.143)
      oval(cavity,0,-.078,.052,.077,.017,.151)
      for(let i=0;i<4;i++)box(leather,0,.008-i*.004,.065+i*.013,.082,.011,.008)
    })
  }
  return root
}

// All projected contact patches share one draw call. They darken the deck
// without writing depth or obscuring the animated feet and passing particles.
function occlusionMap(){
  const n=64, pixels=new Uint8Array(n*n*4)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(2*i+1)/n-1,z=(2*j+1)/n-1
    const t=Math.max(0,1-x*x-z*z)
    pixels.set([255,255,255,Math.round(255*t*t*(2-t))],4*(j*n+i))
  }
  const tex=new T.DataTexture(pixels,n,n)
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}
const shade=new T.MeshBasicMaterial({
  color:0x020309,transparent:true,depthWrite:false,vertexColors:true,map:occlusionMap(),
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
})
function contactPatches(actor,joints){
  const geo=new T.BufferGeometry()
  const points=new T.BufferAttribute(new Float32Array(7*4*3),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(7*4*4).fill(1),4).setUsage(T.DynamicDrawUsage)
  const uv=[],indices=[]
  for(let i=0;i<28;i+=4){
    uv.push(0,0,0,1,1,1,1,0)
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  geo.setIndex(indices)
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('position',points)
  geo.setAttribute('color',colors)
  geo.boundingSphere=new T.Sphere(new T.Vector3(),1.35)
  const shadow=new T.Mesh(geo,shade)
  shadow.name='deck contact'
  shadow.renderOrder=-1
  actor.add(shadow)
  let next=0
  function patch(x,z,rx,rz,opacity){
    const y=.003
    points.setXYZ(next,x-rx,y,z-rz)
    points.setXYZ(next+1,x-rx,y,z+rz)
    points.setXYZ(next+2,x+rx,y,z+rz)
    points.setXYZ(next+3,x+rx,y,z-rz)
    for(let i=0;i<4;i++)colors.setW(next++,opacity)
  }
  // Project joint-local points without forcing matrices for the whole scene.
  const p=new T.Vector3()
  function project(joint,y,z){
    p.set(0,y,z)
    for(let bone=joint;bone!==actor;bone=bone.parent)p.applyQuaternion(bone.quaternion).add(bone.position)
  }
  return ()=>{
    next=0
    const fall=T.MathUtils.smoothstep(.89-joints.coat.position.y,0,.72)
    project(joints.coat,.3,0)
    patch(p.x,p.z,.47,.53+.14*fall,.36+.37*fall)
    for(const s of [-1,1]){
      project(joints['foot'+s],-.095,.052)
      const lift=T.MathUtils.clamp(p.y/.16,0,1)
      patch(p.x,p.z,.157+.09*lift,.244+.044*lift,.84-.68*lift)
      project(joints['shin'+s],-.04,0)
      patch(p.x,p.z,.26,.41,.15+.46*fall)
      project(joints['arm'+s],-.255,0)
      patch(p.x,p.z,.33,.22,.44*fall)
    }
    points.needsUpdate=colors.needsUpdate=true
  }
}

export function createCrew(index=0){
  const variant=index%uniforms.length
  models[variant]??=sculpt(variant)
  const actor=models[variant].clone(), joints={}
  actor.traverse(o=>{joints[o.name]=o})
  actor.scale.y=[1.04,1.055,1.07][variant]
  // Keep navigation and pooling on the actor root. The rig can slide and
  // turn during a fall without moving the gameplay position.
  const rig=new T.Group()
  rig.add(...actor.children)
  actor.add(rig)
  const updateShadows=contactPatches(actor,joints)
  const fallContacts=[joints.coat,joints['foot-1'],joints.foot1]
  const contactTransform=new T.Matrix4()
  function lowestContact(){
    let lowest=Infinity
    for(const mesh of fallContacts){
      contactTransform.identity()
      for(let bone=mesh;bone!==rig;bone=bone.parent){
        bone.updateMatrix()
        contactTransform.premultiply(bone.matrix)
      }
      const m=contactTransform.elements
      const positions=mesh.geometry.attributes.position.array
      for(let i=0;i<positions.length;i+=3){
        const height=m[1]*positions[i]+m[5]*positions[i+1]+m[9]*positions[i+2]+m[13]
        lowest=Math.min(lowest,height)
      }
    }
    return lowest
  }
  const offset=index*2.39
  let lastTime=0, hitTime=-Infinity, fallPose=null
  actor.userData.flinch=()=>{hitTime=lastTime}
  actor.userData.animate=(time,speed=1,windup=0,recovery=0)=>{
    if(fallPose || time<lastTime || time-lastTime>.5)hitTime=-Infinity
    if(fallPose){
      rig.position.set(0,0,0)
      rig.rotation.set(0,0,0)
      fallPose=null
    }
    lastTime=time
    joints.ember.visible=true
    const recoil=Math.sin(pi*Math.min(1,(time-hitTime)/.24))
    const jerk=.24*Math.pow(Math.max(0,Math.cos(time*4.1+offset)),17)

    const stride=Math.min(1,Math.abs(speed)), t=time*(4.87+.14*Math.sin(offset))+offset+.14*Math.sin(time*4.87+offset)
    // Shorten the hip height as the planted foot rolls behind the torso.
    // At full extension a static hip would lift the entire stance off the deck.
    // Sink into the loading pose, then unwind the lead shoulder into the reach.
    const reach=Math.max(recovery,T.MathUtils.smoothstep(windup,.46,1))
    const load=T.MathUtils.smoothstep(windup,0,.46)*(1-reach)
    const attackPose=(idle,loaded,extended)=>idle+(loaded-idle)*load+(extended-idle)*reach
    const bob=stride*(.012+.029*Math.sin(t)**2)+.057*load+.038*reach
    joints.coat.position.y=.888-bob
    joints.coat.rotation.set(attackPose(.245+.068*Math.sin(t*2),.13,.49)-.5*recoil,
      attackPose(stride*.132*Math.cos(t),.34,-.22),
      attackPose(.08*Math.sin(t),-.13,.07)+.14*recoil)
    joints.skull.rotation.set(attackPose(-.17+.096*Math.sin(t*1.5),-.07,-.43)-.38*recoil,
      attackPose(.16*Math.sin(t*.67)+jerk,-.31,.2),
      attackPose(.12*Math.cos(offset)+.087*Math.cos(t)-jerk,.11,-.06))
    for(const s of [-1,1]){
      const step=s*Math.sin(t), lift=stride*.117*Math.max(0,s*Math.cos(t))
      const z=stride*.205*step, drop=.793-bob-lift
      const bend=Math.acos(Math.min(1,Math.hypot(drop,z)/.793))
      const hip=-Math.atan2(z,drop)-bend
      joints['leg'+s].position.y=.888-bob
      joints['leg'+s].rotation.set(hip,0,0)
      joints['shin'+s].rotation.x=2*bend
      joints['foot'+s].rotation.set(-hip-2*bend,0,0)
      const lead=s===1
      joints['arm'+s].rotation.set(attackPose(-1.08+.29*step+.47*s*Math.cos(offset),
        lead ? .32:-.74,lead ? -1.96:-1.52)-.35*recoil,
        attackPose(.13*s,lead ? .17:-.14,lead ? -.22:.03),
        attackPose(.19*s,lead ? .29:-.29,lead ? .04:-.26))
      joints['hand'+s].rotation.set(attackPose(-.54+.21*Math.sin(t+s),lead ? -1.26:-.82,lead ? -.08:-.34),
        attackPose(-.47*s,-.4*s,-.17*s),attackPose(-.12*s,-.13*s,.07*s))
    }
    updateShadows()
  }
  // Sample the last walk pose once. Every stage is driven by normalized time,
  // so a missed frame cannot impart extra momentum or change the resting pose.
  actor.userData.collapse=(progress,direction,critical=false)=>{
    const p=T.MathUtils.clamp(progress,0,1)
    if(!fallPose){
      const impulse=direction?new T.Vector3(direction.x,0,direction.z):new T.Vector3()
      impulse.applyQuaternion(actor.quaternion.clone().invert())
      if(impulse.lengthSq()<.001)impulse.set(0,0,-1)
      impulse.normalize()
      const turn=T.MathUtils.clamp(Math.atan2(-impulse.x,-impulse.z),-1.4,1.4)
      const variation=Math.cos(offset+lastTime*1.8)
      const start={}
      for(const [name,bone] of Object.entries(joints))start[name]=bone.rotation.clone()
      fallPose={start,base:joints.coat.position.y,impulse,critical,
        turn:turn+.16*variation,variation,impact:(critical ? .53:.625)+variation*.026}
    }
    const {start,base,impulse,turn,variation,impact}=fallPose
    const snap=fallPose.critical
    const smooth=(a,b)=>T.MathUtils.smoothstep(p,a,b)
    const contact=T.MathUtils.clamp((p-.115)/(impact-.115),0,1)
    const settle=smooth(impact,.97)
    const kick=Math.sin(pi*smooth(0,.31))
    const bounce=Math.sin(pi*smooth(impact,impact+.18))
    const slide=(snap ? .38:.23)*(1-(1-Math.min(1,p/.8))**2)
    rig.position.copy(impulse).multiplyScalar(slide)
    rig.rotation.y=turn*smooth(.02,impact+.1)
    const y=T.MathUtils.lerp(base,.155,contact**1.83)+.036*bounce
    const pose=(name,x,y,z,f)=>{
      const a=start[name]
      joints[name].rotation.set(T.MathUtils.lerp(a.x,x,f),T.MathUtils.lerp(a.y,y,f),T.MathUtils.lerp(a.z,z,f))
    }
    joints.ember.visible=p<(snap ? .08:.24)
    joints.coat.position.y=y
    pose('coat',-1.565+.06*bounce,.07*variation,.16*variation*(1-settle),smooth(.055,impact+.065))
    joints.coat.rotation.x-=kick*(snap ? .38:.17)
    pose('skull',-.23+.13*bounce,.68*variation,.21*variation,smooth(.08,impact+.19))
    joints.skull.rotation.x-=(snap ? .64:.33)*kick
    for(const s of [-1,1]){
      const side=s*variation
      const lag=.045*side
      const bend=.74*Math.sin(pi*smooth(.085+lag,impact+.26+lag))
      // The knees flex as the pelvis drops. The feet skid ahead, then settle
      // independently after the shoulders and head contact the deck.
      const thigh=joints['leg'+s]
      thigh.position.y=y
      const reach=Math.acos(T.MathUtils.clamp((y-.115)/(.793*Math.cos(bend)),0,1))
      pose('leg'+s,-reach-bend,.052*s,.21*s+.09*variation,smooth(0,.24))
      pose('shin'+s,2*bend,0,0,smooth(0,.24))
      const ankle=T.MathUtils.lerp(reach-bend,.17+.26*side,smooth(impact-.095,impact+.26))
      pose('foot'+s,ankle,.19*s,0,smooth(0,.22))
      const land=smooth(.095+lag,impact+.23+lag)
      pose('arm'+s,.1,0,s*(.99+.41*side),land)
      joints['arm'+s].rotation.x-=kick*(.33+.17*side)
      pose('hand'+s,.05,.15*s,.3*s,smooth(.22+lag,impact+.29+lag))
    }
    // Keep a boot planted through the stagger, then let the coat take the
    // contact as the body rolls back. Blend out the last walk pose first.
    rig.position.y=-lowestContact()*smooth(0,.06)
    updateShadows()
  }
  actor.userData.animate(0,0)
  return actor
}
