import * as T from 'three'

// Clone a nearby clear patch of the same cloud deck over the photographed
// strike. Narrow the sample near the valley so the distant ridge stays put.
const cleanClouds = `
  vec3 alpineSky(sampler2D skyImage, vec2 uv, float bias){
    float upper=smoothstep(.485,.557,uv.y);
    float centre=mix(.288,.303,upper);
    float width=mix(.004,.042,upper);
    float mask=1.-smoothstep(width,width+mix(.01,.031,upper),abs(uv.x-centre));
    mask*=smoothstep(.466,.482,uv.y)*(1.-smoothstep(.741,.823,uv.y));
    vec3 original=texture2D(skyImage,uv,bias).rgb;
    vec3 storm=texture2D(skyImage,uv+vec2(.418,.003),bias).rgb;
    vec3 valley=texture2D(skyImage,uv-vec2(.037,.004),bias).rgb;
    return mix(original,mix(valley,storm,smoothstep(.49,.543,uv.y)),mask);
  }
`

// A new fractal channel is rasterized only at the start of a strike.
// Both decks derive the same channel from the same storm cycle.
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

export function stormSky(material){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const channel=new T.CanvasTexture(canvas)
  const clock={value:1}, flash={value:0}, strike={value:new T.Vector2()}
  const uniforms={weatherTime:clock,lightning:flash,strikeCenter:strike,channelMap:{value:channel}}
  function bind(shader){
    Object.assign(shader.uniforms,uniforms)
    shader.fragmentShader=`
      uniform float weatherTime, lightning;
      uniform vec2 strikeCenter;
      uniform sampler2D channelMap;
      ${cleanClouds}
      vec3 weather(sampler2D panorama,vec2 uv,float bias){
        // Shear only the upper sky. Keep the highest peak and the snowy
        // horizon stationary while cloud layers at different heights drift.
        float peak=1.-smoothstep(.005,.064,abs(uv.x-.616));
        float height=smoothstep(.535+.089*peak,.66+.058*peak,uv.y);
        float t=weatherTime;
        vec2 flow=vec2(.039*sin(.111*t)+.009*sin(.215*t+8.*uv.y),
                       .006*sin(t*.23+uv.x*22.));
        vec3 c=alpineSky(panorama,uv+flow*height,bias);
        if(lightning>0.){
          vec2 d=(uv-strikeCenter)*vec2(6.7,3.7);
          vec2 p=d+.5;
          vec4 stroke=texture2D(channelMap,clamp(p,.0,1.),bias);
          float haze=exp(-5.*dot(d,d));
          float cloud=exp(-19.*dot(d-vec2(0.,.41),d-vec2(0.,.41)));
          c+=lightning*(c*(.31+1.32*haze)+vec3(.11,.23,.48)*(.85*haze+1.6*cloud)
             +stroke.rgb*stroke.a*3.45*smoothstep(.02,.087,p.y));
        }
        return c;
      }
    `+shader.fragmentShader
  }
  material.onBeforeCompile=shader=>{
    bind(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor.rgb*=weather(map,vMapUv,0.);')
  }
  let previous=-1
  function update(time,flashes=true){
    clock.value=time
    if(!flashes){flash.value=0;return 0}
    const cycle=Math.floor(time/8)
    const age=time-cycle*8-[3.3,5.25,2.16,4.67,3.88][cycle%5]
    const pulse=(t,d)=>Math.max(0,1-Math.abs(age-t)/d)**2
    flash.value=pulse(0,.128)+.63*pulse(.236,.167)
    if(flash.value>0 && previous!==cycle){
      previous=cycle
      strike.value.set([.389,.549,.321,.687,.424][cycle%5],.625)
      bolt(canvas,cycle)
      channel.needsUpdate=true
    }
    return flash.value
  }
  return {update,bind}
}
