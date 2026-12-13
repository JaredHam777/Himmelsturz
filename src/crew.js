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
const leather=0x362724, boot=0x261f22, brass=0xce9655, skin=0xa39a80
const bone=0xe1cc9d, decay=0x653b34, cavity=0x170f18, seam=0x24262a
const models=[]
const ball=new T.SphereGeometry(1,10,7), block=new T.BoxGeometry()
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
  build(oval,box,shape)
  const mesh=new T.Mesh(mergeGeometries(parts),material)
  mesh.name=name
  mesh.position.set(x,y,z)
  mesh.castShadow=true
  parent.add(mesh)
  return mesh
}

function sculpt(v){
  const root=new T.Group(), uniform=uniforms[v], pants=v===1?0x4c4944:0x373e45
  const torso=section(root,'coat',0,.89,0,(oval,box,shape)=>{
    shape(uniform,[[-.125,.194,.132,0,.038],[-.06,.19,.13],[.05,.164,.115],
      [.1,.158,.11],[.19,.18,.115,-.012],[.22,.175,.125,-.012],
      [.35,.207,.142],[.46,.225,.126],[.508,.183,.103],[.54,.085,.086]])
    shape(leather,[[.038,.18,.124],[.099,.173,.124]])
    shape(skin,[[.49,.078,.077,.01],[.62,.069,.072,.059]])
    shape(seam,[[.475,.102,.094],[.55,.092,.084,.02]])
    box(brass,0,.068,.123,.084,.05,.012)
    box(boot,0,.068,.13,.063,.03,.005)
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
  const head=section(torso,'skull',0,.552,.059,(oval,box,shape)=>{
    shape(skin,[[.018,.049,.043,.017],[.082,.075,.075,.005],[.128,.089,.092],
      [.167,.086,.096],[.21,.092,.1,-.006],[.249,.067,.078,-.013],[.263,.024,.037,-.015]],20)
    oval(cavity,0,.068,.087,.052,.038,.022)
    oval(decay,0,.031,.086,.052,.023,.024)
    oval(skin,0,.02,.079,.048,.022,.022)
    for(let i=-3;i<=3;i++){
      if(i!==2)box(bone,i*.011,.086,.11-i*i*.0014,.008,.013+.005*Math.sin(i*5),.009,.08,i*.12)
      if(i!==-1)box(bone,i*.01,.046,.106-i*i*.001,.008,.013,.009,0,i*.08)
    }
    for(const s of [-1,1]){
      oval(skin,.087*s,.122,0,.016,.033,.022)
      oval(decay,.059*s,.094,.058,.021,.026,.018)
      oval(skin,.061*s,.116,.069,.028,.019,.025,0,.26*s,.37*s)
      oval(skin,.058*s,.055,.054,.014,.049,.022,.42,0,-.25*s)
      oval(cavity,.036*s,.15,.084,.037,.029,.021,0,.31*s,.24*s)
      oval(0x944637,.036*s,.145,.096,.024,.014,.012,0,.31*s,.2*s)
      oval(skin,.038*s,.176,.085,.044,.016,.022,.08,.29*s,.29*s)
      oval(cavity,.009*s,.113,.106,.008,.012,.009,0,0,.26*s)
    }
    oval(skin,0,.137,.093,.012,.03,.019)
    for(let i=0;i<3;i++)box(decay,-.053+i*.008,.113,.09+i*.002,.005,.052,.006,-.1,0,.17)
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
      oval(0xff641f,.035*s,.146,.105,.014,.008,.008,0,.3*s,.22*s)
      oval(0xfff1a6,.034*s,.146,.111,.007,.006,.005)
    }
  },shine)
  for(const s of [-1,1]){
    const arm=section(torso,'arm'+s,s*.214,.426,0,(oval,box,shape)=>{
      shape(uniform,[[-.303,.061,.063],[-.259,.069,.065],[-.228,.061,.059],[-.203,.069,.065],
        [-.113,.077,.079],[-.028,.081,.087],[.032,.067,.07],[.063,.031,.045]])
      box(seam,s*.073,-.102,0,.017,.081,.08)
      for(let i=0;i<2;i++)box(brass,s*.083,-.112+i*.024,0,.007,.009,.061,.28)
    })
    section(arm,'hand'+s,0,-.288,0,(oval,box,shape)=>{
      shape(uniform,[[-.21,.056,.054,0,.027],[-.161,.062,.066],[-.091,.07,.069],[-.04,.062,.061],[.032,.054,.056]])
      shape(skin,[[-.332,.033,.041],[-.263,.035,.036],[-.174,.047,.047]])
      oval(skin,0,-.328,0,.032,.064,.046)
      oval(decay,-s*.021,-.346,.041,.018,.048,.018,-.27)
      for(let i=0;i<4;i++){
        const z=(i-1.5)*.021, h=.392+.008*Math.cos(i-1)
        oval(skin,0,-h,z,.012,.042,.01,-z*4,0,-s*.24)
        oval(decay,-.018*s,-h-.04,z*1.27,.009,.022,.009,-z*3,0,-s*.74)
      }
    })
    const thigh=section(root,'leg'+s,.105*s,.888,0,(oval,box,shape)=>{
      shape(pants,[[-.432,.077,.079],[-.363,.089,.095],[-.321,.083,.089],
        [-.203,.103,.107],[-.049,.108,.119],[.04,.083,.094]])
      if(s<0){
        box(seam,-.086,-.193,0,.055,.139,.131)
        box(pants,-.108,-.141,0,.028,.043,.136)
      }
    })
    const shin=section(thigh,'shin'+s,0,-.397,0,(oval,box,shape)=>{
      shape(pants,[[-.203,.078,.075,0,.034],[-.144,.088,.094,-.013],[-.09,.074,.086],[-.024,.083,.088],[.037,.073,.078]])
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

export function createCrew(index=0){
  const variant=index%uniforms.length
  models[variant]??=sculpt(variant)
  const actor=models[variant].clone(), joints={}
  actor.traverse(o=>{joints[o.name]=o})
  actor.scale.y=[1.04,1.055,1.07][variant]
  const offset=index*2.39
  let lastTime=0, hitTime=-Infinity, fallPose=null
  actor.userData.flinch=()=>{hitTime=lastTime}
  actor.userData.animate=(time,speed=1)=>{
    if(fallPose || time<lastTime || time-lastTime>.5)hitTime=-Infinity
    fallPose=null
    lastTime=time
    joints.ember.visible=true
    const recoil=Math.sin(pi*Math.min(1,(time-hitTime)/.24))
    const jerk=.24*Math.pow(Math.max(0,Math.cos(time*4.1+offset)),17)

    const stride=Math.min(1,Math.abs(speed)), t=time*(4.87+.14*Math.sin(offset))+offset+.14*Math.sin(time*4.87+offset)
    const bob=.014*stride*(1-Math.cos(t*2))
    joints.coat.position.y=.888-bob
    joints.coat.rotation.set(.245+.068*Math.sin(t*2)-.5*recoil,stride*.132*Math.cos(t),.08*Math.sin(t)+.14*recoil)
    joints.skull.rotation.set(-.17+.096*Math.sin(t*1.5)-.38*recoil,.16*Math.sin(t*.67)+jerk,.12*Math.cos(offset)+.087*Math.cos(t)-jerk)
    for(const s of [-1,1]){
      const step=s*Math.sin(t), lift=stride*.117*Math.max(0,s*Math.cos(t))
      const z=stride*.205*step, drop=.793-bob-lift-.033*step*step*stride
      const bend=Math.acos(Math.min(1,Math.hypot(drop,z)/.793))
      const hip=-Math.atan2(z,drop)-bend
      joints['leg'+s].position.y=.888-bob
      joints['leg'+s].rotation.set(hip,0,0)
      joints['shin'+s].rotation.x=2*bend
      joints['foot'+s].rotation.x=-hip-2*bend
      joints['arm'+s].rotation.set(-1.08+.29*step+.47*s*Math.cos(offset)-.35*recoil,.13*s,.19*s)
      joints['hand'+s].rotation.set(-.54+.21*Math.sin(t+s),-.15*s,-.12*s)
    }
  }
  // Fold the knees before the torso hits the deck. Preserve the active stride
  // on the first frame and interpolate from that pose regardless of frame rate.
  actor.userData.collapse=progress=>{
    const p=T.MathUtils.clamp(progress,0,1)
    if(!fallPose){
      fallPose={}
      for(const [key,obj] of Object.entries(joints))fallPose[key]=[obj.position.y,...obj.rotation.toArray()]
    }
    const ease=T.MathUtils.smoothstep(p,0,.92)
    const bounce=.028*Math.sin(pi*T.MathUtils.smoothstep(p,.88,1))
    function pose(name,h,x,y,z,blend=ease){
      const [py,rx,ry,rz]=fallPose[name], obj=joints[name]
      const mix=(a,b)=>T.MathUtils.lerp(a,b,blend)
      obj.position.y=mix(py,h)+(bounce+.245*Math.sin(pi*ease))*(name==='coat'||name.startsWith('leg')?1:0)
      obj.rotation.set(mix(rx,x),mix(ry,y),mix(rz,z))
    }
    joints.ember.visible=p<.35
    pose('coat',.165,-1.57,.05,.04,T.MathUtils.smoothstep(p,.08,.94))
    pose('skull',.552,.14,.64,.12)
    for(const s of [-1,1]){
      pose('leg'+s,.165,-1.68,0,.18*s)
      pose('shin'+s,-.397,.34,0,0)
      pose('foot'+s,-.396,.22,0,0)
      pose('arm'+s,.426,.03,0,1.16*s)
      pose('hand'+s,-.288,-.25,0,.26*s)
    }
  }
  actor.userData.animate(0,0)
  return actor
}
