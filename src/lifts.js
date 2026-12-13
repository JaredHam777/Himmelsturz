import * as T from 'three'
import {lifts} from './world.js'

export function buildLifts(rooms){
  for(const {x,z,to} of lifts)for(const id of ['hall',to]){
    const color=to==='roof'?'#ffbe55':'#64ffe1'
    const title=id!=='hall'?'MAIN':to==='roof'?'ROOF':'LOWER'
    const sheet=document.createElement('canvas')
    sheet.width=sheet.height=512
    const c=sheet.getContext('2d')
    c.fillStyle='#13212d'
    c.fillRect(0,0,512,512)
    c.strokeStyle=color
    c.lineWidth=12
    c.strokeRect(9,9,494,494)
    for(let i=0;i<2;i++){
      c.fillStyle=color
      c.textAlign='center'
      c.font='bold 87px Arial'
      c.fillText(title,256,131)
      c.font='bold 58px Arial'
      c.fillText('E  /  LIFT',256,210)
      c.translate(512,512)
      c.rotate(Math.PI)
    }
    const map=new T.CanvasTexture(sheet)
    map.colorSpace=T.SRGBColorSpace
    const mat=new T.MeshBasicMaterial({map})
    const pad=new T.Mesh(new T.PlaneGeometry(2.18,2.18),mat)
    pad.position.set(x,.033,z)
    pad.rotation.x=-Math.PI/2
    rooms[id].add(pad)
    if(id==='hall'){
      const sign=new T.Mesh(new T.BoxGeometry(1.6,.14,.14),new T.MeshBasicMaterial({color}))
      sign.position.set(x,3.22,z)
      rooms[id].add(sign)
    }
  }
}
