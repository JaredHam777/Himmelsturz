import * as T from 'three'
import {shelteredRooms} from './shelter.js'
import {airspeed} from './weather.js'
import {flightAt} from './circuit.js'

const cloudSpan=768
const cabinMaskMin=[-20,-10,-48],cabinMaskSpan=[40,20,96]
const vec3=values=>'vec3('+values.map(n=>n.toFixed(1)).join(',')+')'

const cloudShader = `
  uniform float flightDistance, crossDrift, lightning;
  uniform vec2 flightOrigin, flightBearing, upperCloudDrift;
  uniform highp sampler3D cloudMap, cabinMask;

  vec2 mapDirection(vec2 shipXZ){
    return mat2(flightBearing.x,flightBearing.y,-flightBearing.y,flightBearing.x)*shipXZ;
  }

  vec2 mapPosition(vec2 shipXZ){
    return flightOrigin+mapDirection(shipXZ);
  }

  float openAir(vec3 p){
    vec3 uv=(p-${vec3(cabinMaskMin)})/${vec3(cabinMaskSpan)};
    // The mask has a clear border and is clamped outside its bounds.
    return textureLod(cabinMask,uv,0.).r;
  }

  float shipFog(vec3 p,vec3 drift){
    vec3 advected=p-drift;
    // Long banks pass from bow to stern. Crosswind displaces the full field.
    float layer=smoothstep(-18.,-7.,p.y)*(1.-smoothstep(28.,53.,p.y));
    float field=textureLod(cloudMap,advected/vec3(144.,42.,${cloudSpan}.),0.).r;
    float bank=smoothstep(.37,.67,field);
    // Reserve the dense, turbulent layer for the ship and its immediate wake.
    float wake=1.-smoothstep(29.,64.,max(abs(p.x),abs(p.z-6.)*.58));
    return openAir(p)*layer*(.0015+wake*(.001+.054*bank));
  }

  vec4 cloudFog(vec3 ray,float range,int farSamples){
    vec3 drift=vec3(crossDrift,0.,flightDistance);
    float nearRange=min(range,72.);
    float nearDepth=0.;
    for(int i=0;i<9;i++){
      float nearStart=float(i)*8.;
      float nearStep=min(nearRange-nearStart,8.);
      if(nearStep<=0.)break;
      float along=nearStart+.5*nearStep;
      vec3 p=cameraPosition+ray*along;
      // Keep earlier samples fixed as the ray length changes.
      nearDepth+=nearStep*shipFog(p,drift)*(1.-smoothstep(51.,72.,along));
    }

    float farStep=(range-nearRange)/float(farSamples);
    float farDepth=0.;
    float highCloud=0.;
    if(farStep>0.){
      for(int i=0;i<8;i++){
        if(i>=farSamples)break;
        vec3 p=cameraPosition+ray*(nearRange+(float(i)+.5)*farStep);
        vec2 horizonUV=(mapPosition(p.xz)-upperCloudDrift)/vec2(480.,${cloudSpan}.);
        float field=textureLod(cloudMap,vec3(horizonUV.x,p.y/144.,horizonUV.y),0.).r;
        float edge=smoothstep(-115.,-25.,p.y)*(1.-smoothstep(42.,135.,p.y));
        float density=edge*smoothstep(.35,.70,field)*openAir(p);
        farDepth+=density;
        highCloud+=density*smoothstep(-45.,100.,p.y);
      }
    }
    float altitude=highCloud/max(farDepth,.001);
    float nearOpacity=1.-exp(-nearDepth);
    float farOpacity=(1.-nearOpacity)*(1.-exp(-farStep*farDepth*.0042));
    float opacity=nearOpacity+farOpacity;
    vec3 nearColor=vec3(.085,.13,.185);
    vec3 farColor=mix(vec3(.045,.066,.103),vec3(.105,.143,.204),altitude);
    vec3 color=(nearOpacity*nearColor+farOpacity*farColor)/max(opacity,.001);
    return vec4(color+lightning*vec3(.08,.13,.24),opacity);
  }
`

