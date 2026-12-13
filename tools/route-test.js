// Continuous input-only traversal. No position writes, inventory edits or skipped waves.
import assert from 'node:assert/strict'
import * as T from 'three'
import {game} from '../src/game.js'
import {guns} from '../src/arsenal.js'
import {portals,navigation,roomAt,heights} from '../src/world.js'

const input={},ui={}
const el=id=>ui[id]??={style:{},hidden:true}
globalThis.addEventListener=(id,handler)=>input[id]=handler
globalThis.document={addEventListener,exitPointerLock(){document.pointerLockElement=null;input.pointerlockchange()}}
const canvas={requestPointerLock(){document.pointerLockElement=this;input.pointerlockchange()}}
const audio=new Proxy({},{get:()=>()=>{}})
const scene=new T.Scene(),camera=new T.PerspectiveCamera()
const play=game(scene,camera,canvas,el,{audio})
const pos=camera.position
const key=(code,down)=>input[down?'keydown':'keyup']({code})
const press=code=>{key(code,true);key(code,false)}
const status=()=>el('status').textContent
const objective=()=>el('objective').textContent
const wave=()=>Number(status().match(/^WAVE (\d+)/)[1])
const crewLeft=()=>Number(status().match(/(\d+) LEFT/)?.[1])
const points=()=>Number(status().match(/(\d+) PTS/)[1])
const trace=()=>[time.toFixed(2)+'s',play.deck,pos.x.toFixed(1),pos.z.toFixed(1),status(),objective()].join(' ')
let time,dt,visited,autoRecharged
const routes=new Map()
function currentNav(){
  if(!routes.has(play.level)){
    const nav=navigation(play.level)
    for(const id of play.opened)nav.open.add(id)
    routes.set(play.level,nav)
  }
  return routes.get(play.level)
}

// Follow the route even while tracking nearby crew. Use the same walkable
// footprint as the game to avoid attempting to shoot through closed doors.
function step(goal,defend=true){
  assert(play.active&&!play.dying&&time<240,trace())
  const [x,z]=goal||[pos.x,pos.z]
  const dx=x-pos.x,dz=z-pos.z
  const nav=currentNav(),floor=heights[play.level]
  let target,range=goal?6:24
  if(defend)for(const actor of scene.children){
    if(!actor.userData.animate||!actor.visible||actor.position.y!==floor)continue
    const p=actor.position,d=Math.hypot(p.x-pos.x,p.z-pos.z)
    if(d>=range||!nav.clear(pos,p))continue
    const head=actor.getObjectByName('skull').localToWorld(new T.Vector3(0,.14,0))
    if(head.y<floor+1.3)continue
    target=head
    range=d
  }
  const yaw=target?Math.atan2(pos.x-target.x,pos.z-target.z):Math.atan2(-dx,-dz)
  const pitch=target?Math.atan2(target.y-pos.y,Math.hypot(pos.x-target.x,pos.z-target.z)):0
  input.mousemove({movementX:(camera.rotation.y-yaw)/.002,movementY:(camera.rotation.x-pitch)/.002})
  const a=Math.atan2(dx*Math.cos(yaw)-dz*Math.sin(yaw),-dx*Math.sin(yaw)-dz*Math.cos(yaw))
  const octant=Math.round(a*4/Math.PI)*Math.PI/4
  for(const [code,v] of Object.entries({KeyW:Math.cos(octant),KeyD:Math.sin(octant),KeyS:-Math.cos(octant),KeyA:-Math.sin(octant)}))key(code,goal&&v>.45)
  key('ShiftLeft',!!goal)
  if(target&&range<1.78&&play.equipment.meleeAge>.65)press('KeyF')
  input[target?'mousedown':'mouseup']({button:0})
  const {x:oldX,z:oldZ}=pos
  play.update(dt)
  time+=dt
  assert(play.active,'Died on route: '+trace()+' reserve '+play.equipment.reserve)
  assert(Math.hypot(pos.x-oldX,pos.z-oldZ)<=7*dt+.0001,'Unexpected displacement: '+trace())
  assert(currentNav().walk(pos.x,pos.z),'Outside open deck: '+trace())
  assert.equal(play.deck,roomAt(play.level,pos),trace())
  if(visited.at(-1)!==play.deck)visited.push(play.deck)
  const {ammo,capacity,reserve,reloading,reloadProgress}=play.equipment
  assert(ammo>=0&&ammo<=capacity&&reserve>=0&&reloadProgress>=0&&reloadProgress<=1)
  if(reloading){
    assert.equal(ammo,0,'the input route never requests a manual reload')
    autoRecharged=true
  }
}
function until(done,seconds,label,goal){
  for(let i=0;i<Math.ceil(seconds/dt)&&!done();i++)step(goal)
  assert(done(),label+' at '+trace())
}
function walk(x,z){
  until(()=>Math.hypot(x-pos.x,z-pos.z)<.34,12,'Blocked heading to '+[x,z],[x,z])
}
function use(){
  press('KeyE')
  step(null,false)
}
function unlock(id){
  const gate=portals.filter(g=>g.id===id).sort((a,b)=>
    Math.hypot(a.x-pos.x,a.z-pos.z)-Math.hypot(b.x-pos.x,b.z-pos.z))[0]
  const {x,z,cost}=gate
  assert(!play.opened.has(id),trace())
  assert(Math.hypot(x-pos.x,z-pos.z)<2.65,trace())
  until(()=>points()>=cost,55,'Could not afford '+id)
  assert.equal(play.interaction?.gate?.id,id,trace())
  const before=points()
  use()
  assert(play.opened.has(id),'Failed to open '+id+' '+trace())
  assert.equal(points(),before-cost,trace())
  for(const nav of routes.values()){
    nav.open.add(id)
    assert.deepEqual(play.opened,nav.open)
  }
}
function restore(){
  const before=points()
  use()
  assert.equal(points(),before+250,trace())
  use()
  assert.equal(points(),before+250,'Objective paid twice: '+trace())
}

