import {chromium} from 'playwright'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {guns} from '../../src/arsenal.js'

const out=new URL('../Intermediate/Equipment/',import.meta.url)
mkdirSync(out,{recursive:true})
mkdirSync(new URL('../Intermediate/',import.meta.url),{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try {
  const page=await browser.newPage()
  page.on('console',msg=>console.log(msg.text().slice(0,300)))
  await page.route('http://art.local/**',route=>{
    const path=new URL(route.request().url()).pathname
    if(path==='/')return route.fulfill({contentType:'text/html',body:
      '<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'})
    if(path==='/src/equipment.js')return route.fulfill({contentType:'text/javascript',
      body:readFileSync(new URL('../../src/equipment.js',import.meta.url),'utf8').replace('mergeGeometries(parts)','mergeGeometries(parts,true)')})
    return route.fulfill({path:fileURLToPath(new URL('../..'+path,import.meta.url)),contentType:'text/javascript'})
  })
  await page.goto('http://art.local/')
  await page.evaluate(async()=>{
    const T=await import('three')
    const {createEquipment}=await import('/src/equipment.js')
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.setSize(640,360)
    renderer.setClearColor(0x626469)
    const {refinish}=await import('/unreal/Tools/finish_equipment.mjs')
    const draw=createEquipment()
    const sheet=document.createElement('canvas')
    sheet.width=1200;sheet.height=900
    const atlas=document.createElement('canvas')
    atlas.width=atlas.height=2048
    const ctx=atlas.getContext('2d')
    window.sheet=sheet;window.atlas=atlas
    let arm
    const render=renderer.render.bind(renderer)
    renderer.render=(scene,camera)=>{
      arm=scene.children[0]
      renderer.clear()
      render(scene,camera)
    }
    // One tile each for rubbed metal, walnut, hide and a plain swatch.
    ctx.fillStyle='#fff';ctx.fillRect(0,0,2048,2048)
    let state=12
    const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
    for(let i=0;i<105000;i++){
      ctx.fillStyle=rand()<.5?'#29160833':'#6d514633'
      ctx.fillRect(1024+rand()*510,rand()*510,1+rand()*2,1+rand()*2)
    }
    window.exportPart=id=>{
      draw(renderer,{gunId:id})
      sheet.getContext('2d').drawImage(renderer.domElement,id%3*400,Math.floor(id/3)*225,400,225)
      const groups=arm.children.filter(c=>c.isGroup)
      const meshes=refinish(id,groups.find(c=>c.visible&&c!==groups[1]).children)

      const vertices=[],indices=[],lookup=new Map()
      for(const {geometry,material:m} of meshes){
        const image=m.map?.image
        const wood=image?.width===256
        const tile=wood?1:image?0:3
        if(image&&tile!==2){
          const x=tile%4*512,y=Math.floor(tile/4)*512
          ctx.drawImage(image,x,y,512,512)
        }
        const {position:p,normal:n,uv}=geometry.attributes
        const rough=wood?.52:m.shininess>=42?.29:.36
        const color=m.color.clone().multiplyScalar(1.25)
        for(let j=0;j<p.count;j++){
          const u=(tile%4+.008+.984*uv.getX(j))/4
          const v=(Math.floor(tile/4)+.008+.984*(1-uv.getY(j)))/4
          const row=[-p.getZ(j),p.getX(j),p.getY(j),-n.getZ(j),n.getX(j),n.getY(j),
            u,v,color.r,color.g,color.b,rough]
          const key=row.join()
          if(!lookup.has(key)){lookup.set(key,lookup.size);vertices.push(...row)}
          indices.push(lookup.get(key))
        }
      }
      const bytes=new Uint8Array(8+4*(vertices.length+indices.length))
      new Uint32Array(bytes.buffer).set([lookup.size,indices.length])
      new Float32Array(bytes.buffer,8).set(vertices)
      new Uint32Array(bytes.buffer,8+4*vertices.length).set(indices)
      let str=''
      for(let i=0;i<bytes.length;i+=16384)str+=String.fromCharCode(...bytes.subarray(i,i+16384))
      return btoa(str)
    }
  })
  for(let id=0;id<guns.length;id++){
    const data=await page.evaluate(id=>window.exportPart(id),id)
    writeFileSync(new URL(id+'.bin',out),Buffer.from(data,'base64'))
  }
  for(const name of ['sheet','atlas']){
    const png=await page.evaluate(name=>window[name].toDataURL().split(',')[1],name)
    writeFileSync(new URL('../Intermediate/'+name+'.png',import.meta.url),Buffer.from(png,'base64'))
  }
} finally { await browser.close() }
