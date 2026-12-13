// Headless regression using the real navigation, controller, rigs and camera.
// Only browser event delivery, DOM output, sound and pointer lock are simulated.
import assert from 'node:assert/strict'
import * as T from 'three'
import {createCrew} from '../src/crew.js'
import {game} from '../src/game.js'
import {meleeContact} from '../src/melee.js'
import {gates,navigation,zone} from '../src/world.js'
import {guns} from '../src/arsenal.js'
import {shops} from '../src/shops.js'

const nav=navigation()
const lowerNav=navigation('lower')
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
for(const door of gates){
  const paths=door.level==='lower'?lowerNav:nav
  const dx=Math.sin(door.angle)*.97,dz=Math.cos(door.angle)*.97
  const from={x:door.x+dx,z:door.z+dz},to={x:door.x-dx,z:door.z-dz}
  assert(paths.walk(from.x,from.z),door.id+' approach')
  assert(!paths.walk(door.x,door.z),door.id+' closed')
  assert(!paths.clear(from,to),door.id+' blocks line of sight')
  paths.open.add(door.id)
  assert(paths.clear(from,to),door.id+' opens')
}
// Exercise the cached routes across several room centers and around the core.
for(const [x,z,tx,tz,deck] of [
  [0,24,0,-35,'bridge'],[0,37,-11,6,'port'],[-11,6,11,10,'lounge'],
  [11,-5,0,37,'lab'],[0,37,0,-17,'radio']
]){
  const p={x,z},target={x:tx,z:tz},next=nav.routes(target)
  for(let i=0;i<1350&&dist(p,target)>.1;i++){
    const hop=next(p),d=dist(hop,p)
    assert(d>0,'route stuck at '+JSON.stringify(p))
    nav.move(p,(hop.x-p.x)*.1/d,(hop.z-p.z)*.1/d)
    assert(nav.walk(p.x,p.z),'path left the deck')
  }
  assert(dist(p,target)<=.1,'pursuer did not reach '+deck)
  assert.equal(zone(p.x,p.z),deck)
}
nav.open.clear()
assert(!nav.clear({x:0,z:24},{x:0,z:-7}),'blocked by tower')
assert(!nav.clear({x:0,z:27},{x:0,z:33}),'reset relocks lab')

// Inspect actual surfaces, including hands and head, independent of the rig's
// contact solver. Exclude the projected shadow, which always sits on the deck.
for(const variant of [0,1,2]){
  const actor=createCrew(variant)
  const point=new T.Vector3()
  for(const critical of [false,true]){
    actor.userData.animate(.61+variant*.43,1)
    for(const progress of [.08,.2,.4,.56,.68,.8,1]){
      actor.userData.collapse(progress,{x:variant-1,z:-1},critical)
      actor.updateMatrixWorld(true)
      let floor=Infinity
      actor.traverse(mesh=>{
        if(!mesh.isMesh||!mesh.visible||mesh.name==='deck contact')return
        const vertices=mesh.geometry.attributes.position
        for(let i=0;i<vertices.count;i++){
          point.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld)
          floor=Math.min(floor,point.y)
        }
      })
      assert(Math.abs(floor)<.005,'Crew '+variant+' deck gap at '+progress+': '+floor)
    }
    actor.userData.animate(0,1)
    for(const name of ['foot-1','foot1']){
      const {y,z}=actor.getObjectByName(name).rotation
      assert(Math.abs(y)+Math.abs(z)<1e-6,'Reused ankle still twisted')
    }
    assert(actor.getObjectByName('coat').parent.position.length()<1e-6,'Reused rig still displaced')
  }
}

