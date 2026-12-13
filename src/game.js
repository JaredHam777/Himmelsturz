import * as T from 'three'
import {boomX,swingStart} from './rappel.js'
import {loadout} from './loadout.js'
import {shops} from './shops.js'
import {entryDuration,makeEntry} from './entry.js'
import {makeBlood} from './blood.js'
import {createCrew} from './crew.js'
import {createAudio} from './audio.js'
import {meleeContact,meleeRecovery} from './melee.js'
import {heights,stairs,inLift,liftDock,flight,altitude,roomAt,floorAfter,nextLanding,portals,world,navigation} from './world.js'

const clamp=T.MathUtils.clamp
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const strikeDuration=.42
const strikeRange=.86, strikeReach=1.08
const stock=shops.map(s=>({...s,...world(s.deck,s.x,s.gunId<0?1.55:1.8,s.z)}))
const controls={
  engine:world('engine',1.95,1.32,-5.6),radio:world('radio',-3.4,1.45,-2),
  lab:world('lab',3.4,1.5,-2),bridge:world('bridge',0,1.5,-7.45)
}
const spawns=[[0,7],[0,-7],[9,22],[-9,22],[.74,14],[-10,-10],[-.68,23],[9,-10],[0,28],[0,-10],
  [-11,16],[-12,-4],[10,-5],[12,17],[2,40],[-2,34],[2,-20],[-2,-14],[3,-40],[-3,-29]]
const arrows=['↑','↗','→','↘','↓','↙','←','↖']

