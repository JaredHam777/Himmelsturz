// Drive the same chapter with three spending priorities at a fixed 60 Hz.
import assert from 'node:assert/strict'
import * as T from 'three'
import {guns} from '../src/arsenal.js'
import {game} from '../src/game.js'
import {gates,navigation,roomAt,heights} from '../src/world.js'

// Optional stress profile uses torso aim with every fourth shot sent above
// the target. It exercises shortages without modeling a particular player.
const pressure=process.argv.includes('--pressure')
const fps=60,dt=1/fps
const seconds=frames=>Number((frames/fps).toFixed(2))
const kurier=guns.findIndex(gun=>gun.name==='Kurier')
const engine=gates.find(gate=>gate.id==='engine')
const prices={Kurier:guns[kurier].price,engine:engine.cost}

class RouteStopped extends Error{}

async function run(name){
  const input={},ui={}
  const el=id=>ui[id]??={style:{},hidden:true}
  globalThis.addEventListener=(id,handler)=>input[id]=handler
  globalThis.document={addEventListener,exitPointerLock(){document.pointerLockElement=null;input.pointerlockchange()}}
  const canvas={requestPointerLock(){document.pointerLockElement=this;input.pointerlockchange()}}
  let shots=0,hitsTaken=0
  const audio=new Proxy({pulse:()=>shots++,hurt:()=>hitsTaken++},{get:(events,event)=>events[event]??(()=>{})})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),routes=new Map()
  const play=game(scene,camera,canvas,el,{audio}),pos=camera.position
  function currentNav(){
    if(!routes.has(play.level)){
      const nav=navigation(play.level)
      for(const id of play.opened)nav.open.add(id)
      routes.set(play.level,nav)
    }
    return routes.get(play.level)
  }
  const key=(code,down)=>input[down?'keydown':'keyup']({code})
  const press=code=>{key(code,true);key(code,false)}
  const status=()=>el('status').textContent
  const objective=()=>el('objective').textContent
  const points=()=>Number(status().match(/(\d+) PTS/)[1])
  const at=()=>seconds(frame)
  const trace=()=>`${name} at ${at()}s on ${play.deck} (${pos.x.toFixed(1)}, ${pos.z.toFixed(1)}) ${status()} ${objective()}`
  const first={},blocked=[],purchases=[],rewards=[]
  const shortages=new Map(),activeShortages={}
  let frame=0

  function observe(){
    const item=play.interaction
    const target=item?.shop?.gunId===kurier?'Kurier':item?.gate?.id===engine.id?'engine':null
    const balance=points()
    if(target)first[target]??={at:at(),balance,firstSufficientBalance:null,firstAffordableInRange:null}
    for(const [fixture,sighting] of Object.entries(first)){
      if(balance<prices[fixture])continue
      sighting.firstSufficientBalance??=at()
      if(fixture===target)sighting.firstAffordableInRange??=at()
    }
    const {gunId,ammo,reserve}=play.equipment
    for(const [kind,short] of Object.entries({reserveEmpty:reserve===0,outOfAmmo:ammo+reserve===0})){
      const previous=activeShortages[kind]
      if(previous&&(!short||previous.gunId!==gunId)){
        previous.episode.frames+=frame-previous.start
        delete activeShortages[kind]
      }
      if(short&&!activeShortages[kind]){
        const gun=guns[gunId].name
        const entry=shortages.get(gun)??{}
        const episode=entry[kind]??={count:0,firstAt:at(),frames:0}
        episode.count++
        shortages.set(gun,entry)
        activeShortages[kind]={gunId,episode,start:frame}
      }
    }
  }

  // Use the route-test controller: aim at visible heads, sprint toward waypoints,
  // and strike only nearby targets. All movement and purchases go through input.
  function step(goal,defend=true){
    assert(play.active,trace())
    const [x,z]=goal??[pos.x,pos.z]
    const dx=x-pos.x,dz=z-pos.z
    const nav=currentNav(),floor=heights[play.level]
    let target,range=goal?6:24
    if(defend)for(const actor of scene.children){
      if(!actor.userData.animate||!actor.visible||actor.position.y!==floor)continue
      const p=actor.position,d=Math.hypot(p.x-pos.x,p.z-pos.z)
      if(d>=range||!nav.clear(pos,p))continue
      const head=actor.getObjectByName('skull').localToWorld(new T.Vector3(0,.14,0))
      if(head.y<floor+1.3)continue
      target=pressure?p.clone().setY(shots%4===3?pos.y+d*2:floor+1):head
      range=d
    }
    const yaw=target?Math.atan2(pos.x-target.x,pos.z-target.z):Math.atan2(-dx,-dz)
    const pitch=target?Math.atan2(target.y-pos.y,Math.hypot(pos.x-target.x,pos.z-target.z)):0
    input.mousemove({movementX:(camera.rotation.y-yaw)/.002,movementY:(camera.rotation.x-pitch)/.002})
    const angle=Math.atan2(dx*Math.cos(yaw)-dz*Math.sin(yaw),-dx*Math.sin(yaw)-dz*Math.cos(yaw))
    const octant=Math.round(angle*4/Math.PI)*Math.PI/4
    for(const [code,v] of Object.entries({KeyW:Math.cos(octant),KeyD:Math.sin(octant),KeyS:-Math.cos(octant),KeyA:-Math.sin(octant)}))key(code,!!goal&&v>.45)
    key('ShiftLeft',!!goal)
    if(target&&range<1.78&&play.equipment.meleeAge>.65)press('KeyF')
    input[target?'mousedown':'mouseup']({button:0})
    const {x:oldX,z:oldZ}=pos
    play.update(dt)
    frame++
    if(play.dying)throw new RouteStopped('died')
    assert(Math.hypot(pos.x-oldX,pos.z-oldZ)<=7*dt+.0001,trace())
    assert(currentNav().walk(pos.x,pos.z)&&roomAt(play.level,pos)===play.deck,trace())
    observe()
  }

  function until(done,limit,label,goal){
    const deadline=frame+limit*fps
    while(!done()&&frame<deadline)step(goal)
    if(!done())throw new RouteStopped(`${label} at ${at()}s`)
  }

  function walk(x,z){
    until(()=>Math.hypot(x-pos.x,z-pos.z)<.34,12,`blocked heading to ${x}, ${z}`,[x,z])
  }

  function use(code='KeyE',gate){
    press(code)
    if(gate&&play.opened.has(gate))for(const nav of routes.values())nav.open.add(gate)
    step(null,false)
  }

  function attempt(label,cost,code,gate){
    const start=frame,balance=points()
    use(code,gate)
    if(balance<cost){
      assert.match(objective(),new RegExp(`^Need ${cost-balance} more (?:points|pts)$`),trace())
      assert.equal(points(),balance,trace())
      blocked.push({item:label,at:seconds(start),balance,shortBy:cost-balance})
      return false
    }
    assert.equal(points(),balance-cost,trace())
    purchases.push({item:label,at:seconds(start),spent:cost,balance:points()})
    return true
  }

  function buy(label,cost,gate){
    const arrival=frame
    if(!attempt(label,cost,'KeyE',gate)){
      until(()=>points()>=cost,55,`could not afford ${label}`)
      assert(attempt(label,cost,'KeyE',gate),trace())
    }
    purchases.at(-1).wait=seconds(frame-arrival-1)
  }

  function unlock(id){
    assert.equal(play.interaction?.gate?.id,id,trace())
    buy(id,gates.find(gate=>gate.id===id).cost,id)
    assert(play.opened.has(id),trace())
    for(const nav of routes.values())assert.deepEqual(play.opened,nav.open,trace())
  }

  function buyKurier(){
    assert.equal(play.interaction?.shop?.gunId,kurier,trace())
    buy('Kurier',guns[kurier].price)
    assert.equal(play.equipment.gunId,kurier,trace())
  }

  function restore(label,done){
    const before=points()
    use()
    assert(done(),trace())
    const reward=points()-before
    assert(reward>0,trace())
    rewards.push({objective:label,at:at(),earned:reward})
  }

  let outcome='completed'
  try{
    await el('play').onclick()
    step()
    walk(0,19)
    if(name==='shop-first')buyKurier()
    walk(0,22);walk(9.6,22);walk(9.6,29.8);walk(6.6,29.8);walk(6.6,22)
    assert.equal(play.level,'lower',trace())
    walk(6,-2)
    unlock('engine')
    walk(.92,-2);walk(.92,-4.85)
    restore('engine',()=>play.enginesRunning)
    assert(play.equipment.boosted,trace())
    walk(.92,-2);walk(6.6,-2)
    if(name==='door-first'){
      walk(6.6,22);walk(6.6,29.8);walk(9.6,29.8);walk(9.6,22)
      walk(0,22);walk(0,19);buyKurier()
      walk(0,5);walk(3.4,3.4);walk(4.24,0);walk(3.4,-3.4);walk(0,-4.24)
    }else{
      walk(6.6,-10);walk(6.6,-17.8);walk(9.6,-17.8);walk(9.6,-10)
    }
    assert.equal(play.level,'hall',trace())
    walk(0,-10);unlock('radio')
    walk(0,-17);walk(-2.5,-19)
    for(let signal=1;signal<=3;signal++){
      until(()=>objective().includes('PRESS E NOW'),4,`radio signal ${signal} stalled`)
      if(signal===3)restore('radio',()=>play.clearance)
      else use()
    }
    walk(0,-20);walk(0,-23.5);unlock('bridge')
    walk(0,-41.5)
    restore('bridge',()=>play.courseLocked)
    walk(0,-23.5);walk(0,-10);walk(11,-10);unlock('lounge')
    walk(11,0);walk(7.6,2.8)

    // Hold within reach of the chalk wall, using G when the current gun runs dry.
    assert.equal(play.interaction?.shop?.deck,'lounge',trace())
    const deadline=frame+100*fps
    while(!play.beaconSent&&frame<deadline){
      const {ammo,reserve,gunId}=play.equipment
      if(!ammo&&!reserve){
        const label=`${guns[gunId].name} refill`
        const before=points(),start=at()
        use('KeyG')
        const spent=before-points()
        if(play.equipment.ammo){
          const item=spent?label:'Emergency pistol supply'
          if(!spent)assert.match(objective(),/Emergency pistol supply/,trace())
          purchases.push({item,at:start,spent,balance:points()})
        }else{
          const shortBy=Number(objective().match(/^Need (\d+) more pts$/)?.[1])
          assert(shortBy>0,trace())
          blocked.push({item:label,at:start,balance:before,shortBy})
          until(()=>points()>=before+shortBy,35,`could not afford ${label}`)
        }
      }else{
        const before=points()
        step()
        if(play.beaconSent){
          assert.match(el('notice').textContent,/MISSION COMPLETE/)
          const earned=Number(el('notice').textContent.match(/\+([\d,]+) PTS/)[1].replaceAll(',',''))
          assert(points()-before>=earned,trace())
          rewards.push({objective:'beacon',at:at(),earned})
        }
      }
    }
    if(!play.beaconSent)throw new RouteStopped(`beacon stalled at ${at()}s`)
  }catch(error){
    if(!(error instanceof RouteStopped))throw error
    outcome=error.message
  }

  const gunId=play.equipment.gunId
  for(const {episode,start} of Object.values(activeShortages))episode.frames+=frame-start
  for(const entry of shortages.values())for(const episode of Object.values(entry)){
    episode.seconds=seconds(episode.frames)
    delete episode.frames
  }
  const spent=purchases.reduce((total,purchase)=>total+purchase.spent,0)
  let score=points()
  if(outcome==='died'){
    while(play.dying)play.update(dt)
    score=Number(el('title').textContent.match(/(\d+) pts/)[1])
  }
  const wave=Number(status().match(/^WAVE (\d+)/)[1])
  const result={name,outcome,deaths:Number(outcome==='died'),time:at(),wave,gun:guns[gunId].name,first,blocked,purchases,spent,
    score,rewards,earned:score+spent,shots,hitsTaken,shortages:Object.fromEntries(shortages)}
  play.reset()
  return result
}

const results=[]
for(const name of ['starter-only','shop-first','door-first'])results.push(await run(name))
if(process.argv.includes('--json'))console.log(JSON.stringify({fps,pressure,results},null,2))
else for(const r of results){
  const paid=r.purchases.map(p=>p.item+' '+p.spent+' at '+p.at+'s').join(', ')
  console.log(r.name,r.outcome,r.time+'s',r.score+' pts left',r.blocked.length+' blocked',paid)
}
for(const result of results){
  if(pressure&&result.outcome==='died')continue
  assert.equal(result.outcome,'completed',result.name+' '+result.outcome)
}
