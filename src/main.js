import {weatherCycle,windAt} from './weather.js'
import {precipitation} from './precipitation.js'
import * as T from 'three'
import {catwalkMaterials} from './finish.js'
import {hall} from './hall.js'
import {buildExterior} from './exterior.js'
import {buildBridge} from './bridge.js'
import {names,guide,rewards,balance} from './itinerary.js'
import {cameras,deckAt,cameraKeys,artwork} from './cameras.js'
import {createCrew} from './crew.js'
import {buildLounge} from './lounge.js'
import {createEquipment} from './equipment.js'
import {createAudio,setVolume,loadAudio} from './audio.js'
import {buildRoof} from './roof.js'
import {buildLower} from './lower.js'
import {buildLifts} from './lift.js'
import {buildStairs} from './stairs.js'
import {buildRappel} from './rappel.js'
import {buildDoors,layout,world,heights} from './world.js'
import {cabins} from './cabins.js'
import {buildShops} from './shops.js'
import {game} from './game.js'
import {threatDisplay} from './threats.js'
import {buildTerrain} from './terrain.js'
import {createStorm} from './storm.js'

const scene=new T.Scene(), camera=new T.PerspectiveCamera(60,1,.045,26000)
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:"high-performance",preserveDrawingBuffer:location.search.includes("review")})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.13
const canvas=renderer.domElement
document.body.append(canvas)
const el=id=>document.getElementById(id)
let dirty=true
const params=new URLSearchParams(location.search)
const review=params.has('review')
const fields=['sense','volume','resolution','lightning']
function save(key,value){
  try{localStorage.setItem('hz.'+key,value)}catch{}
}
function read(key){
  try{return localStorage.getItem('hz.'+key)}catch{return null}
}
for(const name of fields){
  const input=el(name), old=read(name)
  if(!review&&old!==null){
    if(name==='lightning')input.checked=old==='true'
    else input.value=old
  }
  input.oninput=()=>{
    if(!review)save(name,name==='lightning'?input.checked:input.value)
    applySettings()
    if(name==='resolution')resize()
  }
}
function applySettings(){
  setVolume(Number(el('volume').value)/100)
  for(const name of ['sense','volume'])el(name+'Value').value=el(name).value+'%'
  dirty=true
}
applySettings()
function bestWave(wave){
  const record=Number(read('best'))||0
  if(wave>record&&!review)save('best',String(wave))
  if(Math.max(wave,record)>0)el('best').textContent='Best wave  /  '+Math.max(wave,record)
}
bestWave(0)
const compare=el('compare'), toggle=el('compareButton'), slider=el('split')
slider.oninput=()=>compare.style.setProperty('--split',slider.value+'%')
function compareArt(show){
  compare.hidden=!show
  if(show)params.set('compare','1')
  else params.delete('compare')
  history.replaceState(null,'','?'+params)
  if(show){
    const single=surveyIndex===10||surveyIndex===29||surveyIndex===35
    const wide=single||surveyIndex>=10&&surveyIndex<22
    compare.classList.toggle('square',!single&&surveyIndex>=22)
    el('compare').classList.toggle('wide',wide)
    el('reference').style.backgroundSize=surveyIndex===35?'cover':single?'100% 100%':''
    const url=surveyIndex===35?new URL('../art/alpine-pass.png',import.meta.url):
      surveyIndex===10?new URL('../art/engine-lower.svg',import.meta.url):
      surveyIndex===29?new URL('../art/twin-hull.svg',import.meta.url):
      surveyIndex>=22?new URL('../art/cabins.png',import.meta.url):wide?new URL('../art/decks.png',import.meta.url):new URL('../art/concept.png',import.meta.url)
    el('reference').style.backgroundImage='url("'+url.href+'")'
  }
  toggle.textContent=show?'Concept  /  Live   ·   Close C':'Compare art · C'
  resize()
}
toggle.onclick=()=>compareArt(compare.hidden)
el('play').addEventListener('click',()=>{if(!compare.hidden)compareArt(false)})
function resize(){

  const aspect=compare.classList.contains('square')?1:compare.classList.contains('wide')?2:1.5
  const width=compare.hidden?innerWidth:Math.min(innerWidth,innerHeight*aspect)
  const height=compare.hidden?innerHeight:width/aspect
  const scale=Number(el('resolution').value)||1
  const ratio=Math.min(devicePixelRatio*scale,Math.sqrt(8294400/(width*height)),renderer.capabilities.maxTextureSize/Math.max(width,height))
  renderer.setPixelRatio(ratio)
  renderer.setSize(width,height)
  el('pixels').textContent=canvas.width+' × '+canvas.height+(ratio<devicePixelRatio*scale?'  ·  Pixel limit':'')+(renderer.getContext().getContextAttributes()?.antialias?'  ·  MSAA':'')
  camera.aspect=width/height
  dirty=true
  camera.updateProjectionMatrix()
}
resize()
addEventListener('resize',resize)
const catwalk=catwalkMaterials()
const animate=await hall(scene,catwalk)
const deck=new T.Group(),salon=new T.Group()
deck.add(...scene.children.slice())
scene.add(deck,salon)
const rooms={hall:deck,lounge:salon,port:new T.Group(),stairs:new T.Group(),bridge:new T.Group(),radio:new T.Group(),lab:new T.Group()}
rooms.port.scale.x=-1
scene.add(rooms.port,rooms.stairs,rooms.bridge,rooms.radio,rooms.lab)
const weather=await createStorm(scene)
const terrain=buildTerrain(scene,weather)
const cycle=weatherCycle(),showPrecipitation=precipitation(scene)
let weatherTime=0
const [updateLounge,updatePort,helm]=await Promise.all([buildLounge(salon,weather),buildLounge(rooms.port,weather,true),buildBridge(rooms.bridge),cabins(rooms)])
rooms.roof=new T.Group()
rooms.lower=new T.Group()
scene.add(rooms.roof,rooms.lower)
buildRoof(rooms.roof)
const motors=buildLower(rooms.lower)
buildStairs(rooms.stairs,catwalk)
const updateLifts=buildLifts(rooms.stairs,catwalk)
const exterior=buildExterior(scene)
const rope=buildRappel(scene)
const doors=buildDoors(deck,rooms.lower)
const updateShops=buildShops(rooms)
const moveTerrain=await terrain
weather.applyFog(scene)
const lamps=[],sunlight=[]
for(const [id,room] of Object.entries(rooms)){
  const [x,z,rotation]=layout[id]
  room.position.set(x,heights[id]??0,z)
  room.rotation.y=rotation
  room.updateMatrixWorld(true)
  room.traverse(o=>{
    if(o.isPointLight)lamps.push({o,id,p:o.getWorldPosition(new T.Vector3()),cost:0})
    else if(o.isLight)sunlight.push({o,id})
  })
}
const baseFog=scene.fog
scene.fog=new T.FogExp2(baseFog.color,baseFog.density)
const fogTargets={outside:new T.FogExp2(0x536780,.001),stairs:new T.FogExp2(0x32445c,.013),port:new T.FogExp2(0x22383a,.012),roof:new T.FogExp2(0x506580,.009),lower:new T.FogExp2(0x3d312a,.022),hall:baseFog,radio:new T.FogExp2(0x33251c,.019),lab:new T.FogExp2(0x233944,.016),
  lounge:new T.FogExp2(0x362837,.012),engine:new T.FogExp2(0x54332b,.029),bridge:new T.FogExp2(0x1e3241,.016)}
