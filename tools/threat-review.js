import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {bearings} from '../src/threats.js'

const origin={x:0,z:0}
const rear={x:0,z:1,kind:'strike',progress:.7}
const front={x:0,z:-8,kind:'hatch',progress:.5}
assert.equal(bearings([front],origin,0)[0].angle,0)
assert.equal(bearings([front],origin,Math.PI/2)[0].angle,Math.PI/2)
assert.equal(bearings([front,rear],origin,0).length,2)
assert.deepEqual(bearings([rear,{...front,x:-.1,z:5}],origin,0).map(c=>c.kind),['strike'])
assert.equal(bearings([{...front,z:-20}],origin,0).length,0)

// Only advance the real controller between requested samples. Rendering every
// intermediate frame on a software GPU would make the short warnings hard to capture.
const sampleFrames={
  name:'sample-threat-frames',enforce:'pre',
  transform(code,id){
    if(!id.endsWith('/src/main.js'))return
    assert(code.includes('run.update(dt)'))
    return code.replace('run.update(dt)',`
      if(!run.active)run.update(dt)
      else if(window.sampleThreat){
        const kind=window.sampleThreat
        window.sampleThreat=null
        for(let i=0;i<600;i++){
          run.update(1/60)
          if(run.threats.some(t=>t.kind===kind&&t.progress>=.55))break
        }
      }
    `)
  }
}
const server=await createServer({plugins:[sampleFrames],server:{hmr:false,watch:null,host:'127.0.0.1',port:0}})
await server.listen()
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--mute-audio']})
try{
  await mkdir('review',{recursive:true})
  const page=await browser.newPage({viewport:{width:840,height:540}})
  const errors=[]
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.setDefaultTimeout(180000)
  await page.goto(server.resolvedUrls.local[0]+'?review')
  await page.waitForSelector('body[data-render]',{state:'attached'})
  await page.keyboard.press('h')
  await page.click('#options')
  await page.selectOption('#resolution','0.75')
  await page.click('#done')
  await page.click('#play')
  await page.waitForFunction(()=>document.pointerLockElement)
  console.log('Pointer lock ready')
  for(const kind of ['hatch','strike']){
    await page.evaluate(kind=>window.sampleThreat=kind,kind)
    const cue=page.locator('#threats [data-kind='+kind+']:not([hidden]) svg').first()
    await cue.waitFor()
    const box=await cue.boundingBox()
    const color=await cue.evaluate(node=>getComputedStyle(node.querySelector('.tip')).fill)
    assert.equal(color,kind==='strike'?'rgb(255, 100, 66)':'rgb(255, 180, 79)')
    assert(box&&box.width>=40&&box.y>=0&&box.y+box.height<540)
    if(kind==='strike')assert(box.y+box.height<270,'First pursuer should approach from ahead')
    await page.screenshot({path:'review/Warning-'+kind+'.png'})
    console.log(kind,box)
    if(kind==='hatch'){
      await page.evaluate(()=>window.dispatchEvent(new MouseEvent('mousemove',{movementX:1571})))
      await page.waitForFunction(()=>document.querySelector('#threats svg').getBoundingClientRect().top>innerHeight/2)
      await page.screenshot({path:'review/Warning-rear.png'})
      await page.evaluate(()=>window.dispatchEvent(new MouseEvent('mousemove',{movementX:-1571})))
    }
  }
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>document.querySelector('#play').textContent==='Resume')
  await page.waitForSelector('#threats div:not([hidden])',{state:'hidden',timeout:30000})
  assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
