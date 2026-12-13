import * as T from 'three'
import {heights} from './world.js'

// Both skins share the same stations and equator. Fuller bow, tapered tail.
export const stations=144
export function envelopePoint(angle,t,upper,offset=0){
  const station=t+.20*t*(1-t)
  const profile=Math.pow(Math.max(0,Math.sin(Math.PI*station)),.32+.13*t)
  const radius=profile*(19.6+3.2*(t-.5))
  const vertical=upper?11.35:-12.05
  return new T.Vector3(
    Math.sin(angle)*(radius+(upper?0:offset)),
    17-(upper?heights.roof:0)+profile*(1.1+vertical*Math.cos(angle))+(upper?offset:-offset*Math.cos(angle)),
    -78+145*t
  )
}
