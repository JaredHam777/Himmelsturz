import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {cameras} from '../src/cameras.js'
const server=await createServer({server:{hmr:false,watch:null,port:5198,host:'127.0.0.1'}})
await server.listen()
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage({viewport:{width:960,height:640}})
  page.setDefaultTimeout(90000)
  const errors=[]
  page.on('pageerror',e=>{console.error(e);errors.push(e)})
  page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}})
  await mkdir('review',{recursive:true})
  await page.goto(server.resolvedUrls.local[0]+'?review'+(process.argv.includes('--lounge')?'&cam=9':''))
  await page.waitForSelector('body[data-render]',{state:'attached'})
  for(const [i,[name]] of cameras.entries()){
    if(i && process.argv.includes('--pair') && i>1)break
    if(process.argv.includes('--lounge')&&i<8)continue
    if(i && !(i===8 && process.argv.includes('--lounge')))await page.keyboard.press(String((i+1)%10))
    await page.waitForSelector('body[data-render="'+(i+1)+'"]',{state:'attached'})
    const data=await page.locator('canvas').evaluate(c=>c.toDataURL().split(',')[1])
    if(!data || data.length<30000)throw Error('Empty frame '+data?.length)
    await writeFile('review/'+name+'.png',Buffer.from(data,'base64'))
    console.log(name)
    if(i===0){
      const loaded=page.waitForResponse(r=>r.url().endsWith('/concept.png'))
      await page.keyboard.press('c')
      if(!(await loaded).ok())throw Error('Missing reference')
      await page.waitForSelector('#compare')
      await page.locator('#split').press('ArrowRight')
      const split=await page.locator('#compare').evaluate(o=>o.style.getPropertyValue('--split'))
      if(split!=='51%')throw Error('Comparison slider failed')
    }
    if(i===8){
      await page.keyboard.press('c')
      await page.waitForSelector('#compare')
      const position=await page.locator('#reference').evaluate(o=>getComputedStyle(o).backgroundPosition)
      if(position!=='100% 100%')throw Error('Lounge reference crop '+position)
      await page.keyboard.press('c')
    }
    if(i===1){
      const position=await page.locator('#reference').evaluate(o=>getComputedStyle(o).backgroundPosition)
      if(position!=='0% 100%')throw Error('Gantry reference crop '+position)
      await page.keyboard.press('c')
      await page.waitForSelector('#compare',{state:'hidden'})
    }
  }
  if(process.argv.includes('--export')){
    const lounge=process.argv.includes('--lounge')
    const data=await page.evaluate(l=>window.exportHall(l),lounge)
    await writeFile(lounge?'review/Lounge.glb':'review/Hall.glb',Buffer.from(data,'base64'))
  }
  if(!process.argv.includes('--pair')&&!process.argv.includes('--lounge')){
    await page.setViewportSize({width:480,height:320})
    await page.keyboard.press('h')
    await page.click('#options')
    await page.selectOption('#resolution','1.5')
    await page.waitForFunction(()=>document.querySelector('canvas').width===720)
    await page.selectOption('#resolution','1')
    await page.waitForFunction(()=>document.querySelector('canvas').width===480)
    await page.click('#done')
    await page.click('#play')
    await page.waitForFunction(()=>document.pointerLockElement && document.querySelector('#status').textContent.includes('WAVE 1'))
    await page.mouse.down()
    await page.mouse.up()
    await page.waitForFunction(()=>document.querySelector('#aim').style.background==='white')
    await page.mouse.down()
    await page.mouse.up()
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('100 PTS'))
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>document.querySelector('#play').textContent==='Resume')
    await page.keyboard.press('1')
    await page.waitForFunction(()=>document.querySelector('#play').textContent==='Enter hall')
    console.log('Pointer lock, wave, scoring, pause and survey reset passed')
  }
  if(errors.length)throw new Error(errors.join('\n'))
} finally {
  await browser.close()
  await server.close()
}
