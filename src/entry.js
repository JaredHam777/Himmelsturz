import * as T from 'three'

const tau=Math.PI*2, smooth=T.MathUtils.smoothstep
const deck=.039
export const entryDuration=1.35

// Clip only the emerging copy. The normal crew share their materials across the
// pool, so applying this to an original would cut off every actor's feet.
function clippedCrew(base){
  const variants=new WeakMap()
  return original=>{
    if(!variants.has(original)){
      const copy=original.clone()
      copy.customProgramCacheKey=()=> 'hatch-world-height-'+base
      copy.onBeforeCompile=shader=>{
        shader.vertexShader='varying float deckHeight;\n'+shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\ndeckHeight=(modelMatrix*vec4(transformed,1.0)).y-('+base.toFixed(1)+');'
        )
        shader.fragmentShader='varying float deckHeight;\n'+shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\nif(deckHeight<0.001)discard;'
        ).replace('#include <opaque_fragment>',`
          float heat=exp(-deckHeight*7.5);
          outgoingLight+=vec3(.55,.066,.009)*heat;
          #include <opaque_fragment>
        `)
      }
      variants.set(original,copy)
    }
    return variants.get(original)
  }
}

function vaporMap(){
  const n=64, data=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const a=2*x/n-1,b=2*y/n-1
    const mist=.81+.12*Math.sin(14*a+b*5)+.07*Math.cos(24*b+5*a)
    const alpha=Math.max(0,1-a*a-b*b)**2*mist
    data.set([255,255,255,alpha*255],4*(y*n+x))
  }
  const map=new T.DataTexture(data,n,n)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

export function makeEntry(scene){
  const active=new Map(),free=[]
  const clips=new Map()
  const disc=new T.CircleGeometry(.564,48).rotateX(-Math.PI/2)
  const shaft=new T.MeshBasicMaterial({color:0x130909})
  const collar=new T.RingGeometry(.452,.57,48).rotateX(-Math.PI/2)
  const steel=new T.MeshStandardMaterial({color:0x464b52,metalness:.6,roughness:.42})
  const grille=new T.BoxGeometry(1,1,1)
  const sparks=new T.BoxGeometry(.012,.084,.012)
  const warning=new T.RingGeometry(.473,.548,5,1,0,tau/24*.64).rotateX(-Math.PI/2)
  const seal=new T.RingGeometry(.432,.455,48).rotateX(-Math.PI/2)
  const vapor=vaporMap()
  const glow=new T.SpriteMaterial({map:vapor,color:0xff661e,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const ember=new T.MeshBasicMaterial({color:0xffc875,toneMapped:false})
  const dummy=new T.Object3D()
  const instances=(geometry,material,count)=>{
    const mesh=new T.InstancedMesh(geometry,material,count)
    mesh.frustumCulled=false
    return mesh
  }
  function hatch(){
    const hole=new T.Mesh(disc,shaft)
    hole.name='Pressure hatch'
    const lamp=new T.MeshBasicMaterial({color:0xff6927,toneMapped:false})
    const rim=new T.Mesh(collar,steel)
    rim.position.y=.003
    const ring=new T.Mesh(seal,lamp)
    ring.position.y=.005
    const strips=instances(warning,lamp,24)
    const shutters=instances(grille,steel,12)
    const trails=instances(sparks,ember,26)
    hole.add(rim,ring,strips,shutters,trails)
    dummy.scale.setScalar(1)
    dummy.position.set(0,.006,0)
    for(let j=0;j<24;j++){
      dummy.rotation.set(0,tau*j/24,0)
      dummy.updateMatrix()
      strips.setMatrixAt(j,dummy.matrix)
    }
    const fog=new T.SpriteMaterial({map:vapor,color:0xc4cddd,depthWrite:false,transparent:true})
    const steam=Array.from({length:8},(_,i)=>{
      const s=new T.Sprite(i<6?fog:glow)
      hole.add(s)
      return s
    })
    return {hole,shutters,trails,steam,lamp,fog,originals:[]}
  }
  function remove(body){
    const item=active.get(body)
    if(!item)return
    scene.remove(item.hole)
    for(const [mesh,material,shadow] of item.originals){
      mesh.material=material
      mesh.castShadow=shadow
    }
    item.originals.length=0
    body.visible=true
    body.position.y=item.base
    active.delete(body)
    free.push(item)
  }
  function begin(body){
    remove(body)
    const item=free.pop()??hatch()
    const {hole}=item
    item.age=0
    hole.position.copy(body.position)
    item.base=body.position.y
    if(!clips.has(item.base))clips.set(item.base,clippedCrew(item.base))
    const clipped=clips.get(item.base)
    hole.position.y=item.base+deck
    body.traverse(mesh=>{
      if(!mesh.isMesh)return
      item.originals.push([mesh,mesh.material,mesh.castShadow])
      mesh.material=Array.isArray(mesh.material)?mesh.material.map(clipped):clipped(mesh.material)
      mesh.castShadow=false
    })
    scene.add(hole)
    active.set(body,item)
    update(body,0)
  }
  function update(body,dt){
    const item=active.get(body)
    if(!item)return true
    const {hole,shutters,trails,steam,lamp,fog}=item
    const t=item.age+=dt
    if(t>=entryDuration){remove(body);return true}
    const open=smooth(t,.105,.452)*(1-smooth(t,1.178,1.329))
    const rise=smooth(t,.32,1.19)
    body.visible=t>.32
    body.position.y=item.base-1.88*(1-rise)
    body.userData.animate?.(t,0)
    hole.scale.setScalar(Math.min(smooth(t,0,.13),1-smooth(t,1.188,entryDuration)))
    lamp.color.setRGB(1,.075+.34*(.5+.5*Math.sin(t*23)),.014)
    // Retracting louvers expose the dark shaft.
    dummy.rotation.set(0,0,0)
    for(let j=0;j<12;j++){
      const x=(j-5.5)*.071
      const depth=2*Math.sqrt(.429**2-x*x)
      dummy.position.set(x,.006,0)
      dummy.scale.set(.065,.012,depth*(1-open))
      dummy.updateMatrix()
      shutters.setMatrixAt(j,dummy.matrix)
    }
    shutters.visible=open<.998
    shutters.instanceMatrix.needsUpdate=true
    // Sparks follow short ballistic arcs with staggered release and fade.
    for(let j=0;j<26;j++){
      const a=j*2.4, u=T.MathUtils.clamp((t-.061-(j*17%26)*.027)/.584,0,1)
      const r=.28+.135*Math.sin(j*7)+u*.17
      const h=.32+.46*(.5+.5*Math.sin(j*4.3))
      dummy.position.set(r*Math.cos(a),.025+4*h*u*(1-u),r*Math.sin(a))
      dummy.rotation.set(.24*Math.sin(a),0,-.24*Math.cos(a))
      dummy.scale.setScalar(Math.sin(u*Math.PI))
      dummy.updateMatrix()
      trails.setMatrixAt(j,dummy.matrix)
    }
    trails.instanceMatrix.needsUpdate=true
    fog.opacity=.29*open
    for(let i=0;i<steam.length;i++){
      const a=t*.48+i*2.4
      const puff=steam[i]
      const u=(t*1.07+i*.32)%1
      puff.position.set(.32*Math.cos(a),i<6?.06+.89*u:.087,.32*Math.sin(a))
      puff.scale.setScalar(i<6?(.47+u*.59)*Math.sin(u*Math.PI):.86*open)
    }
    return false
  }
  function showFloor(height,all=false){
    for(const item of active.values())item.hole.visible=all||item.base===height
  }
  return {remove,update,begin,showFloor}
}
