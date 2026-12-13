import {envelopeCenter,envelopeTipCenter,envelopeRadiusX,envelopeRadiusY,envelopeCenterY,envelopeBow,envelopeLength} from './envelope.js'

const scalar=n=>n.toFixed(4)

// World-space volumes for the enclosed cabins. Both fog and precipitation use them.
export const shelteredRooms=[
  [[6.48,-.16,-8.41],[16.76,4.56,20.41]],
  [[-16.76,-.16,-8.41],[-6.48,4.56,20.41]],
  [[-4.8,-.16,-43.9],[4.8,4.6,-25]],
  [[-4.3,-.16,-25],[4.3,4.1,-11.87]],
  [[-4.3,-.16,29.92],[4.3,4.2,43.2]],
  [[-8.13,-6.32,-12.24],[8.13,-1.78,24.24]]
]
const vector=xyz=>'vec3('+xyz.map(scalar).join(',')+')'

export const shelterShader=`
  float envelopeProfile(float z){
    float t=clamp((z-(${scalar(envelopeBow)}))/${scalar(envelopeLength)},0.,1.);
    return pow(max(0.,sin(3.14159265*(t+.20*t*(1.-t)))),.32+.13*t);
  }
  float envelopeCenterAt(float profile,float side){
    return side*mix(${scalar(envelopeTipCenter)},${scalar(envelopeCenter)},profile);
  }
  float balloonShelter(vec3 p,vec3 ray,float side){
    vec2 radius=vec2(${scalar(envelopeRadiusX)},${scalar(envelopeRadiusY)});
    float local=envelopeProfile(p.z);
    vec2 point=vec2(p.x-envelopeCenterAt(local,side),p.y-${scalar(envelopeCenterY)})/radius;
    if(dot(point,point)<local*local)return 0.;

    vec2 upstream=ray.xy/radius;
    float near=0.,far=1.e5;
    if(abs(ray.z)>.0001){
      float bow=(${scalar(envelopeBow)}-p.z)/ray.z;
      float stern=(${scalar(envelopeBow+envelopeLength)}-p.z)/ray.z;
      far=max(bow,stern);
      if(far<0.)return 1.;
      near=max(0.,min(bow,stern));
    }
    // Check the closest approach again using the centerline at that station.
    // Both the lateral offset and the tapered radius follow the visible skin.
    float projectionScale=max(dot(upstream,upstream),.00001);
    float projected=clamp(-dot(point,upstream)/projectionScale,near,far);
    float exposure=1.;
    for(int pass=0;pass<2;pass++){
      float cover=envelopeProfile(p.z+ray.z*projected);
      vec2 shiftedPoint=vec2(p.x-envelopeCenterAt(cover,side),p.y-${scalar(envelopeCenterY)})/radius;
      float core=length(shiftedPoint+projected*upstream);
      if(cover>.02)exposure=min(exposure,smoothstep(cover-.06,cover+.07,core));
      projected=clamp(-dot(shiftedPoint,upstream)/projectionScale,near,far);
    }
    return exposure;
  }
  float cabinShelter(vec3 p,vec3 inverseRay,vec3 lo,vec3 hi){
    if(all(greaterThanEqual(p,lo))&&all(lessThanEqual(p,hi)))return 0.;
    vec3 a=(lo-p)*inverseRay,b=(hi-p)*inverseRay;
    vec3 enter=min(a,b),exit=max(a,b);
    float near=max(0.,max(enter.x,max(enter.y,enter.z)));
    float far=min(exit.x,min(exit.y,exit.z));
    return 1.-smoothstep(0.,.29,far-near);
  }
  float exposure(vec3 p,vec3 ray){
    float cover=min(balloonShelter(p,ray,-1.),balloonShelter(p,ray,1.));
    if(cover==0.)return 0.;
    if(p.y<31.){
      vec3 roofPoint=p+ray*((31.-p.y)/ray.y);
      float side=abs(roofPoint.x);
      float z=roofPoint.z;
      bool walk=side>4.&&side<8.&&z>-12.&&z<24.;
      bool crosswalk=side<4.&&(abs(z+14.)<6.||abs(z-6.)<2.||abs(z-26.)<6.);
      if(walk||crosswalk)cover*=.15;
    }
    if(p.y<6.2){
      vec3 catwalkPoint=p+ray*((6.2-p.y)/ray.y);
      float side=abs(catwalkPoint.x),z=catwalkPoint.z;
      bool walk=abs(side-9.6)<1.6&&z>-11.6&&z<23.6;
      bool crosswalk=side<9.6&&(abs(z+10.)<1.6||abs(z-22.)<1.6);
      if(walk||crosswalk)cover*=.38;
    }
    if(p.y<4.6){
      vec3 signedRay=step(0.,ray)*2.-1.;
      vec3 inverseRay=signedRay/max(abs(ray),vec3(.00001));
      ${shelteredRooms.map(([lo,hi])=>`cover=min(cover,cabinShelter(p,inverseRay,${vector(lo)},${vector(hi)}));`).join('\n      ')}
    }
    // Crosswinds weaken behind the inboard structures bordering the hall.
    float hall=(1.-smoothstep(5.8,7.8,abs(p.x)))*(1.-smoothstep(12.,15.,abs(p.z-4.)));
    hall*=smoothstep(-.6,.25,p.y)*(1.-smoothstep(8.,12.,p.y));
    return cover*(1.-.40*hall);
  }
`
