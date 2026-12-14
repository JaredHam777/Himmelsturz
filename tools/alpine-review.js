import {lapSeconds} from '../src/circuit.js'
import assert from 'node:assert/strict'
import {mkdir, writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {createServer} from 'vite'

const cameras = [
  {index:28, name:'starboard', eye:[44,31,0], target:[1000,-52,-440], fov:64},
  {index:29, name:'port', eye:[-44,31,0], target:[-1000,-52,-380], fov:64},
  {index:30, name:'forward', eye:[0,31,-86], target:[100,-55,-1000], fov:68},
  {index:31, name:'aft', eye:[0,31,79], target:[-100,-55,1000], fov:68},
  {index:34, name:'downward', eye:[46,31,0], target:[80,-1000,0], fov:62}
]
const views = [
  ...cameras.map(camera=>({name:camera.name, camera:camera.index+1, time:1})),
  {name:'starboard-42s', camera:29, time:42},
  {name:'forward-165s', camera:31, time:165},
  ...[0,1,2,3,4].map(i=>({name:'circuit-'+i,camera:29,time:i*lapSeconds/4})),
  {name:'mid-pass', camera:30, time:670},
  {name:'approach', camera:29, time:1180},
  {name:'lightning', camera:29, time:3.3},
  {name:'lounge', camera:9, time:1},
  {name:'port-lounge', camera:32, time:42, stock:true},
  {name:'roof', camera:25, time:1}
]
const requested = process.argv.slice(2).flatMap(arg=>arg.split(',')).filter(Boolean)
if(requested.includes('--help')){
  console.log('Usage: node tools/alpine-review.js [view,view,...]')
  console.log(views.map(view=>view.name).join(', '))
  process.exit(0)
}
const selected = requested.length ? requested.map(name=>{
  const view = views.find(view=>view.name===name)
  assert(view, 'Unknown view '+name+'. See --help.')
  return view
}) : views

// This transform adjusts the review session only. The game keeps its survey
// cameras and timing, and the same rendering pipeline is used for both.
const reviewPlugin = {
  name:'alpine-review-cameras',
  enforce:'pre',
  transform(source,id){
    const path = id.replaceAll('\\','/')
    if(path.endsWith('/src/cameras.js')){
      assert(source.includes('export const deckAt='),'Survey deck export moved')
      const deckLookup = source.replace('export const deckAt=','const surveyDeckAt=')
      const customCameras = cameras.map(({index,name,eye,target,fov})=>
        `  cameras[${index}]=${JSON.stringify([name,eye,target,fov])}`).join('\n')
      return deckLookup+`
const alpineCameraIndices=${JSON.stringify(cameras.map(camera=>camera.index))}
const alpineCameraMode=!new URLSearchParams(location.search).has('stockCamera')
if(alpineCameraMode){
${customCameras}
}
export const deckAt=index=>alpineCameraMode&&alpineCameraIndices.includes(index)?'outside':surveyDeckAt(index)
`
    }
    if(path.endsWith('/src/main.js')){
      const reviewTime = 'const time=review?'
      assert(source.includes(reviewTime),'Survey time declaration moved')
      return source.replace(reviewTime,
        'const time=review&&params.has("alpineTime")?Number(params.get("alpineTime")):review?')
    }
  }
}

const server = await createServer({
  plugins:[reviewPlugin],
  server:{host:'127.0.0.1',port:5358,watch:null,hmr:false}
})
let browser
try{
  await server.listen()
  browser = await chromium.launch({args:['--enable-unsafe-swiftshader']})
  const page = await browser.newPage({viewport:{width:1280,height:720}})
  const folder = 'review/alpine'
  await mkdir(folder,{recursive:true})
  for(const {name,camera,time,stock} of selected){
    const errors = []
    const onError = error=>errors.push(String(error))
    const onConsole = message=>{
      if(message.type()==='error')errors.push(message.text())
    }
    page.on('pageerror',onError)
    page.on('console',onConsole)
    try{
      const params = new URLSearchParams({review:'',cam:String(camera),alpineTime:String(time),weather:'dry'})
      if(stock)params.set('stockCamera','1')
      const url = new URL('?' + params,server.resolvedUrls.local[0])
      await page.goto(url.href)
      await page.waitForSelector(`body[data-render="${camera}"]`,{state:'attached',timeout:90000})
      const frame = await page.locator('canvas').evaluate(canvas=>{
        const {width,height} = canvas
        const gl = canvas.getContext('webgl2')
        const gpu = gl.getExtension('WEBGL_debug_renderer_info')
        return {
          width,height,
          renderer:gl.getParameter(gpu?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),
          png:canvas.toDataURL('image/png').split(',')[1]
        }
      })
      assert.equal(errors.length,0,errors.join('\n'))
      assert.equal(frame.width,1280)
      assert.equal(frame.height,720)
      assert(frame.png.length>10000,'Render was empty')
      await writeFile(`${folder}/${name}.png`,Buffer.from(frame.png,'base64'))
      console.log(`${name} · ${time}s · ${frame.width}×${frame.height} · ${frame.renderer}`)
    }catch(error){
      if(errors.length)console.error(errors.join('\n'))
      throw error
    }finally{
      page.off('pageerror',onError)
      page.off('console',onConsole)
    }
  }
}finally{
  await browser?.close()
  await server.close()
}
