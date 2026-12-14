import {readFile,writeFile} from 'node:fs/promises'
import {inflateSync} from 'node:zlib'
import {flightAt,lapSeconds,lapLength} from '../src/circuit.js'

const destination=new URL('../art/circuit.svg',import.meta.url)
const packed=inflateSync(await readFile(new URL('../public/pennine.bin',import.meta.url)))
const size=2048
const spacing=16
const field=new Int16Array(size*size)
for(let y=0;y<size;y++){
  let height=0
  for(let x=0;x<size;x++){
    const i=y*size+x
    height+=packed.readInt16LE(i*2)
    field[i]=height
  }
}

const samples=720
const route=Array.from({length:samples},(_,i)=>flightAt(lapSeconds*i/samples))
const bounds=axis=>{
  const values=route.map(point=>point[axis])
  return [Math.min(...values),Math.max(...values)]
}
const [xmin,xmax]=bounds('x')
const [zmin,zmax]=bounds('z')
const centerX=(xmin+xmax)/2,centerZ=(zmin+zmax)/2
const map={x:48,y:134,width:1184,height:706}
const scale=Math.min(map.width/(xmax-xmin+6500),map.height/(zmax-zmin+5600))
const screenX=x=>map.x+map.width/2+(x-centerX)*scale
const screenY=z=>map.y+map.height/2+(z-centerZ)*scale
const meterX=x=>centerX+(x-map.x-map.width/2)/scale
const meterZ=y=>centerZ+(y-map.y-map.height/2)/scale
const f=n=>n.toFixed(1)
const coords=(x,z)=>f(screenX(x))+' '+f(screenY(z))
const contourPitch=128
const width=size*spacing
const minimum=p=>Math.max(-width/2,Math.floor(p/contourPitch)*contourPitch)
const maximum=p=>Math.min(width/2-contourPitch,Math.ceil(p/contourPitch)*contourPitch)
const left=minimum(meterX(map.x)),right=maximum(meterX(map.x+map.width))
const top=minimum(meterZ(map.y)),bottom=maximum(meterZ(map.y+map.height))

function elevation(x,z){
  return field[(z/spacing+size/2)*size+x/spacing+size/2]*.5
}

// March the sampled elevation field with linear interpolation. Resolve
// saddle cells against their mean elevation so opposing ridges stay distinct.
function contour(level){
  const segments=[]
  for(let z=top;z<bottom;z+=contourPitch){
    for(let x=left;x<right;x+=contourPitch){
      const corners=[[x,z],[x+contourPitch,z],[x+contourPitch,z+contourPitch],[x,z+contourPitch]]
      const heights=corners.map(([px,pz])=>elevation(px,pz))
      const crossings=heights.map((h,i)=>{
        const next=(i+1)%4,end=heights[next]
        if((h>=level)===(end>=level))return null
        const t=(level-h)/(end-h)
        return coords(
          corners[i][0]+(corners[next][0]-corners[i][0])*t,
          corners[i][1]+(corners[next][1]-corners[i][1])*t
        )
      }).filter(Boolean)
      if(crossings.length===2)segments.push('M'+crossings[0]+'L'+crossings[1])
      else if(crossings.length===4){
        const center=heights.reduce((sum,h)=>sum+h,0)/4
        const first=(center>=level)===(heights[0]>=level)?0:1
        segments.push('M'+crossings[first]+'L'+crossings[(first+1)%4])
        segments.push('M'+crossings[(first+2)%4]+'L'+crossings[(first+3)%4])
      }
    }
  }
  return segments.join('')
}

const ink='#d6eef7',muted='#91bfce',gold='#f8be68',mint='#64e5cf',navy='#071e30'
const text=(x,y,value,size,fill=ink,extra='')=>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${value}</text>`
function stamp(seconds){
  const rounded=Math.round(seconds)
  return Math.floor(rounded/60)+':'+String(rounded%60).padStart(2,'0')
}
const duration=stamp(lapSeconds)
const routePath='M'+route.map(({x,z})=>coords(x,z)).join('L')+'Z'

let grid=''
for(let x=-16000;x<=16000;x+=2000){
  const p=f(screenX(x))
  grid+=`<path d="M${p} ${map.y}v${map.height}"/>`
}
for(let z=-16000;z<=16000;z+=2000){
  const p=f(screenY(z))
  grid+=`<path d="M${map.x} ${p}h${map.width}"/>`
}

let contours=''
for(let h=-800;h<1600;h+=200){
  const opacity=h<0?.34:.62
  const color=h<0?'#446b89':h===0?'#86b4cd':'#6293ac'
  contours+=`<path d="${contour(h)}" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${h===0?1.2:.8}"/>\n`
}

