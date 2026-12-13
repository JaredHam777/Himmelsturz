import assert from 'node:assert/strict'
import * as T from 'three'
import {game} from '../src/game.js'
import {altitude,stairs,heights,navigation} from '../src/world.js'
import {buildStairs} from '../src/stairs.js'

import {envelopeBow,envelopeLength,envelopePoint} from '../src/envelope.js'
import {boomX} from '../src/rappel.js'

function clearsEnvelope(x,y,z){
  const station=(z-envelopeBow)/envelopeLength
  if(station<=0||station>=1)return true
  const crown=envelopePoint(0,station,1),shoulder=envelopePoint(Math.PI/2,station,1)
  const radiusX=shoulder.x-crown.x,radiusY=crown.y-shoulder.y
  return ((Math.abs(x)-crown.x)/radiusX)**2+((y-shoulder.y)/radiusY)**2>1
}

const gallery=navigation('gallery')
for(const dir of [-1,1]){
  const x=9.6*dir,z=6+dir*16
  assert(gallery.clear({x,z:-10},{x,z:22}))
  assert(gallery.clear({x:-9.6,z},{x:9.6,z}))
  assert(!gallery.walk(6,z+3.5*dir),'Closed lift shaft is walkable')
}
assert(!gallery.walk(0,6))
assert.equal(stairs.length,4)
for(const s of stairs){
  assert.equal(s.steps,16)
  // Check the width of the travel lanes and turn, including standing headroom.
  const verify=(x,u,floor)=>{
    const edge=Math.abs(x)+1.5,z=s.z+s.dir*u
    for(let y=floor;y<=floor+2.7;y+=.1){
      assert(clearsEnvelope(edge,y,z),s.id+' overlaps a balloon at '+[edge,y,z])
    }
  }
  for(const x of [s.outer,s.inner]){
    for(let u=2;u<=s.end;u+=.1)verify(x,u,altitude(s.id,{x,z:s.z+s.dir*u}))
  }
  for(let u=s.end;u<=s.end+2.6;u+=.1)verify(
    Math.max(Math.abs(s.inner),Math.abs(s.outer)),u,(s.base+s.high)/2)
}
const input={},ui={}
const el=id=>ui[id]??={style:{},hidden:true}
globalThis.addEventListener=(id,handler)=>input[id]=handler
globalThis.document={addEventListener,exitPointerLock(){document.pointerLockElement=null;input.pointerlockchange()}}

// Test the actual mesh. Traversal alone also passes with walls and ceilings
// blocking the view because movement uses a separate navigation footprint.
const stairMesh=new T.Group()
const paint=()=>{}
document.createElement=()=>({getContext:()=>({fillRect:paint,strokeRect:paint,fillText:paint})})
buildStairs(stairMesh)
delete document.createElement
stairMesh.updateMatrixWorld(true)
const raycast=new T.Raycaster()
function hitDistance(origin,direction,far){
  raycast.set(origin,new T.Vector3(...direction))
  raycast.far=far
  return raycast.intersectObject(stairMesh,true)[0]?.distance ?? Infinity
}
for(const {id,base,high,dir,outer,inner,start,end,z} of stairs){
  for(const x of [outer,inner]){
    const at=new T.Vector3(x,0,z+dir*(start+(end-start)*.47))
    const floor=altitude(id,at)
    for(const side of [-1,1]){
      at.y=floor+1.05
      const rail=hitDistance(at,[side,0,0],1.4)
      assert(rail>1.1&&rail<1.4,id+' flight needs a handrail on both sides')
      at.y=floor+1.9
      assert.equal(hitDistance(at,[side,0,0],1.55),Infinity,id+' flight should be open above the handrails')
    }
    assert.equal(hitDistance(at,[0,1,0],1.8),Infinity,id+' flight should be open overhead')
  }
  const turn=new T.Vector3(outer,(base+high)/2+1.05,z+dir*(end+1.2))
  assert.equal(hitDistance(turn,[Math.sign(inner-outer),0,0],Math.abs(inner-outer)),Infinity,
    id+' landing should leave room to cross')
  turn.x=(outer+inner)/2
  assert(hitDistance(turn,[0,0,dir],1.6)<1.6,id+' landing should have a guardrail at the turn')
}

