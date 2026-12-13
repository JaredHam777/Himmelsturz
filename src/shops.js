import * as T from 'three'
import {guns} from './arsenal.js'

// Interaction positions and physical mounting points share the same coordinates.
export const shops=[
  {deck:'hall',x:-1.62,z:19,gunId:1},
  {deck:'port',x:4.1,z:3.2,gunId:3},
  {deck:'bridge',x:4.35,z:-.76,gunId:5},
  {deck:'lounge',x:4.1,z:3.2,gunId:7},
  {deck:'hall',x:1.83,z:9,gunId:-1},
  {deck:'hall',x:1.62,z:27,gunId:0}
]

// Flat fictional catalogue emblems. Broken triple strokes reproduce chalk dust.
const designs={
  pistol:'M-126 -39 L-99 -39 -97 -53 -79 -53 -73 -42 114 -42 114 -54 124 -54 126 -40 147 -40 147 7 -18 7 -28 47 -64 47 -75 88 -152 88 -129 9 -145 3 -145 -25 Z',
  compact:'M-260 -12 L-185 -14 -151 -45 -132 -46 -126 -62 -111 -62 -105 -48 109 -48 122 -31 209 -31 216 -45 227 -45 227 -29 265 -29 265 -5 206 -4 201 10 81 10 94 78 55 89 38 15 -41 15 -52 61 -98 53 -84 10 -137 10 -248 55 -260 56 Z',
  scatter:'M-329 -15 L-162 -16 -135 -33 -75 -33 -65 -46 -48 -45 -41 -34 288 -34 292 -44 305 -44 309 -34 330 -34 330 -7 191 -7 182 14 52 14 42 4 -65 4 -76 29 -114 29 -126 12 -177 22 -303 76 -329 76 Z',
  carbine:'M-310 -9 L-210 -14 -151 -31 -122 -31 -117 -56 -100 -56 -91 -39 90 -39 100 -24 217 -24 235 -38 249 -38 249 -24 316 -24 316 -3 202 -3 178 12 30 12 53 75 13 90 -15 16 -83 16 -103 72 -150 59 -131 10 -213 10 -302 67 -310 65 Z',
  heavy:'M-305 -12 L-185 -20 -130 -42 -110 -42 -104 -73 18 -73 34 -45 98 -45 116 -26 237 -26 250 -42 264 -42 264 -26 328 -26 328 3 230 3 201 27 71 27 71 88 -47 88 -51 37 -104 37 -140 67 -178 46 -158 20 -202 20 -306 65 Z',
  long:'M-338 -12 L-171 -21 -129 -30 -56 -30 -56 -51 -140 -51 -151 -41 -184 -41 -184 -84 -150 -84 -136 -74 4 -74 44 -88 64 -88 64 -42 44 -42 4 -53 -12 -53 -12 -29 147 -29 160 -18 328 -18 328 -1 160 -1 149 10 4 10 -15 44 -72 44 -79 14 -155 17 -310 69 -338 69 Z'
}

