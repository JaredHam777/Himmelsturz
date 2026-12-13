import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { foundryFinish } from './finish.js'

const V=(...args)=>new T.Vector3(...args)
const pi=Math.PI
export async function buildEngine(root) {
  const finish=foundryFinish()
  const metal=(color,metalness=.43,roughness=.33)=>finish(new T.MeshStandardMaterial({color,metalness,roughness}))
  const steel=metal(0x696667,.44,.25), iron=metal(0x332e2d), dark=metal(0x161413,.17)
  const teal=metal(0x385857,.27), red=metal(0x852116,.37), brass=metal(0xd6974c,.56,.23)
  const copper=metal(0x974429), yellow=metal(0xf8ab29,.16), chalk=metal(0xffdeac,.04)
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
  function label(text,x,y,z,w,h,back=false){
    const map=texture((c,n,k)=>{
      c.fillStyle='#191414'; c.fillRect(0,0,n,k)
      c.strokeStyle=c.fillStyle='#ffda8e';c.lineWidth=6;c.strokeRect(5,5,n-10,k-10)
      c.font='bold 68px monospace'; c.textAlign='center'; c.fillText(text,n/2,86,n-46)
    },768,128)
    const sign=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
    sign.position.set(x,y,z)
    if(back)sign.rotation.y=pi
    root.add(sign)
  }
  root.add(new T.HemisphereLight(0xb3cfee,0x8f6b54,1.03))
  const fill=new T.DirectionalLight(0xffe3c6,1.45)
  fill.position.set(-2,6,3)
  root.add(fill)
  // A continuous lower deck beneath three open grates and yellow safety paint.
  box(dark,0,-.2,0,14,.22,26)
  box(iron,0,8.4,0,14,.2,26)
  for(const s of [-1,1]){
    box(iron,0,4.2,s*12.95,14,8.5,.22)
    box(iron,6.8*s,4.2,0,.25,8.5,26)
    box(steel,4.27*s,-.055,0,4.85,.1,26)
    for(let i=-35;i<=35;i++)box(yellow,2.12*s,.002,i*.36,.24,.008,.174,rot(0,-.56*s,0))
    for(const x of [.61,1.84,1.94,2.33]){
      box(steel,x*s,-.022,0,.097,.055,26)
      for(let z=-12;z<=12;z+=.5)post(iron,x*s,.012,z,.021,.02)
    }
    for(let j=0;j<36;j++)box(steel,s*(.025+j*.051),-.032,0,.015,.055,26)
    for(const x of [1.4,2.65,3,4.6]){
      along(x===3?copper:steel,x*s,7.8,0,.14,25.7)
    }
    box(steel,5.56*s,5.32,0,2.4,.18,25)
    for(const h of [5.77,6.21])along(brass,4.42*s,h,0,.034,25)
    for(let z=-12;z<=12;z+=1.2)post(brass,4.42*s,5.78,z,.039,.94)
  }
  for(let i=-180;i<=180;i++)box(steel,0,-.036,i*.07,3.75,.06,.016)
  for(let i=-12;i<=12;i++)box(steel,0,-.032,i,3.8,.07,.066)
  for(const z of [-10,-6,-2,2,6,10]){
    box(steel,0,6.42,z,9.5,.62,.23)
    for(const y of [6.1,6.73])box(steel,0,y,z,9.6,.081,.38)
    for(let x=-4;x<=4;x+=.8){
      along(dark,x,6.4,z,.187,.26)
      for(const y of [6.18,6.64])along(brass,x+.26,y,z,.028,.27)
    }
    for(const s of [-1,1]){
      box(steel,4.15*s,3.2,z,.28,6.4,.3)
      pipe(steel,[4.13*s,4.92,z],[2.62*s,6.17,z],.21,boxGeo)
      pipe(steel,[2.62*s,6.71,z],[0,8.3,z],.115,boxGeo)
      post(steel,3.95*s,4,z,.18,7)
      for(let y=1;y<7;y++)post(copper,3.95*s,y,z,.217,.09)
      box(lamp,6*s,5.22,z,.16,.06,1.57)
      put(bulb,status,s*4,5.49,z,.11,.15,.11)
      glow(s*3.92,5.49,z,.91,0xff240c)
    }
    post(iron,0,5.56,z,.038,1.2)
    put(bulb,lamp,0,4.96,z,.274,.19,.274)
    put(bulb,iron,0,5.12,z,.376,.187,.376)
    put(ring,brass,0,4.973,z,.355,.355,.355,rot(pi/2,0,0))
    for(let i=0;i<4;i++)put(ring,iron,0,4.99,z,.299,.213,.207,rot(0,i*pi/4,0))
    glow(0,4.89,z,2.14)
    point(0,4.63,z,43,7)
  }
  // Condensers, pressure chests, rocker shafts and brass feed lines.
  const vents=[]
  for(const z of [-.94,2.81,-4.86])for(const s of [-1,1]){
    post(iron,3.68*s,3.61,z,.087,1.26)
    vents.push([3.68*s,z])
  }
  for(const s of [-1,1]){
    const X=x=>x*s
    for(const z of [-5.36,5.36]){
      along(teal,X(4.62),1.45,z,1.44,7.48)
      along(iron,X(4.18),2.75,z,.25,7.75)
      box(iron,X(4.48),.48,z,2.79,.96,7.55)
      box(steel,X(3.06),.13,z,.26,.26,7.6)
      for(const y of [.59,1.05])along(brass,X(2.82),y,z,.033,7.6)
      for(const y of [2.43,2.68,3.77])along(y===2.43?copper:brass,X(3.48),y,z,.054,7.63)
      for(let k=0;k<7;k++){
        const a=z+(k-3)*1.063
        pad(teal,X(4.2),3.24,a,1.53,.96,1.033)
        pad(iron,X(3.2),1.26,a,.27,1.75,.932)
        pad(teal,X(3.118),1.28,a,.217,1.56,.84)
        for(const dy of [-.65,.65])for(const dz of [-.319,.319]){
          across(brass,X(2.998),1.27+dy,a+dz,.035,.053)
          across(brass,X(3.427),3.24+dy*.5,a+dz,.03,.065)
        }
        post(steel,X(3.74),3.84,a,.152,.29)
        post(brass,X(3.74),3.982,a,.187,.066)
        post(iron,X(3.74),4.06,a,.128,.102)
        if(k===1)vents.push([X(3.74),a])
        post(brass,X(2.82),.546,a,.042,1.1)
        for(const y of [.12,.58,1.04])post(brass,X(2.82),y,a,.058,.11)
        along(steel,X(3.48),2.68,a,.133,.16)
        pipe(steel,[X(3.48),2.68,a],[X(3.21),2.11,a+.39],.074)
        along(copper,X(3.48),2.43,a,.105,.104)
        for(const dx of [3.43,3.63]){
          post(brass,X(dx),3.725,a-.34,.038,.47)
          across(brass,X((dx+3.92)/2),3.96,a-.34,.04,3.92-dx)
        }
      }
      const valveZ=z-.54
      across(brass,X(2.92),1.35,valveZ,.065,.5)
      put(ring,red,X(2.71),1.35,valveZ,.254,.254,.254,rot(0,pi/2,0))
      for(let i=0;i<3;i++)box(red,X(2.71),1.35,valveZ,.04,.484,.023,rot(i*pi/3,0,0))
    }
    for(const z of [-10.52,10.52]){
      post(teal,X(3.91),2,z,.779,4)
      put(bulb,teal,X(3.91),4,z,.77,.47,.77)
      post(steel,X(3.91),4.53,z,.17,.53)
      for(const y of [.25,1.62,3.72,3.91])post(brass,X(3.91),y,z,.821,.085)
      for(const dx of [3.13,3.38])post(copper,X(dx),1.92,z+.52,.061,3.8)
      point(X(2.98),3.24,z,13,5)
      put(bulb,lamp,X(3.04),3.28,z,.14,.15,.14)
      glow(X(2.93),3.26,z,1.14)
    }
    for(const z of [1.08,8.88,-8.88]){
      const wheel=new T.Group()
      wheel.position.set(X(3.41),1.49,z)
      root.add(wheel)
      wheels.push(wheel)
      for(let i=0;i<4;i++)box(red,0,0,0,.273,2.58,.159,rot(i*pi/4,0,0),wheel)
      for(const dx of [-.104,0,.104])put(ring,red,dx,0,0,1.253,1.253,1.253,rot(0,pi/2,0),wheel)
      put(ring,steel,0,0,0,1.32,1.32,1.7,rot(0,pi/2,0),wheel)
      across(red,X(3.41),1.49,z,.41,.53)
      across(steel,X(3.01),1.49,z,.252,.51)
      across(brass,X(2.924),1.49,z,.272,.084)
      pad(teal,X(2.892),.689,z,.505,1.36,.745)
      pad(steel,X(2.889),1.348,z,.508,.118,.763)
      pad(brass,X(2.872),1.811,z,.173,.202,.205)
      post(amber,X(2.872),1.96,z,.06,.15)
      post(brass,X(2.872),2.049,z,.084,.054)
      for(let j=0;j<5;j++)box(yellow,X(2.613),.16,z+(j-2)*.145,.015,.205,.074,rot(.51,0,0))
      for(let i=0;i<8;i++)across(brass,X(3.132),1.49+.337*Math.sin(i*pi/4),z+.337*Math.cos(i*pi/4),.035,.061)
    }
    // Overhead feed pipes and the cooler highlights on the engine casing.
    for(const z of [-5.9,0,5.9]){
      point(X(2.14),4.5,z,13,5,0xbddcff)
      for(const offset of [-.75,0,.75]){
        const x=X(6.12+offset*.3)
        post(steel,x,3.96,z+offset,.18,7.86)
        for(let h=1;h<=7;h+=1.35)post(brass,x,h,z+offset,.212,.094)
      }
    }
    for(const z of [-.85,2.3,-8,8]){
      across(brass,X(3.25),1.33,z,.056,.46)
      along(brass,X(3.06),1.33,z,.059,.74)
      for(const t of [-1,1]){
        put(ring,red,X(3.06),1.33,z+t*.322,.263,.263,.247)
        along(red,X(3.06),1.33,z+t*.322,.067,.086)
        for(let j=0;j<4;j++)box(red,X(3.06),1.33,z+t*.322,.032,.52,.032,rot(0,0,j*pi/4))
      }
      post(brass,X(3.06),2.49,z,.04,2.42)
      across(brass,X(3.33),3.706,z,.053,.567)
      put(bulb,brass,X(3.06),3.694,z,.062,.062,.062)
      for(const y of [1.48,2.61,3.31])post(brass,X(3.06),y,z,.076,.082)
    }
    for(const z of [1.08,8.88,-8.88]){
      pad(iron,X(2.877),.14,z,.521,.28,.814)
      pad(steel,X(2.877),.912,z,.507,.36,.551)
      for(const y of [.389,.795,1.03,1.221])for(const a of [-.219,.219]){
        across(brass,X(2.621),y,z+a,.024,.029)
      }
      across(iron,X(2.722),1.493,z,.237,.079)
      across(brass,X(2.679),1.493,z,.097,.042)
      for(const dy of [-1,1]){
        const h=dy===1?2.07:1.86
        post(brass,X(2.87),h,z,.113,.047)
        for(const dz of [-.082,.082])post(brass,X(2.87),1.987,z+dz,.009,.24)
      }
      post(brass,X(2.87),2.135,z,.035,.132)
    }
    for(const z of [2.67,-2.67,7.93,-7.93]){
      post(copper,X(3.22),2.78,z,.082,2.43)
      along(iron,X(3.22),3.975,z,.067,1.21)
      for(const [x,y,r] of [[3.24,3.6,.205],[3.12,3.18,.155]]){
        along(brass,X(x),y,z,r,.218)
        for(const u of [-1,1]){
          along(chalk,X(x),y,z+u*.113,r*.82,.012)
          for(let j=-5;j<=5;j++)box(iron,X(x)+r*.659*Math.sin(j*.414),y+r*.659*Math.cos(j*.414),z+u*.124,.007,j%2?.023:.036,.011,rot(0,0,-j*.414))
          box(dark,X(x),y+.025,z+u*.124,.018,r,.009,rot(0,0,x>3.2?.6:-.56))
        }
      }
    }
  }
  // Extraction fan behind the steel safety screen.
  const fan=new T.Group()
  fan.position.set(0,2.97,-12.61)
  root.add(fan)
  along(amber,0,2.97,-12.79,2.27,.055)
  for(let i=0;i<7;i++){
    const a=i*2*pi/7
    box(iron,Math.sin(a)*1.19,Math.cos(a)*1.19,0,.65,1.94,.102,rot(.04,.31,-a),fan)
  }
  for(const r of [2.29,2.52])put(ring,steel,0,2.97,-12.578,r,r,r)
  along(steel,0,2.97,-12.456,.44,.34)
  along(brass,0,2.97,-12.25,.232,.115)
  for(let i=-24;i<=24;i++){
    const v=i*.091,l=2*Math.sqrt(5.15-v*v)
    box(iron,v,2.97,-12.421,.015,l,.019)
    box(iron,0,2.97+v,-12.418,l,.015,.019)
  }
  for(let i=0;i<24;i++){
    const a=pi*i/12
    along(brass,2.48*Math.sin(a),2.97+2.48*Math.cos(a),-12.381,.055,.145)
    if(i%4===0)box(iron,0,2.97,-12.406,4.46,.067,.051,rot(0,0,a))
  }
  for(const z of [-8,0,8])point(0,1.69,z,4.6,4.1,0xffaf58)
  const furnace=point(0,2.7,-11.81,35,7,0xff7524)
  glow(0,2.92,-12.25,7.6,0xff821d,.21)
  for(const s of [-1,1]){
    put(bulb,status,s*2.96,4.1,-12.38,.115,.145,.115)
    glow(s*2.96,4.1,-12.23,1.04,0xff4020)
    post(steel,s*2.96,3,-12.57,.076,6)
    const x=s*1.65
    pad(teal,x,1.68,12.693,2.78,3.41,.291)
    for(const d of [-1,1]){
      pad(iron,x+d*.55,1.4,12.504,1.067,2.81,.18)
      box(brass,x+d*1.154,1.414,12.37,.064,2.828,.078)
      for(let j=0;j<4;j++)box(steel,x+d*.59,.66+j*.346,12.403,.67,.073,.075)
      box(amber,x+d*.56,2.14,12.397,.441,.1,.082)
    }
    label(s===-1?'PORT  /  HALL 04':'STARBOARD / BRIDGE 09',x,3.08,12.336,2.37,.38,true)
    point(x,2.8,11.58,11,4)
  }
  for(const h of [3.71,4.12,4.49]){
    across(h===4.12?copper:steel,0,h,12.44,.126,10)
    for(const x of [-2.9,-.38,.38,2.9])across(brass,x,h,12.44,.174,.085)
  }
  for(const s of [-1,1]){
    post(steel,3.184*s,3.34,12.326,.147,6.68)
    for(let y=.4;y<6.5;y+=1.2)post(brass,3.184*s,y,12.326,.191,.089)
    for(let i=0;i<8;i++){
      box(steel,1.65*s,2.59+i*.025,12.392,.92,.014,.08)
    }
    for(let i=0;i<5;i++){
      box(steel,1.65*s+(i-2)*.209,2.69,12.369,.026,.244,.081)
    }
    put(bulb,amber,1.65*s,3.49,12.321,.085,.085,.085)
    glow(1.65*s,3.49,12.22,.801)
  }
  pad(steel,0,1.362,12.67,.371,.91,.316)
  for(let i=0;i<3;i++){
    along(brass,0,1.124+i*.236,12.487,.092,.11)
    along(i===2?amber:dark,0,1.124+i*.236,12.412,.057,.05)
  }
  const ready=luminous(0xff8c25)
  pad(teal,0,.727,-12.398,1.58,1.45,.52)
  pad(brass,0,1.44,-12.398,1.62,.081,.58)
  label('ANTRIEB',0,1.215,-12.119,1.24,.215)
  box(ready,0,1.057,-12.109,1.174,.047,.049)
  const lever=new T.Group()
  lever.position.set(0,.65,-12.093)
  root.add(lever)
  for(const s of [-1,1]){
    across(steel,s*.352,.661,-12.117,.146,.19)
    box(brass,s*.34,0,.187,.079,.068,.39,null,lever)
  }
  put(rod,red,0,0,.38,.071,.876,.071,rot(0,0,pi/2),lever)
  const indicator=point(0,1.04,-11.61,1.4,1.9,0xff8424)
  for(const {g,m,items,parent} of batches.values()){
    const mesh=new T.InstancedMesh(g,m,items.length)
    items.forEach((a,i)=>mesh.setMatrixAt(i,a))
    parent.add(mesh)
  }
  batches.clear()
  const plumes=[]
  for(const [x,z] of vents){
    for(let i=0;i<5;i++){
      const sprite=glow(x,4,z,.51,0xf2dac6,.26)
      sprite.material.blending=T.NormalBlending
      plumes.push({sprite,x,z,i})
    }
  }
  return function tick(time,running){
    fan.rotation.z=time*(running?2.53:.085)
    for(const wheel of wheels)wheel.rotation.x=running?time*2.81:0
    lever.rotation.x=running?-.89:.72
    ready.color.setHex(running?0x54ffd1:0xff8833)
    status.color.setHex(running?0x51e7ac:0xff3219)
    indicator.color.copy(ready.color)
    furnace.intensity=(running?62:38)+Math.sin(time*3)*2
    for(const {sprite,x,z,i} of plumes){
      const k=(time*(running?.51:.31)+i/5+Math.abs(z)*.522)%1
      sprite.position.set(x+.17*Math.sin(time*2+i)+k*.27,4.09+k*1.85,z+.15*Math.sin(i*time*.25))
      sprite.scale.setScalar(.45+k*1.66)
      sprite.material.opacity=Math.sin(k*pi)*.67
    }
  }
}
