import assert from 'node:assert/strict'
import {weatherCycle,windAt} from '../src/weather.js'

let seed=9532
const tick=weatherCycle(()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
let spell=tick(0),previous
for(let block=0;block<100;block++){
  const totals={dry:0,snow:0,rain:0}
  for(let i=0;i<6;i++){
    assert.notEqual(spell.kind,previous)
    assert(spell.remaining>21&&spell.remaining<70)
    totals[spell.kind]+=spell.remaining
    previous=spell.kind
    const middle=tick(spell.remaining/2)
    assert.equal(middle.amount,1)
    assert.deepEqual(tick(0),middle)
    spell=tick(middle.remaining)
    assert.equal(spell.amount,0)
  }
  for(const seconds of Object.values(totals))assert(Math.abs(seconds-totals.rain)<1e-8)
}
for(let t=0;t<100;t+=.1){
  const a=windAt(t),b=windAt(t+.0001)
  assert(a.z>19&&Math.abs((b.aft-a.aft)*10000-a.z)<.001)
  assert(Math.abs((b.across-a.across)*10000-a.x)<.001)
}
console.log('600 balanced weather spells, pause, fades and continuous aft gusts passed')
