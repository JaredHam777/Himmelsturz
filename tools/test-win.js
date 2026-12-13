import {_electron as electron} from 'playwright'
import {resolve} from 'node:path'
import {mkdir,mkdtemp} from 'node:fs/promises'
import assert from 'node:assert/strict'
await mkdir('review',{recursive:true})
const profile=await mkdtemp(resolve('review','test-profile-'))
const candidate=process.argv.includes('--candidate')
const app=await electron.launch({
  executablePath:resolve('release',candidate?'candidate':'','Himmelsturz-win32-x64/Himmelsturz.exe'),
  args:['--user-data-dir='+profile,...(candidate?['--background-check','--mute-audio']:[])],timeout:60000
})
try{
  const page=await app.firstWindow({timeout:60000})
  page.setDefaultTimeout(90000)
  const errors=[]
  page.on('pageerror',e=>{errors.push(String(e));console.error(e)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.waitForSelector('body[data-render="1"]',{state:'attached'})
  assert.equal(await page.locator('body').getAttribute('data-sound'),'ready')
  assert.equal(new URL(page.url()).protocol,'himmel:')
  assert(await app.evaluate(({app})=>app.isPackaged))
  for(const plan of ['deck','lower','gallery','roof']){
    const size=await page.evaluate(async name=>{
      const image=new Image()
      image.src='./'+name+'-plan.svg'
      await image.decode()
      return [image.naturalWidth,image.naturalHeight]
    },plan)
    assert.deepEqual(size,[460,920],plan+' plan must load offline')
  }
  console.log('Packaged menu ready',await page.locator('canvas').evaluate(c=>[c.width,c.height]))
  if(candidate){
    assert(!await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].isVisible()))
    for(const [key,id] of [['1',1],['j',11],['y',23],['k',12],['9',9],['o',24],['x',25],['z',26],['d',27],['f',28],['a',29],['s',30],['e',31],['g',32],['r',33],['w',34],['q',35],['/',36]]){
      await page.keyboard.press(key)
      await page.waitForSelector('body[data-render="'+id+'"]',{state:'attached'})
      const bytes=await page.screenshot({path:'review/Candidate-'+id+'.png'})
      assert(bytes.length>30000,'Empty candidate view '+id)
    }
    assert.deepEqual(errors,[])
    console.log('Hidden packaged candidate rendered all three levels offline. Interactive controls require test:win without --candidate.')
  }else{
    await page.screenshot({path:'review/Windows.png'})
    async function toggle(expected){
      const changed=await app.evaluate(async({BrowserWindow},target)=>{
        const w=BrowserWindow.getAllWindows()[0]
        w.focus()
        w.webContents.focus()
        for(const type of ['keyDown','keyUp'])w.webContents.sendInputEvent({type,keyCode:'F11'})
        for(let i=0;i<50&&w.isFullScreen()!==target;i++)await new Promise(r=>setTimeout(r,100))
        return w.isFullScreen()
      },expected)
      assert.equal(changed,expected)
    }
    await toggle(true)
    await toggle(false)
    await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];w.unmaximize();w.setSize(920,600)})
    await page.click('#options')
    await page.selectOption('#resolution','0.75')
    await page.click('#done')
    await page.keyboard.press('9')
    await page.waitForSelector('body[data-render="9"]',{state:'attached'})
    await page.click('#compareButton')
    await page.waitForSelector('#compare')
    await page.keyboard.press('Escape')
    await page.waitForSelector('#compare',{state:'hidden'})
    for(const [key,id,deck] of [['j',11,'engine'],['k',12,'bridge']]){
      await page.keyboard.press(key)
      await page.waitForSelector('body[data-render="'+id+'"][data-deck="'+deck+'"]',{state:'attached'})
    }
    await page.evaluate(()=>{
      const moves=[]
      window.addEventListener('mousemove',e=>{
        if(document.pointerLockElement&&moves.length<6)moves.push([e.movementX,e.movementY])
      })
      window.lockMoves=moves
    })
    console.log('Camera and comparison checks passed')
    await page.click('#play')
    await page.waitForFunction(()=>document.pointerLockElement&&document.querySelector('#status').textContent.includes('WAVE 1'))
    assert.match(await page.locator('#ammo').textContent(),/DIENST 44.*8 \/ 48/)
    await page.screenshot({path:'review/Starter.png'})
    await page.mouse.down({button:'right'})
    await page.waitForSelector('body[data-aiming="yes"]',{state:'attached'})
    await page.screenshot({path:'review/Aim.png'})
    console.log('Initial pointer events',await page.evaluate(()=>window.lockMoves))
    await page.mouse.up({button:'right'})
    await page.mouse.down()
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('150 PTS'))
    await page.mouse.up()
    await page.screenshot({path:'review/Defeat.png'})
    await page.keyboard.press('r')
    await page.waitForFunction(()=>document.querySelector('#ammo').textContent.includes('RELOADING'))
    await page.waitForFunction(()=>document.querySelector('#ammo').textContent.startsWith('DIENST 44  8 / '))
    const marker=page.locator('#interaction')
    assert(await marker.isHidden())
    // Approach the first left-hand wall at a slight angle so its marker stays
    // in view. Stop on the projected prompt instead of timing the walk.
    await page.evaluate(()=>window.dispatchEvent(new MouseEvent('mousemove',{movementX:-80})))
    await page.keyboard.down('w')
    try{
      await page.waitForFunction(()=>!document.querySelector('#interaction').hidden,null,{timeout:12000})
    }finally{await page.keyboard.up('w')}
    assert(await marker.isVisible())
    assert.equal(await marker.locator('kbd').innerText(),'E')
    assert.match(await marker.locator('#actionLabel').innerText(),/Kurier\s+450 pts/i)
    const left=await marker.evaluate(el=>{
      const rect=el.getBoundingClientRect()
      return rect.left>=0&&rect.right<=innerWidth&&rect.top>=0&&rect.bottom<=innerHeight&&
        (rect.left+rect.right)/2<innerWidth/2
    })
    assert(left,'Interaction should be on screen above the left wall display')
    await page.screenshot({path:'review/Interaction.png'})
    await page.keyboard.press('e')
    await page.waitForFunction(()=>document.querySelector('#objective').textContent.includes('Need 300 more pts'),null,{timeout:5000})
    await page.keyboard.down('Tab')
    await page.waitForSelector('#chart')
    await marker.waitFor({state:'hidden',timeout:5000})
    assert.equal(await page.locator('#chart section').count(),6)
    assert.match(await page.locator('#chart .here').innerText(),/Resonance Hall/i)
    assert(await page.locator('#location').isHidden())
    await page.screenshot({path:'review/Directory.png'})
    await page.keyboard.up('Tab')
    await page.waitForSelector('#chart',{state:'hidden'})
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>document.querySelector('#play').textContent==='Resume')
    await page.reload()
    await page.waitForSelector('body[data-render]',{state:'attached'})
    assert.equal(await page.locator('#resolution').inputValue(),'0.75')
    assert.match(await page.locator('#best').textContent(),/1/)
    assert.deepEqual(errors,[])
    console.log('Packaged assets, fullscreen, controls, wave, pause and profile persistence passed.')
  }
}finally{await app.close()}