export function game(scene,camera,canvas,el,{audio=createAudio(),applyFog,getSensitivity=()=>1,onWave=()=>{}}={}){
  const keys=new Set(),pool=[],enemies=[],fallen=[]
  const objective=el('objective'),nav=navigation(),blood=makeBlood(scene)
  const {open}=nav
  const decks={hall:nav,gallery:navigation('gallery'),roof:navigation('roof'),lower:navigation('lower')}
  let level='hall'
  for(const s of stairs)decks[s.id]=navigation(s.id)
  const lifts=[-1,1].map(dir=>({dir,id:'lift'+dir,...liftDock(dir)}))
  for(const lift of lifts)decks[lift.id]=navigation(lift.id)
  function resetLifts(){
    for(const lift of lifts){
      Object.assign(lift,{floor:'gallery',target:null,y:heights.gallery,open:1,dwell:0})
      decks.gallery.open.add(lift.id)
      decks.roof.open.delete(lift.id)
    }
  }
  resetLifts()
  const car=id=>lifts.find(l=>l.id===id)
  const floorY=(id,p)=>car(id)?.y??altitude(id,p)
  const aboard=(l,p)=>Math.abs(p.x-l.x)<.87&&(p.z-l.z)*l.dir> -1.2
  function dispatch(l,target){
    if(l.target||l.open<1||l.floor===target)return
    l.target=target
    decks[l.floor].open.delete(l.id)
    // Reserve the moving footprint for riders, close both landing entrances.
    function board(id,p){
      if(id!==l.floor||Math.abs(p.x-l.x)>.87)return id
      if(aboard(l,p))return l.id
      const edge=l.floor==='gallery'?1.15:1.65
      if((p.z-6)*l.dir>16+edge)p.z=6+l.dir*(16+edge)
      return id
    }
    level=board(level,pos)
    for(const e of enemies)e.level=board(e.level,e.body.position)
    if(distance(pos,l)<6)audio.lift(target==='roof')
  }
  function tickLifts(dt){
    for(const l of lifts){
      l.dwell-=dt
      if(l.target){
        if(l.open>0){l.open=Math.max(0,l.open-3*dt);continue}
        const dy=heights[l.target]-l.y
        l.y+=clamp(dy,-6*dt,6*dt)
        if(Math.abs(dy)>6*dt)continue
        l.floor=l.target
        l.target=null
        l.dwell=2
      }
      if(l.open===1)continue
      l.open=Math.min(1,l.open+3*dt)
      if(l.open===1){
        decks[l.floor].open.add(l.id)
        if(level===l.id)level=l.floor
        for(const e of enemies)if(e.level===l.id)e.level=l.floor
      }
    }
  }
  function liftAction(){
    if(level!=='gallery'&&level!=='roof')return null
    const lift=lifts.find(l=>distance(l,pos)<4.5&&Math.abs(l.x-pos.x)<2)
    if(!lift)return null
    const point={x:lift.x,y:heights[level]+1.4,z:lift.z}
    if(lift.target||lift.open<1)return {point,text:'Cargo elevator in transit'}
    if(lift.floor!==level)return {point,lift,target:level,text:'[E] Call cargo elevator'}
    if(!aboard(lift,pos))return {point,text:'Step aboard  /  Cargo elevator'}
    const target=level==='gallery'?'roof':'gallery'
    return {point,lift,target,text:'[E] Ride to '+target}
  }
  let rappel=null,shattered=false
  const anchor={x:-7,z:7.2,y:heights.roof+1}
  const onRope=()=>level==='roof'&&distance(pos,anchor)<2
  function hook(){
    rappel={time:0,start:pos.clone(),yaw,pitch}
    firing=aiming=meleePending=false
    jumpHeight=verticalSpeed=0
    audio.lift(false)
  }
  function descend(dt){
    const r=rappel
    r.time+=dt
    const smooth=(a,b)=>T.MathUtils.smoothstep(r.time,a,b)
    const out=smooth(0,2.55),drop=smooth(2.35,5.65),swing=smooth(swingStart,swingStart+2.05)
    pos.set(T.MathUtils.lerp(r.start.x,boomX,out)+swing*(-11.95-boomX),
      T.MathUtils.lerp(r.start.y,heights.roof+1.8,out)-(heights.roof-.35)*drop-.49*swing,T.MathUtils.lerp(r.start.z,7.2,out))
    const turn=T.MathUtils.euclideanModulo(-Math.PI/2-r.yaw+Math.PI,2*Math.PI)-Math.PI
    yaw=r.yaw+turn*smooth(.6,2.65)
    pitch=T.MathUtils.lerp(r.pitch,-.86,smooth(0,1.25))*(1-smooth(3.5,5.2))
    camera.rotation.set(pitch,yaw,.075*Math.sin(out*Math.PI)-.11*Math.sin(swing*Math.PI),'YXZ')
    if(pos.x>-16.45&&swing>.4&&!shattered){shattered=true;audio.shatter?.()}
    if(r.time>=swingStart+2.05){
      level='hall'
      rappel=null
    }
  }
  let deck='hall', enginesRunning=false,courseLocked=false,clearance=false,serum=false
  let tuned=0,sweepStart=0,radioMissUntil=0
  function signal(){
    const period=[2.8,2.45,2.1][tuned]
    const cursor=Math.floor(((clock-sweepStart)%period)/period*15)
    const center=[6,10,7][tuned]
    const locked=Math.abs(cursor-center)<=1
    const meter=Array.from({length:15},(_,i)=>i===cursor?'◆':Math.abs(i-center)<=1?'█':'·').join('')
    return {locked,meter}
  }
  let moving=false,lastPulse=-Infinity,lastMelee=-Infinity,sprinting=false
  let meleePending=false
  let jumpHeight=0,verticalSpeed=0,deathTime=0,deathHeight=0,lastScroll=-1
  let message, messageUntil, nextGrowl
  let firing=false, beaconSent=false, beaconWave=0, beaconInterrupted=false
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
  function purchase(shop,refill){
    const [cost,msg]=kit.buy(shop,score,refill)
    score-=cost
    if(cost){audio.relay(false);lastPulse=-Infinity}
    if(cost)hint((msg||'Mystery draw')+'  ·  −'+cost+' pts',1.8)
    else if(msg)hint(msg,1.5)
    else messageUntil=0
    showAmmo()
  }
  const pos=camera.position
  let state='survey', yaw, pitch, clock=0, steps, wave, health, score
  let cooldown, invulnerable, breakTime, glow, remaining, spawnTime, serial
  function rechargeGun(){
    if(kit.reload())audio.reload()
    else if(!kit.item.reserve&&!kit.item.ammo)hint('Empty  ·  Scroll to swap or G at a wall for ammo')
  }
  function showAmmo(){
    const {model,item}=kit
    const readout=kit.busy?'RELOADING '+Math.floor(100*kit.progress)+'%':item.ammo+' / '+item.reserve
    const label=model.name.toUpperCase()+'  '+readout+(enginesRunning?'  ×2':'')
    if(ammoDisplay.textContent!==label)ammoDisplay.textContent=label
    ammoDisplay.style.color=kit.busy||item.ammo<3?'#ffb85b':enginesRunning?'#8cffe6':'#f2e9ff'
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
  function action(){
    if(rappel||flight(level)||inLift(level))return null
    const elevator=liftAction()
    if(elevator)return elevator
    if(onRope())return {rope:true,point:anchor,text:'[E] Rappel through port window'}
    const gate=portals.find(d=>(d.level??'hall')===level&&!open.has(d.id)&&distance(pos,d)<2.65)
    if(gate)return {gate,cost:gate.cost,point:{...gate,y:heights[level]+1.68},text:'[E] Open '+gate.name+'  ·  '+gate.cost+' pts'}
    const shop=stock.find(s=>s.deck===deck&&distance(pos,s)<2.4)
    if(shop)return {shop,cost:kit.price(shop),point:shop,text:kit.prompt(shop)}
    const point=controls[deck]
    if(!point||distance(pos,point)>2.3)return null
    const label={engine:!enginesRunning&&'Start engines',bridge:!courseLocked&&'Set course',
      radio:!clearance&&'Tune signal  '+(tuned+1)+'/3',lab:!serum&&'Take serum  ·  +50 max HP'}[deck]
    return label?{point,text:'[E] '+label}:null
  }
  function interact(){
    const item=action()
    if(!item)return
    if(item.lift){dispatch(item.lift,item.target);return}
    if(item.rope){hook();return}
    if(item.shop){purchase(item.shop,false);return}
    if(item.gate){
      const {id,cost,name}=item.gate
      if(score<cost){hint('Need '+(cost-score)+' more points');return}
      score-=cost
      open.add(id)
      if(id==='engine')decks.lower.open.add(id)
      audio.lift(true)
      hint(name+' open  ·  −'+cost+' pts',1.3)
      return
    }
    if(deck==='engine'){
      enginesRunning=true
      audio.engine()
      kit.resupply()
      announce('ENGINES ONLINE  ·  +250 PTS','Double damage   /   Reserves restored')
    }else if(deck==='radio'){
      if(!signal().locked){radioMissUntil=clock+1.2;return}
      tuned++
      sweepStart=clock
      radioMissUntil=0
      if(tuned<3){audio.relay(true);messageUntil=0;return}
      clearance=true
      audio.relay(true)
      announce('CLEARANCE DECODED  ·  +250 PTS','Navigation codes received')
    }else if(deck==='lab'){
      serum=true
      health=150
      audio.relay(true)
      announce('SERUM ACQUIRED','Maximum health increased to 150')
      return
    }else if(deck==='bridge'){
      if(!enginesRunning||!clearance){hint(!enginesRunning?'Engine power required':'Decode flight clearance in the radio room');return}
      courseLocked=true
      audio.course()
      announce('COURSE LOCKED  ·  +250 PTS','Enter the lounge before a wave starts and stay until it ends')
    }else return
    score+=250
    messageUntil=0
  }
  function objectiveText(){
    if(rappel)return 'RAPPEL  /  Port lounge'
    if(inLift(level))return 'Cargo elevator  /  '+(car(level).target??car(level).floor)
    const elevator=liftAction()
    if(elevator)return elevator.text
    if(onRope())return '[E] Rappel through port window'
    if(clock<messageUntil)return message
    const destination=enginesRunning?'hall':'lower'
    if(level!==destination){
      const near=nextLanding(level,pos,destination,{z:enginesRunning?-17:-2})
      const [x,z]=relative(decks[level].routes(near)(pos))
      const label=level==='roof'?'Cargo elevator':flight(level)?'Follow the stairs':level==='hall'?'Engine room  /  Downstairs':'Main deck stairs'
      return label+'  '+arrows[(8+Math.round(Math.atan2(x,z)*4/Math.PI))%8]
    }
    if(deck==='radio'&&!clearance&&distance(pos,controls.radio)<=2.3){
      const {locked,meter}=signal()
      const timing=locked?'PRESS E NOW':clock<radioMissUntil?'Missed  ·  Try the next band':'Press E when ◆ reaches the band'
      return 'RADIO  '+tuned+'/3 locked   '+meter+'   '+timing
    }
    const draw=kit.drawStatus
    if(draw&&action()?.shop?.gunId!==-1){
      const box=stock.find(s=>s.gunId===-1)
      const [x,z]=relative(box)
      const arrow=arrows[(8+Math.round(Math.atan2(x,z)*4/Math.PI))%8]
      return 'Mystery box  ·  '+draw.name+'  /  '+draw.seconds+'s to claim  '+arrow+'  '+Math.ceil(distance(pos,box))+' m'
    }
    if(beaconSent)return 'MISSION COMPLETE  ·  Endless survival  /  Esc for debrief'
    if(deck==='lounge'&&courseLocked){
      if(wave<beaconWave)return 'BEACON  ·  Hold here for all of wave '+beaconWave+'  /  Waiting to start'
      return 'BEACON  ·  Wave '+beaconWave+'  /  '+(remaining+enemies.length)+' left  ·  Leaving resets the hold'
    }
    const id=!enginesRunning?'engine':!clearance?'radio':!courseLocked?'bridge':'lounge'
    const gate=portals.filter(g=>g.id===id).sort((a,b)=>distance(pos,a)-distance(pos,b))[0]
    const target=open.has(id)?controls[id]||world('lounge',0,1,0):gate
    const task=({engine:'Start engines',radio:'Decode clearance',bridge:'Set course',lounge:beaconInterrupted?'Hold reset  ·  Return to lounge':'Lounge hold  ·  1 full wave'})[id]
    const goal=open.has(id)?task:gate.name+'  ·  '+gate.cost+' pts'
    let via=target
    if(!decks[level].clear(pos,target)){
      const approach=open.has(id)?{x:target.x,z:clamp(target.z,-41.7,41)}:{x:gate.x+Math.sin(gate.angle)*.8,z:gate.z+Math.cos(gate.angle)*.8}
      if(id==='engine'&&open.has(id))Object.assign(approach,{x:1,z:-4.8})
      if(id==='radio'&&open.has(id))approach.x=-2.95
      via=decks[level].routes(approach)(pos)
    }
    const [x,z]=relative(via)
    return goal+'  '+arrows[(8+Math.round(Math.atan2(x,z)*4/Math.PI))%8]+'  '+Math.ceil(distance(pos,target))+' m'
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
    if(deck!=='hall')audio.deck('hall')
    level=deck='hall'
    resetLifts()
    moving=enginesRunning=courseLocked=beaconSent=beaconInterrupted=false
    beaconWave=0
    clock=0
    kit=loadout()
    noticeUntil=kills=criticals=0
    lastPulse=-Infinity
    open.clear()
    decks.lower.open.clear()
    rappel=null
    shattered=false
    blood.reset()
    tuned=sweepStart=radioMissUntil=0
    serum=clearance=sprinting=false
    jumpHeight=verticalSpeed=deathTime=0
    lastScroll=lastMelee=-Infinity
    meleePending=false
    keys.clear()
    for(const body of pool){entry.remove(body);scene.remove(body)}
    enemies.length=fallen.length=0
    messageUntil=0
    nextGrowl=1.1
    hideSpark()
    play.textContent='Enter hall'
  }
  function spawn(x,z,emerging=true){
    const index=pool.findIndex(body=>!body.parent)
    const body=index<0?createCrew(pool.length):pool[index]
    if(index<0)pool.push(body)
    body.visible=true
    if(index<0)applyFog?.(body)
    body.position.set(x,heights[level],z)
    body.rotation.set(0,Math.atan2(pos.x-x,pos.z-z),0)
    scene.add(body)
    if(emerging){
      entry.begin(body)
      audio.breach?.(...relative(body.position))
    }
    enemies.push({level,body,emerging,hatchAge:0,phase:serial++*1.7,
      hp:2+Math.floor((wave-1)/4),stun:0,strikeStart:null,lastStrike:-Infinity})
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
    if(flight(level)||inLift(level)||rappel)return
    // Rotate between nearby entrances. Keep the approach readable before
    // introducing threats from behind, and never spawn on another actor.
    const choices=[]
    const sites=level==='gallery'?[[-9.6,6],[9.6,6],[0,-10],[0,22]]:level==='hall'?spawns:[[-6,-6],[6,-6],[-6,16],[6,16],[0,6],[0,-10],[0,22]]
    for(const [x,z] of sites){
      if(!decks[level].walk(x,z))continue
      const range=Math.hypot(pos.x-x,pos.z-z)
      if(range<7.5)continue
      const occupied=enemies.some(({body,level:floor})=>floor===level&&Math.hypot(body.position.x-x,body.position.z-z)<1.3)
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
    audio.deck(deck==='port'?'lounge':deck==='stairs'?'hall':deck)
    overlay.hidden=true
    ammoDisplay.hidden=aim.hidden=status.hidden=objective.hidden=false
    showAmmo()
    updateObjective()
  }
  function pause(){
    if(state!=='playing')return
    state='paused'
    keys.clear()
    audio.pause()
    hideSpark()
    overlay.hidden=false
    if(beaconSent)title.textContent='Chapter complete  /  '+kills+' defeated  /  '+criticals+' headshots  /  Wave '+wave
    else title.textContent='Paused  /  Wave '+wave+'  /  '+score+' pts  ·  Cameras reset run'
    play.textContent='Resume'
  }
  function lose(){
    state='dying'
    deathTime=0
    deathHeight=pos.y
    keys.clear()
    audio.end()
    hideSpark()
    document.exitPointerLock()
  }
  function fall(dt){
    deathTime+=dt
    const u=clamp(deathTime/1.16,0,1)
    const t=1-(1-u*u)**2
    pos.y=T.MathUtils.lerp(deathHeight,floorY(level,pos)+.23,t)+Math.sin(Math.PI*u)*.07
    camera.rotation.set(T.MathUtils.lerp(pitch,.13,t)-.35*Math.sin(Math.PI*u),yaw+.13*t,1.28*t,'YXZ')
    flash.style.color='#570608'
    flash.style.opacity=String(.54+.43*Math.min(1,deathTime/2))
    for(const {body,phase} of enemies)body.userData.animate(clock+deathTime+phase,.28)
    if(deathTime<2.05)return
    state='dead'
    flash.style.opacity='0'
    overlay.hidden=false
    title.textContent=(beaconSent?'Beacon sent':'Signal lost')+'  /  Wave '+wave+'  /  '+score+' pts'
    play.textContent='Try again'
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
  function cycle(){
    if(kit.swap()){lastPulse=-Infinity;showAmmo();audio.reload();if(!kit.item.ammo)kit.reload()}
    else hint('Find a chalk wall or the mystery box for a second gun')
  }
  addEventListener('wheel',e=>{
    if(state!=='playing'||rappel||!e.deltaY)return
    e.preventDefault?.()
    if(clock-lastScroll>.18){cycle();lastScroll=clock}
  },{passive:false})
  addEventListener('keydown',e=>{
    if(state!=='playing')return
    if(e.code==='Escape'){pause();document.exitPointerLock();return}
    if(rappel)return
    if(e.code==='Space'){
      e.preventDefault?.()
      if(!e.repeat&&jumpHeight===0&&verticalSpeed===0)verticalSpeed=5.65
      return
    }
    if(e.code==='KeyF'&&!e.repeat){melee();return}
    if(e.code==='KeyG'&&!e.repeat){const item=action();if(item?.shop)purchase(item.shop,true);return}
    if(e.code==='KeyQ'&&!e.repeat){cycle();return}
    if(e.code==='KeyR'&&!e.repeat){rechargeGun();return}
    if(e.code==='KeyE'&&!e.repeat){interact();return}
    keys.add(e.code)
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  addEventListener('mousemove',e=>{
    if(state!=='playing'||rappel)return
    // A cursor warp on lock can arrive as a full desktop-sized movement.
    if(e.isTrusted&&performance.now()-lockTime<160&&Math.hypot(e.movementX,e.movementY)>120)return
    const sensitivity=.002*getSensitivity()*(1-.42*ads)
    yaw-=e.movementX*sensitivity
    pitch=clamp(pitch-e.movementY*sensitivity,-1.43,1.43)
    camera.rotation.set(pitch,yaw,0,'YXZ')
  })
  addEventListener('mousedown',e=>{
    if(state!=='playing')return
    if(rappel)return
    if(e.button===2){aiming=true;return}
    if(e.button!==0)return
    firing=true
    if(cooldown<=0)fireShot()
  })
  addEventListener('mouseup',e=>{if(e.button===0)firing=false;if(e.button===2)aiming=false})
  function melee(){
    if(clock-lastMelee<.62)return
    lastMelee=clock
    meleePending=true
    cooldown=Math.max(cooldown,meleeRecovery)
  }
  function landMelee(){
    meleePending=false
    audio.swing?.()
    camera.getWorldDirection(direction)
    let best=null,range=1.96
    for(const enemy of enemies){
      const p=enemy.body.position,d=distance(p,pos)
      if(enemy.level!==level||enemy.emerging||d>range||relative(p)[1]<d*.53||!decks[level].clear(pos,p))continue
      best=enemy;range=d
    }
    if(best)damage(best,false,2,false)
  }
  function fireShot(){
    if(kit.busy)return
    if(!kit.item.ammo){if(kit.item.reserve)rechargeGun();return}
    kit.item.ammo--
    if(!kit.item.ammo)rechargeGun()
    lastPulse=clock
    cooldown=kit.model.interval
    audio.pulse(enginesRunning,kit.model.kind)
    camera.getWorldDirection(direction)
    // Keep damage visible even when the player is holding the attack button.
    if(glow<.09){
      glow=.09
      flash.style.color=enginesRunning?'#85ffdf':'#ffd29a'
    }
    // Sort visible actor intersections so feedback belongs to the front actor.
    const ray=new T.Ray(pos,direction)
    let closest=null,critical=false,limit=Infinity
    for(const enemy of enemies){
      const p=enemy.body.position
      if(enemy.level!==level||enemy.emerging||distance(p,pos)>limit||!decks[level].clear(pos,p))continue
      const skull=enemy.body.getObjectByName('skull')
      const head=skull.localToWorld(new T.Vector3(0,.14,0))
      const crit=ray.distanceSqToPoint(head)<.155**2
      const low=p.clone().setY(p.y+.36),high=p.clone().setY(p.y+1.23)
      if(!crit&&ray.distanceSqToSegment(low,high)>.38**2)continue
      closest=enemy
      limit=distance(p,pos)
      critical=crit
    }
    if(!closest)return
    damage(closest,critical,kit.model.damage*(critical?2:1)*(enginesRunning?2:1),true)
  }
  function damage(closest,critical,amount,ranged){
    closest.stun=.22
    closest.strikeStart=null
    closest.hp-=amount
    const point=closest.body.position.clone()
    point.y+=critical?1.63:ranged?clamp(pos.y-point.y+direction.y*pos.distanceTo(point),.32,1.43):1.2
    blood.hit(point,direction,critical,floorY(level,pos))
    const dead=closest.hp<=0
    const earned=dead?(critical?150:100):0
    if(dead){
      score+=earned
      kills++
      if(critical)criticals++
      fallen.push({body:closest.body,death:clock,direction:direction.clone(),critical})
      enemies.splice(enemies.indexOf(closest),1)
    }else closest.body.userData.flinch()
    hitMarker(dead,critical,earned)
  }

  function update(dt){
    if(state==='dying'){fall(dt);return}
    if(state!=='playing')return
    blood.update(dt)
    clock+=dt
    tickLifts(dt)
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
    if(rappel)descend(dt)
    else decks[level].move(pos,(Math.cos(yaw)*right-Math.sin(yaw)*forward)*stride,
      (-Math.sin(yaw)*right-Math.cos(yaw)*forward)*stride)
    level=floorAfter(level,pos)
    const next=roomAt(level,pos)
    if(next!==deck){
      if(deck==='lounge'&&wave===beaconWave&&!beaconSent)beaconInterrupted=true
      deck=next
      audio.deck(deck==='port'?'lounge':deck==='stairs'?'hall':deck)
      beaconWave=deck==='lounge'&&courseLocked?wave+1:0
      if(beaconWave)beaconInterrupted=false
    }
    sprinting=sprint&&!!(forward||right)
    const travelled=Math.hypot(pos.x-oldX,pos.z-oldZ)
    moving=travelled>0
    const oldSteps=steps
    steps+=travelled*(sprint?2.12:2.5)
    if(!rappel&&!jumpHeight&&Math.floor(steps/Math.PI)!==Math.floor(oldSteps/Math.PI))audio.step(deck==='lounge'||deck==='port'||deck==='bridge',sprint)
    if(verticalSpeed||jumpHeight){
      // Integrate the whole arc using the average speed during the frame.
      const nextSpeed=verticalSpeed-16*dt
      jumpHeight=Math.max(0,jumpHeight+(verticalSpeed+nextSpeed)*.5*dt)
      verticalSpeed=nextSpeed
      if(!jumpHeight){verticalSpeed=0;audio.step(false,true)}
    }
    if(!rappel)pos.y=floorY(level,pos)+1.66+jumpHeight+(sprint ? .035 : .024)*(1-ads)*Math.sin(steps)
    if(meleePending&&clock-lastMelee>=meleeContact)landMelee()
    if(remaining>0 && (spawnTime-=dt)<=0 && enemies.length<14)spawnNext()
    for(let i=fallen.length-1;i>=0;i--){
      const {body,death}=fallen[i]
      const progress=(clock-death)/1.18
      body.userData.collapse(Math.min(1,progress),fallen[i].direction,fallen[i].critical)
      if(progress>=1){scene.remove(body);fallen.splice(i,1)}
    }
    const pursuit=rappel?anchor:pos
    const route=decks[level].routes(pursuit)
    const transfers=new Map()
    let nearest=16, growler
    for(const enemy of enemies){
      const {body,phase}=enemy,p=body.position
      if(enemy.emerging){
        enemy.hatchAge+=dt
        enemy.emerging=!entry.update(body,dt)
        continue
      }
      const here=decks[enemy.level]
      const following=enemy.level!==level
      let guide=route
      if(following){
        // Crew summon an empty cage, board it and travel with the platform.
        // Wait for disembarkation before allowing another automatic call.
        const goal=car(level)?.target??car(level)?.floor??level
        const next=inLift(enemy.level)?car(enemy.level):enemy.level===goal?pursuit:nextLanding(enemy.level,p,goal,pursuit)
        const lift=lifts.find(l=>l.x===next.x&&l.z===next.z)
        if(lift&&!inLift(enemy.level)&&!lift.target&&lift.open===1&&lift.dwell<=0&&
          !(level===lift.floor&&aboard(lift,pos))&&distance(p,lift)<2.8){
          if(lift.floor!==enemy.level)dispatch(lift,enemy.level)
          else if(aboard(lift,p))dispatch(lift,enemy.level==='roof'?'gallery':'roof')
        }
        enemy.strikeStart=null
        const approach=lift&&!inLift(enemy.level)&&!here.open.has(lift.id)?liftDock(lift.dir,1):next
        const key=enemy.level+':'+next.x+':'+next.z
        if(!transfers.has(key))transfers.set(key,here.routes(approach))
        guide=transfers.get(key)
        // A pursuer approaching along a jamb must center on the threshold
        // before crossing the overlap shared with the stair footprint.
        if(!inLift(enemy.level)&&!flight(enemy.level)&&enemy.level!==goal&&Math.abs(p.z-next.z)<(lift?3.7:2.2)&&Math.abs(p.x-next.x)<2){
          guide=()=>Math.abs(p.x-next.x)>.55?{x:next.x,z:next.z-Math.sign(next.z)*(lift?3.5:2.4)}:next
        }
      }
      const range=following||rappel?Infinity:distance(p,pos)
      if(range<nearest){nearest=range;growler=p}
      enemy.stun=Math.max(0,enemy.stun-dt)
      const reach=enemy.strikeStart===null?strikeRange:strikeReach
      const clear=range<=reach&&here.clear(p,pos)
      const recovery=1-T.MathUtils.smoothstep(clock-enemy.lastStrike,0,.15)
      if(!clear||enemy.stun)enemy.strikeStart=null
      else if(enemy.strikeStart===null&&!recovery&&invulnerable<=strikeDuration)enemy.strikeStart=clock
      const winding=enemy.strikeStart!==null
      const windup=winding?Math.min(1,(clock-enemy.strikeStart)/strikeDuration):0
      const target=winding?pos:guide(p)
      const angle=Math.atan2(target.x-p.x,target.z-p.z)
      body.rotation.y=angle
      const speed=enemy.stun||winding||recovery?0:Math.min(3.6,1.48+wave*.16+.16*Math.cos(phase))
      body.userData.animate(clock+phase,speed,windup,recovery)
      if(speed&&(range>strikeRange||!clear)){
        here.move(p,Math.sin(angle)*dt*speed,Math.cos(angle)*dt*speed)
      }else if(windup>=1){
        enemy.strikeStart=null
        enemy.lastStrike=clock
        // Test elevation at contact. A jump avoids a timed strike without
        // repeatedly cancelling the approach while the player is airborne.
        if(invulnerable<=0&&jumpHeight<=.65){
          health-=20
          audio.hurt()
          glow=.86
          flash.style.color='#ff2012'
          invulnerable=1.05
          if(health<=0){lose();return}
        }
      }
      for(const other of enemies){
        const q=other.body.position,d=distance(p,q)
        if(other.level!==enemy.level||other===enemy||other.emerging||d>=.62)continue
        const push=Math.min(dt*1.3,(.62-d)*.5)
        here.move(p,d?push*(p.x-q.x)/d:push,d?push*(p.z-q.z)/d:0)
      }
      enemy.level=floorAfter(enemy.level,p)
      p.y=floorY(enemy.level,p)
    }
    // Keep pursuers visible across both ends of a flight.
    entry.showFloor(heights[level],!!flight(level))
    for(const enemy of enemies){
      const visible=enemy.level===level||inLift(enemy.level)||inLift(level)||enemy.level==='gallery'||level==='gallery'||flight(enemy.level)||flight(level)||rappel
      if(!enemy.emerging||!visible)enemy.body.visible=!!visible
    }
    if(growler&&clock>=nextGrowl){
      audio.crew(...relative(growler))
      nextGrowl=clock+3.6+.9*Math.sin(clock)
    }
    if(!remaining&&!enemies.length){
      if(!breakTime){
        breakTime=4
        health=Math.min(serum?150:100,health+30)
        if(!kit.item.ammo&&!kit.item.reserve)hint('Out of ammo  ·  G at any chalk wall',3)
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
    get dying(){return state==='dying'},
    get points(){return score??0},
    get opened(){return open},
    get clearance(){return clearance},
    get serum(){return serum},
    get interaction(){return state==='playing'?action():null},
    get offer(){return kit.offer},
    get active(){return state==='playing'},
    get lounge(){return deck==='lounge'},
    get position(){return pos},
    get deck(){return deck},
    get lifts(){return lifts},
    get level(){return level},
    get rappel(){return rappel?.time??null},
    get shattered(){return shattered},
    get threats(){
      if(state!=='playing')return []
      const threats=[]
      for(const {body,level:floor,emerging,hatchAge,strikeStart} of enemies){
        if(floor!==level)continue
        const {x,z}=body.position
        if(emerging)threats.push({x,z,kind:'hatch',progress:clamp(hatchAge/entryDuration,0,1)})
        else if(strikeStart!==null)threats.push({x,z,kind:'strike',progress:clamp((clock-strikeStart)/strikeDuration,0,1)})
      }
      return threats
    },
    get enginesRunning(){return enginesRunning},
    get courseLocked(){return courseLocked},
    get beaconSent(){return beaconSent},
    get inRun(){return state!=='survey'},
    get equipment(){
      return {
        boosted:enginesRunning,sprinting,airborne:jumpHeight>0,jumpHeight,verticalSpeed,meleeAge:clock-lastMelee,moving:moving&&state==='playing',pulseAge:clock-lastPulse,time:clock,
        ammo:kit.item.ammo,reserve:kit.item.reserve,gunId:kit.item.id,capacity:kit.model.capacity,ads,reloadProgress:kit.progress,reloading:kit.busy
      }
    },
    reset,update
  }
}