const events={},dom={},calls=[]
const el=id=>dom[id]??={style:{},hidden:false}
globalThis.addEventListener=(key,fn)=>events[key]=fn
globalThis.document={
  addEventListener,
  exitPointerLock(){document.pointerLockElement=null;events.pointerlockchange()}
}
const canvas={requestPointerLock(){document.pointerLockElement=canvas;events.pointerlockchange()}}
const scene=new T.Scene(),camera=new T.PerspectiveCamera()
const audio=new Proxy({},{get:(_,id)=>(...args)=>calls.push([id,...args])})
let sensitivity=1
const run=game(scene,camera,canvas,el,{audio,getSensitivity:()=>sensitivity})
function tick(count=1){for(let i=0;i<count;i++)run.update(.05)}
function until(test,limit,label){
  for(let i=0;i<limit&&!test();i++)tick()
  assert(test(),label+'  '+hud())
}
const press=code=>events.keydown({code,repeat:false,preventDefault(){}})
const release=code=>events.keyup({code})
const key=code=>{press(code);release(code);tick()}
const wheel=deltaY=>{events.wheel({deltaY,preventDefault(){}});tick()}
const fire=()=>{events.mousedown({button:0});events.mouseup({button:0});tick(6)}
const hud=()=>el('status').textContent
const score=()=>Number(hud().match(/(\d+) PTS/)[1])
const start=async()=>{await el('play').onclick();tick();assert(run.active)}
const crew=()=>scene.children.filter(o=>o.isGroup)
const go=(x,z)=>{camera.position.set(x,1.66,z);tick()}
async function fresh(){
  run.reset()
  assert(!run.inRun&&!run.dying)
  assert.equal(scene.children.length,0,'reset removes animated scene objects')
  await start()
  const kit=run.equipment
  assert.equal(kit.ads,0)
  assert.equal(camera.fov,67)
  assert.equal(kit.gunId,0)
  assert.equal(kit.ammo,guns[0].capacity)
  assert.equal(kit.reserve,guns[0].reserve)
  assert(!kit.reloading&&!kit.airborne)
  assert.equal(run.opened.size,0)
  assert.equal(score(),0)
  assert.match(hud(),/WAVE 1.*100 HP.*5 LEFT/)
}

// The same elapsed time must produce the same jump across refresh rates.
for(const hz of [20,60,120]){
  await fresh()
  press('Space')
  release('Space')
  const startCalls=calls.length
  for(let frame=1;frame<=hz;frame++){
    run.update(1/hz)
    const t=frame/hz
    const height=Math.max(0,5.65*t-8*t*t)
    assert(Math.abs(run.equipment.jumpHeight-height)<1e-6,'Jump height drift at '+hz+' Hz, '+t+' s')
    assert.equal(run.equipment.airborne,height>0)
  }
  assert.equal(calls.slice(startCalls).filter(([name])=>name==='step').length,1,'One landing sound per jump')
}

await fresh()
events.mousedown({button:2})
tick(8)
assert(run.equipment.ads>.99&&Math.abs(camera.fov-43)<.1)
events.mousemove({movementX:100,movementY:0})
assert(Math.abs(camera.rotation.y+.116)<.001)
events.mousemove({movementX:-100,movementY:0})
events.mouseup({button:2})
tick(8)
assert(run.equipment.ads<.01&&Math.abs(camera.fov-67)<.1)
assert.equal(run.equipment.ammo,8)
fire()
assert.match(el('feedback').textContent,/HEADSHOT.*150 PTS.*DEFEATED/)
assert.equal(score(),150)
assert.equal(run.equipment.ammo,7)
until(()=>crew().some(body=>!body.visible),40,'missing breach warning')
const emerging=crew().find(body=>!body.visible)
const warning=scene.getObjectByName('Pressure hatch')
assert(warning&&emerging.position.y<0)
tick(12)
assert(emerging.visible&&emerging.position.y<0&&warning.parent===scene)
tick(16)
assert.equal(emerging.position.y,0)
assert(!warning.parent)
events.mousedown({button:2})
tick(7)
key('Escape')
assert.equal(run.equipment.ads,0)
assert(!run.active)

