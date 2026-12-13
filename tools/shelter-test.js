import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const server=await createServer({server:{hmr:false,watch:null,port:0,host:'127.0.0.1'}})
await server.listen()
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
  await page.goto(server.resolvedUrls.local[0]+'src/clips.json?raw')
  const samples=await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.module.js')
    const {shelterShader}=await import('/src/shelter.js')
    const {envelopeBow,envelopeLength,envelopePoint}=await import('/src/envelope.js')
    const {createStorm}=await import('/src/storm.js')
    const renderer=new T.WebGLRenderer()
    const target=new T.WebGLRenderTarget(1,1)
    const uniforms={point:{value:new T.Vector3()},upstream:{value:new T.Vector3()}}
    const material=new T.ShaderMaterial({
      uniforms,
      vertexShader:'void main(){ gl_Position=vec4(position,1.); }',
      fragmentShader:shelterShader+`
        uniform vec3 point,upstream;
        void main(){ gl_FragColor=vec4(vec3(exposure(point,upstream)),1.); }
      `
    })
    const scene=new T.Scene()
    scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
    const camera=new T.PerspectiveCamera()
    renderer.setRenderTarget(target)
    const pixel=new Uint8Array(4)
    function exposure(point,ray){
      uniforms.point.value.set(...point)
      uniforms.upstream.value.set(...ray).normalize()
      renderer.render(scene,camera)
      renderer.readRenderTargetPixels(target,0,0,1,1,pixel)
      return pixel[0]/255
    }
    const balloonCenter=envelopePoint(Math.PI/2,(6-envelopeBow)/envelopeLength,1)
      .lerp(envelopePoint(-Math.PI/2,(6-envelopeBow)/envelopeLength,1),.5)
    const balloonEdge=envelopePoint(-Math.PI/2,(29-envelopeBow)/envelopeLength,1)
    const result={
      insideLounge:exposure([-13,2,6],[0,1,-2]),
      insideBridge:exposure([0,2,-37],[0,1,-2]),
      insideMachinery:exposure([0,-4,3],[0,1,-2]),
      insideBalloon:exposure(balloonCenter.toArray(),[0,1,-2]),
      roof:exposure([0,32,6],[0,1,-2]),
      upperStair:exposure([-8,4,29],[0,1,.5]),
      underCatwalk:exposure([4,5,22],[0,1,0]),
      verticalOverHall:exposure([0,2,6],[0,1,0]),
      blowIntoHall:exposure([0,2,6],[0,1,-2.5]),
      blownBehindBalloon:exposure([balloonEdge.x,5,29],[.6,1,0]),
      blownIntoGap:exposure([balloonEdge.x,5,29],[-.6,1,0])
    }
    // Exercise the actual storm shader against the same room bounds as the
    // precipitation. The coordinates here are independent of the active room.
    const storm=await createStorm(new T.Scene())
    const fog={uniforms:{ray:{value:new T.Vector3(0,0,1)},range:{value:12}},
      fragmentShader:`
        uniform vec3 ray;
        uniform float range;
        void main(){ gl_FragColor=vec4(vec3(cloudFog(ray,range,3).a),1.); }
      `}
    storm.bind(fog)
    const fogMaterial=new T.ShaderMaterial({...fog,vertexShader:material.vertexShader})
    scene.children[0].material=fogMaterial
    scene.children[0].frustumCulled=false
    function fogOpacity(observer,direction,range,time){
      camera.position.set(...observer)
      fog.uniforms.ray.value.set(...direction)
      fog.uniforms.range.value=range
      storm.update(time,false)
      renderer.render(scene,camera)
      renderer.readRenderTargetPixels(target,0,0,1,1,pixel)
      return pixel[0]/255
    }
    result.cabinFog=fogOpacity([-12,2,0],[0,0,1],12,0)
    result.machineryFog=fogOpacity([0,-3,-6],[0,0,1],12,0)
    result.hallFog=Array.from({length:16},(_,i)=>fogOpacity([0,3,-10],[0,0,1],35,i*.9))
    result.catwalkFog=Array.from({length:16},(_,i)=>fogOpacity([-8,8,-10],[0,0,1],35,i*.9))
    // Measure one sightline twice, allowing the second ray to continue into
    // the protected cabin. Its contribution must stop at the wall.
    result.windowFog=[
      fogOpacity([20,2,4],[-1,0,0],3.5,4),
      fogOpacity([20,2,4],[-1,0,0],9,4)
    ]
    fogMaterial.dispose()
    renderer.dispose()
    return result
  })
  assert.deepEqual(errors,[])
  for(const name of ['insideLounge','insideBridge','insideMachinery','insideBalloon','blownBehindBalloon']){
    assert(samples[name]<.05,`${name} should be sheltered`)
  }
  for(const name of ['roof','upperStair','blownIntoGap'])assert(samples[name]>.9,`${name} should be exposed (${samples[name]})`)
  assert(samples.underCatwalk>.3&&samples.underCatwalk<.45,'The new grating should partially shelter the space below')
  assert(samples.verticalOverHall>.04&&samples.verticalOverHall<.15,'The existing roof crosswalk blocks most vertical precipitation')
  assert(samples.blowIntoHall>.2&&samples.blowIntoHall<.8,'Wind should carry some precipitation into the hall')
  assert(samples.cabinFog===0&&samples.machineryFog===0,'Interior rooms should exclude volumetric fog')
  for(const name of ['hallFog','catwalkFog']){
    const peak=Math.max(...samples[name]),low=Math.min(...samples[name])
    assert(peak>.3&&peak-low>.2,`Moving banks should produce transient visibility loss in ${name}: ${samples[name]}`)
  }
  assert(Math.abs(samples.windowFog[1]-samples.windowFog[0])<.05,'Fog must stop at the cabin wall when viewed from outside')
  console.log('Directional precipitation shelter and moving fog passed for the open hall, upper walks and cabins')
}finally{
  await browser.close()
  await server.close()
}
