import * as T from 'three'

// Stamp seeded, overlapping ellipses into an alpha tile. The satellite droplets
// match the direction of the central streaks, with a softer edge in the spray.
function tile(mist){
  const size=128, pixels=new Uint8Array(size*size*4)
  let seed=11067
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  function spot(x,y,r,opacity){
    const reach=r*1.48
    for(let j=Math.max(0,Math.floor(y-reach));j<Math.min(size,y+reach);j++){
      for(let i=Math.max(0,Math.floor(x-r));i<Math.min(size,x+r);i++){
        const d=((x-i)/r)**2+((y-j)/reach)**2
        if(d>=1)continue
        const k=4*(j*size+i)
        pixels[k]=pixels[k+1]=pixels[k+2]=255
        pixels[k+3]=Math.max(pixels[k+3],255*opacity*Math.min(1,(1-d)*(mist?1.3:5)))
      }
    }
  }
  spot(64,64,mist?19:16,.92)
  for(let i=0;i<100;i++){
    const a=rand()*Math.PI*2, d=rand()
    spot(64+Math.cos(a)*49*d,64+Math.sin(a)*56*d,1+rand()*11*(1-d)**3,.55+.45*rand())
  }
  const texture=new T.DataTexture(pixels,size,size)
  texture.generateMipmaps=true
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}

function layer(limit,airborne){
  const mat=new T.MeshBasicMaterial({
    map:tile(airborne),transparent:true,depthWrite:false,toneMapped:false,
    polygonOffset:!airborne,polygonOffsetFactor:-2,polygonOffsetUnits:-2
  })
  if(airborne){
    // Expand in view space, retaining the roll and radius of each instance.
    mat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
        vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
        mvPosition.xy+=mat2(instanceMatrix)*position.xy;
        gl_Position=projectionMatrix*mvPosition;
      `)
    }
  }
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),mat,limit)
  mesh.name=airborne?'Spray':'Spatter'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  mesh.count=0
  const items=Array.from({length:limit},()=>({
    p:new T.Vector3(),v:new T.Vector3(),color:new T.Color(),life:0
  }))
  let cursor=0
  return {items,mesh,next:()=>items[cursor++%limit]}
}

export function makeBlood(scene){
  const air=layer(180,true),floor=layer(96,false)
  const dummy=new T.Object3D()
  function hit(point,direction,critical=false,base=0){
    if(!air.mesh.parent)scene.add(air.mesh,floor.mesh)
    const count=critical?23:14
    for(let i=0;i<count;i++){
      const mist=i<3
      const drop=air.next()
      drop.base=base
      drop.p.copy(point).addScaledVector(direction,-.23)
      drop.v.randomDirection().multiplyScalar((mist ? .75:1.1+Math.random()*2.35)*(critical?1.22:1))
      drop.v.addScaledVector(direction,.3+Math.random()*1.75)
      drop.v.y+=.56
      drop.radius=mist ? .58+Math.random()*.37:.073+Math.random()*.145
      drop.duration=drop.life=mist ? .24+Math.random()*.12:1.3
      drop.mist=mist
      drop.roll=Math.random()*Math.PI*2
      drop.color.setHex(mist?0x930b12:0xc51b18)
      drop.stain=!mist&&i%3===0
    }
    update(0)
  }
  function land(drop){
    const stain=floor.next()
    stain.p.copy(drop.p).setY(drop.base+.018+Math.random()*.003)
    stain.radius=.21+drop.radius*1.66
    stain.duration=stain.life=13+Math.random()*6
    stain.roll=Math.atan2(drop.v.x,-drop.v.z)
    stain.color.setHex(0x520709)
  }
  function update(dt){
    if(!air.mesh.parent)return
    for(const pool of [air,floor]){
      const {mesh,items}=pool
      mesh.count=0
      for(const item of items){
        if(item.life<=0)continue
        item.life-=dt
        if(item.life<=0)continue
        const airborne=pool===air
        if(airborne){
          item.p.addScaledVector(item.v,dt)
          item.v.y-=dt*(item.mist?2:9.81)
          if(item.p.y<=item.base+.02){
            if(item.stain)land(item)
            item.life=0
            continue
          }
        }
        const age=item.duration-item.life
        const r=item.radius*(airborne?Math.min(1,item.life/.12)*(.7+age*1.8):Math.min(1,item.life/2,.54+age*4))
        dummy.position.copy(item.p)
        dummy.rotation.set(airborne?0:-Math.PI/2,0,item.roll)
        dummy.scale.set(r,r*(airborne?1.14:1.55),1)
        dummy.updateMatrix()
        mesh.setColorAt(mesh.count,item.color)
        mesh.setMatrixAt(mesh.count++,dummy.matrix)
      }
      mesh.visible=mesh.count>0
      if(mesh.count){
        mesh.instanceMatrix.needsUpdate=true
        mesh.instanceColor.needsUpdate=true
      }
    }
  }
  function reset(){
    for(const {mesh,items} of [air,floor]){
      mesh.removeFromParent()
      mesh.count=0
      for(const item of items)item.life=0
    }
  }
  return {hit,update,reset}
}