const canvas={requestPointerLock(){document.pointerLockElement=this;input.pointerlockchange()}}
let shatters=0
const audio=new Proxy({shatter(){shatters++}},{get:(events,name)=>events[name]??(()=>{})})
const scene=new T.Scene(),camera=new T.PerspectiveCamera()
const run=game(scene,camera,canvas,el,{audio}),pos=camera.position
const status=()=>el('status').textContent
const hp=()=>Number(status().match(/(\d+) HP/)?.[1])
const wave=()=>Number(status().match(/WAVE (\d+)/)?.[1])
const key=(code,down)=>input[down?'keydown':'keyup']({code,repeat:false})
const tap=code=>{key(code,true);key(code,false)}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
let dt,frame,hz,opener,crewElevations
const trace=()=>`${hz} Hz, ${(frame*dt).toFixed(2)}s, ${run.level} (${pos.x.toFixed(2)}, ${pos.y.toFixed(2)}, ${pos.z.toFixed(2)}) ${status()}`

function look(x,z){
  const yaw=Math.atan2(pos.x-x,pos.z-z)
  input.mousemove({movementX:(camera.rotation.y-yaw)/.002,movementY:camera.rotation.x/.002})
}

function step(){
  const before=pos.clone(),crewBefore=opener?.position.clone()
  const onRope=run.rappel!==null
  run.update(dt)
  frame++
  assert(run.active&&!run.dying,trace())
  assert(distance(before,pos)<(onRope?18:7.01)*dt,'Player teleported horizontally: '+trace())
  assert(Math.abs(before.y-pos.y)<(onRope?15:6.1)*dt+.07,'Player teleported vertically: '+trace())
  if(onRope)assert(clearsEnvelope(pos.x,pos.y,pos.z),'Rappel intersected port balloon: '+trace())
  if(crewBefore){
    const body=opener.position
    assert(Math.abs(crewBefore.y-body.y)<6.1*dt+.01,'Crew teleported vertically: '+trace())
    crewElevations.push(body.y)
  }
}

function until(done,seconds,label,advance=step){
  for(let i=0;i<Math.ceil(seconds/dt)&&!done();i++)advance()
  assert(done(),label+': '+trace())
}

function walk(x,z,sprint=true){
  key('KeyW',true)
  key('ShiftLeft',sprint)
  until(()=>distance(pos,{x,z})<.23,10,'Could not walk to '+[x,z],()=>{
    look(x,z)
    step()
  })
  key('KeyW',false)
  key('ShiftLeft',false)
}

async function pauseResume(){
  const saved=pos.clone(),level=run.level,rappel=run.rappel,threats=run.threats
  const crew=opener.position.clone()
  tap('Escape')
  assert(!run.active,trace())
  run.update(2)
  assert(pos.equals(saved)&&opener.position.equals(crew),'Pause moved the player or crew: '+trace())
  await el('play').onclick()
  assert.equal(run.level,level,trace())
  assert.equal(run.rappel,rappel,trace())
  assert.deepEqual(run.threats,threats,'Pause altered threats: '+trace())
}

async function walkStairs(stair,returning=false,checkPause=false){
  const {z,dir,to}=stair
  const points=run.points,before=wave()
  const {id,start,end,base,high,outer,inner}=stair
  const from=returning?inner:outer,destination=returning?outer:inner
  walk(from,z)
  const y0=pos.y
  walk(from,z+dir*(start+end)/2)
  assert.equal(run.level,id,trace())
  assert(run.deck==='stairs'&&Math.abs(pos.y-y0)>.8,'Camera stayed on its starting deck: '+trace())
  if(checkPause)await pauseResume()
  walk(from,z+dir*(end+1.2))
  assert(Math.abs(pos.y-((base+high)/2+1.66))<.075,'Wrong elevation at the turn: '+trace())
  walk(destination,z+dir*(end+1.2),false)
  walk(destination,z)
  assert.equal(run.level,returning?'hall':to,trace())
  assert.equal(run.points,points,'Using stairs changed points: '+trace())
  assert.equal(wave(),before,'Using stairs restarted the wave: '+trace())
}

