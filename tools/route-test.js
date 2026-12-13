// Continuous input-only traversal. No position writes, inventory changes or skipped waves.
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
const play=game(scene,camera,canvas,el,{audio,switchRelay(){}})
const pos=camera.position
const key=(code,down)=>input[down?'keydown':'keyup']({code})
const use=()=>{key('KeyE',true);key('KeyE',false)}
const trace=()=>[play.deck,pos.x.toFixed(1),pos.z.toFixed(1),el('status').textContent,el('objective').textContent].join(' ')
let time,dt,visited,autoRecharged
function step(goal){
  assert(play.active&&time<210,trace())
  const [x,z]=goal||[pos.x,pos.z]
  const dx=x-pos.x,dz=z-pos.z
  const nearest=scene.children.filter(o=>o.userData.animate).sort((a,b)=>a.position.distanceTo(pos)-b.position.distanceTo(pos))[0]
  const target=nearest?.position
  const fight=target&&(!goal||target.distanceTo(pos)<5)
  const yaw=fight?Math.atan2(pos.x-target.x,pos.z-target.z):Math.atan2(-dx,-dz)
  const pitch=fight?Math.atan2(1.22-pos.y,Math.hypot(pos.x-target.x,pos.z-target.z)):0
  input.mousemove({movementX:(camera.rotation.y-yaw)/.002,movementY:(camera.rotation.x-pitch)/.002})
  const a=Math.atan2(dx*Math.cos(yaw)-dz*Math.sin(yaw),-dx*Math.sin(yaw)-dz*Math.cos(yaw))
  const octant=Math.round(a*4/Math.PI)
  for(const [code,v] of Object.entries({KeyW:Math.cos(octant*Math.PI/4),KeyD:Math.sin(octant*Math.PI/4),KeyS:-Math.cos(octant*Math.PI/4),KeyA:-Math.sin(octant*Math.PI/4)}))key(code,goal&&v>.45)
  key('ShiftLeft',!!goal)
  input[fight?'mousedown':'mouseup']({button:0})
  play.update(dt)
  const {ammo,capacity,reloading,reloadProgress}=play.equipment
  assert(ammo>=0&&ammo<=capacity&&reloadProgress>=0&&reloadProgress<=1)
  if(reloading){
    assert.equal(ammo,0,'the input route never requests a manual charge')
    autoRecharged=true
  }
  time+=dt
}
function walk(x,z){
  const start=time
  while(Math.hypot(x-pos.x,z-pos.z)>.35){
    assert(time-start<10,'Blocked on way to '+[x,z]+' from '+trace())
    step([x,z])
  }
}
function ride(id){
  use()
  assert(!el('lift').hidden,trace())
  while(!el('lift').hidden)step()
  assert.equal(play.deck,id,trace())
  visited.push(id)
}
for(const fps of [20,60,120]){
  dt=1/fps;time=0;visited=['hall'];autoRecharged=false
  await el('play').onclick()
  step()
  while(!el('status').textContent.includes('NEXT WAVE'))step()
  walk(0,4.25);walk(3.42,3.42);walk(4.28,0);walk(9,0);use()
  walk(4.25,0);walk(3.42,3.42);walk(0,4.22);walk(-3.42,3.42);walk(-4.25,0);walk(-9,0);use()
  assert(play.equipment.boosted,trace())
  ride('engine')
  walk(0,-11.4);use()
  assert(play.enginesRunning,trace())
  walk(1.65,11.38);ride('bridge')
  walk(0,-6.4);use()
  assert(play.courseLocked,trace())
  walk(-3,6.4);ride('lounge')
  walk(0,0)
  while(!play.beaconSent)step()
  walk(3,10);ride('hall')
  assert(play.beaconSent&&play.courseLocked&&play.enginesRunning)
  assert(autoRecharged,'the route should exercise automatic recharge')
  assert.match(el('ammo').textContent,/SPARK GUN/)
  console.log(fps+' Hz',visited.join(' → '),Math.round(time)+' s',el('status').textContent)
  key('Escape',true)
  play.reset()
}
