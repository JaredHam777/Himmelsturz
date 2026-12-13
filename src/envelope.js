import * as T from 'three'

export const stations=144
export const envelopeCenter=19.2, envelopeCenterY=18
export const envelopeTipCenter=13
export const envelopeRadiusX=11, envelopeRadiusY=11
export const envelopeHalfGap=envelopeCenter-envelopeRadiusX
export const envelopeBow=-78, envelopeLength=145

export function envelopeProfile(t){
  t=T.MathUtils.clamp(t,0,1)
  const station=t+.20*t*(1-t)
  return Math.pow(Math.max(0,Math.sin(Math.PI*station)),.32+.13*t)
}

export function envelopeCenterAt(profile){
  return T.MathUtils.lerp(envelopeTipCenter,envelopeCenter,profile)
}

export function envelopePoint(angle,t,side,offset=0){
  const profile=envelopeProfile(t)
  return new T.Vector3(
    side*envelopeCenterAt(profile)+Math.sin(angle)*(envelopeRadiusX*profile+offset),
    envelopeCenterY+Math.cos(angle)*(envelopeRadiusY*profile+offset),
    envelopeBow+envelopeLength*t
  )
}
