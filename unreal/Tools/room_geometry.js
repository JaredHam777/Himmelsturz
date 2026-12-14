import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {buildBridge} from '../../src/bridge.js'
import {cabins} from '../../src/cabins.js'
import {buildEngine} from '../../src/engine.js'
import {foundryFinish} from '../../src/finish.js'
import {hall} from '../../src/hall.js'
import {buildLounge} from '../../src/lounge.js'
import {buildDoors,world} from '../../src/world.js'

const builders={
  Hall:hall,
  Engine:root=>buildEngine(root,foundryFinish()),
  Bridge:buildBridge,
  Lounge:root=>buildLounge(root),
  Radio:root=>cabins({radio:root,lab:new T.Group()}),
  Lab:root=>cabins({radio:new T.Group(),lab:root}),
}

function addDoorFrames(root,lower){
  const mainDeck=new T.Group()
  const machineryDeck=new T.Group()
  buildDoors(mainDeck,machineryDeck)
  const hardware=lower?machineryDeck:mainDeck.children[0]
  for(const portal of hardware.children.filter(object=>object.isGroup)){
    const shutter=portal.children.find(object=>object.isGroup)
    shutter.removeFromParent()
  }
  root.add(hardware)
}

const lightLocation=new T.Vector3()
function exportLight(object,room){
  object.getWorldPosition(lightLocation)
  const id=room==='Engine'?'lower':room.toLowerCase()
  const {x,y,z}=world(id,lightLocation.x,lightLocation.y,lightLocation.z)
  return {
    room,
    position:[-z*100,x*100,y*100],
    color:object.color.toArray(),
    intensity:object.intensity,
    range:object.distance*100,
  }
}

window.exportUnrealRoom=async name=>{
  const root=new T.Scene()
  await builders[name](root)
  if(name==='Hall'||name==='Engine')addDoorFrames(root,name==='Engine')
  root.updateMatrixWorld(true)

  // The runtime owns moving shutters, point lights and live effects.
  const excluded=[]
  const materials=new Set()
  const lights=[]
  let meshes=0
  root.traverse(object=>{
    if(object.isPointLight)lights.push(exportLight(object,name))
    if(object.isMesh){
      meshes++
      for(const material of [object.material].flat())materials.add(material)
    }else if(!object.isScene&&!object.isGroup){
      excluded.push(object)
    }
  })
  for(const object of excluded)object.removeFromParent()
  for(const [index,material] of [...materials].entries()){
    material.name=material.name||`Surface_${String(index+1).padStart(2,'0')}`
  }

  const data=await new GLTFExporter().parseAsync(root,{binary:true})
  const base64=await new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result.split(',')[1])
    reader.onerror=()=>reject(reader.error)
    reader.readAsDataURL(new Blob([data]))
  })
  return {base64,meshes,lights}
}
