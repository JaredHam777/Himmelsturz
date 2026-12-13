import * as T from 'three'

const cloudSpan=768
const cloudShader = `
  uniform float flightDistance, crossDrift, lightning;
  uniform highp sampler3D cloudMap;

  vec4 cloudFog(vec3 ray,float range,int samples){
    float stepSize=range/float(samples);
    float depth=0.;
    float highCloud=0.;
    vec3 origin=cameraPosition-vec3(crossDrift,0.,flightDistance);
    for(int i=0;i<8;i++){
      if(i>=samples)break;
      vec3 p=origin+ray*(float(i)+.5)*stepSize;
      vec3 uv=p/vec3(480.,144.,${cloudSpan}.);
      float field=textureLod(cloudMap,uv,0.).r;
      float edge=smoothstep(-115.,-25.,p.y)*(1.-smoothstep(42.,135.,p.y));
      float density=edge*smoothstep(.35,.70,field);
      depth+=density;
      highCloud+=density*smoothstep(-45.,100.,p.y);
    }
    float opacity=1.-exp(-stepSize*depth*.0042);
    float altitude=highCloud/max(depth,.001);
    vec3 color=mix(vec3(.045,.066,.103),vec3(.105,.143,.204),altitude);
    return vec4(color+lightning*vec3(.08,.13,.24),opacity);
  }
`

const weatherShader = cloudShader+`
  uniform vec2 strikeCenter;
  uniform sampler2D channelMap, mountainLight;

  // Patch over the photographed strike while keeping the ridge stationary.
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
    float azimuth=fract(.5+atan(ray.x,-ray.z)/6.2831853);
    float elevation=atan(ray.y,length(ray.xz));
    float height=.52+.73*elevation;
    vec3 c=alpineSky(vec2(.05+.9*azimuth,height),bias);
    // Crossfade the ends of the photograph across the aft heading.
    float seam=fract(azimuth+.5)-.5;
    if(abs(seam)<.09){
      vec3 west=alpineSky(vec2(.95+.9*seam,height),bias);
      vec3 east=alpineSky(vec2(.05+.9*seam,height),bias);
      c=mix(west,east,smoothstep(-.09,.09,seam));
    }
    float peak=1.-smoothstep(.005,.064,abs(.05+.9*azimuth-.616));
    // A high cloud deck intersects the view ray on a horizontal plane.
    // Smaller eddies share the fog's world-space velocity, even directly overhead.
    if(height>.62){
      vec2 skyPoint=cameraPosition.xz+ray.xz*(164.-cameraPosition.y)/max(ray.y,.08);
      skyPoint-=vec2(crossDrift,flightDistance);
      vec2 uv=skyPoint/vec2(480.,${cloudSpan}.);
      float field=textureLod(cloudMap,vec3(uv.x,.65,uv.y),0.).r;
      field+=.26*(textureLod(cloudMap,vec3(uv.x*5.,.1,uv.y*5.),0.).r-.5);
      vec3 overcast=mix(vec3(.012,.022,.043),vec3(.091,.13,.196),smoothstep(.31,.77,field));
      c=mix(c,overcast,smoothstep(.62+.08*peak,.91,height));
    }
    c=mix(c,vec3(.027,.051,.079),1.-smoothstep(-.2,.085,height));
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
         +stroke.rgb*stroke.a*3.45*smoothstep(.02,.087,p.y));
    }
    vec4 fog=cloudFog(ray,bias>0.?220.:360.,bias>0.?3:8);
    return mix(c,fog.rgb,fog.a);
  }
`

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
  const panorama=await new T.TextureLoader().loadAsync(import.meta.env.BASE_URL+'alps.png')
  panorama.colorSpace=T.SRGBColorSpace
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const channel=new T.CanvasTexture(canvas)
  const distance={value:0}, flash={value:0}, strike={value:new T.Vector2()}
  const volume={crossDrift:{value:0},flightDistance:distance,lightning:flash,cloudMap:{value:buildCloudMap()}}
  const uniforms={...volume,strikeCenter:strike,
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
          shader.fragmentShader=cloudShader+'\nvarying vec3 stormViewPosition;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',`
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
    // The ship flies along -Z, so cloud features move past it along +Z.
    distance.value=(wind?.aft??time*24)%cloudSpan
    volume.crossDrift.value=wind?.across??0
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
  return {update,bind,applyFog}
}
