import * as T from 'three'

export const layout={
  lower:[0,0,0],roof:[0,0,0],hall:[0,0,0],port:[-11,6,Math.PI],engine:[0,0,0],outside:[0,0,0],stairs:[0,0,0],lounge:[11,6,Math.PI],
  radio:[0,-17,0],lab:[0,37,Math.PI],bridge:[0,-35,0]
}
export const heights={hall:0,roof:31,lower:-6,engine:-6}
// Stacked U-shaped flights share X/Z footprints. Intermediate return
// platforms have their own navigation layer between successive pairs.
export const stairs=[-1,1].flatMap(dir=>['roof','lower'].flatMap(to=>{
  const roof=to==='roof',side=roof?-1:1,pairs=roof?5:1
  return Array.from({length:pairs},(_,index)=>({
    id:to+dir+':'+index,to,dir,index,pairs,z:6+16*dir,steps:16,
    // The lowest pair starts at the gallery. Above the first return,
    // climb on the inboard side of the same lane to clear the gas cell.
    outer:roof&&index>0?-3.6:9.6*side,inner:6.6*side,start:roof?4.6:2,end:roof?9.2:6.6,
    base:heights[to]*index/pairs,high:heights[to]*(index+1)/pairs,
    order:2*index+1
  }))
}))
export const stairLevels=stairs.flatMap(s=>s.index===0?[s]:[
  {...s,id:s.id+'-turn',turn:true,order:s.order-1},s
])
const layers=new Map(stairLevels.map(s=>[s.id,s]))
export const flight=id=>layers.get(id)
function adjacent(s,step){
  const order=s.order+step
  if(order===0)return 'hall'
  if(order===s.pairs*2)return s.to
  return stairLevels.find(l=>l.dir===s.dir&&l.to===s.to&&l.order===order).id
}
export function altitude(level,p){
  const s=flight(level)
  if(!s)return heights[level]??0
  if(s.turn)return s.base
  const u=(p.z-s.z)*s.dir
  const t=T.MathUtils.clamp((u-s.start)/(s.end-s.start),0,1)
  const outer=Math.abs(p.x-s.outer)<Math.abs(p.x-s.inner)
  return s.base+(s.high-s.base)*(outer?t:2-t)/2
}
export function roomAt(level,p){
  if(flight(level))return 'stairs'
  if(level==='lower'&&Math.abs(p.x)<4&&Math.abs(p.z+2)<4)return 'engine'
  return level==='hall'?zone(p.x,p.z):level
}
export function world(id,x,y,z){
  const [u,v,a]=layout[id]
  return new T.Vector3(u+(id==='port'?-x:x)*Math.cos(a)+z*Math.sin(a),y+(heights[id]??0),v+z*Math.cos(a)-x*Math.sin(a))
}
// A room purchase releases every shutter on that compartment.
export const gates=[
  {id:'engine',name:'Engine room',x:4,z:-2,angle:Math.PI/2,cost:300,level:'lower'},
  {id:'lounge',name:'Observation lounge',x:11,z:-8.3,angle:Math.PI,cost:350},
  {id:'lab',name:'Research lab',x:0,z:30,angle:Math.PI,cost:250},
  {id:'radio',name:'Radio room',x:0,z:-12,angle:0,cost:250},
  {id:'bridge',name:'Command bridge',x:0,z:-25,angle:0,cost:400}
]
export const portals=[...gates,
  {...gates[0],x:-4,angle:-Math.PI/2},
  {...gates[0],x:0,z:-6,angle:Math.PI},
  {...gates[0],x:0,z:2,angle:0},
  {...gates[1],z:20.3,angle:0},
  {...gates[1],x:6.5,z:0,angle:-Math.PI/2}
]
export function zone(x,z){
  if(z>=32)return 'lab'
  if(z<=-27)return 'bridge'
  if(z<=-12)return 'radio'
  if(x<=-6.5&&z> -8.3&&z<20.3)return 'port'
  if(x>=6.5&&z> -8.3&&z<20.3)return 'lounge'
  return 'hall'
}
export function navigation(level='hall'){
  const stair=flight(level)
  if(stair){
    const {outer,inner,z,dir,start,end,index,pairs}=stair
    const at=u=>z+dir*u
    if(stair.turn){
      return paths((x,v)=>{
        const u=(v-z)*dir
        return u>2.35&&u<start+.5&&(u<start-.27?Math.abs(x-(outer+inner)/2)<2.38:
          Math.min(Math.abs(x-outer),Math.abs(x-inner))<.88)
      },[outer,inner].map(x=>[x,at(3.3)]))
    }
    const walk=(x,v)=>{
      const u=(v-z)*dir
      if(u>=end+2.2)return false
      if(u>end+.27)return Math.abs(x-(outer+inner)/2)<2.38
      return Math.abs(x-outer)<.88&&u>(index?start-.92:.1)||
        Math.abs(x-inner)<.88&&u>(index+1<pairs?start-.92:.1)
    }
    return paths(walk,[outer,inner].flatMap(x=>[[x,at(start)],[x,at(end+1.2)]]))
  }
  const landing=(x,z)=>stairs.some(s=>s.index===0&&(level==='hall'||level===s.to)&&
    Math.abs(x-(level==='hall'?s.outer:s.inner))<.88&&Math.abs(z-s.z-s.dir*1.65)<1.1)
  if(level==='hall')return paths((x,z,open)=>landing(x,z)||mainWalk(x,z,open),mainNodes)
  const nodes=[-10,6,22].flatMap(z=>[[-6,z],[0,z],[6,z]])
  if(level==='lower')for(const z of [-2,14])nodes.push([-6,z],[6,z],[0,z],[0,z-3],[0,z+3],[-3,z],[3,z])
  else nodes.push([0,-11],[0,23])
  for(const z of [-10,22])nodes.push([level==='roof'?-6.6:6.6,z])
  return paths((x,z,open)=>{
    if(landing(x,z))return true
    if(level==='lower'&&!open.has('engine')&&Math.abs(x)<4.4&&Math.abs(z+2)<4.4)return false
    const a=Math.abs(x)
    if(level==='roof'&&a<3.65&&(z> -19.65&&z< -10||z>22&&z<31.65))return true
    if(a>=7.65||z<=-11.65||z>=23.65)return false
    if(a>4.35||Math.min(Math.abs(z+10),Math.abs(z-6),Math.abs(z-22))<1.65)return true
    if(level!=='lower')return false
    const b=Math.abs(Math.abs(z-6)-8)
    return a<1.15||b<1.15||a<3.65&&b<3.65&&Math.min(a,b)<1.5
  },nodes)
}
// Cross a landing on foot. The two nav footprints overlap by a stride.
export function floorAfter(level,p){
  const s=flight(level)
  if(s){
    const u=(p.z-s.z)*s.dir,outer=Math.abs(p.x-s.outer)<.89
    if(s.turn){
      if(u>=s.start-.27)return adjacent(s,outer?1:-1)
    }else{
      const intermediate=outer?s.index>0:s.index+1<s.pairs
      if(u<(intermediate?s.start-.27:1.55))return adjacent(s,outer?-1:1)
    }
  }else for(const stair of stairs){
    if(level==='hall'?stair.index!==0:level!==stair.to||stair.index+1!==stair.pairs)continue
    const u=(p.z-stair.z)*stair.dir
    if(u>=1.55&&u<2.75&&Math.abs(p.x-(level==='hall'?stair.outer:stair.inner))<.89)return stair.id
  }
  return level
}
export function nextLanding(level,p,targetLevel,target){
  const s=flight(level),destination=flight(targetLevel)
  if(s){
    const onward=targetLevel===s.to||(destination?.to===s.to&&
      (destination.dir===s.dir?destination.order>s.order:s.order+destination.order>2*s.pairs))
    const outer=s.turn?onward:!onward
    const intermediate=onward?s.index+1<s.pairs:s.index>0
    const u=s.turn?s.start+.22:intermediate?s.start-.66:.7
    return {x:outer?s.outer:s.inner,z:s.z+s.dir*u}
  }
  const to=level==='hall'?(destination?.to??targetLevel):level
  const options=stairs.filter(s=>s.to===to&&s.index===0)
  const stair=destination?.to===to?destination:options.reduce((a,b)=>
    Math.abs(a.z-p.z)+.5*Math.abs(a.z-target.z)<Math.abs(b.z-p.z)+.5*Math.abs(b.z-target.z)?a:b)
  return {x:level==='hall'?stair.outer:stair.inner,z:stair.z+stair.dir*2.4}
}
function mainWalk(x,z,open){
  const a=Math.abs(x), b=Math.abs(z)
  if(a<5.69&&b<5.69&&Math.min(a,b)<3.55&&a*a+b*b>10.5)return true
  // The two cross galleries meet the keel at right angles.
  if(x> -12.17&&x<12.17&&(Math.abs(z+10)<1.17||Math.abs(z-22)<1.17))return true
  if(a<1.17&&b>3.24&&z<41&&z> -42){
    if(z>29.6&&!open.has('lab')||z< -11.6&&!open.has('radio')||z< -24.6&&!open.has('bridge'))return false
    return true
  }
  if(z> -10&&z<22){
    const port=Math.abs(x+11),starboard=Math.abs(x-11)
    if(port<1.17)return true
    if(starboard<1.17&&(z< -8.7||z>20.7||open.has('lounge')))return true
    if(x< -6.95&&x> -13.76&&z> -7.45&&z<19.45)return true
    if(b<1.17&&x< -3.24&&x> -11)return true
    if(x>6.95&&x<13.76&&z> -7.45&&z<19.45&&open.has('lounge'))return true
    if(b<1.17&&x>3.24&&x<11&&(x<6.1||open.has('lounge')))return true
  }
  if(z>32.45&&z<41.55&&a<3.04)return open.has('lab')
  if(z< -12.45&&z> -21.55&&a<3.04)return open.has('radio')
  return z< -27.7&&z> -42&&a<3.92&&open.has('bridge')&&open.has('radio')
}
const mainNodes=[[0,4],[3.45,3.45],[4,0],[3.45,-3.45],[0,-4],[-3.45,-3.45],[-4,0],[-3.45,3.45],
    [-11,22],[-9.6,22],[9.6,22],[0,22],[11,22],[-11,-10],[-9.6,-10],[9.6,-10],[0,-10],[11,-10],
    [-11,18.8],[-11,-6.8],[-8,0],[11,18.8],[11,-6.8],[8,0],
    [0,33.5],[0,-13.5],[0,-20.4],[0,-28.5]]
