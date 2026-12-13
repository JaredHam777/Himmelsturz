import {envelopePoint,stations} from './envelope.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export function buildRoof(root){
  const cube=new T.BoxGeometry(), post=new T.CylinderGeometry(1,1,1,10)
  const glass=new T.SphereGeometry(1,12,8)
  const structure=new T.MeshStandardMaterial({color:0x344451,metalness:.54,roughness:.37})
  const grating=new T.MeshStandardMaterial({color:0x405366,metalness:.48,roughness:.55})
  const grooves=new T.MeshStandardMaterial({color:0x202d3a,metalness:.42,roughness:.65})
  const edging=new T.MeshStandardMaterial({color:0x9eb5bd,metalness:.62,roughness:.31})
  const paint=new T.MeshStandardMaterial({color:0xbb9053,roughness:.68})
  const red=new T.MeshStandardMaterial({color:0xfc5a46,emissive:0xfd1808,emissiveIntensity:2,roughness:.27})
  const batches=new Map(), placement=new T.Object3D()
  function place(geometry,material,x,y,z,w,h,d){
    placement.position.set(x,y,z)
    placement.scale.set(w,h,d)
    placement.updateMatrix()
    const key=geometry.id+':'+material.id
    if(!batches.has(key))batches.set(key,{geometry,material,matrices:[]})
    batches.get(key).matrices.push(placement.matrix.clone())
  }
  const box=(material,x,y,z,w,h,d)=>place(cube,material,x,y,z,w,h,d)

  // The upper envelope remains below the walks and above the cabin windows.
  const hullPoint=(angle,t,lift)=>envelopePoint(angle,t,true,lift)
  const vertices=[],uvs=[],indices=[],across=36,along=stations
  for(let j=0;j<=along;j++)for(let i=0;i<=across;i++){
    vertices.push(...hullPoint((i/across-.5)*Math.PI,j/along).toArray())
    uvs.push(i/across*24,j/along*52)
    if(i<across&&j<along){
      const a=j*(across+1)+i,b=a+1,c=a+across+1
      indices.push(a,c,b,b,c,c+1)
    }
  }
  const envelope=new T.BufferGeometry()
  envelope.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  envelope.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  envelope.setIndex(indices)
  envelope.computeVertexNormals()

  const pixels=new Uint8Array(64*64*4)
  let seed=3174
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const value=112+((x+y)%4<2?17:3)+(seed>>>27)
    pixels.set([value,value,value,255],(y*64+x)*4)
  }
  const weave=new T.DataTexture(pixels,64,64)
  weave.wrapS=weave.wrapT=T.RepeatWrapping
  weave.magFilter=T.LinearFilter
  weave.minFilter=T.LinearMipmapLinearFilter
  weave.generateMipmaps=true
  weave.anisotropy=8
  weave.needsUpdate=true
  const skin=new T.MeshStandardMaterial({color:0x64758e,side:T.DoubleSide,map:weave,bumpMap:weave,bumpScale:.065,roughness:.87})
  const fabric=new T.Mesh(envelope,skin)
  fabric.receiveShadow=true
  fabric.name='Upper envelope'
  root.add(fabric)

  const bindings=[]
  for(let index=1;index<29;index++){
    const t=index/29
    const points=Array.from({length:23},(_,i)=>hullPoint((i/22-.5)*Math.PI,t,.018))
    bindings.push(new T.TubeGeometry(new T.CatmullRomCurve3(points),24,.079,4,false))
  }
  for(const theta of [-1.18,-.81,-.35,.35,.81,1.18]){
    const points=Array.from({length:41},(_,i)=>hullPoint(theta,.016+.968*i/40,.015))
    bindings.push(new T.TubeGeometry(new T.CatmullRomCurve3(points),45,.037,4,false))
  }
  const seams=mergeGeometries(bindings)
  bindings.forEach(geometry=>geometry.dispose())
  const ribs=new T.Mesh(seams,new T.MeshStandardMaterial({color:0x354257,roughness:.81}))
  ribs.name='Upper seams'
  root.add(ribs)
  // Two cutouts in the fabric let the return flights emerge above the crown.
  for(const m of [skin,ribs.material]){
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 skinPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n skinPoint=position;')
      shader.fragmentShader='varying vec3 skinPoint;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        float run=abs(skinPoint.z-6.);
        if(abs(skinPoint.x+6.6)<1.43 && run>17.8 && run<40.1)discard;`)
    }
  }

  for(const x of [-6,6]){
    box(grating,x,-.108,6,4,.216,36)
    box(structure,x,-.282,6,3.8,.15,36)
    for(let z=-11.75;z<=23.8;z+=.5)box(grooves,x,.002,z,3.76,.004,.023)
    for(let z=-10;z<=22;z+=4){
      for(const s of [-1,1])box(structure,x+s*1.2,-2.8,z,.22,5.25,.30)
      if(x<0&&(z===-10||z===22))continue
      for(const s of [-1,1])box(paint,x+s*1.72,.006,z,.16,.01,.76)
    }
  }
  for(const z of [-10,6,22]){
    box(grating,0,-.108,z,8,.216,4)
    box(structure,0,-.282,z,8,.15,3.8)
    for(let x=-3.75;x<=3.8;x+=.5)box(grooves,x,.002,z,.023,.004,3.76)
    for(const s of [-1,1])box(paint,0,.006,z+s*1.7,1.45,.01,.14)
  }
  for(const z of [-16,28]){
    box(grating,0,-.108,z,8,.216,8)
    box(structure,0,-.282,z,7.8,.15,8)
    for(let offset=-3.75;offset<4;offset+=.5)box(grooves,0,.002,z+offset,7.76,.004,.023)
    for(const x of [-2.7,2.7])for(const dz of [-2,2])box(structure,x,-3.15,z+dz,.24,6,.34)
    for(const x of [-3.68,3.68])for(const dz of [-2.75,0,2.75])box(paint,x,.006,z+dz,.15,.01,1.35)
  }

  function rail(x1,z1,x2,z2){
    const length=Math.hypot(x2-x1,z2-z1), alongX=x1!==x2
    for(const [height,width,material] of [[1.03,.084,edging],[.53,.058,structure],[.12,.1,structure]]){
      box(material,(x1+x2)/2,height,(z1+z2)/2,alongX?length:width,width,alongX?width:length)
    }
    const supports=Math.round(length/2)
    for(let i=0;i<=supports;i++){
      const x=T.MathUtils.lerp(x1,x2,i/supports),z=T.MathUtils.lerp(z1,z2,i/supports)
      place(post,structure,x,.52,z,.063,1.04,.063)
      box(edging,x,.055,z,.18,.11,.18)
    }
  }
  for(const x of [-7.91,7.91])rail(x,-11.91,x,23.91)
  for(const z of [-11.91,23.91]){
    rail(-5.35,z,-3.91,z)
    rail(3.91,z,7.91,z)
  }
  for(const x of [-3.91,3.91]){
    rail(x,-19.91,x,-11.91)
    rail(x,23.91,x,31.91)
  }
  for(const z of [-19.91,31.91])rail(-3.91,z,3.91,z)
  for(const x of [-3.91,3.91]){
    rail(x,-7.9,x,3.9)
    rail(x,8.1,x,19.9)
  }
  for(const z of [-7.9,3.9,8.1,19.9])rail(-3.91,z,3.91,z)

  function beacon(x,z){
    place(post,structure,x,1.18,z,.115,.3,.115)
    place(glass,red,x,1.35,z,.10,.14,.10)
    place(post,edging,x,1.48,z,.075,.04,.075)
    const spill=new T.PointLight(0xff3823,3.4,3)
    spill.position.set(x,1.45,z)
    root.add(spill)
  }
  for(const x of [-7.91,7.91])for(const z of [-11.91,6,23.91])beacon(x,z)
  beacon(0,-19.91)
  beacon(0,31.91)

  // Radio mast and stays attach to the envelope between the two walks.
  const stays=[]
  function cable(a,b,r){
    const path=new T.LineCurve3(new T.Vector3(...a),new T.Vector3(...b))
    stays.push(new T.TubeGeometry(path,1,r,6,false))
  }
  for(const [z,h] of [[-2,6.5],[14,3.5]]){
    place(post,structure,0,-1.4,z,1.28,2.6,1.28)
    for(const y of [-.55,-.28])place(post,paint,0,y,z,1.31,.09,1.31)
    for(const s of [-1,1]){
      cable([s*.7,-.12,z],[s*.12,h,z],.067)
      cable([0,h-.6,z],[s*3.9,-.15,z+4.8],.027)
      cable([0,h-.6,z],[s*3.9,-.15,z-4.8],.027)
      for(let i=0;i<h-1;i++){
        const w=y=>.7-.58*y/h
        cable([s*w(i),i,z],[-s*w(i+1),i+1,z],.027)
      }
    }
    place(post,structure,0,h+.38,z,.064,1.28,.064)
    place(glass,red,0,h+1,z,.12,.18,.12)
    box(edging,0,h-.2,z,2.6,.085,.1)
  }
  cable([0,6.8,-2],[0,3.8,14],.022)
  root.add(new T.Mesh(mergeGeometries(stays),edging))
  stays.forEach(g=>g.dispose())
  for(const {geometry,material,matrices} of batches.values()){
    const mesh=new T.InstancedMesh(geometry,material,matrices.length)
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
    mesh.receiveShadow=true
    root.add(mesh)
  }
  const moon=new T.DirectionalLight(0xb6d5ff,2.3)
  moon.position.set(-7,14,-7)
  root.add(moon,new T.HemisphereLight(0xc5d9ff,0x677b9d,1.45))
}
