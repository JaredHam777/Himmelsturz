import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// New lofted housings for the airship catalogue. Keep the original
// walnut grain, forward silhouettes and distinctive family ornaments.
export function refinish(id,source){
  const parts=[]
  const patina=source.find(m=>m.material.map?.image.width===512&&!m.material.transparent).material.map
  const finish=(color,shininess=40)=>new T.MeshPhongMaterial({color,shininess,map:patina})
  const blue=finish([0x414951,0x383c3d,0x484d54,0x48423e,0x686962,0x44483e,
    0x33383b,0x474f58,0x47463a,0x393e40,0x524942,0x363839][id])
  const black=finish(0x202428,32),rim=finish(0x777875,52)
  const trim=finish([0xb5945a,0x93948f,0xab7646,0x996045,0xb7935c,0x727576,
    0x706f68,0x9d753d,0x999179,0x795745,0xb08644,0x997642][id],55)
  const wood=source.find(m=>m.material.map?.image.width===256)?.material.clone()??finish(0x6c3824,25)
  wood.color.multiplyScalar(.32)
  const w=[.372,.409,.421,.446,.39,.418,.41,.44,.437,.535,.43,.54][id]
  const top=[.59,.62,.57,.585,.534,.66,.535,.602,.606,.716,.575,.69][id]
  const short=id===0||id===4
  const end=short?(id===0?2.98:1.18):2.34
  const add=(g,m)=>parts.push(new T.Mesh(g.index?g.toNonIndexed():g,m))
  function box(m,x,y,z,a,b,c,r=.012,angle=0){
    add(new RoundedBoxGeometry(a,b,c,2,r).rotateX(angle).translate(x,y,z),m)
  }
  function loft(m,rows,round){
    const p=[],uv=[],faces=[],steps=40
    const shape=x=>Math.sign(x)*Math.abs(x)**round
    rows.forEach(([z,r,h,y],i)=>{
      for(let j=0;j<=steps;j++){
        const a=2*Math.PI*j/steps,k=i*(steps+1)+j
        p.push(r*shape(Math.cos(a)),y+h*shape(Math.sin(a)),z)
        uv.push(j/steps,i/(rows.length-1))
        if(i&&j)faces.push(k-steps-2,k-1,k,k-steps-2,k,k-steps-1)
      }
    })
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(faces);g.computeVertexNormals()
    add(g,m)
  }
  // Cross sections run from camera to nose. Rolled corners catch the deck lights.
  const h=top*.5
  loft(blue,[[.598,.001,.001,h],[.597,.78*w,h*.75,h],[.586,.89*w,.9*h,h],
    [.54,.993*w,.99*h,h],[.46,w,h,h],[-.34,w,h,h],[-.53,.96*w,h*.94,h],
    [-1.07,.96*w,h*.94,h],[-1.13,w,h,h],[-end+.17,w,h,h],
    [-end+.023,w*.935,h*.92,h],[-end,w*.85,h*.84,h],[-end,.001,.001,h]],
    [.33,.58,.73,.47,.84,.49,.78,.38,.58,.31,.68,.45][id])
  loft(short?black:wood,[[.64,.01,.01,-.18],[.62,w*.61,.105,-.17],[.54,w,.18,-.16],
    [.21,w*1.04,.25,-.19],[-.48,w*.96,.22,-.16],[-end+.1,w*.85,.175,-.16],
    [-end,w*.7,.13,-.15],[-end,.01,.01,-.15]],.55)
  box(black,0,-.015,(.56-end)/2,2*w+.009,.071,end+.56,.025)
  box(black,0,-.84,.01,.66,1.42,.79,.15,-.21)
  box(black,0,top,.14,w*1.78,.086,.63,.032)
  for(const s of [-1,1]){
    box(blue,s*.196,top+.092,.27,.188,.178,.23,.031)
    box(rim,s*.196,top+.179,.27,.164,.009,.172,.004)
    box(trim,s*.154,top+.116,.387,.036,.031,.008)
    for(let i=0;i<8;i++){
      box(black,s*w*.989,h,.389-.078*i,.022,.308,.036,.007,-.25)
      box(rim,s*w*1.013,h,.382-.078*i,.005,.283,.008,.002,-.25)
    }
    box(trim,s*w*.947,.056,-.82,.031,.023,1.24,.008)
    for(const z of [.42,-1.12]){
      add(new T.CylinderGeometry(.049,.049,.02,20).rotateZ(Math.PI/2).translate(s*w,-.167,z),black)
      box(rim,s*(w+.012),-.167,z,.007,.009,.07,.002,.62)
    }
  }
  // Recessed cap with a spun metal inlay and dark concentric grooves.
  if([0,4,6,10].includes(id)){
    for(const [r,z,m] of [[.156,.604,black],[.132,.614,blue],[.079,.624,rim],[.063,.627,black]]){
      add(new T.CylinderGeometry(r,r,.014,40).rotateX(Math.PI/2).translate(0,h,z),m)
    }
    box(blue,0,h,.638,.064,.057,.029)
  }else if([1,5,9,11].includes(id)){
    box(black,0,h,.608,w*1.47,h*1.19,.081,.036)
    for(let j=-2;j<=2;j++)box(blue,0,h+j*.055,.654,w*1.23,.034,.034,.011)
    for(const s of [-1,1])box(trim,s*w*.79,h,.589,.035,h*.98,.036)
  }else{
    box(black,0,h,.592,w*.88,.393,.093,.044)
    box(blue,0,h,.645,w*.72,.34,.042,.018)
    box(trim,0,h+.045,.672,.155,.017,.011,.004)
  }
  box(black,0,top+.008,-.84,.214,.034,1.01)
  for(let i=0;i<5;i++)box(blue,(i-2)*.041,top+.03,-.84,.019,.012,.968,.004)
  for(const child of source){
    if(child.material.transparent) continue // Omit the browser nameplates.
    // Retain entire disconnected ornaments, never cut through a triangle.
    const g=child.geometry,p=g.attributes.position
    const chosen=[]
    for(let j=0;j<p.count;){
      const size=g.groups.find(group=>group.start===j)?.count??(p.count-j)
      const bounds=new T.Box3()
      for(let i=j;i<j+size;i++)bounds.expandByPoint(new T.Vector3().fromBufferAttribute(p,i))
      if(bounds.max.z<-(id===4?.08:1.38)||bounds.min.z<-end-.05&&bounds.max.z<0||bounds.min.y<-.48&&bounds.max.z<-.55||
        bounds.min.y>.69&&bounds.min.z<0){
        for(let i=j;i<j+size;i++)chosen.push(i)
      }
      j+=size
    }
    if(chosen.length){
      const copy=g.clone()
      copy.setIndex(chosen)
      add(copy,child.material.map?.image.width===256?wood:child.material)
    }
  }
  // Preserve the hand contact area and ease into a longer profile ahead of it.
  // The far end translates intact so its round embellishments stay round.
  const length=[0,1.67,4.12,3.84,0,2.34,6.08,4.52,4.05,4.47,5.59,4.85][id]
  const stop=[0,3.88,5.23,4.31,0,3.98,6.31,5.07,4.92,5.57,6.03,5.26][id]
  if(length)for(const {geometry:g} of parts){
    const {position:p,normal:n}=g.attributes
    const slope=length/(stop-.78)
    for(let j=0;j<p.count;j++){
      const x=-p.getZ(j)
      p.setZ(j,-x-slope*Math.max(0,Math.min(stop,x)-.78))
      if(x>.78&&x<stop){
        const normal=new T.Vector3(n.getX(j),n.getY(j),n.getZ(j)/(1+slope)).normalize()
        n.setXYZ(j,...normal.toArray())
      }
    }
  }
  return parts
}
