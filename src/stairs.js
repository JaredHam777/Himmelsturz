import * as T from 'three'
import {stairs,heights} from './world.js'
import {catwalkMaterials} from './finish.js'
import {stairRails} from './stairRails.js'
import {stairGrate} from './stairGrate.js'

export function buildStairs(root,materials=catwalkMaterials()){
  const {steel,edge,black}=materials
  const cube=new T.BoxGeometry(),rod=new T.CylinderGeometry(1,1,1,10)
  const dummy=new T.Object3D(),batches=new Map(),up=new T.Vector3(0,1,0)
  function add(geometry,material){
    const key=geometry.id+'-'+material.id
    if(!batches.has(key))batches.set(key,{geometry,material,list:[]})
    dummy.updateMatrix()
    batches.get(key).list.push(dummy.matrix.clone())
  }
  function box(m,x,y,z,w,h,d){
    dummy.position.set(x,y,z)
    dummy.quaternion.identity()
    dummy.scale.set(w,h,d)
    add(cube,m)
  }
  function beam(m,a,b,r,geometry=rod){
    const delta=new T.Vector3(...b).sub(dummy.position.set(...a))
    dummy.position.addScaledVector(delta,.5)
    dummy.scale.set(r,delta.length(),r)
    dummy.quaternion.setFromUnitVectors(up,delta.normalize())
    add(geometry,m)
  }
  function light(x,y,z){
    const lamp=new T.PointLight(0xffb35d,8,5)
    lamp.position.set(x,y,z)
    root.add(lamp)
  }
  const fittings={...materials,box,beam,light}
  const grate=stairGrate(box,materials)
  function sign(title,x,y,z,dir,roof){
    const canvas=document.createElement('canvas')
    canvas.width=768;canvas.height=128
    const c=canvas.getContext('2d')
    c.fillStyle='#0b1920';c.fillRect(0,0,768,128)
    c.fillStyle=c.strokeStyle=roof?'#ffbf58':'#79ffdf'
    c.lineWidth=7;c.strokeRect(5,5,758,118)
    c.font='bold 63px Georgia';c.textAlign='center';c.fillText(title,384,86,716)
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
    const plate=new T.Mesh(new T.PlaneGeometry(2.55,.43),new T.MeshBasicMaterial({map}))
    plate.position.set(x,y,z);plate.rotation.y=dir<0?0:Math.PI
    root.add(plate)
  }
  for(const {dir,to,outer,inner,end,z} of stairs){
    const high=heights[to],half=high/2,run=end-2,n=Math.ceil(Math.abs(half)/.188)
    const at=u=>z+dir*u
    const center=(inner+outer)/2,back=at(end+2.55)
    grate(center,half,at(end+1.3),5.48,2.6)
    stairRails(fittings,[center-2.72,half,back],[center+2.72,half,back],true)
    for(const s of [-1,1]){
      const x=center+s*2.72
      stairRails(fittings,[x,half,at(end)],[x,half,back],false)
      box(steel,x,half-.18,at(end+1.3),.15,.3,2.6)
      box(edge,center,half-.19,at(end+1.3+s*1.21),5.5,.25,.17)
    }
    // Triangulate the landing back to the lower stringers.
    const low=high>0?outer:inner
    for(const s of [-1,1]){
      const x=low+s*1.22
      beam(steel,[x,half-.18,back],[x,half-.84-Math.abs(half)*2/run,at(end-2)],.15,cube)
    }
    box(black,center,half+.8,back-dir*.08,2.65,.5,.08)
    sign(to==='roof'?'ROOF   /   HALL':'HALL   /   ENGINE',center,half+.8,back-dir*.13,dir,to==='roof')
    for(const x of [inner,outer]){
      const base=x===outer?0:high,rise=half-base
      if(x===outer)grate(x,0,at(1.75),2.48,.5)
      for(let i=0;i<n;i++){
        const t=(i+.5)/n
        grate(x,base+rise*t,at(2+run*t),2.48,run/n-.005)
      }
      for(const s of [-1,1]){
        const side=x+s*1.22
        const point=(t,h)=>[side,base+rise*t+h,at(2+run*t)]
        stairRails(fittings,point(0,0),point(1,0))
        // Open trusses carry the steps between the gallery and the turn.
        beam(edge,point(0,-.15),point(1,-.15),.17,cube)
        beam(steel,point(0,-.84),point(1,-.84),.13,cube)
        const bays=Math.round(run/1.25)
        for(let i=0;i<bays;i++){
          const bottom=point((i+.5)/bays,-.84)
          beam(steel,point(i/bays,-.15),bottom,.058)
          beam(steel,bottom,point((i+1)/bays,-.15),.058)
        }
        box(steel,side,base+1.46,at(2),.14,3,.15)
      }
      light(x,base+2.54,at(1.8))
      box(black,x,base+2.98,at(2),2.62,.52,.15)
      sign(x===inner?'MAIN DECK':to==='roof'?'UP  /  ROOF':'DOWN  /  ENGINE',x,base+2.98,at(1.91),dir,to==='roof')
    }
  }
  for(const {geometry,material,list} of batches.values()){
    const mesh=new T.InstancedMesh(geometry,material,list.length)
    list.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
    root.add(mesh)
  }
}