function printPlate(id,prize=false){
  const c=document.createElement('canvas')
  c.width=896;c.height=448
  const pen=c.getContext('2d')
  const accent=prize?'#89faff':'#ffc577'
  let seed=1227
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  const slate=pen.createLinearGradient(0,0,0,448)
  slate.addColorStop(0,'#3b514e')
  slate.addColorStop(.6,'#142322')
  slate.addColorStop(1,'#061313')
  pen.fillStyle=slate;pen.fillRect(0,0,896,448)
  pen.strokeStyle=accent
  for(const [m,w] of [[10,4],[21,1.5]]){
    pen.lineWidth=w;pen.strokeRect(m,m,896-2*m,448-2*m)
  }
  pen.translate(448,224)
  pen.textAlign='center'
  pen.fillStyle=accent
  pen.font='bold 27px Georgia'
  pen.fillText(id<0?'G E H E I M':prize?'A U S W A H L':'B O R D A U S G A B E',0,-146)
  for(const s of [-1,1]){
    for(let i=0;i<3;i++)pen.fillRect(s*195,-168+i*8,s*(176-i*36),3)
    for(const v of [-1,1]){
      pen.beginPath();pen.arc(s*397,v*173,8,0,Math.PI*2);pen.fill()
      pen.fillStyle='#302610';pen.fillRect(s*397-6,v*173-1,12,2);pen.fillStyle=accent
    }
  }
  if(id>=0){
    const item=guns[id]
    pen.save()
    pen.rotate(-.065)
    if(id===7)pen.scale(.86,1.15)
    if(id===5)pen.scale(.82,1.16)
    const icon=new Path2D(designs[item.kind])
    pen.fillStyle='#163537'
    pen.fill(icon)
    pen.strokeStyle='#ebfffa'
    pen.lineJoin='round'
    pen.shadowColor=prize?'#25faff':'#91ede3'
    pen.shadowBlur=22
    pen.lineWidth=5
    pen.stroke(icon)
    pen.shadowBlur=0
    pen.lineWidth=2.5
    pen.globalAlpha=.48
    for(let j=0;j<4;j++){
      pen.save();pen.translate(8*random()-4,8*random()-4);pen.stroke(icon);pen.restore()
    }
    pen.clip(icon)
    pen.globalAlpha=.28
    for(let i=-380;i<430;i+=8){
      pen.beginPath();pen.moveTo(i,100);pen.lineTo(i+194,-100);pen.stroke()
    }
    pen.restore()
    pen.font=id===0?'bold 35px Georgia':'bold 42px Georgia'
    pen.fillStyle='#fff3d6'
    pen.fillText(item.name.toUpperCase()+(prize?'':item.price?'    /    '+item.price+' PTS':'    /    FREE   ·   REFILL 100'),0,168)
  }else{
    pen.font='bold 230px Georgia'
    pen.shadowColor='#4be7ff';pen.shadowBlur=25
    pen.fillStyle='#defeff';pen.fillText('?',0,81)
    for(const s of [-1,1])for(let j=0;j<5;j++)pen.fillRect(s*97,-56+j*25,s*(186-j*31),11)
    pen.shadowBlur=0
    pen.font='bold 39px Georgia';pen.fillText('MYSTERY BOX    /    600 PTS',0,167)
  }
  pen.setTransform(1,0,0,1,0,0)
  for(let j=0;j<8200;j++){
    pen.fillStyle=random()>.52?'#ffffed1e':'#0d080536'
    pen.fillRect(random()*896,random()*448,1+random()*3,random()*3)
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return new T.MeshBasicMaterial({map,toneMapped:false})
}

export function buildShops(rooms){
  const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry()
  const metal=(color,emissive)=>new T.MeshStandardMaterial({color,emissive,metalness:.62,roughness:.35})
  const brass=metal(0xc28940,0x361c08),black=metal(0x282923,0x090808)
  const wood=metal(0x693429,0x200d09)
  const amber=new T.MeshBasicMaterial({color:0xffdf99,toneMapped:false})
  const ice=new T.MeshBasicMaterial({color:0x82fbff,toneMapped:false})
  const cards=[]
  const place=(parent,mat,x,y,z,w,h,d=0)=>{
    const mesh=new T.Mesh(d?cube:plane,mat)
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d||1)
    parent.add(mesh)
    return mesh
  }
  let prize,lid,face
  // Batch repeated mounts, straps and trim, keeping the moving lid separate.
  function batch(parent){
    for(const material of [brass,black,wood,ice,amber]){
      const parts=parent.children.filter(child=>child.geometry===cube&&child.material===material)
      if(parts.length<2)continue
      const mesh=new T.InstancedMesh(cube,material,parts.length)
      parts.forEach((part,i)=>{
        part.updateMatrix()
        mesh.setMatrixAt(i,part.matrix)
        parent.remove(part)
      })
      parent.add(mesh)
    }
  }
  for(const {x,z,deck,gunId} of shops){
    const root=new T.Group()
    root.name=gunId<0?'Lost consignment':'Catalogue • '+guns[gunId].name
    root.position.set(x,0,z)
    root.rotation.y=-Math.sign(x)*Math.PI/2
    // Counter the mirrored port room so the catalogue lettering reads left to right.
    if(deck==='port')root.scale.x=-1
    rooms[deck].add(root)
    if(gunId>=0){
      const h=deck==='bridge'?1.82:1.73
      const mount=deck==='bridge'?1.14:deck==='lounge'||deck==='port'?1.14:.1
      for(const sign of [-1,1]){
        const u=sign*.685
        place(root,black,u,(mount+h)/2,-.045,.062,h-mount,.072)
        place(root,brass,u,mount,-.045,.14,.09,.13)
        place(root,brass,u,h-.48,-.045,.087,.09,.102)
      }
      place(root,black,0,h,0,1.93,1.02,.112)
      place(root,brass,0,h,.057,1.887,.964,.024)
      place(root,printPlate(gunId),0,h,.071,1.84,.92)
      // Hooded porcelain strip with bronze end caps.
      place(root,black,0,h+.54,.065,1.47,.112,.155)
      place(root,amber,0,h+.506,.149,1.28,.053,.022)
      for(const sign of [-1,1])place(root,brass,.693*sign,h+.54,.068,.09,.13,.17)
      batch(root)
      continue
    }
    // Suspended brass luggage trunk just outside the rail, with hinged lid.
    for(const sign of [-1,1]){
      place(root,black,.69*sign,.57,.305,.09,1.14,.09)
      place(root,brass,.69*sign,1.1,0,.135,.09,.84)
    }
    place(root,black,0,1.406,0,1.85,.57,.74)
    for(let i=0;i<4;i++)place(root,wood,0,1.21+.137*i,0,1.862,.13,.754)
    for(const height of [1.151,1.659])place(root,brass,0,height,0,1.91,.068,.795)
    for(const sign of [-1,1]){
      for(const x of [.665,.889]){
        place(root,black,x*sign,1.4,0,.127,.56,.793)
        place(root,brass,x*sign,1.4,0,.091,.56,.804)
        for(const y of [1.24,1.56])place(root,black,x*sign,y,.41,.035,.035,.017)
      }
    }
    place(root,ice,0,1.697,0,1.85,.027,.762)
    place(root,brass,0,1.398,.4,1.126,.563,.048)
    place(root,printPlate(-1),0,1.398,.43,1.08,.54)
    lid=new T.Group()
    lid.position.set(0,1.72,-.38)
    root.add(lid)
    place(lid,wood,0,.086,.38,1.858,.172,.76)
    for(const x of [-.888,-.665,.665,.888])place(lid,brass,x,.092,.38,.1,.197,.785)
    place(lid,brass,0,.079,.769,.187,.154,.049)
    place(lid,ice,0,.082,.798,.096,.059,.018)
    prize=new T.Group()
    root.add(prize)
    prize.position.set(0,2.33,.18)
    prize.visible=false
    place(prize,ice,0,0,0,1.52,.767,.023)
    face=place(prize,black,0,0,.013,1.49,.745)
    face.name='Claim ticket'
    batch(lid)
    batch(root)
  }
  let last=-1
  return (time,offerId=-1)=>{
    const open=!!guns[offerId]
    if(offerId!==last){
      last=offerId
      prize.visible=open
      lid.rotation.x=open?-1.39:0
      if(open){
        cards[offerId]??=printPlate(offerId,true)
        face.material=cards[offerId]
      }
    }
    if(open){
      prize.position.y=2.32+.063*Math.sin(time*2.4)
      prize.rotation.y=.18*Math.sin(time*1.8)
      prize.rotation.z=.025*Math.sin(time*2)
    }
    ice.color.setRGB(.28,.81+.12*Math.sin(time*3),1)
  }
}
