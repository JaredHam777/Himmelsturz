// Headless gameplay regression. The real camera, scene, actor rigs and hit checks run
// normally. Only browser input, audio and panel lights are simulated.
import assert from 'node:assert/strict'
import * as T from 'three'
import {game} from '../src/game.js'

const events={}, dom={}, calls=[], panels=new Map()
const el=id=>dom[id]??={style:{}}
globalThis.addEventListener=(key,fn)=>events[key]=fn
globalThis.document={
  addEventListener,
  exitPointerLock(){document.pointerLockElement=null;events.pointerlockchange()}
}
const canvas={requestPointerLock(){document.pointerLockElement=canvas;events.pointerlockchange()}}
const scene=new T.Scene(), camera=new T.PerspectiveCamera()
const audio=new Proxy({},{get:(_,method)=>(...args)=>calls.push([method,...args])})
const run=game(scene,camera,canvas,el,{audio,switchRelay:(side,on)=>panels.set(side,on)})
const tick=(count=1)=>{for(let i=0;i<count;i++)run.update(.05)}
const key=code=>{events.keydown({code});events.keyup({code});tick()}
const fire=()=>{events.mousedown({button:0});tick(6)}
const hud=()=>el('status').textContent
const objective=()=>el('objective').textContent
const start=async()=>{await el('play').onclick();tick();assert(run.active)}
const crew=()=>scene.children.filter(o=>o.isGroup)
const go=(x,z)=>{camera.position.set(x,1.66,z);tick()}

run.reset()
assert(el('objective').hidden)
await start()
assert.match(hud(),/100 HP/)
assert.match(objective(),/PORT.*26 m/)
fire()
assert.match(hud(),/0 PTS/)
fire()
assert.match(hud(),/100 PTS/)
assert.equal(crew().length,1,'crew should remain during collapse')
tick(10)
assert.equal(crew().length,0,'collapse should complete')
events.keydown({code:'KeyD'})
tick(10)
events.keyup({code:'KeyD'})
assert(camera.position.x>1 && camera.position.x<1.18,'bridge rail collision')
go(-9,0)
key('KeyE')
assert.match(objective(),/100 more pts/)
assert.equal(panels.size,0)
go(0,24)
key('Escape')
assert(!run.active && el('objective').hidden)
await start()
assert.match(hud(),/100 PTS/)
tick(950)
assert(!run.active && el('objective').hidden)
assert.equal(el('play').textContent,'Try again')
assert(calls.some(([id,x,z])=>id==='crew'&&Math.hypot(x,z)<16))
await start()
assert.match(hud(),/ 0 PTS/)

// Stand at the end of the approach. All crew must route around the core
// and enter this walkway before they can get within range.
for(let i=0;i<1400 && !hud().includes('NEXT WAVE');i++){
  const target=crew().find(o=>o.position.z>16)
  if(target){
    camera.lookAt(target.position.clone().setY(1.3))
    fire()
  }else tick()
}
assert.match(hud(),/500 PTS.*NEXT WAVE/)
go(-7.9,0)
key('KeyE')
assert.equal(panels.size,0)
go(-8,0)
key('KeyE')
assert.equal(panels.get(-1),true)
assert.match(hud(),/300 PTS/)
key('KeyE')
assert.match(hud(),/300 PTS/)
key('Escape')
await start()
assert.equal(panels.get(-1),true)
go(9,0)
tick(46)
assert.match(objective(),/STARBOARD.*Restore/)
// Take a hit and verify that the second relay restores health.
for(let i=0;i<950&&hud().includes('100 HP');i++)tick()
assert.match(hud(),/WAVE 2.*80 HP/)
key('KeyE')
assert.match(hud(),/100 HP.*100 PTS/)
assert.match(objective(),/Pulse ×2/)
assert.deepEqual(calls.filter(([id])=>id==='relay'),[['relay',false],['relay',true]])
const closest=crew().sort((a,b)=>a.position.distanceTo(camera.position)-b.position.distanceTo(camera.position))[0]
camera.lookAt(closest.position.clone().setY(1.3))
fire()
assert(!hud().includes(' 100 PTS'),'boosted pulse should defeat crew in one hit')
key('Escape')
run.reset()
assert.equal(panels.get(1),false)
assert.equal(panels.get(-1),false)
assert.equal(scene.children.length,0)
assert(el('objective').hidden)
await start()
fire()
assert.match(hud(),/ 0 PTS/,'boost should not persist after reset')
console.log('Gameplay passed: movement, waves, damage, relays, upgrade, pause, death and reset.')
