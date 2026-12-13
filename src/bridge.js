import {stormSky} from './storm.js'
import * as T from 'three'
import {foundryFinish} from './finish.js'

const V=(...p)=>new T.Vector3(...p)
const Q=(...a)=>new T.Quaternion().setFromEuler(new T.Euler(...a))
const tau=Math.PI*2
function artwork(width,height,draw){
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  draw(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return map
}

export async function buildBridge(root){
  const finish=foundryFinish()
  const surface=(color,metalness=.38,roughness=.35)=>finish(new T.MeshStandardMaterial({color,metalness,roughness}))
  const brass=surface(0xe0a357,.58,.24), copper=surface(0xab5836,.49,.26), bronze=surface(0x805239,.45)
  const steel=surface(0x303d45), paint=surface(0x28464a,.33), black=surface(0x17171d,.32)
  const mahogany=surface(0x783324,.19,.21), leather=surface(0x3c1f1b,.19)
  const glow=color=>new T.MeshBasicMaterial({color,toneMapped:false})
  const scarlet=glow(0xff3525), ivory=glow(0xffefc4), indicator=glow(0xffb349)
  const cube=new T.BoxGeometry(), rod=new T.CylinderGeometry(1,1,1,16)
  const ball=new T.SphereGeometry(1,16,12),plane=new T.PlaneGeometry()
  const torus=new T.TorusGeometry(1,.048,8,64)
  const batches=new Map(),tmp=new T.Object3D()
  let seed=19
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function place(geo,mat,pos,scale,q){
    tmp.position.copy(pos)
    tmp.scale.copy(scale)
    tmp.quaternion.copy(q||new T.Quaternion())
    tmp.updateMatrix()
    const key=geo.id+'-'+mat.id
    if(!batches.has(key))batches.set(key,{geo,mat,items:[]})
    batches.get(key).items.push(tmp.matrix.clone())
  }
  const box=(m,x,y,z,w,h,d,g=cube,q)=>place(g,m,V(x,y,z),V(w,h,d),q)
  function bar(m,a,b,r,g=rod){
    const p=V(...a),d=V(...b).sub(p)
    place(g,m,p.addScaledVector(d,.5),V(r,d.length(),r),new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()))
  }
  function light(x,y,z,color,power,reach){
    const l=new T.PointLight(color,power,reach)
    l.position.set(x,y,z)
    root.add(l)
    return l
  }
  const bloomMap=artwork(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    for(const [t,a] of [[0,1],[.14,.45],[.43,.11],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  function bloom(x,y,z,color,r){
    const s=new T.Sprite(new T.SpriteMaterial({map:bloomMap,color,depthWrite:false,blending:T.AdditiveBlending}))
    s.position.set(x,y,z)
    s.scale.setScalar(r)
    root.add(s)
    return s
  }
  root.add(new T.HemisphereLight(0xb7daff,0xe8ab86,.87))
  const sun=new T.DirectionalLight(0x8cdcff,1.58)
  sun.position.set(7,8,-15)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-12,right:12,bottom:-10,top:10,near:1,far:36})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.012
  sun.shadow.bias=-.0002
  sun.shadow.autoUpdate=false
  sun.shadow.needsUpdate=true
  root.add(sun)
  // The storm wraps around the forward bay and side windows.
  const alps=await new T.TextureLoader().loadAsync(import.meta.env.BASE_URL+'alps.png')
  alps.colorSpace=T.SRGBColorSpace
  const sky=new T.PlaneGeometry(1,1,112,32)
  const p=sky.attributes.position
  for(let i=0;i<p.count;i++){
    const a=p.getX(i)*3.48+.046
    p.setXYZ(i,100*Math.sin(a),14+134*p.getY(i),-100*Math.cos(a))
  }
  const clouds=new T.MeshBasicMaterial({map:alps,side:T.DoubleSide,toneMapped:false,fog:false,color:0x9cc8dc})
  const storm=stormSky(clouds)
  root.add(new T.Mesh(sky,clouds))
  // Binnacle and compass rose inlaid in waxed oak.
  const grain=artwork(512,1024,c=>{
    c.fillStyle='#744632';c.fillRect(0,0,512,1024)
    for(let i=0;i<3000;i++){
      const x=rand()*512,y=rand()*1200-175
      c.fillStyle=rand()<.55?'rgba(9,2,0,.19)':'rgba(243,167,97,.12)'
      c.fillRect(x,y,rand()*3,rand()*230)
    }
  })
  const oak=[0xddc6b8,0xe9dacf,0xbfac95].map(tint=>{
    const m=surface(tint,.23,.36)
    m.map=grain
    return m
  })
  box(black,0,-.12,-.5,12,.15,17.6)
  for(let i=-30;i<30;i++){
    for(let j=-2;j<=2;j++){
      const x=(i+.5)*.2,z=j*4.45+(i%3)*.84
      const start=Math.max(-9,z-2.22),end=Math.min(7.82,z+2.22)
      if(end<=start)continue
      box(oak[Math.floor(rand()*3)],x,-.036,(start+end)/2,.195,.072,end-start)
      for(const s of [-1,1])box(bronze,x+s*.052,.001,start+.04,.014,.004,.014,rod)
    }
  }
  for(const s of [-1,1]){
    box(brass,s*1.54,.003,-.3,.064,.006,16.6)
    box(brass,s*1.63,.003,-.3,.014,.006,16.6)
    for(let j=-24;j<=23;j++)box(black,s*1.54,.008,j*.33,.019,.006,.019,rod)
  }
  const compass=artwork(512,512,c=>{
    c.translate(256,256)
    for(const r of [190,196,231]){
      c.beginPath();c.arc(0,0,r,0,tau);c.lineWidth=3;c.strokeStyle='#d69e55';c.stroke()
    }
    for(let i=0;i<8;i++){
      for(const s of [-1,1]){
        c.beginPath();c.moveTo(0,0);c.lineTo(s*26,-25);c.lineTo(0,i%2?-154:-242)
        c.fillStyle=s>0?'#87572e':'#ffcf81';c.fill()
      }
      c.rotate(tau/8)
    }
  })
  const inlay=new T.MeshStandardMaterial({map:compass,transparent:true,depthWrite:false,metalness:.38,roughness:.25})
  box(inlay,0,.008,-3.58,1.68,1.68,1,plane,Q(-Math.PI/2,0,0))
  const labels=Array.from({length:5},(_,k)=>{
    const map=artwork(256,256,c=>{
      c.fillStyle='#ffcf87';c.fillRect(0,0,256,256);c.translate(128,128)
      c.fillStyle=c.strokeStyle='#241916'
      c.font='bold 24px Georgia';c.textAlign='center'
      c.fillText(['RPM','ALT','BAR','V','°C'][k],0,65)
      for(let j=0;j<60;j++){
        c.rotate(tau/60)
        if(j>21&&j<37)continue
        c.fillRect(-1,-118,j%5?2:5,j%5?12:23)
      }
      c.rotate(k*1.12-2.3);c.fillRect(-4,-104,8,142)
      c.beginPath();c.arc(0,0,14,0,tau);c.fill()
    })
    return new T.MeshBasicMaterial({map,toneMapped:false})
  })
  const scope=artwork(512,512,c=>{
    c.fillStyle='#00130f';c.fillRect(0,0,512,512);c.translate(256,256)
    c.strokeStyle='#36bb65';c.lineWidth=3
    for(let j=1;j<6;j++){c.beginPath();c.arc(0,0,j*47,0,tau);c.stroke()}
    for(let j=0;j<12;j++){
      c.rotate(tau/12);c.fillStyle='#35c85b';c.fillRect(-1,-245,2,245)
    }
    for(let i=0;i<56;i++){
      c.fillStyle='rgba(81,255,92,.06)';c.rotate(.012)
      c.beginPath();c.moveTo(0,0);c.arc(0,0,230,0,.012*i);c.fill()
    }
    for(let i=0;i<19;i++)c.fillRect(rand()*260-130,rand()*260-130,7,7)
  })
  const radar=new T.MeshBasicMaterial({map:scope,toneMapped:false})
  const disk=new T.CircleGeometry(1,40)
  function bank(x,z,yaw,k){
    const q=Q(0,yaw,0),pitch=Q(-.33,0,0)
    const pos=(a,b,d)=>V(a,b,d).applyQuaternion(q).add(V(x,0,z))
    const block=(m,a,b,d,w,h,l)=>place(cube,m,pos(a,b,d),V(w,h,l),q)
    const panel=(g,m,u,v,h,w,d,l,turn=new T.Quaternion())=>{
      const pt=V(u,v,h).applyQuaternion(pitch).add(V(0,1.325,0)).applyQuaternion(q).add(V(x,0,z))
      place(g,m,pt,V(w,d,l),q.clone().multiply(pitch).multiply(turn))
    }
    block(paint,0,.45,0,1.49,.9,.87)
    block(black,0,.89,.06,1.51,.083,.92)
    block(brass,0,.902,.536,1.51,.032,.025)
    block(bronze,0,.084,.44,1.5,.074,.03)
    for(const s of [-1,1]){
      block(steel,s*.36,.491,.445,.668,.71,.035)
      block(paint,s*.36,.491,.47,.617,.659,.02)
      block(brass,s*.099,.62,.502,.028,.16,.04)
      if(k%3===0)for(let j=0;j<7;j++)block(black,.36*s,.29+j*.048,.49,.43,.024,.016)
    }
    panel(cube,steel,0,0,0,1.5,.82,.36)
    panel(cube,paint,0,0,.188,1.43,.758,.028)
    for(const s of [-1,1]){
      panel(cube,brass,.727*s,0,.19,.024,.82,.035)
      for(let j=-2;j<=2;j++)panel(ball,brass,.674*s,.156*j,.214,.014,.014,.014)
    }
    if(k===5||k===-7){
      panel(cube,black,0,0,.218,1.12,.68,.04)
      panel(plane,radar,0,0,.241,.84,.639,1)
    }else if(k%3===0){
      for(let i=-2;i<=2;i++)for(let j=0;j<3;j++){
        panel(cube,black,i*.24,-.18+.18*j,.23,.157,.105,.045)
        panel(ball,j===2?scarlet:j===1?brass:black,i*.24,-.18+.18*j,.266,.047,.044,.044)
      }
    }else{
      const n=Math.abs(k)%2?3:4
      for(let i=0;i<n;i++){
        const a=(i-(n-1)/2)*1.27/n,r=.52/n
        panel(rod,black,a,.114,.227,r+.023,.09,r+.023,Q(Math.PI/2,0,0))
        panel(torus,brass,a,.114,.285,r,r,r)
        panel(disk,labels[(Math.abs(k)+i)%5],a,.114,.281,r,r,1)
        panel(ball,black,a,-.189,.247,.056,.052,.084)
        panel(ball,brass,a,-.174,.328,.014,.024,.009)
      }
    }
    for(let i=-3;i<=3;i++){
      const p=pos(.17*i,.95,.364)
      bar(brass,p.toArray(),[p.x,1.04,p.z],.024)
      place(ball,i%3?black:mahogany,p.add(V(0,.102,0)),V(.04,.051,.04))
    }
  }
  for(let k=-3;k<=3;k++)bank(k*1.5,-8.57,0,k)
  for(const s of [-1,1]){
    for(let k=4;k<=8;k++)bank(5.14*s,-7.84+(k-4)*1.5,-s*Math.PI/2,s*k)
    for(let j=-2;j<=2;j++){
      if(j===0||s===1)continue
      const x=2.1*j
      bar(steel,[x,1.56,-8.99],[x*.68,5.37,-7.24],.115,cube)
      bar(bronze,[x,1.56,-8.915],[x*.68,5.37,-7.165],.017)
    }
    for(let j=0;j<5;j++){
      const z=-8.99+j*2.22
      bar(steel,[s*5.79,1.59,z],[s*4.44,5.37,z*.805],.135,cube)
      bar(bronze,[s*5.72,1.59,z],[s*4.37,5.37,z*.805],.021)
    }
    for(const [y,x,z] of [[1.79,5.73,-8.9],[3.61,5.08,-8.06],[5.25,4.5,-7.3]]){
      box(steel,s*x,y,z*.5,.08,.078,-z)
      if(y===3.61)box(steel,s*4.265,y,z,1.693,.076,.076)
      else box(steel,0,y,z,x*2,.087,.1)
    }
    box(steel,s*5.62,.69,-4.48,.17,2.03,9.2)
    box(steel,s*5.51,2.62,3.6,.19,5.35,8.9)
    for(let j=-1;j<=4;j++){
      const z=j*1.66
      box(paint,s*5.35,2.53,z,.17,5.1,1.613)
      box(black,s*5.165,2.6,z+.79,.23,5.2,.157)
      for(let y=.22;y<5;y+=.28)box(bronze,s*5.036,y,z+.79,.027,.027,.027,ball)
    }
    for(const h of [.18,.28,1.15,4.12,4.56])bar(brass,[5.04*s,h,-1.3],[5.04*s,h,7.81],.046)
    for(let i=0;i<5;i++){
      const x=s*(1.24+i*.63)
      bar(i%2?bronze:steel,[x,5.04,-7.2],[x,5.4,-7.2],i%2?.079:.135)
      box(i%2?bronze:steel,x,5.04,-7.2,i%2?.079:.135,i%2?.079:.135,i%2?.079:.135,ball)
      bar(i%2?bronze:steel,[x,5.04,-7.2],[x,5.04,7.76],i%2?.079:.135)
      for(let j=-3;j<4;j++)bar(brass,[x,5.04,j*2.18],[x,5.04,j*2.18+.08],i%2?.095:.159)
    }
    // Navigation tables flank the walkable deck.
    const x=4.683*s
    for(const z of [-.76,4.64]){
      box(paint,x,.525,z,1.21,1.05,2.48)
      box(mahogany,x,1.079,z,1.34,.104,2.61)
      box(brass,x,1.055,z,1.367,.032,2.65)
      bar(brass,[4.029*s,.873,z-.991],[4.029*s,.873,z+.991],.028)
      for(const d of [-1,1]){
        bar(brass,[4.029*s,.873,z+d*.991],[4.15*s,.873,z+d*.991],.034)
        box(leather,x,1.185,z+.55,.63,.112,.57,cube,Q(0,s*.2,0))
        box(brass,x,1.19,z+.55,.643,.03,.584,cube,Q(0,s*.2,0))
      }
      box(brass,x,1.174,z-.78,.136,.08,.136,rod)
      box(brass,x,1.385,z-.78,.028,.49,.028,rod)
      box(ivory,x,1.66,z-.78,.122,.104,.122,ball)
      box(brass,x,1.738,z-.78,.258,.101,.258,ball)
      bloom(x,1.61,z-.78,0xff9d37,.89)
      light(x,1.525,z-.78,0xffab5b,4.1,3.25)
    }
    box(steel,s*4.995,2.62,-2.2,.34,5.24,.295)
    for(let j=0;j<9;j++)box(black,s*4.995,.44+j*.5,-2.025,.126,.169,.021,ball)
    for(const z of [-3.56,3.08]){
      const x=s*4.53
      bar(black,[x,3.87,z],[x,5.04,z],.046)
      box(scarlet,x,3.84,z,.112,.295,.112,rod)
      for(const y of [3.68,3.86,4.01])box(black,x,y,z,.148,.033,.148,rod)
      for(let i=0;i<6;i++){
        const a=tau*i/6
        box(black,x+.127*Math.sin(a),3.844,z+.127*Math.cos(a),.011,.34,.011,rod)
      }
      bloom(x,3.833,z+.107,0xff1908,1.27)
      light(x-s*.22,3.726,z,0xff3521,11,4.5)
    }
    // Aft brass lift gates with readable route plaques.
    const dx=s*3
    box(black,dx,1.78,7.685,2.72,3.56,.18)
    for(const t of [-1,1]){
      box(bronze,dx+t*.573,1.47,7.542,1.116,2.94,.103)
      box(brass,dx+t*1.191,1.482,7.43,.102,2.964,.139)
      for(let j=1;j<7;j++)box(black,dx+t*.173*j,1.45,7.451,.036,2.9,.09)
    }
    box(brass,dx,2.982,7.438,2.5,.095,.129)
    box(ivory,dx,1.432,7.429,.071,.071,.071,ball)
    light(dx,2.99,6.38,0xffb260,11.6,5.9)
    const label=artwork(768,144,c=>{
      c.fillStyle='#181b1d';c.fillRect(0,0,768,144)
      c.strokeStyle='#bb8a49';c.lineWidth=5;c.strokeRect(6,6,756,132)
      c.fillStyle='#ffe3ac';c.textAlign='center';c.font='bold 44px Georgia'
      c.fillText(s<0?'PORT   /   07   LOUNGE':'STARBOARD   /   02   ENGINE',384,88)
    })
    box(new T.MeshBasicMaterial({map:label}),dx,3.298,7.536,2.411,.453,1,plane,Q(0,Math.PI,0))
  }
  box(steel,0,2.61,7.89,11.4,5.28,.2)
  box(steel,0,5.421,.47,11.4,.216,15.7)
  for(let j=-3;j<=3;j++)box(black,0,5.192,j*2.1,10.31,.19,.22)
  for(const z of [-5.86,.255,5.78]){
    bar(black,[0,4.478,z],[0,5.32,z],.05)
    box(brass,0,4.795,z,.411,.081,.411,rod)
    box(ivory,0,4.587,z,.267,.244,.267,ball)
    for(const y of [4.431,4.601,4.761])box(bronze,0,y,z,.292,.028,.292,rod)
    for(let i=0;i<8;i++){
      const a=i*tau/8
      box(bronze,.279*Math.sin(a),4.607,z+.279*Math.cos(a),.017,.404,.017,rod)
    }
    bloom(0,4.49,z+.227,0xffaa55,1.8)
    light(0,4.23,z,0xffb565,35,8.6)
  }
  // Suspended belly of the carrier and its red navigation beacons.
  const hull=new T.SphereGeometry(1,52,34),rib=new T.TorusGeometry(1,.008,6,48)
  box(steel,0,13.5,-18,6.6,6,18,hull)
  for(let j=0;j<10;j++){
    const z=-11-j*2.45
    const radius=Math.sqrt(1-((z+18)/18)**2)
    const y=13.5-radius*6
    box(black,0,13.5,z,6.65*radius,6.07*radius,.09,rib)
    bar(bronze,[0,y+.1,z],[0,y-.41,z],.101)
    box(scarlet,0,y-.48,z,.093,.129,.093,ball)
    bloom(0,y-.48,z+.11,0xff230a,1.36)
  }
  for(const s of [-1,1]){
    for(let j=0;j<3;j++)bar(black,[s*(2+j*.72),5.6,-8],[s*1.1,8.23+j*.55,-23-j*3],.021)
    const x=4.51*s
    box(steel,x,3.55,-5.34,.116,3.49,.124)
    for(let j=0;j<15;j++)box(brass,x,2.041+j*.209,-5.265,.022,.022,.013,ball)
    box(scarlet,x,4.095,-5.173,.102,.264,.102,rod)
    for(const h of [3.94,4.081,4.25])box(black,x,h,-5.173,.138,.028,.138,rod)
    for(let k=0;k<6;k++)box(black,x+.116*Math.cos(k*tau/6),4.095,-5.173+.116*Math.sin(k*tau/6),.009,.324,.009,rod)
    bloom(x,4.072,-5.055,0xff1609,1.39)
    light(x-.04*s,4.03,-4.965,0xff210c,7.56,4.42)
    light(x-.61*s,1.401,-6.051,0xff2811,2.51,3.73)
  }
  // Wood wheel, brass ferrules and an illuminated repeating compass.
  const z=-7.45
  for(const [y,r,h,m] of [[.06,.766,.12,black],[.137,.741,.05,brass],[.22,.517,.159,bronze],[.71,.296,1.06,bronze],[1.27,.391,.141,brass],[1.358,.414,.037,black]]){
    box(m,0,y,z,r,h,r,rod)
  }
  for(let i=0;i<16;i++){
    const a=tau*i/16
    box(brass,.293*Math.sin(a),.726,z+.293*Math.cos(a),.013,.915,.013,rod)
  }
  const wheel=z-.215
  for(const [r,d,m] of [[.813,.076,mahogany],[.852,.015,brass],[.761,.012,brass],[.194,.035,brass]]){
    box(m,0,1.754,wheel,1,1,1,new T.TorusGeometry(r,d,10,80))
  }
  for(let i=0;i<10;i++){
    const a=i*tau/10
    const spoke=r=>[Math.sin(a)*r,1.754+Math.cos(a)*r,wheel]
    bar(mahogany,spoke(.09),spoke(1.062),.036)
    for(const r of [.23,.682,.897,1.027])bar(brass,spoke(r),spoke(r+.043),.053)
    place(ball,mahogany,V(...spoke(1.081)),V(.059,.113,.059),Q(0,0,-a))
    place(ball,brass,V(...spoke(.808)).add(V(0,0,.073)),V(.022,.022,.015))
  }
  bar(brass,[0,1.754,wheel-.22],[0,1.754,wheel+.145],.17)
  box(bronze,0,1.754,wheel+.149,.113,.113,.062,ball)
  box(indicator,0,1.355,z,.311,.185,.311,ball)
  for(let j=0;j<4;j++)box(brass,0,1.35,z,.327,.21,.324,torus,Q(0,j*tau/8,0))
  const beacon=bloom(0,1.544,z+.29,0xffac37,.72)
  const status=light(0,1.736,z+.649,0xff9631,4.1,3.2)
  for(const s of [-1,1])light(s*3.749,2.04,-6.98,0xa4dbff,4.7,5.81)
  for(const {geo,mat,items} of batches.values()){
    const mesh=new T.InstancedMesh(geo,mat,items.length)
    items.forEach((m,i)=>mesh.setMatrixAt(i,m))
    mesh.castShadow=mat.isMeshStandardMaterial&&!mat.transparent&&geo!==hull
    mesh.receiveShadow=true
    root.add(mesh)
  }
  return (time,courseLocked,flashes)=>{
    indicator.color.setHex(courseLocked?0x74ffb8:0xffc56a)
    status.color.setHex(courseLocked?0x47ff9e:0xff9631)
    beacon.material.color.copy(status.color)
    status.intensity=courseLocked?2.3:1.17+.22*Math.cos(time*3)
    sun.intensity=1.58+storm.update(time,flashes)*2.2
  }
}
