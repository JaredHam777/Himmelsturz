import * as T from 'three'
import {foundryFinish} from './finish.js'
import {stormSky} from './storm.js'

const pi=Math.PI
const V=(...a)=>new T.Vector3(...a)
const Q=(...a)=>new T.Quaternion().setFromEuler(new T.Euler(...a))
const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry()
const cyl=new T.CylinderGeometry(1,1,1,24),orb=new T.SphereGeometry(1,12,8)
const shade=new T.CylinderGeometry(.55,1,1,24)

function print(draw){
  const c=document.createElement('canvas')
  c.width=1024;c.height=512
  draw(c.getContext('2d'))
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return new T.MeshBasicMaterial({map,toneMapped:false})
}

export async function cabins(rooms){
  const alps=await new T.TextureLoader().loadAsync(import.meta.env.BASE_URL+'alps.png')
  alps.colorSpace=T.SRGBColorSpace
  const sky=new T.MeshBasicMaterial({map:alps,side:T.DoubleSide,toneMapped:false,fog:false})
  const storm=stormSky(sky)
  const finish=foundryFinish()
  const metal=(color,m=.35,r=.34)=>finish(new T.MeshStandardMaterial({color,metalness:m,roughness:r}))
  const glow=color=>new T.MeshBasicMaterial({color,toneMapped:false})
  const steel=metal(0x40505c),black=metal(0x171d20),gold=metal(0xca8842,.55,.24)
  const silver=metal(0xa6bec6,.57,.22),wood=metal(0x533025,.17),ivory=metal(0xcfdada,.18)
  const jade=metal(0x204044),cream=glow(0xffe3a2),orange=glow(0xff8828)
  const aqua=glow(0x56ffed),liquid=metal(0x068f93,.23,.12)
  liquid.emissive.setHex(0x005f61)
  const leather=metal(0x3f362b,.1),linen=metal(0xe6cc8f,.04),oxblood=metal(0x662625,.1)
  const glass=new T.MeshPhongMaterial({color:0x86faff,transparent:true,opacity:.18,depthWrite:false,shininess:90})
  const gauge=print(c=>{
    c.fillStyle='#261912';c.fillRect(0,0,1024,512)
    c.fillStyle='#ffb644';c.beginPath();c.arc(512,660,612,0,2*pi);c.fill()
    for(let i=-27;i<=27;i++){
      c.save();c.translate(512,660);c.rotate(i*.032)
      c.fillStyle=i>20?'#c40000':'#5a260c'
      c.fillRect(-4,-577,8,i%5===0?88:40);c.restore()
    }
    c.fillStyle='#602710';c.font='bold 65px Georgia';c.fillText('kHz',452,436)
    c.translate(512,656);c.rotate(-.22);c.fillRect(-7,-559,14,499)
  })
  const chart=print(c=>{
    c.fillStyle='#b3814b';c.fillRect(0,0,1024,512)
    c.strokeStyle='#744526';c.lineWidth=1
    for(let i=0;i<35;i++){
      c.beginPath();c.moveTo(i*31,0);c.lineTo(i*31,512)
      c.moveTo(0,i*31);c.lineTo(1024,i*31);c.stroke()
    }
    c.save();c.translate(525,260)
    for(let i=0;i<18;i++){
      c.rotate(pi/9);c.beginPath();c.moveTo(0,0);c.lineTo(600,0);c.stroke()
    }
    for(let i=1;i<=8;i++){
      c.beginPath();c.arc(0,0,i*43,0,pi*2);c.stroke()
    }
    c.restore()
    c.strokeStyle='#5e381d'
    for(let j=0;j<37;j++){
      c.beginPath()
      for(let i=0;i<1024;i+=4){
        const a=i*.014
        c.lineTo(i,280+Math.sin(a*1.7)*69+Math.sin(a)*53+Math.sin(a*6+j*.12)*16+j*4+13*Math.sin(a*28))
      }
      c.stroke()
    }
    c.fillStyle='#47210e';c.font='bold 33px Georgia';c.fillText('ALPEN   /   LZ 199',46,61)
    c.strokeStyle='#a51e19';c.lineWidth=5;c.setLineDash([18,7])
    c.stroke(new Path2D('M75 376 L280 133 L525 260 L772 151 L943 270'))
  })
  const rug=print(c=>{
    c.fillStyle='#142f33';c.fillRect(0,0,1024,512)
    c.strokeStyle='#ba7941';c.lineWidth=4
    for(const n of [13,21,48])c.strokeRect(n,n,1024-2*n,512-2*n)
    c.translate(512,256)
    for(let i=0;i<32;i++){
      c.rotate(pi/16)
      c.stroke(new Path2D('M0 0 L-13 121 L0 190 L13 121 Z'))
    }
  })
  for(const lab of [false,true]){
    const room=lab?rooms.lab:rooms.radio,trim=lab?silver:gold,base=lab?ivory:wood
    const shell=lab?steel:jade
    const batches=new Map(),target=new T.Object3D()
    function box(mat,x,y,z,w,h,d,geo=cube,q=null){
      target.position.set(x,y,z)
      target.scale.set(w,h,d)
      target.quaternion.copy(q||new T.Quaternion())
      target.updateMatrix()
      const id=mat.id+'/'+geo.id
      if(!batches.has(id))batches.set(id,{mat,geo,list:[]})
      batches.get(id).list.push(target.matrix.clone())
    }
    function bar(m,a,b,r=.035){
      const p=V(...a),v=V(...b).sub(p)
      p.addScaledVector(v,.5)
      box(m,p.x,p.y,p.z,r,v.length(),r,cyl,new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()))
    }
    const post=(m,x,y,z,r,h)=>box(m,x,y,z,r,h,r,cyl)
    const dot=(m,x,y,z,r)=>box(m,x,y,z,r,r,r,orb)
    function lamp(x,y,z,power,color){
      const l=new T.PointLight(color,power,9)
      l.position.set(x,y,z);room.add(l)
    }
    lamp(0,3.32,1.45,lab?65:62,lab?0xe0f4ff:0xffac52)
    lamp(lab?1.83:-1.92,2.23,-2.1,lab?25:29,lab?0x5bfffb:0xff9a38)
    // Metal decking with paired inlaid lines and rivets.
    for(let i=-5;i<5;i++)for(let j=-5;j<5;j++){
      box(steel,i+.5,-.048,j+.5,.995,.096,.995)
      for(const dx of [.06,.94])dot(trim,i+dx,0,j+.06,.014)
    }
    for(const s of [-1,1]){
      for(const x of [1.22,1.32])box(trim,s*x,.004,0,.042,.007,10)
      box(sky,s*4.965,2.25,0,10,3.81,1,plane,Q(0,-s*pi/2,0))
      for(const y of [1.32,2.56,3.41])box(black,s*4.88,y,0,.096,.09,10)
      box(shell,s*4.88,.7,0,.14,1.4,10)
      for(let i=-4;i<=4;i++)box(steel,s*4.87,2.44,i,.13,2.21,.088)
      box(steel,4.35*s,3.924,0,1.56,.09,10,cube,Q(0,0,-s*.75))
    }
    box(shell,0,4.47,0,7.65,.13,10)
    for(let i=-2;i<=2;i++){
      const z=i*2
      box(steel,0,4.3,z,7.62,.22,.19)
      for(const s of [-1,1]){
        box(steel,s*4.23,3.82,z,1.46,.21,.19,cube,Q(0,0,-s*.75))
        box(steel,s*4.72,1.7,z,.2,3.43,.18)
        for(let k=0;k<11;k++)dot(trim,s*4.608,.15+.297*k,z,.025)
      }
    }
    for(const s of [-1,1]){
      bar(black,[s*2.6,4.14,-5],[s*2.6,4.14,5],.094)
      bar(trim,[s*2.37,4.16,-5],[s*2.37,4.16,5],.045)
    }
    for(const z of [-4.92,4.92]){
      if(lab&&z<0)continue
      box(shell,0,3.83,z,10,1.26,.16)
      for(const s of [-1,1]){
        box(shell,s*3.2,1.6,z,3.6,3.2,.16)
        box(trim,s*1.47,1.61,z,.11,3.22,.19)
        box(trim,s*3.22,1.06,z,3.42,.052,.183)
        for(const x of [1.65,1.73,4.32,4.4])box(trim,s*x,1.86,z,.027,3.72,.178)
      }
      box(trim,0,3.26,z,3.06,.11,.19)
    }
    if(lab){
      box(sky,0,2.51,-4.96,10,4.2,1,plane)
      box(steel,0,.48,-4.87,10,.96,.21)
      for(const y of [.94,3.22])box(silver,0,y,-4.82,10,.095,.14)
      for(let j=-4;j<=4;j++)box(steel,j*1.08,2.55,-4.85,.08,3.33,.15)
      bar(silver,[-5,1.22,-4.58],[5,1.22,-4.58])
      for(const x of [-4,-2,0,2,4])post(steel,x,.61,-4.58,.04,1.22)
    }else{
      box(rug,0,.01,-.4,4.6,2.3,1,plane,Q(-pi/2,0,0))
      for(const s of [-1,1]){
        box(wood,s*3,2.37,-4.77,2.42,1.29,.11)
        box(gold,s*3,2.37,-4.695,2.29,1.16,.06)
        box(chart,s*3,2.37,-4.651,2.2,1.1,1,plane)
        for(let i=-5;i<=5;i++)bar(gold,[s*3,3.06,-4.77],[s*3+i*.24,3.82-.015*i*i,-4.77],.012)
        for(const x of [1.74,4.32]){
          post(gold,s*x,2.38,-4.64,.088,.94)
          post(cream,s*x,2.38,-4.64,.092,.68)
        }
      }
    }
    for(const z of [-2.8,0,2.8]){
      post(black,0,4,z,.056,.52)
      if(lab){
        box(steel,0,3.77,z,.49,.29,.49,shade)
        post(cream,0,3.616,z,.45,.035)
        dot(cream,0,3.55,z,.125)
      }else{
        post(gold,0,3.83,z,.54,.095)
        post(cream,0,3.68,z,.505,.25)
        post(gold,0,3.53,z,.519,.046)
        post(cream,0,3.47,z,.364,.096)
        for(let j=0;j<10;j++)post(gold,.5*Math.sin(j*pi/5),3.69,z+.5*Math.cos(j*pi/5),.016,.31)
        for(const sign of [-1,1])for(let n=0;n<3;n++){
          const p=t=>[sign*(.58+t*2),4.25-(.42+n*.14)*Math.sin(t*pi),z+n*.09]
          for(let i=0;i<16;i++)bar(black,p(i/16),p((i+1)/16),.035)
        }
      }
    }
    // Work islands. Everything mounted to the sides stays clear of the aisle.
    for(const s of [-1,1])for(const z of [-2,2]){
      const X=a=>s*a
      box(base,X(3.96),.54,z,1.46,.98,3.58)
      box(trim,X(3.93),1.06,z,1.57,.08,3.72)
      box(base,X(3.93),1.122,z,1.6,.052,3.75)
      for(let j=-1;j<=1;j++)for(let k=0;k<4;k++){
        const h=.204+.234*k, u=z+j*1.13
        box(black,X(3.218),h,u,.042,.224,1.107)
        box(base,X(3.18),h,u,.052,.204,1.077)
        bar(trim,[X(3.109),h,u-.139],[X(3.109),h,u+.139],.02)
        for(const t of [-1,1])bar(trim,[X(3.109),h,u+t*.139],[X(3.159),h,u+t*.139],.021)
      }
      if(lab){
        for(const t of [-1,1])post(silver,X(4.38),1.94,z+t*1.66,.032,1.64)
        for(let k=0;k<3;k++){
          const y=1.16+k*.523
          box(ivory,X(4.36),y,z,.57,.049,3.37)
          for(let j=-5;j<=5;j++){
            const u=z+j*.294,r=.078+.017*((j+7+k)%3)
            post(glass,X(4.27),y+.18,u,r,.29)
            post((j+k)%3===0?liquid:steel,X(4.27),y+.119,u,r*.923,.16)
            post(silver,X(4.27),y+.343,u,r*.71,.062)
            post(black,X(4.27),y+.391,u,r*.67,.039)
            box(ivory,X(4.27-r),y+.18,u,.012,.076,r)
          }
        }
        const x=X(3.49)
        if(z>0){
          // A distillation frame and six sample tubes on the forward benches.
          for(const t of [-1,1]){
            post(black,x,1.178,z+t*.8,.258,.069)
            post(silver,x,1.562,z+t*.8,.031,.776)
            bar(silver,[x,1.839,z+t*.8],[x,1.839,z+t*.48],.024)
            post(glass,x,1.67,z+t*.48,.054,.421)
            dot(glass,x,1.406,z+t*.48,.174)
            dot(t>0?liquid:jade,x,1.37,z+t*.48,.136)
            post(silver,x,1.84,z+t*.48,.068,.089)
          }
          bar(silver,[x,1.889,z-.48],[x,1.889,z+.48],.019)
          box(silver,x,1.256,z+1.207,.261,.046,.676)
          for(let i=0;i<6;i++){
            const u=z+.982+i*.091
            post(glass,x,1.305,u,.041,.293)
            post(liquid,x,1.248,u,.034,.185)
            post(steel,x,1.449,u,.044,.045)
          }
          continue
        }
        if(s<0){
          // Bench microscope and slide trays.
          box(steel,x,1.195,z,.522,.089,.62)
          post(black,x,1.484,z-.202,.063,.528)
          box(black,x,1.469,z,.394,.045,.46)
          box(glass,x,1.503,z,.158,.017,.224)
          bar(steel,[x,1.745,z-.232],[x,1.745,z+.135],.068)
          bar(black,[x,1.58,z+.1],[x,2.045,z-.034],.081)
          bar(silver,[x,2.045,z-.034],[x,2.164,z-.069],.047)
          bar(black,[x,2.164,z-.069],[x,2.21,z-.082],.067)
          for(const t of [-1,1])for(let j=0;j<4;j++){
            box(j%2?ivory:steel,x,1.19+j*.079,z+t*.845,.44,.075,.598)
          }
          continue
        }
        post(steel,x,1.305,z,.325,.315)
        post(glass,x,2.067,z,.288,1.23)
        post(liquid,x,1.902,z,.27,.917)
        for(const y of [1.182,1.29,1.46,2.655,2.742])post(silver,x,y,z,.327,.059)
        for(const y of [1.498,2.365])post(aqua,x,y,z,.286,.019)
        for(const t of [-1,1])post(silver,x,2.088,z+t*.291,.025,1.19)
        post(steel,x,2.82,z,.193,.114)
        post(black,x,3.548,z,.059,1.38)
        for(let i=0;i<46;i++){
          const a=i*2.4, r=.273
          dot(aqua,x+r*Math.sin(a),1.54+i*.0174,z+r*Math.cos(a),.009+.008*(i%3))
        }
        for(const t of [-1,1]){
          const u=z+t*.97
          dot(glass,x,1.311,u,.149)
          dot(liquid,x,1.28,u,.119)
          post(glass,x,1.516,u,.046,.2)
          post(silver,x,1.63,u,.064,.04)
        }
      }else{
        if(z>0){
          // Log books, charts and hooded reading lights.
          for(let k=0;k<13;k++){
            const u=z-1.46+k*.145,h=.425+.187*Math.sin(1.45*k)**2
            box([jade,leather,oxblood][k%3],X(4.095),1.157+h*.5,u,.39,h,.138)
            for(const height of [.09,h-.075])box(gold,X(3.892),1.157+height,u,.026,.014,.139)
            box(linen,X(3.888),1.403,u,.024,.106,.093)
          }
          box(linen,X(3.632),1.161,z+.416,.675,.016,1.032)
          box(chart,X(3.632),1.173,z+.416,.982,.62,1,plane,Q(-pi/2,-s*pi/2,0,'YXZ'))
          post(gold,X(3.88),1.194,z+1.25,.19,.09)
          post(gold,X(3.88),1.498,z+1.25,.032,.569)
          box(jade,X(3.79),1.87,z+1.25,.224,.224,.35,orb)
          box(cream,X(3.79),1.735,z+1.25,.384,.041,.543)
          box(gold,X(3.79),1.782,z+1.25,.451,.065,.642)
          continue
        }
        // Receiver rack with amber tuning scales, concentric knobs and tubes.
        box(black,X(4.061),1.656,z,.995,1.01,2.93)
        box(jade,X(3.531),1.656,z,.066,.944,2.864)
        box(gold,X(3.49),1.8,z,.065,.455,.902)
        box(gauge,X(3.45),1.8,z,.83,.395,1,plane,Q(0,-s*pi/2,0))
        for(const t of [-1,1]){
          for(let i=0;i<9;i++)box(black,X(3.481),1.842,z+t*(.62+i*.085),.052,.367,.053)
          for(let j=0;j<3;j++){
            const u=z+t*(.244+j*.416),r=j===1?.143:.082
            bar(gold,[X(3.424),1.407,u],[X(3.51),1.407,u],r)
            bar(black,[X(3.333),1.407,u],[X(3.433),1.407,u],r*.84)
            dot(cream,X(3.327),1.407+r*.46,u,.012)
          }
          for(let k=0;k<5;k++)dot(orange,X(3.452),1.58,z+t*(.656+.142*k),.024)
        }
        if(s>0){
          for(let j=0;j<4;j++){
            box(leather,X(4),2.245+j*.147,z,.79,.135,2.49)
            box(gold,X(3.59),2.245+j*.147,z,.045,.027,2.28)
            box(linen,X(3.562),2.245+j*.147,z,.022,.073,.32)
          }
          continue
        }
        for(let i=-3;i<=3;i++){
          const u=z+i*.355
          post(gold,X(3.917),2.215,u,.12,.118)
          post(glass,X(3.917),2.445,u,.112,.329)
          post(orange,X(3.917),2.401,u,.036,.245)
          post(black,X(3.917),2.632,u,.099,.045)
        }
      }
    }
    for(const {mat,geo,list} of batches.values()){
      const mesh=new T.InstancedMesh(geo,mat,list.length)
      list.forEach((m,i)=>mesh.setMatrixAt(i,m))
      room.add(mesh)
    }
  }
  return storm.update
}