export const alpineAtmosphere = cloudShader+`
  uniform vec2 lowCloudDrift;
  uniform sampler2D alpineDetail;

  vec3 alpineHaze(vec3 ray){
    vec2 direction=mapDirection(ray.xz);
    vec3 mapRay=vec3(direction.x,ray.y,direction.y);
    float glow=.4+.6*pow(max(dot(normalize(vec3(-.72,.12,-.8)),mapRay),0.),2.);
    vec3 horizon=mix(vec3(.081,.125,.183),vec3(.166,.238,.332),glow);
    vec3 upper=vec3(.031,.049,.078);
    vec3 lower=vec3(.105,.161,.234);
    return mix(mix(horizon,upper,smoothstep(.02,.7,ray.y)),lower,smoothstep(.02,.7,-ray.y))
      +lightning*vec3(.04,.072,.13);
  }

  // Sample the same periodic cloud cover for sky rays and mountain fragments.
  vec2 alpineCloudUV(vec2 p){
    return (mapPosition(p)-lowCloudDrift)/vec2(4608.,4096.);
  }

  vec2 rolls(vec2 uv,float lod){
    vec2 bank=textureLod(alpineDetail,uv,lod).rg;
    vec2 curl=textureLod(alpineDetail,uv.yx*4.+.42,lod+1.4).rg;
    return mix(bank,curl,vec2(.21,.34));
  }

  float alpineCloudDepth(vec3 p){
    return -460.+(rolls(alpineCloudUV(p.xz),0.).r-.5)*407.;
  }

  // March to the first opaque surface. Mountain fragments and clear sky
  // integrate the same bank, so the fog also crosses in front of a ridge.
  vec3 cloudSea(vec3 ray,vec3 background,float limit){
    if(ray.y>-.024)return background;
    vec3 haze=alpineHaze(ray);
    float start=(-249.-cameraPosition.y)/ray.y;
    float end=min(12500.,(-695.-cameraPosition.y)/ray.y);
    if(start>=end||start>limit)return background;
    float stride=(end-start)/23.;
    // Filter oblique rays more broadly to keep distant cloud lobes
    // from aliasing into horizontal stripes as the ship advances.
    float lod=clamp(log2(stride*mix(.028,.092,smoothstep(43.,155.,stride))),.25,4.8);
    float depth=end;
    float meanDepth=0.;
    float previous=start;
    float transmission=1.;
    float scattering=0.;
    // Integrate the broad density field at the scale of each sample.
    // Track the first dense lobe separately to resolve its lit edge.
    for(int i=0;i<=23;i++){
      float d=start+float(i)*stride;
      vec3 p=cameraPosition+ray*d;
      vec2 bank=textureLod(alpineDetail,alpineCloudUV(p.xz),lod+1.).rg;
      float edge=-460.+(bank.x-.5)*354.-p.y;
      float density=smoothstep(-55.,65.,edge);
      float opacity=1.-exp(-density*clamp(limit-d,0.,stride)*.026);
      meanDepth+=transmission*opacity*d;
      scattering+=transmission*opacity*(.64*bank.x+.36*bank.y);
      transmission*=1.-opacity;
      if(edge>0.&&depth==end){
        depth=d;
        previous=d-stride;
      }
      if(transmission<.004||d>=limit)break;
    }
    float coverage=1.-transmission;
    if(coverage<.001)return background;
    // Refine the interface instead of lighting uniformly spaced slices.
    for(int i=0;i<6;i++){
      float d=(depth+previous)*.5;
      vec3 p=cameraPosition+ray*d;
      float field=textureLod(alpineDetail,alpineCloudUV(p.xz),lod+1.).r;
      if(-460.+(field-.5)*354.>p.y)depth=d;
      else previous=d;
    }
    float distant=smoothstep(39.,106.,stride);
    depth=mix(depth,meanDepth/coverage,distant);
    vec2 uv=alpineCloudUV(cameraPosition.xz+ray.xz*depth);
    vec2 crowns=rolls(uv,lod*.65);
    vec2 eddies=textureLod(alpineDetail,uv.yx*5.0+.18,lod+.5).rg;
    float roughness=(crowns.y-.52)*.52+(eddies.x+eddies.y-1.)*.31;
    float value=1.06*scattering/coverage-.115+roughness*smoothstep(.33,.98,coverage)*(1.-.82*distant);
    float light=.5+.51*tanh(2.38*(value-.5));
    vec3 cloud=mix(vec3(.009,.022,.049),vec3(.31,.46,.67),light*light);
    cloud=mix(cloud*(1.+.64*lightning),haze,1.-exp(-min(limit,depth)*.000165));
    return mix(background,cloud,coverage*smoothstep(.024,.11,-ray.y));
  }
`

