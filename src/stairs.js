import * as T from 'three'
import {stairs} from './world.js'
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
  for(const {dir,to,outer,inner,end,z,index,pairs,start,base,high,steps} of stairs){
    const roof=to==='roof',half=(base+high)/2,run=end-start
    const at=u=>z+dir*u
    const center=(inner+outer)/2,back=at(end+2.55)
    const outside=[center-2.72,center+2.72]
    function railing(x,y,a,b,lit=false){
      stairRails(fittings,[x,y,at(a)],[x,y,at(b)],lit)
    }
    function crossRail(y,u,lit=false){
      stairRails(fittings,[outside[0],y,at(u)],[outside[1],y,at(u)],lit)
    }
    function landing(y,a,b){
      grate(center,y,at((a+b)/2),5.48,b-a)
      for(const x of outside){
        railing(x,y,a,b)
        box(steel,x,y-.18,at((a+b)/2),.15,.3,b-a)
      }
      for(const u of [a+.09,b-.09])box(edge,center,y-.19,at(u),5.5,.25,.17)
    }
    function plaque(title,x,y,u,toward){
      box(black,x,y,at(u),2.65,.5,.08)
      sign(title,x,y,at(u)-toward*.055,toward,roof)
    }

    landing(half,end,end+2.6)
    crossRail(half,end+2.55,true)
    const directions=dir*(inner-outer)>0?'← ROOF     HALL →':'← HALL     ROOF →'
    plaque(roof?directions:'HALL   /   ENGINE',center,half+.8,end+2.43,dir)

    if(roof&&index>0){
      landing(base,2,start)
      crossRail(base,2.05,true)
      plaque(directions,center,base+.8,2.17,-dir)
    }
    for(const [x,y,apron] of [[outer,base,index===0?1.5:start],[inner,high,roof&&index===pairs-1?2:start]]){
      if(apron>=start)continue
      grate(x,y,at((apron+start)/2),2.48,start-apron)
      for(const side of [-1,1])railing(x+side*1.22,y,apron,start)
    }
    if(index===0)plaque(roof?'UP  /  ROOF':'DOWN  /  ENGINE',outer,base+2.98,1.94,dir)
    if(index===pairs-1)plaque('MAIN DECK',inner,high+2.98,1.94,dir)
    for(const x of [inner,outer]){
      const y=x===outer?base:high,rise=half-y
      if(index===0&&x===outer||index===pairs-1&&x===inner){
        for(const side of [-1,1])box(steel,x+side*1.22,y+1.46,at(2),.14,3,.15)
        light(x,y+2.54,at(1.8))
      }
      for(let i=0;i<steps;i++){
        const t=(i+.5)/steps
        grate(x,y+rise*t,at(start+run*t),2.48,run/steps-.005)
      }
      for(const s of [-1,1]){
        const side=x+s*1.22
        const point=(t,h)=>[side,y+rise*t+h,at(start+run*t)]
        stairRails(fittings,point(0,0),point(1,0),s===Math.sign(x-center))
        beam(edge,point(0,-.15),point(1,-.15),.17,cube)
        beam(steel,point(0,-.56),point(1,-.56),.13,cube)
        const bays=Math.round(run/1.25)
        for(let i=0;i<bays;i++){
          const bottom=point((i+.5)/bays,-.56)
          beam(steel,point(i/bays,-.15),bottom,.058)
          beam(steel,bottom,point((i+1)/bays,-.15),.058)
        }
      }
    }

    // Open steel towers carry the successive landings in the gap between cells.
    if(roof){
      for(const x of [center-2.83,center+2.83]){
        // The short inboard column ends beneath the first shared landing.
        if(index===0&&x>center){
          box(steel,x,(high-.3)/2,back,.18,high-.3,.18)
          beam(steel,[x,high-.3,back],[x,half-.18,at(end)],.1,cube)
          continue
        }
        for(const u of [start-.2,end+2.49])box(steel,x,(base+high)/2,at(u),.18,high-base,.18)
        beam(steel,[x,base,at(start-.2)],[x,high,back],.09,cube)
        beam(steel,[x,high,at(start-.2)],[x,base,back],.09,cube)
      }
    }
  }
  for(const {geometry,material,list} of batches.values()){
    const mesh=new T.InstancedMesh(geometry,material,list.length)
    list.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
    root.add(mesh)
  }
}
