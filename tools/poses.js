import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const server=await createServer({server:{hmr:false,watch:null,host:'127.0.0.1',port:5297}})
await server.listen()
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/poses.html',r=>r.fulfill({contentType:'text/html',body:'<canvas></canvas>'}))
  await page.goto(server.resolvedUrls.local[0]+'poses.html')
  const sheet=await page.evaluate(async()=>{
    const {createEquipment}=await import('/src/equipment.js')
    const {guns}=await import('/src/arsenal.js')
    const T=await import('/node_modules/three/build/three.module.js')
    const renderer=new T.WebGLRenderer({antialias:true})
    renderer.setSize(512,288)
    renderer.setClearColor(0x47515b)
    const draw=createEquipment(),canvas=document.querySelector('canvas')
    canvas.width=4*320;canvas.height=guns.length*140
    const ctx=canvas.getContext('2d')
    for(const [gunId,gun] of guns.entries()){
      let first
      for(const [i,p] of [0,.38,.55,.72,1].entries()){
        renderer.clear()
        draw(renderer,{time:1,gunId,reloading:true,reloadProgress:p})
        const key=renderer.domElement.toDataURL()
        if(!i)first=key
        else if((p===1)!==(first===key))throw Error(gun.name+' pose at '+p)
        if(p===1)continue
        ctx.drawImage(renderer.domElement,192,148,320,140,320*i,gunId*140,320,140)
        ctx.fillStyle='white'
        ctx.font='14px monospace'
        ctx.fillText(i?Math.round(p*100)+'%':gun.name,320*i+8,gunId*140+19)
      }
    }
    return canvas.toDataURL().split(',')[1]
  })
  assert.deepEqual(errors,[])
  await mkdir('review',{recursive:true})
  await writeFile('review/Poses.png',Buffer.from(sheet,'base64'))
  console.log('All models animate and return to idle. See review/Poses.png')
}finally{
  await browser.close()
  await server.close()
}
