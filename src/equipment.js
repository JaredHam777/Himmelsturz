import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

import {guns} from './arsenal.js'

export function createEquipment(){
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(36.87,1.6,.1,50)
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
  // Fine brushed oxides and worn enamel across the display models.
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
  const nickel=metal(0x424453,0x9d98a2)
  const glove=metal(0x221d21,0x393037,16), seam=metal(0x594239,0x46352c,15)
  const sleeve=metal(0x28303d,0x191923,12)


  const batches=new Map()
  function part(geo,mat,x,y,z,rx=0,ry=0,rz=0){
    if(geo.index)geo=geo.toNonIndexed()
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    if(!batches.has(mat))batches.set(mat,[])
    batches.get(mat).push(geo)
  }
  const box=(m,x,y,z,w,h,d,r,...angles)=>part(new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z,...angles)
  const drum=(m,x,y,z,r,h,rx=0)=>part(new T.CylinderGeometry(r,r,h,32),m,x,y,z,rx)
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
  const starter=new T.Group()
  const models=[starter]
  arm.add(starter)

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
  assemble(arm)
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
  assemble(starter)
  box(glove,.016,-1.003,.477,.947,.964,.571,.219,-.32)
  box(seam,.021,-1.071,.746,.818,.622,.127,.061,-.32)
  box(glove,.021,-1.063,.765,.771,.586,.132,.062,-.32)
  for(let i=-2;i<=2;i++)box(seam,i*.115,-1.047,.837,.014,.261,.019,.005,-.32,0,i*.055)
  // Stitched thumb panel with burnished creases.
  box(glove,-.526,-.594,.056,.252,.285,.764,.124,.18,-.168)
  box(seam,-.65,-.592,.025,.033,.167,.529,.015,.18,-.168)
  box(glove,-.668,-.594,.017,.029,.133,.482,.014,.18,-.168)
  for(let i=0;i<8;i++)box(seam,-.677,-.541-i*.01,-.168+i*.052,.014,.012,.028,.005,.18,-.168)
  assemble(arm)

  // Presentation extents in overlay space, independent of the arcade stats.
  const lengths=[3,4.24,5.67,4.73,3.56,4.35,6.78,5.44,5.39,5.93,6.48,5.71]
  const ivory=metal(0xc8b89b,0xb9ab95,29)
  const olive=metal(0x374536,0x78855d,29)
  const oxide=metal(0x54423f,0x9c8872,41)
  const oak=relief.clone()
  oak.color.setHex(0xdbb999)
  const dot=new T.MeshBasicMaterial({color:0xffdca3})
  const plaques=guns.map(({name},i)=>{
    const canvas=document.createElement('canvas')
    canvas.width=512;canvas.height=128
    const c=canvas.getContext('2d')
    c.fillStyle='#cbbb99';c.textAlign='center'
    c.font='bold 50px Georgia';c.fillText(name.toUpperCase(),256,61)
    c.fillRect(52,74,408,3)
    c.font='bold 24px monospace';c.fillText('LZ 199    /    '+String(i+1).padStart(2,'0'),256,110)
    return new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,opacity:.86})
  })
  function sculpt(id){
    const model=new T.Group()
    const {kind}=guns[id]
    const L=lengths[id]
    const shell=[blue,ox,blue,oxide,rubbed,olive,ox,blue,olive,blue,oxide,ox][id]
    const trim=[brass,nickel,brass,copper,brass,rubbed,nickel,brass,rubbed,oxide,gold,brass][id]
    const timber=[relief,oak,relief,oak,ebony,oak,oak,relief,walnut,oak,relief,walnut][id]
    const heavy=kind==='heavy', short=kind==='pistol', compact=kind==='compact'
    const w=heavy?1.09:short? .79:compact? .847:.891
    // The decorative art families use different profiles and paint schemes.
    const profile=(m,y,a,b,r)=>drum(m,0,y,-(a+b)/2,r,b-a,half)
    const band=(m,z,r,h=.079)=>drum(m,0,.28,-z,r,h,half)
    const panel=(m,y,a,b,width,h,r=.074)=>box(m,0,y,-(a+b)/2,width,h,b-a,r)
    box(timber,0,-.79,.016,.776,1.55,.949,.133,-.247)
    panel(timber,-.188,-.63,short?1.37:2.58,w*.92,.563,.133)
    panel(shell,.214,-.543,short?1.48:2.39,w,.735,.134)
    panel(ebony,.53,-.49,short?1.53:2.451,w*.79,.16)
    panel(shell,.615,-.412,short?1.41:2.33,w*.58,.094,.029)
    panel(trim,-.05,-.545,short?1.355:1.85,w+.032,.043,.014)
    panel(ox,.22,-.656,-.487,w*.73,.512)
    for(const s of [-1,1]){
      box(shell,s*.211,.708,.218,.19,.229,.28,.034)
      box(dot,s*.163,.796,.374,.049,.025,.019,.007)
      for(let k=0;k<6;k++){
        box(trim,s*(w*.5),.246,.339-.114*k,.032,.354,.039,.011,-.219)
      }
      for(const z of [.399,-1.323])sphere(trim,s*w*.495,.101,z,.022,.05,.05)
      box(trim,s*w*.419,.51,-.686,.025,.031,2.13,.009)
      box(ebony,s*.239,-.08,.666,.078,.341,.082,.031)
    }
    part(new T.PlaneGeometry(1.015,.252),plaques[id],-w*.5-.01,.264,-.81,0,-half)
    if(short){
      // A scalloped nickel crest over a dark, rounded center.
      profile(shell,.307,1.13,L,.22)
      band(trim,L-.085,.253,.099)
      profile(ox,.182,.107,1.391,.536)
      for(let i=0;i<9;i++){
        const a=i*2*Math.PI/9
        drum(rubbed,.459*Math.cos(a),.182+.459*Math.sin(a),-.767,.102,1.106,half)
      }
      for(const a of [.18,1.321])drum(trim,0,.182,-a,.539,.082,half)
      panel(shell,.519,1.223,L-.067,.238,.138)
    }else if(kind==='scatter'){
      for(const s of [-1,1]){
        const x=id===3?s*.226:0,y=id===3? .31:.227+s*.206
        drum(shell,x,y,-(2+L)/2,.209,L-2,half)
        for(const a of [2.361,L-.114])drum(trim,x,y,-a,.224,.063,half)
      }
      panel(timber,-.128,2.01,L-1.12,.897,.51,.165)
      if(id===7){
        for(let i=0;i<9;i++)panel(oxide,-.139,2.6+i*.174,2.645+i*.174,.915,.527,.021)
      }else{
        for(const s of [-1,1])box(trim,s*.45,.249,-1.81,.054,.413,.901,.026)
      }
      panel(ox,.502,2.084,L,.139,.088,.023)
    }else if(compact){
      profile(shell,.28,2.066,L,.298)
      for(let i=0;i<7;i++)band(id===1?trim:ebony,2.342+i*.166,.366,.085)
      if(id===1){
        panel(ox,-.698,1.356,2.209,.58,1.295,.099)
        panel(trim,-1.313,1.315,2.247,.661,.105)
        for(const s of [-1,1])box(blue,s*.289,-.791,-1.762,.052,.872,.281,.024)
      }else{
        part(new T.CylinderGeometry(.814,.814,.878,40),olive,0,-.633,-1.839,0,0,half)
        for(const side of [-1,1]){
          part(new T.TorusGeometry(.693,.053,8,40),trim,side*.437,-.633,-1.839,0,half)
          sphere(ox,side*.458,-.633,-1.839,.067,.348,.348)
        }
      }
      band(ox,L-.182,.332,.338)
      band(trim,L-.057,.343,.047)
    }else if(heavy){
      profile(shell,.281,2.19,L,.316)
      for(let i=0;i<13;i++)band(i%4===0?trim:ox,2.52+i*.198,.407,.124)
      band(nickel,L-.177,.355,.247)
      if(id===9){
        panel(olive,-.713,.722,2.397,1.392,1.165,.097)
        for(let i=0;i<5;i++)panel(ox,-.689,.934+i*.303,.992+i*.303,1.411,.905,.027)
        panel(oxide,-1.249,.681,2.45,1.445,.122)
      }else{
        drum(shell,0,-.513,-1.431,1.009,.514)
        for(const y of [-.779,-.247])drum(trim,0,y,-1.431,1.018,.069)
        for(let i=0;i<21;i++){
          const a=i*2*Math.PI/21
          drum(oxide,Math.cos(a),-.509,-1.431+Math.sin(a),.045,.47)
        }
      }
      for(const s of [-1,1])box(trim,s*.532,.276,-1.665,.085,.483,1.281,.035)
    }else{
      profile(shell,.314,2.11,L,id===6? .134:.189)
      const tip=kind==='long'?L-1.881:L-.88
      panel(timber,.014,1.276,tip,.824,.571,.177)
      panel(timber,.311,2.053,tip-.16,.597,.316,.134)
      for(const z of [2.413,tip-.182]){
        panel(trim,.108,z,z+.117,.841,.818,.052)
      }
      band(ox,L-.14,.228,.264)
      if(id===8){
        box(ox,0,-.728,-1.591,.625,1.262,.95,.092,.248)
        for(let i=0;i<3;i++)box(rubbed,-.312,-.727,-1.861+.219*i,.023,.923,.047,.008,.248)
      }
      if(id===10){
        for(let i=0;i<3;i++)panel(brass,.054,2.892+i*.368,2.944+i*.368,.839,.636,.025)
        for(const s of [-1,1])box(oxide,s*.429,.201,-3.693,.044,.136,1.186,.018)
      }
      if(id===6||id===10){
        box(trim,.505,.288,-.229,.397,.088,.076,.027)
        sphere(timber,.743,.291,-.23,.121,.118,.12)
      }
    }
    box(shell,0,.552,-L+.208,.116,.421,.193,.028)
    box(dot,0,.773,-L+.208,.067,.043,.073,.008)
    if(!short){
      // A second glove, with leather panels wrapping the silhouette.
      const z=compact?-2.63:heavy?-2.961:-3.077
      box(sleeve,-1.087,-2.798,z+1.026,1.026,4.434,1.028,.289,-.462,0,-.389)
      for(let j=0;j<3;j++){
        box(j===1?seam:glove,-.458-.043*j,-1.094-j*.136,z+.193+j*.07,1.042,.122,1.053,.058,-.462,0,-.389)
      }
      box(glove,-.223,-.535,z,.951,.837,.976,.241)
      for(let j=0;j<4;j++){
        box(glove,-.469,-.211,z-.341+j*.224,.339,.598,.222,.104,.064,0,.187)
        box(seam,-.631,-.137,z-.341+j*.224,.031,.218,.157,.014,.064,0,.187)
      }
      box(glove,-.516,.046,z+.123,.294,.275,.882,.128,.132,-.043)
      box(seam,-.656,.047,z+.123,.029,.148,.633,.012,.132,-.043)
      box(ox,-.389,-.923,z+.121,1.023,.224,1.076,.1,-.341,0,-.442)
    }
    assemble(model)
    arm.add(model)
    return model
  }
  const flashCanvas=document.createElement('canvas')
  flashCanvas.width=flashCanvas.height=256
  const f=flashCanvas.getContext('2d')
  const glow=f.createRadialGradient(128,128,0,128,128,128)
  for(const [t,a] of [[0,1],[.2,.87],[.45,.32],[.73,.09],[1,0]])glow.addColorStop(t,'rgba(255,255,255,'+a+')')
  f.fillStyle=glow;f.fillRect(0,0,256,256)
  const flare=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(flashCanvas),depthWrite:false,blending:T.AdditiveBlending}))
  arm.add(flare)
  const amber=new T.Color(0xff913b),white=new T.Color(0xffffff)
  const size=new T.Vector2()
  let stride=0,last=0,current=starter
  return function draw(renderer,{gunId=0,ads=0,moving=false,pulseAge=Infinity,time=0,reloadProgress=1,reloading=false}){
    const id=guns[gunId]?gunId:0
    const model=models[id]??=sculpt(id)
    if(model!==current){
      current.visible=false
      current=model
      current.visible=true
    }
    renderer.getSize(size)
    const width=5*size.x/size.y
    camera.aspect=size.x/size.y
    camera.updateProjectionMatrix()
    const mix=T.MathUtils.lerp, aim=T.MathUtils.clamp(ads,0,1)
    const L=lengths[id], distance=3/L
    const scale=Math.min(1.25,width/5.8)*mix(.52+.48*distance,1.35,aim)
    const kick=Math.exp(-pulseAge*11)
    stride=T.MathUtils.damp(stride,moving?1:0,10,Math.max(0,Math.min(.1,time-last)))
    last=time
    arm.scale.setScalar(scale)
    const sway=stride*Math.sin(time*8)
    const dip=reloading?Math.sin(Math.PI*reloadProgress):0
    const idleX=.59*width+.108*sway+kick*.144-dip*.5
    const idleY=-5+1.447*scale+.039*Math.sin(time*2.4)+.088*stride*Math.sin(time*16)
    arm.rotation.set(mix(.423+.029*distance,.02,aim)+kick*mix(.17,.044,aim)*distance-dip*.409,
      mix(.733+.017*sway,0,aim)-dip*.174,
      mix(-.086+.019*sway+kick*.042,0,aim)+dip*.341,'YXZ')
    arm.position.set(mix(idleX,0,aim),mix(idleY,-(.877+.02*L)*scale,aim)+kick*.084-dip*1.075,.25)
    const burst=Math.max(0,1-pulseAge/.112)
    flare.visible=burst>0
    if(burst>0){
      flare.position.set(0,.31,-L-.281)
      flare.material.color.copy(amber).lerp(white,burst*.28)
      flare.material.opacity=burst
      flare.scale.setScalar((1.44+burst*.45)*(1-.4*aim))
    }
    spill.position.z=-L+.12
    spill.color.copy(amber)
    spill.intensity=burst*1.81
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
