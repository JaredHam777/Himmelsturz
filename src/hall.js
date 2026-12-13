import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

import {foundryFinish} from './finish.js'
const V = (...a)=>new T.Vector3(...a)
export async function hall(scene){
  scene.background=new T.Color(0x1e304b)
  scene.fog=new T.FogExp2(0x243959,.021)
  scene.add(new T.HemisphereLight(0xa6caff,0x344971,1.04))
  const sun=new T.DirectionalLight(0x95bcff,2.2)
  sun.position.set(-6,8,-4)
  scene.add(sun)
  const finish=foundryFinish()
  const metal=(color,metalness=.38)=>finish(new T.MeshStandardMaterial({color,metalness,roughness:.36}))
  const steel=metal(0x303745), edge=metal(0x596278), gold=metal(0xe4a63e), black=metal(0x141928)
  const bulb=new T.MeshBasicMaterial({color:0xffe9bb})
  const dome=new T.SphereGeometry(1,10,6)
  const cube=new T.BoxGeometry(), rod=new T.CylinderGeometry(1,1,1,10)
  const batches=new Map(), temp=new T.Object3D()
  function place(geo,mat,p,size,q){
    temp.position.copy(p)
    temp.scale.copy(size)
    temp.quaternion.copy(q || new T.Quaternion())
    temp.updateMatrix()
    const key=geo.id+'-'+mat.id
    if(!batches.has(key)) batches.set(key,{geo,mat,list:[]})
    batches.get(key).list.push(temp.matrix.clone())
  }
  const box=(m,x,y,z,w,h,d)=>place(cube,m,V(x,y,z),V(w,h,d))
  function beam(m,a,b,r=.09,g=rod){
    const p=V(...a),v=V(...b).sub(p)
    place(g,m,p.addScaledVector(v,.5),V(r,v.length(),r),new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()))
  }
  function light(x,y,z,color,power,range){
    const l=new T.PointLight(color,power,range)
    l.position.set(x,y,z)
    scene.add(l)
    return l
  }
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d'), grad=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [t,a] of [[0,1],[.1,.62],[.32,.18],[1,0]])grad.addColorStop(t,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=grad
  ctx.fillRect(0,0,128,128)
  const map=new T.CanvasTexture(canvas)
  function glow(x,y,z,color,size){
    const s=new T.Sprite(new T.SpriteMaterial({map,color,blending:T.AdditiveBlending,transparent:true,depthWrite:false,fog:false}))
    s.scale.setScalar(size)
    s.position.set(x,y,z)
    scene.add(s)
    return s
  }
  // Riveted portal frames with diagonal webbing
  for(let z=-24;z<=32;z+=8){
    for(const s of [-1,1]){
      const ring=d=>[[s*(8+d),-20,z],[s*(8+d),10,z],[s*(5+d*.5),15+d,z],[0,17+d,z]]
      if(z>=-8&&z<=16){
        beam(steel,[s*8,10,0],[s*5,15,0],.3,cube)
        beam(steel,[s*5,15,0],[0,17,0],.3,cube)
        beam(steel,[s*8,10,0],[s*8,10,8],.3,cube)
        continue
      }
      const inner=ring(0),outer=ring(.82)
      for(let j=0;j<3;j++){
        for(const path of [inner,outer])beam(steel,path[j],path[j+1],.23,cube)
        const n=j===0?32:7
        const at=(path,i)=>V(...path[j]).lerp(V(...path[j+1]),i/n).toArray()
        for(let i=0;i<n;i++){
          beam(steel,at(inner,i),at(outer,i+1),.105,cube)
          beam(steel,at(outer,i),at(inner,i+1),.105,cube)
        }
      }
      for(let y=-16;y<=10;y+=4){
        box(steel,s*8.4,y,z,1,.54,.38)
        for(const k of [-1,1])for(const t of [-1,1]){
          beam(edge,[s*8.4+k*.34,y+t*.16,z-.22],[s*8.4+k*.34,y+t*.16,z+.22],.062)
        }
      }
      if(z<48){
        for(const y of [-9,10,15])box(steel,s*(y===15?5:8),y,z+4,.28,.32,8)
        beam(steel,[s*8,10,z],[s*5,15,z+8],.14)
      }
    }
  }
  // Curved inner ribs link the straight lattice frames. Keep a clear middle
  // bay around the crown and enough headroom over the upper walkways.
  for(let z=-24;z<=32;z+=8){
    if(!z)continue
    const span=24
    const node=(i,r)=>[r*Math.cos(i*Math.PI/span),7.6+r*Math.sin(i*Math.PI/span),z]
    for(let i=0;i<span;i++){
      for(const r of [7.42,8.07]){
        beam(steel,node(i,r),node(i+1,r),.205,cube)
        for(const k of [-.13,.13]){
          const v=node(i,r),w=node(i+1,r)
          v[2]+=k;w[2]+=k
          beam(edge,v,w,.038)
        }
      }
      beam(steel,node(i,7.42),node(i+1,8.07),.092,cube)
      beam(steel,node(i,8.07),node(i+1,7.42),.092,cube)
      if(i%3===0){
        const [x,y]=node(i,7.74)
        beam(edge,[x,y,z-.2],[x,y,z+.2],.11)
      }
    }
    if(z< -8||z>16)for(const side of [-1,1]){
      beam(steel,[side*7.42,7.6,z],[side*8,5.5,z],.23,cube)
      for(const depth of [-.24,.24]){
        for(let y=-1;y<10;y+=.38){
          beam(edge,[side*8,y,z+depth*.42],[side*8,y,z+depth*.7],.042)
        }
      }
    }
  }
  // Keep the gallery under the deck; both side runs now continue into rooms.
  for(const s of [-1,1]){
    for(let z=-32;z<=32;z+=8){
      for(let k=0;k<3;k++){
        const cable=new T.QuadraticBezierCurve3(V(s*1.5,-.4,z),V(s*1.5,-5-k,z+4),V(s*1.5,-.4,z+8))
        scene.add(new T.Mesh(new T.TubeGeometry(cable,16,.065,6,false),black))
      }
    }
  }
  for(let z=-48;z<48;z+=4){
    for(const s of [-1,1]){
      for(const x of [4,12]){
        beam(steel,[s*x,-18,z],[s*x,-10,z],.19,cube)
        beam(steel,[s*x,-16,z],[s*x,-10,z+4],.13,cube)
        beam(steel,[s*x,-10,z],[s*x,-16,z+4],.13,cube)
        beam(steel,[s*x,-10,z],[s*x,-10,z+4],.23,cube)
      }
      beam(steel,[s*4,-10,z],[s*12,-10,z],.25,cube)
    }
    for(const s of [-1,1]){
      beam(steel,[s*8,10,z],[s*4.9,15,z+4],.13,cube)
      beam(steel,[s*4.9,15,z],[0,17,z+4],.145,cube)
      beam(steel,[s*4.9,15,z],[s*8,10,z+4],.14,cube)
      beam(steel,[s*8.5,-15,z],[s*8.5,-10,z+4],.23,cube)
      beam(steel,[s*8.5,-10,z],[s*8.5,-15,z+4],.23,cube)
      beam(steel,[s*8,-10,z],[s*8,-10,z+4],.22,cube)
    }
  }
  for(const s of [-1,1]){
    for(const z of [-24,-16,-8,8,16,24]){
      for(const y of [-12,-5,12]){
        beam(steel,[s*8,y,z],[s*8,y+3,z+8],.17,cube)
        beam(steel,[s*8,y+3,z],[s*8,y,z+8],.17,cube)
      }
    }
    if(s===1)for(let j=0;j<14;j++){
      const a=j*Math.PI/7,x=3.55*Math.sin(a),z=3.55*Math.cos(a)
      beam(steel,[x,-18,z],[x,-.35,z],.19)
      for(const y of [-4,-10,-16])box(bulb,x,y,z,.42,.18,.42)
    }
    for(const t of [-1,1]){
      const x=s*4.75,z=t*4.75
      box(steel,x,1.12,z,1.72,2.25,1.72)
      for(const y of [.12,2.2])box(edge,x,y,z,1.85,.18,1.85)
      for(let i=0;i<12;i++)box(black,x,.65+i*.09,z+t*.87,1.16,.054,.08)
      for(const u of [-.48,0,.48]){
        beam(black,[x+u,2.24,z],[x+u,3,z],.103)
        for(let i=0;i<5;i++)beam(edge,[x+u,2.36+i*.12,z],[x+u,2.42+i*.12,z],.154)
      }
      // Porcelain dials and service conduits facing the central path.
      for(const k of [-1,1]){
        const u=x+k*.37
        beam(gold,[u,1.78,z-t*.86],[u,1.78,z-t*.921],.175)
        beam(bulb,[u,1.78,z-t*.922],[u,1.78,z-t*.929],.141)
        beam(black,[u,1.72,z-t*.938],[u+k*.065,1.865,z-t*.938],.014)
        beam(edge,[x-s*.84,.16,z+k*.42],[x-s*.84,1.96,z+k*.42],.067)
        for(const y of [.4,1.2,1.88])beam(gold,[x-s*.84,y,z+k*.42],[x-s*.84,y+.07,z+k*.42],.093)
      }
      for(let j=0;j<10;j++)box(black,x,.46+j*.092,z-t*.876,1.29,.038,.067)
      lamp(x,2.2,z+t*.62)
    }
  }
  box(black,0,18,0,50,.4,120)
  box(black,0,-19,0,60,.4,120)

  function lamp(x,y,z){
    beam(black,[x,y,z],[x,y+.16,z],.115)
    beam(bulb,[x,y+.16,z],[x,y+.37,z],.082)
    place(dome,bulb,V(x,y+.36,z),V(.083,.079,.083))
    beam(steel,[x,y+.433,z],[x,y+.456,z],.043)
    for(const a of [-1,1])for(const b of [-1,1])beam(black,[x+a*.067,y+.15,z+b*.067],[x+a*.067,y+.39,z+b*.067],.009)
    for(const h of [.22,.34])beam(black,[x,y+h,z],[x,y+h+.013,z],.097)
    glow(x,y+.29,z,0xff861b,2.08)
  }
  function bridge(x,y,z,length,across=false){
    const pos=(u,v,w)=>across?[x+w,y+v,z+u]:[x+u,y+v,z+w]
    const slab=(m,u,v,w,a,b,c)=>box(m,...pos(u,v,w),across?c:a,b,across?a:c)
    const end=length/2
    slab(black,0,-.13,0,3.2,.15,length)
    for(let w=-end;w<end;w+=2){
      slab(edge,0,-.018,w,3,.04,.075)
      for(const u of [-1.42,1.42]){
        slab(gold,u,.012,w,.046,.024,2)
        for(const k of [-.25,.25])slab(edge,u+k*.14,.018,w,.05,.04,.05)
      }
    }
    for(let i=-15;i<=15;i++)slab(i%5?steel:edge,i*.1,-.036,0,.031,.07,length)
    for(let w=-end;w<end;w+=.15)slab(steel,0,-.036,w,3,.07,.035)
    for(const s of [-1,1]){
      slab(edge,s*1.54,-.16,0,.21,.36,length)
      for(const h of [.55,1.05])beam(gold,pos(s*1.5,h,-end),pos(s*1.5,h,end),.044)
      for(let w=-end;w<=end;w+=2){
        beam(gold,pos(s*1.5,0,w),pos(s*1.5,1.09,w),.054)
        for(const h of [.55,1.05])beam(gold,pos(s*1.5,h,w-.086),pos(s*1.5,h,w+.086),.068)
        slab(black,s*1.5,.12,w,.16,.24,.16)
        if((w+end)%4===0)lamp(...pos(s*1.525,1.07,w))
        if(w<end)beam(steel,pos(s*1.5,-.32,w),pos(s*1.5,-1,w+2),.085)
      }
      slab(steel,s*1.5,-1,0,.15,.14,length)
    }
  }
  for(const s of [-1,1]){
    if(s<0)beam(gold,[-6,.55,-1.5],[-6,.55,1.5],.05)
    if(s<0)beam(gold,[-6,1.05,-1.5],[-6,1.05,1.5],.05)
    box(black,s*18,-10,0,.7,18,115)
    for(let k=-48;k<=48;k+=4){
      beam(steel,[s*16,-18,k],[s*16,-1,k],.33,cube)
      beam(steel,[s*16,-14,k],[s*16,-2,k+4],.23,cube)
      for(const h of [-13,-5])beam(steel,[s*16,h,k],[s*16,h,k+4],.25,cube)
    }
    if(s>0)bridge(s*10,6,0,60)
    bridge(s*10,-9,0,72)
    bridge(0,-10.3,20*s,32)
    for(const t of [-1,1]){
      const z=t*12
      light(s*4,-6,z,0x4d87de,155,17)
      for(let k=0;k<4;k++){
        const cable=new T.QuadraticBezierCurve3(V(s*5,-.3,t*5),V(s*(7+k*.4),-9-k,t*4),V(s*10,-.4,t*1.4))
        scene.add(new T.Mesh(new T.TubeGeometry(cable,20,.082,6,false),black))
      }
    }
    for(const t of [-1,1]){
      box(black,s*1.02,1.28,t*2.83,.48,2.55,.22)
      for(let j=0;j<9;j++)box(edge,s*1.02,.6+j*.16,t*2.97,.42,.052,.09)
      box(black,0,1.1,t*2.86,1.52,2.22,.16)
      box(steel,0,1.05,t*2.96,1.29,2.09,.08)
      for(const u of [-1,1])box(edge,u*.65,1.1,t*3.01,.054,2.17,.065)
      box(bulb,0,2.36,t*2.91,.57,.087,.18)
      glow(0,2.36,t*3,0xff7022,1.8)
    }
    for(const t of [-1,1]){
      for(const h of [.55,1.05]){
        beam(gold,[s*1.5,h,t*6],[s*6,h,t*6],.05)
        beam(gold,[s*6,h,t*1.5],[s*6,h,t*6],.05)
      }
      for(const [x,z] of [[6,6],[6,3.7],[3.7,6]]){
        beam(gold,[x*s,0,z*t],[x*s,1.1,z*t],.065)
        lamp(x*s,1.1,z*t)
      }
      light(4*s,2,5*t,0xff8931,17,8)
      light(8*s,9,8*t,0x8fabff,85,18)
    }
    for(const z of (s>0?[10,18,26]:[10]))light(1.12*(z%16===10?1:-1),1.32,s*z,0xffa542,12,7)
  }
  // Continuous upper envelope. Its arched skin stops above the waist
  // windows so the same horizon is visible down both galleries.
  const skin=metal(0x293952,.18)
  const lining=new T.CylinderGeometry(9,9,58,40,1,true,-Math.PI/2,Math.PI)
  lining.rotateX(Math.PI/2)
  lining.rotateZ(Math.PI)
  skin.side=T.DoubleSide
  const canopy=new T.Mesh(lining,skin)
  canopy.position.set(0,8.8,4)
  scene.add(canopy)
  // Frame the two inboard bulkheads along the keel.
  for(const [x,height] of [[-6,8.4],[6.25,4.5]]){
    for(let z=-6;z<=18;z+=3){
      if(x>0&&!z)continue
      box(edge,x,height/2,z,.16,height,.17)
      for(let y=.4;y<height;y+=.65)box(gold,x-Math.sign(x)*.09,y,z,.04,.05,.05)
      if(z%6===0){
        box(black,x-Math.sign(x)*.15,2.85,z,.28,.88,.32)
        box(bulb,x-Math.sign(x)*.31,2.85,z,.06,.64,.16)
        glow(x-Math.sign(x)*.42,2.85,z,0xffb956,.94)
      }
    }
    for(const h of [3.55,3.68,height-.18])box(edge,x,h,6,.16,.08,25.8)
  }
  // Leave the rails open at every T-junction. Brass lines follow the
  // cross galleries straight across the keel, from shutter to shutter.
  bridge(0,0,-7.25,2.5)
  bridge(0,0,13.25,14.5)
  bridge(0,0,27.75,8.5)
  box(steel,6.27,-.1,0,.56,.2,3)
  for(const z of [-10,22]){
    const inward=z<0?1:-1
    box(steel,-1,-.13,z,27,.24,3)
    for(let x=-14;x<=12;x++){
      box(edge,x,-.005,z,.036,.025,3)
      for(const s of [-1,1])box(gold,x,.009,z+s*.91,1,.018,.045)
    }
    for(const x of [-13,11]){
      const length=x<0?1.5:.5
      box(steel,x,-.11,z+inward*(1.5+length/2),3,.21,length)
      const end=x<0?-14.5:12.5
      for(const h of [.53,1.05])beam(gold,[end,h,z-1.5],[end,h,z+1.5],.048)
      light(x,2.95,z,0xffbc72,14,6)
    }
    for(const s of [-1,1]){
      const y=z+s*1.5
      for(const [a,b] of [[-14.5,-11.5],[-11.5,-1.5],[1.5,9.5],[9.5,12.5]]){
        if(s===inward&&(a===-14.5||b===12.5))continue
        for(const h of [.53,1.05])beam(gold,[a,h,y],[b,h,y],.048)
        for(const x of [a,(a+b)/2,b])beam(edge,[x,0,y],[x,1.12,y],.076)
      }
      for(const x of [-6,6]){
        lamp(x,1.06,y)
        beam(edge,[x,0,y],[x,1.1,y],.06)
      }
    }
    // Curved pressure frames and overhead lamps span the promenade.
    for(const x of [-10,-6,-2,2,6,9]){
      for(const s of [-1,1]){
        beam(steel,[x,0,z+s*1.53],[x,2.75,z+s*1.53],.12,cube)
        beam(steel,[x,2.75,z+s*1.53],[x,3.6,z+s*.7],.12,cube)
      }
      box(edge,x,3.6,z,.14,.15,1.5)
      box(bulb,x,3.49,z,.09,.06,.98)
    }
    box(black,-1,3.8,z,27,.14,3.2)
  }
  box(steel,0,-.12,-11.75,3,.22,.5)
  for(let i=-6;i<6;i++)for(let j=-6;j<6;j++)box(steel,i+.5,-.16,j+.5,.98,.32,.98)
  beam(black,[0,-20,0],[0,-.2,0],3.5)
  for(let y=-18;y<0;y+=2)beam(edge,[0,y,0],[0,y+.19,0],3.8)
  for(const {geo,mat,list} of batches.values()){
    const mesh=new T.InstancedMesh(geo,mat,list.length)
    list.forEach((m,i)=>mesh.setMatrixAt(i,m))
    scene.add(mesh)
  }
  const coil=(await new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'coil.glb')).scene
  coil.traverse(o=>{
    if(!o.isMesh)return
    if(o.material.name==='Resonance')o.material.emissive.setRGB(.65,.16,2.4)
    else {
      o.material.color.setHex(o.material.name==='Bronze'?0x81533b:0x222238)
      finish(o.material)
    }
  })
  scene.add(coil)
  for(const s of [-1,1]){
    glow(s*2.25,10.46,0,0x723bfb,5)
    for(const t of [-1,1])glow(s*1.49,10.62,t*1.93,0x774aff,3.6)
  }
  const violet=light(0,11.6,0,0xa655ff,800,24)
  for(const s of [-1,1]){
    light(0,6,s*2.1,0x962eff,25,9)
    glow(0,10.4,s*2,0x973fff,10)
  }
  // Warm pools along the outer gantry and a violet reflection under the core.
  for(const s of [-1,1]){
    light(9.88*s,7.65,14,0xff992e,11,6)
    for(let i=0;i<5;i++){
      const y=4.5+i*1.05
      glow(0,y,s*1.2,0x8047ff,2.1)
    }
  }
  const dust=[]
  for(let i=0;i<3600;i++){
    dust.push(15*Math.sin(i*121.5),8+12*Math.cos(i*9.61),42*Math.sin(i*55.67))
  }
  const motes=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(dust,3)),new T.PointsMaterial({color:0xb1cdec,size:.026,transparent:true,opacity:.4,depthWrite:false}))
  scene.add(motes)
  // Forks share one dynamic line buffer. The broad bend persists across
  // frames, while small-scale discharges flutter independently.
  const forks=new T.BufferGeometry()
  const twigs=new T.BufferAttribute(new Float32Array(9*3*7*6),3)
  forks.setAttribute('position',twigs)
  const discharge=new T.LineSegments(forks,new T.LineBasicMaterial({color:0xba81ff,transparent:true,opacity:.68,blending:T.AdditiveBlending,depthWrite:false}))
  discharge.frustumCulled=false
  scene.add(discharge)
  const arcs=Array.from({length:9},(_,i)=>{
    const line=new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:28},()=>V())),new T.LineBasicMaterial({color:0xe5beff}))
    line.frustumCulled=false
    scene.add(line)
    return line.geometry.attributes.position
  })
  let last=-1
  return time=>{
    motes.position.y=Math.sin(time*.34)*.38
    const frame=Math.floor(time*11)
    if(frame===last)return
    last=frame
    violet.intensity=410+100*Math.sin(time*12)
    arcs.forEach((attr,i)=>{
      const a=i*2.4+Math.floor(frame/7)*.21
      const random=(n)=>T.MathUtils.euclideanModulo(Math.sin(n*74.71+frame*9.87+i*5.43)*9342.19,1)-.5
      for(let j=0;j<28;j++){
        const f=j/27,r=2+f*(i%2?5:3),noise=k=>random(j*13+k)*.28+Math.cos(f*14+i+k)*.15
        attr.setXYZ(j,r*Math.cos(a)+noise(4),10.4+Math.sin(f*3)*1.6+f*(i%3-1)*5+noise(8),r*Math.sin(a)+noise(2))
      }
      for(let b=0;b<3;b++){
        const p=V().fromBufferAttribute(attr,6+b*7)
        for(let k=0;k<7;k++){
          const vertex=((i*3+b)*7+k)*2
          twigs.setXYZ(vertex,p.x,p.y,p.z)
          p.x+=.14*Math.cos(a+.83)+random(k+b*91)*.17
          p.z+=.14*Math.sin(a+.83)+random(k+b*91+1)*.17
          p.y+=(b===1?.11:-.11)+random(k+b*91+2)*.21
          twigs.setXYZ(vertex+1,p.x,p.y,p.z)
        }
      }
      attr.needsUpdate=true
    })
    twigs.needsUpdate=true
  }
}
