import * as T from 'three'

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
    vertexShader:`
      attribute vec4 seed;
      uniform vec4 motion;
      uniform float flake,seconds;
      varying vec2 coord;
      varying float alpha;
      void main(){
        float fall=mix(10.+seed.w*5.,1.6+seed.w*1.9,flake);
        float phase=seed.x*90.+seconds*(1.4+seed.w);
        vec3 p=(seed.xyz-.5)*52.+vec3(motion.x,-seconds*fall,motion.y);
        p.xy+=flake*vec2(.66*sin(phase),.21*cos(phase*1.4));
        vec3 delta=mod(p-cameraPosition+26.,52.)-26.;
        p=cameraPosition+delta;
        float d=length(delta);
        alpha=(1.-smoothstep(16.,25.,d))*smoothstep(.75,3.,d)*(.48+.52*seed.w);
        // Keep the cabin, glazing and the gas cell dry. Allow weather around
        // the two exposed stair entrances and on the open upper walk.
        float t=clamp((p.z+78.)/145.,0.,1.);
        float profile=pow(max(0.,sin(3.14159*(t+.20*t*(1.-t)))),.32+.13*t);
        float radius=profile*(19.6+3.2*(t-.5));
        float top=17.+profile*(1.1+11.35*sqrt(max(0.,1.-pow(abs(p.x)/max(radius,.01),2.))));
        if((abs(p.x)<radius && p.y<top+.12 && p.y>5.) ||
           (abs(p.x)<16.85 && abs(p.z-6.)<15. && p.y<=5.) ||
           (abs(p.x)<13. && p.z> -44. && p.z<48. && p.y<6.) ||
           (abs(p.x)<8. && p.z> -12. && p.z<24. && p.y<31.))alpha=0.;
        vec3 v=(viewMatrix*vec4(motion.z,-fall,motion.w,0.)).xyz;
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
