import * as T from 'three'
import {stairs,heights} from './world.js'

export function buildStairs(root){
  const metal=color=>new T.MeshStandardMaterial({color,metalness:.4,roughness:.44})
  const tread=metal(0x52636f),edge=metal(0xc7954b),frame=metal(0x263744)
  const lamp=new T.MeshBasicMaterial({color:0xffda89})
  const cube=new T.BoxGeometry(),dummy=new T.Object3D(),batches=new Map()
  function box(m,x,y,z,w,h,d,slope=0){
    dummy.position.set(x,y,z)
    dummy.rotation.x=slope
    dummy.scale.set(w,h,d)
    dummy.updateMatrix()
    if(!batches.has(m))batches.set(m,[])
    batches.get(m).push(dummy.matrix.clone())
  }
  function sign(title,x,y,z,dir,roof){
    const canvas=document.createElement('canvas')
    canvas.width=768;canvas.height=128
    const c=canvas.getContext('2d')
    c.fillStyle='#0b1920';c.fillRect(0,0,768,128)
    c.fillStyle=c.strokeStyle=roof?'#ffbf58':'#79ffdf'
    c.lineWidth=7;c.strokeRect(5,5,758,118)
    c.font='bold 63px Georgia';c.textAlign='center';c.fillText(title,384,86,716)
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
    const plate=new T.Mesh(new T.PlaneGeometry(2.55,.43),new T.MeshBasicMaterial({map,side:T.DoubleSide}))
    plate.position.set(x,y,z);plate.rotation.y=dir<0?0:Math.PI
    root.add(plate)
  }
  for(const {dir,to,outer,inner,end,z} of stairs){
    const high=heights[to],half=high/2,run=end-2,n=to==='roof'?83:17
    const at=u=>z+dir*u
    box(tread,(inner+outer)/2,half-.12,at(end+1.3),5.48,.24,2.6)
    box(frame,(inner+outer)/2,half+1.6,at(end+2.6),5.6,3.4,.12)
    for(const y of [.18,1.1,2.8])box(edge,(inner+outer)/2,half+y,at(end+2.51),5.52,.065,.07)
    sign(to==='roof'?'ROOF   /   HALL':'HALL   /   ENGINE',(inner+outer)/2,half+2,at(end+2.43),dir,to==='roof')
    box(frame,(inner+outer)/2,half+3.29,at(end+1.3),5.6,.14,2.6)
    for(const x of [inner,outer]){
      const base=x===outer?0:high,rise=half-base,angle=-dir*Math.atan2(rise,run)
      const depth=Math.hypot(run,rise)
      box(frame,x,base+rise/2+3.32,at(2+run/2),2.68,.13,depth,angle)
      for(const s of [-1,1]){
        const side=x+s*1.31
        // Shear only the vertical coordinate to keep both wall ends flush with the jambs.
        box(frame,side,base+rise/2+1.59,at(2+run/2),.12,3.56,run)
        batches.get(frame).at(-1).elements[9]=dir*rise
        if(x===outer)box(frame,side,1.65,at(1.72),.14,3.5,.58)
        box(lamp,side-s*.075,base+rise/2+2.39,at(2+run/2),.03,.045,depth,angle)
        for(let j=0;j<run;j+=2){
          box(tread,side-s*.07,base+rise*j/run+1.54,at(2+j),.07,3.45,.11)
        }
      }
      sign(x===inner?'MAIN DECK':to==='roof'?'UP  /  ROOF':'DOWN  /  ENGINE',x,base+2.98,at(1.94),dir,to==='roof')
      if(x===outer)box(frame,x,3.48,at(1.72),2.78,.56,.59)
      if(to==='roof')for(let j=4;j<run;j+=5){
        const light=new T.PointLight(0xffc284,9,5)
        light.position.set(x,base+rise*j/run+2.53,at(2+j))
        root.add(light)
        box(lamp,x,base+rise*j/run+3.2,at(2+j),1.38,.08,.13,angle)
      }
      if(x===outer)box(tread,x,-.105,at(1.75),2.45,.21,.5)
      for(let i=0;i<n;i++){
        const y=base+rise*(i+.5)/n
        box(tread,x,y-.109,at(2+run*(i+.5)/n),2.48,.218,run/n+.003)
        box(edge,x,y+.004,at(2+run*(i+(rise>0?.09:.91))/n),2.44,.01,.045)
      }
      for(const s of [-1,1]){
        const side=x+s*1.22
        for(const h of [.05,.54,1.08])box(h<1?frame:edge,side,base+rise/2+h,at(2+run/2),.09,.085,depth,angle)
        for(let i=0;i<=n;i+=4){
          box(frame,side,base+rise*i/n+.55,at(2+run*i/n),.08,1.1,.08)
          box(lamp,side,base+rise*i/n+1.11,at(2+run*i/n),.09,.054,.09)
        }
        if(Math.abs(side)>10||Math.abs(side)<6){
          box(frame,side,half+1.52,at(end+1.3),.14,3.2,2.6)
          box(edge,side,half+1.08,at(end+1.3),.21,.08,2.6)
        }
      }
      for(const u of [2,end]){
        const y=u===2?base:half
        for(const s of [-1,1])box(frame,x+s*1.25,y+1.58,at(u),.14,3.16,.13)
        box(frame,x,y+3,at(u),2.66,.54,.12)
        box(lamp,x,y+2.71,at(u),1.96,.045,.09)
        const light=new T.PointLight(0xffbf75,11,6)
        light.position.set(x,y+2.5,at(u));root.add(light)
      }
    }
  }
  for(const [material,list] of batches){
    const mesh=new T.InstancedMesh(cube,material,list.length)
    list.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
    root.add(mesh)
  }
}