await fresh()
sensitivity=1.75
events.mousemove({movementX:100,movementY:20})
assert(Math.abs(camera.rotation.y+.35)<1e-6)
assert(Math.abs(camera.rotation.x+.07)<1e-6)
events.mousemove({movementX:-100,movementY:-20})
sensitivity=1
const startZ=camera.position.z
press('KeyW')
tick(6)
const walk=startZ-camera.position.z
press('ShiftLeft')
tick(6)
assert(run.equipment.sprinting)
assert(startZ-camera.position.z>walk*2.45)
release('ShiftLeft')
release('KeyW')
tick()
assert(!run.equipment.sprinting)
press('KeyD')
tick(11)
assert(camera.position.x>1&&camera.position.x<1.18,'rail collision')
assert(!run.equipment.moving,'blocked movement should not play footsteps')
release('KeyD')
key('Space')
assert(run.equipment.airborne&&run.equipment.jumpHeight>0)
tick(3)
const rise=run.equipment.verticalSpeed
key('Space')
assert(run.equipment.verticalSpeed<rise,'no double jump')
until(()=>!run.equipment.airborne,25,'jump did not land')
assert.equal(run.equipment.jumpHeight,0)
assert(Math.abs(camera.position.y-1.66)<.05)

await fresh()
camera.lookAt(0,1.12,15.5)
fire()
assert.equal(el('feedback').textContent,'HIT')
assert.equal(score(),0)
assert.equal(run.equipment.ammo,7)
assert(scene.getObjectByName('Spray')?.count>0)
fire()
assert.match(el('feedback').textContent,/100 PTS.*DEFEATED/)
assert.equal(score(),100)
assert.equal(crew().length,1,'collapse remains visible')
const fallen=crew()[0]
tick(20)
assert(!fallen.parent,'collapse should complete')
key('KeyR')
assert(run.equipment.reloading)
const paused=run.equipment
key('Escape')
tick(100)
assert(!run.active&&el('ammo').hidden&&el('feedback').hidden)
assert.equal(run.equipment.reloadProgress,paused.reloadProgress)
assert.equal(run.equipment.time,paused.time)
await start()
fire()
assert.equal(run.equipment.ammo,6,'reload blocks firing')
tick(24)
assert.equal(run.equipment.ammo,8)
assert.equal(run.equipment.reserve,46)
key('KeyR')
assert(!run.equipment.reloading,'full capacity ignores reload')

// F is a melee gesture even in a shop. G buys a refill for the current slot.
const wall=shops.find(s=>s.deck==='hall'&&s.gunId===1)
go(-.83,wall.z)
assert.equal(run.interaction.shop.gunId,wall.gunId)
assert.match(run.interaction.text,/\[G\] Refill/)
assert.equal(run.interaction.cost,450,'Show primary purchase cost separately from refill')
assert.equal(run.points,100)

key('KeyE')
assert.equal(run.equipment.gunId,0,'insufficient points')
assert.equal(score(),100)
key('KeyF')
assert(run.equipment.meleeAge<.1)
const age=run.equipment.meleeAge
key('KeyF')
assert(run.equipment.meleeAge>age,'repeated melee must respect the cooldown')
assert.equal(run.equipment.reserve,46)
assert.equal(score(),100)
tick(12)
assert(run.equipment.meleeAge>.52)
key('KeyG')
assert.equal(score(),0)
assert.equal(run.equipment.reserve,48)
go(0,24)
assert.equal(run.interaction,null)

await fresh()
const near=crew()[0]
near.position.set(0,0,22.8)
key('KeyF')
while(run.equipment.meleeAge+.05<meleeContact)tick()
assert.equal(score(),0,'melee must leave time to wind up before dealing damage')
tick()
assert(score()>0,'a close-range melee attack must defeat an opening enemy')
assert.equal(run.equipment.ammo,8)
tick(9)
assert.equal(score(),100,'melee must hit only once per swing')

await fresh()
crew()[0].position.set(0,0,22.8)
key('KeyF')
events.mousemove({movementX:Math.PI/.002,movementY:0})
tick(7)
assert.equal(score(),0,'melee must check aim at contact')

