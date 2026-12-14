import {airspeed} from './weather.js'

// Metres east and south of the massif. The second harmonics widen the
// southern turn and shift the passes off the axes of a regular ellipse.
function track(t){
  return {
    x:-4096*Math.cos(t)+380*(1-Math.cos(2*t)),
    z:-6100*Math.sin(t)+320*Math.sin(2*t)+540*(Math.cos(t)-1)
  }
}

// Invert arc length so the pilot holds airspeed through the narrower bends.
// Only the parameter is interpolated. Position and tangent stay smooth.
const segments=4096,step=2*Math.PI/segments
const distances=new Float64Array(segments+1)
for(let i=1;i<=segments;i++){
  const a=track((i-1)*step),b=track(i*step)
  distances[i]=distances[i-1]+Math.hypot(b.x-a.x,b.z-a.z)
}
export const lapLength=distances[segments]
export const lapSeconds=lapLength/airspeed

export function flightAt(seconds){
  const distance=((seconds%lapSeconds)+lapSeconds)%lapSeconds*airspeed
  let lo=0,hi=segments
  while(hi-lo>1){
    const mid=(lo+hi)>>1
    if(distances[mid]<=distance)lo=mid
    else hi=mid
  }
  const t=step*(lo+(distance-distances[lo])/(distances[hi]-distances[lo]))
  const east=4096*Math.sin(t)+760*Math.sin(2*t)
  const north=6100*Math.cos(t)-640*Math.cos(2*t)+540*Math.sin(t)
  return {...track(t),heading:Math.atan2(east,north)}
}