function paths(footprint,points){
  const open=new Set()
  const walk=(x,z)=>footprint(x,z,open)
  function move(p,x,z){
    if(walk(p.x+x,p.z+z)){p.x+=x;p.z+=z;return}
    if(walk(p.x+x,p.z))p.x+=x
    if(walk(p.x,p.z+z))p.z+=z
  }
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
  function clear(a,b){
    const n=Math.ceil(dist(a,b)*5)
    for(let i=1;i<n;i++)if(!walk(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false
    return true
  }
  const nodes=points.map(([x,z])=>({x,z}))
  let edges=[],cache=''
  function routes(player){
    const key=[...open].join(',')
    if(!edges.length||key!==cache){
      cache=key
      edges=nodes.map(a=>nodes.map(b=>clear(a,b)?dist(a,b):Infinity))
    }
    const costs=nodes.map(n=>clear(n,player)?dist(n,player):Infinity)
    for(let k=0;k<nodes.length;k++){
      let changed=false
      for(let i=0;i<nodes.length;i++)for(let j=0;j<nodes.length;j++){
        const alt=costs[j]+edges[i][j]
        if(alt<costs[i]){costs[i]=alt;changed=true}
      }
      if(!changed)break
    }
    return p=>{
      if(clear(p,player))return player
      let best=Infinity,chosen=player
      for(let i=0;i<nodes.length;i++){
        const d=dist(p,nodes[i])
        if(d>.13&&costs[i]+d<best&&clear(p,nodes[i])){
          best=costs[i]+d;chosen=nodes[i]
        }
      }
      return chosen
    }
  }
  return {open,walk,move,clear,routes}
}

export function buildDoors(scene,lower){
  const paint=new T.MeshStandardMaterial({color:0x203640,roughness:.39,metalness:.42})
  const brass=new T.MeshStandardMaterial({color:0xb27c39,metalness:.55,roughness:.31})
  const edge=new T.MeshStandardMaterial({color:0x455160,metalness:.56})
  const lamp=new T.MeshBasicMaterial({color:0xffc572})
  const cube=new T.BoxGeometry()
  const group=new T.Group()
  scene.add(group)
  function box(parent,m,x,y,z,w,h,d){
    const o=new T.Mesh(cube,m);o.scale.set(w,h,d);o.position.set(x,y,z);parent.add(o)
    return o
  }
  const panels=[]
  for(const door of portals){
    const root=new T.Group()
    root.position.set(door.x,0,door.z)
    root.rotation.y=door.angle
    if(door.level)lower.add(root)
    else group.add(root)
    const sheet=document.createElement('canvas')
    sheet.width=1024;sheet.height=136
    const c=sheet.getContext('2d')
    c.fillStyle='#071923';c.fillRect(0,0,1024,136)
    c.strokeStyle='#b78441';c.lineWidth=9;c.strokeRect(5,5,1014,126)
    c.font='bold 63px Georgia';c.textAlign='center';c.fillStyle='#ffde96'
    c.fillText(door.name.toUpperCase(),512,90,955)
    const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace
    const sign=new T.MeshBasicMaterial({map})
    const back=sheet.cloneNode()
    const reverse=back.getContext('2d')
    reverse.drawImage(sheet,0,0)
    reverse.fillStyle='#071923';reverse.fillRect(15,15,994,106)
    reverse.font=c.font;reverse.textAlign='center';reverse.fillStyle='#ffde96'
    reverse.fillText(door.level?'MACHINERY':door.id==='bridge'?'RADIO ROOM':door.x&&door.z?(door.z<0?'FORWARD GALLERY':'AFT GALLERY'):'RESONANCE HALL',512,90,955)
    const returnMap=new T.CanvasTexture(back);returnMap.colorSpace=T.SRGBColorSpace
    const exitSign=new T.MeshBasicMaterial({map:returnMap})
    box(root,paint,0,3.12,0,3.6,.65,.42)
    for(const s of [-1,1]){
      const plate=new T.Mesh(new T.PlaneGeometry(3.22,.43),s>0?sign:exitSign)
      plate.rotation.y=s<0?Math.PI:0;plate.position.set(0,3.14,s*.224);root.add(plate)
      box(root,edge,s*1.56,1.54,0,.31,3.12,.45)
      box(root,brass,s*1.39,1.48,0,.058,2.95,.48)
      box(root,lamp,s*1.56,2.48,0,.09,.4,.47)
    }
    const shutter=new T.Group()
    root.add(shutter)
    box(shutter,paint,0,1.41,0,2.82,2.86,.14)
    for(let j=0;j<12;j++){
      box(shutter,edge,0,.11+j*.233,0,2.79,.158,.188)
      box(shutter,brass,0,.168+j*.233,0,2.79,.011,.191)
    }
    box(shutter,brass,0,.034,0,2.8,.106,.24)
    const label=document.createElement('canvas')
    label.width=512;label.height=112
    const text=label.getContext('2d')
    text.fillStyle='#0a131b';text.fillRect(0,0,512,112)
    text.fillStyle='#ffcc71';text.font='bold 67px Consolas';text.textAlign='center'
    text.fillText(door.cost+' PTS',256,81)
    const tag=new T.CanvasTexture(label);tag.colorSpace=T.SRGBColorSpace
    box(shutter,new T.MeshBasicMaterial({map:tag}),0,1.65,.106,1.38,.31,.025)
    panels.push({shutter,door})
  }
  // Permanent bridge link from the radio room bulkhead to the helm.
  const tread=document.createElement('canvas')
  tread.width=512;tread.height=896
  const deck=tread.getContext('2d')
  deck.fillStyle='#10151a';deck.fillRect(0,0,512,896)
  for(let y=0;y<896;y+=128){
    deck.fillStyle='#53616a';deck.fillRect(2,y+2,508,124)
    deck.fillStyle='#293339';deck.fillRect(3,y+4,506,121)
    for(let k=0;k<6;k++)for(let j=0;j<16;j++){
      const x=87+j*22,z=y+11+k*19
      deck.fillStyle='#657279';deck.fillRect(x,z,10,14)
      deck.fillStyle='#090d10';deck.fillRect(x,z,10,12)
    }
    for(const x of [48,60,448,460]){
      deck.fillStyle='#be904e';deck.fillRect(x,y,5,126)
    }
    for(const x of [16,490])for(const z of [12,108]){
      deck.fillStyle='#879196';deck.fillRect(x,y+z,6,6)
    }
  }
  const grate=new T.CanvasTexture(tread)
  grate.colorSpace=T.SRGBColorSpace
  grate.anisotropy=8
  const steel=new T.MeshStandardMaterial({map:grate,roughness:.65,metalness:.32})
  box(group,steel,0,-.105,-24.5,3.04,.2,5.4)
  box(group,paint,0,3.49,-24.5,3.25,.12,5.4)
  for(const s of [-1,1]){
    box(group,paint,1.56*s,1.7,-24.5,.13,3.5,5.35)
    for(const y of [.42,1.15,2.77])box(group,brass,1.43*s,y,-24.5,.07,.06,5.2)
    for(let i=0;i<5;i++)box(group,edge,1.47*s,1.7,-22.1-i*1.16,.16,3.45,.13)
    box(group,lamp,s*.69,3.36,-24.5,.045,.04,5)
  }
  return (opened,dt,preview)=>{
    for(const {door,shutter} of panels){
      const target=preview||opened.has(door.id)?2.83:0
      shutter.position.y=preview?target:target?Math.min(target,shutter.position.y+dt*10):0
      shutter.visible=shutter.position.y<2.83
    }
  }
}
