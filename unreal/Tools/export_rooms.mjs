import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

const names=['Hall','Engine','Radio','Bridge','Lab','Lounge']
const selection=process.argv.slice(2)
const rooms=selection.length?selection:names
for(const room of rooms)if(!names.includes(room))throw new Error(`Unknown room ${room}`)
const output=new URL('../Intermediate/Rooms/',import.meta.url)
await mkdir(output,{recursive:true})

const server=await createServer({
  root:fileURLToPath(new URL('../../',import.meta.url)),
  server:{host:'127.0.0.1',port:0,watch:null,hmr:false},
  plugins:[{
    name:'unreal-room-export',
    configureServer(vite){
      vite.middlewares.use('/__unreal_rooms',(_,response)=>{
        response.setHeader('Content-Type','text/html')
        response.end('<script type="module" src="/unreal/Tools/room_geometry.js"></script>')
      })
    }
  }]
})
await server.listen()
let browser
try{
  browser=await chromium.launch()
  const page=await browser.newPage()
  await page.goto(server.resolvedUrls.local[0]+'__unreal_rooms')
  await page.waitForFunction(()=>typeof window.exportUnrealRoom==='function')
  const lightPath=new URL('rooms_lights.json',output)
  let lights=[]
  if(selection.length){
    try{
      const previous=JSON.parse(await readFile(lightPath,'utf8'))
      lights=previous.filter(light=>!rooms.includes(light.room))
    }catch(error){
      if(error.code!=='ENOENT')throw error
    }
  }
  for(const room of rooms){
    const result=await page.evaluate(name=>window.exportUnrealRoom(name),room)
    const bytes=Buffer.from(result.base64,'base64')
    if(bytes.toString('ascii',0,4)!=='glTF')throw new Error(`Invalid GLB for ${room}`)
    await writeFile(new URL(room+'.glb',output),bytes)
    lights.push(...result.lights)
    console.log(`${room}: ${result.meshes} mesh nodes, ${bytes.length.toLocaleString()} bytes`)
  }
  await writeFile(lightPath,JSON.stringify(lights,null,2)+'\n')
}finally{
  await browser?.close()
  await server.close()
}
