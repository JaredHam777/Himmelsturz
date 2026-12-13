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
  c.fillText('RESONANZ',0,103)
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
  spill.position.set(-.81,.86,1.18)
  arm.add(spill)
  const metal=(color,specular=0x715d40,shininess=42)=>new T.MeshPhongMaterial({color,specular,shininess})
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

  // Tapered coat, rolled cuff, overlapping leather panels and knuckle pads.
  part(new T.CylinderGeometry(.88,1.37,5,32),sleeve,0,-3.23,0)
  for(let i=0;i<5;i++)drum(i===1?seam:glove,0,-.85-i*.14,0,.94+i*.018,.105)
  drum(glove,0,0,0,.76,1.85)
  box(glove,0,1.42,0,1.64,1.6,.88,.37)
  box(seam,0,1.47,.29,1.48,1.08,.34,.16)
  box(glove,0,1.47,.32,1.4,1.04,.35,.16)
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.38, y=[2.12,2.2,2.14,2.01][i]
    box(glove,x,y,.01,.385,.98,.67,.175,-.26,0,-x*.11)
    box(glove,x,y+.46,-.37,.36,.68,.56,.16,-.91)
    box(glove,x,y+.56,-.78,.35,.47,.48,.15,-1.42)
    box(seam,x,y-.12,.353,.32,.45,.13,.065,-.26)
    box(glove,x,y-.115,.38,.27,.39,.14,.065,-.26)
    box(seam,x,y+.23,.245,.31,.037,.048,.018,-.26)
    box(seam,x*.88,1.53,.496,.036,.53,.032,.012,0,0,-x*.18)
  }
  box(glove,-.77,1.5,-.17,.56,1.24,.73,.245,-.33,0,.4)
  box(glove,-1.01,2.01,-.58,.49,.96,.59,.21,-.97,0,-.14)
  box(seam,-.86,1.56,.114,.24,.38,.09,.045,-.36,0,.37)

  // Brass wrist carriage, twin luminous insulators and stepped bezel.
  for(const y of [-.61,.61]){
    drum(seam,0,y,0,.827,.32)
    for(const s of [-1,1])drum(brass,0,y+s*.126,0,.84,.042)
  }
  box(brass,0,0,.625,1.72,1.64,.45,.18)
  box(enamel,0,0,.704,1.64,1.56,.42,.15)
  for(const s of [-1,1]){
    drum(light,s*.849,0,.715,.115,1.13)
    drum(glass,s*.849,0,.715,.156,1.15)
    for(const t of [-1,1]){
      drum(brass,s*.849,.566*t,.715,.178,.24)
      drum(gold,s*.849,.46*t,.715,.188,.052)
      drum(nickel,s*.849,.66*t,.715,.154,.085)
      drum(gold,s*.6,t*.582,.932,.069,.035,Math.PI/2)
      box(enamel,s*.6,t*.582,.953,.101,.018,.017,.005,0,0,s*t*.55)
    }
    for(let i=-3;i<=3;i++)drum(brass,s*.849,i*.112,.715,.166,.024)
  }
  drum(brass,0,0,.933,.735,.16,Math.PI/2)
  rim(gold,.716,.037,1.008)
  rim(enamel,.647,.056,1.022)
  rim(light,.639,.034,1.077)
  rim(brass,.575,.044,1.064)
  part(new T.CircleGeometry(.56,64),new T.MeshBasicMaterial({map:dialTexture()}),0,0,1.06)
  const pointer=new T.Group()
  const needle=new T.Mesh(new T.ConeGeometry(.036,.456,8),metal(0xa41512))
  needle.position.y=.204
  pointer.position.z=1.106
  pointer.add(needle)
  arm.add(pointer)
  sphere(enamel,0,0,1.129,.096,.096,.048)
  sphere(gold,0,0,1.156,.053,.053,.036)
  sphere(glass,0,0,1.082,.545,.545,.148)
  const shine=new T.MeshBasicMaterial({transparent:true,opacity:.47,depthWrite:false})
  part(new T.TorusGeometry(.483,.009,6,28,1.19),shine,0,0,1.16,0,0,1.35)
  part(new T.TorusGeometry(.494,.016,6,20,.55),shine,0,0,1.165,0,0,1.51)
  for(let i=0;i<5;i++){
    for(const s of [-1,1]){
      box(seam,s*.658,1.22+i*.112,.439,.032,.062,.027,.009)
    }
  }
  for(const [mat,parts] of batches){
    arm.add(new T.Mesh(mergeGeometries(parts),mat))
    parts.forEach(p=>p.dispose())
  }
  batches.clear()

  const size=new T.Vector2()
  const white=new T.Color(0xffffff),violet=new T.Color(0xb744ff),cyan=new T.Color(0x15ffcf)
  let stride=0,last=0
  return function draw(renderer,{boosted=false,moving=false,pulseAge=Infinity,time=0}){
    renderer.getSize(size)
    const width=5*size.x/size.y
    camera.left=-width
    camera.right=width
    camera.updateProjectionMatrix()
    const scale=Math.min(1,width/6.6)
    const kick=Math.exp(-pulseAge*11)
    stride=T.MathUtils.damp(stride,moving?1:0,10,Math.max(0,Math.min(.1,time-last)))
    last=time
    arm.scale.setScalar(scale)
    arm.rotation.set(-.52+kick*.28,-.12,.72+.045*stride*Math.sin(time*8)+kick*.07,'ZYX')
    arm.position.set(width-2.99*scale+.16*stride*Math.sin(time*8),
      -5+1.28*scale+.05*Math.sin(time*2.4)+.105*stride*Math.sin(time*16)+kick*.29,0)
    pointer.rotation.z=(boosted?-1.12:-.39)+1.6*kick+.038*Math.sin(time*19)
    light.color.copy(boosted?cyan:violet).lerp(white,kick)
    spill.color.copy(light.color)
    spill.intensity=1.85+.26*Math.sin(time*5)+kick*9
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
