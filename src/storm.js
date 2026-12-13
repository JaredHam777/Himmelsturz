import * as T from 'three'

// Clone a nearby clear patch of the same cloud deck over the photographed
// strike. Narrow the sample near the valley so the distant ridge stays put.
const weatherShader = `
  uniform float weatherTime, lightning;
  uniform vec2 strikeCenter;
  uniform sampler2D channelMap, mountainLight;

  vec3 alpineSky(vec2 uv,float bias){
    // Drift the upper cloud layers while leaving the ridgeline in place.
    float peak=1.-smoothstep(.005,.064,abs(uv.x-.616));
    float height=smoothstep(.547+.089*peak,.69+.058*peak,uv.y);
    float t=weatherTime;
    uv+=height*vec2(.037*sin(.111*t)+.012*sin(.215*t+8.*uv.y),
                   .009*sin(t*.23+uv.x*22.));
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
    c=mix(c,vec3(.018,.038,.065),smoothstep(.87,1.15,height));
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
    return c;
  }
`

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
  const clock={value:1}, flash={value:0}, strike={value:new T.Vector2()}
  const uniforms={weatherTime:clock,lightning:flash,strikeCenter:strike,
    channelMap:{value:channel},mountainLight:{value:panorama}}
  function bind(shader){
    Object.assign(shader.uniforms,uniforms)
    shader.fragmentShader=weatherShader+shader.fragmentShader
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
  function update(time,flashes=true,thunder){
    clock.value=time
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
  return {update,bind}
}
