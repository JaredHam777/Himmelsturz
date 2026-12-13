import * as T from 'three'

export const stations=144
export const envelopeCenter=22, envelopeCenterY=18
export const envelopeRadiusX=10.5, envelopeRadiusY=11
export const envelopeHalfGap=envelopeCenter-envelopeRadiusX
export const envelopeBow=-78, envelopeLength=145

export function envelopePoint(angle,t,side,offset=0){
  const station=t+.20*t*(1-t)
  const profile=Math.pow(Math.max(0,Math.sin(Math.PI*station)),.32+.13*t)
  return new T.Vector3(
    side*envelopeCenter+Math.sin(angle)*(envelopeRadiusX*profile+offset),
    envelopeCenterY+Math.cos(angle)*(envelopeRadiusY*profile+offset),
    envelopeBow+envelopeLength*t
  )
}