let waypoints=''
for(let i=0;i<4;i++){
  const {x,z}=flightAt(lapSeconds*i/4)
  const px=screenX(x),py=screenY(z)
  const length=Math.hypot(x-centerX,z-centerZ)||1
  const labelX=Math.round(px+28*(x-centerX)/length)
  const labelY=Math.round(py+24*(z-centerZ)/length+4)
  const anchor=labelX<px-9?'end':labelX>px+9?'start':'middle'
  const fill=i?ink:mint
  waypoints+=`<circle cx="${f(px)}" cy="${f(py)}" r="${i?4.5:7}" fill="${navy}" stroke="${fill}" stroke-width="2.6"/>\n`
  waypoints+=text(labelX,labelY,i?stamp(lapSeconds*i/4):'START '+stamp(0),17,fill,
    `text-anchor="${anchor}" paint-order="stroke" stroke="${navy}" stroke-width="5" stroke-linejoin="round"`)
}

let arrows=''
for(let i=0;i<8;i++){
  const {x,z,heading}=flightAt(lapSeconds*(i+.5)/8)
  arrows+=`<path d="M-7 7L0-9L7 7L0 4Z" transform="translate(${coords(x,z)}) rotate(${f(heading*180/Math.PI)})" fill="${gold}" stroke="${navy}" stroke-width="1.7"/>\n`
}

const chart=`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="954" viewBox="0 0 1280 954" role="img" aria-labelledby="title description">
<title id="title">Pennine Alps flight circuit</title>
<desc id="description">North-up terrain chart with a clockwise flight route, eight direction arrows and elapsed times at each quarter lap.</desc>
<defs>
  <clipPath id="map"><rect x="${map.x}" y="${map.y}" width="${map.width}" height="${map.height}"/></clipPath>
</defs>
<rect width="1280" height="954" fill="${navy}"/>
<g font-family="Segoe UI, system-ui, sans-serif" font-weight="600">
${text(48,58,'HIMMELSTURZ',36,ink,'letter-spacing="3"')}
${text(50,99,'PENNINE ALPS FLIGHT CIRCUIT',19,muted,'letter-spacing="3"')}
${text(1230,59,(lapLength/1000).toFixed(1)+' km  ·  '+duration+' per lap',22,gold,'text-anchor="end"')}
${text(1230,98,'CLOCKWISE',14,muted,'text-anchor="end" letter-spacing="2"')}
<g clip-path="url(#map)">
  <rect x="${map.x}" y="${map.y}" width="${map.width}" height="${map.height}" fill="#0b2539"/>
  <g fill="none" stroke="#2a4860" stroke-width="1">${grid}</g>
  <g fill="none" stroke-linecap="round">${contours}</g>
  <path d="${routePath}" fill="none" stroke="#071a2a" stroke-width="7" stroke-linejoin="round"/>
  <path d="${routePath}" fill="none" stroke="${gold}" stroke-width="3" stroke-linejoin="round"/>
  ${arrows}${waypoints}
</g>
<rect x="${map.x}" y="${map.y}" width="${map.width}" height="${map.height}" fill="none" stroke="#53788e"/>
<path d="M79 898v-28l-6 8m6-8 6 8" stroke="${muted}" stroke-width="1.5" fill="none"/>
${text(79,921,'N',14,muted,'text-anchor="middle"')}
<path d="M142 886v8h${f(2000*scale)}v-8" stroke="${muted}" stroke-width="1.5" fill="none"/>
${text(142+1000*scale,918,'2 km',14,muted,'text-anchor="middle"')}
<path d="M454 892h40" stroke="${gold}" stroke-width="3"/>
${text(506,898,'Flight path',17)}
<path d="M670 892h40" stroke="#86b4cd" stroke-width="1.5"/>
${text(722,898,'200 m terrain contours',17)}
${text(1232,898,'ELAPSED TIME  ›  MM:SS',14,muted,'text-anchor="end" letter-spacing="1.2"')}
</g>
</svg>\n`

await writeFile(destination,chart)
console.log(`Wrote art/circuit.svg · ${(lapLength/1000).toFixed(1)} km · ${duration} per lap`)
