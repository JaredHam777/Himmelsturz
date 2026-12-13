// Drive the lifts and follow one live crew member through their hatch warnings.
import assert from 'node:assert/strict'
import * as T from 'three'
import {game} from '../src/game.js'

const input={},ui={}
const el=id=>ui[id]??={style:{},hidden:true}
globalThis.addEventListener=(id,handler)=>input[id]=handler
globalThis.document={addEventListener,exitPointerLock(){document.pointerLockElement=null;input.pointerlockchange()}}
const canvas={requestPointerLock(){document.pointerLockElement=this;input.pointerlockchange()}}
const audio=new Proxy({},{get:()=>()=>{}})
const scene=new T.Scene(),camera=new T.PerspectiveCamera()
const run=game(scene,camera,canvas,el,{audio}),pos=camera.position
const actors=()=>scene.children.filter(actor=>actor.userData.animate)
const status=()=>el('status').textContent
const hp=()=>Number(status().match(/(\d+) HP/)?.[1])
const wave=()=>Number(status().match(/WAVE (\d+)/)?.[1])
const key=(code,down)=>input[down?'keydown':'keyup']({code,repeat:false})
const tap=code=>{key(code,true);key(code,false)}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const floors={hall:0,roof:19,lower:-6}
let dt,frame,hz
const trace=()=>`${hz} Hz, ${(frame*dt).toFixed(2)}s, ${run.deck} (${pos.x.toFixed(2)}, ${pos.y.toFixed(2)}, ${pos.z.toFixed(2)}) ${status()}`

function look(x,y,z){
  const yaw=Math.atan2(pos.x-x,pos.z-z),pitch=Math.atan2(y-pos.y,Math.hypot(pos.x-x,pos.z-z))
  input.mousemove({movementX:(camera.rotation.y-yaw)/.002,movementY:(camera.rotation.x-pitch)/.002})
}
function step(){
  run.update(dt)
  frame++
  assert(run.active&&!run.dying,trace())
  assert(Math.abs(pos.y-floors[run.deck]-1.66)<.04,'Camera left the walking surface: '+trace())
}
function until(done,seconds,label,advance=step){
  for(let i=0;i<Math.ceil(seconds/dt)&&!done();i++)advance()
  assert(done(),label+': '+trace())
}
function walk(x,z,sprint=true){
  const target={x,z}
  key('KeyW',true)
  key('ShiftLeft',sprint)
  until(()=>distance(pos,target)<.2,8,'Could not walk to '+[x,z],()=>{
    look(x,pos.y,z)
    step()
  })
  key('KeyW',false)
  key('ShiftLeft',false)
}
function useLift(deck){
  const {x,z}=pos,before=wave(),points=run.points,health=hp()
  tap('KeyE')
  assert.equal(run.deck,deck,'Lift did not change decks: '+trace())
  assert(distance(pos,{x,z})<.25,'Lift moved the player sideways: '+trace())
  step()
  assert.equal(wave(),before,'Lift restarted the wave: '+trace())
  assert.equal(run.points,points,'Lift changed points: '+trace())
  assert.equal(hp(),health,'Lift changed health: '+trace())
}
function waitForCrew(actor,deck){
  const floor=floors[deck]
  let warning,visible
  until(()=>Math.abs(actor.position.y-floor)<.001&&actor.visible,24,'Opening crew did not follow to '+deck,()=>{
    const marker=run.threats.find(mark=>mark.kind==='hatch'&&distance(mark,actor.position)<.001)
    if(marker){
      warning??=frame*dt
      if(actor.visible)visible??=frame*dt
    }
    step()
  })
  assert(warning!==undefined&&visible!==undefined,'Crew appeared without a hatch warning: '+trace())
  assert(visible-warning>=.2,'Crew was visible too soon after warning: '+trace())
  assert(frame*dt-warning>=1.1,'Crew emerged before its hatch animation: '+trace())
}

for(hz of [20,60,120]){
  dt=1/hz
  frame=0
  await el('play').onclick()
  step()
  const opener=actors()[0]
  assert.equal(opener.position.y,0)
  walk(0,22)
  walk(-6,22,false)
  useLift('roof')
  const roofPosition=pos.clone(),roofThreats=run.threats
  tap('Escape')
  assert(!run.active,trace())
  run.update(2)
  assert(pos.equals(roofPosition),'Pause moved the player: '+trace())
  await el('play').onclick()
  assert.equal(run.deck,'roof',trace())
  assert.deepEqual(run.threats,roofThreats,'Pause altered roof threats: '+trace())
  walk(-6,6)
  waitForCrew(opener,'roof')
  walk(-6,-10)
  useLift('hall')

  // With crew still above the player, exhaust the first swing on this floor.
  const health=hp(),points=run.points
  look(opener.position.x,pos.y,opener.position.z)
  tap('KeyF')
  until(()=>run.equipment.meleeAge>.29,1,'Melee did not reach contact')
  assert.equal(run.points,points,'Melee hit through a deck: '+trace())
  assert.equal(hp(),health,'Crew damaged the player from another deck: '+trace())

  walk(0,-10)
  waitForCrew(opener,'hall')
  walk(6,-10)
  useLift('lower')
  walk(6,6)
  waitForCrew(opener,'lower')
  walk(6,22)
  useLift('hall')
  walk(0,22)
  waitForCrew(opener,'hall')
  run.reset()
  assert.equal(scene.children.length,0,'Reset left crew, effects or hatches')
  await el('play').onclick()
  step()
  assert.equal(run.deck,'hall')
  assert.equal(wave(),1)
  assert.equal(hp(),100)
  assert.equal(run.points,0)
  run.reset()
  console.log(`${hz} Hz lifts preserved wave and health through roof, lower deck and return, with warned crew pursuit`)
}
