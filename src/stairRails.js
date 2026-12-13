// Match the hall catwalk's round brass rails, post sockets and lamp cages.
export function stairRails({box,beam,gold,black,steel,bulb,light},a,b,lit=true){
  const length=Math.hypot(b[0]-a[0],b[2]-a[2])
  if(!length)return
  const intervals=Math.max(1,Math.round(length/2))
  const dx=(b[0]-a[0])/length
  const dz=(b[2]-a[2])/length
  const rise=(b[1]-a[1])/length
  const at=(t,h)=>a.map((v,i)=>v+(b[i]-v)*t+(i===1?h:0))
  const heights=[.55,1.05]

  for(const h of heights)beam(gold,at(0,h),at(1,h),.044)
  for(let i=0;i<=intervals;i++){
    const t=i/intervals
    const [x,y,z]=at(t,0)
    beam(gold,[x,y,z],[x,y+1.09,z],.054)
    box(black,x,y+.12,z,.16,.24,.16)
    for(const h of heights){
      const offset=.086
      beam(gold,[x-dx*offset,y+h-rise*offset,z-dz*offset],
        [x+dx*offset,y+h+rise*offset,z+dz*offset],.068)
    }
    if(!lit||i===0||i%2!==0)continue
    light(x,y+1.35,z)
    beam(black,[x,y+1.07,z],[x,y+1.23,z],.115)
    beam(bulb,[x,y+1.23,z],[x,y+1.44,z],.075)
    beam(steel,[x,y+1.44,z],[x,y+1.48,z],.088)
    for(const u of [-.067,.067])for(const v of [-.067,.067]){
      beam(black,[x+u,y+1.22,z+v],[x+u,y+1.45,z+v],.009)
    }
    beam(black,[x,y+1.29,z],[x,y+1.303,z],.097)
  }
}
