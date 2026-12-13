import * as T from 'three'
import {hall} from './hall.js'
import {cameras} from './cameras.js'
import {game} from './game.js'

const scene=new T.Scene(), camera=new T.PerspectiveCamera(60,1,.045,160)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:location.search.includes("review")})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.13
const canvas=renderer.domElement
document.body.append(canvas)
const el=id=>document.getElementById(id)
function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
}
resize()
addEventListener('resize',resize)
const params=new URLSearchParams(location.search)
const review=params.has('review')
const animate=await hall(scene)
const run=game(scene,camera,canvas,el)
const buttons=cameras.map(([name],i)=>{
  const button=document.createElement('button')
  button.textContent=(i+1)+'  '+name
  button.onclick=()=>view(i)
  document.querySelector('nav').append(button)
  return button
})
let dirty=true
function view(i){
  if(run.active)return
  run.reset()
  const [name,p,target,fov]=cameras[i]
  camera.position.set(...p)
  camera.lookAt(...target)
  camera.fov=fov
  camera.updateProjectionMatrix()
  buttons.forEach((b,j)=>b.setAttribute('aria-current',j===i))
  el('title').textContent='Deck 04  /  '+name
  params.set('cam',i+1)
  history.replaceState(null,'','?'+params)
  dirty=true
}
view(cameras[Number(params.get('cam'))-1]?Number(params.get('cam'))-1:0)
el('overlay').hidden=review
addEventListener('keydown',e=>{
  if(run.active)return
  if(e.key==='h')el('overlay').hidden=!el('overlay').hidden
  if(/^[1-6]$/.test(e.key))view(Number(e.key)-1)
})
el('play').disabled=false
let last=performance.now()
function frame(t){
  if(!review||dirty||run.active){
    animate(review?1:t*.001)
    run.update(Math.min(.06,(t-last)*.001))
    renderer.render(scene,camera)
    document.body.dataset.render=params.get('cam')
    dirty=false
  }
  last=t
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
if(review)window.exportHall=async()=>{
  const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js')
  const group=new T.Group()
  for(const o of scene.children){
    if(o.isMesh || o.isGroup || o.isPointLight)group.add(o.clone())
  }
  for(const [name,p,t,f] of cameras){
    const c=new T.PerspectiveCamera(f,1.5,.045,160)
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