// An actor behind a closed gate cannot be hit, and the player cannot pass.
await fresh()
const lab=gates.find(g=>g.id==='lab')
go(0,lab.z-1.2)
assert.equal(run.interaction.gate.id,lab.id)
assert.equal(run.interaction.cost,lab.cost)
key('KeyE')
assert(!run.opened.has(lab.id))
const behind=crew()[0]
behind.position.set(0,0,lab.z+1.6)
camera.lookAt(0,1.15,behind.position.z)
fire()
assert.equal(score(),0)
assert(el('feedback').hidden,'closed gate should occlude hits')
press('KeyS')
tick(11)
release('KeyS')
assert(camera.position.z<=29.61&&camera.position.z>=29.3)

// Earn points against the real opening wave and spend them at a wall display.
await fresh()
for(let i=0;i<600&&!hud().includes('NEXT WAVE');i++){
  const target=crew().find(o=>o.visible&&o.position.y===0&&o.getObjectByName('ember').visible)
  if(!target||run.equipment.reloading){tick();continue}
  camera.lookAt(target.getObjectByName('skull').localToWorld(new T.Vector3(0,.14,0)))
  fire()
}
assert.match(hud(),/NEXT WAVE/)
assert(score()>=guns[wall.gunId].price+lab.cost)
go(-.83,wall.z)
const before=score()
key('KeyE')
assert.equal(run.equipment.gunId,wall.gunId)
assert.equal(score(),before-guns[wall.gunId].price)
assert.match(el('objective').textContent,/−450 pts/,'Charge must be visible')
assert.equal(run.points,score())
wheel(120)
assert.equal(run.equipment.gunId,0)
wheel(120)
assert.equal(run.equipment.gunId,0,'wheel bursts should not cycle twice')
tick(6)
wheel(-120)
assert.equal(run.equipment.gunId,wall.gunId)
go(0,28.7)
key('KeyE')
assert(run.opened.has('lab'))
assert.equal(score(),before-guns[wall.gunId].price-lab.cost)
press('KeyS')
tick(20)
release('KeyS')
assert.equal(run.deck,'lab')
assert(camera.position.z>32,'walk through purchased doorway')
assert(calls.some(([id,deck])=>id==='deck'&&deck==='lab'))
key('Escape')
assert(run.opened.has('lab'))
await start()
assert.equal(run.deck,'lab')

// Holding fire across an empty magazine must resume, but pausing cancels it.
await fresh()
camera.lookAt(0,14,0)
events.mousedown({button:0})
until(()=>run.equipment.reloading,60,'no automatic reload')
assert.equal(run.equipment.ammo,0)
until(()=>!run.equipment.reloading,30,'reload did not complete')
assert.equal(run.equipment.ammo,7)
assert.equal(run.equipment.reserve,40)
key('Escape')
await start()
tick(10)
assert.equal(run.equipment.ammo,7,'pause did not cancel held fire')
events.mouseup({button:0})

// Health depletes, camera falls, then the debrief replaces the live view.
await fresh()
until(()=>!hud().includes('100 HP'),500,'no contact damage')
assert.match(hud(),/80 HP/)
until(()=>run.dying,500,'death animation never started')
const oldY=camera.position.y
assert(el('overlay').hidden)
tick(15)
assert(run.dying&&camera.position.y<oldY-.2)
tick(23)
assert(run.dying&&el('overlay').hidden)
tick(5)
assert(!run.active&&!run.dying&&!el('overlay').hidden)
assert.equal(el('play').textContent,'Try again')
assert(camera.position.y<.34&&camera.rotation.z>1)
await start()
assert.equal(run.equipment.ammo,8)
assert.match(hud(),/100 HP.*0 PTS/)
assert.equal(run.opened.size,0)
run.reset()
assert.equal(scene.children.length,0)
console.log('Gameplay passed: movement, jump, melee, aiming, damage, hatches, shops, swap, doors, routes, pause, death and retry.')
