import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const V=(...args)=>new T.Vector3(...args)
const pi=Math.PI
export function buildEngine(root,finish) {
  const metal=(color,metalness=.43,roughness=.33)=>finish(new T.MeshStandardMaterial({color,metalness,roughness}))
  const steel=metal(0x696667,.44,.25), iron=metal(0x332e2d), dark=metal(0x161413,.17)
  const teal=metal(0x385857,.27), red=metal(0x852116,.37), brass=metal(0xd6974c,.56,.23)
  const copper=metal(0x974429), chalk=metal(0xffdeac,.04)
  const luminous=color=>new T.MeshBasicMaterial({color,toneMapped:false})
  const lamp=luminous(0xffedb8), status=luminous(0xff3821), amber=luminous(0xffa23c)
  const boxGeo=new T.BoxGeometry(), round=new RoundedBoxGeometry(1,1,1,2,.105)
  const rod=new T.CylinderGeometry(1,1,1,12), drum=new T.CylinderGeometry(1,1,1,44)
  const bulb=new T.SphereGeometry(1,14,9), ring=new T.TorusGeometry(1,.065,10,56)
  const tmp=new T.Object3D(), batches=new Map(), wheels=[]
  const rot=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z))
  function put(g,m,x,y,z,w,h,d,q,parent=root){
    tmp.position.set(x,y,z)
    tmp.scale.set(w,h,d)
    tmp.quaternion.copy(q||new T.Quaternion())
    tmp.updateMatrix()
    const key=[m.id,g.id,parent.id].join('-')
    if(!batches.has(key))batches.set(key,{g,m,parent,items:[]})
    batches.get(key).items.push(tmp.matrix.clone())
  }
  const box=(m,x,y,z,w,h,d,q,p)=>put(boxGeo,m,x,y,z,w,h,d,q,p)
  const pad=(m,x,y,z,w,h,d)=>put(round,m,x,y,z,w,h,d)
  function pipe(m,a,b,r,g=rod){
    const p=V(...a),dir=V(...b).sub(p)
    const len=dir.length()
    p.addScaledVector(dir,.5)
    put(g,m,p.x,p.y,p.z,r,len,r,new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()))
  }
  const post=(m,x,y,z,r,h)=>put(rod,m,x,y,z,r,h,r)
  const along=(m,x,y,z,r,d)=>put(drum,m,x,y,z,r,d,r,rot(pi/2,0,0))
  const across=(m,x,y,z,r,w)=>put(drum,m,x,y,z,r,w,r,rot(0,0,pi/2))
  function point(x,y,z,power,reach,color=0xffbd77){
    const l=new T.PointLight(color,power,reach)
    l.position.set(x,y,z)
    root.add(l)
    return l
  }
  function texture(draw,n=256,h=n){
    const c=document.createElement('canvas')
    c.width=n;c.height=h
    draw(c.getContext('2d'),n,h)
    const map=new T.CanvasTexture(c)
    map.colorSpace=T.SRGBColorSpace
    return map
  }
  const halo=texture(c=>{
    const g=c.createRadialGradient(128,128,0,128,128,128)
    for(const [k,a] of [[0,1],[.12,.62],[.4,.15],[1,0]])g.addColorStop(k,'rgba(255,255,255,'+a+')')
    c.fillStyle=g
    c.fillRect(0,0,256,256)
  })
  function glow(x,y,z,size,color=0xff9230,opacity=.68){
    const o=new T.Sprite(new T.SpriteMaterial({map:halo,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
    o.position.set(x,y,z)
    o.scale.setScalar(size)
    root.add(o)
    return o
  }
  function label(text,x,y,z,w,h){
    const map=texture((c,n,k)=>{
      c.fillStyle='#191414'; c.fillRect(0,0,n,k)
      c.strokeStyle=c.fillStyle='#ffda8e';c.lineWidth=6;c.strokeRect(5,5,n-10,k-10)
      c.font='bold 68px monospace'; c.textAlign='center'; c.fillText(text,n/2,86,n-46)
    },768,128)
    const sign=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
    sign.position.set(x,y,z)
    root.add(sign)
  }
  // Condenser banks flank the aft approach. The crossing remains open at floor level.
  for(const side of [-1,1]){
    const x=3.02*side
    pad(iron,x,.18,.77,1.68,.36,2.17)
    along(teal,x,1.02,.79,.69,1.9)
    for(const z of [-.13,1.72]){
      along(steel,x,1.02,z,.73,.13)
      along(brass,x,1.02,z,.74,.049)
    }
    for(const z of [.15,.79,1.43]){
      pad(teal,x,1.85,z,1.23,.57,.54)
      pad(steel,x-.57*side,1.85,z,.14,.47,.42)
      for(const y of [1.7,2])for(const dz of [-.14,.14])across(brass,x-.65*side,y,z+dz,.036,.061)
      post(iron,x,2.27,z,.14,.34)
      post(brass,x,2.42,z,.19,.087)
    }
    const wheel=new T.Group()
    wheel.position.set(x-.74*side,1.03,.62)
    root.add(wheel)
    wheels.push(wheel)
    put(ring,red,0,0,0,.47,.47,.47,rot(0,pi/2,0),wheel)
    for(let i=0;i<4;i++)box(red,0,0,0,.065,.91,.049,rot(i*pi/4,0,0),wheel)
    across(steel,x-.74*side,1.03,.62,.134,.18)
    across(brass,x-.85*side,1.03,.62,.084,.049)
    for(const offset of [-.21,.2]){
      const px=x+offset
      const y=offset<0?3.57:3.76
      const material=offset<0?copper:steel
      pipe(material,[px,2.27,1.15],[px,y,1.15],.095)
      pipe(material,[px,y,-5.48],[px,y,1.15],.095)
      for(const z of [-4.68,-3.08,-.9,.79])along(brass,px,y,z,.132,.089)
    }
    for(const z of [-4.37,1.22]){
      post(steel,3.64*side,1.72,z,.138,3.44)
      for(const y of [.27,1.21,2.69])post(brass,3.64*side,y,z,.17,.081)
    }
    put(bulb,lamp,side*3.55,3.15,1.22,.089,.116,.089)
    point(side*3.3,2.99,.48,14,4.2)
  }
  across(copper,0,3.72,1.38,.093,5.92)

  // The fan occupies the port bulkhead beside the forward doorway.
  const fanX=-2.73, fanY=1.95, fanZ=-5.72
  const fan=new T.Group()
  fan.position.set(fanX,fanY,fanZ)
  root.add(fan)
  pad(iron,fanX,fanY,-5.85,2.31,2.37,.19)
  along(amber,fanX,fanY,fanZ-.049,1.01,.06)
  for(let i=0;i<7;i++){
    const angle=i*2*pi/7
    box(iron,Math.sin(angle)*.53,Math.cos(angle)*.53,0,.29,.88,.051,rot(.04,.31,-angle),fan)
  }
  for(const radius of [1.02,1.12])put(ring,steel,fanX,fanY,fanZ+.084,radius,radius,radius)
  along(steel,fanX,fanY,fanZ+.12,.2,.12)
  along(brass,fanX,fanY,fanZ+.19,.108,.063)
  for(let i=-10;i<=10;i++){
    const v=i*.092, span=2*Math.sqrt(1.02-v*v)
    box(iron,fanX+v,fanY,fanZ+.152,.014,span,.018)
    box(iron,fanX,fanY+v,fanZ+.157,span,.014,.018)
  }
  for(let i=0;i<16;i++){
    const angle=i*pi/8
    along(brass,fanX+1.128*Math.sin(angle),fanY+1.128*Math.cos(angle),fanZ+.171,.037,.053)
  }
  pipe(copper,[-2.73,3.11,-5.7],[-2.73,3.76,-5.7],.158)
  const furnace=point(fanX,1.97,-5.28,17,4.5,0xff7524)
  glow(fanX,fanY,-5.49,2.6,0xff821d,.18)

  // The amber drive light turns green and the red handle drops when the engine starts.
  const controlX=1.95, controlZ=-5.6
  const ready=luminous(0xff8c25)
  pad(iron,2.62,.13,-5.12,2.04,.26,1.4)
  pad(teal,controlX,.76,controlZ,.8,1.46,.62)
  pad(brass,controlX,1.5,controlZ,.88,.081,.66)
  label('ANTRIEB',controlX,1.29,controlZ+.322,.7,.151)
  box(ready,controlX,1.09,controlZ+.321,.66,.043,.04)
  const lever=new T.Group()
  lever.position.set(controlX,.77,controlZ+.34)
  root.add(lever)
  for(const side of [-1,1]){
    across(steel,controlX+side*.24,.77,controlZ+.317,.101,.115)
    box(brass,side*.232,0,.112,.051,.05,.24,null,lever)
  }
  put(rod,red,0,0,.235,.047,.6,.047,rot(0,0,pi/2),lever)
  const indicator=point(controlX,1.1,-5.1,2.7,1.8,0xff8424)
  const gaugeX=2.92
  pad(teal,gaugeX,1.16,-5.56,.95,1.67,.61)
  for(const x of [2.69,3.15]){
    along(brass,x,1.65,-5.22,.187,.112)
    along(chalk,x,1.65,-5.155,.146,.025)
    for(let i=-3;i<=3;i++){
      const angle=i*.55
      box(dark,x+.117*Math.sin(angle),1.65+.117*Math.cos(angle),-5.135,.01,.032,.012,rot(0,0,-angle))
    }
    box(red,x+.016,1.68,-5.13,.016,.141,.012,rot(0,0,-.44))
    pipe(copper,[x,1.98,-5.56],[x,3.57,-5.56],.073)
    for(const y of [2.14,2.7,3.28])post(brass,x,y,-5.56,.102,.077)
    put(bulb,status,x,1.19,-5.21,.068,.08,.044)
  }

  for(const {g,m,items,parent} of batches.values()){
    const mesh=new T.InstancedMesh(g,m,items.length)
    items.forEach((matrix,index)=>mesh.setMatrixAt(index,matrix))
    parent.add(mesh)
  }

  let fanAngle=0
  let lastTime=0
  return function tick(time,running){
    fanAngle=(fanAngle+Math.max(0,time-lastTime)*(running?2.53:.085))%(2*pi)
    lastTime=time
    fan.rotation.z=fanAngle
    for(const wheel of wheels)wheel.rotation.x=running?fanAngle*1.11:0
    lever.rotation.x=running?-.86:.68
    ready.color.setHex(running?0x54ffd1:0xff8833)
    status.color.setHex(running?0x51e7ac:0xff3219)
    indicator.color.copy(ready.color)
    furnace.intensity=(running?27:17)+Math.sin(time*3)*1.3
  }
}