function lighting(id,dt){
  // Keep a fixed-size pool of local lights as the camera crosses room boundaries.
  const outside=id==='outside'||run.rappel!==null
  const upper=id==='roof'||outside||id==='stairs'&&camera.position.y>7
  const below=id==='lower'||id==='engine'
  exterior.visible=outside||id==='roof'
  for(const [name,room] of Object.entries(rooms)){
    if(name==='stairs')room.visible=true
    else if(name==='roof')room.visible=!below
    else if(name==='lower')room.visible=below||id==='stairs'||id==='hall'
    else if(name==='hall')room.visible=!below
    else room.visible=!below
  }
  for(const l of lamps)l.cost=rooms[l.id].visible?l.p.distanceToSquared(camera.position):Infinity
  lamps.sort((a,b)=>a.cost-b.cost)
  lamps.forEach(({o},i)=>o.visible=i<16)
  const source=upper?'roof':below?'lower':['lab','radio','stairs'].includes(id)?'hall':id
  for(const light of sunlight)light.o.visible=light.id===source
  const blend=run.inRun?1-Math.exp(-dt*3):1
  scene.fog.color.lerp(fogTargets[id].color,blend)
  scene.fog.density=T.MathUtils.lerp(scene.fog.density,fogTargets[id].density,blend)
}
const pointer=el('interaction'),label=el('actionLabel'),pin=new T.Vector3()
function projectInteraction(){
  const item=run.interaction
  pointer.hidden=true
  if(!item||!el('chart').hidden)return
  pin.copy(item.point).project(camera)
  if(pin.z>1||pin.z< -1||Math.abs(pin.x)>1.15||Math.abs(pin.y)>1.15)return
  const edge=Math.min(24,19000/innerWidth)+1
  const x=T.MathUtils.clamp((pin.x+1)*50,edge,100-edge)
  const y=T.MathUtils.clamp((1-pin.y)*50,24,82)
  pointer.style.left=x+'%'
  pointer.style.top=y+'%'
  const key=pointer.querySelector('kbd'),quote=el('quote')
  const binding=item.text.match(/^\[([EG/]+)\]\s*/)
  key.hidden=!binding
  key.textContent=binding?.[1]??''
  label.textContent=item.text.slice(binding?.[0].length??0)
  quote.hidden=!item.cost
  if(item.cost){
    const unlock=item.shop?.gunId>0&&item.shop.gunId!==run.equipment.gunId
    const benefit=item.gate?rewards[item.gate.id]:unlock?'Reclaim free this run':item.shop?.gunId===-1?'12s to claim':''
    quote.textContent=(benefit?benefit+'  /  ':'')+'E · '+balance(run.points,item.cost)
    quote.classList.toggle('short',run.points<item.cost)
  }
  pointer.hidden=false
}
const showThreats=threatDisplay(el('threats'))
const drawGun=createEquipment()
canvas.addEventListener('contextmenu',event=>event.preventDefault())
let surveyIndex=0
const audio=createAudio()
const run=game(scene,camera,canvas,el,{audio,applyFog:weather.applyFog,getSensitivity:()=>Number(el('sense').value)/100,onWave:bestWave})
const updateChart=guide(run,el)
function panels(mode){
  const survey=mode==='survey', settings=mode==='settings'
  el('panel').hidden=!survey
  el('settings').hidden=!settings
  el('overlay').classList.toggle('survey',survey)
  el('survey').setAttribute('aria-expanded',survey)
  el('survey').textContent=survey?'Back':'Cameras'
  el('options').setAttribute('aria-expanded',settings)
  if(!survey&&!compare.hidden)compareArt(false)
}
el('survey').onclick=()=>panels(el('panel').hidden?'survey':'')
el('options').onclick=()=>panels(el('settings').hidden?'settings':'')
el('done').onclick=()=>panels('')
el('play').addEventListener('click',()=>panels(''))
toggle.addEventListener('click',()=>panels(compare.hidden?'':'survey'))
const buttons=cameras.map(([name],i)=>{
  const button=document.createElement('button')
  button.textContent=cameraKeys[i]+'  '+name
  button.onclick=()=>view(i)
  document.querySelector('nav').append(button)
  return button
})
let lineup
function inspectCrew(visible){
  if(!lineup && visible){
    lineup=new T.Group()
    for(let i=0;i<3;i++){
      const actor=createCrew(i)
      actor.position.set((i-1)*.88,0,17.3-Math.abs(i-1)*.56)
      actor.rotation.y=(1-i)*.19
      actor.userData.animate(1.25+i*.47,.82)
      lineup.add(actor)
    }
  }
  if(visible)scene.add(lineup)
  else if(lineup)scene.remove(lineup)
}
function view(i){
  if(run.active||run.dying)return
  run.reset()
  surveyIndex=i
  toggle.hidden=!artwork[i]
  if(toggle.hidden&&!compare.hidden)panels("")
  el('reference').style.backgroundPosition=artwork[i]||'center'
  if(!compare.hidden)compareArt(true)
  const [name,p,target,fov]=cameras[i]
  inspectCrew(name==='Crew')
  camera.position.copy(world(deckAt(i),...p))
  camera.lookAt(world(deckAt(i),...target))
  camera.fov=fov
  camera.updateProjectionMatrix()
  buttons.forEach((b,j)=>b.setAttribute('aria-current',j===i))
  el('title').textContent='Deck '+names[deckAt(i)].slice(0,2)+'  /  '+name
  params.set('cam',i+1)
  history.replaceState(null,'','?'+params)
  dirty=true
}
view(cameras[Number(params.get('cam'))-1]?Number(params.get('cam'))-1:0)
if(params.has('compare')&&!toggle.hidden){panels('survey');compareArt(true)}
el('overlay').hidden=review
addEventListener('keydown',e=>{
  if(run.active||run.dying)return
  if(e.code==='Escape'){panels('');el('overlay').hidden=false}
  if(e.code==='KeyC'&&!toggle.hidden&&!e.repeat){
    if(compare.hidden)panels('survey')
    compareArt(compare.hidden)
    if(compare.hidden)panels("")
  }
  if(e.key==='h')el('overlay').hidden=!el('overlay').hidden
  const index=cameraKeys.indexOf(e.key.toUpperCase())
  if(index>=0&&el('settings').hidden&&!e.ctrlKey&&!e.metaKey&&!e.altKey)view(index)
})
try{
  await loadAudio()
  document.body.dataset.sound='ready'
}catch(error){
  console.warn('Audio unavailable',error)
  el('volumeValue').textContent='Unavailable'
}
el('play').disabled=false
let last=performance.now()
function frame(t){
  if(!review||dirty||run.active||run.dying){
    if(run.active){
      toggle.hidden=true
      if(lineup?.parent)scene.remove(lineup)
    }
    const dt=Math.min(.06,(t-last)*.001)
    run.update(dt)
    updateLifts(run.lifts)
    updateChart()
    const id=run.inRun?run.deck:deckAt(surveyIndex)
    const advance=review||(run.inRun&&!run.active)?0:Math.min(1,(t-last)*.001)
    weatherTime+=advance
    const time=review?(surveyIndex===20||surveyIndex===24?3.3:1):weatherTime
    const wind=windAt(time)
    const spell=review?{kind:params.get('weather')||(surveyIndex===24?'rain':surveyIndex===25?'snow':'dry'),amount:1}:cycle(advance)
    const flashes=el('lightning').checked
    animate(flashes?time:1)
    const flash=weather.update(time,flashes,run.active?audio.thunder:undefined,wind)
    moveTerrain()
    showPrecipitation(time,spell,wind,flash,id)
    if(run.active)audio.wind(wind,id,run.rappel!==null,camera.position.y)
    updateLounge(flash)
    updatePort(flash)
    exterior.userData.update(time)
    rope(run,dt,id)
    motors(time,run.inRun?run.enginesRunning:surveyIndex>=12)
    helm(time,run.inRun?run.courseLocked:surveyIndex>=12,flash)
    lighting(id,dt)
    doors(run.opened,dt,!run.inRun&&surveyIndex!==6)
    updateShops(time,!run.inRun&&surveyIndex===18?8:run.offer)
    document.body.dataset.deck=id
    renderer.render(scene,camera)
    projectInteraction()
    document.body.dataset.aiming=run.equipment.ads>.65?'yes':'no'
    if(run.active&&run.rappel===null)drawGun(renderer,run.equipment)
    else if(!run.inRun&&[9,16,21].includes(surveyIndex))drawGun(renderer,{gunId:surveyIndex===9?7:0,ads:surveyIndex===21?1:0,time:1})
    if(dirty)document.body.dataset.render=params.get('cam')
    dirty=false
  }
  showThreats(run,camera)
  last=t
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
if(review)window.exportHall=async(id="hall")=>{
  const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js')
  const group=new T.Group()
  for(const o of (id==='engine'?rooms.lower:rooms[id]).children){
    if(o!==lineup && (o.isMesh || o.isGroup || o.isPointLight))group.add(o.clone())
  }
  for(const [name,p,t,f] of cameras.filter((_,i)=>deckAt(i)===id)){
    const c=new T.PerspectiveCamera(f,['engine','bridge'].includes(id)?2:1.5,.045,900)
    c.name=name
    c.position.set(...p)
    c.lookAt(...t)
    group.add(c)
  }
  const bytes=await new GLTFExporter().parseAsync(group,{binary:true})
  return await new Promise(resolve=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result.split(',')[1])
    reader.readAsDataURL(new Blob([bytes]))
  })
}

