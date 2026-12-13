import {stormSky} from './storm.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {foundryFinish} from './finish.js'

const V=(...p)=>new T.Vector3(...p)
export async function buildLounge(root){
  const finish=foundryFinish()
  const surface=(color,metalness=.15,roughness=.39)=>finish(new T.MeshStandardMaterial({color,metalness,roughness}))
  const brass=surface(0xcf9043,.62,.25), bronze=surface(0x824628,.54)
  const frame=surface(0x20191b,.48),wood=surface(0x50221a,.19,.28),ebony=surface(0x21161b,.24,.24)
  const red=surface(0x6e151e,.03,.81),wine=surface(0x4f1117,.03,.68)
  const goldThread=surface(0xe5b364,.1,.72),rug=surface(0x5a111c,.03,.88)
  const ivory=new T.MeshStandardMaterial({color:0xffda9e,emissive:0xff8b32,emissiveIntensity:1.8})
  const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(1,1,1,32)
  const sphere=new T.SphereGeometry(1,12,8),pad=new RoundedBoxGeometry(1,1,1,3,.16)
  const batches=new Map(), tmp=new T.Object3D()
  function place(geo,mat,p,size,q){
    tmp.position.copy(p)
    tmp.scale.copy(size)
    tmp.quaternion.copy(q||new T.Quaternion())
    tmp.updateMatrix()
    const id=geo.id+'_'+mat.id
    if(!batches.has(id))batches.set(id,{geo,mat,items:[]})
    batches.get(id).items.push(tmp.matrix.clone())
  }
  function box(m,x,y,z,w,h,d,g=cube){place(g,m,V(x,y,z),V(w,h,d))}
  function bar(m,a,b,r,g=cyl){
    const p=V(...a),dir=V(...b).sub(p)
    place(g,m,p.addScaledVector(dir,.5),V(r,dir.length(),r),new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()))
  }
  function lamp(x,y,z,power,reach){
    const l=new T.PointLight(0xffac52,power,reach)
    l.position.set(x,y,z);root.add(l)
  }
  root.add(new T.HemisphereLight(0xffe2c7,0x8e5e54,.68))
  const sky=new T.DirectionalLight(0x93bdff,1.54)
  sky.position.set(-18,10,-6)
  sky.castShadow=true
  sky.shadow.mapSize.set(2048,2048)
  Object.assign(sky.shadow.camera,{left:-17,right:17,bottom:-9,top:9,near:1,far:47})
  sky.shadow.camera.updateProjectionMatrix()
  sky.shadow.normalBias=.022
  sky.shadow.bias=-.00016
  sky.shadow.radius=2.4
  sky.shadow.intensity=.72
  sky.shadow.autoUpdate=false
  sky.shadow.needsUpdate=true
  root.add(sky)
  const alps=await new T.TextureLoader().loadAsync(import.meta.env.BASE_URL+'alps.png')
  alps.colorSpace=T.SRGBColorSpace
  const horizon=new T.PlaneGeometry(1,1,96,40)
  const attr=horizon.attributes.position
  const gradient=[]
  for(let i=0;i<attr.count;i++){
    const a=attr.getX(i)*3.36
    const y=attr.getY(i)
    // Map the sky by elevation so cloud details keep their angular scale.
    attr.setXYZ(i,-67*Math.cos(a),3+67*Math.tan(y>0?y*(1.87+2.02*y):y*1.45),-67*Math.sin(a))
    horizon.attributes.uv.setX(i,1-horizon.attributes.uv.getX(i))
    const dusk=1-.87*T.MathUtils.smoothstep(y,.076,.37)
    gradient.push(dusk*.82,dusk*.88,dusk*.94)
  }
  horizon.setAttribute('color',new T.Float32BufferAttribute(gradient,3))
  horizon.computeVertexNormals()
  const clouds=new T.MeshBasicMaterial({map:alps,vertexColors:true,side:T.DoubleSide,toneMapped:false,fog:false})
  const storm=stormSky(clouds)
  root.add(new T.Mesh(horizon,clouds))

  // Curved observation glazing and countersunk rivets.
  const arch=t=>[-5.72+2.46*t*t,.77+3.74*t]
  for(let i=0;i<=12;i++){
    const z=(i-6)*2.4
    for(let j=0;j<14;j++){
      const a=arch(j/14),b=arch((j+1)/14)
      bar(frame,[...a,z],[...b,z],.147,cube)
      bar(brass,[a[0]+.078,a[1]-.033,z],[b[0]+.078,b[1]-.033,z],.019)
      box(bronze,a[0]+.088,a[1]-.04,z,.034,.034,.034,sphere)
    }
  }
  for(const t of [0,.39,.77,1]){
    const [x,y]=arch(t)
    box(frame,x,y,0,.105,.08,28.8)
    box(brass,x+.06,y,0,.023,.022,28.8)
  }
  // Splintered glass follows the bowed hull. Jagged edges catch the sky light.
  const glint=new T.MeshBasicMaterial({color:0xb8ddff,transparent:true,opacity:.32,depthWrite:false})
  const pane=new T.MeshBasicMaterial({color:0x9fc1e2,transparent:true,opacity:.105,side:T.DoubleSide,depthWrite:false})
  let seed=905
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const onGlass=(t,z)=>[...arch(t),z]
  const shards=[]
  for(const bay of [-5,-3,0,2,3,5]){
    const z=2.4*bay, h=bay===3?.77:.39
    const ends=[]
    for(let j=0;j<16;j++){
      const v=z+j*.15+.062*(random()-.5)
      const a=onGlass(h,v)
      const b=onGlass(h-.007-random()**3*.112,v)
      ends.push(b)
      if(j){
        const p=ends[j-1]
        shards.push(...p,...a,...b,...p,...onGlass(h,v-.15),...a)
        bar(glint,p,b,.006)
        if(random()<.36)bar(glint,p,a,.003)
      }
    }
    for(let j=0;j<6;j++){
      let p=onGlass(h,z+1.04)
      for(let k=1;k<6;k++){
        const q=onGlass(h+(j-2)*k*.013+random()*.023,z+1.04+k*.135*Math.sin(j*1.5)+random()*.09)
        bar(glint,p,q,.003)
        p=q
      }
    }
  }
  const chips=surface(0x899bbe,.66,.12)
  for(let i=0;i<390;i++){
    const x=-3.25+random()**2*3.5,z=(i%2?7.45:-5.7)+(random()-.5)*6
    const r=.012+random()**3*.096
    place(sphere,chips,V(x,.037,z),V(r,.008,r*.54),new T.Quaternion().setFromEuler(new T.Euler(.1,random()*6,.18)))
  }
  const broken=new T.BufferGeometry()
  broken.setAttribute('position',new T.Float32BufferAttribute(shards,3))
  broken.computeVertexNormals()
  root.add(new T.Mesh(broken,pane))
  box(wood,-5.68,.37,0,.26,.82,28.8)
  box(brass,-5.53,.785,0,.48,.07,28.8)
  const parquet=surface(0x51352b,.18,.29)
  const finishWood=parquet.onBeforeCompile
  parquet.onBeforeCompile=shader=>{
    finishWood(shader)
    storm.bind(shader)
    shader.uniforms.mountainLight={value:alps}
    shader.fragmentShader='uniform sampler2D mountainLight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 board=hallPos.xz*vec2(3.4,.38);
      board.y+=fract(floor(board.x)*.3819);
      vec2 seam=abs(fract(board)-.5);
      vec2 bevel=smoothstep(vec2(.486,.498)-fwidth(board),vec2(.5),seam);
      float strand=texture2D(patina,hallPos.xz*vec2(.51,.036)).r;
      outgoingLight*=mix(.68,1.27,strand)*(1.-.55*max(bevel.x,bevel.y));
      // The curved window casts a broad, distorted reflection into the varnish.
      vec3 ray=reflect(normalize(hallPos-cameraPosition),vec3(0.,1.,0.));
      vec3 pane=hallPos+ray*((hallPos.x+5.2)/max(.05,-ray.x));
      float opening=smoothstep(.85,1.35,pane.y)*(1.-smoothstep(3.8,4.85,pane.y))*
        (1.-smoothstep(13.,14.4,abs(pane.z)))*smoothstep(.05,.32,-ray.x);
      float rib=smoothstep(.016,.1,abs(fract(pane.z/2.4+.5)-.5));
      vec2 skyUV=vec2(.5+ray.z*.31,.52+.35*ray.y)+(grit-.5)*.06;
      vec3 sheen=weather(mountainLight,skyUV,3.);
      outgoingLight+=sheen*opening*(.025+.12*rib)*(.65+strand);
      #include <opaque_fragment>`)
  }
  box(parquet,-.6,-.11,0,10.5,.2,28.8)
  box(wood,.62,4.59,0,8.08,.18,28.8)
  box(wood,4.58,2.25,0,.23,4.5,28.8)
  for(let i=-6;i<=6;i++){
    const z=i*2.4
    box(ebony,.55,4.46,z,7.9,.12,.22)
    for(const s of [-1,1])box(brass,.55,4.386,z+s*.092,7.9,.028,.02)
    box(frame,4.36,2.25,z,.25,4.5,.26)
    for(const s of [-1,1])box(brass,4.224,2.25,z+s*.088,.026,4.5,.025)
  }
  for(const x of [-3.26,-2.94,-.55,1.55,3.89,4.2]){
    box(ebony,x,4.35,0,.17,.17,28.8)
    box(brass,x,4.253,0,.07,.036,28.8)
  }
  // Woven runner with a stepped double border and lozenge inlays.
  box(rug,.55,0,0,3.8,.024,28.75)
  for(const s of [-1,1]){
    for(const d of [1.52,1.59,1.81])box(goldThread,.55+s*d,.016,0,.026,.008,28.75)
    for(let i=-23;i<=23;i++){
      const x=.55+s*1.7,z=i*.6
      for(const k of [-1,1])for(const t of [-1,1])
        bar(goldThread,[x,.019,z+.26*t],[x+.075*k,.019,z],.013,cube)
    }
    for(const x of [2.1,2.5,3.5,4.4])box(bronze,.55+s*x,.002,0,.015,.014,28.78)
  }
  const paper=surface(0xbaa780,.05,.92)
  for(let j=0;j<23;j++){
    const x=random()*5-2.85,z=random()*24-12
    place(cube,paper,V(x,.032+j*.00045,z),V(.217,.002,.3),new T.Quaternion().setFromAxisAngle(V(0,1,0),random()*6))
  }
  const glass=new T.MeshStandardMaterial({color:0xadc9e9,transparent:true,opacity:.49,roughness:.17})
  const goblet=new T.CylinderGeometry(.055,.027,.087,12)
  const glowCanvas=document.createElement('canvas')
  glowCanvas.width=glowCanvas.height=128
  const g=glowCanvas.getContext('2d'),falloff=g.createRadialGradient(64,64,0,64,64,64)
  for(const [p,opacity] of [[0,1],[.18,.54],[.48,.14],[1,0]])falloff.addColorStop(p,'rgba(255,255,255,'+opacity+')')
  g.fillStyle=falloff;g.fillRect(0,0,128,128)
  const halo=new T.SpriteMaterial({map:new T.CanvasTexture(glowCanvas),transparent:true,depthWrite:false,blending:T.AdditiveBlending,color:0xff8d3b,opacity:.39})
  function bloom(x,y,z,size){
    const light=new T.Sprite(halo)
    light.scale.setScalar(size)
    light.position.set(x,y,z);root.add(light)
  }
  // Fluted banquettes with rolled ends and small reading lamps.
  const shade=new T.CylinderGeometry(.107,.22,.226,24)
  for(let i=-3;i<=3;i++){
    const z=4*i
    box(ebony,-4.83,.2,z,1.19,.38,3.48,pad)
    box(brass,-4.22,.24,z,.036,.05,3.44)
    for(let j=-5;j<=5;j++){
      const u=z+j*.302
      box(red,-5.21,.81,u,.43,.98,.34,pad)
      box(wine,-4.98,.85,u,.038,.038,.038,sphere)
    }
    for(const s of [-1,1]){
      box(red,-4.7,.447,z+s*.78,.96,.245,1.54,pad)
      box(wine,-4.78,.69,z+s*1.66,1.12,.54,.26,pad)
      box(brass,-4.774,.954,z+s*1.66,.96,.024,.13)
    }
    const x=-3.73
    for(const [y,r,h,m] of [[.055,.34,.09,bronze],[.4,.062,.72,brass],[.724,.49,.09,brass],[.782,.485,.048,ebony],[.83,.103,.044,brass],[1,.022,.32,brass],[1.075,.222,.016,brass],[1.31,.11,.014,brass]]){
      box(m,x,y,z,r,h,r,cyl)
    }
    box(ivory,x,1.19,z,1,1,1,shade)
    for(const k of [-1,1]){
      const u=x+.165, w=z+k*.246
      box(glass,u,.815,w,.052,.009,.052,cyl)
      box(glass,u,.86,w,.008,.091,.008,cyl)
      box(glass,u,.944,w,1,1,1,goblet)
      box(wine,u,.919,w,.036,.033,.036,cyl)
    }
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5,dx=Math.cos(a),dz=Math.sin(a)
      bar(bronze,[x+.22*dx,1.078,z+.22*dz],[x+.107*dx,1.306,z+.107*dz],.0045)
    }
    bloom(x+.11,1.18,z+.16,1.67)
    lamp(x+.07,1.21,z,3.6,3.7)
  }

  for(const z of [-12,-6,0,6,12]){
    const x=.5
    for(const [y,r,h,m] of [[4.42,1.26,.13,ebony],[4.33,1.18,.066,brass],[4.235,.93,.13,wood],[4.14,.87,.078,brass],[4.035,.735,.155,ivory],[3.933,.74,.065,brass],[3.815,.54,.178,ivory],[3.7,.553,.063,brass],[3.58,.32,.185,ivory],[3.48,.35,.047,brass],[3.39,.115,.16,brass]]){
      box(m,x,y,z,r,h,r,cyl)
    }
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8
      for(const [r,y,h] of [[.738,4.035,.18],[.54,3.815,.19],[.32,3.58,.2]])
        box(bronze,x+r*Math.cos(a),y,z+r*Math.sin(a),.018,h,.018)
    }
    bloom(x,3.42,z,3.8)
    lamp(x,3.14,z,20,7.4)
  }
  for(const s of [-1,1]){
    const z=14.26*s
    box(wood,-.68,2.25,z,10.3,4.5,.22)
    for(const x of [-3.85,.54,3.05]){
      box(ebony,x,2.15,z-s*.143,2.34,4.03,.11)
      for(let i=-6;i<=6;i++){
        const v=i*.153
        bar(brass,[x+v*.34,.7,z-s*.22],[x+v*.34,2.22,z-s*.22],.021)
        bar(brass,[x+v*.34,2.22,z-s*.22],[x+v,3.67-.92*Math.abs(v),z-s*.22],.023)
        bar(brass,[x+v,3.67-.92*Math.abs(v),z-s*.22],[x+v,1.24,z-s*.22],.018)
      }
      box(brass,x,.67,z-s*.23,2.06,.075,.04)
      box(ivory,x,1.75,z-s*.29,.115,1.09,.124,cyl)
    }
    lamp(.5,2.55,z-s*1.48,14,5.8)
    const liftZ=10*s
    box(ebony,4.214,1.72,liftZ,.22,3.44,2.74)
    for(const t of [-1,1]){
      box(bronze,4.08,1.38,liftZ+t*.56,.09,2.76,1.08)
      box(brass,4.02,1.42,liftZ+t*1.18,.12,2.84,.099)
      for(let i=1;i<=5;i++)box(frame,4.025,1.42,liftZ+t*i*.186,.075,2.84,.038)
    }
    box(brass,4.025,2.86,liftZ,.14,.087,2.56)
    box(ivory,4,1.48,liftZ,.16,.15,.15,sphere)
    const label=document.createElement('canvas')
    label.width=768;label.height=128
    const ctx=label.getContext('2d')
    ctx.fillStyle='#221515';ctx.fillRect(0,0,768,128)
    ctx.font='bold 48px Georgia';ctx.textAlign='center';ctx.fillStyle='#ffd794'
    ctx.fillText((s<0?'PORT   /   BRIDGE 09':'STARBOARD   /   HALL 04'),384,82)
    const map=new T.CanvasTexture(label)
    map.colorSpace=T.SRGBColorSpace
    const sign=new T.Mesh(new T.PlaneGeometry(2.32,.387),new T.MeshBasicMaterial({map}))
    sign.rotation.y=-Math.PI/2;sign.position.set(4.05,3.15,liftZ);root.add(sign)
    bloom(3.91,1.48,liftZ,.65)
    lamp(3.53,2.41,liftZ,5,4)
  }
  // Wall sconce pairs and burnished chair rail.
  for(let j=-3;j<=3;j++){
    const z=j*2.4
    for(const s of [-1,1])box(bronze,4.22,2.22,z+s*.105,.09,1.29,.048)
    box(ivory,4.16,2.38,z,.09,.77,.09,cyl)
    for(const y of [1.986,2.77])box(brass,4.16,y,z,.134,.109,.134,cyl)
  }
  for(const h of [.14,.21,1.09,3.73,3.79]){
    box(brass,4.206,h,0,.037,.036,17.42)
    for(const s of [-1,1])box(brass,4.206,h,s*12.81,.037,.036,2.95)
  }
  for(const {geo,mat,items} of batches.values()){
    const o=new T.InstancedMesh(geo,mat,items.length)
    items.forEach((matrix,i)=>o.setMatrixAt(i,matrix))
    o.castShadow=!mat.transparent && mat!==ivory && mat!==parquet && mat!==rug
    o.receiveShadow=true
    root.add(o)
  }
  return (time,_state,flashes)=>{
    const strike=storm.update(time,flashes)
    sky.intensity=1.54+strike*2.5
  }
}