const weatherShader = alpineAtmosphere+`
  uniform vec2 strikeCenter;
  uniform sampler2D channelMap, mountainLight;

  // Patch over the photographed bolt so only simulated strikes are visible.
  vec3 alpineSky(vec2 uv,float bias){
    float upper=smoothstep(.485,.557,uv.y);
    float centre=mix(.288,.303,upper);
    float width=mix(.004,.042,upper);
    float mask=1.-smoothstep(width,width+mix(.01,.031,upper),abs(uv.x-centre));
    mask*=smoothstep(.466,.482,uv.y)*(1.-smoothstep(.741,.823,uv.y));
    vec3 original=texture2D(mountainLight,uv,bias).rgb;
    if(mask<=0.)return original;
    vec3 storm=texture2D(mountainLight,uv+vec2(.418,.003),bias).rgb;
    vec3 valley=texture2D(mountainLight,uv-vec2(.037,.004),bias).rgb;
    return mix(original,mix(valley,storm,smoothstep(.49,.543,uv.y)),mask);
  }

  vec3 weather(vec3 direction,float bias){
    vec3 ray=normalize(direction);
    vec2 directionXZ=mapDirection(ray.xz);
    float azimuth=fract(.5+atan(directionXZ.x,-directionXZ.y)/6.2831853);
    float elevation=atan(ray.y,length(ray.xz));
    float height=.52+.73*elevation;
    // Lift the panorama's lower UV into the clean cloud portion of the image.
    float cloudHeight=.633+.367*clamp((height-.51)/.49,0.,1.);
    vec3 c=alpineSky(vec2(.05+.9*azimuth,cloudHeight),bias);
    // Crossfade the ends of the photograph across the aft heading.
    float seam=fract(azimuth+.5)-.5;
    if(abs(seam)<.09){
      vec3 west=alpineSky(vec2(.95+.9*seam,cloudHeight),bias);
      vec3 east=alpineSky(vec2(.05+.9*seam,cloudHeight),bias);
      c=mix(west,east,smoothstep(-.09,.09,seam));
    }
    // Transition from the distant atmosphere to the storm ceiling without a horizon seam.
    vec3 haze=alpineHaze(ray);
    float photo=smoothstep(.005,.105,elevation);
    c=mix(haze,c,photo);
    if(elevation<-.024&&bias<.01){
      c=cloudSea(ray,haze,12500.);
    }
    // A high cloud deck intersects the view ray on a horizontal plane.
    // Smaller eddies share the fog's world-space velocity, even directly overhead.
    if(height>.71){
      vec2 skyPoint=cameraPosition.xz+ray.xz*(164.-cameraPosition.y)/max(ray.y,.08);
      vec2 uv=(mapPosition(skyPoint)-upperCloudDrift)/vec2(480.,${cloudSpan}.);
      float field=textureLod(cloudMap,vec3(uv.x,.65,uv.y),0.).r;
      field+=.26*(textureLod(cloudMap,vec3(uv.x*5.,.1,uv.y*5.),0.).r-.5);
      vec3 overcast=mix(vec3(.012,.022,.043),vec3(.091,.13,.196),smoothstep(.31,.77,field));
      c=mix(c,overcast,smoothstep(.71,.97,height));
    }
    if(lightning>0.){
      float offset=fract(azimuth-strikeCenter.x+.5)-.5;
      vec2 d=vec2(offset*11.,(height-strikeCenter.y)*3.7);
      vec2 p=d+.5;
      vec4 stroke=texture2D(channelMap,clamp(p,0.,1.),bias);
      // Fade the channel into cloud before the texture edge can streak.
      stroke.a*=1.-smoothstep(.42,.5,max(abs(d.x),abs(d.y)));
      float haze=exp(-5.*dot(d,d));
      vec2 crown=d-vec2(0.,.41);
      float cloud=exp(-19.*dot(crown,crown));
      c+=lightning*(c*(.24+1.32*haze)+vec3(.11,.23,.48)*(.85*haze+1.6*cloud)
         +stroke.rgb*stroke.a*3.45*smoothstep(.02,.087,p.y)*smoothstep(-.1,.03,ray.y));
    }
    vec4 fog=cloudFog(ray,bias>0.?220.:360.,bias>0.?3:8);
    return mix(c,fog.rgb,fog.a*(.44+.56*smoothstep(.38,.94,fog.a)));
  }
`

function buildCabinMask(){
  const size=[80,40,192]
  const data=new Uint8Array(size[0]*size[1]*size[2]).fill(255)
  for(const [lo,hi] of shelteredRooms){
    const voxel=(n,axis)=>(n-cabinMaskMin[axis])*size[axis]/cabinMaskSpan[axis]
    // Cover every voxel intersecting a cabin and one filter width outside.
    const start=lo.map((n,axis)=>Math.floor(voxel(n-.25,axis)))
    const end=hi.map((n,axis)=>Math.ceil(voxel(n+.25,axis)))
    for(let z=start[2];z<end[2];z++)for(let y=start[1];y<end[1];y++){
      const row=(z*size[1]+y)*size[0]
      data.fill(0,row+start[0],row+end[0])
    }
  }
  const texture=new T.Data3DTexture(data,...size)
  texture.format=T.RedFormat
  texture.minFilter=texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}