for(const fps of [20,60,120]){
  dt=1/fps;time=0;visited=['hall'];autoRecharged=false;routes.clear()
  await el('play').onclick()
  assert.deepEqual([pos.x,pos.z],[0,24])
  assert.equal(play.equipment.ammo,8)
  assert.equal(play.equipment.reserve,48)
  assert.equal(play.equipment.ads,0)
  assert.equal(play.opened.size,0)
  assert(!play.clearance&&!play.serum)
  assert(!play.equipment.boosted&&!play.beaconSent&&!play.courseLocked&&!play.enginesRunning)
  step()
  until(()=>status().includes('NEXT WAVE'),50,'Opening wave stalled')
  walk(0,22);walk(9.6,22);walk(9.6,29.8);walk(6.6,29.8);walk(6.6,22)
  assert.equal(play.level,'lower',trace())
  walk(6,-2)
  // A closed gate must physically stop a sprint before it is purchased.
  for(let i=0;i<Math.ceil(.39/dt);i++)step([2,-2])
  assert(pos.x>=4.4&&pos.x<4.8,trace())
  unlock('engine')
  walk(.92,-2);walk(.92,-4.85);restore()
  assert(play.enginesRunning&&play.equipment.boosted,trace())
  assert.equal(play.equipment.reserve,48)
  walk(.92,-2);walk(6.6,-2);walk(6.6,-10);walk(6.6,-17.8);walk(9.6,-17.8);walk(9.6,-10)
  assert.equal(play.level,'hall',trace())
  walk(0,-10);unlock('radio')
  walk(0,-17);walk(-2.5,-19)
  const meter=()=>objective().match(/[◆█·]{15}/)?.[0]
  until(()=>meter()?.indexOf('◆')===4,4,'No radio sweep just before the band')
  assert.match(objective(),/^RADIO  0\/3 locked.*Press E when ◆ reaches the band/)
  const beforeMiss=points()
  use()
  assert.match(objective(),/^RADIO  0\/3 locked.*Missed  ·  Try the next band/)
  assert(meter(),'The live meter stays visible after a miss')
  assert.equal(points(),beforeMiss)
  for(let i=1;i<=3;i++){
    until(()=>objective().includes('PRESS E NOW'),i===1?1:3,'Radio sweep stalled')
    assert.match(play.interaction.text,new RegExp(i+'/3'))
    assert.match(objective(),new RegExp('^RADIO  '+(i-1)+'/3 locked'))
    if(i===3)restore()
    else{
      use()
      assert.match(objective(),new RegExp('^RADIO  '+i+'/3 locked.*Press E when ◆ reaches the band'))
    }
    assert.equal(play.clearance,i===3)
  }
  assert(play.clearance&&!play.courseLocked,trace())
  walk(0,-20);walk(0,-23.5);unlock('bridge')
  walk(0,-41.5);restore()
  assert(play.courseLocked,trace())
  assert.match(el('notice').textContent,/Enter the lounge before a wave starts and stay until it ends/)
  walk(0,-23.5);walk(0,-10);walk(11,-10)
  unlock('lounge')
  until(()=>objective().includes('Lounge hold  ·  1 full wave'),2,'Missing lounge directions')
  until(()=>play.lounge,3,'Could not enter lounge',[11,0])
  assert(play.lounge&&!play.beaconSent,trace())
  const firstHold=wave()+1
  assert.match(objective(),new RegExp('Hold here for all of wave '+firstHold+'  /  Waiting to start'))
  walk(11,0)
  until(()=>wave()===firstHold,50,'First lounge hold never started')
  const startingCrew=crewLeft()
  assert.equal(objective(),'BEACON  ·  Wave '+firstHold+'  /  '+startingCrew+' left  ·  Leaving resets the hold')
  until(()=>crewLeft()<startingCrew,35,'Lounge defense made no progress')
  assert.match(objective(),new RegExp(wave()+'  /  '+crewLeft()+' left'))
  walk(5.7,0)
  assert(!play.lounge&&!play.beaconSent,trace())
  assert.match(objective(),/Hold reset  ·  Return to lounge/)
  walk(11,0)
  assert.equal(wave(),firstHold,trace())
  const retryHold=firstHold+1
  assert.match(objective(),new RegExp('Hold here for all of wave '+retryHold))
  until(()=>status().includes('NEXT WAVE'),50,'Interrupted wave did not finish')
  assert(!play.beaconSent,'An interrupted hold cannot send the beacon')
  walk(7.6,2.8)
  assert.equal(play.interaction?.shop?.deck,'lounge',trace())
  if(!play.equipment.ammo&&!play.equipment.reserve)press('KeyG')
  press('KeyG')
  assert.equal(play.equipment.reserve,48,'Refill before the retry wave')
  walk(11,0)
  until(()=>play.beaconSent,100,'Beacon stalled')
  assert.equal(wave(),retryHold,'Require one full wave in lounge after returning')
  assert.match(status(),/NEXT WAVE IN 10.*BEACON SENT/)
  assert.equal(play.equipment.reserve,48,'beacon should replenish reserves')
  walk(4.24,0);walk(3.42,3.42);walk(0,4.24)
  assert(play.beaconSent&&play.courseLocked&&play.enginesRunning)
  assert(autoRecharged,'the route should exercise automatic reload')
  assert.match(el('ammo').textContent,/DIENST 44.*×2/)

  // Spend chapter rewards at the two hall fixtures, then explore the lab.
  walk(0,9)
  const before=points()
  use()
  assert(play.offer>0,trace())
  assert.equal(points(),before-600)
  for(let i=0;i<Math.ceil(1.9/dt);i++)step(null,false)
  const prize=play.offer
  walk(0,11.8)
  assert.match(objective(),/Mystery box.*s to claim/,trace())
  walk(0,9)
  use()
  assert.equal(play.equipment.gunId,prize)
  assert.equal(play.offer,-1)
  input.wheel({deltaY:1,preventDefault(){}})
  assert.equal(play.equipment.gunId,0)
  walk(0,19)
  const wallPoints=points()
  use()
  assert.equal(play.equipment.gunId,1)
  assert.equal(points(),wallPoints-(prize===1?0:guns[1].price))
  walk(0,28.5);unlock('lab')
  walk(0,37);walk(-2.5,39)
  use()
  assert(play.serum,trace())
  assert.match(status(),/150 HP/)
  assert.deepEqual(visited,['hall','stairs','lower','engine','lower','stairs','hall','radio','bridge','radio','hall','lounge','hall','lounge','hall','lab'])
  console.log(fps+' Hz',visited.join(' → '),Math.round(time)+' s',status())
  press('Escape')
  play.reset()
  assert(!play.active&&!play.inRun&&play.deck==='hall')
  assert.equal(play.opened.size,0,'reset closes all gates')
  assert.equal(scene.children.length,0,'reset removes actors, effects and breaches')
}
