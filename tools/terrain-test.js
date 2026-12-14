import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {decodePass} from '../src/terrain.js'
import {flightAt,lapSeconds,lapLength} from '../src/circuit.js'
import {airspeed} from '../src/weather.js'

const samples=2048, spacing=16, center=samples/2
const packed=inflateSync(readFileSync('public/pennine.bin'))
const {h,surface}=decodePass(packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.length))
assert.equal(readFileSync('public/alpine-detail.bin').length,1024*1024*4)
assert.equal(surface.length,samples*samples*4)

const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const start=flightAt(0), finish=flightAt(lapSeconds)
assert(Number.isFinite(lapSeconds)&&lapSeconds>0)
assert(Math.abs(lapLength/lapSeconds-airspeed)<.01,'Incorrect cruise speed')
assert(distance(start,finish)<.001,'Route does not close')
assert(Math.abs(angleDiff(start.heading,finish.heading))<.0001,'Heading changes at the lap boundary')

const legs=Math.ceil(lapSeconds*2)
const dt=lapSeconds/legs
let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity
let headingChange=0, length=0, highPoint=-Infinity
for(let i=0;i<legs;i++){
  const seconds=i*dt
  const point=flightAt(seconds),next=flightAt(seconds+dt)
  const step=distance(point,next)
  const bearing=Math.atan2(next.x-point.x,point.z-next.z)
  const turn=angleDiff(next.heading,point.heading)
  assert(Math.abs(step/dt-airspeed)<airspeed*.015,'Uneven cruise at '+seconds+' s')
  assert(Math.abs(angleDiff(bearing,point.heading))<.012,'Ship heading differs from route at '+seconds+' s')
  assert(Math.abs(turn)/dt<Math.PI/90,'Abrupt turn at '+seconds+' s')
  headingChange+=turn
  length+=step
  minX=Math.min(minX,point.x)
  maxX=Math.max(maxX,point.x)
  minZ=Math.min(minZ,point.z)
  maxZ=Math.max(maxZ,point.z)
  const x=Math.round(point.x/spacing)+center,z=Math.round(point.z/spacing)+center
  const radius=Math.ceil(350/spacing)
  assert(x-radius>=0&&x+radius<samples&&z-radius>=0&&z+radius<samples,'Flight leaves the elevation map')
  // Verify every elevation sample within the navigation clearance at
  // half-second intervals, including the final approach to the join.
  for(let dz=-radius;dz<=radius;dz++){
    const dx=Math.floor(Math.sqrt(radius*radius-dz*dz))
    const row=(z+dz)*samples+x
    for(let j=-dx;j<=dx;j++)highPoint=Math.max(highPoint,h[row+j]*.5)
  }
}
assert(highPoint< -650,'Flight corridor is obstructed at '+highPoint+' m')
assert(Math.abs(headingChange-2*Math.PI)<.01,'Route does not make one clockwise circuit')
assert(Math.abs(length-lapLength)/lapLength<.005,'Lap length does not match the sampled course')
assert(maxX-minX>4500&&maxZ-minZ>4500,'Circuit does not cover enough terrain')
console.log('Closed alpine circuit, clockwise heading, cruise speed and terrain clearance passed')
