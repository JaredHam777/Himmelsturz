import * as T from 'three'
import {loadout} from './loadout.js'
import {shops} from './shops.js'
import {makeEntry} from './entry.js'
import {createCrew} from './crew.js'
import {setRelay} from './relays.js'
import {createAudio} from './audio.js'

const cabinets=[]
for(const x of [-4.75,4.75])for(const z of [-4.75,4.75]){
  cabinets.push(new T.Box3().setFromCenterAndSize(new T.Vector3(x,1.15,z),new T.Vector3(1.85,2.3,1.85)))
}
const V = (x,z) => new T.Vector3(x,0,z)
const clamp = T.MathUtils.clamp
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)
function walkable(x,z){
  const a = Math.abs(x), b = Math.abs(z)
  return x*x+z*z > 3.24**2 && (
    (a < 5.69 && b < 5.69 && Math.min(a,b)<3.55) ||
    (a < 1.18 && b < 37) ||
    (a < 10 && b < 1.18))
}
function moveOnDeck(p,dx,dz){
  if(walkable(p.x+dx,p.z+dz)){ p.x+=dx; p.z+=dz; return }
  if(walkable(p.x+dx,p.z)) p.x+=dx
  if(walkable(p.x,p.z+dz)) p.z+=dz
}

// Four bridge entrances alternating with the corners around the tower.
// The octagon's edges stay outside the circular collision boundary.
const ring = [[0,4],[3.45,3.45],[4,0],[3.45,-3.45],[0,-4],[-3.45,-3.45],[-4,0],[-3.45,3.45]].map(([x,z])=>V(x,z))
const edgeLength=distance(ring[0],ring[1])
function clear(a,b){
  const n = Math.ceil(distance(a,b)*5)
  for(let i=1;i<n;i++){
    if(!walkable(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false
  }
  return true
}
function routesTo(player){
  const costs = ring.map(p=>clear(p,player)?distance(p,player):Infinity)
  for(let pass=0;pass<4;pass++){
    for(let i=0;i<8;i++) costs[i]=Math.min(costs[i],edgeLength+costs[(i+7)%8],edgeLength+costs[(i+1)%8])
  }
  return costs
}
function waypoint(p,player,costs){
  if(clear(p,player))return player
  let target=player, best=Infinity
  for(let i=0;i<8;i++){
    const d=distance(p,ring[i])
    if(d>.14 && d+costs[i]<best && clear(p,ring[i])){
      best=d+costs[i]
      target=ring[i]
    }
  }
  return target
}

// Each lift stops on two decks. Keep the side unchanged in either direction.
const decks={
  hall:{
    name:'Resonance Hall',level:1,
    spawns:[[-.72,7],[.72,-7],[9,0],[-9,0],[.74,14],[-.74,-14],[-.68,23],[.68,-23],[0,34],[0,-34]],
    arrival:side=>[8.6*side,0]
  },
  engine:{
    name:'Engine Room',level:0,bounds:[-2.6,2.6,12],
    control:V(0,-12.4),spawns:[[-1.9,-11],[1.9,11],[-1.9,11],[1.9,-11]],
    arrival:side=>[1.65*side,11]
  },
  bridge:{
    name:'Command Bridge',level:3,bounds:[-4,4,7],
    control:V(0,-7.45),spawns:[[-3.8,-6.85],[3.8,6.85],[-3.8,6.85],[3.8,-6.85]],
    arrival:side=>[3*side,6]
  },
  lounge:{
    name:'Observation Lounge',level:2,bounds:[-2.8,3.8,13.5],
    spawns:[[-1.8,-13],[2,13],[-1.8,13],[2,-13]],
    arrival:side=>[2.6,10*side]
  }
}
for(const deck of Object.values(decks))deck.panels=[]
function connect(side,from,fromPoint,to,toPoint){
  const label=side<0?'PORT':'STARBOARD'
  decks[from].panels.push({side,label,to,point:fromPoint,costs:from==='hall'?routesTo(fromPoint):null})
  decks[to].panels.push({side,label,to:from,point:toPoint})
}
connect(-1,'hall',V(-10,0),'engine',V(-1.65,12.4))
connect(1,'hall',V(10,0),'lounge',V(4.15,10))
connect(-1,'lounge',V(4.15,-10),'bridge',V(-3,7.45))
connect(1,'engine',V(1.65,12.4),'bridge',V(3,7.45))
const liftDuration=2.4
const arrows=['↑','↗','→','↘','↓','↙','←','↖']

export function game(scene,camera,canvas,el,{audio=createAudio(),switchRelay=setRelay,getSensitivity=()=>1,onWave=()=>{}}={}){
  const keys=new Set(), pool=[], enemies=[], fallen=[]
  const objective=el('objective'), powered=new Set()
  const lift=el('lift'), pursuit=[]
  let deck='hall', enginesRunning=false, courseLocked=false
  let ride=null, moving=false, lastPulse=-Infinity
  let message, messageUntil, nextGrowl
  let firing=false, beaconSent=false, beaconWave=0
  const play=el('play'), title=el('title'), overlay=el('overlay')
  const aim=el('aim'), status=el('status'), flash=el('flash')
  const ammoDisplay=el('ammo'), feedback=el('feedback')
  const entry=makeEntry(scene)
  let kit=loadout(), ads=0, aiming=false, feedbackUntil=0, kills=0, criticals=0
  const notice=el('notice')
  let noticeUntil=0
  function announce(title,detail,seconds=3){
    notice.textContent=title+'\n'+detail
    notice.hidden=false
    noticeUntil=clock+seconds
  }
  function nearbyShop(){
    return shops.find(s=>s.deck===deck&&distance(pos,s)<2.35)
  }
  function purchase(shop,refill){
    const [cost,msg]=kit.buy(shop,score,refill)
    score-=cost
    if(cost){audio.relay(false);lastPulse=-Infinity}
    if(msg)hint(msg,1.5)
    else messageUntil=0
    showAmmo()
  }
  const pos=camera.position
  let state='survey', yaw, pitch, clock=0, steps, wave, health, score
  let cooldown, invulnerable, breakTime, glow, remaining, spawnTime, serial
  function rechargeGun(){
    if(kit.reload())audio.reload()
    else if(!kit.item.reserve&&!kit.item.ammo)hint('Empty  ·  Q swap or F at a wall for ammo')
  }
  function showAmmo(){
    const {model,item}=kit
    const readout=kit.busy?'RELOADING '+Math.floor(100*kit.progress)+'%':item.ammo+' / '+item.reserve
    const label=model.name.toUpperCase()+'  '+readout+(powered.size===2?'  ×2':'')
    if(ammoDisplay.textContent!==label)ammoDisplay.textContent=label
    ammoDisplay.style.color=kit.busy||item.ammo<3?'#ffb85b':powered.size===2?'#8cffe6':'#f2e9ff'
  }
  function clearMarker(){
    aim.style.background='white'
    aim.style.boxShadow=''
  }
  function hitMarker(defeats,critical,earned){
    audio.hit()
    if(defeats)audio.defeat()
    const color=critical?'#ffe16a':defeats?'#88ffe5':'#ffbf67'
    aim.style.background=color
    aim.style.boxShadow=[-1,1].flatMap(x=>[-1,1].flatMap(y=>[9,11,13].map(r=>x*r+'px '+y*r+'px 0 '+color))).join(',')
    feedback.hidden=false
    feedback.style.color=color
    feedback.textContent=(critical?'HEADSHOT  ·  ':'')+(defeats?'+'+earned+' PTS · DEFEATED':'HIT')
    feedbackUntil=clock+(defeats ? .84 : .4)
  }
  const direction=new T.Vector3()
  function relative(p){
    const dx=p.x-pos.x, dz=p.z-pos.z
    return [dx*Math.cos(yaw)-dz*Math.sin(yaw),-dx*Math.sin(yaw)-dz*Math.cos(yaw)]
  }
  function hint(msg,duration=2.2){
    message=msg
    messageUntil=clock+duration
  }
  function move(p,dx,dz){
    if(deck==='hall')return moveOnDeck(p,dx,dz)
    const [left,right,end]=decks[deck].bounds
    p.x=clamp(p.x+dx,left,right)
    p.z=clamp(p.z+dz,-end,end)
  }
  function depart(panel){
    const facing=deck==='hall'?-panel.side*Math.PI/2:deck==='lounge'?-Math.PI/2:Math.PI
    const turn=Math.atan2(Math.sin(yaw-facing),Math.cos(yaw-facing))
    ride={side:panel.side,from:deck,to:panel.to,elapsed:0,x:0,turn:0,pitch:0,
      label:decks[panel.to].name,facing,startTurn:turn,startPitch:pitch,beaconWave}
    lift.textContent=panel.label+'  /  '+decks[panel.to].name
    lift.hidden=false
    audio.lift(decks[ride.to].level>decks[deck].level)
    hideSpark()
    keys.clear()
    moving=false
    messageUntil=0
    lastPulse=-Infinity
    glow=cooldown=0
  }
  function rideLift(dt){
    const reverse=keys.has('KeyS')
    const speed=reverse?-1:keys.has('KeyW')?1.4:1
    ride.elapsed=clamp(ride.elapsed+dt*speed,0,liftDuration)
    ride.x=clamp(ride.x+(Number(keys.has('KeyD'))-Number(keys.has('KeyA')))*dt*2,-.53,.53)
    const align=1-T.MathUtils.smoothstep(ride.elapsed,0,.4)
    const next=ride.elapsed>=liftDuration/2?ride.to:ride.from
    if(deck!==next){
      deck=next
      audio.deck(deck)
      // Only a complete wave on this deck powers the distress transmitter.
      beaconWave=deck===ride.from?ride.beaconWave:deck==='lounge'&&courseLocked?wave+1:0
      // Requeue active pursuers ahead of unused spawns, retaining their damage.
      for(const enemy of enemies)pursuit.push(enemy.hp)
      remaining+=enemies.length
      enemies.length=fallen.length=0
      for(const body of pool){entry.remove(body);scene.remove(body)}
      spawnTime=1.55
    }
    const [x,z]=decks[deck].arrival(ride.side)
    const front=deck===ride.from?ride.facing:Math.atan2(x,z)
    yaw=front+ride.turn+align*ride.startTurn
    pitch=ride.pitch+align*ride.startPitch
    pos.set(x+Math.cos(front)*ride.x,1.66,z-Math.sin(front)*ride.x)
    camera.rotation.set(pitch,yaw,0,'YXZ')
    if(ride.elapsed>=liftDuration||ride.elapsed<=0){
      if(reverse){yaw=front+Math.PI;pitch=0;camera.rotation.set(0,yaw,0,'YXZ')}
      ride=null
      lift.hidden=true
      ammoDisplay.hidden=aim.hidden=status.hidden=objective.hidden=false
      showAmmo()
      audio.arrive()
      updateObjective()
    }
  }
  function nearestLift(){
    const [port,starboard]=decks[deck].panels
    return distance(pos,port.point)<=distance(pos,starboard.point)?port:starboard
  }
  function interact(){
    const shop=nearbyShop()
    if(shop){purchase(shop,false);return}
    const {control}=decks[deck]
    if(control && distance(pos,control)<=2){
      if(deck==='engine'){
        if(enginesRunning){hint('Engines already running');return}
        enginesRunning=true
        audio.engine()
        score+=250
        announce('ENGINES ONLINE  ·  +250 PTS','Propulsion restored   /   Next stop: Command Bridge')
        hint('Engines running  ·  Take the starboard lift to the bridge')
      }else{
        if(!enginesRunning){hint('Helm offline  ·  Start the engines first');return}
        if(courseLocked){hint('Course already locked');return}
        courseLocked=true
        audio.course()
        score+=250
        announce('COURSE LOCKED  ·  +250 PTS','Transmitter armed   /   Defend the lounge for a full wave',4)
        hint('Course locked  ·  Take the port lift to the lounge')
      }
      return
    }
    const panel=nearestLift()
    if(distance(pos,panel.point)>2){hint('Move within 2 m of the controls');return}
    if(powered.size===2){depart(panel);return}
    if(powered.has(panel.side)){hint(panel.label+' relay already online');return}
    if(score<200){hint('Need '+(200-score)+' more pts to restore this relay');return}
    score-=200
    powered.add(panel.side)
    switchRelay(panel.side,true)
    audio.relay(powered.size===2)
    if(powered.size===2){
      health=100
      kit.resupply()
      showAmmo()
      announce('POWER RESTORED','Double damage   /   Health and reserves restored')
      hint('Both relays online  ·  Damage ×2  ·  Health restored')
    }else hint(panel.label+' relay online  ·  −200 pts')
  }
  function directions(point,costs){
    const route=costs?waypoint(pos,point,costs):point
    const [right,forward]=relative(route)
    const arrow=arrows[(8+Math.round(Math.atan2(right,forward)*4/Math.PI))%8]
    return arrow+'  '+Math.ceil(distance(pos,point))+' m'
  }
  function objectiveText(){
    if(clock<messageUntil)return message
    const shop=nearbyShop()
    if(shop)return kit.prompt(shop)
    const {panels,control}=decks[deck]
    const near=nearestLift()
    if(powered.size<2){
      const relay=powered.has(near.side)?panels.find(p=>p!==near):near
      const label='LIFT RELAY '+powered.size+'/2  ·  '+relay.label+'  '
      return label+(distance(pos,relay.point)<=2?'[E] Restore for 200 pts':directions(relay.point,relay.costs)+'  ·  200 pts')
    }
    const target=!enginesRunning?'engine':!courseLocked?'bridge':!beaconSent?'lounge':null
    const localLift=distance(pos,near.point)<=2?'  ·  [E] '+decks[near.to].name:''
    if(deck===target){
      if(deck==='lounge')return wave<beaconWave?'BEACON  ·  Finish wave '+wave+' then defend the lounge for wave '+beaconWave:'TRANSMITTING  ·  Stay in lounge  /  '+(remaining+enemies.length)+' remaining'
      const action=deck==='engine'?'Start engines':'Lock course'
      if(distance(pos,control)<=2)return '[E] '+action
      return action+'  '+directions(control)+localLift
    }
    // Opposite decks are two rides apart, so either lift works in that case.
    const next=panels.find(p=>p.to===target)??near
    const goal=target&&next.to!==target?decks[target].name+' via ':''
    if(!target)return 'MISSION COMPLETE  ·  Endless survival  /  Esc for debrief'+localLift
    if(next===near&&localLift)return goal+next.label+' LIFT'+localLift
    return goal+next.label+' LIFT  ·  '+decks[next.to].name+'  '+directions(next.point,next.costs)+localLift
  }
  function updateObjective(){
    objective.textContent=objectiveText()
  }
  function hideSpark(){
    aiming=false
    ads=0
    notice.hidden=true
    feedback.hidden=ammoDisplay.hidden=true
    feedbackUntil=0
    clearMarker()
    firing=false
    flash.style.opacity='0'
    aim.hidden=status.hidden=objective.hidden=true
  }
  function reset(){
    if(state==='playing')audio.pause()
    state='survey'
    if(ride)lift.hidden=true
    ride=null
    if(deck!=='hall')audio.deck('hall')
    deck='hall'
    moving=enginesRunning=courseLocked=beaconSent=false
    beaconWave=0
    clock=0
    kit=loadout()
    noticeUntil=kills=criticals=0
    lastPulse=-Infinity
    pursuit.length=0
    keys.clear()
    for(const body of pool){entry.remove(body);scene.remove(body)}
    enemies.length=fallen.length=0
    for(const side of powered)switchRelay(side,false)
    powered.clear()
    messageUntil=0
    nextGrowl=1.1
    hideSpark()
    play.textContent='Enter hall'
  }
  function spawn(x,z,emerging=true){
    const index=pool.findIndex(body=>!body.parent)
    const body=index<0?createCrew(pool.length):pool[index]
    if(index<0)pool.push(body)
    body.position.set(x,0,z)
    body.rotation.set(0,Math.atan2(pos.x-x,pos.z-z),0)
    scene.add(body)
    if(emerging){
      entry.begin(body)
      audio.breach?.(...relative(body.position))
    }
    enemies.push({body,emerging,phase:serial++*1.7,hp:pursuit.shift()??(2+Math.floor((wave-1)/4)),stun:0})
  }
  function nextWave(){
    wave++
    onWave(wave)
    audio.wave()
    remaining=3+wave*2
    spawnTime=0
    breakTime=0
    if(wave===1){
      spawn(0,15.5,false)
      remaining--
      spawnTime=1.28
    }
  }
  function spawnNext(){
    // Rotate between nearby entrances. Keep the approach readable before
    // introducing threats from behind, and never spawn on another actor.
    const choices=[]
    for(const [x,z] of decks[deck].spawns){
      const range=Math.hypot(pos.x-x,pos.z-z)
      if(range<7.5)continue
      const occupied=enemies.some(({body})=>Math.hypot(body.position.x-x,body.position.z-z)<1.3)
      if(occupied)continue
      const rear=relative({x,z})[1]<0
      choices.push({x,z,cost:range+(rear?22:0)})
    }
    if(!choices.length)return
    choices.sort((a,b)=>a.cost-b.cost)
    const {x,z}=choices[serial%Math.min(choices.length,wave===1?2:3)]
    spawn(x,z)
    remaining--
    spawnTime=Math.max(.48,1.18-wave*.07)
  }
  let lockTime=0
  function begin(){
    lockTime=performance.now()
    if(state!=='paused'){
      reset()
      pos.set(0,1.66,24)
      camera.fov=67
      camera.updateProjectionMatrix()
      camera.rotation.set(0,0,0,'YXZ')
      yaw=pitch=clock=steps=wave=score=serial=cooldown=invulnerable=glow=0
      health=100
      nextWave()
    }
    state='playing'
    audio.deck(deck)
    overlay.hidden=true
    if(ride){lift.hidden=false;return}
    ammoDisplay.hidden=aim.hidden=status.hidden=objective.hidden=false
    showAmmo()
    updateObjective()
  }
  function pause(){
    if(state!=='playing')return
    state='paused'
    if(ride)lift.hidden=true
    keys.clear()
    audio.pause()
    hideSpark()
    overlay.hidden=false
    if(beaconSent)title.textContent='Chapter complete  /  '+kills+' defeated  /  '+criticals+' headshots  /  Wave '+wave
    else title.textContent='Paused  /  Wave '+wave+'  /  '+score+' pts  ·  Cameras reset run'
    play.textContent='Resume'
  }
  function lose(){
    state='dead'
    keys.clear()
    audio.end()
    hideSpark()
    overlay.hidden=false
    title.textContent=(beaconSent?'Beacon sent':'Signal lost')+'  /  Wave '+wave+'  /  '+score+' pts'
    play.textContent='Try again'
    document.exitPointerLock()
  }
  play.onclick=async()=>{
    try {
      audio.start()
      await canvas.requestPointerLock()
    } catch {
      audio.pause()
      title.textContent='Mouse capture unavailable  ·  Click to retry'
    }
  }
  document.addEventListener('pointerlockchange',()=>{
    if(document.pointerLockElement===canvas)begin()
    else pause()
  })
  document.addEventListener('pointerlockerror',()=>{
    audio.pause()
    title.textContent='Mouse capture unavailable  ·  Click to retry'
  })
  addEventListener('blur',()=>{
    if(state==='playing'){pause(); document.exitPointerLock()}
  })
  addEventListener('keydown',e=>{
    if(state!=='playing')return
    if(e.code==='Escape'){pause();document.exitPointerLock();return}
    if(ride){keys.add(e.code);return}
    if(e.code==='KeyF'&&!e.repeat){const shop=nearbyShop();if(shop)purchase(shop,true);return}
    if(e.code==='KeyQ'&&!e.repeat){
      if(kit.swap()){lastPulse=-Infinity;showAmmo();audio.reload();if(!kit.item.ammo)kit.reload()}
      else hint('Buy a second gun at a chalk outline or the mystery box')
      return
    }
    if(e.code==='KeyR'&&!e.repeat){rechargeGun();return}
    if(e.code==='KeyE'&&!e.repeat){interact();return}
    keys.add(e.code)
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  addEventListener('mousemove',e=>{
    if(state!=='playing'||(ride&&ride.elapsed<.5))return
    // A cursor warp on lock can arrive as a full desktop-sized movement.
    if(e.isTrusted&&performance.now()-lockTime<160&&Math.hypot(e.movementX,e.movementY)>120)return
    const sensitivity=.002*getSensitivity()*(1-.42*ads)
    if(ride){
      ride.turn=clamp(ride.turn-e.movementX*sensitivity,-1.12,1.12)
      ride.pitch=clamp(ride.pitch-e.movementY*sensitivity,-.92,.92)
      return
    }
    yaw-=e.movementX*sensitivity
    pitch=clamp(pitch-e.movementY*sensitivity,-1.43,1.43)
    camera.rotation.set(pitch,yaw,0,'YXZ')
  })
  addEventListener('mousedown',e=>{
    if(state!=='playing'||ride)return
    if(e.button===2){aiming=true;return}
    if(e.button!==0)return
    firing=true
    if(cooldown<=0)fireShot()
  })
  addEventListener('mouseup',e=>{if(e.button===0)firing=false;if(e.button===2)aiming=false})
  function fireShot(){
    if(kit.busy)return
    if(!kit.item.ammo){if(kit.item.reserve)rechargeGun();return}
    kit.item.ammo--
    if(!kit.item.ammo)rechargeGun()
    lastPulse=clock
    cooldown=kit.model.interval
    audio.pulse(powered.size===2,kit.model.kind)
    camera.getWorldDirection(direction)
    // Keep damage visible even when the player is holding the attack button.
    if(glow<.09){
      glow=.09
      flash.style.color=powered.size===2?'#85ffdf':'#ffd29a'
    }
    // Sort visible actor intersections so feedback belongs to the front actor.
    const ray=new T.Ray(pos,direction)
    const flat=direction.clone().setY(0).normalize()
    const nearCore=pos.clone().setY(0).addScaledVector(flat,Math.max(0,-pos.dot(flat)))
    const blocked=deck==='hall' && nearCore.length()<2.92
    let closest=null,critical=false
    const contact=new T.Vector3()
    let limit=Infinity
    if(deck==='hall')for(const box of cabinets){
      if(ray.intersectBox(box,contact))limit=Math.min(limit,pos.distanceTo(contact))
    }
    for(const enemy of enemies){
      const p=enemy.body.position
      if(enemy.emerging||(blocked&&p.dot(flat)>0)||distance(p,pos)>limit)continue
      const skull=enemy.body.getObjectByName('skull')
      const head=skull.localToWorld(new T.Vector3(0,.14,0))
      const crit=ray.distanceSqToPoint(head)<.155**2
      const low=p.clone().setY(.36),high=p.clone().setY(1.23)
      if(!crit&&ray.distanceSqToSegment(low,high)>.38**2)continue
      closest=enemy
      limit=distance(p,pos)
      critical=crit
    }
    if(!closest)return
    closest.stun=.22
    closest.hp-=kit.model.damage*(critical?2:1)*(powered.size===2?2:1)
    const dead=closest.hp<=0
    const earned=dead?(critical?150:100):0
    if(dead){
      score+=earned
      kills++
      if(critical)criticals++
      fallen.push({body:closest.body,death:clock})
      enemies.splice(enemies.indexOf(closest),1)
    }else closest.body.userData.flinch()
    hitMarker(dead,critical,earned)
  }

  function update(dt){
    if(state!=='playing')return
    if(ride){rideLift(dt);return}
    clock+=dt
    invulnerable-=dt
    cooldown-=dt
    glow=Math.max(0,glow-dt*1.5)
    flash.style.opacity=String(glow)
    kit.tick(dt)
    if(clock>=noticeUntil)notice.hidden=true
    ads=T.MathUtils.damp(ads,aiming&&!kit.busy?1:0,18,dt)
    camera.fov=67-24*ads
    camera.updateProjectionMatrix()
    if(cooldown<=0){
      clearMarker()
      if(firing)fireShot()
    }
    if(!feedback.hidden&&clock>=feedbackUntil)feedback.hidden=true
    showAmmo()
    const right=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))
    const forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))
    const sprint=!aiming&&(keys.has('ShiftLeft')||keys.has('ShiftRight'))
    const stride=dt*(sprint?7:4.5)/Math.max(1,Math.hypot(right,forward))
    const oldX=pos.x, oldZ=pos.z
    move(pos,(Math.cos(yaw)*right-Math.sin(yaw)*forward)*stride,
      (-Math.sin(yaw)*right-Math.cos(yaw)*forward)*stride)
    // Crossing a powered threshold keeps forward motion through the passage.
    if(powered.size===2&&forward>0){
      const panel=nearestLift()
      const [lateral,ahead]=relative(panel.point)
      if(Math.abs(lateral)<.48&&ahead>0&&ahead<.7){
        depart(panel)
        keys.add('KeyW')
        return
      }
    }
    const travelled=Math.hypot(pos.x-oldX,pos.z-oldZ)
    moving=travelled>0
    const oldSteps=steps
    steps+=travelled*(sprint?2.12:2.5)
    if(Math.floor(steps/Math.PI)!==Math.floor(oldSteps/Math.PI))audio.step(deck==='lounge'||deck==='bridge',sprint)
    pos.y=1.66+(sprint ? .035 : .024)*(1-ads)*Math.sin(steps)
    if(remaining>0 && (spawnTime-=dt)<=0 && enemies.length<14)spawnNext()
    for(let i=fallen.length-1;i>=0;i--){
      const {body,death}=fallen[i]
      const progress=(clock-death)/.7
      body.userData.collapse(Math.min(1,progress))
      if(progress>=1){scene.remove(body);fallen.splice(i,1)}
    }
    const costs=deck==='hall'?routesTo(pos):null
    let nearest=16, growler
    for(const enemy of enemies){
      const {body,phase}=enemy,p=body.position
      if(enemy.emerging){enemy.emerging=!entry.update(body,dt);continue}
      const range=distance(p,pos)
      if(range<nearest){nearest=range;growler=p}
      const target=costs?waypoint(p,pos,costs):pos
      const angle=Math.atan2(target.x-p.x,target.z-p.z)
      body.rotation.y=angle
      enemy.stun-=dt
      const speed=enemy.stun>0?0:Math.min(3.6,1.48+wave*.16+.16*Math.cos(phase))
      body.userData.animate(clock+phase,speed)
      if(distance(p,pos)>.86){
        move(p,Math.sin(angle)*dt*speed,Math.cos(angle)*dt*speed)
      } else if(invulnerable<=0 && speed){
        health-=20
        audio.hurt()
        glow=.86
        flash.style.color='#ff2012'
        invulnerable=1.05
        if(health<=0){lose();return}
      }
      for(const other of enemies){
        const q=other.body.position,d=distance(p,q)
        if(other===enemy||other.emerging||d>=.62)continue
        const push=Math.min(dt*1.3,(.62-d)*.5)
        move(p,d?push*(p.x-q.x)/d:push,d?push*(p.z-q.z)/d:0)
      }
    }
    if(growler&&clock>=nextGrowl){
      audio.crew(...relative(growler))
      nextGrowl=clock+3.6+.9*Math.sin(clock)
    }
    if(!remaining&&!enemies.length){
      if(!breakTime){
        breakTime=4
        health=Math.min(100,health+30)
        if(!kit.item.ammo&&!kit.item.reserve)hint('Out of ammo  ·  F at any chalk wall',3)
        if(deck==='lounge'&&courseLocked&&!beaconSent&&wave===beaconWave){
          beaconSent=true
          audio.beacon()
          score+=1000
          kit.resupply()
          breakTime=10
          announce('MISSION COMPLETE  ·  +1,000 PTS','Beacon received   /   Resupplied   /   Endless survival begins in 10s',8)
          hint('Distress beacon sent  ·  End of chapter 1  /  Esc for debrief',8)
        }
      }
      if((breakTime-=dt)<=0)nextWave()
    }
    updateObjective()
    status.textContent='WAVE '+wave+'   /   '+health+' HP   /   '+score+' PTS'+
      (breakTime>0?'   ·   NEXT WAVE IN '+Math.ceil(breakTime):'   ·   '+(remaining+enemies.length)+' LEFT')+(beaconSent?'   ·   BEACON SENT':'')
  }
  return {
    get passage(){return ride},
    get offer(){return kit.offer},
    get active(){return state==='playing'},
    get lounge(){return deck==='lounge'},
    get deck(){return deck},
    get enginesRunning(){return enginesRunning},
    get courseLocked(){return courseLocked},
    get beaconSent(){return beaconSent},
    get inRun(){return state!=='survey'},
    get equipment(){
      return {
        boosted:powered.size===2,moving:moving&&state==='playing',pulseAge:clock-lastPulse,time:clock,
        ammo:kit.item.ammo,reserve:kit.item.reserve,gunId:kit.item.id,capacity:kit.model.capacity,ads,reloadProgress:kit.progress,reloading:kit.busy
      }
    },
    reset,update
  }
}