function buildCloudMap(){
  const size=64
  const data=new Uint8Array(size**3)
  let seed=192237
  const layers=[4,8,16,32].map((width,index)=>({width,weight:[.48,.27,.16,.09][index],
    values:Float32Array.from({length:width**3},()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      return seed/4294967296
    })}))
  const lerp=(a,b,k)=>a+(b-a)*k
  for(let z=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let density=0
    for(const {width,weight,values} of layers){
      const scale=width/size
      const ix=Math.floor(x*scale),iy=Math.floor(y*scale),iz=Math.floor(z*scale)
      const smooth=t=>t*t*(3-2*t)
      const tx=smooth(x*scale-ix),ty=smooth(y*scale-iy),tz=smooth(z*scale-iz)
      const voxel=(dx,dy,dz)=>values[((iz+dz)%width*width+(iy+dy)%width)*width+(ix+dx)%width]
      const lower=lerp(lerp(voxel(0,0,0),voxel(1,0,0),tx),lerp(voxel(0,1,0),voxel(1,1,0),tx),ty)
      const upper=lerp(lerp(voxel(0,0,1),voxel(1,0,1),tx),lerp(voxel(0,1,1),voxel(1,1,1),tx),ty)
      density+=weight*lerp(lower,upper,tz)
    }
    data[(z*size+y)*size+x]=Math.round(255*density)
  }
  const texture=new T.Data3DTexture(data,size,size,size)
  texture.format=T.RedFormat
  texture.minFilter=texture.magFilter=T.LinearFilter
  texture.wrapS=texture.wrapT=texture.wrapR=T.RepeatWrapping
  texture.needsUpdate=true
  return texture
}

