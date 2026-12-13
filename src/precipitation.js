import * as T from 'three'
import {shelterShader} from './shelter.js'

// World-space particles tile around the camera. Wrapping happens beyond the
// fade radius so turning, sprinting or rappelling doesn't drag the field.
export function precipitation(scene){
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
  const count=18000,seeds=new Float32Array(count*4)
  let seed=7391
  for(let i=0;i<seeds.length;i++)seeds[i]=(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  geo.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
  const uniforms={motion:{value:new T.Vector4()},flake:{value:0},seconds:{value:0},strength:{value:0}}
  const mat=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:shelterShader+`
      attribute vec4 seed;
      uniform vec4 motion;
      uniform float flake,seconds;
      varying vec2 coord;
      varying float alpha;
      void main(){
        float fall=mix(10.+seed.w*5.,1.6+seed.w*1.9,flake);
        float flutter=mix(.12,1.,flake);
        float flutterRate=1.3+seed.w*1.9;
        float phase=seed.x*90.+seconds*flutterRate;
        float secondary=seed.y*75.+seconds*(2.9+seed.z);
        vec3 p=(seed.xyz-.5)*52.+vec3(motion.x,-seconds*fall,motion.y);
        p+=flutter*vec3(.88*sin(phase)+.25*sin(secondary),
                        .23*cos(phase*1.4)+.10*sin(secondary),
                        .58*cos(phase+seed.z*5.)+.32*cos(secondary));
        vec3 delta=mod(p-cameraPosition+26.,52.)-26.;
        p=cameraPosition+delta;
        float d=length(delta);
        vec3 drift=vec3(motion.z,-fall,motion.w);
        vec3 localWind=drift+flutter*vec3(
          .88*flutterRate*cos(phase)+.25*(2.9+seed.z)*cos(secondary),
          -.322*flutterRate*sin(phase*1.4)+.1*(2.9+seed.z)*cos(secondary),
          -.58*flutterRate*sin(phase+seed.z*5.)-.32*(2.9+seed.z)*sin(secondary));
        if(d>25.){
          alpha=0.;
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        alpha=(1.-smoothstep(16.,25.,d))*smoothstep(.75,3.,d)*(.48+.52*seed.w);
        // Trace against the incoming path, with only a small contribution
        // from individual eddies so the rain shadow moves with the gust.
        alpha*=exposure(p,normalize(-mix(drift,localWind,.24)));
        vec3 v=(viewMatrix*vec4(localWind,0.)).xyz;
        vec3 c=(viewMatrix*vec4(p,1.)).xyz;
        vec2 projected=v.xy+c.xy*v.z/max(.1,-c.z);
        vec2 dir=normalize(projected+vec2(.0001));
        float width=mix(.008,.019+.023*seed.w,flake);
        float extent=width+min(36.,length(projected))*mix(.011,.00065,flake);
        c.xy+=dir*position.y*extent+vec2(-dir.y,dir.x)*position.x*width;
        coord=position.xy;
        gl_Position=projectionMatrix*vec4(c,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      varying float alpha;
      uniform float strength,flake;
      void main(){
        float coverage=1.-smoothstep(.08,1.,dot(coord,coord));
        gl_FragColor=vec4(vec3(.72,.84,1.),coverage*strength*alpha*mix(.44,.96,flake));
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false
  mesh.renderOrder=11
  scene.add(mesh)
  return (time,spell,wind,flash,id)=>{
    mesh.visible=spell.kind!=='dry'&&spell.amount>0&&!['engine','lower','lab','radio'].includes(id)
    if(!mesh.visible)return
    const snow=spell.kind==='snow'
    geo.instanceCount=snow?10500:count
    uniforms.motion.value.set(wind.across,wind.aft,wind.x,wind.z)
    uniforms.seconds.value=time
    uniforms.flake.value=Number(snow)
    uniforms.strength.value=spell.amount*(1+.45*flash)
  }
}
