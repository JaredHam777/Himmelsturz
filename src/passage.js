import * as T from 'three'

// Room coordinates are local to each deck. Render the passage over the
// source, then over the destination while the far doors are still closed.
export function passage(){
  const tunnel=new T.Scene(), eye=new T.PerspectiveCamera(67,1,.025,32)
  const paint=color=>new T.MeshStandardMaterial({color,metalness:.38,roughness:.45})
  const steel=paint(0x34505d),dark=paint(0x141b25),brass=paint(0xb08143),rim=paint(0x607280)
  const amber=new T.MeshBasicMaterial({color:0xffcc7d}),mint=new T.MeshBasicMaterial({color:0x66ffd2})
  const cube=new T.BoxGeometry()
  const batches=new Map()
  function box(material,x,y,z,w,h,d,root){
    if(root){
      const mesh=new T.Mesh(cube,material)
      mesh.position.set(x,y,z)
      mesh.scale.set(w,h,d)
      root.add(mesh)
    }else{
      if(!batches.has(material))batches.set(material,[])
      batches.get(material).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z))
    }
  }
  box(dark,0,-.07,-3.5,2.8,.14,7)
  box(steel,0,3.13,-3.5,2.8,.14,7)
  for(let i=0;i<101;i++)box(rim,0,0,-.04-.069*i,1.86,.017,.032)
  for(const s of [-1,1]){
    box(steel,s*1.35,1.54,-3.5,.1,3.1,7)
    for(const height of [.63,1.04])box(brass,s*1.125,height,-3.5,.055,.055,7)
    for(const height of [.14,2.67])box(dark,s*1.22,height,-3.5,.12,.17,7)
    box(mint,s*1.15,2.68,-3.5,.032,.032,7)
    for(let i=0;i<24;i++)box(brass,s*.99,.015,-.14-.29*i,.117,.019,.19)
    for(let i=0;i<6;i++){
      const z=-.085-1.365*i
      box(dark,s*1.25,1.52,z,.15,3.04,.145)
      box(rim,s*1.17,1.52,z,.04,3.04,.08)
      for(const y of [.36,1.5,2.24,2.83])box(brass,s*1.14,y,z,.04,.052,.052)
      box(brass,s*1.2,.85,z,.18,.055,.05)
    }
  }
  for(let i=0;i<4;i++){
    const z=-.61-1.91*i
    box(dark,0,3,z,2.58,.19,.3)
    box(brass,0,2.89,z,.87,.075,.35)
    box(amber,0,2.84,z,.74,.045,.27)
    const lamp=new T.PointLight(0xffbc72,5,4)
    lamp.position.set(0,2.58,z)
    tunnel.add(lamp)
  }
  tunnel.add(new T.HemisphereLight(0xb8deff,0x48312e,1.35))
  const doors=[]
  for(const z of [0,-7]){
    for(const s of [-1,1]){
      const half=new T.Group()
      half.position.z=z
      tunnel.add(half)
      doors.push({half,s,z})
      box(steel,s*.68,1.54,0,1.36,3.08,.064,half)
      box(brass,s*.044,1.54,0,.065,3.08,.088,half)
      for(let i=0;i<8;i++)box(dark,s*(.16+i*.145),1.4,0,.045,2.78,.08,half)
      box(mint,s*.39,1.55,0,.34,.053,.107,half)
    }
  }
  const plate=document.createElement('canvas')
  plate.width=768;plate.height=96
  const ink=plate.getContext('2d'),map=new T.CanvasTexture(plate)
  map.colorSpace=T.SRGBColorSpace
  const sign=new T.Mesh(new T.PlaneGeometry(2.34,.29),new T.MeshBasicMaterial({map}))
  sign.position.set(0,2.62,-6.72)
  tunnel.add(sign)
  let previous
  for(const [mat,items] of batches){
    const batch=new T.InstancedMesh(cube,mat,items.length)
    items.forEach((m,i)=>batch.setMatrixAt(i,m))
    tunnel.add(batch)
  }
  return (renderer,camera,ride)=>{
    if(previous!==ride.label){
      previous=ride.label
      ink.fillStyle='#091621';ink.fillRect(0,0,768,96)
      ink.strokeStyle='#c09354';ink.lineWidth=5;ink.strokeRect(3,3,762,90)
      ink.fillStyle='#afffe2';ink.font='bold 48px Consolas';ink.textAlign='center'
      ink.fillText(ride.label.toUpperCase(),384,64,730)
      map.needsUpdate=true
    }
    const u=ride.elapsed/2.4
    for(const {z,s,half} of doors){
      const t=z===0?T.MathUtils.smoothstep(u,.02,.18)*(1-T.MathUtils.smoothstep(u,.27,.48)):T.MathUtils.smoothstep(u,.6,.88)
      half.position.x=s*t*1.41
      half.visible=t<.999
    }
    eye.aspect=camera.aspect
    eye.fov=camera.fov
    eye.updateProjectionMatrix()
    eye.position.set(ride.x,1.66+.022*Math.sin(ride.elapsed*13),1.4-u*8.4)
    const align=1-T.MathUtils.smoothstep(ride.elapsed,0,.4)
    eye.rotation.set(ride.pitch+align*ride.startPitch,ride.turn+align*ride.startTurn,0,'YXZ')
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(tunnel,eye)
    renderer.autoClear=true
  }
}
