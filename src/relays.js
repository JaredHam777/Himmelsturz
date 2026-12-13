import * as T from 'three'

const panels=new Map()
export function setRelay(side,powered){
  panels.get(side)?.(powered)
}

function enamel(side){
  const sheet=document.createElement('canvas')
  sheet.width=512
  sheet.height=768
  const ctx=sheet.getContext('2d')
  ctx.fillStyle='#203536'
  ctx.fillRect(0,0,512,768)
  ctx.strokeStyle=ctx.fillStyle='#e1c48c'
  ctx.lineWidth=4
  ctx.strokeRect(14,14,484,740)
  ctx.textAlign='center'
  function label(text,y,px){
    ctx.font='bold '+px+'px Georgia'
    ctx.fillText(text,256,y)
  }
  label(side<0?'PORT':'STARBOARD',92,58)
  label(side<0?'02   /   ENGINE ROOM':'07   /   LOUNGE',137,26)
  ctx.fillRect(42,162,428,3)
  ctx.fillStyle='#dfd4b1'
  ctx.beginPath()
  ctx.arc(256,300,112,0,Math.PI*2)
  ctx.fill()
  ctx.fillStyle='#291f16'
  for(let i=-10;i<=10;i++){
    ctx.save()
    ctx.translate(256,322)
    ctx.rotate(i*.116)
    ctx.fillRect(-2,-114,4,i%5===0?22:10)
    ctx.restore()
  }
  label('V',368,40)
  ctx.fillStyle='#e1c48c'
  label('E I N',483,26)
  label('A U S',719,26)
  for(let i=0;i<22000;i++){
    ctx.fillStyle=i%2?'#00000035':'#caa97832'
    ctx.fillRect((i*367.17)%512,(Math.sin(i*19)+1)*384,2,2)
  }
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return new T.MeshBasicMaterial({map})
}

export function installRelays(scene,{box,beam,light,glow,steel,edge,black,gold}){
  for(const side of [-1,1]){
    const x=side*10.39
    const group=new T.Group()
    group.name=side<0?'Port relay':'Starboard relay'
    group.position.set(x,1.52,0)
    group.rotation.y=-side*Math.PI/2
    scene.add(group)
    function part(parent,geo,mat,u,v,w){
      const o=new T.Mesh(geo,mat)
      parent.add(o)
      o.position.set(u,v,w)
      return o
    }
    box(black,x+side*.09,1.52,0,.24,1.53,1.09)
    box(gold,x-side*.048,1.52,0,.04,1.414,.95)
    for(const t of [-1,1]){
      beam(edge,[x,0,t*.57],[x,2.38,t*.57],.048)
      for(const y of [.93,2.12])beam(gold,[x,y,t*.57],[x,y,t*.45],.073)
    }
    for(let j=0;j<3;j++)beam(black,[x,0,(j-1)*.17],[x,.84,(j-1)*.17],.052)
    part(group,new T.PlaneGeometry(.92,1.38),enamel(side),0,0,.071)
    const live=new T.MeshBasicMaterial()
    const lens=part(group,new T.SphereGeometry(.115,16,10),live,0,.792,0)
    lens.scale.y=1.18
    const pool=light(side*9.6,2.46,0,0xff7e29,4,4)
    const halo=glow(side*10.2,2.32,0,0xff8127,2.5)
    part(group,new T.TorusGeometry(.204,.013,8,48),gold,0,.151,.087)
    const needle=part(group,new T.BoxGeometry(.009,.18,.006).translate(0,.09,0),black,0,.111,.09)
    const lever=new T.Group()
    group.add(lever)
    lever.position.set(0,-.355,.093)
    for(const t of [-1,1]){
      part(lever,new T.BoxGeometry(.029,.037,.19),gold,t*.146,0,.095)
      part(group,new T.BoxGeometry(.058,.32,.035),black,t*.146,-.355,.09)
      part(group,new T.SphereGeometry(.033,10,8),live,t*.326,-.355,.082)
    }
    part(lever,new T.CylinderGeometry(.044,.044,.4,16),black,0,0,.19).rotation.z=Math.PI/2
    panels.set(side,on=>{
      const color=on?0x46ffd2:0xff7125
      live.color.setHex(color)
      halo.material.color.setHex(color)
      pool.color.setHex(color)
      lever.rotation.x=on?-.88:.88
      needle.rotation.z=on?-.87:.96
    })
    setRelay(side,false)
  }
}
