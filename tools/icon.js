import {chromium} from 'playwright'
import {readFile,writeFile} from 'node:fs/promises'
const browser=await chromium.launch()
try{
  const page=await browser.newPage()
  const svg=await readFile('desktop/icon.svg','utf8')
  await page.setContent('<style>body{margin:0}svg{display:block;width:100vw}</style>'+svg)
  const sizes=[16,32,48,64,128,256]
  const header=Buffer.alloc(6+16*sizes.length)
  header.writeUInt16LE(1,2)
  header.writeUInt16LE(sizes.length,4)
  const images=[header]
  let offset=header.length
  for(const [i,n] of sizes.entries()){
    await page.setViewportSize({width:n,height:n})
    const png=await page.screenshot({omitBackground:true})
    const p=6+16*i
    header[p]=header[p+1]=n%256
    header.writeUInt16LE(1,p+4)
    header.writeUInt16LE(32,p+6)
    header.writeUInt32LE(png.length,p+8)
    header.writeUInt32LE(offset,p+12)
    images.push(png)
    offset+=png.length
  }
  await writeFile('desktop/Himmelsturz.ico',Buffer.concat(images))
}finally{await browser.close()}
