import {chromium} from 'playwright'
import {writeFile,mkdir} from 'node:fs/promises'
import {createServer} from 'vite'
import {cameras,cameraKeys} from '../src/cameras.js'
import assert from 'node:assert/strict'
const server=await createServer({server:{host:'127.0.0.1',port:5292,watch:null,hmr:false}})
await server.listen()
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const folder='review/'+(process.argv[2]||'desktop')
await mkdir(folder,{recursive:true})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}})
  page.setDefaultTimeout(150000)
  page.on('pageerror',e=>{errors.push(e);console.log(e)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
  const views=(process.argv[3]||'1,9,8,10').split(',').map(Number)
  await page.goto(server.resolvedUrls.local[0]+'?review&cam='+views[0]+(process.env.REVIEW_WEATHER?'&weather='+encodeURIComponent(process.env.REVIEW_WEATHER):''))
  for(const id of views){
    if(id!==views[0])await page.keyboard.press(cameraKeys[id-1])
    await page.waitForSelector('body[data-render="'+id+'"]',{state:'attached'})
    const {w,h,url,aa,gpu}=await page.locator('canvas').evaluate(c=>{
      const gl=c.getContext('webgl2')
      return {w:c.width,h:c.height,url:c.toDataURL(),aa:gl.getContextAttributes().antialias,gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}
    })
    assert(w>=1920&&h>=1080&&url.length>60000)
    const name=cameras[id-1][0]
    await writeFile(folder+'/'+name+'.png',Buffer.from(url.split(',')[1],'base64'))
    console.log(name,w,h,aa,gpu)
    if(id===1){
      await page.keyboard.press('h')
      await page.screenshot({path:folder+'/Menu.png'})
      await page.keyboard.press('h')
    }
  }
  if(process.argv.includes('--play')){
    await page.keyboard.press('h')
    await page.click('#play')
    await page.waitForFunction(()=>document.pointerLockElement&&document.querySelector('#status').textContent.includes('WAVE 1'))
    await page.screenshot({path:folder+'/Opening.png'})
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>document.querySelector('#play').textContent==='Resume')
    console.log('Opening wave rendered')
  }
  assert.equal(errors.length,0)
}finally{await browser.close();await server.close()}
