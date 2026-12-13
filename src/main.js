import * as T from 'three'
import {hall} from './hall.js'
import {buildEngine} from './engine.js'
import {buildBridge} from './bridge.js'
import {names,guide} from './itinerary.js'
import {cameras,deckAt,cameraKeys,artwork} from './cameras.js'
import {createCrew} from './crew.js'
import {buildLounge} from './lounge.js'
import {createEquipment} from './equipment.js'
import {setVolume,loadAudio} from './audio.js'
import {passage} from './passage.js'
import {buildShops} from './shops.js'
import {game} from './game.js'

const scene=new T.Scene(), camera=new T.PerspectiveCamera(60,1,.045,900)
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
    const wide=surveyIndex>=10
    el('compare').classList.toggle('wide',wide)
    const url=wide?new URL('../art/decks.png',import.meta.url):new URL('../art/concept.png',import.meta.url)
    el('reference').style.backgroundImage='url("'+url.href+'")'
  }
  toggle.textContent=show?'Concept  /  Live   ·   Close C':'Compare art · C'
  resize()
}
toggle.onclick=()=>compareArt(compare.hidden)
el('play').addEventListener('click',()=>{if(!compare.hidden)compareArt(false)})
function resize(){

  const aspect=compare.classList.contains('wide')?2:1.5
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
const animate=await hall(scene)
const deck=new T.Group(),salon=new T.Group()
deck.add(...scene.children.slice())
scene.add(deck,salon)
const hallFog=scene.fog, loungeFog=new T.FogExp2(0x362837,.012)
const rooms={hall:deck,lounge:salon,engine:new T.Group(),bridge:new T.Group()}
scene.add(rooms.engine,rooms.bridge)
const [storm,motors,helm]=await Promise.all([buildLounge(salon),buildEngine(rooms.engine),buildBridge(rooms.bridge)])
const fog={hall:hallFog,lounge:loungeFog,engine:new T.FogExp2(0x54332b,.029),bridge:new T.FogExp2(0x1e3241,.016)}
const ticks={hall:animate,lounge:storm,engine:motors,bridge:helm}
const drawPassage=passage()
const updateShops=buildShops(rooms)
const drawGun=createEquipment()
canvas.addEventListener('contextmenu',event=>event.preventDefault())
let surveyIndex=0
const run=game(scene,camera,canvas,el,{getSensitivity:()=>Number(el('sense').value)/100,onWave:bestWave})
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
  if(run.active)return
  run.reset()
  surveyIndex=i
  toggle.hidden=!artwork[i]
  if(toggle.hidden&&!compare.hidden)panels("")
  el('reference').style.backgroundPosition=artwork[i]||'center'
  if(!compare.hidden)compareArt(true)
  const [name,p,target,fov]=cameras[i]
  inspectCrew(name==='Crew')
  camera.position.set(...p)
  camera.lookAt(...target)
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
  if(run.active)return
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
  if(!review||dirty||run.active){
    if(run.active){
      toggle.hidden=true
      if(lineup?.parent)scene.remove(lineup)
    }
    run.update(Math.min(.06,(t-last)*.001))
    updateChart()
    const id=run.inRun?run.deck:deckAt(surveyIndex)
    for(const name in rooms)rooms[name].visible=name===id
    scene.fog=fog[id]
    const time=review?(surveyIndex===20?3.3:1):t*.001
    const effectTime=!el('lightning').checked&&id==='hall'?1:time
    ticks[id](effectTime,run.inRun?(id==='engine'?run.enginesRunning:run.courseLocked):surveyIndex>=12,el('lightning').checked)
    updateShops(time,!run.inRun&&surveyIndex===18?8:run.offer)
    document.body.dataset.deck=id
    renderer.render(scene,camera)
    const transit=!run.inRun&&surveyIndex===19?{label:'Engine Room',x:0,elapsed:1.24,turn:0,pitch:0,startPitch:0,startTurn:0}:run.passage
    if(transit)drawPassage(renderer,camera,transit)
    document.body.dataset.aiming=run.equipment.ads>.65?'yes':'no'
    if(run.active)drawGun(renderer,run.equipment)
    else if(!run.inRun&&[9,16,21].includes(surveyIndex))drawGun(renderer,{gunId:surveyIndex===9?7:0,ads:surveyIndex===21?1:0,time:1})
    if(dirty)document.body.dataset.render=params.get('cam')
    dirty=false
  }
  last=t
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
if(review)window.exportHall=async(id="hall")=>{
  const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js')
  const group=new T.Group()
  for(const o of rooms[id].children){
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

