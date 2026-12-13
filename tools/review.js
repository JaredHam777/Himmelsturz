import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {cameras,cameraKeys,deckAt} from '../src/cameras.js'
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
  const filter=['hall','lounge','bridge','engine','radio','lab'].find(d=>process.argv.includes('--'+d))
  const first=filter?cameras.findIndex((_,i)=>deckAt(i)===filter):0
  await page.goto(server.resolvedUrls.local[0]+'?review&cam='+(first+1))
  await page.waitForSelector('body[data-render]',{state:'attached'})
  const report=[]
  for(const [i,[name]] of cameras.entries()){
    if(i && process.argv.includes('--pair') && i>1)break
    if(filter&&deckAt(i)!==filter)continue
    if(i!==first)await page.keyboard.press(cameraKeys[i])
    await page.waitForSelector('body[data-render="'+(i+1)+'"]',{state:'attached'})
    const data=await page.locator('canvas').evaluate(c=>c.toDataURL().split(',')[1])
    if(!data || data.length<30000)throw Error('Empty frame '+data?.length)
    await writeFile('review/'+name+'.png',Buffer.from(data,'base64'))
    const stats=await page.locator('canvas').evaluate(c=>{
      const ctx=document.createElement('canvas').getContext('2d')
      ctx.drawImage(c,0,0,96,64)
      const pixels=ctx.getImageData(0,0,96,64).data
      let sum=0,squares=0,black=0,white=0
      const n=pixels.length/4
      for(let j=0;j<pixels.length;j+=4){
        const y=.213*pixels[j]+.715*pixels[j+1]+.072*pixels[j+2]
        sum+=y;squares+=y*y;black+=y<5;white+=y>250
      }
      return {deck:document.body.dataset.deck,width:c.width,height:c.height,mean:sum/n,
        deviation:Math.sqrt(squares/n-(sum/n)**2),black:black/n,white:white/n}
    })
    console.log(name,stats.mean.toFixed(1),stats.deviation.toFixed(1))
    report.push({name,...stats})
    if(stats.deck!==deckAt(i)||stats.deviation<10||stats.black>.95||stats.white>.55)
      throw Error(name+' invalid render '+JSON.stringify(stats))
    if(i===0){
      const loaded=page.waitForResponse(r=>r.url().endsWith('/concept.png'))
      await page.keyboard.press('c')
      if(!(await loaded).ok())throw Error('Missing reference')
      await page.waitForSelector('#compare')
      await page.locator('#split').press('ArrowRight')
      const split=await page.locator('#compare').evaluate(o=>o.style.getPropertyValue('--split'))
      if(split!=='51%')throw Error('Comparison slider failed')
    }
    if(i===10||i===11||i===29){
      await page.keyboard.press('c')
      await page.waitForSelector('#compare.wide')
      const crop=await page.locator('#reference').evaluate(o=>getComputedStyle(o).backgroundPosition)
      if(crop!==(i===10?'50% 100%':i===29?'50% 50%':'50% 0%'))throw Error('Deck crop '+crop)
      await page.keyboard.press('c')
    }
    if(i===22||i===23){
      await page.keyboard.press('c')
      await page.waitForSelector('#compare.square')
      const crop=await page.locator('#reference').evaluate(o=>getComputedStyle(o).backgroundPosition)
      if(crop!==(i===22?'0% 50%':'100% 50%'))throw Error('Cabin crop '+crop)
      await page.keyboard.press('c')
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
  await writeFile('review/metrics-'+(filter||'all')+'.json',JSON.stringify(report,null,2))
  if(process.argv.includes('--export')){
    for(const id of filter?[filter]:['hall','lounge','engine','bridge','radio','lab']){
      const data=await page.evaluate(d=>window.exportHall(d),id)
      await writeFile('review/'+id[0].toUpperCase()+id.slice(1)+'.glb',Buffer.from(data,'base64'))
    }
  }
  if(!process.argv.includes('--pair')&&!filter){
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
    await page.waitForSelector('body[data-sound="ready"]',{state:'attached'})
    await page.keyboard.down('Tab')
    await page.waitForSelector('#deckPlan[data-level="main"]')
    await page.waitForFunction(()=>document.querySelector('#deckPlan img').naturalWidth>0)
    await page.keyboard.up('Tab')
    await page.mouse.down()
    await page.mouse.up()
    await page.waitForFunction(()=>document.querySelector('#feedback').textContent.includes('HEADSHOT'))
    await page.waitForFunction(()=>document.querySelector('#aim').style.background==='white')
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('150 PTS'))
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
