import * as T from 'three'

import {heights} from './world.js'

import {envelopeCenter,envelopeRadiusX} from './envelope.js'
export const boomX=-(envelopeCenter+envelopeRadiusX+2)
export const swingStart=5.45

export function buildRappel(scene){
  const root=new T.Group()
  scene.add(root)
  const brass=new T.MeshStandardMaterial({color:0xdf9c45,metalness:.36})
  const black=new T.MeshStandardMaterial({color:0x252734})
  const cord=new T.MeshStandardMaterial({color:0xc68c4a})
  const V=(...p)=>new T.Vector3(...p)
  const up=V(0,1,0)
  function line(a,b,r,m){
    const mesh=new T.Mesh(new T.CylinderGeometry(r,r,1,10),m)
    root.add(mesh)
    const set=end=>{
      const span=end.clone().sub(a)
      mesh.position.copy(a).addScaledVector(span,.5)
      mesh.scale.y=span.length()
      mesh.quaternion.setFromUnitVectors(up,span.normalize())
    }
    set(b)
    return set
  }
  const top=heights.roof+3
  const head=V(boomX,top,7.2)
  for(const z of [6.65,7.75]){
    line(V(-7.9,heights.roof,z),V(-7.9,top,z),.085,black)
    line(V(-7.9,top,z),head,.065,brass)
    line(V(-7.9,heights.roof,z),head,.055,black)
  }
  const loose=V(boomX,2.8,7.2)
  const tether=line(head,loose,.036,cord)
  const drum=new T.Mesh(new T.TorusGeometry(.32,.085,10,28),brass)
  drum.position.set(-7.81,heights.roof+1.41,7.2)
  drum.rotation.y=Math.PI/2
  root.add(drum)
  const glass=new T.MeshPhysicalMaterial({color:0xb6e3fc,roughness:.15,transparent:true,opacity:.28,side:T.DoubleSide,depthWrite:false})
  const pane=new T.Mesh(new T.PlaneGeometry(2.4,2.9),glass)
  pane.rotation.order='YXZ'
  pane.rotation.y=Math.PI/2
  pane.rotation.x=.46
  pane.position.set(-16.28,2.16,7.2)
  scene.add(pane)
  const shard=new T.BufferGeometry()
  shard.setAttribute('position',new T.Float32BufferAttribute([-.04,-.1,0,.12,.03,0,-.09,.13,0],3))
  shard.computeVertexNormals()
  const chips=new T.InstancedMesh(shard,new T.MeshBasicMaterial({color:0xe1f5ff,transparent:true,opacity:.73,side:T.DoubleSide}),72)
  chips.frustumCulled=false
  scene.add(chips)
  const dummy=new T.Object3D()
  let age=Infinity
  return (run,dt,id)=>{
    root.visible=id==='outside'||id==='roof'||run.rappel!==null
    if(run.shattered&&pane.visible)age=0
    pane.visible=!run.shattered
    if(run.active)age+=dt
    chips.visible=run.shattered&&age<1.15
    if(chips.visible)for(let i=0;i<chips.count;i++){
      const a=i*2.4,t=age
      dummy.position.set(-16.32+(1+i%8)*t,2.1+Math.sin(a)*(.93+t*2.9)-5*t*t,7.2+Math.cos(a)*(.86+t*2.35))
      dummy.rotation.set(a+9*t,4*t+i,a+6*t)
      dummy.scale.setScalar((.45+i%5*.24)*Math.min(1,(1.15-t)*4))
      dummy.updateMatrix()
      chips.setMatrixAt(i,dummy.matrix)
    }
    chips.instanceMatrix.needsUpdate=chips.visible
    // Pay the line out vertically after the trolley clears the port cell.
    // Retract it as the player releases into the final swing.
    if(run.rappel===null)tether(loose)
    else{
      const y=run.position.y-.66
      const retract=T.MathUtils.smoothstep(run.rappel,swingStart,swingStart+1.7)
      tether(V(boomX,T.MathUtils.lerp(y,top-.2,retract),7.2))
    }
  }
}