function followCrew(level){
  const floor=heights[level]
  until(()=>Math.abs(opener.position.y-floor)<.001&&opener.visible,85,'Opening crew did not follow to '+level)
  const interior=crewElevations.filter(y=>level==='roof'?y>.3&&y<floor-.3:y<-.3&&y> -5.7)
  assert(interior.length>hz,'Crew skipped most of the stair flight: '+trace())
}

async function ride(stair,to){
  const {z,dir}=stair
  walk(6,z)
  walk(6,z+dir*3.5)
  assert.equal(run.interaction.target,to,trace())
  tap('KeyE')
  assert.equal(run.level,'lift'+dir,trace())
  until(()=>pos.y>12&&pos.y<26,4,'No lift motion')
  await pauseResume()
  until(()=>run.level===to,6,'Elevator failed to dock')
  assert(Math.abs(pos.y-heights[to]-1.66)<.05,trace())
  walk(6,z)
}

async function rappel(){
  walk(-7,7.2)
  tap('KeyE')
  assert.equal(run.rappel,0,'Rappel did not start: '+trace())
  const y0=pos.y,points=run.points,health=hp(),before=wave()
  until(()=>pos.x<boomX+1.5,3,'Player did not clear the side of the ship')
  assert(pos.y>y0-5,'Player dropped before clearing the ship: '+trace())
  await pauseResume()
  key('KeyW',true)
  until(()=>run.rappel===null,7,'Rappel did not finish')
  key('KeyW',false)
  assert.equal(run.level,'hall',trace())
  assert.equal(run.deck,'port',trace())
  assert(Math.abs(pos.x+11.95)<.1&&Math.abs(pos.z-7.2)<.1&&Math.abs(pos.y-1.66)<.05,
    'Rappel missed the port lounge: '+trace())
  assert.equal(shatters,1,'Rappel did not shatter the window exactly once')
  assert.equal(run.points,points,trace())
  assert.equal(hp(),health,trace())
  assert.equal(wave(),before,trace())
}

for(hz of [20,60,120]){
  dt=1/hz
  for(const dir of [1,-1]){
    for(const destination of ['roof','lower']){
      frame=shatters=0
      opener=null
      crewElevations=[]
      await el('play').onclick()
      step()
      opener=scene.children.find(actor=>actor.userData.animate)
      assert.equal(opener.position.y,0)
      const stair=stairs.find(s=>s.to===(destination==='roof'?'gallery':destination)&&s.dir===dir)
      walk(0,4)
      if(dir===-1){
        walk(3.45,4)
        walk(3.45,-4)
        walk(0,-4)
      }
      walk(0,stair.z)
      await walkStairs(stair,false,destination==='roof'&&dir===1)
      if(destination==='roof'){
        await ride(stair,'roof')
        if(dir<0){
          // Cross to the other end and summon the second cage from below.
          const other=stairs.find(s=>s.to==='gallery'&&s.dir===1)
          walk(6,other.z)
          assert.match(run.interaction.text,/Call cargo/)
          tap('KeyE')
          until(()=>run.interaction?.text.startsWith('Step aboard'),6,'Called cage did not arrive')
          await ride(other,'gallery')
          walk(9.6,other.z)
          walk(9.6,stair.z)
        }
        else walk(stair.inner,stair.z)
      }
      if(dir===1){
        walk(stair.inner,destination==='roof'?8:10)
        followCrew(destination)
      }
      if(destination==='roof'&&dir===1){
        await rappel()
        walk(-11,18)
        walk(-11,-6)
        until(()=>Math.abs(opener.position.y)<.001&&opener.visible,110,'Crew failed to descend after rappel')
      }
      else{
        walk(stair.inner,stair.z)
        await walkStairs(stair,true)
        if(dir===1){
          walk(0,stair.z)
          until(()=>Math.abs(opener.position.y)<.001&&opener.visible,40,'Crew failed to return from machinery')
        }
      }
      run.reset()
      assert.equal(scene.children.length,0,'Reset left crew, effects or hatches')
      assert.equal(run.level,'hall',trace())
    }
  }
  opener=null
  await el('play').onclick()
  step()
  assert.equal(wave(),1)
  assert.equal(hp(),100)
  assert.equal(run.points,0)
  run.reset()
  console.log(`${hz} Hz: four stair routes, cargo elevators, continuous player and crew movement, paused rappel, port lounge arrival and clean reset`)
}
