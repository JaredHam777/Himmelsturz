import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {decodePass,tilePosition} from '../src/terrain.js'
import {airspeed} from '../src/weather.js'

const packed=inflateSync(readFileSync('public/pennine.bin'))
const {h,surface}=decodePass(packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.length))
assert.equal(readFileSync('public/alpine-detail.bin').length,1024*1024*4)
assert.equal(surface.length,2048*2048*4)
for(let z=0;z<2048;z++){
  const row=h.subarray(z*2048,(z+1)*2048)
  assert(Math.max(...row.subarray(970,1078))*.5< -700,'Flight corridor is obstructed')
  for(const offset of [128,1024]){
    assert(Math.max(...row.subarray(offset,offset+896))>0,'Missing ridge line at row '+z)
  }
}
for(let x=0;x<2048;x++)assert(Math.abs(h[x]-h[2047*2048+x])<160,'Split pass at wrap')
for(let z=0;z<32768;z+=2048){
  assert.equal(tilePosition(z,32768),tilePosition(z,0))
  for(let t=0;t<=32768;t+=airspeed){
    const a=tilePosition(z,t),b=tilePosition(z,t+airspeed)
    if(b-a!==airspeed){
      assert(a>14500+150&&b+2048< -14500-150,'Visible tile recycled')
    }
  }
}
console.log('Alpine pass, terrain coverage, clear corridor and hidden tile recycling passed')