// A new fractal channel is rasterized only at the start of a strike.
// Every window sees the same channel for the lifetime of the strike.
function bolt(canvas,cycle){
  const ctx=canvas.getContext('2d')
  let seed=cycle*7537+617
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  ctx.clearRect(0,0,512,512)
  ctx.lineJoin=ctx.lineCap='round'
  function segment(x,y,u,v,n){
    if(!n){ctx.lineTo(u,v);return}
    const shift=(random()-.5)*.4
    const cx=(x+u)*.5+(v-y)*shift,cy=(y+v)*.5-(u-x)*shift
    segment(x,y,cx,cy,n-1)
    segment(cx,cy,u,v,n-1)
  }
  const path=[[256,20]]
  for(let i=1;i<=9;i++){
    const prev=path[i-1]
    path.push([prev[0]+(random()-.51)*52,20+52*i])
  }
  for(let i=1;i<8;i++){
    const [x,y]=path[i]
    ctx.beginPath()
    ctx.moveTo(x,y)
    segment(x,y,x+(i%2?1:-1)*(52+random()*100),y+random()*97+28,5)
    ctx.strokeStyle='rgba(168,210,255,.72)'
    ctx.lineWidth=1.5
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(...path[0])
  for(let i=1;i<path.length;i++)segment(...path[i-1],...path[i],5)
  for(const [width,color] of [[41,'rgba(68,155,255,.06)'],[12,'rgba(146,188,255,.24)'],[2.8,'white']]){
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.stroke()
  }
}

export async function createStorm(scene){
  const [panorama,raw]=await Promise.all([
    new T.TextureLoader().loadAsync(import.meta.env.BASE_URL+'alps.png'),
    fetch(import.meta.env.BASE_URL+'alpine-detail.bin').then(r=>r.arrayBuffer())
  ])
  if(raw.byteLength!==1024**2*4)throw Error('Invalid alpine detail data')
  const detail=new T.DataTexture(new Uint8Array(raw),1024,1024)
  detail.wrapS=detail.wrapT=T.RepeatWrapping
  detail.generateMipmaps=true
  detail.minFilter=T.LinearMipmapLinearFilter
  detail.magFilter=T.LinearFilter
  detail.needsUpdate=true
  panorama.colorSpace=T.SRGBColorSpace
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const channel=new T.CanvasTexture(canvas)
  const distance={value:0}, flash={value:0}, strike={value:new T.Vector2()}
  const initial=flightAt(0)
  const volume={
    crossDrift:{value:0},flightDistance:distance,lightning:flash,
    flightOrigin:{value:new T.Vector2(initial.x,initial.z)},
    flightBearing:{value:new T.Vector2(Math.cos(initial.heading),Math.sin(initial.heading))},
    upperCloudDrift:{value:new T.Vector2()},
    cloudMap:{value:buildCloudMap()},cabinMask:{value:buildCabinMask()}
  }
  const uniforms={...volume,alpineDetail:{value:detail},lowCloudDrift:{value:new T.Vector2()},strikeCenter:strike,
    channelMap:{value:channel},mountainLight:{value:panorama}}
  function bind(shader){
    Object.assign(shader.uniforms,uniforms)
    shader.fragmentShader=weatherShader+shader.fragmentShader
  }
  const foggedMaterials=new WeakSet()
  function applyFog(root){
    root.traverse(node=>{
      const materials=Array.isArray(node.material)?node.material:[node.material]
      for(const material of materials){
        if(!material?.fog || material.isShaderMaterial || foggedMaterials.has(material))continue
        foggedMaterials.add(material)
        const compile=material.onBeforeCompile
        const cacheKey=material.customProgramCacheKey()
        material.customProgramCacheKey=()=>cacheKey+'|stormFog'
        material.onBeforeCompile=function(shader,renderer){
          compile.call(this,shader,renderer)
          Object.assign(shader.uniforms,volume)
          shader.vertexShader='varying vec3 stormViewPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
            #include <project_vertex>
            stormViewPosition=mvPosition.xyz;`)
          // The lounge floor already binds weather for its window reflection.
          const fogHeader=shader.fragmentShader.includes(cloudShader)?'':cloudShader
          shader.fragmentShader=fogHeader+'\nvarying vec3 stormViewPosition;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',`
            float stormRange=length(stormViewPosition);
            vec3 stormRay=transpose(mat3(viewMatrix))*stormViewPosition/max(stormRange,.001);
            vec4 surfaceFog=cloudFog(stormRay,min(stormRange,360.),3);
            gl_FragColor.rgb=mix(gl_FragColor.rgb,surfaceFog.rgb,surfaceFog.a);
            #include <tonemapping_fragment>`)
        }
        material.needsUpdate=true
      }
    })
  }
  const material=new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec3 skyDirection;
      void main(){
        skyDirection=position;
        // Carry only the observer's rotation into the sky pass.
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:weatherShader+`
      varying vec3 skyDirection;
      void main(){
        gl_FragColor=vec4(weather(skyDirection,0.),1.);
        #include <colorspace_fragment>
      }`
  })
  const sky=new T.Mesh(new T.SphereGeometry(30,48,24),material)
  sky.frustumCulled=false
  sky.renderOrder=10
  scene.add(sky)
  const fill=new T.HemisphereLight(0xc0ddff,0x758aa3,0)
  scene.add(fill)

  const strikeTimes=[3.3,5.25,2.16,4.67,3.88]
  const strikeHeadings=[.50,.73,.18,.36,.91]
  let boltCycle=-1, previousTime=0
  function update(time,flashes=true,thunder,wind){
    // Cabin turbulence uses the ship frame. Distant cloud layers share
    // the terrain frame and drift at wind speed independently of flight.
    distance.value=(wind?.aft??time*airspeed)%cloudSpan
    volume.crossDrift.value=wind?.across??0
    const {x,z,heading}=flightAt(time)
    volume.flightOrigin.value.set(x,z)
    volume.flightBearing.value.set(Math.cos(heading),Math.sin(heading))
    volume.upperCloudDrift.value.set((3.2*time)%480,(5.8*time)%cloudSpan)
    uniforms.lowCloudDrift.value.set((1.7*time)%4608,(3.8*time)%4096)
    const cycle=Math.floor(time/8)
    const variant=cycle%strikeTimes.length
    const strikeTime=cycle*8+strikeTimes[variant]
    const age=time-strikeTime
    if(age>=0 && age<.5 && previousTime<strikeTime)thunder?.(variant)
    previousTime=time
    const pulse=(t,d)=>Math.max(0,1-Math.abs(age-t)/d)**2
    flash.value=flashes?pulse(0,.128)+.63*pulse(.236,.167):0
    fill.intensity=.48*flash.value
    if(flash.value>0 && boltCycle!==cycle){
      boltCycle=cycle
      strike.value.set(strikeHeadings[variant],.625)
      bolt(canvas,cycle)
      channel.needsUpdate=true
    }
    return flash.value
  }
  return {update,bind,applyFog,uniforms}
}
