import * as T from 'three'
import {stairGrate} from './stairGrate.js'

export function buildLifts(root,{steel,edge,gold,black,bulb}){
  const bottom=6.2, top=31, head=top+3.05
  const cube=new T.BoxGeometry()
  const directions=[-1,1]

  function group(parent,x=0,y=0,z=0){
    const mesh=new T.Group()
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  function boxes(parent,paint){
    const batches=new Map(), transform=new T.Object3D()
    function add(material,x,y,z,w,h,d,rotation){
      transform.position.set(x,y,z)
      transform.scale.set(w,h,d)
      transform.quaternion.copy(rotation??identity)
      transform.updateMatrix()
      if(!batches.has(material))batches.set(material,[])
      batches.get(material).push(transform.matrix.clone())
    }
    function beam(material,a,b,w,d=w){
      const start=new T.Vector3(...a), delta=new T.Vector3(...b).sub(start)
      const length=delta.length(), center=start.addScaledVector(delta,.5)
      add(material,center.x,center.y,center.z,w,length,d,
        new T.Quaternion().setFromUnitVectors(up,delta.normalize()))
    }
    paint(add,beam)
    for(const [material,matrices] of batches){
      const mesh=new T.InstancedMesh(cube,material,matrices.length)
      matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
      mesh.receiveShadow=true
      parent.add(mesh)
    }
  }
  const up=new T.Vector3(0,1,0), identity=new T.Quaternion()

  function sign(parent,title,y,z){
    const canvas=document.createElement('canvas')
    canvas.width=384;canvas.height=96
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#18202a';ctx.fillRect(0,0,384,96)
    ctx.strokeStyle='#b58032';ctx.lineWidth=5;ctx.strokeRect(7,7,370,82)
    ctx.font='bold 33px Georgia';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillStyle='#ffe3a6';ctx.fillText(title,192,50)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    const plate=new T.Mesh(new T.PlaneGeometry(1.82,.455),new T.MeshBasicMaterial({map}))
    plate.rotation.y=Math.PI
    plate.position.set(0,y,z)
    parent.add(plate)
  }

  // Two concertina panels stack against their jambs as the cage docks.
  function gate(parent,y,z){
    const panels=[-1,1].map(side=>{
      const panel=group(parent,side*1.22,y,z)
      boxes(panel,(box,beam)=>{
        const x=i=>-side*i*1.22/4
        for(let i=0;i<4;i++){
          beam(edge,[x(i),.16,0],[x(i+1),.98,0],.045)
          beam(edge,[x(i),.98,0],[x(i+1),.16,0],.045)
        }
        box(gold,x(4),.59,0,.055,1.04,.062)
      })
      return panel
    })
    return open=>{for(const panel of panels)panel.scale.x=1-.98*open}
  }

  const lifts=directions.map(dir=>{
    const tower=group(root,6,0,dir<0?-13.5:25.5)
    if(dir<0)tower.rotation.y=Math.PI

    boxes(tower,(box,beam)=>{
      for(const x of [-1.56,1.56]){
        for(const z of [-1.23,1.34]){
          box(steel,x,(bottom+head)/2,z,.17,head-bottom,.18)
          box(edge,x,(bottom+head)/2,z,.23,head-bottom,.06)
          for(const y of [bottom,top,head])box(gold,x,y,z,.27,.18,.26)
        }
        for(const y of [bottom,top]){
          box(edge,x,y-.24,0,.24,.25,2.95)
          beam(steel,[x,y-.26,1.32],[x,y-1.55,-1.7],.19)
          beam(edge,[x,y-1.55,-1.7],[x,y-.28,-1.7],.19)
        }
        for(let y=bottom;y+3.1<head;y+=3.1){
          beam(steel,[x,y,-1.23],[x,y+3.1,1.34],.095)
          beam(steel,[x,y,1.34],[x,y+3.1,-1.23],.095)
          box(edge,x,y,.055,.16,.14,2.57)
        }
      }
      box(steel,0,head,-1.23,3.36,.35,.36)
      box(steel,0,head,1.34,3.36,.35,.36)
      box(black,0,head+.2,.52,1.12,.52,1.06)
      box(gold,0,head+.17,.52,1.18,.16,1.14)
      box(edge,0,head,.43,2.48,.22,.62)

      stairGrate(box,{steel,edge,black,gold})(0,bottom,-1.75,2.51,.52)
      for(const y of [bottom,top]){
        const z=y===bottom?-2:-1.5
        box(black,0,y-.06,z,2.5,.12,.13)
        for(let x=-1.14;x<1.19;x+=.21)box(gold,x,y+.006,z,.09,.012,.12)
        for(const x of [-1.26,1.26]){
          box(steel,x,y+1.09,z,.1,2.18,.18)
          box(bulb,x,y+1.92,z-.095,.09,.2,.018)
          box(gold,x,y+.04,z,.15,.08,.2)
        }
        box(black,0,y+2.51,z,1.92,.5,.12)
        box(edge,1.28,y+1.17,z-.11,.16,.28,.12)
        box(bulb,1.28,y+1.22,z-.175,.058,.06,.02)
      }
    })
    for(const y of [bottom,top])sign(tower,'CARGO LIFT',y+2.51,y===bottom?-2.063:-1.563)

    const cage=group(tower,0,bottom)
    boxes(cage,(box,beam)=>{
      stairGrate(box,{steel,edge,black,gold})(0,0,0,2.98,3)
      for(const x of [-1.43,1.43]){
        box(steel,x,-.19,0,.16,.27,2.97)
        box(steel,x,2.48,0,.13,.16,2.97)
        box(bulb,x*.9,2.39,0,.08,.035,.71)
        for(const z of [-1.42,1.42])box(edge,x,1.2,z,.115,2.4,.115)
        for(const y of [.52,.99,1.54])box(gold,x,y,0,.065,.058,2.85)
        beam(steel,[x,.12,1.43],[x,2.38,-1.43],.09)
      }
      for(const z of [-1.43,1.43]){
        box(steel,0,-.19,z,2.97,.27,.14)
        box(steel,0,2.48,z,2.97,.16,.14)
      }
      for(const y of [.52,.99,1.54])box(gold,0,y,1.44,2.85,.058,.065)
      box(black,0,2.55,.43,1.15,.22,.34)
      box(black,-1.33,1.23,-.91,.16,.31,.22)
      box(bulb,-1.245,1.26,-.91,.019,.09,.09)
    })

    const ropes=[-.38,.38].map(x=>{
      const rope=new T.Mesh(cube,black)
      rope.position.set(x,0,.43)
      tower.add(rope)
      return rope
    })
    return {dir,cage,ropes,cageGate:gate(cage,0,-1.42),bottomGate:gate(tower,bottom,-2),topGate:gate(tower,top,-1.5)}
  })

  // Landing doors stay shut unless the platform is seated on that floor.
  function update(states){
    for(const lift of lifts){
      const {y=bottom,open=1}=states.find(state=>state.dir===lift.dir)??{}
      lift.cage.position.y=y
      lift.cageGate(open)
      lift.bottomGate(Math.abs(y-bottom)<.04?open:0)
      lift.topGate(Math.abs(y-top)<.04?open:0)
      for(const rope of lift.ropes){
        const hitch=y+2.66
        rope.position.y=(head+hitch)/2
        rope.scale.set(.042,head-hitch,.042)
      }
    }
  }
  update([])
  return update
}
