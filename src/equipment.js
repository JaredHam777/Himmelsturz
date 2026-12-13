import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

function dialTexture(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const c=canvas.getContext('2d')
  c.translate(256,256)
  const vignette=c.createRadialGradient(-50,-40,5,0,0,256)
  vignette.addColorStop(0,'#fff3ca')
  vignette.addColorStop(.8,'#dbbc78')
  vignette.addColorStop(1,'#825538')
  c.fillStyle=vignette
  c.fillRect(-256,-256,512,512)
  c.textAlign='center'
  c.strokeStyle=c.fillStyle='#251d19'
  for(let i=0;i<=40;i++){
    c.save()
    c.rotate((i-20)*.063)
    c.fillStyle=i>=34?'#a1241a':'#251d19'
    c.fillRect(-2,-220,i%5?4:8,i%5?22:39)
    c.font='bold 36px Georgia'
    if(i%10===0)c.fillText(i*2.5,0,-140)
    c.restore()
  }
  c.font='bold 42px Georgia'
  c.fillText('Ω',0,-42)
  c.font='bold 42px Georgia'
  c.fillText('SPARK GUN',0,103)
  c.fillRect(-126,119,252,5)
  c.font='bold 32px monospace'
  c.fillText('LZ • 199',0,158)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}

export function createEquipment(){
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-8,8,5,-5,.1,40)
  camera.position.z=15
  const arm=new T.Group()
  scene.add(arm,new T.HemisphereLight(0xd6ddff,0x88675c,1.15))
  function key(color,power,x,y,z){
    const l=new T.DirectionalLight(color,power)
    l.position.set(x,y,z)
    scene.add(l)
  }
  key(0xffdbab,2.25,-3,6,3)
  key(0x6c92ff,3.5,2,5,-4)
  key(0xff9749,1.8,5,-2,2)
  const spill=new T.PointLight(0xad60ff,1.2,3)
  spill.position.set(-.515,.861,-2.83)
  arm.add(spill)
  // Fine brushed oxides and worn enamel across the handheld resonator.
  const texture=document.createElement('canvas')
  texture.width=texture.height=512
  const ctx=texture.getContext('2d')
  let seed=35
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  ctx.fillStyle='#dfdcdb';ctx.fillRect(0,0,512,512)
  for(let i=0;i<30000;i++){
    ctx.fillStyle=rand()<.5?'rgba(50,25,19,.22)':'rgba(255,255,255,.44)'
    ctx.fillRect(rand()*512,rand()*512,.5+rand()*1.5,rand()**8*31+1)
  }
  for(let j=0;j<180;j++){
    const x=rand()*512,y=rand()*512
    ctx.fillStyle='rgba(91,47,19,.2)'
    for(let k=0;k<60;k++)ctx.fillRect(x+rand()*18,y+rand()*13,rand()*2,rand()*2)
  }
  const patina=new T.CanvasTexture(texture)
  patina.wrapS=patina.wrapT=T.RepeatWrapping
  patina.anisotropy=4
  const metal=(color,specular=0x715d40,shininess=42)=>new T.MeshPhongMaterial({
    color,specular,shininess,map:patina,bumpMap:patina,bumpScale:.009
  })
  const brass=metal(0xb2712a,0xffedb0,60), gold=metal(0xe3a64c,0xffedb0,66)
  const nickel=metal(0x424453,0x9d98a2), enamel=metal(0x14212a)
  const glove=metal(0x221d21,0x393037,16), seam=metal(0x594239,0x46352c,15)
  const sleeve=metal(0x28303d,0x191923,12)
  const light=new T.MeshBasicMaterial({toneMapped:false})
  const glass=new T.MeshPhongMaterial({transparent:true,opacity:.14,color:0x8aaaff,specular:0xffffff,shininess:34,depthWrite:false})
  const batches=new Map()
  function part(geo,mat,x,y,z,rx=0,ry=0,rz=0){
    if(geo.index)geo=geo.toNonIndexed()
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    if(!batches.has(mat))batches.set(mat,[])
    batches.get(mat).push(geo)
  }
  const box=(m,x,y,z,w,h,d,r,...angles)=>part(new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z,...angles)
  const drum=(m,x,y,z,r,h,rx=0)=>part(new T.CylinderGeometry(r,r,h,32),m,x,y,z,rx)
  const rim=(m,r,t,z)=>part(new T.TorusGeometry(r,t,8,56),m,0,0,z)
  const sphere=(m,x,y,z,w,h,d)=>part(new T.SphereGeometry(1,16,12).scale(w,h,d),m,x,y,z)

  const walnut=metal(0x713329,0x895742,31)
  const copper=metal(0x92452d,0xc6906c,42)
  const ebony=metal(0x131318,0x606470,34)
  const half=Math.PI/2
  // Leather gauntlet and overlapping, piped uniform cuff.
  box(sleeve,.17,-2.32,.76,1.28,2.03,1.24,.39,-.36,0,.12)
  for(let i=0;i<4;i++)box(i===1?seam:glove,.094,-1.58-i*.105,.421+i*.039,
    1.171,.152,1.124,.07,-.34,0,.12)
  box(glove,.038,-1.18,.191,1.016,1.073,.944,.28,-.4)
  box(seam,-.384,-1.118,.351,.208,.596,.653,.081,-.4)
  box(glove,-.415,-1.118,.372,.191,.561,.608,.079,-.4)
  for(let i=0;i<3;i++){
    const y=-.74-i*.216
    box(glove,-.316,y,-.188+i*.074,.45,.238,.601,.109,-.25)
    box(seam,-.536,y,-.167+i*.074,.046,.149,.328,.021,-.25)
    box(glove,-.555,y,-.167+i*.074,.04,.116,.271,.018,-.25)
  }
  box(glove,-.499,-.796,.202,.292,.29,.903,.134,.21,-.12)
  box(seam,-.644,-.81,.229,.031,.185,.546,.014,.21,-.12)

  function assemble(parent){
    for(const [mat,parts] of batches){
      parent.add(new T.Mesh(mergeGeometries(parts),mat))
      parts.forEach(p=>p.dispose())
    }
    batches.clear()
  }
  assemble(arm)
  const starter=new T.Group(),spark=new T.Group()
  arm.add(starter,spark)

  // The airship crew's fictional issued sidearm. Blue-black lacquer, worn
  // edges, dark walnut relief and a small brass airship service medallion.
  const blue=metal(0x364454,0x778393,27)
  const rubbed=metal(0x526071,0xb5c2ca,47)
  const ox=metal(0x15212c,0x637789,32)
  const grain=document.createElement('canvas')
  grain.width=grain.height=256
  const g=grain.getContext('2d')
  g.fillStyle='#753821'
  g.fillRect(0,0,256,256)
  for(let i=0;i<2700;i++){
    g.strokeStyle=rand()>.42?'rgba(30,12,6,.21)':'rgba(255,164,96,.16)'
    const x=rand()*256,y=rand()*320-64
    g.beginPath()
    g.moveTo(x,y)
    g.quadraticCurveTo(x+6,y+17,x+rand()*4,y+rand()*81)
    g.stroke()
  }
  const wood=new T.CanvasTexture(grain)
  wood.colorSpace=T.SRGBColorSpace
  const relief=metal(0xffffff,0x705748,25)
  relief.map=wood
  box(ox,0,-.79,.008,.736,1.72,1.01,.142,-.291)
  box(relief,0,-.793,.04,.778,1.51,.889,.104,-.291)
  box(ebony,0,-1.609,.239,.823,.141,1.083,.056,-.291)
  box(ox,0,-.221,-.577,.694,.462,2.241,.124)
  box(blue,0,-.176,-1.591,.564,.32,1.824,.062)
  box(ebony,0,.021,-1.214,.751,.133,3.538,.035)
  box(blue,0,.296,-1.221,.774,.591,3.531,.112)
  box(ox,0,.552,-1.218,.542,.127,3.394,.049)
  box(blue,0,.626,-1.218,.423,.039,3.36,.014)
  box(ox,0,.386,.536,.61,.381,.072,.036)
  box(blue,0,.161,.594,.444,.354,.242,.052,.15)
  box(ox,0,.168,.713,.229,.159,.084,.04,.15)
  box(blue,0,.694,-2.769,.124,.196,.26,.037)
  for(const s of [-1,1]){
    box(ox,s*.204,.729,.244,.213,.201,.296,.038)
    box(rubbed,s*.204,.821,.244,.201,.025,.224,.009)
    box(rubbed,s*.378,.475,-1.217,.014,.017,3.328,.006)
    box(rubbed,s*.371,.094,-1.217,.022,.019,3.338,.006)
    box(blue,s*.361,-.248,-.053,.099,.224,1.299,.043)
    for(let i=0;i<10;i++){
      const z=.403-i*.079
      box(ox,s*.384,.296,z,.019,.361,.045,.008,-.204)
      box(rubbed,s*.396,.296,z-.017,.011,.316,.009,.003,-.204)
    }
    for(const z of [.338,-.409]){
      sphere(ox,s*.404,-.241,z,.026,.073,.073)
      sphere(rubbed,s*.428,-.241,z,.01,.046,.046)
    }
    for(let i=0;i<23;i++){
      box(rubbed,s*.389,.116+rand()*.336,-2.83+rand()*2.33,.003,.003+rand()*.005,.02+rand()*.091,.001,rand()*.33)
    }
  }
  const badge=document.createElement('canvas')
  badge.width=512;badge.height=128
  const b=badge.getContext('2d')
  b.fillStyle='#bcb8a2'
  b.font='bold 38px Georgia'
  b.textAlign='center'
  b.fillText('LUFTSCHIFF  �  199',256,61)
  b.fillRect(68,77,376,3)
  b.font='bold 26px monospace'
  b.fillText('BORDDIENST   1944',256,110)
  part(new T.PlaneGeometry(1.12,.28),new T.MeshBasicMaterial({
    transparent:true,map:new T.CanvasTexture(badge),opacity:.74,depthWrite:false
  }),-.392,.281,-1.273,0,-half)
  sphere(brass,-.409,-.503,.063,.026,.077,.077)
  sphere(ox,-.432,-.503,.063,.014,.053,.053)
  box(glove,.016,-1.003,.477,.947,.964,.571,.219,-.32)
  box(seam,.021,-1.071,.746,.818,.622,.127,.061,-.32)
  box(glove,.021,-1.063,.765,.771,.586,.132,.062,-.32)
  for(let i=-2;i<=2;i++)box(seam,i*.115,-1.047,.837,.014,.261,.019,.005,-.32,0,i*.055)
  // Stitched thumb panel with burnished creases.
  box(glove,-.526,-.594,.056,.252,.285,.764,.124,.18,-.168)
  box(seam,-.65,-.592,.025,.033,.167,.529,.015,.18,-.168)
  box(glove,-.668,-.594,.017,.029,.133,.482,.014,.18,-.168)
  for(let i=0;i<8;i++)box(seam,-.677,-.541-i*.01,-.168+i*.052,.014,.012,.028,.005,.18,-.168)
  assemble(starter)

  // Fluted radio housing and scalloped copper edging.
  box(walnut,0,-.779,.049,.718,1.097,.956,.21,-.298)
  box(ebony,0,-.399,-.347,1.038,.553,2.139,.211)
  box(enamel,0,0,-.39,1.245,1.154,2.09,.276)
  for(const s of [-1,1]){
    box(brass,s*.528,.488,-.428,.086,.078,1.726,.034)
    box(brass,s*.561,-.445,-.451,.086,.068,1.691,.025)
    box(copper,s*.61,-.039,-.381,.062,.614,1.581,.029)
    box(ebony,s*.644,-.039,-.381,.047,.515,1.491,.02)
    for(let i=0;i<9;i++){
      box(i%2?brass:nickel,s*.67,-.037,-.996+i*.143,.039,.414,.053,.019,-.23)
    }
    for(let i=0;i<3;i++){
      box(i===1?gold:brass,s*(.19+i*.096),.588,-.257,.045,.035,1.25-i*.13,.014)
    }
    for(const z of [-1.153,.35]){
      box(brass,s*.671,-.038,z,.119,.58,.111,.042)
      for(const h of [-.19,.124])sphere(gold,s*.737,h,z,.027,.046,.046)
    }
    // Bored ceramic insulators flanking the suspended field.
    drum(enamel,.635*s,.072,-1.96,.168,1.894,half)
    drum(light,.635*s,.072,-1.95,.179,1.029,half)
    drum(glass,.635*s,.072,-1.95,.19,1.041,half)
    for(let k=0;k<7;k++)drum(brass,.635*s,.072,-2.45+k*.165,.21,.06,half)
    for(const z of [-2.643,-1.261]){
      drum(copper,.635*s,.072,z,.225,.263,half)
      drum(gold,.635*s,.072,z-.1,.233,.044,half)
      drum(nickel,.635*s,.072,z+.108,.23,.05,half)
    }
    const conduit=new T.CatmullRomCurve3([
      new T.Vector3(s*.43,.28,.154),new T.Vector3(s*.759,.398,.022),
      new T.Vector3(s*.787,.434,-.853),new T.Vector3(s*.655,.399,-1.217),
      new T.Vector3(s*.633,.253,-1.318)
    ])
    part(new T.TubeGeometry(conduit,24,.055,10,false),brass,0,0,0)
    for(let i=0;i<3;i++)drum(nickel,.778*s,.423,-.198-i*.247,.075,.055,half)
  }
  // The central crystal hovers between a pair of graduated induction rings.
  drum(ebony,0,0,-1.791,.486,1.195,half)
  drum(light,0,0,-1.863,.511,.82,half)
  for(let i=0;i<7;i++){
    const z=-1.454-i*.153
    drum(nickel,0,0,z,.63-.016*i,.072,half)
    rim(i%2?gold:copper,.61-.016*i,.028,z)
  }
  for(const [z,r,h,m] of [[-2.49,.616,.192,brass],[-2.6,.639,.051,gold],[-2.755,.53,.258,enamel],
    [-2.9,.479,.081,copper],[-3.498,.433,.098,brass],[-3.591,.415,.087,ebony],[-3.651,.424,.045,gold]]){
    drum(m,0,0,z,r,h,half)
  }
  sphere(light,0,0,-3.18,.309,.309,.389)
  sphere(glass,0,0,-3.18,.354,.354,.41)
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    drum(brass,.41*Math.cos(a),.41*Math.sin(a),-3.192,.036,.67,half)
  }
  // Mechanical annunciator facing the player.
  drum(ebony,0,0,.546,.721,.362,half)
  drum(brass,0,0,.727,.698,.061,half)
  rim(gold,.646,.031,.77)
  rim(enamel,.573,.048,.787)
  rim(light,.524,.022,.794)
  rim(brass,.488,.031,.791)
  part(new T.CircleGeometry(.466,64),new T.MeshBasicMaterial({map:dialTexture()}),0,0,.799)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    const x=.611*Math.cos(a),y=.611*Math.sin(a)
    drum(copper,x,y,.795,.026,.036,half)
    box(ebony,x,y,.816,.036,.009,.01,.004,0,0,a+.32)
  }
  const pointer=new T.Group()
  const needle=new T.Mesh(new T.ConeGeometry(.026,.386,8),metal(0xa41512))
  needle.position.y=.178
  pointer.position.z=.827
  pointer.add(needle)
  spark.add(pointer)
  sphere(enamel,0,0,.842,.079,.079,.039)
  sphere(gold,0,0,.87,.049,.049,.03)
  sphere(glass,0,0,.815,.466,.466,.119)
  const shine=new T.MeshBasicMaterial({transparent:true,opacity:.47,depthWrite:false})
  part(new T.TorusGeometry(.403,.009,6,28,1.19),shine,0,0,.903,0,0,1.35)
  part(new T.TorusGeometry(.412,.014,6,20,.55),shine,0,0,.902,0,0,1.51)
  const flashCanvas=document.createElement('canvas')
  flashCanvas.width=flashCanvas.height=256
  const f=flashCanvas.getContext('2d')
  const glow=f.createRadialGradient(128,128,0,128,128,128)
  for(const [t,a] of [[0,1],[.2,.87],[.45,.32],[.73,.09],[1,0]])glow.addColorStop(t,'rgba(255,255,255,'+a+')')
  f.fillStyle=glow;f.fillRect(0,0,256,256)
  const flare=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(flashCanvas),depthWrite:false,blending:T.AdditiveBlending}))
  flare.position.set(0,0,-3.923)
  arm.add(flare)
  const arc=new T.Mesh(new T.TorusGeometry(1,.024,6,62),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }))
  arm.add(arc)
  assemble(spark)
  const amber=new T.Color(0xff913b)
  const size=new T.Vector2()
  const white=new T.Color(0xffffff),violet=new T.Color(0xb744ff),cyan=new T.Color(0x15ffcf)
  let stride=0,last=0
  return function draw(renderer,{boosted=false,moving=false,pulseAge=Infinity,time=0,ammo=1,capacity=1,reloadProgress=1,reloading=false}){
    renderer.getSize(size)
    const width=5*size.x/size.y
    camera.left=-width
    camera.right=width
    camera.updateProjectionMatrix()
    const scale=Math.min(1.25,width/5.8)
    const kick=Math.exp(-pulseAge*11)
    stride=T.MathUtils.damp(stride,moving?1:0,10,Math.max(0,Math.min(.1,time-last)))
    last=time
    starter.visible=!boosted
    spark.visible=boosted
    arm.scale.setScalar(scale)
    const sway=stride*Math.sin(time*8)
    const back=Math.exp(-pulseAge*9)
    const dip=reloading?Math.sin(Math.PI*reloadProgress):0
    const charge=reloading?reloadProgress:T.MathUtils.clamp(ammo/Math.max(1,capacity),0,1)
    arm.rotation.set(.399+kick*.117-dip*.409,.737+.017*sway-dip*.174,-.086+.019*sway+kick*.042+dip*.341,'YXZ')
    arm.position.set(.599*width+.108*sway+back*.149-dip*.5,
      -5+1.415*scale+.04*Math.sin(time*2.4)+.088*stride*Math.sin(time*16)+kick*.131-dip*1.075,.25)
    if(!boosted){
      arm.rotation.x+=.047+kick*.096
      arm.position.y+=.104
    }
    const burst=Math.max(0,1-pulseAge/(boosted ? .176:.112))
    flare.visible=burst>0
    arc.visible=boosted&&burst>0
    if(burst>0){
      flare.position.set(0,boosted?0:.31,boosted?-3.923:-3.25)
      flare.material.color.copy(boosted?cyan:amber).lerp(white,burst*(boosted ? .63:.28))
      flare.material.opacity=burst
      flare.scale.setScalar(boosted?2.84-burst*.46:1.44+burst*.45)
      arc.material.color.copy(flare.material.color)
      arc.material.opacity=burst*.91
      arc.scale.setScalar(.49+(1-burst)*.62)
      arc.position.z=-3.773-(1-burst)*.59
    }
    pointer.rotation.z=1.172-2.344*charge+.244*kick+.029*Math.sin(time*19)
    light.color.copy(boosted?cyan:violet).multiplyScalar(.18+.82*charge).lerp(white,kick)
    spill.color.copy(boosted?light.color:amber)
    spill.intensity=boosted ? .51+.115*Math.sin(time*5)+kick*3.1:burst*1.81
    const clear=renderer.autoClear
    try{
      renderer.autoClear=false
      renderer.clearDepth()
      renderer.render(scene,camera)
    }finally{
      renderer.autoClear=clear
    }
  }
}
