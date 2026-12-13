import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

// A test-only clock holds the real renderer between input steps. This keeps
// captures repeatable even when software rendering takes seconds per frame.
const clock={name:'shop-frames',enforce:'pre',transform(code,id){
  if(!id.split('?')[0].endsWith('/src/main.js'))return
  assert(code.includes('run.update(dt)'))
  return code.replace('if(!review||dirty||run.active||run.dying){','if(!review||dirty||window.shopFrames){')
    .replace('run.update(dt)',`
      if(window.shopFrames){
        for(let i=0;i<window.shopFrames;i++)run.update(1/60)
        window.shopFrames=0
      }
    `)
}}
const server=await createServer({plugins:[clock],server:{hmr:false,watch:null,host:'127.0.0.1',port:0}})
await server.listen()
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--mute-audio']})
try{
  await mkdir('review',{recursive:true})
  const page=await browser.newPage({viewport:{width:920,height:600}})
  const errors=[]
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.setDefaultTimeout(120000)
  const advance=async frames=>{
    await page.evaluate(n=>window.shopFrames=n,frames)
    await page.waitForFunction(()=>window.shopFrames===0)
  }
  await page.goto(server.resolvedUrls.local[0]+'?review')
  await page.waitForSelector('body[data-render]',{state:'attached'})
  await page.keyboard.press('h')
  await page.click('#play')
  await page.waitForFunction(()=>document.pointerLockElement)
  await advance(1)
  await page.mouse.down()
  await page.mouse.up()
  await advance(18)
  assert.match(await page.locator('#status').textContent(),/150 PTS/)
  await page.evaluate(()=>window.dispatchEvent(new MouseEvent('mousemove',{movementX:-80})))
  await page.keyboard.down('w')
  await advance(42)
  await page.keyboard.up('w')
  const marker=page.locator('#interaction')
  await marker.waitFor()
  assert.match(await marker.innerText(),/Kurier\s+450 pts/)
  assert.match(await marker.innerText(),/Reclaim free this run.*300 pts short/)
  const box=await marker.boundingBox()
  assert(box.x>=0&&box.x+box.width<=920&&box.y>=0)
  await page.keyboard.press('e')
  await advance(1)
  assert.match(await page.locator('#objective').innerText(),/Need 300 more pts/i)
  await page.screenshot({path:'review/Shop-quote.png'})
  await page.keyboard.down('Tab')
  await advance(1)
  assert(await marker.isHidden())
  const chart=page.locator('#chart')
  assert.match(await chart.textContent(),/300 pts\s+·\s+150 pts short/)
  assert.match(await chart.textContent(),/×2 damage/)
  await page.screenshot({path:'review/Shop-directory.png'})
  for(const [width,height] of [[920,600],[860,520],[1280,720],[1366,768],[1920,1080]]){
    await page.setViewportSize({width,height})
    assert(await chart.evaluate(o=>o.scrollHeight<=o.clientHeight+1&&o.scrollWidth<=o.clientWidth+1),'Clipped directory at '+width)
  }
  assert.deepEqual(errors,[])
  console.log('Verified live shop quote, failed purchase, door rewards and directory bounds')
}finally{await browser.close();await server.close()}
