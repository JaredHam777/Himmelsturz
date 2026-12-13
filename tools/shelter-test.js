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
    const camera=new T.Camera()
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
      upperStair:exposure([-6.6,23,29],[0,1,-.4]),
      upperStairUnderRoof:exposure([-6.6,23,29],[0,1,-2]),
      verticalOverHall:exposure([0,2,6],[0,1,0]),
      blowIntoHall:exposure([0,2,6],[0,1,-2.5]),
      blownBehindBalloon:exposure([balloonEdge.x,5,29],[.6,1,0]),
      blownIntoGap:exposure([balloonEdge.x,5,29],[-.6,1,0])
    }
    renderer.dispose()
    return result
  })
  assert.deepEqual(errors,[])
  for(const name of ['insideLounge','insideBridge','insideMachinery','insideBalloon','verticalOverHall','blownBehindBalloon']){
    assert(samples[name]<.05,`${name} should be sheltered`)
  }
  for(const name of ['roof','upperStair','blownIntoGap'])assert(samples[name]>.95,`${name} should be exposed`)
  assert(samples.upperStairUnderRoof<.2,'The relocated stair should be partly sheltered by the roof walk')
  assert(samples.blowIntoHall>.2&&samples.blowIntoHall<.8,'Wind should carry some precipitation into the hall')
  console.log('Directional shelter passed for the gas cells, cabins, exposed stairs and hall')
}finally{
  await browser.close()
  await server.close()
}
