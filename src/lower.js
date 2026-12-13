import * as T from 'three'
import {foundryFinish} from './finish.js'
import {buildEngine} from './engine.js'

export function buildLower(root){
  const finish=foundryFinish()
  const metal=(color,metalness=.4,roughness=.48)=>finish(new T.MeshStandardMaterial({color,metalness,roughness}))
  const hull=metal(0x303d41),frame=metal(0x4e5b5b),iron=metal(0x242b2b)
  const deckA=metal(0x4a5050),deckB=metal(0x414a4b),tank=metal(0x385c55)
  const brass=metal(0xb68040,.5),copper=metal(0x8b4b34,.42)
  const white=new T.MeshBasicMaterial({color:0xffdfad,toneMapped:false})
  const boxGeo=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,24)
  const dome=new T.SphereGeometry(1,24,9),rivet=new T.SphereGeometry(1,6,4)
  const batches=new Map(),transform=new T.Object3D()
  const alongZ=new T.Euler(Math.PI/2,0,0)
  function put(m,x,y,z,w,h,d,g=boxGeo,angle=null){
    transform.position.set(x,y,z)
    transform.scale.set(w,h,d)
    if(angle)transform.rotation.copy(angle)
    else transform.rotation.set(0,0,0)
    transform.updateMatrix()
    const key=m.id+'/'+g.id
    if(!batches.has(key))batches.set(key,{m,g,matrices:[]})
    batches.get(key).matrices.push(transform.matrix.clone())
  }
  function lamp(x,z){
    put(brass,x,3.62,z,.64,.19,1.06)
    put(white,x,3.506,z,.44,.075,.84)
    for(const dz of [-.41,0,.41])put(iron,x,3.46,z+dz,.54,.06,.054)
    const light=new T.PointLight(0xffbe78,48,10)
    light.position.set(x,3.27,z)
    root.add(light)
  }
  function sign(text,x,z,rotation,y=2.75){
    const canvas=document.createElement('canvas')
    canvas.width=512
    canvas.height=96
    const c=canvas.getContext('2d')
    c.fillStyle='#1d292a'
    c.fillRect(0,0,512,96)
    c.strokeStyle='#ab7b43'
    c.lineWidth=4
    c.strokeRect(5,5,502,86)
    c.font='bold 42px monospace'
    c.textAlign='center'
    c.textBaseline='middle'
    c.fillStyle='#ffe6b6'
    c.fillText(text,256,50,458)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    const plate=new T.Mesh(new T.PlaneGeometry(2.45,.46),new T.MeshBasicMaterial({map}))
    plate.position.set(x,y,z)
    plate.rotation.y=rotation
    root.add(plate)
  }

  root.add(new T.HemisphereLight(0xd4e4e7,0x80614a,.85))
  put(iron,0,-.16,6,16.6,.29,36.6)
  put(hull,0,4.11,6,16.6,.22,36.6)
  for(const side of [-1,1]){
    put(hull,side*8.13,2,6,.26,4.1,36)
    const end=6+side*18
    put(hull,-1.43,2,end+side*.13,13.66,4.1,.26)
    put(hull,8.03,2,end+side*.13,.46,4.1,.26)
    put(hull,6.6,3.625,end+side*.13,2.4,.85,.26)
    put(frame,6.6,3.29,end+side*.028,2.64,.18,.16)
    for(const x of [5.31,7.89])put(frame,x,1.6,end+side*.028,.18,3.2,.16)
    for(const y of [.26,1.21,3.02]){
      put(frame,side*8.025,y,6,.07,.09,36)
      put(frame,-1.3,y,end+side*.025,13.4,.09,.07)
    }
    for(let z=-11;z<24;z+=2){
      put(iron,side*8.008,2,z,.055,3.98,.049)
      for(const y of [.23,1.18,2.99,3.61])put(brass,side*7.979,y,z,.033,.033,.033,rivet)
    }
    for(let x=-7;x<=5;x+=2)put(iron,x,2,end+side*.008,.049,3.98,.055)
    put(copper,side*7.71,3.65,6,.087,35.8,.087,cylinder,alongZ)
    put(brass,side*7.52,3.72,6,.055,35.8,.055,cylinder,alongZ)
  }
  for(let z=-11;z<=23;z+=2){
    put(frame,0,3.89,z,16,.24,.29)
    put(iron,0,3.745,z,16,.06,.42)
  }

  // Open bulkhead frames connect each machinery room to all four walkways.
  for(const center of [-2,14]){
    for(const side of [-1,1]){
      put(frame,side*3.95,3.44,center,.15,.42,8)
      put(frame,0,3.44,center+side*3.95,8,.42,.15)
      for(const wing of [-1,1]){
        put(hull,side*3.97,1.6,center+wing*3.73,.11,3.24,4.46)
        put(hull,wing*2.75,1.6,center+side*3.95,2.5,3.24,.11)
        put(frame,side*3.95,1.64,center+wing*1.56,.22,3.29,.12)
        put(frame,wing*1.56,1.64,center+side*3.95,.12,3.29,.22)
        put(brass,side*3.86,1.03,center+wing*3.73,.09,.064,4.3)
        put(brass,wing*2.75,1.03,center+side*3.86,2.35,.064,.09)
      }
    }
    for(const x of center>0?[-2.71,2.71]:[]){
      for(const side of [-1,1]){
        const z=center+side*2.72
        put(iron,x,.14,z,1.79,.28,1.79)
        put(tank,x,1.36,z,.91,2,.91,cylinder)
        put(tank,x,2.33,z,.91,.49,.91,dome)
        for(const h of [.56,1.97])put(brass,x,h,z,.933,.13,.933,cylinder)
        put(copper,x,3.04,z,.14,.55,.14,cylinder)
        put(iron,x,2.81,z,.28,.15,.28,cylinder)
        put(brass,x,1.43,z-side*.89,.2,.2,.05,dome)
      }
      put(copper,x,3.28,center,.12,7.48,.12,cylinder,alongZ)
    }
    const label=center<0?'ENGINE ROOM':'BALLAST CONTROL'
    sign(label,0,center-4.031,Math.PI,3.43)
    sign(label,0,center+4.031,0,3.43)
    for(const side of [-1,1])sign(label,side*4.031,center,side*Math.PI/2,3.43)
    lamp(0,center)
  }

  for(let z=-12;z<24;z+=2){
    for(let x=-8;x<8;x+=2){
      put((x+z)%4===0?deckA:deckB,x+1,-.049,z+1,1.977,.098,1.977)
      for(const dz of [.09,1.91])put(iron,x+.09,.006,z+dz,.024,.012,.024,rivet)
    }
  }
  for(const x of [-6,6]){
    for(const z of [-6,6,18])lamp(x,z)
    for(const center of [-2,14]){
      put(brass,x-Math.sign(x)*1.69,.005,center,.047,.009,12)
      put(frame,x+Math.sign(x)*1.72,.004,center,.061,.007,12)
    }
  }
  for(const z of [-10,6,22]){
    lamp(0,z)
    for(const side of [-1,1])put(brass,0,.005,z+side*1.72,7.89,.009,.053)
  }
  sign('ENGINE GALLERY',0,-11.94,0)
  sign('BALLAST GALLERY',0,23.94,Math.PI)
  sign('CROSS LINK',-7.94,6,Math.PI/2)
  sign('CROSS LINK',7.94,6,-Math.PI/2)

  for(const {m,g,matrices} of batches.values()){
    const mesh=new T.InstancedMesh(g,m,matrices.length)
    for(const [index,matrix] of matrices.entries())mesh.setMatrixAt(index,matrix)
    root.add(mesh)
  }
  return buildEngine(root,finish)
}
