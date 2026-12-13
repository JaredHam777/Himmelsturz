import * as T from 'three'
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
const starterCapacity=8, boostedCapacity=18, reloadTime=1.2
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
  let capacity=starterCapacity, ammo=capacity, recharge=0, feedbackUntil=0
  const pos=camera.position
  let state='survey', yaw, pitch, clock=0, steps, wave, health, score
  let cooldown, invulnerable, breakTime, glow, remaining, spawnTime, serial
  // Reuse one branching electrical arc for all Spark Gun flashes.
  const arcGeometry=new T.BufferGeometry()
  const vertices=new T.BufferAttribute(new Float32Array(3*2*(21+11)),3)
  arcGeometry.setAttribute('position',vertices)
  const arc=new T.LineSegments(arcGeometry,new T.LineBasicMaterial({
    color:0xeac3ff,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }))
  arc.frustumCulled=false
  arc.visible=false
  function drawArc(range,hit){
    const origin=new T.Vector3(.19,-.13,-.47).applyQuaternion(camera.quaternion).add(pos)
    const end=pos.clone().addScaledVector(direction,range)
    const point=new T.Vector3()
    let index=0
    const add=p=>vertices.setXYZ(index++,p.x,p.y,p.z)
    for(let i=1;i<=21;i++){
      add(i===1?origin:point)
      const u=i/21
      point.lerpVectors(origin,end,u*u)
      if(i<21)point.addScaledVector(new T.Vector3().randomDirection(),.016+u*.083)
      add(point)
    }
    if(hit)for(let i=0;i<11;i++){
      add(end)
      add(point.randomDirection().multiplyScalar(.1+.35*Math.random()).add(end))
    }
    arcGeometry.setDrawRange(0,index)
    vertices.needsUpdate=true
    arc.visible=true
  }
  function rechargeGun(){
    if(recharge>0||ammo===capacity)return
    recharge=reloadTime
    audio.reload()
  }
  function showAmmo(){
    const action=powered.size===2?'RECHARGING':'RELOADING'
    const readout=recharge>0?action+'  '+Math.floor(100*(1-recharge/reloadTime))+'%':ammo+' / '+capacity
    const label=powered.size===2?'SPARK GUN  '+readout+'  ×2':'SERVICE PISTOL  '+readout
    if(ammoDisplay.textContent!==label)ammoDisplay.textContent=label
    ammoDisplay.style.color=recharge>0||ammo<=4?'#ffb85b':powered.size===2?'#8cffe6':'#f2e9ff'
  }
  function clearMarker(){
    aim.style.background='white'
    aim.style.boxShadow=''
  }
  function hitMarker(defeats){
    audio.hit()
    if(defeats)audio.defeat()
    const color=defeats?'#88ffe5':'#ffbf67'
    aim.style.background=color
    aim.style.boxShadow=[-1,1].flatMap(x=>[-1,1].flatMap(y=>[9,11,13].map(r=>x*r+'px '+y*r+'px 0 '+color))).join(',')
    feedback.hidden=false
    feedback.style.color=color
    feedback.textContent=defeats?'+'+defeats*100+' PTS · DEFEATED':'HIT'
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
    ride={side:panel.side,to:panel.to,elapsed:0}
    lift.textContent=panel.label+'  /  '+decks[panel.to].name
    lift.style.animationPlayState='paused'
    lift.style.animationDelay='0s'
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
    ride.elapsed+=dt
    // Scrub the CSS fade with simulation time so Escape freezes it exactly.
    lift.style.animationDelay=-ride.elapsed+'s'
    if(ride.elapsed>=liftDuration/2 && deck!==ride.to){
      deck=ride.to
      audio.deck(deck)
      // Only a complete wave on this deck powers the distress transmitter.
      beaconWave=deck==='lounge'&&courseLocked?wave+1:0
      // Requeue active pursuers ahead of unused spawns, retaining their damage.
      for(const enemy of enemies)pursuit.push(enemy.hp)
      remaining+=enemies.length
      enemies.length=fallen.length=0
      for(const body of pool)scene.remove(body)
      spawnTime=1
      const [x,z]=decks[deck].arrival(ride.side)
      pos.set(x,1.66,z)
      yaw=Math.atan2(pos.x,pos.z)
      pitch=steps=0
      camera.rotation.set(0,yaw,0,'YXZ')
    }
    if(ride.elapsed>=liftDuration){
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
    const {control}=decks[deck]
    if(control && distance(pos,control)<=2){
      if(deck==='engine'){
        if(enginesRunning){hint('Engines already running');return}
        enginesRunning=true
        audio.engine()
        hint('Engines running  ·  Take the starboard lift to the bridge')
      }else{
        if(!enginesRunning){hint('Helm offline  ·  Start the engines first');return}
        if(courseLocked){hint('Course already locked');return}
        courseLocked=true
        audio.course()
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
      capacity=ammo=boostedCapacity
      recharge=0
      lastPulse=-Infinity
      showAmmo()
      arc.material.color.setHex(0x85ffdf)
      hint('Both relays online  ·  Spark Gun ×2  ·  Health restored')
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
      if(deck==='lounge')return 'BEACON  ·  Hold lounge through wave '+beaconWave+localLift
      const action=deck==='engine'?'Start engines':'Lock course'
      if(distance(pos,control)<=2)return '[E] '+action
      return action+'  '+directions(control)+localLift
    }
    // Opposite decks are two rides apart, so either lift works in that case.
    const next=panels.find(p=>p.to===target)??near
    const goal=target&&next.to!==target?decks[target].name+' via ':''
    if(next===near&&localLift)return goal+next.label+' LIFT'+localLift
    return goal+next.label+' LIFT  ·  '+decks[next.to].name+'  '+directions(next.point,next.costs)+localLift
  }
  function updateObjective(){
    objective.textContent=objectiveText()
  }
  function hideSpark(){
    arc.visible=false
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
    capacity=starterCapacity
    ammo=capacity
    recharge=0
    lastPulse=-Infinity
    pursuit.length=0
    keys.clear()
    for(const body of pool)scene.remove(body)
    enemies.length=fallen.length=0
    for(const side of powered)switchRelay(side,false)
    powered.clear()
    messageUntil=0
    nextGrowl=1.1
    arc.material.color.setHex(0xeac3ff)
    scene.remove(arc)
    hideSpark()
    play.textContent='Enter hall'
  }
  function spawn(x,z){
    const index=pool.findIndex(body=>!body.parent)
    const body=index<0?createCrew(pool.length):pool[index]
    if(index<0)pool.push(body)
    body.position.set(x,0,z)
    body.rotation.set(0,0,0)
    scene.add(body)
    enemies.push({body,phase:serial++*1.7,hp:pursuit.shift()??(2+Math.floor((wave-1)/4)),stun:0})
  }
  function nextWave(){
    wave++
    onWave(wave)
    audio.wave()
    remaining=3+wave*2
    spawnTime=0
    breakTime=0
    if(wave===1){
      spawn(0,15.5)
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
      const rear=wave===1&&relative({x,z})[1]<0
      choices.push({x,z,cost:range+(rear?22:0)})
    }
    if(!choices.length)return
    choices.sort((a,b)=>a.cost-b.cost)
    const {x,z}=choices[serial%Math.min(choices.length,wave===1?2:3)]
    spawn(x,z)
    remaining--
    spawnTime=Math.max(.48,1.18-wave*.07)
  }
  function begin(){
    if(state!=='paused'){
      reset()
      pos.set(0,1.66,24)
      camera.fov=67
      camera.updateProjectionMatrix()
      camera.rotation.set(0,0,0,'YXZ')
      yaw=pitch=clock=steps=wave=score=serial=cooldown=invulnerable=glow=0
      health=100
      scene.add(arc)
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
    title.textContent='Paused  /  Wave '+wave+'  /  '+score+' pts  ·  Cameras reset run'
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
    if(ride)return
    if(e.code==='KeyR'&&!e.repeat){rechargeGun();return}
    if(e.code==='KeyE'&&!e.repeat){interact();return}
    keys.add(e.code)
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  addEventListener('mousemove',e=>{
    if(state!=='playing'||ride)return
    const sensitivity=.002*getSensitivity()
    yaw-=e.movementX*sensitivity
    pitch=clamp(pitch-e.movementY*sensitivity,-1.43,1.43)
    camera.rotation.set(pitch,yaw,0,'YXZ')
  })
  addEventListener('mousedown',e=>{
    if(state!=='playing'||ride||e.button!==0)return
    firing=true
    if(cooldown<=0)fireShot()
  })
  addEventListener('mouseup',e=>{if(e.button===0)firing=false})
  function fireShot(){
    if(recharge>0||!ammo)return
    ammo--
    if(!ammo)rechargeGun()
    lastPulse=clock
    cooldown=.27
    audio.pulse(powered.size===2)
    camera.getWorldDirection(direction)
    // Keep damage visible even when the player is holding the attack button.
    if(glow<.09){
      glow=.09
      flash.style.color=powered.size===2?'#85ffdf':'#ffd29a'
    }
    // The spark jumps through aligned crew, stopping at the tower or cabinets.
    const ray=new T.Ray(pos,direction)
    const flat=direction.clone().setY(0).normalize()
    const nearCore=pos.clone().setY(0).addScaledVector(flat,Math.max(0,-pos.dot(flat)))
    const blocked=deck==='hall' && nearCore.length()<2.92
    let hit=false, defeats=0, range=Infinity
    const contact=new T.Vector3()
    let limit=Infinity
    if(deck==='hall')for(const box of cabinets){
      if(ray.intersectBox(box,contact))limit=Math.min(limit,pos.distanceTo(contact))
    }
    for(let i=enemies.length-1;i>=0;i--){
      const enemy=enemies[i], p=enemy.body.position
      if((blocked && p.dot(flat)>0)||distance(p,pos)>limit)continue
      const center=p.clone()
      center.y=1.48
      const low=p.clone()
      low.y=.41
      if(ray.distanceSqToSegment(low,center)>.49**2)continue
      hit=true
      range=Math.min(range,Math.max(.45,center.sub(pos).dot(direction)-.22))
      enemy.stun=.22
      enemy.hp-=powered.size===2?2:1
      if(enemy.hp<=0){
        score+=100
        defeats++
        fallen.push({body:enemy.body,death:clock})
        enemies.splice(i,1)
      }else enemy.body.userData.flinch()
    }
    if(powered.size===2)drawArc(Math.min(limit,range,22),hit)
    if(hit)hitMarker(defeats)
  }

  function update(dt){
    if(state!=='playing')return
    if(ride){rideLift(dt);return}
    clock+=dt
    invulnerable-=dt
    cooldown-=dt
    glow=Math.max(0,glow-dt*1.5)
    flash.style.opacity=String(glow)
    if(recharge>0){
      recharge=Math.max(0,recharge-dt)
      if(recharge<1e-6){ammo=capacity;recharge=0}
    }
    if(cooldown<=0){
      clearMarker()
      if(firing)fireShot()
    }
    if(arc.visible){
      arc.material.opacity=Math.max(0,1-(clock-lastPulse)/.16)
      if(!arc.material.opacity)arc.visible=false
    }
    if(!feedback.hidden&&clock>=feedbackUntil)feedback.hidden=true
    showAmmo()
    const right=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))
    const forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))
    const sprint=keys.has('ShiftLeft')||keys.has('ShiftRight')
    const stride=dt*(sprint?7:4.5)/Math.max(1,Math.hypot(right,forward))
    const oldX=pos.x, oldZ=pos.z
    move(pos,(Math.cos(yaw)*right-Math.sin(yaw)*forward)*stride,
      (-Math.sin(yaw)*right-Math.cos(yaw)*forward)*stride)
    const travelled=Math.hypot(pos.x-oldX,pos.z-oldZ)
    moving=travelled>0
    const oldSteps=steps
    steps+=travelled*(sprint?2.12:2.5)
    if(Math.floor(steps/Math.PI)!==Math.floor(oldSteps/Math.PI))audio.step(deck==='lounge'||deck==='bridge',sprint)
    pos.y=1.66+(sprint ? .035 : .024)*Math.sin(steps)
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
        if(other===enemy||d>=.62)continue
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
        if(deck==='lounge'&&courseLocked&&!beaconSent&&wave===beaconWave){
          beaconSent=true
          audio.beacon()
          hint('Distress beacon sent  ·  Survive as long as you can',5)
        }
      }
      if((breakTime-=dt)<=0)nextWave()
    }
    updateObjective()
    status.textContent='WAVE '+wave+'   /   '+health+' HP   /   '+score+' PTS'+
      (breakTime>0?'   ·   NEXT WAVE IN '+Math.ceil(breakTime):'   ·   '+(remaining+enemies.length)+' LEFT')+(beaconSent?'   ·   BEACON SENT':'')
  }
  return {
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
        ammo,capacity,reloadProgress:1-recharge/reloadTime,reloading:recharge>0
      }
    },
    reset,update
  }
}
